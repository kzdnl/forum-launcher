//! The players of Linux: every one of them, and every tab of a browser, answers on the bus of the
//! session in the same way (specifications.freedesktop.org/mpris-spec). They are asked once a second,
//! and only while a game listens.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use tokio::sync::watch;
use zbus::zvariant::{ObjectPath, OwnedValue};
use zbus::{fdo, Connection, Proxy};

use crate::music::{clip, expected, Cover, Now, Player, Press, Service, Shot, Track};

const NAME: &str = "org.mpris.MediaPlayer2.";
const PLACE: &str = "/org/mpris/MediaPlayer2";
const PLAYER: &str = "org.mpris.MediaPlayer2.Player";
/// How often the players are asked, and how long one of them may keep us waiting.
const TURN: Duration = Duration::from_secs(1);
const PATIENT: Duration = Duration::from_millis(800);
/// A cover is a square of this side; a file larger than this is no cover.
const SIDE: i32 = 96;
const PICTURE: u64 = 16 << 20;

type Told = HashMap<String, OwnedValue>;

/// The player on the island: its name on the bus and the track that a seek belongs to.
#[derive(Clone, Default)]
struct Shown {
    bus: Option<(Connection, String)>,
    track: Option<String>,
}

#[derive(Default)]
pub struct Players(Mutex<Shown>);

fn words(told: &Told, name: &str) -> String {
    told.get(name).and_then(|v| v.downcast_ref::<String>().ok()).map(|v| clip(&v)).unwrap_or_default()
}
fn yes(told: &Told, name: &str) -> bool {
    told.get(name).and_then(|v| v.downcast_ref::<bool>().ok()).unwrap_or(false)
}
/// A number of any kind: players do not agree on one.
fn number(value: Option<&OwnedValue>) -> f64 {
    let Some(value) = value else { return 0.0 };
    value
        .downcast_ref::<i64>()
        .map(|n| n as f64)
        .or_else(|_| value.downcast_ref::<u64>().map(|n| n as f64))
        .or_else(|_| value.downcast_ref::<f64>())
        .or_else(|_| value.downcast_ref::<i32>().map(f64::from))
        .unwrap_or(0.0)
}

/// What a player has told of itself, as the island shows it. Times come in millionths of a second.
fn track(app: &str, told: &Told, about: &Told, at: f64) -> Track {
    let (of, title) = (number(about.get("mpris:length")).max(0.0) / 1e6, words(about, "xesam:title"));
    let artist = about.get("xesam:artist").and_then(|v| Vec::<String>::try_from(v.clone()).ok()).unwrap_or_default();
    let (all, playing) = (yes(told, "CanControl"), words(told, "PlaybackStatus") == "Playing");
    let can = [("toggle", if playing { "CanPause" } else { "CanPlay" }), ("next", "CanGoNext"), ("previous", "CanGoPrevious"), ("seek", "CanSeek")];
    let rate = number(told.get("Rate"));
    Track {
        app: app.to_owned(),
        title: if title.is_empty() { app.to_owned() } else { title },
        artist: clip(&artist.join(", ")),
        album: words(about, "xesam:album"),
        at: if of > 0.0 { (at / 1e6).clamp(0.0, of) } else { (at / 1e6).max(0.0) },
        of,
        rate: if (0.1..=16.0).contains(&rate) { rate } else { 1.0 },
        playing,
        can: can.into_iter().filter(|(what, may)| all && yes(told, may) && (*what != "seek" || of > 0.0)).map(|(what, _)| what).collect(),
        cover: 0,
    }
}

impl Players {
    fn shown(&self) -> std::sync::MutexGuard<'_, Shown> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    async fn watch(&self, news: &watch::Sender<Shot>) -> zbus::Result<()> {
        let bus = Connection::session().await?;
        let desk = fdo::DBusProxy::new(&bus).await?;
        let mut names: HashMap<String, String> = HashMap::new();
        let mut cover: (String, Option<Arc<Cover>>) = Default::default();
        let mut last = String::new();
        let mut told: Option<(Shot, Instant)> = None;
        loop {
            let mut all = Vec::new();
            for name in desk.list_names().await?.iter().map(|n| n.to_string()).filter(|n| n.starts_with(NAME)) {
                let ask = async {
                    let of = Proxy::new(&bus, name.clone(), PLACE, "org.freedesktop.DBus.Properties").await?;
                    let player: Told = of.call("GetAll", &(PLAYER,)).await?;
                    if !names.contains_key(&name) {
                        let title: OwnedValue = of.call("Get", &("org.mpris.MediaPlayer2", "Identity")).await?;
                        names.insert(name.clone(), title.downcast_ref::<String>().map(|t| clip(&t)).unwrap_or_default());
                    }
                    zbus::Result::Ok(player)
                };
                if let Ok(Ok(player)) = tokio::time::timeout(PATIENT, ask).await {
                    all.push((name, player));
                }
            }
            names.retain(|name, _| all.iter().any(|(n, _)| n == name));
            // The one that sounds; when all are silent, the last one stays.
            let chosen = all.into_iter().max_by_key(|(name, told)| (words(told, "PlaybackStatus") == "Playing", *name == last));
            let mut shot = Shot::default();
            let mut now = Shown::default();
            if let Some((name, player)) = chosen {
                let about = player.get("Metadata").and_then(|v| Told::try_from(v.clone()).ok()).unwrap_or_default();
                let app = names.get(&name).filter(|n| !n.is_empty()).cloned().unwrap_or_else(|| clip(name.trim_start_matches(NAME)));
                let track = track(&app, &player, &about, number(player.get("Position")));
                let id = about.get("mpris:trackid").and_then(|v| v.downcast_ref::<ObjectPath>().map(|p| p.to_string()).or_else(|_| v.downcast_ref::<String>()).ok());
                let art = about.get("mpris:artUrl").and_then(|v| v.downcast_ref::<String>().ok()).unwrap_or_default();
                if cover.0 != art {
                    let number = cover.1.as_ref().map_or(0, |c| c.number) + 1;
                    let file = art.clone();
                    let png = tokio::task::spawn_blocking(move || small(&file)).await.ok().flatten();
                    cover = (art, png.map(|png| Arc::new(Cover { number, png })));
                }
                if track.playing || !about.is_empty() {
                    shot = Shot { now: Now::Track(track), cover: cover.1.clone() };
                }
                now = Shown { bus: Some((bus.clone(), name.clone())), track: id };
                last = name;
            }
            *self.shown() = now;
            if !told.as_ref().is_some_and(|(old, when)| expected(old, when.elapsed(), &shot)) {
                told = Some((shot.clone(), Instant::now()));
                news.send_replace(shot);
            }
            tokio::time::sleep(TURN).await;
        }
    }
}

impl Player for Players {
    async fn follow(&self, news: &watch::Sender<Shot>) {
        loop {
            // A session without a bus has no players; one that was started anew has another.
            let _ = self.watch(news).await;
            news.send_replace(Shot::default());
            tokio::time::sleep(Duration::from_secs(20)).await;
        }
    }

    fn press(&self, press: Press) {
        let Shown { bus: Some((bus, name)), track } = self.shown().clone() else { return };
        tauri::async_runtime::spawn(async move {
            let Ok(player) = Proxy::new(&bus, name, PLACE, PLAYER).await else { return };
            // The player answers by its next state, or not at all when it does not agree.
            let _ = match press {
                Press::Toggle => player.call_noreply("PlayPause", &()).await,
                Press::Next => player.call_noreply("Next", &()).await,
                Press::Previous => player.call_noreply("Previous", &()).await,
                Press::Seek { to } => {
                    let Some(path) = track.and_then(|t| ObjectPath::try_from(t).ok()) else { return };
                    player.call_noreply("SetPosition", &(path, (to.max(0.0) * 1e6) as i64)).await
                }
                Press::Open { .. } => return,
            };
        });
    }

    fn open(&self, service: &'static Service) {
        std::thread::spawn(|| tauri_plugin_opener::open_url(service.site, None::<&str>));
    }
}

/// The middle square of a cover as a small PNG. Players lay the picture into a file; one that names
/// an address of the network instead is shown without a cover: the launcher asks nobody for it.
fn small(art: &str) -> Option<Vec<u8>> {
    let path: PathBuf = url::Url::parse(art).ok().filter(|u| u.scheme() == "file")?.to_file_path().ok()?;
    if std::fs::metadata(&path).ok()?.len() > PICTURE {
        return None;
    }
    let (_, wide, high) = gdk_pixbuf::Pixbuf::file_info(&path)?;
    let less = f64::from(SIDE) / f64::from(wide.min(high).max(1));
    let (w, h) = (((f64::from(wide) * less).round() as i32).max(SIDE), ((f64::from(high) * less).round() as i32).max(SIDE));
    let whole = gdk_pixbuf::Pixbuf::from_file_at_scale(&path, w, h, false).ok()?;
    whole.new_subpixbuf((w - SIDE) / 2, (h - SIDE) / 2, SIDE, SIDE).save_to_bufferv("png", &[]).ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use zbus::zvariant::Value;

    fn told(all: &[(&str, Value<'_>)]) -> Told {
        all.iter().map(|(k, v)| (k.to_string(), v.try_to_owned().unwrap())).collect()
    }

    #[test]
    fn a_player_is_read_as_it_tells_of_itself() {
        let about = told(&[("xesam:title", "Песня".into()), ("xesam:artist", Value::from(vec!["А", "Б"])), ("mpris:length", 200_000_000i64.into())]);
        let player = told(&[("PlaybackStatus", "Playing".into()), ("CanControl", true.into()), ("CanPause", true.into()), ("CanGoNext", true.into()), ("CanSeek", true.into())]);
        let got = track("Spotify", &player, &about, 5_000_000.0);
        assert_eq!((got.title.as_str(), got.artist.as_str(), got.at, got.of, got.playing, got.rate), ("Песня", "А, Б", 5.0, 200.0, true, 1.0));
        assert_eq!(got.can, ["toggle", "next", "seek"]);
        // A stream has no end to seek in, and a player that may not be steered has no buttons.
        let stream = track("Firefox", &told(&[("CanSeek", true.into()), ("CanControl", true.into())]), &Told::new(), 0.0);
        assert_eq!((stream.title.as_str(), stream.can.len()), ("Firefox", 0));
        assert!(track("x", &told(&[("CanGoNext", true.into())]), &about, 0.0).can.is_empty());
    }

    #[test]
    fn a_cover_becomes_a_small_square() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("обложка.png");
        std::fs::write(&file, include_bytes!("../icons/128x128.png")).unwrap();
        let png = small(url::Url::from_file_path(&file).unwrap().as_str()).unwrap();
        assert!(png.starts_with(b"\x89PNG") && png.len() < crate::music::COVER);
        assert_eq!((&png[16..20], &png[20..24]), (&96u32.to_be_bytes()[..], &96u32.to_be_bytes()[..]));
        assert_eq!(small("https://example.com/a.jpg"), None);
    }
}
