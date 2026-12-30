//! The reel of the camera. It holds the last seconds in the memory of the computer, so that a
//! moment can be saved after it has happened, and writes a film to the disk while the player
//! records. Both take the same compressed packets, so doing both costs nothing more.
//!
//! A disk may sleep or be slow, and the camera must not wait for it: all that touches files is
//! given out as work for another thread.
//!
//! All times are ticks of [`mp4::SCALE`] from the moment the camera was opened.

use std::collections::VecDeque;
use std::fs::{File, OpenOptions};
use std::io::{self, BufWriter};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};

use super::mp4::{self, Kind, Packet, Track, Writer, SCALE};

/// Sound needs a packet before the first one that is heard.
const RUN_UP: u64 = 1024;
/// The memory never takes more than this, however long it is asked to be.
const MOST: usize = 480 << 20;
/// A film that ends waits so long for the last packets of the slowest track.
const PATIENCE: u64 = 3 * SCALE as u64;
/// The graphics card gives a picture back some frames after it was taken. So the first one after a wish
/// is a little older than the wish, and the film begins with it all the same.
const EARLY: u64 = SCALE as u64 / 4;
/// So much is held even when nothing is asked for: a film begins with the sound before its first picture.
const LEAST: u64 = 2 * SCALE as u64;

/// What came of a wish.
#[derive(Debug)]
pub enum News {
    Saved { path: PathBuf, seconds: f64, why: String },
    Failed { why: String, error: io::Error },
    /// A film that was being recorded could not go on: [`Reel::broke`] has to know.
    Broke { film: u32, why: String, error: io::Error },
}

/// Work with files, to be done in its order.
pub type Job = Box<dyn FnOnce() -> Option<News> + Send>;

/// A moment the player may want to find again.
#[derive(Clone, Debug, PartialEq)]
struct Mark {
    kind: String,
    at: u64,
}

/// The file of a film; it is gone once the film is closed or the disk has failed.
type Out = Arc<Mutex<Option<(Writer<BufWriter<File>>, PathBuf)>>>;

/// A film that is being written.
struct Film {
    number: u32,
    out: Out,
    from: u64,
    until: Option<u64>,
    waiting: Vec<Vec<Packet>>,
    /// The packets of each track that belong to the film begin here, in ticks of the track.
    first: Vec<u64>,
    why: String,
    noted: usize,
}

/// A film that waits for its first picture. An encoder may be late, so its end can be known already.
struct Begin {
    asked: u64,
    until: Option<u64>,
    why: String,
}

/// A moment that is saved as soon as every track has come to its end.
struct Wish {
    until: u64,
    long: u64,
    why: String,
}

pub struct Reel {
    into: PathBuf,
    /// How a film is called, without its ending.
    name: fn() -> String,
    /// What is noted in every film: the game, how it was taken.
    about: Value,
    tracks: Vec<Track>,
    memory: Vec<VecDeque<Packet>>,
    held: usize,
    keep: u64,
    /// The last picture waits for the next one, which tells how long it was shown.
    last: Option<Packet>,
    marks: VecDeque<Mark>,
    /// One that is recorded, and others that wait for the last packets of their end.
    films: Vec<Film>,
    count: u32,
    /// The player wants a film; it begins with the next picture that can stand alone.
    begin: Option<Begin>,
    wishes: Vec<Wish>,
    jobs: Vec<Job>,
}

/// The last picture of a film is shown no longer than the film goes.
fn shorten(pictures: &mut [Packet], until: u64) {
    if let Some(last) = pictures.last_mut() {
        last.long = last.long.min(until.saturating_sub(last.at).clamp(1, u32::MAX as u64) as u32);
    }
}

fn ticks(at: u64, track: &Track) -> u64 {
    (at as u128 * SCALE as u128 / track.scale as u128) as u64
}

impl Reel {
    pub fn new(into: PathBuf, name: fn() -> String, about: Value) -> Self {
        Self { into, name, about, tracks: Vec::new(), memory: Vec::new(), held: 0, keep: 0, last: None, marks: VecDeque::new(), films: Vec::new(), count: 0, begin: None, wishes: Vec::new(), jobs: Vec::new() }
    }

    /// The first track holds the pictures. Known once the encoders have told their settings.
    pub fn tracks(&mut self, tracks: Vec<Track>) {
        self.memory = tracks.iter().map(|_| VecDeque::new()).collect();
        self.tracks = tracks;
        self.held = 0;
    }

    pub fn ready(&self) -> bool {
        !self.tracks.is_empty()
    }

    /// How many of the last seconds are remembered.
    pub fn keep(&mut self, seconds: u32) {
        self.keep = seconds as u64 * SCALE as u64;
        self.forget();
    }

    pub fn recording(&self) -> bool {
        self.begin.as_ref().is_some_and(|b| b.until.is_none()) || self.films.iter().any(|f| f.until.is_none())
    }

    /// How far the memory reaches back.
    #[cfg(test)]
    pub fn remembers(&self) -> f64 {
        let at = |p: Option<&Packet>| p.map_or(0, |p| p.at);
        self.memory.first().map_or(0., |m| (at(m.back()) - at(m.front())) as f64 / SCALE as f64)
    }

    pub fn mark(&mut self, kind: &str, at: u64) {
        self.marks.push_back(Mark { kind: kind.into(), at });
    }

    /// Saves so many seconds up to now.
    pub fn save(&mut self, seconds: u32, now: u64, why: &str) {
        self.wishes.push(Wish { until: now, long: seconds as u64 * SCALE as u64, why: why.into() });
    }

    pub fn start(&mut self, now: u64, why: &str) {
        if !self.recording() {
            self.missed();
            self.begin = Some(Begin { asked: now, until: None, why: why.into() });
        }
    }

    /// A film that was wanted has got no picture.
    fn missed(&mut self) {
        if let Some(Begin { why, .. }) = self.begin.take() {
            self.jobs.push(Box::new(move || Some(News::Failed { why, error: io::ErrorKind::NotFound.into() })));
        }
    }

    pub fn stop(&mut self, now: u64) {
        let begin = self.begin.iter_mut().map(|b| &mut b.until);
        for until in self.films.iter_mut().map(|f| &mut f.until).chain(begin).filter(|u| u.is_none()) {
            *until = Some(now);
        }
    }

    /// Takes the next packet of a track. Pictures know when they begin; how long they are
    /// shown is told by the next one.
    pub fn take(&mut self, track: usize, packet: Packet) {
        if track > 0 {
            return self.add(track, packet);
        }
        if let Some(mut before) = self.last.take() {
            // Two pictures at one time would have no length.
            before.long = packet.at.saturating_sub(before.at).clamp(1, u32::MAX as u64) as u32;
            self.add(0, before);
        }
        self.last = Some(packet);
    }

    fn add(&mut self, track: usize, packet: Packet) {
        if track == 0 && packet.key {
            let due = self.begin.take_if(|b| packet.at + packet.long as u64 + EARLY > b.asked && b.until.is_none_or(|until| packet.at < until));
            if let Some(begin) = due {
                self.open(packet.at, begin);
            }
        }
        for i in 0..self.films.len() {
            let film = &self.films[i];
            if packet.at < film.first[track] {
                continue;
            }
            if track == 0 && film.waiting[0].first().is_some_and(|first| packet.key || packet.at - first.at > 2 * SCALE as u64) {
                self.flush(i);
            }
            self.films[i].waiting[track].push(packet.clone());
        }
        self.held += packet.data.len();
        self.memory[track].push_back(packet);
        if track == 0 {
            self.forget();
        }
    }

    /// Lets go of what nobody will ask for.
    fn forget(&mut self) {
        let Some(newest) = self.memory.first().and_then(|m| m.back()).map(|p| p.at) else { return };
        // A wish that waits still needs its seconds.
        let far = self.wishes.iter().map(|w| w.until.saturating_sub(w.long)).min().unwrap_or(u64::MAX);
        let mut from = newest.saturating_sub(self.keep.max(LEAST)).min(far);
        loop {
            // The memory begins with a picture that can stand alone.
            let pictures = &self.memory[0];
            let Some(start) = pictures.iter().rev().find(|p| p.key && p.at <= from).map(|p| p.at) else { return };
            while self.memory[0].front().is_some_and(|p| p.at < start) {
                self.held -= self.memory[0].pop_front().map_or(0, |p| p.data.len());
            }
            for (memory, track) in self.memory.iter_mut().zip(&self.tracks).skip(1) {
                let edge = first(start, track);
                while memory.front().is_some_and(|p| p.at < edge) {
                    self.held -= memory.pop_front().map_or(0, |p| p.data.len());
                }
            }
            if self.held <= MOST || from >= newest {
                break;
            }
            from = (from + SCALE as u64).min(newest);
        }
        let from = self.films.iter().map(|f| f.from).min().map_or(from, |f| f.min(from));
        while self.marks.front().is_some_and(|m| m.at < from) {
            self.marks.pop_front();
        }
    }

    /// The tracks of a film that begins at this moment.
    fn cut(&self, from: u64) -> (Vec<Track>, Vec<u64>) {
        let mut tracks = self.tracks.clone();
        let mut firsts = vec![from];
        for track in tracks.iter_mut().skip(1) {
            let edge = first(from, track);
            // Sound that is only heard later begins later; otherwise the run-up is left out.
            track.skip = (own(from, track).saturating_sub(edge)) as u32;
            firsts.push(edge);
        }
        (tracks, firsts)
    }

    fn open(&mut self, from: u64, Begin { until, why, .. }: Begin) {
        let (tracks, first) = self.cut(from);
        // The sound of the beginning came before the picture.
        let mut waiting: Vec<Vec<Packet>> = self.memory.iter().zip(&first).map(|(m, first)| m.iter().filter(|p| p.at >= *first).cloned().collect()).collect();
        waiting[0].clear();
        let out = Out::default();
        self.count += 1;
        let film = self.count;
        self.films.push(Film { number: film, out: out.clone(), from, until, waiting, first, why: why.clone(), noted: 0 });
        let (into, name) = (self.into.clone(), (self.name)());
        self.jobs.push(Box::new(move || {
            let opened = file(&into, &name).and_then(|(path, file)| Ok((Writer::begin(BufWriter::with_capacity(1 << 20, file), tracks, made())?, path)));
            match opened {
                Ok(open) => *out.lock().unwrap() = Some(open),
                Err(error) => return Some(News::Broke { film, why, error }),
            }
            None
        }));
    }

    /// The film cannot go on; what is written by now is a film all the same.
    pub fn broke(&mut self, film: u32) {
        self.films.retain(|f| f.number != film);
    }

    /// Writes down what waits.
    fn flush(&mut self, i: usize) {
        let film = &mut self.films[i];
        let marks: Vec<Mark> = self.marks.iter().filter(|m| m.at >= film.from).cloned().collect();
        let note = (marks.len() > film.noted).then(|| about(&self.about, &film.why, &marks, film.from, u64::MAX));
        film.noted = marks.len();
        let waiting: Vec<Vec<Packet>> = film.waiting.iter_mut().map(std::mem::take).collect();
        let (film, out, why) = (film.number, film.out.clone(), film.why.clone());
        self.jobs.push(Box::new(move || {
            let mut open = out.lock().unwrap();
            let (writer, _) = open.as_mut()?;
            let done = writer.fragment(&waiting).and_then(|()| note.map_or(Ok(()), |note| writer.note(note.as_bytes())));
            let error = done.err()?;
            *open = None;
            Some(News::Broke { film, why, error })
        }));
    }

    /// The end of what a track has given so far.
    fn end(&self, track: usize) -> u64 {
        self.memory[track].back().map_or(0, |p| ticks(p.at + p.long as u64, &self.tracks[track]))
    }

    fn reached(&self, until: u64, now: u64) -> bool {
        // The last picture is held back, so the pictures are there when the next one is.
        now > until + PATIENCE || (0..self.tracks.len()).all(|t| self.end(t) >= until)
    }

    /// Does what has become due and gives the work that is to be done with files.
    pub fn turn(&mut self, now: u64) -> Vec<Job> {
        if self.ready() {
            let due: Vec<Wish> = {
                let (due, wait) = std::mem::take(&mut self.wishes).into_iter().partition(|w| self.reached(w.until, now));
                self.wishes = wait;
                due
            };
            for wish in due {
                let job = self.moment(wish);
                self.jobs.push(job);
            }
            while let Some(i) = self.films.iter().position(|f| f.until.is_some_and(|until| self.reached(until, now))) {
                self.close_film(i);
            }
        }
        if self.begin.as_ref().and_then(|b| b.until).is_some_and(|until| now > until + PATIENCE || (self.ready() && self.reached(until, now))) {
            self.missed();
        }
        std::mem::take(&mut self.jobs)
    }

    fn close_film(&mut self, i: usize) {
        let film = &mut self.films[i];
        let until = film.until.unwrap_or(u64::MAX);
        for (waiting, track) in film.waiting.iter_mut().zip(&self.tracks) {
            waiting.retain(|p| ticks(p.at, track) < until);
        }
        shorten(&mut film.waiting[0], until);
        self.flush(i);
        let film = self.films.remove(i);
        let end = self.memory[0].iter().rev().find(|p| p.at < until).map_or(film.from, |p| (p.at + p.long as u64).min(until));
        let marks: Vec<Mark> = self.marks.iter().cloned().collect();
        let text = about(&self.about, &film.why, &marks, film.from, until);
        let seconds = (end - film.from) as f64 / SCALE as f64;
        self.jobs.push(Box::new(move || {
            let (writer, path) = film.out.lock().unwrap().take()?;
            let done = writer.finish(text.as_bytes()).and_then(|out| out.into_inner().map_err(|e| e.into_error())?.sync_all());
            Some(match done {
                Ok(()) => News::Saved { path, seconds, why: film.why },
                Err(error) => News::Failed { why: film.why, error },
            })
        }));
    }

    fn moment(&self, wish: Wish) -> Job {
        let edge = wish.until.saturating_sub(wish.long);
        let pictures = &self.memory[0];
        let start = pictures.iter().rev().find(|p| p.key && p.at <= edge).or_else(|| pictures.iter().find(|p| p.key)).filter(|p| p.at < wish.until);
        let Some(start) = start.map(|p| p.at) else {
            return Box::new(move || Some(News::Failed { why: wish.why, error: io::ErrorKind::NotFound.into() }));
        };
        let (tracks, firsts) = self.cut(start);
        let mut all: Vec<Vec<Packet>> = self
            .memory
            .iter()
            .zip(&self.tracks)
            .zip(&firsts)
            .map(|((memory, track), first)| memory.iter().filter(|p| p.at >= *first && ticks(p.at, track) < wish.until).cloned().collect())
            .collect();
        shorten(&mut all[0], wish.until);
        let end = all[0].last().map_or(start, |p| p.at + p.long as u64);
        let marks: Vec<Mark> = self.marks.iter().cloned().collect();
        let text = about(&self.about, &wish.why, &marks, start, wish.until);
        let (into, name) = (self.into.clone(), (self.name)());
        Box::new(move || {
            let done = file(&into, &name).and_then(|(path, file)| {
                let written = mp4::whole(BufWriter::with_capacity(1 << 20, &file), &tracks, &all, made(), text.as_bytes()).and_then(|()| file.sync_all());
                // Half a moment helps nobody.
                written.inspect_err(|_| drop(std::fs::remove_file(&path)))?;
                Ok(path)
            });
            Some(match done {
                Ok(path) => News::Saved { path, seconds: (end - start) as f64 / SCALE as f64, why: wish.why },
                Err(error) => News::Failed { why: wish.why, error },
            })
        })
    }

    /// The camera goes away at this moment: what is asked for is still done with what is there.
    pub fn close(&mut self, now: u64) -> Vec<Job> {
        if let Some(mut last) = self.last.take().filter(|_| self.ready()) {
            // The sound goes on to the end, and so does the last picture.
            let usual = self.memory[0].back().map_or(SCALE / 30, |p| p.long).min(SCALE);
            last.long = usual.max(now.saturating_sub(last.at).min(u32::MAX as u64) as u32);
            self.add(0, last);
        }
        self.missed();
        if self.ready() {
            for wish in std::mem::take(&mut self.wishes) {
                let job = self.moment(wish);
                self.jobs.push(job);
            }
            while !self.films.is_empty() {
                self.close_film(0);
            }
        }
        std::mem::take(&mut self.jobs)
    }

    /// Where the films go.
    pub fn folder(&self) -> &Path {
        &self.into
    }
}

/// A new file that takes no other's place.
fn file(into: &Path, name: &str) -> io::Result<(PathBuf, File)> {
    std::fs::create_dir_all(into)?;
    for n in 1..1000 {
        let path = into.join(if n == 1 { format!("{name}.mp4") } else { format!("{name} ({n}).mp4") });
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(file) => return Ok((path, file)),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {}
            Err(e) => return Err(e),
        }
    }
    Err(io::ErrorKind::AlreadyExists.into())
}

/// A moment of the film in ticks of a track of sound.
fn own(at: u64, track: &Track) -> u64 {
    (at as u128 * track.scale as u128 / SCALE as u128) as u64
}

/// The packet of sound a film has to begin with, a run-up before what is heard first. The packets
/// lie side by side without gaps from the opening of the camera on.
fn first(from: u64, track: &Track) -> u64 {
    match track.kind {
        Kind::Video { .. } => from,
        Kind::Sound { .. } => own(from, track).saturating_sub(RUN_UP) / RUN_UP * RUN_UP,
    }
}

fn made() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

/// What is noted in a film: what we know of all of them, why it was taken and its marks in seconds.
fn about(all: &Value, why: &str, marks: &[Mark], from: u64, until: u64) -> String {
    let marks: Vec<Value> = marks.iter().filter(|m| m.at >= from && m.at <= until).map(|m| json!({ "kind": m.kind, "at": (m.at - from) as f64 / SCALE as f64 })).collect();
    let mut text = all.clone();
    text["v"] = json!(1);
    text["why"] = json!(why);
    text["marks"] = json!(marks);
    text.to_string()
}

pub fn packet(data: Vec<u8>, at: u64, long: u32, key: bool) -> Packet {
    Packet { data: Arc::from(data), at, long, key }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::film::mp4::look;

    const FRAME: u64 = SCALE as u64 / 30;
    const SECOND: u64 = SCALE as u64;

    fn reel(dir: &Path) -> Reel {
        let mut reel = Reel::new(dir.join("films"), || "Minecraft".into(), json!({ "game": "26.4" }));
        reel.tracks(vec![
            Track { kind: Kind::Video { w: 640, h: 360, config: vec![1, 77, 0, 30, 0xff, 0xe1, 0, 1, 0x67, 1, 0, 1, 0x68] }, name: "Видео".into(), on: true, scale: SCALE, skip: 0, late: 0 },
            Track { kind: Kind::Sound { rate: 48_000, channels: 2, bits: 160_000, config: vec![0x11, 0x90] }, name: "Игра".into(), on: true, scale: 48_000, skip: 0, late: 0 },
        ]);
        reel
    }

    /// Does the work with files at once.
    fn done(reel: &mut Reel, jobs: Vec<Job>) -> Vec<News> {
        let news: Vec<News> = jobs.into_iter().filter_map(|job| job()).collect();
        for n in &news {
            if let News::Broke { film, .. } = n {
                reel.broke(*film);
            }
        }
        news
    }

    fn turn(reel: &mut Reel, now: u64) -> Vec<News> {
        let jobs = reel.turn(now);
        done(reel, jobs)
    }

    fn close(reel: &mut Reel, now: u64) -> Vec<News> {
        let jobs = reel.close(now);
        done(reel, jobs)
    }

    /// Runs the camera from one second to another: thirty pictures a second, a key every second, and the sound.
    fn run(reel: &mut Reel, from: u64, to: u64) -> Vec<News> {
        let mut news = Vec::new();
        let mut sound = (from * 48_000).div_ceil(1024);
        for i in from * 30..to * 30 {
            reel.take(0, packet(vec![(i / 30) as u8; 200], i * FRAME, 0, i % 30 == 0));
            while (sound + 1) * 1024 * SECOND / 48_000 <= (i + 1) * FRAME {
                reel.take(1, packet(vec![(sound * 1024 / 48_000) as u8; 30], sound * 1024, 1024, true));
                sound += 1;
            }
            news.extend(turn(reel, (i + 1) * FRAME));
        }
        news
    }

    fn saved(news: &[News]) -> (&Path, f64, &str) {
        match news {
            [News::Saved { path, seconds, why }] => (path, *seconds, why),
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn the_last_seconds_are_saved_after_they_happened() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        reel.keep(5);
        assert!(run(&mut reel, 0, 20).is_empty());
        // Older seconds are forgotten: a key more than was asked for, and never two.
        assert!((5.0..=6.1).contains(&reel.remembers()), "{}", reel.remembers());
        reel.mark("win", 17 * SECOND);
        reel.mark("old", 3 * SECOND);
        reel.save(5, 20 * SECOND, "win");
        // The last picture has not come yet.
        assert!(turn(&mut reel, 20 * SECOND).is_empty());
        let news = run(&mut reel, 20, 21);
        let (path, seconds, why) = saved(&news);
        assert_eq!((path.file_name().unwrap().to_str(), seconds, why), (Some("Minecraft.mp4"), 5., "win"));
        let look = look(File::open(path).unwrap()).unwrap().unwrap();
        assert!((look.seconds - 5.).abs() < 0.03, "{}", look.seconds);
        let note: Value = serde_json::from_slice(&look.note.unwrap()).unwrap();
        assert_eq!(note, json!({ "v": 1, "game": "26.4", "why": "win", "marks": [{ "kind": "win", "at": 2.0 }] }));
        // The next one does not take the place of the first.
        reel.save(2, 21 * SECOND, "key");
        let news = run(&mut reel, 21, 22);
        assert_eq!(saved(&news).0.file_name().unwrap().to_str(), Some("Minecraft (2).mp4"));
    }

    #[test]
    fn a_moment_has_what_is_there() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        reel.keep(60);
        run(&mut reel, 0, 3);
        reel.save(60, 3 * SECOND, "key");
        assert_eq!(saved(&run(&mut reel, 3, 4)).1, 3.);
        // Nothing has been taken yet: it is told and nothing is left on the disk.
        let mut empty = super::tests::reel(dir.path());
        empty.save(5, 0, "key");
        assert!(matches!(&close(&mut empty, 0)[..], [News::Failed { .. }]));
        assert_eq!(std::fs::read_dir(dir.path().join("films")).unwrap().count(), 1);
    }

    #[test]
    fn a_film_begins_with_a_whole_picture_and_ends_where_it_was_stopped() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        run(&mut reel, 0, 3);
        // In the middle of a second: the film begins with the next key.
        reel.start(3 * SECOND + SECOND / 2, "film");
        assert!(reel.recording());
        assert!(run(&mut reel, 3, 10).is_empty());
        reel.mark("totem", 9 * SECOND);
        reel.stop(10 * SECOND);
        assert!(!reel.recording());
        let news = run(&mut reel, 10, 11);
        let (path, seconds, why) = saved(&news);
        assert_eq!((seconds, why), (6., "film"));
        let look = look(File::open(path).unwrap()).unwrap().unwrap();
        assert!((look.seconds - 6.).abs() < 0.03, "{}", look.seconds);
        let note: Value = serde_json::from_slice(&look.note.unwrap()).unwrap();
        assert_eq!(note["marks"], json!([{ "kind": "totem", "at": 5.0 }]));
    }

    #[test]
    fn a_film_begins_with_the_picture_that_was_on_its_way() {
        let dir = tempfile::tempdir().unwrap();
        for (key, begins) in [(97, 97), (91, 120)] {
            let mut reel = reel(dir.path());
            run(&mut reel, 0, 3);
            // The player asks a few frames after the picture was taken, or much later.
            reel.start(100 * FRAME, "film");
            for i in 90..150 {
                reel.take(0, packet(vec![1; 10], i * FRAME, 0, i == key || i == 120));
            }
            let news = close(&mut reel, 150 * FRAME);
            assert_eq!(saved(&news).1, (150 - begins) as f64 / 30.);
        }
    }

    #[test]
    fn a_film_that_begins_at_once_after_another_takes_nothing_from_it() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        reel.start(0, "film");
        run(&mut reel, 0, 3);
        reel.stop(3 * SECOND);
        reel.start(3 * SECOND, "film");
        // The sound of the first film is late; the pictures of the second are there already.
        for i in 90..120 {
            reel.take(0, packet(vec![3; 200], i * FRAME, 0, i == 90));
        }
        assert!(turn(&mut reel, 4 * SECOND).is_empty());
        for n in 140..200 {
            reel.take(1, packet(vec![9; 30], n * 1024, 1024, true));
        }
        assert_eq!(saved(&turn(&mut reel, 4 * SECOND)).1, 3.);
        assert!(reel.recording());
        assert_eq!(saved(&close(&mut reel, 4 * SECOND)).1, 1.);
    }

    #[test]
    fn an_encoder_that_is_late_still_gives_the_film() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        reel.start(SECOND, "film");
        reel.stop(3 * SECOND);
        assert!(!reel.recording());
        // Its pictures come only now.
        assert_eq!(saved(&run(&mut reel, 0, 4)).1, 2.);
        // And one that has given nothing at all is told about, whether the player waits or goes on.
        for again in [true, false] {
            reel.start(9 * SECOND, "film");
            reel.stop(10 * SECOND);
            if again {
                reel.start(10 * SECOND, "film");
                assert!(matches!(&turn(&mut reel, 10 * SECOND)[..], [News::Failed { .. }]));
                reel.stop(10 * SECOND);
            }
            assert!(turn(&mut reel, 11 * SECOND).is_empty());
            assert!(matches!(&turn(&mut reel, 10 * SECOND + PATIENCE + 1)[..], [News::Failed { why, .. }] if why == "film"));
        }
    }

    #[test]
    fn a_film_and_a_moment_go_together() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        reel.keep(3);
        reel.start(0, "film");
        run(&mut reel, 0, 6);
        reel.save(3, 6 * SECOND, "key");
        let news = run(&mut reel, 6, 8);
        assert_eq!(saved(&news).1, 3.);
        // The camera is closed without a word: the film is whole.
        let news = close(&mut reel, 8 * SECOND);
        let (path, seconds, _) = saved(&news);
        assert_eq!(seconds, 8.);
        assert!((look(File::open(path).unwrap()).unwrap().unwrap().seconds - 8.).abs() < 0.03);
        // Nothing is remembered of what was held only for the film.
        assert_eq!(reel.held, reel.memory.iter().flatten().map(|p| p.data.len()).sum::<usize>());
    }

    #[test]
    fn a_silent_track_does_not_hold_a_film_up() {
        let dir = tempfile::tempdir().unwrap();
        let mut reel = reel(dir.path());
        reel.keep(5);
        for i in 0..90 {
            reel.take(0, packet(vec![1; 10], i * FRAME, 0, i % 30 == 0));
        }
        reel.save(2, 80 * FRAME, "key");
        assert!(turn(&mut reel, 90 * FRAME).is_empty());
        assert!((saved(&turn(&mut reel, 90 * FRAME + PATIENCE)).1 - 2.66).abs() < 0.01);
    }

    #[test]
    fn a_full_disk_is_told_and_does_not_stop_the_camera() {
        let dir = tempfile::tempdir().unwrap();
        // A file stands where the folder should be.
        std::fs::write(dir.path().join("films"), "").unwrap();
        let mut reel = reel(dir.path());
        reel.keep(5);
        reel.start(0, "film");
        let news = run(&mut reel, 0, 1);
        assert!(matches!(&news[..], [News::Broke { why, .. }] if why == "film"), "{news:?}");
        assert!(!reel.recording());
        reel.save(5, SECOND, "key");
        assert!(matches!(&run(&mut reel, 1, 2)[..], [News::Failed { why, .. }] if why == "key"));
        std::fs::remove_file(dir.path().join("films")).unwrap();
        reel.save(5, 2 * SECOND, "key");
        assert_eq!(saved(&run(&mut reel, 2, 3)).1, 2.);
    }

    #[test]
    fn pictures_that_stay_long_keep_their_length() {
        let dir = tempfile::tempdir().unwrap();
        // The last one stays until the camera is closed, or until the film was stopped before that.
        for (stop, now, seconds) in [(None, 63, 2.1), (None, 90, 3.), (Some(75), 90, 2.5), (None, 0, 2.1)] {
            let mut reel = reel(dir.path());
            reel.start(0, "film");
            for at in [0, 1, 2, 60, 61, 62] {
                reel.take(0, packet(vec![1; 10], at * FRAME, 0, at == 0));
            }
            if let Some(stop) = stop {
                reel.stop(stop * FRAME);
            }
            let news = close(&mut reel, now * FRAME);
            let (path, told, _) = saved(&news);
            assert!((told - seconds).abs() < 0.001, "{told} of {seconds}");
            assert!((look(File::open(path).unwrap()).unwrap().unwrap().seconds - seconds).abs() < 0.001);
        }
    }
}
