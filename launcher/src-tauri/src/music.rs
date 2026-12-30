//! What plays on the computer, for the island of the game, and its buttons back to the
//! player. Windows and Linux know the track of every player and of every tab of a browser
//! (players.rs, players_linux.rs), so nobody signs in anywhere; macOS tells only of the players
//! that let themselves be asked (players_macos.rs). On Android the process of the game does the
//! same by itself, see GameMusic.kt.
//!
//! Every start of the game gets a port on 127.0.0.1 and a secret. Forum Client comes there
//! only while its player keeps the music on, says the secret in the first line, and from
//! then on both sides send JSON, one message a line. Nothing leaves the computer, and
//! nothing is written to a file or a log.

use std::future::Future;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::Duration;

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::{AsyncBufRead, AsyncBufReadExt, AsyncReadExt, AsyncWrite, AsyncWriteExt, BufReader};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use tokio::task::JoinSet;

use crate::players::Players;

/// The game says the secret at once; a stranger who keeps silent is shown out.
const HELLO: Duration = Duration::from_secs(5);
/// The game never says more than this in one message.
const LINE: u64 = 1024;
/// A cover is a small square, so a longer one is some mistake and stays here.
pub const COVER: usize = 200 * 1024;
/// How many may stand at the door; the game needs one place.
const CALLERS: usize = 4;

/// What the island may open when nothing plays. The game sends a name from this list and
/// nothing else, so it cannot make the launcher open whatever it likes.
#[derive(Serialize)]
pub struct Service {
    name: &'static str,
    title: &'static str,
    /// The colour of our own mark beside the title.
    color: &'static str,
    /// How its app is called in the Start menu.
    #[serde(skip)]
    #[cfg_attr(not(windows), allow(dead_code))]
    pub apps: &'static [&'static str],
    #[serde(skip)]
    pub site: &'static str,
}

const SERVICES: [Service; 6] = [
    Service { name: "yandex", title: "Яндекс Музыка", color: "#ffcc00", apps: &["Яндекс Музыка", "Yandex Music"], site: "https://music.yandex.ru/" },
    Service { name: "vk", title: "VK Музыка", color: "#3d8bff", apps: &["VK Музыка", "VK Music"], site: "https://vk.com/audio" },
    Service { name: "zvuk", title: "Звук", color: "#a46bff", apps: &["Звук", "Zvuk"], site: "https://zvuk.com/" },
    Service { name: "spotify", title: "Spotify", color: "#1ed760", apps: &["Spotify"], site: "https://open.spotify.com/" },
    Service { name: "youtube", title: "YouTube Music", color: "#ff4058", apps: &["YouTube Music"], site: "https://music.youtube.com/" },
    Service { name: "soundcloud", title: "SoundCloud", color: "#ff7a1a", apps: &["SoundCloud"], site: "https://soundcloud.com/" },
];

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Track {
    /// The player or the browser, in words.
    pub app: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    /// Seconds played and the whole length, 0 when the player does not tell. The game moves
    /// the time on by itself, at this rate.
    pub at: f64,
    pub of: f64,
    pub rate: f64,
    pub playing: bool,
    /// What the player lets others do: toggle, next, previous, seek.
    pub can: Vec<&'static str>,
    /// The number of its cover, or 0.
    pub cover: u32,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(tag = "state", rename_all = "lowercase")]
pub enum Now {
    /// The player switched the music off in the launcher.
    Off,
    #[default]
    Idle,
    Track(Track),
}

/// A square PNG. It is sent once, before the first track that has its number.
#[derive(Debug, PartialEq)]
pub struct Cover {
    pub number: u32,
    pub png: Vec<u8>,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Shot {
    pub now: Now,
    pub cover: Option<Arc<Cover>>,
}

#[derive(Debug, Deserialize, PartialEq)]
#[serde(tag = "do", rename_all = "lowercase")]
pub enum Press {
    Toggle,
    Next,
    Previous,
    Seek { to: f64 },
    Open { name: String },
}

#[derive(Deserialize)]
struct Hello {
    secret: String,
}

/// Whether the game already knows all this: its own clock runs on between two messages.
pub fn expected(old: &Shot, passed: Duration, new: &Shot) -> bool {
    let (Now::Track(a), Now::Track(b)) = (&old.now, &new.now) else { return old == new };
    let at = a.at + if a.playing { passed.as_secs_f64() * a.rate } else { 0.0 };
    (b.at - at).abs() < 1.0 && Track { at: b.at, ..a.clone() } == *b && old.cover == new.cover
}

/// The players of this computer; the tests bring one of their own.
pub trait Player: Send + Sync + 'static {
    /// Tells what plays, at once and after every change, until it is dropped.
    fn follow(&self, news: &watch::Sender<Shot>) -> impl Future<Output = ()> + Send;
    fn press(&self, press: Press);
    fn open(&self, service: &'static Service);
}

/// Short text without control characters: a title may hold anything.
pub fn clip(text: &str) -> String {
    text.trim().chars().filter(|c| !c.is_control()).take(200).collect()
}

/// The next message, or None when the other side has left or says too much.
pub async fn hear(from: &mut (impl AsyncBufRead + Unpin)) -> Option<String> {
    let mut text = Vec::new();
    from.take(LINE).read_until(b'\n', &mut text).await.ok()?;
    if text.pop() != Some(b'\n') {
        return None;
    }
    // A line that is not text is skipped like any other that means nothing.
    Some(String::from_utf8(text).unwrap_or_default())
}

/// Whether the visitor says the secret of this start of the game.
pub async fn knows(from: &mut (impl AsyncBufRead + Unpin), secret: &str) -> bool {
    let hello = tokio::time::timeout(HELLO, hear(from)).await.ok().flatten();
    hello.is_some_and(|text| serde_json::from_str(&text).is_ok_and(|h: Hello| h.secret == secret))
}

/// A door for one start of the game: where it comes, what it says there, and the flag of Java that tells it both.
pub fn place(name: &str) -> Option<(std::net::TcpListener, String, String)> {
    let listener = std::net::TcpListener::bind(("127.0.0.1", 0)).ok()?;
    listener.set_nonblocking(true).ok()?;
    let secret = hex::encode(rand::random::<[u8; 16]>());
    let flag = format!("-D{name}={}:{secret}", listener.local_addr().ok()?.port());
    Some((listener, secret, flag))
}

async fn say(to: &mut (impl AsyncWrite + Unpin), message: &impl Serialize) -> Option<()> {
    let mut text = serde_json::to_vec(message).ok()?;
    text.push(b'\n');
    to.write_all(&text).await.ok()
}

/// Tells the settings that a game listens, until it leaves.
struct Place<F: Fn(bool)>(F);

impl<F: Fn(bool)> Drop for Place<F> {
    fn drop(&mut self) {
        (self.0)(false);
    }
}

/// One visitor, from the secret to the moment it leaves.
async fn serve(stream: TcpStream, secret: &str, mut on: watch::Receiver<bool>, player: impl Player, seat: impl Fn(bool)) {
    let _ = stream.set_nodelay(true);
    let (from, mut to) = stream.into_split();
    let mut from = BufReader::new(from);
    if !knows(&mut from, secret).await {
        return;
    }
    seat(true);
    let _place = Place(seat);
    // Only the newest state waits for a game that is slow to listen.
    let (news, mut seen) = watch::channel(Shot::default());
    let switch = on.clone();
    let follow = async {
        loop {
            if *on.borrow_and_update() {
                tokio::select! {
                    _ = player.follow(&news) => return,
                    changed = on.changed() => if changed.is_err() { return },
                }
            } else {
                news.send_replace(Shot { now: Now::Off, cover: None });
                if on.changed().await.is_err() {
                    return;
                }
            }
        }
    };
    let listen = async {
        while let Some(text) = hear(&mut from).await {
            // What this launcher does not know yet is no reason to part.
            let Ok(press) = serde_json::from_str(&text) else { continue };
            match press {
                Press::Open { name } => {
                    if let Some(service) = SERVICES.iter().find(|s| s.name == name) {
                        player.open(service);
                    }
                }
                press if *switch.borrow() => player.press(press),
                _ => {}
            }
        }
    };
    let tell = async {
        let mut has = 0;
        say(&mut to, &json!({ "services": SERVICES })).await?;
        while seen.changed().await.is_ok() {
            let mut shot = seen.borrow_and_update().clone();
            if let Now::Track(track) = &mut shot.now {
                let cover = shot.cover.filter(|c| c.png.len() <= COVER);
                track.cover = cover.as_ref().map_or(0, |c| c.number);
                if let Some(cover) = cover.filter(|c| c.number != has) {
                    let png = base64::engine::general_purpose::STANDARD.encode(&cover.png);
                    say(&mut to, &json!({ "cover": cover.number, "png": png })).await?;
                    has = cover.number;
                }
            }
            say(&mut to, &shot.now).await?;
        }
        Some(())
    };
    tokio::select! {
        _ = follow => {}
        _ = listen => {}
        _ = tell => {}
    }
}

/// Lets in whoever knows the secret; the rest leave without an answer.
async fn door<P: Player>(
    listener: TcpListener,
    secret: String,
    on: watch::Receiver<bool>,
    player: impl Fn() -> P,
    seat: impl Fn(bool) + Clone + Send + 'static,
) {
    let secret: Arc<str> = secret.into();
    let mut visitors = JoinSet::new();
    loop {
        tokio::select! {
            caller = listener.accept() => match caller {
                Ok((stream, _)) if visitors.len() < CALLERS => {
                    let (secret, on, player, seat) = (secret.clone(), on.clone(), player(), seat.clone());
                    visitors.spawn(async move { serve(stream, &secret, on, player, seat).await });
                }
                Ok(_) => {}
                Err(_) => tokio::time::sleep(Duration::from_secs(1)).await,
            },
            Some(_) = visitors.join_next() => {}
        }
    }
}

/// The launcher's end for one start of the game; dropping it shows the game out.
pub struct Bridge {
    /// The flag of Java that says where to come and what to say.
    pub flag: String,
    task: tauri::async_runtime::JoinHandle<()>,
}

impl Drop for Bridge {
    fn drop(&mut self) {
        self.task.abort();
    }
}

pub fn open(app: &AppHandle) -> Option<Bridge> {
    let (listener, secret, flag) = place("forum.music")?;
    let on = app.state::<crate::AppState>().music.subscribe();
    let app = app.clone();
    let seat = move |here: bool| {
        let games = &app.state::<crate::AppState>().listening;
        let left = if here { games.fetch_add(1, Ordering::SeqCst) + 1 } else { games.fetch_sub(1, Ordering::SeqCst) - 1 };
        let _ = app.emit("music", left > 0);
    };
    let task = tauri::async_runtime::spawn(async move {
        if let Ok(listener) = TcpListener::from_std(listener) {
            door(listener, secret, on, Players::default, seat).await;
        }
    });
    Some(Bridge { flag, task })
}

/// What the settings show: whether a game listens, and what plays at this moment.
pub async fn state(app: &AppHandle) -> serde_json::Value {
    let (news, mut seen) = watch::channel(Shot::default());
    let players = Players::default();
    let looked = async {
        tokio::select! {
            _ = players.follow(&news) => {}
            _ = seen.changed() => {}
        }
    };
    let _ = tokio::time::timeout(Duration::from_secs(4), looked).await;
    let now = news.borrow().now.clone();
    json!({ "game": app.state::<crate::AppState>().listening.load(Ordering::SeqCst) > 0, "now": now })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;
    use std::sync::atomic::AtomicUsize;
    use std::sync::Mutex;
    use tokio::net::tcp::{OwnedReadHalf, OwnedWriteHalf};

    /// A player whose music the test decides on.
    #[derive(Clone)]
    struct Fake(Arc<Inner>);
    struct Inner {
        now: watch::Sender<Shot>,
        pressed: Mutex<Vec<String>>,
        followed: AtomicUsize,
        seats: AtomicUsize,
    }

    impl Player for Fake {
        async fn follow(&self, news: &watch::Sender<Shot>) {
            self.0.followed.fetch_add(1, Ordering::SeqCst);
            let _left = Place(|_| {
                self.0.followed.fetch_sub(1, Ordering::SeqCst);
            });
            let mut now = self.0.now.subscribe();
            loop {
                news.send_replace(now.borrow_and_update().clone());
                now.changed().await.unwrap();
            }
        }
        fn press(&self, press: Press) {
            self.0.pressed.lock().unwrap().push(format!("{press:?}"));
        }
        fn open(&self, service: &'static Service) {
            self.0.pressed.lock().unwrap().push(service.site.to_owned());
        }
    }

    fn playing(title: &str, cover: Option<(u32, usize)>) -> Shot {
        let track = Track { app: "Плеер".into(), title: title.into(), playing: true, rate: 1.0, can: vec!["toggle"], ..Default::default() };
        Shot { now: Now::Track(track), cover: cover.map(|(number, size)| Arc::new(Cover { number, png: vec![7; size] })) }
    }

    /// Opens the door for one start of the game.
    async fn start(fake: &Fake, on: &watch::Sender<bool>, secret: &str) -> u16 {
        let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let (player, seats) = (fake.clone(), fake.clone());
        let seat = move |here: bool| {
            if here { seats.0.seats.fetch_add(1, Ordering::SeqCst) } else { seats.0.seats.fetch_sub(1, Ordering::SeqCst) };
        };
        tokio::spawn(door(listener, secret.to_owned(), on.subscribe(), move || player.clone(), seat));
        port
    }

    fn fake() -> Fake {
        let now = watch::Sender::new(playing("Первая", None));
        Fake(Arc::new(Inner { now, pressed: Mutex::default(), followed: AtomicUsize::new(0), seats: AtomicUsize::new(0) }))
    }

    struct Game(BufReader<OwnedReadHalf>, OwnedWriteHalf);

    impl Game {
        async fn come(port: u16, secret: &str) -> Game {
            let (from, to) = TcpStream::connect(("127.0.0.1", port)).await.unwrap().into_split();
            let mut game = Game(BufReader::new(from), to);
            game.say(format!("{{\"secret\":\"{secret}\"}}").as_bytes()).await;
            game
        }
        async fn say(&mut self, line: &[u8]) {
            let _ = self.1.write_all(&[line, b"\n"].concat()).await;
        }
        /// The next message, or None when the launcher has hung up.
        async fn hear(&mut self) -> Option<Value> {
            let mut line = String::new();
            let read = tokio::time::timeout(Duration::from_secs(20), self.0.read_line(&mut line)).await.expect("silence");
            (read.unwrap_or(0) > 0).then(|| serde_json::from_str(&line).unwrap())
        }
    }

    /// Waits for what another task is about to do.
    async fn until(done: impl Fn() -> bool) {
        for _ in 0..500 {
            if done() {
                return;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        panic!("it did not happen");
    }

    #[tokio::test]
    async fn only_the_secret_opens_the_door() {
        let (fake, on) = (fake(), watch::Sender::new(true));
        let port = start(&fake, &on, "верный").await;
        for wrong in ["", "верны", "верный ", "ВЕРНЫЙ"] {
            assert_eq!(Game::come(port, wrong).await.hear().await, None, "{wrong}");
        }
        for wrong in [&b"{}"[..], b"\"\xff\xfe\"", b"GET / HTTP/1.1", &[b'x'; 5000]] {
            let (from, to) = TcpStream::connect(("127.0.0.1", port)).await.unwrap().into_split();
            let mut game = Game(BufReader::new(from), to);
            game.say(wrong).await;
            assert_eq!(game.hear().await, None);
        }
        assert_eq!((fake.0.followed.load(Ordering::SeqCst), fake.0.seats.load(Ordering::SeqCst)), (0, 0));
        // Neither a guesser nor a crowd that keeps silent shuts the game out for good.
        let crowd: Vec<_> = futures_util::future::join_all((0..CALLERS).map(|_| TcpStream::connect(("127.0.0.1", port)))).await;
        assert_eq!(Game::come(port, "верный").await.hear().await, None);
        drop(crowd);
        until(|| fake.0.seats.load(Ordering::SeqCst) == 0).await;
        tokio::time::sleep(Duration::from_millis(100)).await;
        let mut game = Game::come(port, "верный").await;
        assert_eq!(game.hear().await.unwrap()["services"][0]["title"], "Яндекс Музыка");
        assert_eq!(game.hear().await.unwrap()["title"], "Первая");
    }

    #[tokio::test]
    async fn broken_lines_are_skipped_and_endless_ones_end_it() {
        let (fake, on) = (fake(), watch::Sender::new(true));
        let port = start(&fake, &on, "s").await;
        let mut game = Game::come(port, "s").await;
        for line in [&b""[..], b"{", b"[]", b"null", b"\xff\x00", b"{\"do\":\"dance\"}", b"{\"do\":\"seek\"}", b"{\"do\":\"seek\",\"to\":\"x\"}"] {
            game.say(line).await;
        }
        game.say(b"{\"do\":\"seek\",\"to\":73.5}").await;
        game.say(b"{\"do\":\"next\",\"extra\":1}\r").await;
        // Only the names of the list open something.
        game.say(b"{\"do\":\"open\",\"name\":\"https://example.com\"}").await;
        game.say(b"{\"do\":\"open\",\"name\":\"calc.exe\"}").await;
        game.say(b"{\"do\":\"open\",\"name\":\"zvuk\"}").await;
        until(|| fake.0.pressed.lock().unwrap().len() >= 3).await;
        assert_eq!(*fake.0.pressed.lock().unwrap(), ["Seek { to: 73.5 }", "Next", "https://zvuk.com/"]);
        game.say(&[b' '; 2000]).await;
        while game.hear().await.is_some() {}
        until(|| fake.0.seats.load(Ordering::SeqCst) == 0 && fake.0.followed.load(Ordering::SeqCst) == 0).await;
    }

    #[tokio::test]
    async fn a_cover_comes_once_and_a_huge_one_not_at_all() {
        let (fake, on) = (fake(), watch::Sender::new(true));
        fake.0.now.send_replace(playing("С обложкой", Some((3, COVER))));
        let port = start(&fake, &on, "s").await;
        let mut game = Game::come(port, "s").await;
        game.hear().await.unwrap();
        let cover = game.hear().await.unwrap();
        assert_eq!((cover["cover"].as_u64(), cover["png"].as_str().unwrap().len()), (Some(3), COVER.div_ceil(3) * 4));
        assert_eq!(game.hear().await.unwrap()["cover"], 3);
        fake.0.now.send_replace(playing("Та же обложка", Some((3, COVER))));
        let track = game.hear().await.unwrap();
        assert_eq!((track["title"].as_str(), track["cover"].as_u64()), (Some("Та же обложка"), Some(3)));
        fake.0.now.send_replace(playing("Огромная", Some((4, COVER + 1))));
        let track = game.hear().await.unwrap();
        assert_eq!((track["title"].as_str(), track["cover"].as_u64()), (Some("Огромная"), Some(0)));
        // A late game gets the last word only, whatever was said while it did not listen.
        for n in 0..1000 {
            fake.0.now.send_replace(playing(&format!("Трек {n}"), None));
        }
        assert_eq!(game.hear().await.unwrap()["title"], "Трек 999");
    }

    #[tokio::test]
    async fn the_player_leaves_and_the_switch_works() {
        let (fake, on) = (fake(), watch::Sender::new(true));
        let port = start(&fake, &on, "s").await;
        let mut game = Game::come(port, "s").await;
        game.hear().await.unwrap();
        assert_eq!(game.hear().await.unwrap()["state"], "track");
        fake.0.now.send_replace(Shot::default());
        assert_eq!(game.hear().await.unwrap(), json!({ "state": "idle" }));
        on.send_replace(false);
        assert_eq!(game.hear().await.unwrap(), json!({ "state": "off" }));
        // Switched off, the launcher does not even look at the players.
        until(|| fake.0.followed.load(Ordering::SeqCst) == 0).await;
        fake.0.now.send_replace(playing("Тайная", None));
        game.say(b"{\"do\":\"toggle\"}").await;
        // A service opens all the same: once it has, the press before it has been read too.
        game.say(b"{\"do\":\"open\",\"name\":\"zvuk\"}").await;
        until(|| !fake.0.pressed.lock().unwrap().is_empty()).await;
        on.send_replace(true);
        assert_eq!(game.hear().await.unwrap()["title"], "Тайная");
        assert_eq!(*fake.0.pressed.lock().unwrap(), ["https://zvuk.com/"]);
        assert_eq!(fake.0.seats.load(Ordering::SeqCst), 1);
        drop(game);
        until(|| fake.0.seats.load(Ordering::SeqCst) == 0 && fake.0.followed.load(Ordering::SeqCst) == 0).await;
    }

    #[tokio::test]
    async fn two_games_do_not_mix() {
        let (fake, on) = (fake(), watch::Sender::new(true));
        let (one, two) = (start(&fake, &on, "один").await, start(&fake, &on, "два").await);
        assert_eq!(Game::come(one, "два").await.hear().await, None);
        assert_eq!(Game::come(two, "один").await.hear().await, None);
        let (mut a, mut b) = (Game::come(one, "один").await, Game::come(two, "два").await);
        for game in [&mut a, &mut b] {
            game.hear().await.unwrap();
            assert_eq!(game.hear().await.unwrap()["title"], "Первая");
        }
        drop(a);
        until(|| fake.0.seats.load(Ordering::SeqCst) == 1).await;
        fake.0.now.send_replace(playing("Вторая", None));
        assert_eq!(b.hear().await.unwrap()["title"], "Вторая");
        b.say(b"{\"do\":\"previous\"}").await;
        until(|| *fake.0.pressed.lock().unwrap() == ["Previous"]).await;
    }

    #[test]
    fn titles_are_short_and_plain() {
        assert_eq!(clip("  Песня\n\u{7}о\tлете "), "Песняолете");
        assert_eq!(clip(&"я".repeat(5000)).chars().count(), 200);
    }

    /// The real players of this computer for a game or for Bench of the mod: writes the
    /// flag for Java to the file FORUM_MUSIC and serves until the file is gone.
    #[tokio::test]
    #[ignore = "waits for a game"]
    async fn a_game_hears_the_real_players() {
        let file = std::env::var("FORUM_MUSIC").expect("FORUM_MUSIC names a file");
        let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
        let secret = hex::encode(rand::random::<[u8; 16]>());
        std::fs::write(&file, format!("-Dforum.music={}:{secret}", listener.local_addr().unwrap().port())).unwrap();
        let on = watch::Sender::new(true);
        tokio::spawn(door(listener, secret, on.subscribe(), Players::default, |_| {}));
        while std::path::Path::new(&file).exists() {
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }
}
