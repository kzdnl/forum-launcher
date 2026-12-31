//! The memory of a game: how much its Java gets by the mods of the profile and the memory of the
//! device, what the player has chosen instead, what Java's own diary tells of the last game, and
//! where more comes from when there is too little. On Windows the heap may lie in a file on the disk:
//! Java needs no rights for that, and Windows has nothing to promise. The page file is the other way
//! (paging.rs). A phone lends itself memory by a setting of its own, which only the player can turn.

use crate::{crash::Crash, net::Result, profiles};
use serde::Serialize;
use std::{fs, io, path::Path};
use tauri::AppHandle;

/// What is kept of the memory of a profile, in its folder.
const KEPT: &str = "memory.txt";
/// Java's diary of the last game: what stayed in the heap after every sweep.
const DIARY: &str = "memory.log";

/* ——— The device ——— */

#[cfg(windows)]
fn memory() -> Option<windows_sys::Win32::System::SystemInformation::MEMORYSTATUSEX> {
    use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
    // SAFETY: a record of numbers that carries its size.
    let mut status: MEMORYSTATUSEX = unsafe { std::mem::zeroed() };
    status.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
    (unsafe { GlobalMemoryStatusEx(&mut status) } != 0).then_some(status)
}

/// A line of what the kernel of Android and Linux tells of the memory, in megabytes.
#[cfg(any(target_os = "android", target_os = "linux", test))]
fn line_of(told: &str, name: &str) -> Option<u64> {
    let rest = told.lines().find_map(|l| l.strip_prefix(name)?.strip_prefix(':'))?;
    rest.trim().strip_suffix("kB")?.trim().parse::<u64>().ok().map(|kb| kb >> 10)
}

#[cfg(any(target_os = "android", target_os = "linux"))]
fn told(name: &str) -> Option<u64> {
    line_of(&fs::read_to_string("/proc/meminfo").ok()?, name)
}

/// What programs can still take without pushing others out.
pub fn free_memory_mb() -> Option<u64> {
    #[cfg(windows)]
    {
        memory().map(|m| m.ullAvailPhys >> 20)
    }
    #[cfg(any(target_os = "android", target_os = "linux"))]
    {
        told("MemAvailable")
    }
    #[cfg(target_os = "macos")]
    {
        // The share of the memory that macOS can still give away, as memory_pressure prints it.
        let (mut percent, mut size) = (0i32, std::mem::size_of::<i32>());
        // SAFETY: a name that ends with a nul, and one number of the size that is given.
        let asked = unsafe { libc::sysctlbyname(c"kern.memorystatus_level".as_ptr(), (&raw mut percent).cast(), &mut size, std::ptr::null_mut(), 0) };
        (asked == 0 && (0..=100).contains(&percent)).then(|| total_memory_mb().map(|total| total * percent as u64 / 100)).flatten()
    }
}

/// How much more memory Windows will promise to programs, and how large its page file is. Java
/// asks for promises: without a page file a game falls while a part of the memory is still free.
#[cfg(windows)]
pub fn promised_mb() -> Option<(u64, u64)> {
    memory().map(|m| (m.ullAvailPageFile >> 20, m.ullTotalPageFile.saturating_sub(m.ullTotalPhys) >> 20))
}

/// Linux and macOS promise more than there is and widen their swap by themselves.
#[cfg(all(desktop, not(windows)))]
pub fn promised_mb() -> Option<(u64, u64)> {
    None
}

pub fn total_memory_mb() -> Option<u64> {
    #[cfg(windows)]
    {
        memory().map(|m| m.ullTotalPhys >> 20)
    }
    #[cfg(unix)]
    {
        // SAFETY: two questions about numbers of the system.
        let (pages, size) = unsafe { (libc::sysconf(libc::_SC_PHYS_PAGES), libc::sysconf(libc::_SC_PAGESIZE)) };
        (pages > 0 && size > 0).then(|| (pages as u64).saturating_mul(size as u64) >> 20)
    }
}

/* ——— How much a pack gets ——— */

/// A computer with 16 GB, less what a built-in graphics card keeps for itself.
pub const PLENTY: u64 = 15 * 1024;

/// What so many mods usually fill.
fn need_mb(total: u64, mods: usize) -> u64 {
    let bare = if total >= PLENTY { 4096 } else { 2048 };
    if mods == 0 { bare } else { (2560 + 48 * mods as u64).clamp(bare, 10240) }
}

/// The Java heap for a profile: enough for its mods, never so much that the system
/// itself starts swapping. Without a limit Java takes a quarter of the memory, which
/// leaves a large pack on an 8 GB computer two gigabytes.
fn heap_mb(total: Option<u64>, mods: usize) -> u64 {
    let total = total.unwrap_or(8192);
    // The system, the browser and the game's own native memory need about a third.
    need_mb(total, mods).min(total * 2 / 3).max(1024)
}

fn mobile_need_mb(mods: usize) -> u64 {
    (1280 + 20 * mods as u64).min(4096)
}

/// A phone's or tablet's Java heap. The game shares the memory with the graphics driver
/// and the launcher, and Android closes a game that takes too much. Millida Launcher counted
/// it on its players' phones: of the games with less than a third of the memory the system
/// closed one in a hundred, of those with more than a half twice as many, and with 4 GB of 6
/// every third. A pack that fills its heap gets more with the next start (`mend`).
fn mobile_heap_mb(total: Option<u64>, mods: usize) -> u64 {
    mobile_need_mb(mods).min(total.unwrap_or(4096) * 34 / 100).max(768)
}

fn enabled_mods(game: &Path) -> usize {
    let jar = |e: &fs::DirEntry| e.path().extension().is_some_and(|x| x == "jar");
    fs::read_dir(game.join("mods")).map_or(0, |dir| dir.flatten().filter(jar).count())
}

/// What the launcher gives a profile by itself.
fn usual(profile: &Path) -> u64 {
    let (total, mods) = (total_memory_mb(), enabled_mods(&profile.join(".minecraft")));
    if cfg!(target_os = "android") { mobile_heap_mb(total, mods) } else { heap_mb(total, mods) }
}

/// What a game takes past Java's heap: its code, the textures and the driver.
#[cfg(any(desktop, test))]
const NATIVE: u64 = 1536;

/// The heap that what is free can hold. Java fills all it is given before it sweeps, and a computer
/// with 8 GB whose programs keep six then moves the game out to the page file and back: its window
/// stands still until Windows is asked to close it. Eight of nine such ends were on computers with
/// one to two and a half gigabytes free. The game still gets three fifths of what so many mods usually
/// need, and half as much again as it filled the last time where that is more: a game that only stood
/// in its menu fills little and says nothing of its worlds. One that was short of its memory gets all.
#[cfg(any(desktop, test))]
fn heap_free(heap: u64, need: u64, past: Option<Past>, total: u64, free: Option<u64>) -> u64 {
    let Some(free) = free else { return heap };
    // Programs that nobody looks at give back a part of theirs, an estimated quarter, without being missed.
    let fits = (free + total.saturating_sub(free) / 4).saturating_sub(NATIVE);
    let least = match past {
        Some(past) if past.tight => return heap,
        past => (need * 3 / 5).max(past.map_or(0, |p| p.used * 3 / 2)),
    };
    heap.min(fits.max(least).max(1024))
}

/// The heap of one more game next to an open one: as much as the profile has where so much is
/// free. The error says how many megabytes must be free: with less the pack would not start, or
/// would push both games out to the disk. A player who wants it all the same gets the least.
#[cfg(any(desktop, test))]
fn heap_beside(heap: u64, free: Option<u64>, tight: bool) -> std::result::Result<u64, u64> {
    let least = (heap * 3 / 5).max(1024).min(heap);
    match free {
        Some(free) if free < least + NATIVE && !tight => Err(least + NATIVE),
        Some(free) => Ok(heap.min(free.saturating_sub(NATIVE)).max(least)),
        None => Ok(heap),
    }
}

/// The heap Windows can really promise: never below three fifths of what the pack needs.
#[cfg(any(desktop, test))]
fn heap_promised(heap: u64, left: Option<u64>) -> u64 {
    // Java's own needs, the driver's and the system's while the game loads.
    const BESIDE: u64 = 3072;
    let least = (heap * 3 / 5).max(1024).min(heap);
    left.map_or(heap, |left| heap.min(left.saturating_sub(BESIDE)).max(least))
}

/* ——— What is kept for a profile ——— */

/// The memory of a profile in words: «6144 disk used=3120». Without a word the launcher decides.
#[derive(Default, Debug, PartialEq, Clone)]
struct Kept {
    /// The player's choice, or what a repair has found.
    heap: Option<u64>,
    /// The player's word about memory from the disk.
    disk: Option<bool>,
    /// The system has refused a game its memory: from then on it comes from the disk.
    refused: bool,
    /// What the last game has told in its diary.
    past: Option<Past>,
}

/// What the last game kept in its heap, and whether it was short of room there.
#[derive(Serialize, Debug, PartialEq, Clone, Copy)]
pub struct Past {
    used: u64,
    tight: bool,
    /// The heap it had, where that was less than the profile's own.
    of: Option<u64>,
}

impl Kept {
    fn of(text: &str) -> Self {
        let mut kept = Kept::default();
        let (mut tight, mut of) = (false, None);
        for word in text.split_whitespace() {
            match word {
                "disk" => kept.disk = Some(true),
                "nodisk" => kept.disk = Some(false),
                "refused" => kept.refused = true,
                "tight" => tight = true,
                _ => match word.strip_prefix("used=") {
                    Some(used) => kept.past = used.parse().ok().map(|used| Past { used, tight: false, of: None }),
                    None if word.starts_with("of=") => of = word[3..].parse().ok(),
                    None => kept.heap = word.parse().ok().filter(|&mb| mb >= 512).or(kept.heap),
                },
            }
        }
        kept.past = kept.past.map(|p| Past { tight, of, ..p });
        kept
    }

    fn text(&self) -> String {
        let mut words: Vec<String> = self.heap.iter().map(u64::to_string).collect();
        words.extend(self.disk.map(|yes| if yes { "disk" } else { "nodisk" }.to_owned()));
        words.extend(self.refused.then(|| "refused".to_owned()));
        words.extend(self.past.map(|p| format!("used={}", p.used)));
        words.extend(self.past.filter(|p| p.tight).map(|_| "tight".to_owned()));
        words.extend(self.past.and_then(|p| p.of).map(|of| format!("of={of}")));
        words.join(" ")
    }

    fn read(profile: &Path) -> Self {
        Self::of(&fs::read_to_string(profile.join(KEPT)).unwrap_or_default())
    }

    fn write(&self, profile: &Path) -> io::Result<()> {
        let (path, text) = (profile.join(KEPT), self.text());
        if !text.is_empty() {
            return fs::write(path, text);
        }
        match fs::remove_file(path) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
            _ => Ok(()),
        }
    }
}

/// The heap a profile starts with.
#[cfg(any(target_os = "android", test))]
pub fn heap(profile: &Path) -> u64 {
    Kept::read(profile).heap.unwrap_or_else(|| usual(profile))
}

/* ——— Memory from the disk ——— */

/// The file with the heap lies beside the profiles. Java reads its arguments in the alphabet of the
/// system, so the place is named from the game's folder and without the player's own name.
#[cfg(desktop)]
pub const FROM_DISK: &str = "-XX:AllocateHeapAt=../../../memory";
#[cfg(desktop)]
const PLACE: &str = "memory";

/// Why the heap cannot lie on the disk.
#[cfg(any(desktop, test))]
#[derive(Serialize, Debug, PartialEq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
enum Hinder {
    /// Java 8 does not know how.
    Java,
    /// The file takes as much of the disk as the heap has.
    Room,
}

#[cfg(any(desktop, test))]
fn hinder(java: u32, heap: u64, free: Option<u64>) -> Option<Hinder> {
    // What the system and the game write meanwhile.
    const SPARE: u64 = 2048;
    if java < 10 {
        Some(Hinder::Java)
    } else {
        free.is_none_or(|free| free < heap + SPARE).then_some(Hinder::Room)
    }
}

#[cfg(desktop)]
fn disk_free(root: &Path) -> Option<u64> {
    crate::storage::free_space(root).map(|bytes| bytes >> 20)
}

/// Makes the place for the file. Java removes it itself, also when the game is killed; only a power
/// cut leaves one, which goes away once no game is open.
#[cfg(desktop)]
pub fn make_place(root: &Path, alone: bool) -> io::Result<()> {
    let place = root.join(PLACE);
    if alone {
        let _ = fs::remove_dir_all(&place);
    }
    fs::create_dir_all(place)
}

/// Java could not make its heap on the disk: the game starts with the usual one.
#[cfg(desktop)]
pub fn disk_refused(log: &str) -> bool {
    ["disk space for Java heap", "create file for Heap", "mapping Java heap"].iter().any(|said| log.contains(said))
}

/* ——— What a game gets ——— */

/// The memory of one start.
#[derive(Serialize, Debug, PartialEq, Clone, Copy)]
pub struct Share {
    /// Java's heap in megabytes.
    pub heap: u64,
    /// The heap lies in a file on the disk.
    pub disk: bool,
}

/// What decides about it besides the profile itself.
#[cfg(any(desktop, test))]
#[derive(Clone, Copy)]
struct Room {
    total: u64,
    /// What so many mods usually fill.
    need: u64,
    free: Option<u64>,
    /// What Windows promises still, with what its page file can grow by.
    left: Option<u64>,
    /// The disk can take the heap.
    disk: bool,
    /// Another game is open.
    beside: bool,
    /// The player wants this one beside it, however little is free.
    tight: bool,
}

/// The error says how many megabytes must be free for one more game.
#[cfg(any(desktop, test))]
fn divide(heap: u64, kept: &Kept, room: Room) -> std::result::Result<Share, u64> {
    if room.disk && kept.disk == Some(true) {
        return Ok(Share { heap, disk: true });
    }
    let heap = if room.beside {
        heap_beside(heap, room.free, room.tight)?
    } else if kept.heap.is_none() {
        heap_free(heap, room.need, kept.past, room.total, room.free)
    } else {
        heap
    };
    let promised = heap_promised(heap, room.left);
    let short = promised < heap || kept.refused || heap > room.total * 3 / 4 || room.beside && room.tight;
    let disk = short && room.disk && kept.disk != Some(false);
    Ok(Share { heap: if disk { heap } else { promised }, disk })
}

/// What a start needs to know besides the profile.
#[cfg(desktop)]
#[derive(Clone, Copy)]
pub struct Start {
    /// The major version of the game's Java.
    pub java: u32,
    pub beside: bool,
    pub tight: bool,
    /// Java has not refused the disk a moment ago.
    pub disk: bool,
}

#[cfg(desktop)]
fn room(root: &Path, heap: u64, need: u64, start: Start) -> Room {
    let total = total_memory_mb().unwrap_or(8192);
    Room {
        total,
        need,
        free: free_memory_mb(),
        #[cfg(windows)]
        left: promised_mb().map(|(left, paging)| left + crate::paging::growth(paging, total)),
        #[cfg(not(windows))]
        left: None,
        // Only Windows is short of promises while the memory is free: elsewhere the disk would only slow the game.
        disk: cfg!(windows) && start.disk && hinder(start.java, heap, disk_free(root)).is_none(),
        beside: start.beside,
        tight: start.tight,
    }
}

/// The memory of a game that starts now, or the question which of the games goes on.
#[cfg(desktop)]
pub fn share(root: &Path, profile: &Path, start: Start) -> std::result::Result<Share, crate::net::Stop> {
    let kept = Kept::read(profile);
    let heap = kept.heap.unwrap_or_else(|| usual(profile));
    let total = total_memory_mb().unwrap_or(8192);
    let room = room(root, heap, need_mb(total, enabled_mods(&profile.join(".minecraft"))), start);
    divide(heap, &kept, room).map_err(|least| {
        let said = format!("Для ещё одной игры мало свободной памяти: этой сборке нужно {} ГБ, а свободно {} ГБ.", gb(least), gb(room.free.unwrap_or_default()));
        crate::net::Stop::new(crate::net::Kind::Crowded, said)
    })
}

/// Megabytes as the player reads them: «2,5».
#[cfg(desktop)]
fn gb(mb: u64) -> String {
    format!("{:.1}", mb as f64 / 1024.0).replace('.', ",")
}

/// What the journal of faults learns of the memory at a start.
#[cfg(desktop)]
pub fn note(share: Share) -> String {
    let (left, paging) = promised_mb().unwrap_or_default();
    let place = if share.disk { " on the disk" } else { "" };
    format!("Memory: heap {} MB{place}, free {} MB, commit left {left} MB, page file {paging} MB\n", share.heap, free_memory_mb().unwrap_or_default())
}

/* ——— Java's diary ——— */

/// The words that have Java write its diary, for a game whose folder no other game has open. Java
/// does not start at all when it cannot write there, so the file is made first.
pub fn diary(profile: &Path, java: u32) -> Vec<String> {
    let path = profile.join(DIARY);
    let _ = fs::remove_file(&path);
    if fs::File::create(&path).is_err() {
        return Vec::new();
    }
    if java >= 9 {
        vec![format!("-Xlog:gc:file=../{DIARY}:uptime:filecount=0")]
    } else {
        vec![format!("-Xloggc:../{DIARY}"), "-XX:+PrintGC".to_owned()]
    }
}

/// The first number of a text and its unit in megabytes: «1024.5M(2048M)» is 1024.
fn megabytes(text: &str) -> Option<u64> {
    let digits = text.bytes().take_while(u8::is_ascii_digit).count();
    let number: u64 = text[..digits].parse().ok()?;
    match text[digits..].trim_start_matches(|c: char| c == '.' || c.is_ascii_digit()).bytes().next()? {
        b'K' => Some(number >> 10),
        b'M' => Some(number),
        b'G' => Some(number << 10),
        _ => None,
    }
}

/// What a diary tells of a game with this heap; None for one that was too short to say.
fn lesson(diary: &str, heap: u64) -> Option<Past> {
    let (mut left, mut full) = (Vec::new(), 0);
    for line in diary.lines() {
        // ZGC lets the game wait for memory when it cannot keep up.
        full += u32::from(line.contains("Allocation Stall"));
        let Some(after) = line.split("->").nth(1).and_then(megabytes) else { continue };
        // Minecraft asks for a full sweep itself when a world is left.
        full += u32::from((line.contains("Pause Full") || line.contains("Full GC")) && !line.contains("System.gc()"));
        left.push(after);
    }
    let most = left.iter().max().copied();
    // The first sweeps belong to the loading of the game.
    let mut left = left.split_off(left.len() / 3);
    if left.len() < 8 {
        return None;
    }
    left.sort_unstable();
    // Right after a sweep of the young objects old ones that nobody needs are still counted.
    let used = left[left.len() / 5];
    if full >= 3 {
        // It has left its world for want of memory, and is small again: what it took is the most of it.
        return Some(Past { used: most.unwrap_or(used), tight: true, of: None });
    }
    Some(Past { used, tight: used * 100 > heap * 85, of: None })
}

/// Reads the diary of a game that has ended.
pub fn learn(profile: &Path, heap: u64) {
    let diary = crate::crash::tail(&profile.join(DIARY));
    let Some(past) = lesson(&diary, heap) else { return };
    let mut kept = Kept::read(profile);
    let own = kept.heap.unwrap_or_else(|| usual(profile));
    kept.past = Some(Past { of: (heap < own).then_some(heap), ..past });
    let _ = kept.write(profile);
}

/// Whether the last game of a profile was short of all the memory that the profile has. One that got
/// a part of it gets the rest with the next start by itself.
#[cfg(desktop)]
pub fn was_tight(profile: &Path) -> bool {
    Kept::read(profile).past.is_some_and(|past| past.tight && past.of.is_none())
}

/* ——— More, or from elsewhere ——— */

/// The most a profile can be given: past three quarters of a computer's memory only where the disk
/// takes the heap. A phone's own side has the same limit (GameRuntime.kt).
fn most(total: u64, disk: bool) -> u64 {
    if cfg!(target_os = "android") {
        (total * 9 / 20).max(768)
    } else if disk {
        total.max(1024)
    } else {
        (total * 3 / 4).max(1024)
    }
}

/// Half as much again; None when there is no room left to give.
fn step(now: u64, most: u64) -> Option<u64> {
    let next = (now * 3 / 2).min(most);
    (next >= now + 256).then_some(next)
}

/// Whether the disk can take a heap of this size for this profile.
fn disk_takes(root: &Path, kept: &Kept, java: u32, heap: u64) -> bool {
    #[cfg(windows)]
    return kept.disk != Some(false) && hinder(java, heap, disk_free(root)).is_none();
    #[cfg(not(windows))]
    {
        let _ = (root, kept, java, heap);
        false
    }
}

/// Changes the memory of a profile whose game has just fallen for want of it, and says what has
/// been done; None when there is nothing left to change. `given` is the heap that game had.
pub fn mend(root: &Path, profile: &Path, java: u32, crash: &Crash, given: u64) -> io::Result<Option<&'static str>> {
    let mut kept = Kept::read(profile);
    let now = kept.heap.unwrap_or_else(|| usual(profile));
    let total = total_memory_mb().unwrap_or(8192);
    let said = match crash {
        // It had only what was free at its start: the next one gets all that the profile has.
        Crash::OutOfMemory if given < now && !kept.past.is_some_and(|p| p.tight) => {
            kept.past = Some(Past { used: given, tight: true, of: Some(given) });
            "Игре не хватило памяти — запускаем с увеличенной памятью"
        }
        Crash::OutOfMemory => {
            let Some(next) = step(now, most(total, disk_takes(root, &kept, java, total))) else { return Ok(None) };
            kept.heap = Some(next);
            "Игре не хватило памяти — запускаем с увеличенной памятью"
        }
        Crash::NoRoom if !kept.refused && kept.disk.is_none() && disk_takes(root, &kept, java, now) => {
            kept.refused = true;
            "Системе не хватило памяти — берём недостающую с диска"
        }
        Crash::NoRoom => {
            let next = (now * 2 / 3).max(1024);
            if next + 128 > now {
                return Ok(None);
            }
            kept.heap = Some(next);
            "Системе не хватило памяти — запускаем игру с меньшим запасом"
        }
        _ => return Ok(None),
    };
    kept.write(profile)?;
    Ok(Some(said))
}

/// How the makers of phones call the setting that lends the phone memory from its storage, where
/// it usually is, and the page of Android's settings nearest to it.
#[cfg(any(target_os = "android", test))]
const LENT: &[(&[&str], [&str; 3])] = &[
    (&["samsung"], ["RAM Plus", "Обслуживание устройства → Память", ""]),
    (&["xiaomi", "redmi", "poco"], ["Расширение памяти", "Расширенные настройки", ""]),
    (&["realme", "oppo", "oneplus"], ["Расширение ОЗУ", "О телефоне → ОЗУ", "android.settings.DEVICE_INFO_SETTINGS"]),
    (&["vivo", "iqoo"], ["Расширенная ОЗУ", "ОЗУ и место в хранилище", ""]),
    (&["tecno", "infinix", "itel"], ["MemFusion", "Память и хранилище", "android.settings.INTERNAL_STORAGE_SETTINGS"]),
    (&["honor"], ["RAM Turbo", "", ""]),
];

/// What a phone swaps out: to a pressed part of its memory and, where its setting is on, to the storage.
#[cfg(target_os = "android")]
#[derive(Serialize, Debug)]
pub struct Lent {
    total: u64,
    free: u64,
    name: &'static str,
    place: &'static str,
}

#[cfg(any(target_os = "android", test))]
fn setting_of(phone: &str) -> [&'static str; 3] {
    let phone = phone.to_lowercase();
    LENT.iter().find(|(makers, _)| makers.iter().any(|m| phone.contains(m))).map_or([""; 3], |(_, setting)| *setting)
}

/// The disk as a place for the heap.
#[cfg(windows)]
#[derive(Serialize, Debug)]
pub struct Disk {
    /// `auto`, `always` or `never`.
    way: &'static str,
    hinder: Option<Hinder>,
    free: u64,
    /// The disk has turning plates.
    slow: bool,
    /// The system has refused a game its memory, so `auto` takes it from the disk.
    refused: bool,
}

/// What the window shows of the memory of a profile, in megabytes.
#[derive(Serialize, Debug)]
pub struct Memory {
    total: u64,
    free: u64,
    mods: usize,
    /// What so many mods usually fill, and what the launcher gives them on this device.
    need: u64,
    auto: u64,
    /// The player's choice, or what a repair has found.
    heap: Option<u64>,
    least: u64,
    most: u64,
    /// With more than this too little stays for everything else.
    safe: u64,
    /// The next step up, where there is one.
    more: Option<u64>,
    /// What a game that starts now would get.
    start: Share,
    past: Option<Past>,
    #[cfg(windows)]
    disk: Disk,
    #[cfg(windows)]
    page: crate::paging::Page,
    #[cfg(target_os = "android")]
    lent: Lent,
}

fn look(root: &Path, profile: &Path, java: u32) -> Memory {
    let kept = Kept::read(profile);
    let total = total_memory_mb().unwrap_or(8192);
    let mods = enabled_mods(&profile.join(".minecraft"));
    let auto = usual(profile);
    let now = kept.heap.unwrap_or(auto);
    let most = most(total, disk_takes(root, &kept, java, total)).max(now);
    let android = cfg!(target_os = "android");
    Memory {
        total,
        free: free_memory_mb().unwrap_or_default(),
        mods,
        need: if android { mobile_need_mb(mods) } else { need_mb(total, mods) },
        auto,
        heap: kept.heap,
        least: if android { 768 } else { 1024 },
        most,
        safe: if android { total * 34 / 100 } else { total * 2 / 3 },
        more: step(now, most),
        #[cfg(desktop)]
        start: divide(now, &kept, room(root, now, need_mb(total, mods), Start { java, beside: false, tight: false, disk: true })).unwrap_or(Share { heap: now, disk: false }),
        #[cfg(target_os = "android")]
        start: Share { heap: now, disk: false },
        past: kept.past,
        #[cfg(windows)]
        disk: {
            let free = disk_free(root);
            Disk {
                way: kept.disk.map_or("auto", |yes| if yes { "always" } else { "never" }),
                hinder: hinder(java, now, free),
                free: free.unwrap_or_default(),
                slow: root.to_str().and_then(|p| p.trim_start_matches(r"\\?\").chars().next()).is_some_and(crate::paging::turns),
                refused: kept.refused,
            }
        },
        #[cfg(windows)]
        page: crate::paging::page(promised_mb().map_or(0, |(_, paging)| paging), total),
        #[cfg(target_os = "android")]
        lent: {
            let [name, place, _] = setting_of(crate::faults::phone());
            Lent { total: told("SwapTotal").unwrap_or_default(), free: told("SwapFree").unwrap_or_default(), name, place }
        },
    }
}

/// The folder of a profile and the Java its game runs on.
fn of(app: &AppHandle, id: &str) -> Result<(std::path::PathBuf, std::path::PathBuf, u32)> {
    let root = profiles::root(app)?;
    let dir = profiles::profile_dir(&root, id)?;
    let java = crate::game::java_of(&dir, &profiles::read(&root, id)?.game);
    Ok((root, dir, java))
}

#[tauri::command]
pub async fn memory_state(app: AppHandle, profile: String) -> Result<Memory> {
    let (root, dir, java) = of(&app, &profile)?;
    Ok(look(&root, &dir, java))
}

/// Keeps the player's choice for the next start: megabytes, or none for what the launcher gives by
/// itself; `disk` is `auto`, `always` or `never`, and what is left out stays as it is.
#[tauri::command]
pub async fn memory_set(app: AppHandle, profile: String, heap: Option<u64>, auto: bool, disk: Option<String>) -> Result<Memory> {
    let (root, dir, java) = of(&app, &profile)?;
    let now = look(&root, &dir, java);
    let mut kept = Kept::read(&dir);
    if auto {
        kept.heap = None;
    } else if let Some(mb) = heap {
        kept.heap = Some(mb.clamp(now.least, now.most));
        // What the last game has told was about another heap.
        kept.past = kept.past.map(|p| Past { tight: false, ..p });
    }
    if let Some(way) = disk {
        kept.refused = false;
        kept.disk = match way.as_str() {
            "always" => Some(true),
            "never" => Some(false),
            _ => None,
        };
    }
    kept.write(&dir).map_err(crate::net::error)?;
    Ok(look(&root, &dir, java))
}

/// Gives the page file of Windows back to Windows, which makes it as large as the computer needs;
/// true when it works at once, false after a restart. Windows asks the player for the right.
/// On a phone it opens the settings, where the player finds what lends the phone memory.
#[tauri::command]
pub async fn memory_more(app: AppHandle) -> Result<bool> {
    #[cfg(windows)]
    {
        use tauri::Manager;
        let parent = app.get_webview_window("main").and_then(|w| w.hwnd().ok()).map_or(0, |h| h.0 as isize);
        tauri::async_runtime::spawn_blocking(move || crate::paging::ask(parent as _)).await.map_err(crate::net::error)?
    }
    #[cfg(target_os = "android")]
    {
        let [.., page] = setting_of(crate::faults::phone());
        crate::mobile(&app, "openSettings", serde_json::json!({ "page": page }))?;
        Ok(true)
    }
    #[cfg(all(desktop, not(windows)))]
    {
        let _ = app;
        Ok(false)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gives_large_packs_more_memory_but_leaves_the_system_room() {
        assert_eq!(heap_mb(Some(8192), 0), 2048);
        assert_eq!(heap_mb(Some(16200), 0), 4096);
        assert_eq!(heap_mb(Some(16200), 5), 4096);
        assert_eq!(heap_mb(Some(8192), 97), 5461);
        assert_eq!(heap_mb(Some(32768), 97), 7216);
        assert_eq!(heap_mb(Some(32768), 400), 10240);
        assert_eq!(heap_mb(Some(1024), 10), 1024);
        // One more game takes what is free, or says how much must be.
        assert_eq!(heap_beside(4096, Some(12000), false), Ok(4096));
        assert_eq!(heap_beside(4096, Some(5000), false), Ok(3464));
        assert_eq!(heap_beside(4096, Some(3900), false), Err(3993));
        assert_eq!(heap_beside(1024, Some(2500), false), Err(2560));
        assert_eq!(heap_beside(4096, None, false), Ok(4096));
        // The player wants both all the same: the least that the pack starts with.
        assert_eq!(heap_beside(4096, Some(3900), true), Ok(2457));
        assert_eq!(heap_beside(4096, Some(700), true), Ok(2457));
        assert_eq!(heap_beside(4096, Some(12000), true), Ok(4096));
        // The first game takes no more than Windows will promise, and starts all the same.
        assert_eq!(heap_promised(10240, Some(20000)), 10240);
        assert_eq!(heap_promised(10240, Some(11000)), 7928);
        assert_eq!(heap_promised(10240, Some(4000)), 6144);
        assert_eq!(heap_promised(1024, Some(500)), 1024);
        assert_eq!(heap_promised(4096, None), 4096);
        // The first game: as it was with enough free, less where the computer is full, never under what
        // the pack needs (the records of players' computers of 30.12.2026).
        assert_eq!(heap_free(4096, 4096, None, 16128, Some(8240)), 4096);
        assert_eq!(heap_free(5632, 5632, None, 15571, Some(3506)), 4986);
        assert_eq!(heap_free(2704, 2704, None, 8028, Some(1138)), 1622);
        assert_eq!(heap_free(2704, 2704, None, 7578, Some(1719)), 1647);
        assert_eq!(heap_free(5362, 6000, None, 8043, Some(2439)), 3600);
        assert_eq!(heap_free(5362, 10240, None, 8043, Some(2439)), 5362);
        let past = |used, tight| Some(Past { used, tight, of: None });
        assert_eq!(heap_free(5362, 6000, past(104, false), 8043, Some(2439)), 3600);
        assert_eq!(heap_free(5362, 6000, past(3000, false), 8043, Some(2439)), 4500);
        assert_eq!(heap_free(5362, 6000, past(5000, true), 8043, Some(2439)), 5362);
        assert_eq!(heap_free(2048, 2048, None, 8043, Some(500)), 1228);
        assert_eq!(heap_free(4096, 4096, None, 8043, None), 4096);
        // A phone keeps two thirds of its memory for the system and the driver.
        assert_eq!(mobile_heap_mb(Some(3700), 0), 1258);
        assert_eq!(mobile_heap_mb(Some(7680), 0), 1280);
        assert_eq!(mobile_heap_mb(Some(7680), 120), 2611);
        assert_eq!(mobile_heap_mb(Some(11800), 200), 4012);
        assert_eq!(mobile_heap_mb(Some(1900), 0), 768);
    }

    #[test]
    fn keeps_what_the_player_and_the_repairs_have_chosen() {
        // The launchers before 1.4.0 wrote one number.
        assert_eq!(Kept::of("4500"), Kept { heap: Some(4500), ..Kept::default() });
        assert_eq!(Kept::of("4500\r\n").heap, Some(4500));
        assert_eq!(Kept::of("12").heap, None);
        assert_eq!(Kept::of("что-то ещё"), Kept::default());
        let all = Kept { heap: Some(6144), disk: Some(true), refused: true, past: Some(Past { used: 3120, tight: true, of: None }) };
        assert_eq!(all.text(), "6144 disk refused used=3120 tight");
        assert_eq!(Kept::of(&all.text()), all);
        let dir = tempfile::tempdir().unwrap();
        all.write(dir.path()).unwrap();
        assert_eq!((Kept::read(dir.path()), heap(dir.path())), (all, 6144));
        let part = Kept { past: Some(Past { used: 1200, tight: false, of: Some(1622) }), ..Kept::default() };
        assert_eq!(part.text(), "used=1200 of=1622");
        assert_eq!(Kept::of(&part.text()), part);
        // Nothing to keep leaves no file, also when there was none.
        Kept::default().write(dir.path()).unwrap();
        Kept::default().write(dir.path()).unwrap();
        assert!(!dir.path().join(KEPT).exists());
    }

    #[test]
    fn takes_the_memory_from_the_disk_only_when_windows_cannot_give_it() {
        let room = Room { total: 8192, need: 4096, free: Some(5000), left: Some(12_000), disk: true, beside: false, tight: false };
        let auto = Kept::default();
        let of = |heap, kept: &Kept, room| divide(heap, kept, room).unwrap();
        assert_eq!(of(4096, &auto, room), Share { heap: 4096, disk: false });
        // Windows would promise less: the whole heap from the disk, or a smaller one without it.
        let poor = Room { left: Some(6000), ..room };
        assert_eq!(of(4096, &auto, poor), Share { heap: 4096, disk: true });
        assert_eq!(of(4096, &auto, Room { disk: false, ..poor }), Share { heap: 2928, disk: false });
        assert_eq!(of(4096, &Kept { disk: Some(false), ..auto.clone() }, poor), Share { heap: 2928, disk: false });
        // A game was refused its memory, the player always wants the disk, the heap is larger than the computer.
        assert!(of(4096, &Kept { refused: true, ..auto.clone() }, room).disk);
        assert!(of(4096, &Kept { disk: Some(true), ..auto.clone() }, room).disk);
        assert_eq!(of(8000, &Kept { heap: Some(8000), ..auto.clone() }, room), Share { heap: 8000, disk: true });
        // One more game: the question first, then both, with the disk behind them.
        let second = Room { beside: true, free: Some(2000), ..room };
        assert_eq!(divide(4096, &auto, second), Err(3993));
        assert_eq!(of(4096, &auto, Room { tight: true, ..second }), Share { heap: 2457, disk: true });
        assert_eq!(of(4096, &Kept { disk: Some(true), ..auto.clone() }, second), Share { heap: 4096, disk: true });
        // The first game takes what is free, and what the pack needs at least; the player's own word stands.
        let little = Room { free: Some(1200), ..room };
        assert_eq!(of(4096, &auto, little), Share { heap: 2457, disk: false });
        assert_eq!(of(4096, &Kept { heap: Some(4096), ..auto.clone() }, little), Share { heap: 4096, disk: false });
        // The disk itself says no.
        assert_eq!(hinder(8, 4096, Some(100_000)), Some(Hinder::Java));
        assert_eq!(hinder(17, 4096, Some(5000)), Some(Hinder::Room));
        assert_eq!(hinder(17, 4096, None), Some(Hinder::Room));
        assert_eq!(hinder(17, 4096, Some(6144)), None);
    }

    #[test]
    fn gives_a_fallen_game_more_and_finds_other_places() {
        let root = tempfile::tempdir().unwrap();
        let dir = root.path().join("profiles").join("a");
        fs::create_dir_all(dir.join(".minecraft").join("mods")).unwrap();
        let put = |text: &str| fs::write(dir.join(KEPT), text).unwrap();
        let kept = || fs::read_to_string(dir.join(KEPT)).unwrap();
        // Java 8 knows no disk: only the size changes.
        let mend = |java, crash: Crash| mend(root.path(), &dir, java, &crash, u64::MAX).unwrap();
        if total_memory_mb().is_some_and(|t| t * 3 / 4 >= 4500) {
            put("3000");
            assert!(mend(8, Crash::OutOfMemory).is_some());
            assert_eq!(kept(), "4500");
        }
        put("3000");
        assert!(mend(8, Crash::NoRoom).is_some());
        assert_eq!(kept(), "2000");
        put("1100");
        assert!(mend(8, Crash::NoRoom).is_none());
        assert!(mend(8, Crash::Unknown).is_none());
        // A newer one asks the disk first, and takes less when that was not enough either.
        if disk_takes(root.path(), &Kept::default(), 17, 3000) {
            put("3000 used=2000");
            assert_eq!(mend(17, Crash::NoRoom), Some("Системе не хватило памяти — берём недостающую с диска"));
            assert_eq!(kept(), "3000 refused used=2000");
            assert!(mend(17, Crash::NoRoom).is_some());
            assert_eq!(kept(), "2000 refused used=2000");
            put("3000 nodisk");
            mend(17, Crash::NoRoom);
            assert_eq!(kept(), "2000 nodisk");
        }
        // A game that had only what was free gets all of its memory first, and more than that after it.
        fs::remove_file(dir.join(KEPT)).unwrap();
        let own = heap(&dir);
        let again = || super::mend(root.path(), &dir, 8, &Crash::OutOfMemory, 1100).unwrap();
        if own > 1100 {
            assert!(again().is_some());
            assert_eq!(kept(), "used=1100 tight of=1100");
            assert!(!was_tight(&dir) && heap(&dir) == own);
            if total_memory_mb().is_some_and(|t| t * 3 / 4 >= own + 256) {
                assert!(again().is_some() && heap(&dir) > own);
            }
        }
        assert_eq!((step(4096, 8192), step(6000, 6144), step(6144, 6144)), (Some(6144), None, None));
    }

    #[test]
    fn reads_in_javas_diary_whether_the_game_had_room() {
        let line = |after: u64| format!("[60.1s] GC(7) Pause Young (Normal) (G1 Evacuation Pause) 3000M->{after}M(4096M) 9.1ms\n");
        let calm: String = (0..30).map(|n| line(1500 + n * 10)).collect();
        assert_eq!(lesson(&calm, 4096), Some(Past { used: 1640, tight: false, of: None }));
        let full: String = (0..30).map(|_| line(3700)).collect();
        assert_eq!(lesson(&full, 4096), Some(Past { used: 3700, tight: true, of: None }));
        // Sweeps of everything are a sign as well, but for those the game asks for when a world is left.
        let sweep = |why| format!("[90.0s] GC(9) Pause Full ({why}) 4090M->1500M(4096M) 900.0ms\n");
        assert!(lesson(&(calm.clone() + &sweep("G1 Compaction Pause").repeat(3)), 4096).unwrap().tight);
        assert!(!lesson(&(calm.clone() + &sweep("System.gc()").repeat(5)), 4096).unwrap().tight);
        // The game went back to its menu without the world that had taken all the memory.
        let freed = line(3100) + &sweep("G1 Compaction Pause").repeat(3) + &line(270).repeat(30);
        assert_eq!(lesson(&freed, 4096), Some(Past { used: 3100, tight: true, of: None }));
        // A game that ended while it loaded says nothing.
        assert_eq!(lesson(&line(1500).repeat(5), 4096), None);
        assert_eq!(lesson("", 4096), None);
        // Java 8 and ZGC write in their own ways.
        for (text, mb) in [("5123K(125952K), 0.0051 secs]", 5), ("512.5M(2048.0M), 0.01 secs]", 512), ("534M(59%) 0.177s", 534), ("2G(4G)", 2048), ("ничего", 0)] {
            assert_eq!(megabytes(text).unwrap_or(0), mb, "{text}");
        }
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(diary(dir.path(), 17), ["-Xlog:gc:file=../memory.log:uptime:filecount=0"]);
        assert_eq!(diary(dir.path(), 8).len(), 2);
        fs::write(dir.path().join(DIARY), &full).unwrap();
        fs::write(dir.path().join(KEPT), "4096").unwrap();
        learn(dir.path(), 4096);
        assert_eq!(fs::read_to_string(dir.path().join(KEPT)).unwrap(), "4096 used=3700 tight");
        // It had less than the profile has: the rest comes by itself.
        learn(dir.path(), 4000);
        assert_eq!(fs::read_to_string(dir.path().join(KEPT)).unwrap(), "4096 used=3700 tight of=4000");
        // Java would not start with a diary it cannot write.
        fs::remove_file(dir.path().join(DIARY)).unwrap();
        fs::create_dir(dir.path().join(DIARY)).unwrap();
        assert!(diary(dir.path(), 17).is_empty());
    }

    #[test]
    fn knows_the_phones_own_memory() {
        let told = "MemTotal:        3788712 kB\nMemFree:          112640 kB\nMemAvailable:    1048576 kB\nSwapTotal:       2097148 kB\nSwapFree:              0 kB\n";
        assert_eq!((line_of(told, "MemAvailable"), line_of(told, "SwapTotal"), line_of(told, "SwapFree"), line_of(told, "Swap")), (Some(1024), Some(2047), Some(0), None));
        assert_eq!(setting_of("Android 14 (34) samsung SM-A155F arm64-v8a")[0], "RAM Plus");
        assert_eq!(setting_of("Android 13 (33) Xiaomi 23106RN0DA arm64-v8a")[0], "Расширение памяти");
        assert_eq!(setting_of("Android 12 (31) Google Pixel 5 arm64-v8a"), [""; 3]);
    }

    #[test]
    fn this_device_tells_of_its_memory() {
        let root = tempfile::tempdir().unwrap();
        let dir = root.path().join("profiles").join("a");
        fs::create_dir_all(&dir).unwrap();
        let said = look(root.path(), &dir, 21);
        assert!(said.total >= said.free && said.auto >= said.least && said.most >= said.auto, "{said:?}");
        assert_eq!((said.heap, said.mods), (None, 0));
        assert!(said.start.heap <= said.auto && said.start.heap >= said.auto * 3 / 5, "{said:?}");
        // Only Windows lends a game its memory from the disk.
        let way = serde_json::to_value(&said).unwrap()["disk"]["way"].clone();
        assert!(if cfg!(windows) { way == "auto" } else { way.is_null() }, "{way}");
    }
}
