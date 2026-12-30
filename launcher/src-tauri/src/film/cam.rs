//! The camera: a program of its own beside the game. It is the launcher itself, started with a
//! word that is looked at before anything else. If the driver of a graphics card brings it
//! down, the game and the launcher go on.
//!
//! The mod draws its picture small and in the colours of video, lays it into one of a few
//! places in a file that both have in their memory, and says so. Everything else is said the
//! same way: lines of JSON come by the standard input and go by the output. When the input
//! ends, the camera finishes what it has and goes.

use std::io::{BufRead, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Deserialize;
use serde_json::{json, Value};
use windows::core::{HSTRING, PCWSTR};
use windows::Win32::Foundation::{CloseHandle, HANDLE, SYSTEMTIME};
use windows::Win32::Storage::FileSystem::{GetDiskFreeSpaceExW, FILE_ATTRIBUTE_TEMPORARY, FILE_FLAG_DELETE_ON_CLOSE};
use windows::Win32::System::Memory::{CreateFileMappingW, MapViewOfFile, UnmapViewOfFile, FILE_MAP_ALL_ACCESS, MEMORY_MAPPED_VIEW_ADDRESS, PAGE_READWRITE};
use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};
use windows::Win32::System::SystemInformation::GetLocalTime;
use windows::Win32::System::Threading::{
    GetCurrentProcess, GetCurrentThread, GetPriorityClass, OpenProcess, SetPriorityClass, SetThreadPriority, ABOVE_NORMAL_PRIORITY_CLASS, HIGH_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS,
    PROCESS_CREATION_FLAGS, PROCESS_QUERY_LIMITED_INFORMATION, THREAD_PRIORITY_HIGHEST,
};

use super::ear::{Ear, Heard, Of, Why};
use super::mf::{self, Aac, Coder, Maker, Shape, Told, POINTS, RATE};
use super::mix::{Mixer, LATE};
use super::mp4::{Kind, Track, SCALE};
use super::reel::{packet, Job, News, Reel};

/// The launcher is started with it when it is to be the camera.
pub const WORD: &str = "--film";
/// Places for pictures: a few frames may come at once after the computer was busy.
const SLOTS: usize = 8;
/// The beginning of the shared file holds the state of each place, 64 bytes apart.
const FRONT: usize = 4096;
/// A picture that stays is repeated after so long, so that the sound does not run away from it.
const STILL: u64 = SCALE as u64 / 2;
/// Without so much room nothing is recorded: a film still has to be closed.
const ROOM: u64 = 300 << 20;
/// The game writes its worlds and Windows its memory to the same disk: a film leaves them so much.
const SPARE: u64 = 5 << 30;

/// The disk while a film is recorded. A film that was forgotten must not take all of it.
#[derive(Debug)]
struct Disk {
    /// What stays free.
    spare: u64,
    /// For how many minutes there was room when the player was told of it last.
    told: u64,
}

#[derive(Debug, PartialEq)]
enum Rest {
    Enough,
    /// The player is to know that there is room for so many minutes more.
    Minutes(u64),
    Nothing,
}

impl Disk {
    /// A small disk leaves a twentieth of itself, and one that is nearly full half of what is free: a short film fits all the same.
    fn new((free, whole): (u64, u64)) -> Self {
        Self { spare: SPARE.min(whole / 20).min(free / 2).max(ROOM), told: u64::MAX }
    }

    /// What is left for a film that takes so many bytes a minute.
    fn rest(&mut self, free: u64, minute: u64) -> Rest {
        if free <= self.spare {
            return Rest::Nothing;
        }
        let left = (free - self.spare) / minute.max(1);
        if left >= 15 {
            // Room was made meanwhile.
            self.told = u64::MAX;
        }
        // Ten minutes before the end, and once more when it is near.
        if [10, 2].into_iter().any(|edge| left < edge && self.told >= edge) {
            self.told = left;
            return Rest::Minutes(left.max(1));
        }
        Rest::Enough
    }
}

/// What the game asks for.
#[derive(Clone, Debug, Deserialize)]
#[serde(tag = "do", rename_all = "lowercase")]
enum Ask {
    Open(Box<Open>),
    /// A picture lies in this place; it was drawn at this time of the game's clock.
    Shot { slot: usize, at: i64 },
    /// Remember so many of the last seconds.
    Keep { seconds: u32 },
    Save { seconds: u32, why: String },
    Start { why: String },
    Stop,
    Mark { kind: String, at: i64 },
    /// The microphone is off for a while, or on again.
    Quiet { on: bool },
    Close,
}

#[derive(Clone, Debug, Deserialize)]
struct Open {
    /// The size of the game's picture.
    w: u32,
    h: u32,
    /// Lines of the film and its pictures a second; 0 leaves the choice to the camera.
    #[serde(default)]
    lines: u32,
    #[serde(default)]
    fps: u32,
    /// Its bytes against the usual.
    #[serde(default = "one")]
    fine: f32,
    /// The clock of the game at this moment, in nanoseconds.
    now: i64,
    /// The program whose sound is taken.
    pid: u32,
    #[serde(default)]
    sound: Sound,
    #[serde(default)]
    voice: bool,
    #[serde(default = "one")]
    gain: f32,
    #[serde(default)]
    keep: u32,
    /// How the tracks are called: the picture, all sound together, the game, the voice.
    #[serde(default)]
    names: Vec<String>,
    /// What is noted in each film.
    #[serde(default)]
    about: Value,
}

fn one() -> f32 {
    1.
}

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Sound {
    #[default]
    Game,
    /// All that sounds on the computer.
    All,
    None,
}

enum Event {
    /// A line of the game, and when it came by our clock.
    Said(String, i64),
    /// Nobody speaks to us any more.
    Gone,
    /// From which of the encoders that were started: one that is gone may still speak.
    Coder(u32, Told),
    Ear { voice: bool, why: Option<Why> },
    News(News),
}

/// What the launcher tells the camera on its way.
#[derive(Debug, Default, PartialEq)]
struct Given {
    films: PathBuf,
    temp: PathBuf,
    /// Encoders that have brought a camera down before.
    skip: Vec<String>,
    voice: Option<String>,
}

fn given(mut words: impl Iterator<Item = String>) -> Option<Given> {
    if words.next().as_deref() != Some(WORD) {
        return None;
    }
    let mut given = Given { films: words.next()?.into(), temp: words.next()?.into(), ..Given::default() };
    while let (Some(key), Some(value)) = (words.next(), words.next()) {
        match &*key {
            "--skip" => given.skip.push(value),
            "--voice" => given.voice = Some(value),
            _ => {}
        }
    }
    Some(given)
}

#[link(name = "kernel32")]
extern "system" {
    fn SetErrorMode(mode: u32) -> u32;
}

/// Runs the camera if this start of the launcher is meant for it, and gives its code of return.
pub fn asked() -> Option<i32> {
    let given = given(std::env::args().skip(1))?;
    unsafe {
        // A driver that falls shows no window over the game: the launcher starts us again.
        const SEM_FAILCRITICALERRORS: u32 = 1;
        const SEM_NOGPFAULTERRORBOX: u32 = 2;
        SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX);
    }
    std::panic::set_hook(Box::new(|info| {
        println!("{}", json!({ "is": "fell", "text": info.to_string() }));
        std::process::exit(101);
    }));
    let (tell, events) = std::sync::mpsc::channel();
    let said = tell.clone();
    unsafe {
        // It only passes pictures on, but the game waits for their places.
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    }
    std::thread::spawn(move || {
        unsafe {
            let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
        }
        for line in std::io::stdin().lock().lines() {
            let Ok(line) = line else { break };
            if said.send(Event::Said(line, clock())).is_err() {
                return;
            }
        }
        let _ = said.send(Event::Gone);
    });
    run(&given, tell, events, |v| {
        let mut out = std::io::stdout().lock();
        let _ = writeln!(out, "{v}").and_then(|()| out.flush());
    });
    Some(0)
}

/// Our turn at the processor. A game may take all of it, and a camera that gives way then gets
/// nothing but holes; so it stands beside the game. With a card that does the work it needs very
/// little, but that in time: then it stands a step before it.
fn turn_beside(game: u32, hard: bool) {
    const STEPS: [PROCESS_CREATION_FLAGS; 3] = [NORMAL_PRIORITY_CLASS, ABOVE_NORMAL_PRIORITY_CLASS, HIGH_PRIORITY_CLASS];
    unsafe {
        let theirs = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, game).map_or(0, |process| {
            let class = GetPriorityClass(process);
            let _ = CloseHandle(process);
            class
        });
        let step = STEPS.iter().position(|s| s.0 == theirs).unwrap_or(0) + hard as usize;
        let _ = SetPriorityClass(GetCurrentProcess(), STEPS[step.min(2)]);
    }
}

/// The performance counter in nanoseconds: the clock of Java and of the sound.
fn clock() -> i64 {
    let (mut now, mut rate) = (0, 1);
    unsafe {
        let _ = QueryPerformanceCounter(&mut now);
        let _ = QueryPerformanceFrequency(&mut rate);
    }
    (now as i128 * 1_000_000_000 / rate.max(1) as i128) as i64
}

fn run(given: &Given, tell: Sender<Event>, events: Receiver<Event>, mut say: impl FnMut(Value)) {
    let (disk, jobs) = std::sync::mpsc::channel::<Job>();
    let news = tell.clone();
    let writer = std::thread::spawn(move || {
        for job in jobs {
            if let Some(n) = job() {
                let _ = news.send(Event::News(n));
            }
        }
    });
    let mut skip = given.skip.clone();
    let (mut camera, mut next): (Option<Camera>, u32) = (None, 0);
    loop {
        match events.recv_timeout(Duration::from_millis(15)) {
            Ok(Event::Said(line, came)) => match serde_json::from_str(&line) {
                Ok(Ask::Open(open)) => {
                    if let Some(c) = camera.take() {
                        c.close(&events, &mut say);
                    }
                    next += 1;
                    camera = Camera::open(*open, came, given, &mut skip, next, &tell, &disk, &mut say);
                }
                Ok(Ask::Close) => break,
                Ok(ask) => {
                    if let Some(c) = &mut camera {
                        c.ask(ask, came, &mut say);
                    }
                }
                // A newer game may ask for what this camera does not know yet.
                Err(_) => {}
            },
            Ok(Event::Gone) | Err(RecvTimeoutError::Disconnected) => break,
            Ok(Event::News(n)) => tell_news(&n, camera.as_mut(), &mut say),
            Ok(Event::Coder(turn, Told::Failed(e))) => {
                // The encoder gave up in the middle: what there is becomes a film, and the next one goes on.
                if let Some(c) = camera.take_if(|c| c.turn == turn) {
                    let (open, going) = (c.now_open(), c.reel.recording());
                    skip.push(c.maker.clone());
                    say(json!({ "is": "changed", "name": c.maker, "text": e.to_string() }));
                    c.close(&events, &mut say);
                    next += 1;
                    camera = Camera::open(open, clock(), given, &mut skip, next, &tell, &disk, &mut say);
                    if let Some(c) = camera.as_mut().filter(|_| going) {
                        c.ask(Ask::Start { why: "film".into() }, clock(), &mut say);
                    }
                }
            }
            Ok(event) => {
                if let Some(c) = &mut camera {
                    c.event(event, &mut say);
                }
            }
            // Only when nothing waits to be heard: after a stop of the computer it is the pictures that are late.
            Err(RecvTimeoutError::Timeout) => {
                if let Some(c) = &mut camera {
                    c.still();
                }
            }
        }
        if let Some(c) = &mut camera {
            c.step(&mut say);
        }
    }
    if let Some(c) = camera {
        c.close(&events, &mut say);
    }
    drop(disk);
    let _ = writer.join();
    for event in events.try_iter() {
        if let Event::News(n) = event {
            tell_news(&n, None, &mut say);
        }
    }
}

fn tell_news(news: &News, camera: Option<&mut Camera>, say: &mut dyn FnMut(Value)) {
    match news {
        News::Saved { path, seconds, why } => say(json!({ "is": "saved", "name": path.file_name().map(|n| n.to_string_lossy()), "seconds": seconds, "why": why })),
        News::Failed { why, error } | News::Broke { why, error, .. } => {
            let full = error.kind() == std::io::ErrorKind::StorageFull;
            say(json!({ "is": "unsaved", "why": why, "full": full, "empty": error.kind() == std::io::ErrorKind::NotFound, "text": error.to_string() }));
            if let (News::Broke { film, .. }, Some(c)) = (news, camera) {
                c.reel.broke(*film);
                say(json!({ "is": "recording", "on": c.reel.recording() }));
            }
        }
    }
}

/// A film is called by the time it was made.
fn name() -> String {
    let SYSTEMTIME { wYear: y, wMonth: m, wDay: d, wHour: h, wMinute: min, wSecond: s, .. } = unsafe { GetLocalTime() };
    format!("Minecraft {y}-{m:02}-{d:02} {h:02}-{min:02}-{s:02}")
}

struct Camera {
    turn: u32,
    open: Open,
    given_voice: Option<String>,
    shape: Shape,
    maker: String,
    map: Map,
    coder: Coder,
    reel: Reel,
    mixer: Arc<Mutex<Mixer>>,
    ears: Vec<Ear>,
    /// An encoder for each track of sound, and how many packets each has given.
    sounds: Vec<(Aac, u64)>,
    /// Sound that came before the settings of the pictures.
    early: Vec<(usize, Vec<u8>, u64)>,
    disk: Sender<Job>,
    /// The clock at the opening, and how far the game's clock is from ours.
    zero: i64,
    off: i64,
    /// When the newest picture was shown.
    last: Option<u64>,
    key: u64,
    ask_key: bool,
    keys: u64,
    /// Pictures that were left out since the last word about it.
    skipped: u32,
    told: Instant,
    looked: Instant,
    /// What the film that is recorded leaves of the disk.
    room: Option<Disk>,
}

impl Camera {
    #[allow(clippy::too_many_arguments)]
    fn open(open: Open, came: i64, given: &Given, skip: &mut Vec<String>, turn: u32, tell: &Sender<Event>, disk: &Sender<Job>, say: &mut dyn FnMut(Value)) -> Option<Self> {
        let mut fail = |why: &str, text: String| {
            say(json!({ "is": "failed", "why": why, "text": text }));
            None
        };
        let Some(api) = mf::api() else { return fail("media", "this Windows has no media".into()) };
        if room(&given.films).is_some_and(|(free, _)| free < ROOM) {
            return fail("disk", "no room".into());
        }
        turn_beside(open.pid, false);
        let makers = mf::makers(api);
        let (maker, shape) = match choose(&makers, &open, skip, say) {
            Ok(found) => found,
            Err(text) => {
                say(json!({ "is": "failed", "why": "encoder", "text": text }));
                return None;
            }
        };
        let mut fail = |why: &str, text: String| {
            say(json!({ "is": "failed", "why": why, "text": text }));
            None
        };
        turn_beside(open.pid, maker.hard);
        let map = match Map::new(&given.temp, shape.bytes()) {
            Ok(map) => map,
            Err(e) => return fail("disk", e.to_string()),
        };
        let told = tell.clone();
        let coder = match Coder::start(maker, shape, move |t| drop(told.send(Event::Coder(turn, t)))) {
            Ok(coder) => coder,
            Err(e) => return fail("encoder", e.to_string()),
        };
        let zero = clock();
        // Java reads the same counter, and then a line is only late. On a machine where it has a
        // counter of its own the two are far apart, and the difference puts it right.
        let off = Some(came - open.now).filter(|d| !(0..30_000_000_000).contains(d)).unwrap_or(0);
        let mixer = Arc::new(Mutex::new(Mixer::new(open.voice && open.sound != Sound::None, open.gain)));
        let tracks = if open.sound == Sound::None { 0 } else { mixer.lock().unwrap().tracks() };
        let sounds: Vec<(Aac, u64)> = (0..tracks).map_while(|_| Aac::new().ok()).map(|a| (a, 0)).collect();
        if sounds.len() < tracks {
            return fail("media", "there is no encoder of sound".into());
        }
        let mut reel = Reel::new(given.films.clone(), name, about(&open, shape));
        reel.keep(open.keep);
        let mut camera = Self {
            turn,
            given_voice: given.voice.clone(),
            shape,
            maker: maker.name.clone(),
            coder,
            reel,
            mixer,
            ears: Vec::new(),
            sounds,
            early: Vec::new(),
            disk: disk.clone(),
            zero,
            off,
            last: None,
            key: 0,
            ask_key: true,
            keys: 0,
            skipped: 0,
            told: Instant::now(),
            looked: Instant::now(),
            room: None,
            map,
            open,
        };
        camera.listen(tell);
        say(json!({
            "is": "ready", "path": camera.map.path, "slots": SLOTS, "front": FRONT, "size": camera.map.each,
            "w": shape.w, "h": shape.h, "fps": shape.fps, "name": maker.name, "hard": maker.hard,
            // Where the rhythm of the film begins, by the clock of the game.
            "zero": zero - off,
        }));
        Some(camera)
    }

    fn listen(&mut self, tell: &Sender<Event>) {
        let mut wanted = Vec::new();
        match self.open.sound {
            Sound::Game => wanted.push(Of::Program(self.open.pid)),
            Sound::All => wanted.push(Of::Everything),
            Sound::None => return,
        }
        if self.open.voice {
            wanted.push(Of::Voice(self.given_voice.clone()));
        }
        for of in wanted {
            let (mixer, tell, zero) = (self.mixer.clone(), tell.clone(), self.zero);
            let voice = matches!(of, Of::Voice(_));
            self.ears.push(Ear::open(of, move |heard| match heard {
                Heard::Points { at, points } => {
                    let place = (at as i128 * 100 - zero as i128) * RATE as i128 / 1_000_000_000;
                    let mut mixer = mixer.lock().unwrap();
                    if voice {
                        mixer.voice(place as i64, points);
                    } else {
                        mixer.game(place as i64, points);
                    }
                }
                Heard::Open => drop(tell.send(Event::Ear { voice, why: None })),
                Heard::Deaf(why) => drop(tell.send(Event::Ear { voice, why: Some(why) })),
            }));
        }
    }

    /// The wishes of the game as they would be said now.
    fn now_open(&self) -> Open {
        Open { now: clock() - self.off, ..self.open.clone() }
    }

    /// Ticks from the opening.
    fn ticks(&self, at: i64) -> u64 {
        ((at - self.zero).max(0) as i128 * SCALE as i128 / 1_000_000_000) as u64
    }

    fn now(&self) -> u64 {
        self.ticks(clock())
    }

    /// Does what the game asks. A busy computer may bring us to it late: what counts is when it came.
    fn ask(&mut self, ask: Ask, came: i64, say: &mut dyn FnMut(Value)) {
        let now = self.ticks(came);
        match ask {
            Ask::Shot { slot, at } if slot < SLOTS => self.shot(slot, self.ticks(at + self.off)),
            Ask::Keep { seconds } => {
                self.open.keep = seconds;
                self.reel.keep(seconds);
            }
            Ask::Save { seconds, why } => self.reel.save(seconds, now, &why),
            Ask::Start { why } => {
                let there = room(self.reel.folder());
                self.room = there.map(Disk::new);
                if self.room.as_ref().zip(there).is_some_and(|(disk, (free, _))| free <= disk.spare) {
                    say(json!({ "is": "unsaved", "why": why, "full": true }));
                    say(json!({ "is": "recording", "on": self.reel.recording() }));
                    return;
                }
                self.ask_key = true;
                self.reel.start(now, &why);
                say(json!({ "is": "recording", "on": self.reel.recording() }));
                self.disk_left(now, say);
            }
            Ask::Stop => {
                self.reel.stop(now);
                say(json!({ "is": "recording", "on": self.reel.recording() }));
            }
            Ask::Mark { kind, at } => {
                let at = self.ticks(at + self.off);
                self.reel.mark(&kind, at);
            }
            Ask::Quiet { on } => self.mixer.lock().unwrap().quiet(on),
            _ => {}
        }
    }

    /// A picture came: it goes to the encoder on the nearest place of the film's own rhythm.
    fn shot(&mut self, slot: usize, at: u64) {
        let step = (SCALE / self.shape.fps) as u64;
        let at = (at + step / 2) / step * step;
        if self.last.is_none_or(|last| at > last) {
            self.put(Some(slot), at);
        }
        // Never held: the game may be waiting for this very place.
        self.map.free(slot);
    }

    /// Gives the encoder a picture of the game, or the last one again.
    fn put(&mut self, slot: Option<usize>, at: u64) {
        let key = self.ask_key || at >= self.key + SCALE as u64;
        let done = match slot {
            Some(slot) => match self.map.picture(slot) {
                Some(picture) => self.coder.put(picture, at, key),
                None => return,
            },
            None => self.coder.again(at, key),
        };
        // An encoder that has failed tells it by itself.
        if !done.unwrap_or(false) {
            self.skipped += 1;
            return;
        }
        self.last = Some(at);
        if key {
            self.key = at;
            self.ask_key = false;
        }
    }

    fn event(&mut self, event: Event, say: &mut dyn FnMut(Value)) {
        match event {
            Event::Coder(turn, _) if turn != self.turn => {}
            Event::Coder(_, Told::Settings(config)) => {
                let name = |i: usize| self.open.names.get(i).cloned().unwrap_or_default();
                let mut tracks = vec![Track { kind: Kind::Video { w: self.shape.w as u16, h: self.shape.h as u16, config }, name: name(0), on: true, scale: SCALE, skip: 0, late: 0 }];
                let named = if self.sounds.len() == 1 { vec![name(2)] } else { vec![name(1), name(2), name(3)] };
                for (i, name) in named.into_iter().enumerate().take(self.sounds.len()) {
                    // A player takes the first; an editor has the others.
                    tracks.push(Track { kind: Kind::Sound { rate: RATE, channels: 2, bits: mf::AAC_BITS, config: mf::AAC.to_vec() }, name, on: i == 0, scale: RATE, skip: 0, late: 0 });
                }
                self.reel.tracks(tracks);
                for (track, data, n) in std::mem::take(&mut self.early) {
                    self.sound(track, data, n);
                }
            }
            Event::Coder(_, Told::Picture(p)) => {
                if p.key {
                    self.keys = p.at;
                }
                self.reel.take(0, packet(p.data, p.at, 0, p.key));
            }
            Event::Ear { voice, why } => {
                let why = why.map(|w| match w {
                    Why::Old => "old",
                    Why::Denied => "denied",
                    Why::Missing => "missing",
                    Why::Lost => "lost",
                });
                say(json!({ "is": "ear", "of": if voice { "voice" } else { "game" }, "why": why }));
            }
            _ => {}
        }
    }

    fn sound(&mut self, track: usize, data: Vec<u8>, n: u64) {
        if self.reel.ready() {
            self.reel.take(track, packet(data, n * POINTS as u64, POINTS as u32, true));
        } else {
            self.early.push((track, data, n));
        }
    }

    /// Fetches the sound that is ready.
    fn hear(&mut self, now: i64) {
        if self.sounds.is_empty() {
            return;
        }
        loop {
            let Some(all) = self.mixer.lock().unwrap().take(now) else { return };
            let mut out = Vec::new();
            for (i, (points, (aac, n))) in all.iter().zip(&mut self.sounds).enumerate() {
                for data in aac.put(points.as_flattened()).unwrap_or_default() {
                    out.push((i + 1, data, *n));
                    *n += 1;
                }
            }
            for (track, data, n) in out {
                self.sound(track, data, n);
            }
        }
    }

    /// Repeats the picture of a game that shows no new one.
    fn still(&mut self) {
        let now = self.now();
        if let Some(at) = self.last.filter(|at| now > at + STILL) {
            let step = (SCALE / self.shape.fps) as u64;
            self.put(None, ((now - STILL / 5) / step * step).max(at + step));
        }
    }

    fn step(&mut self, say: &mut dyn FnMut(Value)) {
        let now = self.now();
        self.hear((now as i128 * RATE as i128 / SCALE as i128) as i64);
        let going = self.reel.recording();
        for job in self.reel.turn(now) {
            let _ = self.disk.send(job);
        }
        if self.looked.elapsed() > Duration::from_secs(4) {
            self.looked = Instant::now();
            if going {
                self.disk_left(now, say);
            }
        }
        if self.told.elapsed() > Duration::from_millis(500) {
            self.told = Instant::now();
            if self.open.voice {
                let peak = self.mixer.lock().unwrap().peak();
                say(json!({ "is": "voice", "peak": peak }));
            }
            if self.skipped > 0 {
                say(json!({ "is": "slow", "skipped": self.skipped }));
                self.skipped = 0;
            }
        }
    }

    /// Tells in time that the disk ends, and stops the film while others still have room on it.
    fn disk_left(&mut self, now: u64, say: &mut dyn FnMut(Value)) {
        let Some((free, _)) = room(self.reel.folder()) else { return };
        // Each track of sound takes as much as the first.
        let minute = (self.shape.bits as u64 + self.sounds.len() as u64 * mf::AAC_BITS as u64) * 60 / 8;
        match self.room.as_mut().map(|disk| disk.rest(free, minute)) {
            Some(Rest::Minutes(left)) => say(json!({ "is": "tight", "minutes": left })),
            Some(Rest::Nothing) => {
                self.room = None;
                self.reel.stop(now);
                say(json!({ "is": "full", "left": free }));
                say(json!({ "is": "recording", "on": false }));
            }
            _ => {}
        }
    }

    /// Finishes what is asked for. The encoder and the sound still give what they have.
    fn close(mut self, events: &Receiver<Event>, say: &mut dyn FnMut(Value)) {
        let over = self.now();
        self.reel.stop(over);
        self.coder.end();
        let end = Instant::now() + Duration::from_secs(4);
        let mut wait = Vec::new();
        while let Ok(event) = events.recv_timeout(end.saturating_duration_since(Instant::now())) {
            match event {
                Event::Coder(turn, Told::Done | Told::Failed(_)) if turn == self.turn => break,
                Event::Coder(..) => self.event(event, say),
                Event::News(n) => wait.push(n),
                _ => {}
            }
        }
        // All sound up to now, whether it has come or not.
        self.hear((self.now() as i128 * RATE as i128 / SCALE as i128) as i64 + LATE);
        self.ears.clear();
        for job in self.reel.close(over) {
            let _ = self.disk.send(job);
        }
        for n in wait {
            tell_news(&n, None, say);
        }
    }
}

/// What is noted in each film beside what the game has told.
fn about(open: &Open, shape: Shape) -> Value {
    let mut about = if open.about.is_object() { open.about.clone() } else { json!({}) };
    about["fps"] = json!(shape.fps);
    about["voice"] = json!(open.voice && open.sound != Sound::None);
    about
}

/// Bytes free for films, where the folder is or will be, and how large that disk is.
fn room(films: &Path) -> Option<(u64, u64)> {
    let there = films.ancestors().find(|p| p.is_dir())?;
    let (mut free, mut whole) = (0, 0);
    unsafe { GetDiskFreeSpaceExW(&HSTRING::from(there), Some(&mut free), Some(&mut whole), None).ok()? };
    Some((free, whole))
}

/// The size of a film: that of the game's picture, not bigger than so many lines.
fn fit(w: u32, h: u32, lines: u32) -> (u32, u32) {
    let short = w.min(h).max(1);
    // Very wide windows keep their shape, but an encoder has its bounds.
    let scale = (lines as f64 / short as f64).min(1.).min(4080. / w.max(h) as f64);
    let round = |v: u32, to: u32| ((v as f64 * scale / to as f64).round() as u32).min(v / to).max(8) * to;
    // Encoders work in squares of sixteen; the height is cut to an even number.
    (round(w, 16).min(4096), round(h, 2))
}

fn shape(open: &Open, lines: u32, fps: u32) -> Shape {
    let (w, h) = fit(open.w, open.h, lines);
    // 18 million bits a second for 1080 lines at 60: grass and leaves are hard to compress.
    let bits = w as f64 * h as f64 * 8.68 * (fps as f64 / 60.).powf(0.7) * open.fine.clamp(0.3, 3.) as f64;
    let bits = bits.clamp(2e6, 90e6);
    Shape { w, h, fps, bits: bits as u32, peak: (bits * 1.8) as u32 }
}

/// Finds an encoder that can be trusted, and the size and rhythm it can do.
fn choose<'a>(makers: &'a [Maker], open: &Open, skip: &mut Vec<String>, say: &mut dyn FnMut(Value)) -> Result<(&'a Maker, Shape), String> {
    let mut why = String::from("there is none");
    for maker in makers.iter().filter(|m| !skip.contains(&m.name)).collect::<Vec<_>>() {
        // If the driver brings us down now, the launcher knows whom to leave out.
        say(json!({ "is": "trying", "name": maker.name }));
        let tries = wishes(open, maker.hard);
        for (i, (lines, fps)) in tries.iter().enumerate() {
            let shape = shape(open, *lines, *fps);
            match mf::trial(maker, shape) {
                Ok(trial) => {
                    // The last wish is taken as it is: less than that is no film.
                    let share = trial.each.as_secs_f64() * *fps as f64;
                    if maker.hard || share < 0.35 || i + 1 == tries.len() {
                        say(json!({ "is": "chosen", "name": maker.name, "each": trial.each.as_secs_f64() * 1000., "keys": trial.keys }));
                        return Ok((maker, shape));
                    }
                }
                Err(e) => why = format!("{}: {e}", maker.name),
            }
        }
        say(json!({ "is": "refused", "name": maker.name, "text": why }));
        skip.push(maker.name.clone());
    }
    Err(why)
}

/// What is tried, the best first. A player who has chosen gets that; the others what suits the computer.
fn wishes(open: &Open, hard: bool) -> Vec<(u32, u32)> {
    let cores = std::thread::available_parallelism().map_or(4, |n| n.get());
    let usual: &[(u32, u32)] = match (hard, cores) {
        (true, _) => &[(1080, 60), (1080, 30), (720, 30)],
        (false, 8..) => &[(1080, 30), (720, 30), (540, 30)],
        _ => &[(720, 30), (540, 30)],
    };
    let mut out: Vec<(u32, u32)> = Vec::new();
    for (lines, fps) in usual {
        let one = (if open.lines > 0 { open.lines } else { *lines }, if open.fps > 0 { open.fps } else { *fps });
        if !out.contains(&one) {
            out.push(one);
        }
    }
    // A card may be unable to do what was chosen: then the usual is better than nothing.
    if hard {
        let first = out[0];
        out.extend(usual.iter().filter(|u| (open.lines > 0 || open.fps > 0) && **u != first));
    }
    out
}

/// The places for pictures in the memory of both programs.
struct Map {
    path: PathBuf,
    each: usize,
    size: usize,
    at: *mut u8,
    /// The file goes from the disk when it is closed.
    _file: std::fs::File,
    hold: HANDLE,
}

impl Map {
    fn new(temp: &Path, size: usize) -> std::io::Result<Self> {
        use std::os::windows::fs::OpenOptionsExt;
        use std::os::windows::io::AsRawHandle;
        std::fs::create_dir_all(temp)?;
        clean(temp);
        let each = size.next_multiple_of(4096);
        let all = FRONT + each * SLOTS;
        let path = temp.join(format!("forum-film-{:016x}.tmp", rand_name()));
        // Temporary: Windows keeps it in the memory and writes it to the disk only if it must.
        let file = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create_new(true)
            .share_mode(7)
            .attributes(FILE_ATTRIBUTE_TEMPORARY.0)
            .custom_flags(FILE_FLAG_DELETE_ON_CLOSE.0)
            .open(&path)?;
        file.set_len(all as u64)?;
        unsafe {
            let hold = CreateFileMappingW(HANDLE(file.as_raw_handle()), None, PAGE_READWRITE, 0, 0, PCWSTR::null())?;
            let view = MapViewOfFile(hold, FILE_MAP_ALL_ACCESS, 0, 0, all);
            if view.Value.is_null() {
                let e = std::io::Error::last_os_error();
                let _ = CloseHandle(hold);
                return Err(e);
            }
            Ok(Self { path, each, size, at: view.Value as *mut u8, _file: file, hold })
        }
    }

    /// The game may draw there again.
    fn free(&self, slot: usize) {
        unsafe { AtomicU32::from_ptr(self.at.add(slot * 64) as *mut u32).store(0, Ordering::Release) }
    }

    /// What lies in a place, if the game has laid a picture there: after a fall of the camera
    /// before us it may still speak of one it gave to that.
    fn picture(&self, slot: usize) -> Option<&[u8]> {
        unsafe {
            // What was written before the state is seen from here on.
            let state = AtomicU32::from_ptr(self.at.add(slot * 64) as *mut u32).load(Ordering::Acquire);
            (state == 1).then(|| std::slice::from_raw_parts(self.at.add(FRONT + slot * self.each), self.size))
        }
    }
}

impl Drop for Map {
    fn drop(&mut self) {
        unsafe {
            let _ = UnmapViewOfFile(MEMORY_MAPPED_VIEW_ADDRESS { Value: self.at as _ });
            let _ = CloseHandle(self.hold);
        }
    }
}

fn rand_name() -> u64 {
    use std::hash::{BuildHasher, Hasher};
    std::collections::hash_map::RandomState::new().build_hasher().finish()
}

/// Files that stayed because a game held them when its camera went.
fn clean(temp: &Path) {
    for entry in std::fs::read_dir(temp).into_iter().flatten().flatten() {
        let name = entry.file_name();
        if name.to_str().is_some_and(|n| n.starts_with("forum-film-") && n.ends_with(".tmp")) {
            // One that is in use stays.
            let _ = std::fs::remove_file(entry.path());
        }
    }
}

#[cfg(test)]
#[path = "cam_tests.rs"]
mod tests;
