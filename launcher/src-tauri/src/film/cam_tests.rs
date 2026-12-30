//! The camera as the launcher runs it, with a pretended game on the other side.

use super::*;
use crate::film::mp4::{lengths, look, packets};

fn open(w: u32, h: u32) -> Open {
    serde_json::from_value(json!({ "w": w, "h": h, "now": clock(), "pid": std::process::id() })).unwrap()
}

#[test]
fn the_word_is_looked_for_first() {
    let words = |all: &[&str]| given(all.iter().map(|w| w.to_string()));
    assert_eq!(words(&[]), None);
    assert_eq!(words(&["forum-launcher://login"]), None);
    assert_eq!(words(&["--film", "C:\\films"]), None);
    let given = words(&["--film", "C:\\films", "C:\\temp", "--skip", "AMD", "--voice", "{1}", "--skip", "Intel", "--new", "1"]).unwrap();
    assert_eq!(given, Given { films: "C:\\films".into(), temp: "C:\\temp".into(), skip: vec!["AMD".into(), "Intel".into()], voice: Some("{1}".into()) });
}

#[test]
fn a_forgotten_film_leaves_room_for_the_game() {
    const GB: u64 = 1 << 30;
    let spare = |free: u64, whole: u64| Disk::new((free, whole)).spare;
    // A large disk keeps five gigabytes, a small one a twentieth of itself.
    assert_eq!(spare(200 * GB, 1000 * GB), 5 * GB);
    assert_eq!(spare(20 * GB, 60 * GB), 3 * GB);
    // On one that is nearly full a short film still fits.
    assert_eq!(spare(4 * GB, 500 * GB), 2 * GB);
    assert_eq!(spare(GB / 2, 500 * GB), ROOM);
    // 135 MB a minute: ten minutes and two minutes before the end the player hears of it, once each.
    let minute = 135 << 20;
    let mut disk = Disk::new((20 * GB, 1000 * GB));
    let (mut told, mut free) = (Vec::new(), 20 * GB);
    let end = loop {
        match disk.rest(free, minute) {
            Rest::Minutes(left) => told.push(left),
            Rest::Nothing => break free,
            Rest::Enough => {}
        }
        // Looked at every few seconds.
        free -= minute / 15;
    };
    assert_eq!(told, [9, 1]);
    assert!(end <= 5 * GB && end > 5 * GB - minute, "{end}");
    // Room that was made is seen, and its end told of again.
    let mut disk = Disk::new((20 * GB, 1000 * GB));
    assert_eq!(disk.rest(6 * GB, minute), Rest::Minutes(7));
    assert_eq!(disk.rest(6 * GB, minute), Rest::Enough);
    assert_eq!(disk.rest(12 * GB, minute), Rest::Enough);
    assert_eq!(disk.rest(6 * GB, minute), Rest::Minutes(7));
    // A film that is begun with little room is told at once how long it can be.
    assert_eq!(Disk::new((GB / 2, 500 * GB)).rest(GB / 2, minute), Rest::Minutes(1));
}

#[test]
fn a_film_keeps_the_shape_of_the_window() {
    assert_eq!(fit(1920, 1080, 1080), (1920, 1080));
    assert_eq!(fit(2560, 1440, 1080), (1920, 1080));
    assert_eq!(fit(1366, 705, 720), (1360, 704));
    // Nothing is made bigger than it is.
    assert_eq!(fit(854, 480, 1080), (848, 480));
    assert_eq!(fit(3440, 1440, 1080), (2576, 1080));
    assert_eq!(fit(1080, 1920, 720), (720, 1280));
    // A window may be as small as a stamp or as wide as three screens.
    assert_eq!(fit(1, 1, 1080), (128, 16));
    let (w, h) = fit(7680, 1440, 1440);
    assert!(w <= 4096 && h % 2 == 0 && w % 16 == 0, "{w} {h}");
    let mut asked = open(1920, 1080);
    asked.fine = 100.;
    assert!(shape(&asked, 1080, 60).peak <= 162_000_000);
    asked.fine = 1.;
    assert!((17_000_000..19_000_000).contains(&shape(&asked, 1080, 60).bits));
}

#[test]
fn a_player_who_chose_gets_that() {
    let mut asked = open(1920, 1080);
    assert_eq!(wishes(&asked, true), [(1080, 60), (1080, 30), (720, 30)]);
    asked.lines = 1440;
    asked.fps = 60;
    // A card that cannot do it is asked for the usual; the processor is not asked twice.
    assert_eq!(wishes(&asked, true), [(1440, 60), (1080, 60), (1080, 30), (720, 30)]);
    assert_eq!(wishes(&asked, false), [(1440, 60)]);
}

/// These games go by the clock, and two at once would take the computer from each other.
static ONE: Mutex<()> = Mutex::new(());

/// The other side: what the mod does.
struct Game {
    /// When its first picture was told of, by the clock of the game.
    first: Option<i64>,
    _one: std::sync::MutexGuard<'static, ()>,
    tell: Sender<Event>,
    heard: Arc<Mutex<Vec<Value>>>,
    camera: Option<std::thread::JoinHandle<()>>,
    dir: tempfile::TempDir,
    view: Option<(usize, Value)>,
    slot: usize,
    /// Pictures the graphics card has not given back yet, by the moments they were taken.
    away: std::collections::VecDeque<i64>,
}

/// The graphics card gives its pictures back so late, in nanoseconds.
const LAG: i64 = 120_000_000;

impl Game {
    /// None on a computer without media.
    fn start() -> Option<Self> {
        mf::api()?;
        let one = ONE.lock().unwrap_or_else(|e| e.into_inner());
        let dir = tempfile::tempdir().unwrap();
        let given = Given { films: dir.path().join("films"), temp: dir.path().join("temp"), ..Given::default() };
        let (tell, events) = std::sync::mpsc::channel();
        let heard = Arc::new(Mutex::new(Vec::new()));
        let (own, told) = (tell.clone(), heard.clone());
        let camera = std::thread::spawn(move || run(&given, own, events, move |v| told.lock().unwrap().push(v)));
        Some(Self { first: None, _one: one, tell, heard, camera: Some(camera), dir, view: None, slot: 0, away: Default::default() })
    }

    fn say(&self, v: Value) {
        self.tell.send(Event::Said(v.to_string(), clock())).unwrap();
    }

    fn wait(&self, is: &str) -> Value {
        let end = Instant::now() + Duration::from_secs(60);
        loop {
            let mut heard = self.heard.lock().unwrap();
            if let Some(i) = heard.iter().position(|v| v["is"] == is) {
                return heard.remove(i);
            }
            assert!(Instant::now() < end, "no {is} in {heard:?}");
            drop(heard);
            std::thread::sleep(Duration::from_millis(5));
        }
    }

    fn open(&mut self, more: Value) -> Value {
        let mut ask = json!({ "do": "open", "w": 640, "h": 360, "now": clock(), "pid": std::process::id(), "names": ["Видео", "Вместе", "Игра", "Микрофон"], "about": { "game": "26.4" } });
        more.as_object().unwrap().iter().for_each(|(k, v)| ask[k] = v.clone());
        self.say(ask);
        let ready = self.wait("ready");
        use std::os::windows::io::AsRawHandle;
        // As Java opens it: whoever has it may delete it.
        let file = std::fs::OpenOptions::new().read(true).write(true).open(ready["path"].as_str().unwrap()).unwrap();
        let view = unsafe {
            let hold = CreateFileMappingW(HANDLE(file.as_raw_handle()), None, PAGE_READWRITE, 0, 0, PCWSTR::null()).unwrap();
            MapViewOfFile(hold, FILE_MAP_ALL_ACCESS, 0, 0, 0).Value as usize
        };
        self.view = Some((view, ready.clone()));
        ready
    }

    /// Draws for so long; false when no place was free for most of it.
    fn draw(&mut self, seconds: f64, fps: f64) {
        let (view, ready) = self.view.clone().unwrap();
        let n = |k: &str| ready[k].as_u64().unwrap() as usize;
        let start = Instant::now();
        let mut i = 0;
        while start.elapsed().as_secs_f64() < seconds {
            self.away.push_back(clock());
            while let Some(at) = self.away.pop_front_if(|at| *at <= clock() - LAG) { unsafe {
                let state = AtomicU32::from_ptr((view + self.slot * 64) as *mut u32);
                if state.load(Ordering::Acquire) == 0 {
                    let to = std::slice::from_raw_parts_mut((view + n("front") + self.slot * n("size")) as *mut u8, n("w") * n("h") * 3 / 2);
                    to.fill(60 + (i % 100) as u8);
                    state.store(1, Ordering::Release);
                    self.first.get_or_insert(at);
                    self.say(json!({ "do": "shot", "slot": self.slot, "at": at }));
                    self.slot = (self.slot + 1) % n("slots");
                }
            } }
            i += 1;
            std::thread::sleep(Duration::from_secs_f64((i as f64 / fps - start.elapsed().as_secs_f64()).max(0.001)));
        }
    }

    fn film(&self, name: &Value) -> PathBuf {
        self.dir.path().join("films").join(name.as_str().unwrap())
    }

    /// The game goes. Says between what lengths, in seconds, a film from the first picture up to now may be.
    fn end(&mut self) -> std::ops::RangeInclusive<f64> {
        let first = self.first.unwrap_or(i64::MAX);
        let long = |now: i64| now.saturating_sub(first) as f64 / 1e9;
        let least = long(clock());
        self.tell.send(Event::Gone).unwrap();
        self.camera.take().unwrap().join().unwrap();
        // A picture stands on the nearest step of the film.
        least - 0.05..=long(clock()) + 0.05
    }

    /// The longest time one picture was shown in a film: a busy computer has halts.
    fn halt(film: &Path) -> f64 {
        lengths(&std::fs::read(film).unwrap())[0].iter().max().map_or(0., |long| *long as f64 / SCALE as f64)
    }
}

#[test]
fn a_game_is_filmed() {
    let Some(mut game) = Game::start() else { return };
    let ready = game.open(json!({ "keep": 2, "lines": 360, "fps": 30 }));
    assert_eq!((ready["w"].as_u64(), ready["h"].as_u64(), ready["fps"].as_u64()), (Some(640), Some(360), Some(30)));
    game.draw(2.5, 40.);
    game.say(json!({ "do": "start", "why": "film" }));
    assert_eq!(game.wait("recording")["on"], true);
    game.say(json!({ "do": "mark", "kind": "win", "at": clock() + 500_000_000 }));
    game.draw(2., 40.);
    game.say(json!({ "do": "save", "seconds": 2, "why": "key" }));
    game.say(json!({ "do": "stop" }));
    assert_eq!(game.wait("recording")["on"], false);
    game.draw(1., 40.);
    let (a, b) = (game.wait("saved"), game.wait("saved"));
    for saved in [&a, &b] {
        let path = game.film(&saved["name"]);
        let found = look(std::fs::File::open(&path).unwrap()).unwrap().unwrap();
        // A film begins with a picture that can stand alone, and there is one every second.
        let halt = Game::halt(&path);
        let (least, most) = if saved["why"] == "key" { (1.9, 3.1 + halt) } else { (1.9 - halt.max(0.5), 3.) };
        assert!((least..most).contains(&found.seconds), "{saved} {} s, halt {halt}", found.seconds);
        assert_eq!((found.w, found.h, found.sounds), (640, 360, 1));
        let note: Value = serde_json::from_slice(&found.note.unwrap()).unwrap();
        assert_eq!((&note["game"], &note["fps"], &note["voice"], &note["why"]), (&json!("26.4"), &json!(30), &json!(false), &saved["why"]));
        let tracks = packets(&std::fs::read(&path).unwrap());
        let sound = tracks[1].len() as f64 * 1024. / 48_000.;
        assert!((sound - found.seconds).abs() < 0.15, "{sound} s of sound for {} s", found.seconds);
        assert!(tracks[0].len() > 10);
    }
    game.end();
    // Nothing is left of what both had in their memory, except when a game still holds it.
    assert!(std::fs::read_dir(game.dir.path().join("temp")).unwrap().count() <= 1);
}

#[test]
fn a_film_is_closed_when_the_game_goes() {
    let Some(mut game) = Game::start() else { return };
    game.open(json!({ "lines": 360, "fps": 30, "sound": "none" }));
    game.say(json!({ "do": "start", "why": "film" }));
    game.draw(1.5, 30.);
    let long = game.end();
    let saved = game.wait("saved");
    let found = look(std::fs::File::open(game.film(&saved["name"])).unwrap()).unwrap().unwrap();
    assert!(long.contains(&found.seconds), "{} s of {long:?}", found.seconds);
    assert_eq!(found.sounds, 0);
}

#[test]
fn a_computer_that_stood_still_does_not_stop_the_film() {
    let Some(mut game) = Game::start() else { return };
    game.open(json!({ "lines": 360, "fps": 30, "sound": "none" }));
    let (view, ready) = game.view.clone().unwrap();
    let slots = ready["slots"].as_u64().unwrap() as usize;
    let state = |i: usize| unsafe { AtomicU32::from_ptr((view + i * 64) as *mut u32) };
    // Every place is taken before the camera has looked at one, and all pictures are long over.
    let old = clock() - 900_000_000;
    std::thread::sleep(Duration::from_millis(1000));
    for round in 0..3 {
        for i in 0..slots {
            state(i).store(1, Ordering::Release);
            game.say(json!({ "do": "shot", "slot": i, "at": old + (round * 8 + i as i64) * 10_000_000 }));
        }
        std::thread::sleep(Duration::from_millis(400));
        // The game may wait for any of them, so none is kept.
        assert!((0..slots).all(|i| state(i).load(Ordering::Acquire) == 0));
    }
    game.end();
}

#[test]
fn a_place_without_a_picture_is_no_frame() {
    let Some(mut game) = Game::start() else { return };
    let ready = game.open(json!({ "lines": 360, "fps": 30, "sound": "none" }));
    game.say(json!({ "do": "start", "why": "film" }));
    // The game may still speak of pictures it gave to the camera that was here before this one.
    for slot in 0..ready["slots"].as_u64().unwrap() {
        game.say(json!({ "do": "shot", "slot": slot, "at": clock() }));
        std::thread::sleep(Duration::from_millis(40));
    }
    game.end();
    assert_eq!(game.wait("unsaved")["empty"], true);
}

#[test]
fn a_still_game_goes_on_in_the_film() {
    let Some(mut game) = Game::start() else { return };
    game.open(json!({ "lines": 360, "fps": 30, "sound": "none" }));
    game.say(json!({ "do": "start", "why": "film" }));
    game.draw(0.5, 30.);
    // The window is hidden: no picture comes.
    std::thread::sleep(Duration::from_millis(2500));
    let long = game.end();
    let saved = game.wait("saved");
    let path = game.film(&saved["name"]);
    let found = look(std::fs::File::open(&path).unwrap()).unwrap().unwrap();
    assert!(long.contains(&found.seconds) && found.seconds > 2.4, "{} s of {long:?}", found.seconds);
    // It is not one picture for all that time: an editor could not cut there.
    assert!(packets(&std::fs::read(&path).unwrap())[0].len() > 6);
}
