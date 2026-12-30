//! The players of a Mac. macOS tells programs without a certificate of Apple nothing of what sounds,
//! so the two players that let themselves be asked are asked: the system's own «Music» and Spotify.
//! The player confirms it once in a window of macOS. A browser and other players stay unseen.

use std::io::{BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Deserialize;
use tokio::sync::{mpsc, watch};

use crate::music::{clip, expected, Now, Player, Press, Service, Shot, Track};

/// Asks both once a second and writes a line for each answer. One that is not open is not opened.
const LOOK: &str = r#"
ObjC.import('Foundation');
const out = $.NSFileHandle.fileHandleWithStandardOutput;
const ask = (name) => {
  try {
    const app = Application(name);
    if (!app.running()) return null;
    const state = app.playerState();
    if (state === 'stopped') return { app: name, state };
    const track = app.currentTrack;
    return { app: name, state, title: track.name(), artist: track.artist(), album: track.album(), of: track.duration() / (name === 'Spotify' ? 1000 : 1), at: app.playerPosition() };
  } catch (e) {
    return null;
  }
};
while (true) {
  const all = ['Music', 'Spotify'].map(ask).filter(Boolean);
  out.writeData($(JSON.stringify(all) + '\n').dataUsingEncoding($.NSUTF8StringEncoding));
  delay(1);
}
"#;

#[derive(Deserialize, Default, Clone)]
#[serde(default)]
struct Said {
    app: String,
    state: String,
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    of: Option<f64>,
    at: Option<f64>,
}

#[derive(Default)]
pub struct Players(Mutex<String>);

/// The program that asks lives only as long as somebody listens to it.
struct Asker(Child);
impl Drop for Asker {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

/// The one that sounds; when both are silent, the last one stays.
fn choose(line: &str, last: &str) -> Option<Said> {
    let all: Vec<Said> = serde_json::from_str(line).ok()?;
    all.into_iter().filter(|p| p.title.as_ref().is_some_and(|t| !t.trim().is_empty())).max_by_key(|p| (p.state == "playing", p.app == last))
}

fn track(said: &Said) -> Track {
    let words = |text: &Option<String>| clip(text.as_deref().unwrap_or_default());
    let of = said.of.filter(|n| n.is_finite()).unwrap_or(0.0).max(0.0);
    let at = said.at.filter(|n| n.is_finite()).unwrap_or(0.0).max(0.0);
    Track {
        app: if said.app == "Music" { "Музыка".into() } else { clip(&said.app) },
        title: words(&said.title),
        artist: words(&said.artist),
        album: words(&said.album),
        at: if of > 0.0 { at.min(of) } else { at },
        of,
        rate: 1.0,
        playing: said.state == "playing",
        can: ["toggle", "next", "previous"].into_iter().chain((of > 0.0).then_some("seek")).collect(),
        cover: 0,
    }
}

impl Players {
    fn shown(&self) -> std::sync::MutexGuard<'_, String> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    async fn watch(&self, news: &watch::Sender<Shot>) -> std::io::Result<()> {
        let mut child = Command::new("/usr/bin/osascript").args(["-l", "JavaScript", "-e", LOOK]).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn()?;
        let lines = child.stdout.take();
        let _asker = Asker(child);
        let (tell, mut heard) = mpsc::channel(4);
        std::thread::spawn(move || {
            for line in lines.into_iter().flat_map(|out| BufReader::new(out).lines()).map_while(Result::ok) {
                if tell.blocking_send(line).is_err() {
                    return;
                }
            }
        });
        let mut told: Option<(Shot, Instant)> = None;
        while let Some(line) = heard.recv().await {
            let last = self.shown().clone();
            let chosen = choose(&line, &last);
            let shot = chosen.as_ref().map_or_else(Shot::default, |said| Shot { now: Now::Track(track(said)), cover: None });
            if let Some(said) = chosen {
                *self.shown() = said.app;
            }
            if !told.as_ref().is_some_and(|(old, when)| expected(old, when.elapsed(), &shot)) {
                told = Some((shot.clone(), Instant::now()));
                news.send_replace(shot);
            }
        }
        Ok(())
    }
}

impl Player for Players {
    async fn follow(&self, news: &watch::Sender<Shot>) {
        loop {
            let _ = self.watch(news).await;
            news.send_replace(Shot::default());
            tokio::time::sleep(Duration::from_secs(20)).await;
        }
    }

    fn press(&self, press: Press) {
        let app = self.shown().clone();
        // The name is one of the two above and never comes from outside.
        if app.is_empty() {
            return;
        }
        let what = match press {
            Press::Toggle => "playpause".to_owned(),
            Press::Next => "next track".to_owned(),
            Press::Previous => "previous track".to_owned(),
            Press::Seek { to } if to.is_finite() => format!("set player position to {:.1}", to.max(0.0)),
            _ => return,
        };
        std::thread::spawn(move || Command::new("/usr/bin/osascript").args(["-e", &format!("tell application \"{app}\" to {what}")]).stdout(Stdio::null()).stderr(Stdio::null()).status());
    }

    fn open(&self, service: &'static Service) {
        std::thread::spawn(|| tauri_plugin_opener::open_url(service.site, None::<&str>));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_player_that_sounds_is_shown() {
        let said = r#"[{"app":"Music","state":"paused","title":"А","artist":"Б","album":"В","of":100.5,"at":3},{"app":"Spotify","state":"playing","title":"Г","artist":null,"of":200,"at":250}]"#;
        let got = track(&choose(said, "Music").unwrap());
        assert_eq!((got.app.as_str(), got.title.as_str(), got.at, got.of, got.playing), ("Spotify", "Г", 200.0, 200.0, true));
        assert_eq!(choose(&said.replace("playing", "paused"), "Music").unwrap().app, "Music");
        assert!(choose(r#"[{"app":"Music","state":"stopped"}]"#, "Music").is_none() && choose("[]", "").is_none());
    }

    /// The system itself runs the question: with no player open it answers with an empty list.
    #[test]
    fn the_question_is_understood_by_the_system() {
        let mut child = Command::new("/usr/bin/osascript").args(["-l", "JavaScript", "-e", LOOK]).stdout(Stdio::piped()).stderr(Stdio::inherit()).spawn().unwrap();
        let mut line = String::new();
        BufReader::new(child.stdout.take().unwrap()).read_line(&mut line).unwrap();
        drop(Asker(child));
        assert!(serde_json::from_str::<Vec<Said>>(&line).is_ok(), "{line}");
    }
}
