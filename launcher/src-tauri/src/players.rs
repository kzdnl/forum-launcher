//! The media sessions of Windows: the same players that the volume panel and the keys of
//! the keyboard steer. The system tells of every change by itself, so nothing is polled.

use std::future::IntoFuture;
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime};

use tokio::sync::{watch, Notify};
use windows::core::{Result, RuntimeType, HSTRING, PWSTR};
use windows::Foundation::TypedEventHandler;
use windows::Graphics::Imaging::{
    BitmapAlphaMode, BitmapBounds, BitmapDecoder, BitmapEncoder, BitmapInterpolationMode, BitmapPixelFormat,
    BitmapTransform, ColorManagementMode, ExifOrientationMode,
};
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as Manager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
};
use windows::Storage::Streams::{DataReader, IRandomAccessStreamWithContentType, InMemoryRandomAccessStream};
use windows::Win32::Foundation::E_ABORT;
use windows::Win32::System::Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED};
use windows::Win32::UI::Shell::{
    BHID_EnumItems, FOLDERID_AppsFolder, IEnumShellItems, IShellItem, SHCreateItemFromParsingName,
    SHGetKnownFolderItem, KF_FLAG_DEFAULT, SIGDN_NORMALDISPLAY, SIGDN_PARENTRELATIVEPARSING,
};

use crate::music::{clip, expected, Cover, Now, Player, Press, Service, Shot, Track};

/// Players tell of one track in several steps, which are read together.
const GATHER: Duration = Duration::from_millis(120);
/// A player that hangs holds the island up for no longer.
const PATIENCE: Duration = Duration::from_secs(3);
/// A player may fail to answer once: it is asked again, a few times.
const AGAIN: Duration = Duration::from_secs(1);
const TRIES: u8 = 4;
/// The side of a cover for the game, and the largest picture that is worth reading.
const SIDE: u32 = 192;
const PICTURE: u64 = 16 << 20;

// What has changed since the last look.
const CLOCK: u8 = 1;
const TRACK: u8 = 2;
const PLAYERS: u8 = 4;

/// Gathers the news of the system for the one who looks.
#[derive(Default)]
struct Bell {
    what: AtomicU8,
    rung: Notify,
}

fn ring<S: RuntimeType, A: RuntimeType>(bell: &Arc<Bell>, what: u8) -> TypedEventHandler<S, A> {
    let bell = bell.clone();
    TypedEventHandler::new(move |_, _| {
        bell.what.fetch_or(what, Ordering::SeqCst);
        bell.rung.notify_one();
        Ok(())
    })
}

/// The list of players, and the wish to hear of its changes.
struct Room(Manager, [i64; 2]);

impl Room {
    fn new(manager: Manager, bell: &Arc<Bell>) -> Result<Room> {
        let wishes = [
            manager.SessionsChanged(&ring(bell, PLAYERS))?,
            manager.CurrentSessionChanged(&ring(bell, PLAYERS))?,
        ];
        Ok(Room(manager, wishes))
    }
}

impl Drop for Room {
    fn drop(&mut self) {
        let _ = self.0.RemoveSessionsChanged(self.1[0]);
        let _ = self.0.RemoveCurrentSessionChanged(self.1[1]);
    }
}

/// One player, and the wish to hear from it.
struct Heard(Session, [i64; 3]);

impl Heard {
    fn new(session: Session, bell: &Arc<Bell>) -> Result<Heard> {
        let wishes = [
            session.MediaPropertiesChanged(&ring(bell, TRACK))?,
            session.PlaybackInfoChanged(&ring(bell, CLOCK))?,
            session.TimelinePropertiesChanged(&ring(bell, CLOCK))?,
        ];
        Ok(Heard(session, wishes))
    }

    fn id(&self) -> String {
        self.0.SourceAppUserModelId().map(|id| id.to_string()).unwrap_or_default()
    }

    fn playing(&self) -> bool {
        let status = self.0.GetPlaybackInfo().and_then(|i| i.PlaybackStatus());
        // Between two tracks a player says "changing" for a moment.
        matches!(status, Ok(Status::Playing | Status::Changing))
    }
}

impl Drop for Heard {
    fn drop(&mut self) {
        let _ = self.0.RemoveMediaPropertiesChanged(self.1[0]);
        let _ = self.0.RemovePlaybackInfoChanged(self.1[1]);
        let _ = self.0.RemoveTimelinePropertiesChanged(self.1[2]);
    }
}

/// What stays from one track to the next: the last cover, and a player with its name.
#[derive(Default)]
struct Known {
    cover: Option<Arc<Cover>>,
    id: String,
    name: String,
}

/// The words and the picture of a track; its clock is read apart, far more often.
#[derive(Default)]
struct Media {
    app: String,
    title: String,
    artist: String,
    album: String,
    cover: Option<Arc<Cover>>,
}

/// The player on the island and where its time begins: the buttons go there.
#[derive(Default)]
pub struct Players(Mutex<Option<(Session, i64)>>);

impl Players {
    fn shown(&self) -> std::sync::MutexGuard<'_, Option<(Session, i64)>> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    async fn watch(&self, news: &watch::Sender<Shot>) -> Result<()> {
        let bell = Arc::new(Bell::default());
        let room = Room::new(soon(Manager::RequestAsync()?).await?, &bell)?;
        let mut players: Vec<Heard> = Vec::new();
        let mut media = Media::default();
        let mut known = Known::default();
        let mut told: Option<(Shot, Instant)> = None;
        let mut what = PLAYERS;
        let mut tries = 0;
        loop {
            if what & PLAYERS != 0 {
                players = room.0.GetSessions()?.into_iter().filter_map(|s| Heard::new(s, &bell).ok()).collect();
            }
            let before = self.shown().take().map(|(session, _)| session);
            // The one that sounds; of several, the one the keys of the keyboard steer. When
            // all are silent, the last one stays.
            let current = room.0.GetCurrentSession().and_then(|s| s.SourceAppUserModelId()).unwrap_or_default();
            let chosen = players.iter().max_by_key(|p| (p.playing(), current == p.id(), before.as_ref() == Some(&p.0)));
            let mut failed = false;
            let mut shot = Shot::default();
            if let Some(player) = chosen {
                if what & !CLOCK != 0 || before.as_ref() != Some(&player.0) {
                    match read(player, &mut known).await {
                        Ok((found, whole)) => (media, failed) = (found, !whole),
                        // The old title does not stand for a new track.
                        Err(_) => (media, failed) = (Media::default(), true),
                    }
                }
                if let Ok((track, start)) = clock(player, &media) {
                    *self.shown() = Some((player.0.clone(), start));
                    if !track.title.is_empty() && (track.playing || !media.title.is_empty()) {
                        shot = Shot { now: Now::Track(track), cover: media.cover.clone() };
                    }
                }
            }
            if !told.as_ref().is_some_and(|(old, when)| expected(old, when.elapsed(), &shot)) {
                told = Some((shot.clone(), Instant::now()));
                news.send_replace(shot);
            }
            tries = if failed { tries + 1 } else { 0 };
            tokio::select! {
                _ = bell.rung.notified() => tokio::time::sleep(GATHER).await,
                _ = tokio::time::sleep(AGAIN), if failed && tries < TRIES => {
                    bell.what.fetch_or(TRACK, Ordering::SeqCst);
                }
            }
            what = bell.what.swap(0, Ordering::SeqCst);
        }
    }
}

impl Player for Players {
    async fn follow(&self, news: &watch::Sender<Shot>) {
        loop {
            // The service of Windows behind the players may be started anew.
            let _ = self.watch(news).await;
            news.send_replace(Shot::default());
            tokio::time::sleep(Duration::from_secs(20)).await;
        }
    }

    fn press(&self, press: Press) {
        let Some((session, start)) = self.shown().clone() else { return };
        // The player answers by its next event, or not at all when it does not agree.
        let _ = match press {
            Press::Toggle => session.TryTogglePlayPauseAsync(),
            Press::Next => session.TrySkipNextAsync(),
            Press::Previous => session.TrySkipPreviousAsync(),
            Press::Seek { to } => session.TryChangePlaybackPositionAsync(start + ticks(to)),
            Press::Open { .. } => return,
        };
    }

    fn open(&self, service: &'static Service) {
        std::thread::spawn(|| match shell(|| installed(service.apps)).flatten() {
            Some(id) => {
                let explorer = std::env::var_os("SystemRoot").map(std::path::PathBuf::from).unwrap_or_default().join("explorer.exe");
                let _ = std::process::Command::new(explorer).arg(format!("shell:AppsFolder\\{id}")).spawn();
            }
            None => {
                let _ = tauri_plugin_opener::open_url(service.site, None::<&str>);
            }
        });
    }
}

fn ticks(seconds: f64) -> i64 {
    (seconds.max(0.0) * 1e7) as i64
}

/// The answer of the system, unless a player keeps it waiting.
async fn soon<T>(work: impl IntoFuture<Output = Result<T>>) -> Result<T> {
    tokio::time::timeout(PATIENCE, work).await.unwrap_or_else(|_| Err(E_ABORT.into()))
}

/// The words and the cover, and whether the cover came through as well.
async fn read(player: &Heard, known: &mut Known) -> Result<(Media, bool)> {
    let found = soon(player.0.TryGetMediaPropertiesAsync()?).await?;
    let id = player.id();
    if known.id != id {
        known.name = name(id.clone()).await;
        known.id = id;
    }
    let words = |text: Result<HSTRING>| clip(&text.unwrap_or_default().to_string_lossy());
    let mut media = Media {
        app: known.name.clone(),
        title: words(found.Title()),
        artist: words(found.Artist()),
        album: words(found.AlbumTitle()),
        cover: None,
    };
    let Ok(picture) = found.Thumbnail().map(|p| p.OpenReadAsync()) else { return Ok((media, true)) };
    let Ok(png) = small(picture).await else { return Ok((media, false)) };
    // Players repeat a cover with every word about the track: it keeps its number.
    if known.cover.as_ref().is_none_or(|c| c.png != png) {
        known.cover = Some(Arc::new(Cover { number: known.cover.as_ref().map_or(1, |c| c.number + 1), png }));
    }
    media.cover = known.cover.clone();
    Ok((media, true))
}

/// Where the track is, and where the time of the player begins.
fn clock(player: &Heard, media: &Media) -> Result<(Track, i64)> {
    let info = player.0.GetPlaybackInfo()?;
    let line = player.0.GetTimelineProperties()?;
    let playing = player.playing();
    let rate = info.PlaybackRate().and_then(|r| r.Value()).ok().filter(|r| (0.1..=16.0).contains(r)).unwrap_or(1.0);
    let start = line.StartTime()?.Duration;
    let of = (line.EndTime()?.Duration - start).max(0) as f64 / 1e7;
    let mut at = (line.Position()?.Duration - start).max(0) as f64 / 1e7;
    if playing {
        // The player said where it was some time ago. Both times count from the year 1601.
        let now = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default();
        let passed = now.as_secs_f64() + 11_644_473_600.0 - line.LastUpdatedTime()?.UniversalTime as f64 / 1e7;
        if (0.0..86_400.0).contains(&passed) {
            at += passed * rate;
        }
    }
    let may = info.Controls()?;
    let mut can = Vec::new();
    for (what, allowed) in [
        ("toggle", may.IsPlayPauseToggleEnabled()?),
        ("next", may.IsNextEnabled()?),
        ("previous", may.IsPreviousEnabled()?),
        ("seek", may.IsPlaybackPositionEnabled()? && of > 0.0),
    ] {
        if allowed {
            can.push(what);
        }
    }
    let track = Track {
        app: media.app.clone(),
        title: if media.title.is_empty() { media.app.clone() } else { media.title.clone() },
        artist: media.artist.clone(),
        album: media.album.clone(),
        at: if of > 0.0 { at.min(of) } else { at },
        of,
        rate,
        playing,
        can,
        cover: 0,
    };
    Ok((track, start))
}

/// The middle square of a picture as a small PNG.
async fn small(picture: Result<impl IntoFuture<Output = Result<IRandomAccessStreamWithContentType>>>) -> Result<Vec<u8>> {
    let decoder = {
        let stream = soon(picture?).await?;
        if stream.Size()? > PICTURE {
            return Err(E_ABORT.into());
        }
        BitmapDecoder::CreateAsync(&stream)?
    };
    let decoder = soon(decoder).await?;
    let (wide, high) = (decoder.PixelWidth()?.max(1), decoder.PixelHeight()?.max(1));
    let less = f64::from(SIDE) / f64::from(wide.min(high));
    let (w, h) = ((f64::from(wide) * less).round() as u32, (f64::from(high) * less).round() as u32);
    let (w, h) = (w.max(SIDE), h.max(SIDE));
    let fit = BitmapTransform::new()?;
    fit.SetScaledWidth(w)?;
    fit.SetScaledHeight(h)?;
    fit.SetInterpolationMode(BitmapInterpolationMode::Fant)?;
    fit.SetBounds(BitmapBounds { X: (w - SIDE) / 2, Y: (h - SIDE) / 2, Width: SIDE, Height: SIDE })?;
    let pixels = soon(decoder.GetPixelDataTransformedAsync(
        BitmapPixelFormat::Rgba8,
        BitmapAlphaMode::Straight,
        &fit,
        ExifOrientationMode::IgnoreExifOrientation,
        ColorManagementMode::ColorManageToSRgb,
    )?)
    .await?
    .DetachPixelData()?
    .to_vec();
    let out = InMemoryRandomAccessStream::new()?;
    let encoder = soon(BitmapEncoder::CreateAsync(BitmapEncoder::PngEncoderId()?, &out)?).await?;
    encoder.SetPixelData(BitmapPixelFormat::Rgba8, BitmapAlphaMode::Straight, SIDE, SIDE, 96.0, 96.0, &pixels)?;
    soon(encoder.FlushAsync()?).await?;
    let reader = DataReader::CreateDataReader(&out.GetInputStreamAt(0)?)?;
    let size = soon(reader.LoadAsync(out.Size()? as u32)?).await?;
    let mut png = vec![0; size as usize];
    reader.ReadBytes(&mut png)?;
    Ok(png)
}

/// The player in the words of the Start menu, or its file name.
async fn name(id: String) -> String {
    let asked = id.clone();
    let title = tokio::task::spawn_blocking(move || shell(|| title(&asked)).and_then(Result::ok));
    let title = title.await.ok().flatten().unwrap_or_default();
    match title.as_str() {
        "" => plain(&id),
        "Yandex" => "Яндекс Браузер".into(),
        known => clip(known.strip_prefix("Google ").or(known.strip_prefix("Microsoft ")).unwrap_or(known)),
    }
}

fn plain(id: &str) -> String {
    let file = id.rsplit(['\\', '/']).next().unwrap_or_default();
    // Firefox goes by a number made of its folder.
    if file.len() == 16 && file.bytes().all(|b| b.is_ascii_hexdigit()) {
        return "Firefox".into();
    }
    clip(file.strip_suffix(".exe").unwrap_or(file))
}

/// Runs work with the Start menu, which wants a thread of its own kind.
fn shell<T: Send>(work: impl FnOnce() -> T + Send) -> Option<T> {
    std::thread::scope(|threads| {
        threads
            .spawn(|| unsafe {
                CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok().ok()?;
                let done = work();
                CoUninitialize();
                Some(done)
            })
            .join()
            .ok()
            .flatten()
    })
}

fn said(name: PWSTR) -> String {
    unsafe {
        let text = name.to_string().unwrap_or_default();
        CoTaskMemFree(Some(name.0 as _));
        text
    }
}

fn title(id: &str) -> Result<String> {
    let path = HSTRING::from(format!("shell:AppsFolder\\{id}"));
    let item: IShellItem = unsafe { SHCreateItemFromParsingName(&path, None)? };
    Ok(said(unsafe { item.GetDisplayName(SIGDN_NORMALDISPLAY)? }))
}

/// What starts the app with one of these names in the Start menu.
fn installed(names: &[&str]) -> Option<String> {
    let find = || -> Result<Option<String>> {
        unsafe {
            let folder: IShellItem = SHGetKnownFolderItem(&FOLDERID_AppsFolder, KF_FLAG_DEFAULT, None)?;
            let list: IEnumShellItems = folder.BindToHandler(None, &BHID_EnumItems)?;
            let mut next = [None];
            while list.Next(&mut next, None).is_ok() {
                let Some(item) = next[0].take() else { break };
                if names.contains(&said(item.GetDisplayName(SIGDN_NORMALDISPLAY)?).as_str()) {
                    return Ok(Some(said(item.GetDisplayName(SIGDN_PARENTRELATIVEPARSING)?)));
                }
            }
            Ok(None)
        }
    };
    find().ok().flatten()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shot(at: f64, playing: bool) -> Shot {
        let track = Track { title: "Песня".into(), at, of: 200.0, rate: 1.0, playing, ..Default::default() };
        Shot { now: Now::Track(track), cover: None }
    }

    #[test]
    fn a_running_clock_is_no_news() {
        let passed = Duration::from_secs(10);
        assert!(expected(&shot(30.0, true), passed, &shot(40.4, true)));
        assert!(expected(&shot(30.0, false), passed, &shot(30.0, false)));
        assert!(!expected(&shot(30.0, true), passed, &shot(30.0, true)));
        assert!(!expected(&shot(30.0, true), passed, &shot(40.0, false)));
        assert!(!expected(&shot(30.0, true), passed, &Shot::default()));
    }

    #[test]
    fn a_player_that_windows_does_not_know_goes_by_its_file() {
        assert_eq!(plain(r"C:\Music\foobar2000.exe"), "foobar2000");
        assert_eq!(plain("308046B0AF4A39CB"), "Firefox");
        assert_eq!(plain("Player\n.exe"), "Player");
        assert_eq!(plain(""), "");
    }
}
