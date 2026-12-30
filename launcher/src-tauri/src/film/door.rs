//! The launcher between a game and its camera. The game comes to a door on 127.0.0.1 with a
//! secret, as it does for the music (music.rs), and only when its player wants to record. The
//! camera is started then, and lines go both ways as they are. If a driver of a graphics card
//! brings the camera down, it is started again without that encoder, and the game goes on
//! where it was.

use std::io::{self, BufRead, Write};
use std::path::PathBuf;
use std::sync::mpsc::Sender;
use std::sync::Arc;
use std::time::Duration;

use serde::Deserialize;
use serde_json::json;
use tokio::io::{AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc::{unbounded_channel, UnboundedReceiver, UnboundedSender};
use tokio::sync::watch;

use super::cam;
use crate::music::{hear, knows};

/// How often a camera may fall before the player is told that it does not work here.
const FALLS: u32 = 3;
/// A film that is long gets its table at the end, and a disk may be slow.
const LAST: Duration = Duration::from_secs(60);

/// What the launcher learns by the way.
#[derive(Debug, PartialEq)]
pub enum Told {
    /// There is a new film in the folder.
    Saved { name: String, why: String },
    /// The camera fell. If it was with an encoder, that one is left out from now on.
    Fell { with: Option<String>, text: String },
    /// The player wants to see their films.
    Show,
}

/// A camera that runs. When nobody speaks to it any more, it finishes its films and goes.
struct Worker {
    to: Sender<String>,
    from: UnboundedReceiver<Word>,
}

/// What a camera says.
enum Word {
    Line(String),
    /// It is gone, with this code.
    Gone(Option<i32>),
}

/// The parts of a line the launcher looks at.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Line {
    #[serde(rename = "do")]
    asks: String,
    is: String,
    name: Option<String>,
    why: Option<String>,
    text: Option<String>,
}

fn read(line: &str) -> Line {
    serde_json::from_str(line).unwrap_or_default()
}

/// Whether a program that ended with this code was thrown out by Windows, as it happens to one
/// whose driver reaches into memory that is not its own.
fn thrown(code: Option<i32>) -> bool {
    code.is_some_and(|c| c as u32 >= 0xC000_0000)
}

enum Event {
    Game(Option<String>),
    Camera(u32, Word),
}

/// One game, from the secret to its last film.
async fn serve(stream: TcpStream, secret: &str, mut over: watch::Receiver<bool>, start: impl Fn(&[String]) -> io::Result<Worker>, tell: impl Fn(Told)) {
    let _ = stream.set_nodelay(true);
    let (from, mut to) = stream.into_split();
    let mut from = BufReader::new(from);
    if !knows(&mut from, secret).await {
        return;
    }
    let (events, mut all) = unbounded_channel();
    let game = events.clone();
    // A line that is half read must not be lost when something else happens meanwhile.
    let listen = tokio::spawn(async move {
        while let Some(line) = hear(&mut from).await {
            let _ = game.send(Event::Game(Some(line)));
        }
        let _ = game.send(Event::Game(None));
    });
    // The camera that works now, all that have not gone yet, and what the game has asked of it.
    let (mut camera, mut next, mut going): (Option<(u32, Sender<String>)>, u32, u32) = (None, 0, 0);
    let (mut wish, mut with, mut skip, mut falls): (Option<String>, Option<String>, Vec<String>, u32) = (None, None, Vec::new(), 0);
    let mut words = String::new();
    let mut here = true;
    let mut last = None;
    while here || going > 0 {
        let event = tokio::select! {
            event = all.recv() => event,
            _ = over.changed(), if here => Some(Event::Game(None)),
            // What does not end is left to itself.
            () = async { tokio::time::sleep_until(last.unwrap()).await }, if last.is_some() => return,
        };
        let mut out = Vec::new();
        match event {
            Some(Event::Game(Some(line))) => match &*read(&line).asks {
                "open" => {
                    falls = 0;
                    wish = Some(line.clone());
                    match &camera {
                        Some((_, camera)) => drop(camera.send(line)),
                        None => (camera, words) = (begin(&start, &skip, &line, &mut next, &mut going, &events), String::new()),
                    }
                    if camera.is_none() {
                        out.push(json!({ "is": "failed", "why": "start" }).to_string());
                    }
                }
                "close" => (camera, wish) = (None, None),
                "show" => tell(Told::Show),
                _ => {
                    if let Some((_, camera)) = &camera {
                        let _ = camera.send(line);
                    }
                }
            },
            Some(Event::Game(None)) | None => {
                (here, camera, wish) = (false, None, None);
                last = last.or(Some(tokio::time::Instant::now() + LAST));
            }
            Some(Event::Camera(number, Word::Line(line))) => {
                let said = read(&line);
                match &*said.is {
                    "trying" => with = said.name,
                    "refused" | "failed" => with = None,
                    "saved" => tell(Told::Saved { name: said.name.unwrap_or_default(), why: said.why.unwrap_or_default() }),
                    // Its last words, for us alone.
                    "fell" => {
                        words = said.text.unwrap_or_default();
                        continue;
                    }
                    _ => {}
                }
                // One that finishes an old film has nothing to say about the new one.
                if camera.as_ref().is_some_and(|(now, _)| *now == number) || matches!(&*said.is, "saved" | "unsaved") {
                    out.push(line);
                }
            }
            Some(Event::Camera(number, Word::Gone(code))) => {
                going -= 1;
                if camera.as_ref().is_some_and(|(now, _)| *now == number) {
                    camera = None;
                    falls += 1;
                    let blamed = with.take().filter(|_| thrown(code));
                    skip.extend(blamed.clone());
                    tell(Told::Fell { with: blamed.clone(), text: format!("{} {words}", code.map_or("?".into(), |c| format!("{:#x}", c as u32))).trim().into() });
                    if let Some(line) = wish.clone().filter(|_| falls < FALLS) {
                        out.push(json!({ "is": "changed", "name": blamed, "text": "fell" }).to_string());
                        (camera, words) = (begin(&start, &skip, &line, &mut next, &mut going, &events), String::new());
                    }
                    if camera.is_none() {
                        out.push(json!({ "is": "failed", "why": "fell" }).to_string());
                    }
                }
            }
        }
        for mut line in out.into_iter().filter(|_| here) {
            line.push('\n');
            // A game that is gone is noticed where it is listened to.
            let _ = to.write_all(line.as_bytes()).await;
        }
    }
    listen.abort();
}

/// Starts a camera and tells it at once what the game wants.
fn begin(start: &impl Fn(&[String]) -> io::Result<Worker>, skip: &[String], line: &str, next: &mut u32, going: &mut u32, events: &UnboundedSender<Event>) -> Option<(u32, Sender<String>)> {
    let Worker { to, mut from } = start(skip).ok()?;
    *next += 1;
    *going += 1;
    let (number, events) = (*next, events.clone());
    tokio::spawn(async move {
        while let Some(word) = from.recv().await {
            let gone = matches!(word, Word::Gone(_));
            if events.send(Event::Camera(number, word)).is_err() || gone {
                return;
            }
        }
        let _ = events.send(Event::Camera(number, Word::Gone(None)));
    });
    let _ = to.send(line.into());
    Some((number, to))
}

/// What a camera is started with.
#[derive(Clone, Default)]
pub struct Start {
    pub films: PathBuf,
    pub temp: PathBuf,
    pub skip: Vec<String>,
    pub voice: Option<String>,
}

fn camera(with: &Start, skip: &[String]) -> io::Result<Worker> {
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let mut command = Command::new(std::env::current_exe()?);
    command.arg(cam::WORD).arg(&with.films).arg(&with.temp);
    for name in with.skip.iter().chain(skip) {
        command.args(["--skip", name]);
    }
    if let Some(voice) = &with.voice {
        command.args(["--voice", voice]);
    }
    let mut child = command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).creation_flags(CREATE_NO_WINDOW).spawn()?;
    let (mut input, output) = (child.stdin.take().unwrap(), child.stdout.take().unwrap());
    let (to, lines) = std::sync::mpsc::channel::<String>();
    std::thread::spawn(move || {
        for line in lines {
            if writeln!(input, "{line}").is_err() {
                break;
            }
        }
    });
    let (tell, from) = unbounded_channel();
    std::thread::spawn(move || {
        for line in io::BufReader::new(output).split(b'\n').map_while(Result::ok) {
            let _ = tell.send(Word::Line(String::from_utf8_lossy(&line).into_owned()));
        }
        let _ = tell.send(Word::Gone(child.wait().ok().and_then(|s| s.code())));
    });
    Ok(Worker { to, from })
}

/// The launcher's end for one start of the game. When it is dropped, films that are not closed
/// yet still get their time.
pub struct Bridge {
    /// The flag of Java that says where to come and what to say.
    pub flag: String,
    over: watch::Sender<bool>,
}

impl Drop for Bridge {
    fn drop(&mut self) {
        self.over.send_replace(true);
    }
}

pub fn open(with: impl Fn() -> Start + Send + Sync + 'static, tell: impl Fn(Told) + Send + Sync + 'static) -> Option<Bridge> {
    let (listener, secret, flag) = crate::music::place("forum.clips")?;
    let (over, mut end) = watch::channel(false);
    let (secret, with, tell): (Arc<str>, _, _) = (secret.into(), Arc::new(with), Arc::new(tell));
    tauri::async_runtime::spawn(async move {
        let Ok(listener) = TcpListener::from_std(listener) else { return };
        loop {
            let stream = tokio::select! {
                _ = end.changed() => return,
                caller = listener.accept() => match caller {
                    Ok((stream, _)) => stream,
                    Err(_) => {
                        tokio::time::sleep(Duration::from_secs(1)).await;
                        continue;
                    }
                },
            };
            let (secret, over, with, tell) = (secret.clone(), end.clone(), with.clone(), tell.clone());
            tokio::spawn(async move { serve(stream, &secret, over, move |skip| camera(&with(), skip), move |told| tell(told)).await });
        }
    });
    Some(Bridge { flag, over })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;
    use std::sync::Mutex;
    use tokio::io::AsyncBufReadExt;

    /// A game that has come in, and the cameras it is given: each answers by a script.
    struct Game {
        lines: tokio::io::Lines<BufReader<tokio::net::tcp::OwnedReadHalf>>,
        to: tokio::net::tcp::OwnedWriteHalf,
        told: Arc<Mutex<Vec<Told>>>,
        started: Arc<Mutex<Vec<Vec<String>>>>,
        end: watch::Sender<bool>,
        served: tokio::task::JoinHandle<()>,
    }

    /// What a pretended camera does with a line: its answers, and whether it goes, with which code.
    type Script = fn(&str, u32) -> (Vec<Value>, Option<i32>);

    async fn game(script: Script) -> Game {
        let door = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let stream = TcpStream::connect(door.local_addr().unwrap()).await.unwrap();
        let (told, started) = (Arc::new(Mutex::new(Vec::new())), Arc::new(Mutex::new(Vec::new())));
        let (end, over) = watch::channel(false);
        let (tell, starts) = (told.clone(), started.clone());
        let served = tokio::spawn(async move {
            let start = move |skip: &[String]| {
                starts.lock().unwrap().push(skip.to_vec());
                let n = starts.lock().unwrap().len() as u32;
                let (to, lines) = std::sync::mpsc::channel::<String>();
                let (say, from) = unbounded_channel();
                std::thread::spawn(move || {
                    for line in lines {
                        let (answers, code) = script(&read(&line).asks, n);
                        answers.iter().for_each(|a| drop(say.send(Word::Line(a.to_string()))));
                        if code.is_some() {
                            return drop(say.send(Word::Gone(code)));
                        }
                    }
                    // Its input has ended: it closes its film.
                    let _ = say.send(Word::Line(json!({ "is": "saved", "name": "Last.mp4", "why": "film" }).to_string()));
                    let _ = say.send(Word::Gone(Some(0)));
                });
                Ok(Worker { to, from })
            };
            serve(door.accept().await.unwrap().0, "secret", over, start, move |t| tell.lock().unwrap().push(t)).await;
        });
        let (from, to) = stream.into_split();
        let mut game = Game { lines: BufReader::new(from).lines(), to, told, started, end, served };
        game.say(json!({ "secret": "secret" })).await;
        game
    }

    impl Game {
        async fn say(&mut self, v: Value) {
            self.to.write_all(format!("{v}\n").as_bytes()).await.unwrap();
        }
        async fn hear(&mut self) -> Value {
            let line = tokio::time::timeout(Duration::from_secs(5), self.lines.next_line()).await.expect("nothing is said").unwrap().unwrap();
            serde_json::from_str(&line).unwrap()
        }
    }

    #[tokio::test]
    async fn lines_go_both_ways_and_the_last_film_is_waited_for() {
        let mut g = game(|ask, _| match ask {
            "open" => (vec![json!({ "is": "trying", "name": "A" }), json!({ "is": "ready", "name": "A" })], None),
            "start" => (vec![json!({ "is": "recording", "on": true })], None),
            _ => (vec![], None),
        })
        .await;
        // Nothing is started before the player wants it. Films can be looked at without a camera.
        g.say(json!({ "do": "start" })).await;
        g.say(json!({ "do": "show" })).await;
        g.say(json!({ "do": "open", "w": 1 })).await;
        assert_eq!(g.hear().await["is"], "trying");
        assert_eq!(g.hear().await["is"], "ready");
        g.say(json!({ "do": "start" })).await;
        assert_eq!(g.hear().await["on"], true);
        // The player is done: the camera goes, and its film is still told about.
        g.say(json!({ "do": "close" })).await;
        assert_eq!(g.hear().await, json!({ "is": "saved", "name": "Last.mp4", "why": "film" }));
        // Once more; now the game is gone before its film is.
        g.say(json!({ "do": "open", "w": 1 })).await;
        g.hear().await;
        g.end.send_replace(true);
        tokio::time::timeout(Duration::from_secs(5), &mut g.served).await.unwrap().unwrap();
        let saved = || Told::Saved { name: "Last.mp4".into(), why: "film".into() };
        assert_eq!(*g.told.lock().unwrap(), [Told::Show, saved(), saved()]);
        assert_eq!(*g.started.lock().unwrap(), [vec![], Vec::<String>::new()]);
    }

    #[tokio::test]
    async fn an_encoder_that_brings_the_camera_down_is_left_out() {
        let mut g = game(|ask, n| match (ask, n) {
            ("open", 1) => (vec![json!({ "is": "trying", "name": "Bad" })], Some(0xC000_0005_u32 as i32)),
            ("open", _) => (vec![json!({ "is": "trying", "name": "Good" }), json!({ "is": "ready", "name": "Good" })], None),
            _ => (vec![], None),
        })
        .await;
        g.say(json!({ "do": "open" })).await;
        assert_eq!(g.hear().await["name"], "Bad");
        assert_eq!(g.hear().await, json!({ "is": "changed", "name": "Bad", "text": "fell" }));
        assert_eq!(g.hear().await["name"], "Good");
        assert_eq!(g.hear().await["is"], "ready");
        assert_eq!(*g.started.lock().unwrap(), [vec![], vec!["Bad".to_owned()]]);
        assert_eq!(*g.told.lock().unwrap(), [Told::Fell { with: Some("Bad".into()), text: "0xc0000005".into() }]);
    }

    #[tokio::test]
    async fn a_camera_that_always_falls_is_given_up() {
        let mut g = game(|ask, _| match ask {
            // The player has ended it by hand, or it stumbled itself: no encoder is to blame.
            "open" => (vec![json!({ "is": "trying", "name": "Any" }), json!({ "is": "fell", "text": "oh" })], Some(101)),
            _ => (vec![], None),
        })
        .await;
        g.say(json!({ "do": "open" })).await;
        for _ in 0..2 {
            assert_eq!(g.hear().await["is"], "trying");
            assert_eq!(g.hear().await, json!({ "is": "changed", "name": null, "text": "fell" }));
        }
        assert_eq!(g.hear().await["is"], "trying");
        assert_eq!(g.hear().await, json!({ "is": "failed", "why": "fell" }));
        assert!(g.started.lock().unwrap().iter().all(|skip| skip.is_empty()));
        assert_eq!(g.told.lock().unwrap()[0], Told::Fell { with: None, text: "0x65 oh".into() });
        // Asked again, it is tried again.
        g.say(json!({ "do": "open" })).await;
        assert_eq!(g.hear().await["is"], "trying");
    }

    #[tokio::test]
    async fn a_stranger_is_shown_out() {
        let door = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let mut stream = TcpStream::connect(door.local_addr().unwrap()).await.unwrap();
        stream.write_all(b"{\"secret\":\"guess\"}\n{\"do\":\"open\"}\n").await.unwrap();
        let (_end, over) = watch::channel(false);
        serve(door.accept().await.unwrap().0, "secret", over, |_| unreachable!(), |_| unreachable!()).await;
    }
}
