//! The worlds of the builds: their list, a world that goes to another build or is copied there, an
//! archive of one and the way back from it, a new name, and the end of one.
//!
//! A world never lands where another one is, and nothing is taken away before all of it has arrived.

use crate::{
    guest, install,
    net::{error, unheld, Meter, Progress, Report, Result, Stop},
    profiles::{self, root},
    safepath::{safe_child, safe_file_name, storable_name},
    AppState, Failure,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use serde_json::Value;
use std::{
    fs,
    io::{self, Read, Write},
    ops::Range,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Emitter, State};

/// Longer names do not fit the game's own list of worlds.
const LONGEST: usize = 64;
/// A picture of a world is 64 by 64 points; a larger file is not one.
const PICTURE: u64 = 256 << 10;
/// The description of a world with everything mods keep in it.
const DESCRIPTION: u64 = 64 << 20;
const RESERVE: u64 = 256 << 20;

#[derive(Debug, Default, Serialize)]
pub struct World {
    folder: String,
    title: String,
    /// The version of the game that has saved it last; empty when the world does not tell.
    game: String,
    mode: &'static str,
    cheats: bool,
    /// When it was left last, in milliseconds.
    played: i64,
    bytes: u64,
    picture: String,
    /// The description cannot be read: the game may bring it back from the second copy it keeps.
    damaged: bool,
}

/// An archive of a world, made here or by the game itself.
#[derive(Debug, Serialize)]
pub struct Copy {
    file: String,
    bytes: u64,
    made: u64,
}

#[derive(Debug, Serialize)]
pub struct Build {
    id: String,
    name: String,
    game: String,
    loader: String,
    /// Its game is open: nothing of it can be moved now.
    open: bool,
    worlds: Vec<World>,
    copies: Vec<Copy>,
}

/// What awaits a world in another build.
#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Fit {
    /// The build has an older game than the one that has saved the world.
    older: bool,
    /// It has a newer one: after the first visit there is no way back.
    newer: bool,
    /// One of the two versions is not a release, so they cannot be compared.
    unknown: bool,
    /// Mods with blocks, items or creatures of their own that the build has not.
    lacks: Vec<String>,
}

// ---- The description of a world ----------------------------------------------------------------

/// What is taken from level.dat, and where the name stands in it.
#[derive(Debug, Default, PartialEq)]
struct Level {
    title: String,
    /// The bytes of the name with its length before them.
    named: Range<usize>,
    game: String,
    mode: i64,
    hardcore: bool,
    cheats: bool,
    played: i64,
}

/// A reader of NBT that remembers nothing but its place.
pub(crate) struct Tags<'a> {
    bytes: &'a [u8],
    pub at: usize,
}
impl<'a> Tags<'a> {
    pub fn of(bytes: &'a [u8]) -> Self {
        Tags { bytes, at: 0 }
    }
    pub fn take(&mut self, n: usize) -> Option<&'a [u8]> {
        let part = self.bytes.get(self.at..self.at.checked_add(n)?)?;
        self.at += n;
        Some(part)
    }
    /// A whole number of so many bytes.
    fn number(&mut self, n: usize) -> Option<i64> {
        let part = self.take(n)?;
        let first = i64::from(*part.first()? as i8);
        Some(part[1..].iter().fold(first, |all, b| all << 8 | i64::from(*b)))
    }
    pub fn length(&mut self) -> Option<usize> {
        usize::try_from(self.number(4)?).ok()
    }
    pub fn text(&mut self) -> Option<String> {
        let long = usize::from(u16::from_be_bytes(self.take(2)?.try_into().ok()?));
        Some(from_java(self.take(long)?))
    }
    /// The next tag of a table: its kind and name, or nothing at the end of the table.
    pub fn next(&mut self) -> Option<Option<(u8, String)>> {
        match self.take(1)?[0] {
            0 => Some(None),
            kind => Some(Some((kind, self.text()?))),
        }
    }
    fn skip(&mut self, kind: u8, depth: u32) -> Option<()> {
        // The game itself goes no deeper than this.
        if depth > 512 {
            return None;
        }
        match kind {
            1..=6 => self.take([1, 2, 4, 8, 4, 8][usize::from(kind) - 1]).map(drop),
            7 | 11 | 12 => {
                let long = self.length()?;
                self.take(long.checked_mul(match kind { 7 => 1, 11 => 4, _ => 8 })?).map(drop)
            }
            8 => self.text().map(drop),
            9 => {
                let inside = self.take(1)?[0];
                let long = self.length()?;
                if inside == 0 {
                    return Some(());
                }
                (0..long).try_for_each(|_| self.skip(inside, depth + 1))
            }
            10 => {
                while let Some((kind, _)) = self.next()? {
                    self.skip(kind, depth + 1)?;
                }
                Some(())
            }
            _ => None,
        }
    }
    /// Goes through a table; what `each` does not read is passed over.
    pub fn table(&mut self, each: &mut dyn FnMut(&mut Self, u8, &str) -> Option<bool>) -> Option<()> {
        while let Some((kind, name)) = self.next()? {
            if !each(self, kind, &name)? {
                self.skip(kind, 0)?;
            }
        }
        Some(())
    }
}

/// Java writes letters above the first 65536 as two of three bytes, and nought as two.
fn from_java(bytes: &[u8]) -> String {
    let (mut units, mut i) = (Vec::with_capacity(bytes.len()), 0);
    while i < bytes.len() {
        let next = |n: usize| u16::from(bytes.get(i + n).copied().unwrap_or(0x3f) & 0x3f);
        let (unit, long) = match bytes[i] {
            b if b & 0xf0 == 0xe0 => (u16::from(b & 0x0f) << 12 | next(1) << 6 | next(2), 3),
            b if b & 0xe0 == 0xc0 => (u16::from(b & 0x1f) << 6 | next(1), 2),
            b => (u16::from(b), 1),
        };
        units.push(unit);
        i += long;
    }
    String::from_utf16_lossy(&units)
}
pub(crate) fn to_java(text: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(text.len());
    for unit in text.encode_utf16() {
        match unit {
            1..=0x7f => out.push(unit as u8),
            0 | 0x80..=0x7ff => out.extend([0xc0 | (unit >> 6) as u8, 0x80 | (unit & 0x3f) as u8]),
            _ => out.extend([0xe0 | (unit >> 12) as u8, 0x80 | (unit >> 6 & 0x3f) as u8, 0x80 | (unit & 0x3f) as u8]),
        }
    }
    out
}

impl Level {
    fn of(bytes: &[u8]) -> Option<Level> {
        let mut tags = Tags { bytes, at: 0 };
        let (mut level, mut found) = (Level::default(), false);
        let (10, _) = tags.next()?? else { return None };
        tags.table(&mut |tags, kind, name| {
            if (kind, name) != (10, "Data") {
                return Some(false);
            }
            found = true;
            tags.table(&mut |tags, kind, name| {
                match (kind, name) {
                    (8, "LevelName") => {
                        let from = tags.at;
                        level.title = tags.text()?;
                        level.named = from..tags.at;
                    }
                    (3, "GameType") => level.mode = tags.number(4)?,
                    (1, "hardcore") => level.hardcore |= tags.number(1)? != 0,
                    (1, "allowCommands") => level.cheats = tags.number(1)? != 0,
                    (4, "LastPlayed") => level.played = tags.number(8)?,
                    (10, "Version") => tags.table(&mut |tags, kind, name| {
                        if (kind, name) == (8, "Name") {
                            level.game = tags.text()?;
                            return Some(true);
                        }
                        Some(false)
                    })?,
                    // Minecraft 26 keeps it one step deeper.
                    (10, "difficulty_settings") => tags.table(&mut |tags, kind, name| {
                        if (kind, name) == (1, "hardcore") {
                            level.hardcore |= tags.number(1)? != 0;
                            return Some(true);
                        }
                        Some(false)
                    })?,
                    _ => return Some(false),
                }
                Some(true)
            })?;
            Some(true)
        })?;
        found.then_some(level)
    }
}

fn unpacked(path: &Path) -> io::Result<Vec<u8>> {
    let mut out = Vec::new();
    flate2::read::GzDecoder::new(io::BufReader::new(fs::File::open(path)?)).take(DESCRIPTION).read_to_end(&mut out)?;
    Ok(out)
}

fn level(world: &Path) -> Option<Level> {
    Level::of(&unpacked(&world.join("level.dat")).ok()?)
}

/// Gives a world another name for the game's list; its folder stays, for much is tied to that.
fn rename(world: &Path, title: &str) -> Result<(), Stop> {
    let file = world.join("level.dat");
    let mut bytes = unpacked(&file)?;
    let named = Level::of(&bytes).map(|l| l.named).filter(|named| !named.is_empty()).ok_or("Описание этого мира повреждено, название не изменить")?;
    let text = to_java(title);
    let long = u16::try_from(text.len()).map_err(|_| "Слишком длинное название")?;
    bytes.splice(named, long.to_be_bytes().into_iter().chain(text));
    let part = world.join("level.dat.part");
    let mut out = flate2::write::GzEncoder::new(fs::File::create(&part)?, flate2::Compression::default());
    out.write_all(&bytes)?;
    out.finish()?.sync_all()?;
    Ok(unheld(|| fs::rename(&part, &file))?)
}

// ---- What there is -----------------------------------------------------------------------------

fn game(root: &Path, profile: &str) -> Result<PathBuf, Stop> {
    profiles::read(root, profile)?;
    Ok(profiles::profile_dir(root, profile)?.join(".minecraft"))
}

/// The folder of a world that is there.
fn find(game: &Path, world: &str) -> Result<PathBuf, Stop> {
    let dir = safe_child(&game.join("saves"), &safe_file_name(world)?)?;
    let real = fs::symlink_metadata(&dir).is_ok_and(|m| m.is_dir()) && dir.join("level.dat").is_file();
    if !real {
        return Err("Этого мира в сборке уже нет".into());
    }
    Ok(dir)
}

/// Goes through the files of a world; the lock belongs to a game that is open.
fn files(world: &Path) -> io::Result<Vec<(PathBuf, u64)>> {
    let (mut out, mut stack) = (vec![], vec![PathBuf::new()]);
    while let Some(at) = stack.pop() {
        for entry in fs::read_dir(world.join(&at))? {
            let entry = entry?;
            let (meta, inside) = (fs::symlink_metadata(entry.path())?, at.join(entry.file_name()));
            if meta.is_dir() {
                stack.push(inside);
            } else if meta.is_file() && inside != Path::new("session.lock") {
                out.push((inside, meta.len()));
            }
        }
    }
    Ok(out)
}
fn size(files: &[(PathBuf, u64)]) -> u64 {
    files.iter().map(|(_, bytes)| bytes).sum()
}

fn look(dir: &Path, folder: String) -> World {
    let mut world = World { bytes: files(dir).map_or(0, |all| size(&all)), ..World::default() };
    let picture = dir.join("icon.png");
    if fs::metadata(&picture).is_ok_and(|m| m.is_file() && m.len() <= PICTURE) {
        world.picture = fs::read(picture).ok().filter(|b| b.starts_with(b"\x89PNG")).map(|b| format!("data:image/png;base64,{}", STANDARD.encode(b))).unwrap_or_default();
    }
    match level(dir) {
        Some(level) => {
            world.title = level.title.trim().to_owned();
            world.game = level.game;
            world.mode = match level.mode {
                _ if level.hardcore => "hardcore",
                1 => "creative",
                2 => "adventure",
                3 => "spectator",
                _ => "survival",
            };
            world.cheats = level.cheats;
            world.played = level.played;
        }
        None => world.damaged = true,
    }
    if world.title.is_empty() {
        world.title.clone_from(&folder);
    }
    world.folder = folder;
    world
}

fn copies(game: &Path) -> Vec<Copy> {
    let mut all: Vec<Copy> = fs::read_dir(game.join("backups"))
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| {
            let (file, meta) = (entry.file_name().into_string().ok()?, entry.metadata().ok()?);
            let made = meta.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?.as_millis() as u64;
            (meta.is_file() && file.to_ascii_lowercase().ends_with(".zip") && safe_file_name(&file).is_ok()).then_some(Copy { file, bytes: meta.len(), made })
        })
        .collect();
    all.sort_by_key(|copy| std::cmp::Reverse(copy.made));
    all
}

fn list(root: &Path, open: impl Fn(&str) -> bool) -> Result<Vec<Build>, Stop> {
    let mut out = vec![];
    for p in profiles::list(root)? {
        let dir = profiles::profile_dir(root, &p.id)?;
        let game = dir.join(".minecraft");
        let mut worlds: Vec<World> = profiles::worlds(&dir)?.into_iter().map(|folder| look(&game.join("saves").join(&folder), folder)).collect();
        worlds.sort_by_key(|world| std::cmp::Reverse(world.played));
        out.push(Build { open: open(&p.id), worlds, copies: copies(&game), id: p.id, name: p.name, game: p.game, loader: p.loader });
    }
    Ok(out)
}

/// The number of a release: «1.21» and «26.4» have two parts, «1.21.11» has three.
fn release(version: &str) -> Option<[u32; 3]> {
    let parts: Vec<u32> = version.split('.').map(|n| n.parse().ok()).collect::<Option<_>>()?;
    (2..=3).contains(&parts.len()).then(|| [parts[0], parts[1], parts.get(2).copied().unwrap_or(0)])
}

fn fit(root: &Path, from: &str, world: &str, to: &str) -> Result<Fit, Stop> {
    let dir = find(&game(root, from)?, world)?;
    let there = profiles::read(root, to)?;
    let saved = level(&dir).map(|l| l.game).unwrap_or_default();
    let mut fit = match (release(&saved), release(&there.game)) {
        (Some(world), Some(game)) => Fit { older: game < world, newer: game > world, ..Fit::default() },
        _ => Fit { unknown: saved != there.game, ..Fit::default() },
    };
    if from != to {
        fit.lacks = guest::missing(&profiles::profile_dir(root, from)?, &profiles::profile_dir(root, to)?);
    }
    Ok(fit)
}

// ---- What can be done --------------------------------------------------------------------------

/// A place for a world nobody stands on: «Дом», «Дом (2)» and so on.
fn vacant(saves: &Path, wanted: &str) -> Result<(String, PathBuf), Stop> {
    let wanted = storable_name(wanted);
    for i in 1..1000 {
        let name = if i == 1 { wanted.clone() } else { format!("{wanted} ({i})") };
        let place = safe_child(saves, &name)?;
        if fs::symlink_metadata(&place).is_err() {
            return Ok((name, place));
        }
    }
    Err("В сборке слишком много миров с этим названием".into())
}

/// Copies the files of a world into a folder that is not there yet, and looks whether all of it has come.
fn copy(from: &Path, to: &Path, progress: &Progress) -> Result<(), Stop> {
    let all = files(from)?;
    install::enough_space(from, size(&all) + RESERVE)?;
    let meter = Meter::new(progress, "Копируем мир", size(&all), all.len() as u64);
    fs::create_dir_all(to)?;
    for (file, bytes) in &all {
        let target = to.join(file);
        fs::create_dir_all(target.parent().ok_or("Пустой путь")?)?;
        if unheld(|| fs::copy(from.join(file), &target))? != *bytes {
            return Err("Мир меняется прямо сейчас: закройте игру и повторите".into());
        }
        meter.add(*bytes);
        meter.file_done();
    }
    Ok(())
}

/// The marks the player has set in a world go with it to the build where it lives now.
fn carry_marks(from: &Path, world: &str, to: &Path, named: &str) -> Result<(), Stop> {
    let file = |game: &Path| game.join(crate::client::CONFIG).join("marks.json");
    let read = |game: &Path| -> Option<Vec<Value>> { serde_json::from_slice(&fs::read(file(game)).ok()?).ok() };
    let Some(all) = read(from) else { return Ok(()) };
    let text = |mark: &Value, key: &str| mark[key].as_str().unwrap_or_default().to_owned();
    let mut own: Vec<Value> = all.into_iter().filter(|mark| text(mark, "place").is_empty() && text(mark, "realm") == world).collect();
    // A list that is there and cannot be read is left alone.
    let there = if file(to).exists() { read(to) } else { Some(vec![]) };
    let (Some(mut there), false) = (there, own.is_empty()) else { return Ok(()) };
    own.iter_mut().for_each(|mark| mark["realm"] = named.into());
    there.extend(own);
    fs::create_dir_all(to.join(crate::client::CONFIG))?;
    profiles::write_json(&file(to), &there)
}

struct Send<'a> {
    from: &'a str,
    world: &'a str,
    to: &'a str,
    moves: bool,
    /// The time of the player's clock for the name of an archive.
    at: &'a str,
}

/// Takes a world to another build. A copy may also stay in the same one.
fn send(root: &Path, what: &Send, progress: &Progress) -> Result<String, Stop> {
    let (here, there) = (game(root, what.from)?, game(root, what.to)?);
    let source = find(&here, what.world)?;
    let title = level(&source).map(|l| l.title).unwrap_or_default();
    let saves = there.join("saves");
    if what.moves {
        if what.from == what.to {
            return Err("Мир уже в этой сборке".into());
        }
        let fit = fit(root, what.from, what.world, what.to)?;
        if fit.older {
            return Err("В этой сборке Minecraft старше, чем мир. Туда можно отправить только копию".into());
        }
        // The game changes a world of an older version for good: the way back is an archive.
        if fit.newer || fit.unknown {
            pack(&source, &there, what.at, progress)?;
        }
        fs::create_dir_all(&saves)?;
        let (name, place) = vacant(&saves, what.world)?;
        if unheld(|| fs::rename(&source, &place)).is_ok() {
            carry_marks(&here, what.world, &there, &name)?;
            return Ok(name);
        }
    }
    fs::create_dir_all(&saves)?;
    // Beside the worlds, so that the last step is one move; the game takes no world without a level.dat for one.
    let stage = tempfile::Builder::new().prefix(".world-").tempdir_in(&there)?;
    let ready = stage.path().join("world");
    copy(&source, &ready, progress)?;
    let (name, place) = vacant(&saves, what.world)?;
    if what.from == what.to && !title.is_empty() {
        let copied: String = title.chars().take(LONGEST - 8).collect();
        rename(&ready, &format!("{copied} (копия)"))?;
    }
    unheld(|| fs::rename(&ready, &place))?;
    carry_marks(&here, what.world, &there, &name)?;
    if what.moves {
        fs::remove_dir_all(&source).map_err(|_| "Мир перенесён, но старая копия открыта в другой программе и осталась на месте")?;
    }
    Ok(name)
}

fn stamp(at: &str) -> Result<&str, Stop> {
    let fits = at.len() == 19 && at.bytes().enumerate().all(|(i, b)| match i { 4 | 7 | 13 | 16 => b == b'-', 10 => b == b'_', _ => b.is_ascii_digit() });
    if fits { Ok(at) } else { Err("Неверное время копии".into()) }
}

/// Puts a world into an archive beside those the game makes itself and with a name of the same kind.
fn pack(world: &Path, game: &Path, at: &str, progress: &Progress) -> Result<String, Stop> {
    let folder = world.file_name().and_then(|n| n.to_str()).ok_or("Нет имени мира")?;
    let all = files(world)?;
    install::enough_space(game, size(&all) + RESERVE)?;
    let backups = game.join("backups");
    fs::create_dir_all(&backups)?;
    let name = format!("{}_{folder}.zip", stamp(at)?);
    let target = safe_child(&backups, &name)?;
    let meter = Meter::new(progress, "Собираем архив мира", size(&all), all.len() as u64);
    let part = tempfile::Builder::new().prefix(".world-").tempfile_in(&backups)?;
    let mut zip = zip::ZipWriter::new(io::BufWriter::new(part.reopen()?));
    for (file, bytes) in &all {
        let inside = file.iter().map(|p| p.to_string_lossy()).collect::<Vec<_>>().join("/");
        // The game packs its regions itself: a harder try only takes time.
        let how = zip::write::SimpleFileOptions::default().compression_level(Some(1)).large_file(*bytes >= u64::from(u32::MAX));
        zip.start_file(format!("{folder}/{inside}"), how).map_err(error)?;
        let mut from = unheld(|| fs::File::open(world.join(file)))?;
        if io::copy(&mut from, &mut zip)? != *bytes {
            return Err("Мир меняется прямо сейчас: закройте игру и повторите".into());
        }
        meter.add(*bytes);
        meter.file_done();
    }
    zip.finish().map_err(error)?.into_inner().map_err(|e| Stop::from(e.into_error()))?.sync_all()?;
    part.persist(&target).map_err(|e| Stop::from(e.error))?;
    Ok(name)
}

/// The worlds of an unpacked archive: they may lie a few folders deep, and one never lies in another.
fn inside(dir: &Path, depth: u32, out: &mut Vec<PathBuf>) -> io::Result<()> {
    if dir.join("level.dat").is_file() {
        out.push(dir.to_owned());
        return Ok(());
    }
    if depth > 0 {
        let mut folders: Vec<PathBuf> = fs::read_dir(dir)?.flatten().filter(|e| e.file_type().is_ok_and(|t| t.is_dir())).map(|e| e.path()).collect();
        folders.sort();
        folders.iter().try_for_each(|folder| inside(folder, depth - 1, out))?;
    }
    Ok(())
}

/// The worlds of an unpacked archive, or what the archive is when it holds none.
pub fn found(dir: &Path) -> Result<Vec<PathBuf>, Stop> {
    let mut worlds = vec![];
    inside(dir, 4, &mut worlds)?;
    if worlds.is_empty() {
        return Err(if dir.join("db").is_dir() || dir.join("levelname.txt").is_file() {
            "Это мир Minecraft Bedrock, Java-версия его не откроет"
        } else if dir.join("pack.mcmeta").is_file() || dir.join("assets").is_dir() {
            "Это набор ресурсов, а не мир. Выберите другой файл карты"
        } else {
            "В архиве нет мира Minecraft: не нашли файл level.dat"
        }
        .into());
    }
    Ok(worlds)
}

/// What an archive of a map holds: its worlds and the sets of textures that lie beside them.
pub struct Map {
    pub worlds: Vec<PathBuf>,
    pub looks: Vec<PathBuf>,
}

/// The archives of an unpacked one; those inside a world are its own.
fn archives(dir: &Path, depth: u32, out: &mut Vec<PathBuf>) -> io::Result<()> {
    if dir.join("level.dat").is_file() {
        return Ok(());
    }
    let mut all: Vec<PathBuf> = fs::read_dir(dir)?.flatten().map(|e| e.path()).collect();
    all.sort();
    for path in all {
        if path.is_dir() && depth > 0 {
            archives(&path, depth - 1, out)?;
        } else if path.is_file() && path.extension().is_some_and(|e| e.eq_ignore_ascii_case("zip")) {
            out.push(path);
        }
    }
    Ok(())
}

/// Like `found`; a world that lies in one more archive is taken out of it.
pub fn map(dir: &Path, progress: &Progress) -> Result<Map, Stop> {
    let (mut all, mut looks) = (vec![], vec![]);
    archives(dir, 2, &mut all)?;
    let mut worlds = found(dir);
    for file in all.into_iter().take(12) {
        let Ok(zip) = install::open_zip(&file) else { continue };
        let names: Vec<&str> = zip.file_names().collect();
        if names.contains(&"pack.mcmeta") {
            looks.push(file);
        } else if worlds.is_err() && names.iter().any(|name| name.rsplit(['/', '\\']).next() == Some("level.dat")) {
            drop(names);
            let folder = file.with_extension("");
            if !folder.exists() {
                fs::create_dir(&folder)?;
                install::unzip(progress, "Распаковка мира", &file, &folder)?;
            }
        }
    }
    if worlds.is_err() {
        // What the outer archive is called says more than the one inside it.
        worlds = found(dir).or(worlds);
    }
    Ok(Map { worlds: worlds?, looks })
}

/// Puts the textures of a map beside those of the build and names them; one that is there already stays.
pub fn keep_looks(game: &Path, looks: &[PathBuf]) -> Vec<String> {
    let to = game.join("resourcepacks");
    let _ = fs::create_dir_all(&to);
    let named = looks.iter().filter_map(|from| Some((from, from.file_name()?.to_str()?)));
    named.filter(|(from, name)| !to.join(name).exists() && unheld(|| fs::rename(from, to.join(name))).is_ok()).map(|(_, name)| format!("«{}»", name.trim_end_matches(".zip"))).collect()
}

/// Takes the worlds out of an archive and puts them beside those of a build. `named` is how the
/// archive itself is called, for a world that lies in it without a folder.
fn take(root: &Path, profile: &str, archive: &Path, named: &str, progress: &Progress) -> Result<Vec<String>, Stop> {
    let there = game(root, profile)?;
    let stage = tempfile::Builder::new().prefix(".world-").tempdir_in(&there)?;
    install::unzip(progress, "Распаковка мира", archive, stage.path())?;
    let Map { worlds, looks } = map(stage.path(), progress)?;
    keep_looks(&there, &looks);
    let saves = there.join("saves");
    fs::create_dir_all(&saves)?;
    let mut out = vec![];
    for world in worlds {
        let own = if world == stage.path() { None } else { world.file_name().and_then(|n| n.to_str()) };
        // «2026-12-29_14-32-10_Дом.zip» is an archive of «Дом».
        let named = named.trim_end_matches(".zip");
        let plain = named.split_at_checked(20).filter(|(at, rest)| stamp(&at[..19]).is_ok() && !rest.is_empty()).map_or(named, |(_, rest)| rest);
        let (name, place) = vacant(&saves, own.unwrap_or(plain))?;
        let _ = fs::remove_file(world.join("session.lock"));
        // The root of the archive is the folder of the stage: that one stays, and what is in it goes.
        if own.is_none() {
            fs::create_dir(&place)?;
            for entry in fs::read_dir(&world)? {
                let entry = entry?;
                unheld(|| fs::rename(entry.path(), place.join(entry.file_name())))?;
            }
        } else {
            unheld(|| fs::rename(&world, &place))?;
        }
        out.push(name);
    }
    Ok(out)
}

fn title(given: &str) -> Result<String, Stop> {
    let title = given.split_whitespace().collect::<Vec<_>>().join(" ");
    if title.is_empty() || title.chars().count() > LONGEST || title.chars().any(char::is_control) {
        return Err(format!("Название мира: от 1 до {LONGEST} знаков").into());
    }
    Ok(title)
}

// ---- What the window asks for ------------------------------------------------------------------

type Answer<T> = std::result::Result<T, Failure>;

async fn heavy<T: std::marker::Send + 'static>(act: impl FnOnce() -> Result<T, Stop> + std::marker::Send + 'static) -> Answer<T> {
    Ok(tauri::async_runtime::spawn_blocking(act).await.map_err(error)??)
}
fn shown(app: &AppHandle) -> Box<Progress> {
    let events = app.clone();
    Box::new(move |r: Report| {
        let _ = events.emit("progress", r);
    })
}

#[tauri::command]
pub async fn world_list(app: AppHandle, state: State<'_, AppState>) -> Answer<Vec<Build>> {
    let root = root(&app)?;
    let open: Vec<String> = state.games.list().into_iter().map(|game| game.profile).collect();
    heavy(move || list(&root, |id| open.iter().any(|one| one == id))).await
}

#[tauri::command]
pub async fn world_fit(app: AppHandle, from: String, world: String, to: String) -> Answer<Fit> {
    let root = root(&app)?;
    heavy(move || fit(&root, &from, &world, &to)).await
}

#[tauri::command]
pub async fn world_send(app: AppHandle, state: State<'_, AppState>, from: String, world: String, to: String, moves: bool, at: String) -> Answer<String> {
    let _job = state.work_on(&from)?;
    state.games.free(&to)?;
    let (root, progress) = (root(&app)?, shown(&app));
    heavy(move || send(&root, &Send { from: &from, world: &world, to: &to, moves, at: &at }, &*progress)).await
}

#[tauri::command]
pub async fn world_rename(app: AppHandle, state: State<'_, AppState>, profile: String, world: String, name: String) -> Answer<()> {
    let _job = state.work_on(&profile)?;
    let root = root(&app)?;
    heavy(move || rename(&find(&game(&root, &profile)?, &world)?, &title(&name)?)).await
}

/// The computer keeps a deleted world in its recycle bin; a phone has none.
#[tauri::command]
pub async fn world_remove(app: AppHandle, state: State<'_, AppState>, profile: String, world: String) -> Answer<()> {
    let _job = state.work_on(&profile)?;
    let root = root(&app)?;
    heavy(move || {
        let dir = find(&game(&root, &profile)?, &world)?;
        #[cfg(desktop)]
        return Ok(crate::film::pick::bin(&dir)?);
        #[cfg(mobile)]
        Ok(fs::remove_dir_all(dir)?)
    })
    .await
}

#[tauri::command]
pub async fn world_pack(app: AppHandle, state: State<'_, AppState>, profile: String, world: String, at: String) -> Answer<String> {
    let _job = state.work_on(&profile)?;
    let (root, progress) = (root(&app)?, shown(&app));
    heavy(move || {
        let game = game(&root, &profile)?;
        pack(&find(&game, &world)?, &game, &at, &*progress)
    })
    .await
}

fn archive(root: &Path, profile: &str, file: &str) -> Result<PathBuf, Stop> {
    let path = safe_child(&game(root, profile)?.join("backups"), &safe_file_name(file)?)?;
    if !path.is_file() || !file.to_ascii_lowercase().ends_with(".zip") {
        return Err("Этого архива уже нет".into());
    }
    Ok(path)
}

/// Puts the world of an archive beside the others: what is there stays as it is.
#[tauri::command]
pub async fn world_unpack(app: AppHandle, state: State<'_, AppState>, profile: String, file: String) -> Answer<Vec<String>> {
    let _job = state.work_on(&profile)?;
    let (root, progress) = (root(&app)?, shown(&app));
    heavy(move || take(&root, &profile, &archive(&root, &profile, &file)?, &file, &*progress)).await
}

#[tauri::command]
pub async fn world_unkeep(app: AppHandle, state: State<'_, AppState>, profile: String, file: String) -> Answer<()> {
    let _job = state.work()?;
    let root = root(&app)?;
    heavy(move || {
        let path = archive(&root, &profile, &file)?;
        #[cfg(desktop)]
        return Ok(crate::film::pick::bin(&path)?);
        #[cfg(mobile)]
        Ok(fs::remove_file(path)?)
    })
    .await
}

/// Gives the archive out of the launcher: a computer shows it in its folder, a phone asks where to
/// put it. False when the player has thought better of it.
#[tauri::command]
pub async fn world_give(app: AppHandle, profile: String, file: String) -> Answer<bool> {
    let path = archive(&root(&app)?, &profile, &file)?;
    #[cfg(target_os = "android")]
    return heavy(move || Ok(crate::mobile(&app, "saveFile", serde_json::json!({ "path": path, "name": file }))?["saved"] == true)).await;
    #[cfg(not(target_os = "android"))]
    {
        use tauri_plugin_opener::OpenerExt;
        app.opener().reveal_item_in_dir(path).map_err(error)?;
        Ok(true)
    }
}

/// Lets the player choose an archive with a world for a build; none when they have not.
#[tauri::command]
pub async fn world_bring(app: AppHandle, state: State<'_, AppState>, profile: String) -> Answer<Vec<String>> {
    let root = root(&app)?;
    game(&root, &profile)?;
    #[cfg(desktop)]
    let (chosen, own) = {
        let over = crate::film::shelf::over(&app);
        (heavy(move || Ok(crate::film::pick::archive(over)?)).await?.map(|path| (path.file_name().unwrap_or_default().to_string_lossy().into_owned(), path)), false)
    };
    #[cfg(target_os = "android")]
    let (chosen, own) = {
        let asked = app.clone();
        let file = heavy(move || Ok(crate::mobile(&asked, "openFile", serde_json::json!({}))?)).await?;
        (file["path"].as_str().map(|path| (file["name"].as_str().unwrap_or("Мир").to_owned(), PathBuf::from(path))), true)
    };
    let Some((name, path)) = chosen else { return Ok(vec![]) };
    let done = async {
        let _job = state.work_on(&profile)?;
        let (progress, from) = (shown(&app), path.clone());
        heavy(move || take(&root, &profile, &from, &name, &*progress)).await
    }
    .await;
    // The phone has given a copy of its own.
    if own {
        let _ = fs::remove_file(&path);
    }
    done
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tag(kind: u8, name: &str, body: &[u8]) -> Vec<u8> {
        let mut out = vec![kind];
        out.extend((name.len() as u16).to_be_bytes());
        out.extend(name.as_bytes());
        out.extend(body);
        out
    }
    fn word(text: &str) -> Vec<u8> {
        let text = to_java(text);
        [&(text.len() as u16).to_be_bytes()[..], &text].concat()
    }
    /// A description like that of the game, with things of every kind before and after the name.
    fn described(title: &str, game: &str) -> Vec<u8> {
        let list = [&[10u8][..], &2i32.to_be_bytes(), &tag(1, "a", &[1]), &[0, 0]].concat();
        let data = [
            tag(9, "ServerBrands", &list),
            tag(12, "longs", &[&2i32.to_be_bytes()[..], &[7; 16]].concat()),
            tag(10, "Player", &[tag(6, "x", &[0; 8]), tag(8, "LevelName", &word("не то")), vec![0]].concat()),
            tag(8, "LevelName", &word(title)),
            tag(3, "GameType", &1i32.to_be_bytes()),
            tag(1, "allowCommands", &[1]),
            tag(4, "LastPlayed", &1_798_608_863_866i64.to_be_bytes()),
            tag(10, "Version", &[tag(3, "Id", &[0, 0, 20, 16]), tag(8, "Name", &word(game)), vec![0]].concat()),
            tag(10, "difficulty_settings", &[tag(1, "hardcore", &[0]), vec![0]].concat()),
            tag(7, "bytes", &[&3i32.to_be_bytes()[..], &[1, 2, 3]].concat()),
            vec![0],
        ]
        .concat();
        [tag(10, "", &tag(10, "Data", &data)), vec![0]].concat()
    }
    fn world(game_dir: &Path, folder: &str, title: &str, game: &str) -> PathBuf {
        let dir = game_dir.join("saves").join(folder);
        fs::create_dir_all(dir.join("region")).unwrap();
        fs::write(dir.join("region/r.0.0.mca"), vec![5; 9000]).unwrap();
        fs::write(dir.join("session.lock"), "☃").unwrap();
        let mut out = flate2::write::GzEncoder::new(fs::File::create(dir.join("level.dat")).unwrap(), flate2::Compression::fast());
        out.write_all(&described(title, game)).unwrap();
        out.finish().unwrap();
        dir
    }
    fn build(root: &Path, name: &str, game: &str) -> (String, PathBuf) {
        let p = profiles::new_profile(name, game, "fabric", "0.17.0").unwrap();
        let dir = profiles::profile_dir(root, &p.id).unwrap();
        fs::create_dir_all(dir.join(".minecraft/mods")).unwrap();
        profiles::write_json(&dir.join("profile.json"), &p).unwrap();
        (p.id, dir.join(".minecraft"))
    }
    const AT: &str = "2026-12-29_14-32-10";
    fn go(root: &Path, from: &str, world: &str, to: &str, moves: bool) -> Result<String, Stop> {
        send(root, &Send { from, world, to, moves, at: AT }, &|_| {})
    }

    #[test]
    fn a_description_is_read_and_renamed() {
        let dir = tempfile::tempdir().unwrap();
        let home = world(dir.path(), "home", "Дом 🏠", "26.4");
        let was = level(&home).unwrap();
        assert_eq!((was.title.as_str(), was.game.as_str(), was.mode, was.cheats, was.hardcore, was.played), ("Дом 🏠", "26.4", 1, true, false, 1_798_608_863_866));
        rename(&home, "Замок у реки 🏰 и мост").unwrap();
        let now = level(&home).unwrap();
        assert_eq!(now.title, "Замок у реки 🏰 и мост");
        assert_eq!((now.game, now.mode, now.played), (was.game, was.mode, was.played), "the rest stays");
        assert_eq!(unpacked(&home.join("level.dat")).unwrap(), described("Замок у реки 🏰 и мост", "26.4"));
        assert_eq!(from_java(&to_java("a\0я🏠")), "a\0я🏠");
    }

    #[test]
    fn a_broken_description_harms_nobody() {
        let dir = tempfile::tempdir().unwrap();
        let whole = described("Дом", "1.21.1");
        for end in 0..whole.len() {
            assert_eq!(Level::of(&whole[..end]), None, "{end}");
        }
        assert_eq!(Level::of(&[&[10, 0, 0][..], &[9, 0, 0, 9].repeat(4000)].concat()), None);
        let home = world(dir.path(), "home", "Дом", "1.21.1");
        fs::write(home.join("level.dat"), "нет").unwrap();
        let seen = look(&home, "home".into());
        assert!(seen.damaged && seen.title == "home");
        assert!(rename(&home, "Имя").is_err());
        assert_eq!(fs::read(home.join("level.dat")).unwrap(), "нет".as_bytes());
    }

    #[test]
    fn a_copy_leaves_the_world_and_takes_no_place_of_another() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        let ((a, from), (b, to)) = (build(root, "Старая", "1.21.1"), build(root, "Новая", "26.4"));
        let home = world(&from, "Дом", "Дом", "1.21.1");
        world(&to, "Дом", "Чужой дом", "26.4");
        fs::create_dir_all(from.join("config/forumclient")).unwrap();
        fs::write(from.join("config/forumclient/marks.json"), r#"[{"name":"Шахта","place":"","realm":"Дом"},{"name":"Спавн","place":"mc.example.org","realm":""},{"name":"Порт","place":"","realm":"Другой"}]"#).unwrap();
        assert_eq!(go(root, &a, "Дом", &b, false).unwrap(), "Дом (2)");
        let there = to.join("saves/Дом (2)");
        assert_eq!(level(&there).unwrap().title, "Дом");
        assert!(home.join("level.dat").is_file() && !there.join("session.lock").exists());
        assert_eq!(fs::read(there.join("region/r.0.0.mca")).unwrap().len(), 9000);
        assert_eq!(level(&to.join("saves/Дом")).unwrap().title, "Чужой дом");
        let marks: Value = serde_json::from_slice(&fs::read(to.join("config/forumclient/marks.json")).unwrap()).unwrap();
        assert_eq!(marks, serde_json::json!([{"name": "Шахта", "place": "", "realm": "Дом (2)"}]));
        // In its own build a copy is told from the first by its name.
        assert_eq!(go(root, &a, "Дом", &a, false).unwrap(), "Дом (2)");
        assert_eq!(level(&from.join("saves/Дом (2)")).unwrap().title, "Дом (копия)");
        assert!(go(root, &a, "Дом", &a, true).is_err() && go(root, &a, "../Дом", &b, false).is_err() && go(root, &a, "Нет", &b, false).is_err());
        assert!(fs::read_dir(&to).unwrap().flatten().all(|e| !e.file_name().to_string_lossy().starts_with(".world-")));
    }

    #[test]
    fn a_move_to_a_newer_game_keeps_a_way_back() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        let ((a, from), (b, to), (c, same)) = (build(root, "Старая", "1.21.1"), build(root, "Новая", "26.4"), build(root, "Такая же", "1.21.1"));
        world(&from, "Дом", "Дом", "1.21.1");
        assert_eq!(fit(root, &a, "Дом", &b).unwrap(), Fit { newer: true, ..Fit::default() });
        assert_eq!(fit(root, &a, "Дом", &c).unwrap(), Fit::default());
        assert_eq!(go(root, &a, "Дом", &c, true).unwrap(), "Дом");
        assert!(!from.join("saves/Дом").exists() && copies(&same).is_empty());
        assert_eq!(go(root, &c, "Дом", &b, true).unwrap(), "Дом");
        assert!(!same.join("saves/Дом").exists());
        assert_eq!(copies(&to)[0].file, format!("{AT}_Дом.zip"));
        // The game of the new build has saved it: there is no way back for the world itself.
        world(&to, "Дом", "Дом", "26.4");
        assert!(fit(root, &b, "Дом", &a).unwrap().older);
        assert!(go(root, &b, "Дом", &a, true).is_err() && to.join("saves/Дом").is_dir());
        // The archive brings the old one back, beside the new.
        assert_eq!(take(root, &b, &to.join(format!("backups/{AT}_Дом.zip")), "x.zip", &|_| {}).unwrap(), ["Дом (2)"]);
        assert_eq!(level(&to.join("saves/Дом (2)")).unwrap().game, "1.21.1");
        world(&from, "Снимок", "Снимок", "26w14a");
        assert!(fit(root, &a, "Снимок", &b).unwrap().unknown);
    }

    #[test]
    fn archives_of_every_shape_are_taken() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        let (a, game) = build(root, "Сборка", "1.21.1");
        let level = { let w = world(dir.path(), "x", "Карта", "1.21.1"); fs::read(w.join("level.dat")).unwrap() };
        let made = |name: &str, files: &[(&str, &[u8])]| {
            let path = dir.path().join(name);
            let mut zip = zip::ZipWriter::new(fs::File::create(&path).unwrap());
            for (file, body) in files {
                zip.start_file(*file, zip::write::SimpleFileOptions::default()).unwrap();
                zip.write_all(body).unwrap();
            }
            zip.finish().unwrap();
            path
        };
        let bare = made("bare.zip", &[("level.dat", &level), ("region/r.0.0.mca", b"1"), ("session.lock", b"x")]);
        assert_eq!(take(root, &a, &bare, "2026-12-01_10-00-00_Остров.zip", &|_| {}).unwrap(), ["Остров"]);
        assert!(game.join("saves/Остров/region/r.0.0.mca").is_file() && !game.join("saves/Остров/session.lock").exists());
        let deep = made("deep.zip", &[("pack/.minecraft/saves/Один/level.dat", &level), ("pack/.minecraft/saves/Два/level.dat", &level), ("pack/readme.txt", b"")]);
        let mut two = take(root, &a, &deep, "deep.zip", &|_| {}).unwrap();
        two.sort();
        assert_eq!(two, ["Два", "Один"]);
        // A world in one more archive with its textures beside it, as the authors of maps like to send them.
        let inner = fs::read(made("inner.zip", &[("level.dat", &level), ("region/r.0.0.mca", b"1")])).unwrap();
        let skin = fs::read(made("skin.zip", &[("pack.mcmeta", b"{}"), ("assets/a.png", b"1")])).unwrap();
        let both = made("both.zip", &[("Карта/Остров тайн v3.zip", &inner), ("Карта/Остров тайн RP.zip", &skin), ("Карта/прочти.txt", b"")]);
        assert_eq!(take(root, &a, &both, "both.zip", &|_| {}).unwrap(), ["Остров тайн v3"]);
        assert!(game.join("saves/Остров тайн v3/region/r.0.0.mca").is_file() && game.join("resourcepacks/Остров тайн RP.zip").is_file());
        let spaced = made("spaced.zip", &[("Путь самурая /saves/Сакура/level.dat", &level), ("Путь самурая /saves/Сакура/autosaves/1/level.dat", &level)]);
        assert_eq!(take(root, &a, &spaced, "spaced.zip", &|_| {}).unwrap(), ["Сакура"]);
        let bedrock = made("b.zip", &[("level.txt", b""), ("levelname.txt", b"x"), ("db/1.ldb", b"")]);
        assert!(take(root, &a, &bedrock, "b.zip", &|_| {}).unwrap_err().to_string().contains("Bedrock"));
        assert!(take(root, &a, &made("no.zip", &[("mod.jar", b"")]), "no.zip", &|_| {}).is_err());
        let looks = made("looks.zip", &[("assets/minecraft/models/item/flint.json", b"{}")]);
        assert!(take(root, &a, &looks, "looks.zip", &|_| {}).unwrap_err().to_string().contains("набор ресурсов"));
        assert_eq!(profiles::worlds(&profiles::profile_dir(root, &a).unwrap()).unwrap().len(), 5);
    }

    #[test]
    fn names_are_checked() {
        assert_eq!((release("26.4"), release("1.21.11"), release("1.21")), (Some([26, 4, 0]), Some([1, 21, 11]), Some([1, 21, 0])));
        assert!(release("26w14a").is_none() && release("1.21.5-pre1").is_none() && release("").is_none());
        assert!(title("  ").is_err() && title(&"я".repeat(65)).is_err() && stamp("2026-12-29 14-32-10").is_err() && stamp("../../../../a_b-c-d").is_err());
        assert_eq!(title("  Новый   дом ").unwrap(), "Новый дом");
    }
}
