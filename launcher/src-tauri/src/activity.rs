//! Reads the game's log while Minecraft runs and tells the launcher window where the
//! player is: the main menu, a world of their own, a server, or a world opened to the
//! local network. The window shares it with friends who may see it.

use sha2::{Digest, Sha256};
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub struct Activity {
    pub kind: &'static str,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub address: String,
    #[serde(skip_serializing_if = "is_zero")]
    pub port: u16,
}

fn is_zero(v: &u16) -> bool {
    *v == 0
}

impl Activity {
    fn of(kind: &'static str) -> Self {
        Activity {
            kind,
            address: String::new(),
            port: 0,
        }
    }

    /// The place as the forum is told it with the signal that the game runs: a word and, for a
    /// server, a hash of its address, the one Forum Client makes too (Presence.java). The forum
    /// recognises the servers of its catalogue by it and learns nothing of the others.
    pub fn told(&self) -> (&'static str, String) {
        match self.kind {
            "server" => {
                let port = if self.address.contains(':') { "" } else { ":25565" };
                ("server", hex::encode(Sha256::digest(format!("{}{port}", self.address))))
            }
            "single" | "lan" => ("single", String::new()),
            _ => ("menu", String::new()),
        }
    }
}

/// Where the game is now, for the signal that it runs.
pub type Place = Arc<Mutex<Activity>>;

fn after<'a>(line: &'a str, marker: &str) -> Option<&'a str> {
    line.find(marker).map(|i| &line[i + marker.len()..])
}

fn host_name(host: &str) -> bool {
    !host.is_empty()
        && host.len() <= 100
        && host
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-'))
}

/// parse reads one line of the game's log. None means the line says nothing about
/// where the player is.
pub fn parse(line: &str) -> Option<Activity> {
    // "[Render thread/INFO]: Connecting to mc.example.org, 25565"
    if let Some(rest) = after(line, "Connecting to ") {
        let (host, port) = rest.trim().rsplit_once(", ")?;
        let host = host.trim().to_ascii_lowercase();
        let port: u16 = port.trim().parse().ok()?;
        if !host_name(&host) || port == 0 {
            return None;
        }
        let address = if port == 25565 {
            host
        } else {
            format!("{host}:{port}")
        };
        return Some(Activity {
            kind: "server",
            address,
            port: 0,
        });
    }
    // "Published LAN server on port 51234" (26.3+), "Started serving on 51234" (1.17+),
    // "Started on 51234" (older versions) and the chat line "Local game hosted on port 51234".
    for marker in ["Published LAN server on port ", "Started serving on ", "hosted on port ", "]: Started on "] {
        if let Some(rest) = after(line, marker) {
            let digits: String = rest.trim().chars().take_while(char::is_ascii_digit).collect();
            let port: u16 = digits.parse().ok()?;
            if port == 0 {
                return None;
            }
            return Some(Activity {
                kind: "lan",
                address: String::new(),
                port,
            });
        }
    }
    if line.contains("Starting integrated minecraft server") {
        return Some(Activity::of("single"));
    }
    if line.contains("Stopping singleplayer server") || line.contains("/INFO]: Stopping server") {
        return Some(Activity::of("menu"));
    }
    // The connection to a server or a friend's world broke (1.20.5+), or there was none at all.
    // Of those who leave by hand the log says nothing: Forum Client tells of them.
    if line.contains("Client disconnected with reason: ") || line.contains("Couldn't connect to server") {
        return Some(Activity::of("menu"));
    }
    None
}

/// Watch follows the log until it is dropped, then reports that the game closed.
pub struct Watch {
    done: Arc<AtomicBool>,
    thread: Option<std::thread::JoinHandle<()>>,
    app: AppHandle,
    place: Place,
}

impl Watch {
    pub fn place(&self) -> Place {
        self.place.clone()
    }
}

impl Drop for Watch {
    fn drop(&mut self) {
        self.done.store(true, Ordering::Relaxed);
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
        let _ = self.app.emit("game-activity", Activity::of("closed"));
    }
}

pub fn watch(app: &AppHandle, log: PathBuf) -> Watch {
    let done = Arc::new(AtomicBool::new(false));
    let flag = done.clone();
    let events = app.clone();
    let place = Place::new(Mutex::new(Activity::of("menu")));
    let held = place.clone();
    let thread = std::thread::spawn(move || {
        let mut last = Activity::of("menu");
        let _ = events.emit("game-activity", &last);
        let mut offset = 0u64;
        let mut lines = crate::gamelog::Lines::default();
        while !flag.load(Ordering::Relaxed) {
            std::thread::sleep(Duration::from_millis(400));
            let Ok(mut file) = std::fs::File::open(&log) else {
                continue;
            };
            let len = file.metadata().map(|m| m.len()).unwrap_or(0);
            if len < offset {
                // The launcher started the game again after a repair: a new log.
                offset = 0;
                lines = Default::default();
            }
            if len == offset || file.seek(SeekFrom::Start(offset)).is_err() {
                continue;
            }
            let mut chunk = Vec::new();
            let read = (&mut file)
                .take(1 << 20)
                .read_to_end(&mut chunk)
                .unwrap_or(0);
            offset += read as u64;
            for line in lines.feed(&chunk) {
                if let Some(now) = parse(&line) {
                    // The same server once more is a new way there.
                    if now != last || now.kind == "server" {
                        last = now;
                        if let Ok(mut place) = held.lock() {
                            place.clone_from(&last);
                        }
                        let _ = events.emit("game-activity", &last);
                    }
                }
            }
        }
    });
    Watch {
        done,
        thread: Some(thread),
        app: app.clone(),
        place,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_log_as_the_game_writes_it() {
        // The game's own settings make it write XML; the port of an old version stands in it
        // right after the head of the line.
        let event = |thread: &str, text: &str| {
            format!("  <log4j:Event logger=\"x\" timestamp=\"1\" level=\"INFO\" thread=\"{thread}\">\r\n    <log4j:Message><![CDATA[{text}]]></log4j:Message>\r\n  </log4j:Event>\r\n")
        };
        let log = [
            event("Render thread", "Connecting to mc.example.org, 25570"),
            event("Server thread", "Starting integrated minecraft server version 1.16.5"),
            event("Render thread", "Started on 39999"),
            event("Server thread", "Stopping server"),
        ]
        .concat();
        let told: Vec<_> = crate::gamelog::Lines::default().feed(log.as_bytes()).iter().filter_map(|l| parse(l)).collect();
        let kinds: Vec<_> = told.iter().map(|a| a.kind).collect();
        assert_eq!(kinds, ["server", "single", "lan", "menu"]);
        assert_eq!((told[0].address.as_str(), told[2].port), ("mc.example.org:25570", 39999));
    }

    #[test]
    fn tells_the_forum_a_name_of_the_server_and_not_its_address() {
        let at = |line: &str| parse(line).unwrap().told();
        let mark = "71428285398c8eca7969f9d6eb187b0936fac62859765053aa3bead2e7f2a82e";
        assert_eq!(at("[Render thread/INFO]: Connecting to MC.example.org, 25565"), ("server", mark.to_owned()));
        let other = "aaa5b9c87d42b12674ac5324da13ce0e44cc68f30544394e6cbe1e7c1198dde4";
        assert_eq!(at("[Render thread/INFO]: Connecting to play.example.org, 25570"), ("server", other.to_owned()));
        assert_eq!(at("[Server thread/INFO]: Started serving on 51234"), ("single", String::new()));
        assert_eq!(at("[Server Connector #2/ERROR]: Couldn't connect to server"), ("menu", String::new()));
    }

    #[test]
    fn reads_where_the_player_is() {
        let server = parse("[12:00:01] [Render thread/INFO]: Connecting to Play.Example.org, 25565").unwrap();
        assert_eq!((server.kind, server.address.as_str()), ("server", "play.example.org"));
        let other = parse("[Server Connector #1/INFO]: Connecting to mc.example.org, 25570").unwrap();
        assert_eq!(other.address, "mc.example.org:25570");
        assert_eq!(parse("[Server thread/INFO]: Starting integrated minecraft server version 1.21.1").unwrap().kind, "single");
        let lan = parse("[Server thread/INFO]: Started serving on 51234").unwrap();
        assert_eq!((lan.kind, lan.port), ("lan", 51234));
        assert_eq!(parse("[05:52:27] [Render thread/INFO]: Published LAN server on port 56812").unwrap().port, 56812);
        assert_eq!(parse("[Render thread/INFO]: [System] [CHAT] Local game hosted on port 40000").unwrap().port, 40000);
        assert_eq!(parse("[Server thread/INFO]: Started on 39999").unwrap().port, 39999);
        assert_eq!(parse("[Server thread/INFO]: Stopping singleplayer server as player logged out").unwrap().kind, "menu");
        assert_eq!(parse("[Render thread/WARN]: Client disconnected with reason: Отключение").unwrap().kind, "menu");
        assert_eq!(parse("[Server Connector #2/ERROR]: Couldn't connect to server").unwrap().kind, "menu");
        assert_eq!(parse("[Render thread/INFO]: Connecting to bad host!, 25565"), None);
        assert_eq!(parse("[Render thread/INFO]: Loaded 1290 recipes"), None);
    }
}
