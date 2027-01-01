//! Tells the site what stopped an install, a start of the game or the launcher itself, so that
//! a fault is found and mended without the player writing about it. A note holds nothing about
//! the person: names, keys, addresses, worlds and the chat are cut out here, before anything
//! leaves the device. Without a network the notes wait in the launcher's folder.

use crate::{net, profiles::Profile};
use regex::{Captures, Regex};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU32, Ordering},
        Mutex, OnceLock,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

/// What a note keeps of a log.
const LOG: usize = 28 * 1024;
/// What it keeps beside the log: the word of Android and the report of Java about a fall.
const BESIDE: usize = 12 * 1024;
/// Notes that wait for the network; the oldest give way to new ones.
const NOTES: usize = 40;
/// The same fault is told once an hour, with how many times it has happened.
const OFTEN: u64 = 3600;
/// A fault nobody has met for so long is forgotten.
const OLD: u64 = 14 * 86400;

/// One fault, as the site gets it.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Note {
    /// What was going on: install, repair, add, start, game, update, login, page, launcher.
    pub step: String,
    /// The kind of the fault, as the launcher names it to itself.
    pub kind: String,
    /// What the player read.
    pub message: String,
    /// What the library or the system said, with the host that did not answer.
    pub detail: String,
    /// The code the game closed with.
    pub code: Option<i32>,
    /// The launcher put it right by itself and went on.
    pub mended: bool,
    /// What it did for that, in the words the player saw.
    pub how: String,
    /// The modpack of the catalog, when the build is one, and what it runs on.
    pub resource: u64,
    pub title: String,
    pub game: String,
    pub loader: String,
    pub loader_version: String,
    pub release: String,
    pub log: String,
    launcher: String,
    system: String,
    memory: u64,
    /// A random number of this launcher, tied to no account: it tells ten players with one
    /// fault from one player who has met it ten times.
    from: String,
    count: u32,
    pub at: u64,
    /// Names of the player to cut out: they do not leave the device.
    #[serde(skip)]
    names: Vec<String>,
    #[serde(skip)]
    beside: String,
}

impl Note {
    pub fn new(step: &str, kind: &str, message: impl Into<String>) -> Self {
        Note { step: step.into(), kind: kind.into(), message: message.into(), ..Default::default() }
    }
    /// A step that has ended with this. A game that holds the files is no fault, nor is a file for
    /// another version of the game: the player is offered a build it suits.
    pub fn stopped(step: &str, stop: &net::Stop) -> Option<Self> {
        if matches!(stop.kind, net::Kind::Playing | net::Kind::Crowded) || stop.told || stop.suits.is_some() {
            return None;
        }
        let kind = format!("{:?}", stop.kind).to_lowercase();
        Some(Note { detail: stop.detail.clone(), log: stop.log.clone(), ..Note::new(step, &kind, stop.message.as_str()) })
    }
    pub fn of(mut self, p: &Profile) -> Self {
        // The player may have given an own build any name; the one of a pack is in the catalog.
        if p.resource != 0 {
            (self.resource, self.title) = (p.resource, p.name.clone());
        }
        self.game = p.game.clone();
        self.loader = p.loader.clone();
        self.loader_version = p.loader_version.clone();
        self.release = p.release.clone();
        self
    }
    /// What was being put into the build, and not the build itself.
    pub fn bringing(self, resource: u64) -> Self {
        Note { resource, title: String::new(), release: String::new(), ..self }
    }
    pub fn with(mut self, log: &str, nick: &str) -> Self {
        self.log = log.to_owned();
        self.names.push(nick.to_owned());
        self
    }
    /// What was told about the same fault outside the log of the game.
    pub fn beside(self, told: String) -> Self {
        Note { beside: told, ..self }
    }

    fn clean(mut self) -> Self {
        let names = std::mem::take(&mut self.names);
        for text in [&mut self.message, &mut self.detail] {
            *text = clean(text, &names).chars().take(2000).collect();
        }
        self.log = gist(&clean(&undumped(&self.log), &names));
        let beside = clean(&std::mem::take(&mut self.beside), &names);
        if !beside.is_empty() {
            let end = beside.char_indices().map(|(at, _)| at).take_while(|at| *at <= BESIDE).last().unwrap_or(0);
            let told = if beside.len() <= BESIDE { &beside[..] } else { &beside[..end] };
            self.log = format!("{}\n\n---- Рядом с журналом ----\n{told}", self.log);
        }
        self
    }
    /// The same fault gives the same mark: numbers in the words do not make it another one.
    fn mark(&self) -> String {
        let words: String = self.message.chars().chain(self.how.chars()).filter(|c| !c.is_ascii_digit()).collect();
        let all = format!("{}|{}|{words}|{}|{:?}|{}", self.step, self.kind, self.resource, self.code, self.mended);
        hex::encode(&Sha256::digest(all.as_bytes())[..8])
    }
}

/// A note in the folder, and how much of it the site has not heard yet.
#[derive(Serialize, Deserialize)]
struct Kept {
    note: Note,
    waits: u32,
    sent: u64,
}

static FILES: Mutex<()> = Mutex::new(());
static SYSTEM: OnceLock<String> = OnceLock::new();

pub fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}
fn folder(root: &Path) -> PathBuf {
    root.join("faults")
}
fn notes(root: &Path) -> Vec<PathBuf> {
    let files = fs::read_dir(folder(root)).into_iter().flatten().flatten().map(|f| f.path());
    files.filter(|f| f.extension().is_some_and(|e| e == "json")).collect()
}
fn read(file: &Path) -> Option<Kept> {
    serde_json::from_slice(&fs::read(file).ok()?).ok()
}
fn write(file: &Path, kept: &Kept) {
    if let Ok(text) = serde_json::to_vec(kept) {
        let _ = fs::write(file, text);
    }
}

/// The random number of this launcher.
fn own(root: &Path) -> String {
    let file = folder(root).join("id");
    fs::read_to_string(&file).ok().filter(|id| id.len() == 16).unwrap_or_else(|| {
        let id = hex::encode(rand::random::<[u8; 8]>());
        let _ = fs::write(&file, &id);
        id
    })
}

/// The launcher and the device, for the records of deeds.rs.
pub struct About {
    pub launcher: String,
    pub system: String,
    pub memory: u64,
    pub from: String,
}
pub fn about(root: &Path) -> About {
    let _one = FILES.lock().unwrap_or_else(|e| e.into_inner());
    About { launcher: env!("CARGO_PKG_VERSION").into(), system: SYSTEM.get_or_init(system).clone(), memory: crate::memory::total_memory_mb().unwrap_or(0), from: own(root) }
}

pub fn wanted(root: &Path) -> bool {
    !folder(root).join("off").exists()
}

/// Puts a note into the folder; whatever goes wrong here is the player's trouble no more.
pub fn keep(root: &Path, note: Note, at: u64) {
    if fs::create_dir_all(folder(root)).is_err() {
        return;
    }
    let mut note = note.clean();
    let about = about(root);
    (note.launcher, note.system, note.memory, note.from) = (about.launcher, about.system, about.memory, about.from);
    let _one = FILES.lock().unwrap_or_else(|e| e.into_inner());
    note.at = at;
    // What the launcher mended, what the player closed and the page's own slips are no question
    // to the support.
    if !note.mended && note.kind != "left" && note.step != "page" {
        if let Ok(text) = serde_json::to_vec(&note) {
            let _ = fs::write(folder(root).join("last"), text);
        }
    }
    if !wanted(root) {
        return;
    }
    let file = folder(root).join(note.mark()).with_extension("json");
    let before = read(&file);
    let (waits, sent) = before.map_or((0, 0), |k| (k.waits, k.sent));
    write(&file, &Kept { note, waits: waits.saturating_add(1), sent });
    let mut all: Vec<_> = notes(root)
        .into_iter()
        .map(|f| (f.metadata().and_then(|m| m.modified()).unwrap_or(UNIX_EPOCH), f))
        .collect();
    all.sort();
    let spare = all.len().saturating_sub(NOTES);
    for (_, file) in all.iter().take(spare) {
        let _ = fs::remove_file(file);
    }
}

/// Notes a fault and tells the site about it.
pub fn tell(app: &AppHandle, note: Note) {
    let Ok(root) = crate::root(app) else { return };
    keep(&root, note, now());
    let http = app.state::<crate::AppState>().http.clone();
    tauri::async_runtime::spawn(async move { send(&http, &root, now()).await });
}
/// The same for a step that may have gone well.
pub fn heard<T>(app: &AppHandle, step: &str, p: Option<&Profile>, done: Result<T, net::Stop>) -> Result<T, net::Stop> {
    if let Some(note) = done.as_ref().err().and_then(|stop| Note::stopped(step, stop)) {
        tell(app, match p {
            Some(p) => note.of(p),
            None => note,
        });
    }
    done
}
/// A pack whose archive did not open is only half checked: the player reads it, and so does the site.
pub fn unseen(app: &AppHandle, done: &crate::install::Installed) {
    if let Some(note) = done.unseen.as_ref().and_then(|stop| Note::stopped("repair", stop)) {
        tell(app, note.of(&done.profile));
    }
}
/// A long work that goes on now: an install, a repair, a start of the game. It stands in a file
/// until it ends, so that the next start knows of a launcher that was closed or killed in the
/// middle of it, and tells at which step and after how long.
pub struct Open {
    file: PathBuf,
    began: Instant,
    last: Mutex<(Note, Option<Instant>)>,
}

impl Open {
    pub fn start(app: &AppHandle, note: Note) -> Option<Self> {
        let folder = folder(&crate::root(app).ok()?);
        Self::at(folder, note)
    }
    fn at(folder: PathBuf, note: Note) -> Option<Self> {
        if folder.join("off").exists() || fs::create_dir_all(&folder).is_err() {
            return None;
        }
        let open = Open { file: folder.join("open"), began: Instant::now(), last: Mutex::new((note, None)) };
        open.going(&net::Report::from("Подготовка"));
        Some(open)
    }
    pub fn going(&self, report: &net::Report) {
        let mut last = self.last.lock().unwrap_or_else(|e| e.into_inner());
        let stage = stage(&report.text);
        let (note, shown) = &mut *last;
        if note.message == stage && shown.is_some_and(|t| t.elapsed() < Duration::from_secs(4)) {
            return;
        }
        *shown = Some(Instant::now());
        note.message = stage;
        note.at = self.began.elapsed().as_secs();
        note.detail = match (report.done, report.total) {
            (Some(done), Some(all @ 1..)) => format!("{} % · {} из {} МБ · ", done.min(all) * 100 / all, done >> 20, all >> 20),
            _ => String::new(),
        };
        if let Ok(text) = serde_json::to_vec(note) {
            let _ = fs::write(&self.file, text);
        }
    }
}
impl Drop for Open {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.file);
    }
}

/// The step without the names of files and mods, which would make a fault of each of them.
fn stage(text: &str) -> String {
    let mut out = String::new();
    let mut inside = false;
    for c in text.chars() {
        match c {
            '«' => inside = true,
            '»' => inside = false,
            _ if !inside => out.push(c),
            _ => {}
        }
    }
    let out = out.split(": ").next().unwrap_or_default();
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The work an earlier launcher has left open.
fn left(folder: &Path) -> Option<Note> {
    let file = folder.join("open");
    let note: Note = serde_json::from_slice(&fs::read(&file).ok()?).ok()?;
    let _ = fs::remove_file(&file);
    let waited = match note.at {
        0..60 => "меньше минуты",
        60..180 => "от минуты до трёх",
        180..600 => "от трёх до десяти минут",
        _ => "дольше десяти минут",
    };
    Some(Note {
        kind: "left".into(),
        message: format!("Лаунчер закрыли, не дождавшись: {} ({waited})", note.message),
        detail: format!("{}{} с", note.detail, note.at),
        ..note
    })
}

/// Notes what stopped the launcher before its window. There is no window to wait behind, so the
/// site gets a few seconds to hear it; otherwise the next start tells.
#[cfg(desktop)]
pub fn tell_last(note: Note, wait: Duration) {
    let Some(root) = crate::HOME.get().cloned() else { return };
    #[cfg(windows)]
    let root = crate::place::data(root);
    keep(&root, note, now());
    if wait.is_zero() {
        return;
    }
    if let Ok(http) = net::client() {
        let _ = tauri::async_runtime::block_on(async { tokio::time::timeout(wait, send(&http, &root, now())).await });
    }
}

/// Tells the site what it has not heard yet.
async fn send(http: &reqwest::Client, root: &Path, now: u64) {
    static ONE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _one = ONE.lock().await;
    let Ok(address) = net::site_url("/api/launcher/fault") else { return };
    for file in notes(root) {
        let Some(kept) = read(&file) else {
            let _ = fs::remove_file(&file);
            continue;
        };
        if kept.waits == 0 {
            if kept.sent + OLD < now {
                let _ = fs::remove_file(&file);
            }
            continue;
        }
        if kept.sent + OFTEN > now && kept.sent <= now {
            continue;
        }
        let body = Note { count: kept.waits, ..kept.note };
        let res = http.post(address.clone()).json(&body).timeout(Duration::from_secs(40)).send().await;
        // A note the site cannot read it will not read later either; everything else waits.
        if !res.is_ok_and(|r| r.status().is_success() || matches!(r.status().as_u16(), 400 | 413)) {
            return;
        }
        let _files = FILES.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(mut kept) = read(&file) {
            kept.waits -= body.count.min(kept.waits);
            kept.sent = now;
            if kept.waits == 0 {
                kept.note.log.clear();
            }
            write(&file, &kept);
        }
    }
}

/// Tells what earlier starts have left, and goes on telling while the launcher is open.
pub fn begin(app: &AppHandle) {
    let app = app.clone();
    // Read before the page can begin a new work.
    let left = crate::root(&app).ok().and_then(|root| {
        crate::deeds::first(&root);
        crate::deeds::settle(&root);
        crate::aftermath::settle(&root);
        left(&folder(&root))
    });
    tauri::async_runtime::spawn(async move {
        if let (Some(note), Ok(root)) = (left, crate::root(&app)) {
            keep(&root, note, now());
        }
        #[cfg(target_os = "android")]
        {
            let phone = app.clone();
            let _ = tauri::async_runtime::spawn_blocking(move || of_phone(&phone)).await;
        }
        let http = app.state::<crate::AppState>().http.clone();
        let Ok(root) = crate::root(&app) else { return };
        let mut pause = Duration::from_secs(20);
        loop {
            tokio::time::sleep(pause).await;
            send(&http, &root, now()).await;
            crate::deeds::send(&http, &root).await;
            crate::aftermath::send(&app).await;
            pause = Duration::from_secs(900);
        }
    });
}

/// The switch of the settings: without a word it only answers how it stands.
#[tauri::command]
pub fn fault_notes(app: AppHandle, on: Option<bool>) -> Result<bool, String> {
    let root = crate::root(&app)?;
    match on {
        Some(true) => {
            let _ = fs::remove_file(folder(&root).join("off"));
        }
        Some(false) => {
            let _files = FILES.lock().unwrap_or_else(|e| e.into_inner());
            let _ = fs::remove_dir_all(folder(&root));
            fs::create_dir_all(folder(&root)).map_err(crate::error)?;
            fs::write(folder(&root).join("off"), b"").map_err(crate::error)?;
            crate::aftermath::quiet(&root);
        }
        None => {}
    }
    Ok(wanted(&root))
}

/// The last fault of this device, if it is not older than three days. It stays here whatever the
/// switch says, and leaves only with a letter the player sends.
pub fn last(root: &Path, now: u64) -> Option<Note> {
    let _one = FILES.lock().unwrap_or_else(|e| e.into_inner());
    let note: Note = serde_json::from_slice(&fs::read(folder(root).join("last")).ok()?).ok()?;
    (note.at + 3 * 24 * 3600 > now).then_some(note)
}

/// The fault a letter would carry along: that of the window about a fallen game when the player
/// writes from there, else the last one.
fn carried(root: &Path, fallen: bool) -> Option<Note> {
    crate::aftermath::fault(root).filter(|_| fallen).or_else(|| last(root, now()))
}

/// What a letter to the support would carry along: the page shows it before it is sent.
#[tauri::command]
pub fn support_fault(app: AppHandle, fallen: bool) -> Result<Option<Note>, String> {
    Ok(carried(&crate::root(&app)?, fallen))
}

/// A letter to the support, with the fault and its log when the player leaves them in.
#[tauri::command]
pub async fn support_send(app: AppHandle, key: String, words: String, fault: bool, fallen: bool) -> Result<serde_json::Value, String> {
    let root = crate::root(&app)?;
    let fault = if fault { carried(&root, fallen) } else { None };
    let _own = fault.as_ref().map(|fault| crate::aftermath::written(&root, fault));
    let letter = serde_json::json!({ "key": key, "words": words, "fault": fault });
    let said = crate::forum_reply(post_letter(&app, &letter).await?).await?;
    if let Some(fault) = fault {
        crate::aftermath::told(&root, &fault, said["id"].as_u64().unwrap_or_default());
    }
    Ok(said)
}

/// Brings a letter to the site: with the account of the player, and without one when there is
/// none or it has ended.
pub async fn post_letter(app: &AppHandle, letter: &serde_json::Value) -> Result<reqwest::Response, String> {
    let http = app.state::<crate::AppState>().http.clone();
    let address = net::site_url("/api/launcher/support")?;
    let ask = |token: Option<String>| {
        let req = http.post(address.clone()).json(letter).timeout(Duration::from_secs(60));
        match token {
            Some(token) => req.bearer_auth(token),
            None => req,
        }
    };
    let token = crate::session(app).unwrap_or_default();
    let signed = token.is_some();
    let mut res = ask(token).send().await.map_err(|e| net::unanswered(&e))?;
    if signed && res.status().as_u16() == 401 {
        res = ask(None).send().await.map_err(|e| net::unanswered(&e))?;
    }
    Ok(res)
}

/// A fault of the launcher's own page.
#[tauri::command]
pub fn page_fault(app: AppHandle, message: String, log: String) {
    tell(&app, Note { log, ..Note::new("page", "script", message) });
}
/// The same for a step of signing in, which answers in words alone.
pub fn login<T>(app: &AppHandle, kind: &str, done: Result<T, impl Into<net::Stop>>) -> Result<T, String> {
    done.map_err(|e| {
        let stop: net::Stop = e.into();
        tell(app, Note { detail: stop.detail, ..Note::new("login", kind, stop.message.as_str()) });
        stop.message
    })
}
/// The same for a question the launcher repeats by itself every few seconds until the player has
/// confirmed the sign-in: one lost try is followed by the next, and only a line that stays dead is told of.
pub fn asked<T>(app: &AppHandle, done: Result<T, net::Stop>) -> Result<T, String> {
    static LOST: AtomicU32 = AtomicU32::new(0);
    if stays_dead(&LOST, done.is_ok()) {
        return login(app, "offline", done);
    }
    done.map_err(|stop| stop.message)
}
/// Counts the tries lost in a row; true at the one that makes them too many, and once.
fn stays_dead(lost: &AtomicU32, came: bool) -> bool {
    if came {
        lost.store(0, Ordering::Relaxed);
        return false;
    }
    lost.fetch_add(1, Ordering::Relaxed) + 1 == 8
}
/// What has broken the phone's own side of the launcher or of the game: it writes that down
/// itself, since its process ends there (Faults.kt).
///
/// Gives back what Android itself has written about the end of the game, if there was one.
#[cfg(target_os = "android")]
pub fn of_phone(app: &AppHandle) -> String {
    let Ok(said) = crate::mobile(app, "system", serde_json::json!({})) else { return String::new() };
    let _ = SYSTEM.set(said["value"].as_str().unwrap_or("Android").to_owned());
    if let Some(stack) = said["fault"].as_str().filter(|s| !s.is_empty()) {
        let first = stack.lines().nth(1).unwrap_or(stack);
        tell(app, Note { log: stack.to_owned(), ..Note::new("launcher", "kotlin", first) });
    }
    said["ended"].as_str().unwrap_or_default().to_owned()
}

/// The phone in a line, with the name of its maker.
#[cfg(target_os = "android")]
pub fn phone() -> &'static str {
    SYSTEM.get().map_or("", String::as_str)
}

/// The system in a line: what its Java and its drivers depend on.
#[cfg(windows)]
fn system() -> String {
    use windows_sys::Win32::Globalization::GetACP;
    let about = |name: &str| crate::device::registry("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", name).unwrap_or_default();
    let build = about("CurrentBuildNumber");
    // SAFETY: the call takes nothing and only tells a number.
    let page = unsafe { GetACP() };
    let machine = if crate::device::arm() { "ARM64" } else { "x64" };
    let name = if build.parse().unwrap_or(0) >= 22000 { "11" } else { "10" };
    let system = format!("Windows {name} {} {build} {machine} cp{page} {}", about("DisplayVersion"), about("EditionID"));
    let processor = crate::device::registry("HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0", "ProcessorNameString").unwrap_or_default();
    let mut all = vec![system, crate::video::cards(), processor.split_whitespace().collect::<Vec<_>>().join(" ")];
    all.retain(|part| !part.is_empty());
    all.join(" · ")
}
#[cfg(target_os = "android")]
fn system() -> String {
    "Android".into()
}
#[cfg(all(desktop, not(windows)))]
fn system() -> String {
    static SYSTEM: OnceLock<String> = OnceLock::new();
    // The site tells the systems apart by the first word.
    let name = |about: os_info::Info| if cfg!(target_os = "macos") { format!("macOS {}", about.version()) } else { format!("Linux {about}") };
    SYSTEM.get_or_init(|| format!("{} {} · {}", name(os_info::get()), std::env::consts::ARCH, hardware())).clone()
}
/// The processor of a Mac: on Apple's own it is the video card too.
#[cfg(target_os = "macos")]
pub(crate) fn hardware() -> String {
    let said = std::process::Command::new("/usr/sbin/sysctl").args(["-n", "machdep.cpu.brand_string"]).output();
    said.map(|said| String::from_utf8_lossy(&said.stdout).trim().to_owned()).unwrap_or_default()
}
/// The kind of the desktop, the processor and the video cards by their numbers and drivers.
#[cfg(target_os = "linux")]
pub(crate) fn hardware() -> String {
    let about = fs::read_to_string("/proc/cpuinfo").unwrap_or_default();
    let processor = about.lines().find_map(|line| line.strip_prefix("model name")?.split_once(':').map(|(_, name)| name.trim().to_owned()));
    let mut all = vec![std::env::var("XDG_SESSION_TYPE").unwrap_or_default(), processor.unwrap_or_default()];
    for n in 0..8 {
        let card = std::path::PathBuf::from(format!("/sys/class/drm/card{n}/device"));
        let about = |name: &str| fs::read_to_string(card.join(name)).map(|v| v.trim().trim_start_matches("0x").to_owned()).unwrap_or_default();
        let driver = fs::read_link(card.join("driver")).ok().and_then(|p| Some(p.file_name()?.to_string_lossy().into_owned()));
        if let Some(driver) = driver {
            all.push(format!("{}:{} {driver}", about("vendor"), about("device")));
        }
    }
    all.retain(|part| !part.is_empty());
    all.join(", ")
}

struct Rules {
    talk: Regex,
    cuts: Vec<(Regex, &'static str)>,
    address: Regex,
    unknown: Regex,
}
fn rules() -> &'static Rules {
    static RULES: OnceLock<Rules> = OnceLock::new();
    RULES.get_or_init(|| {
        let regex = |text: &str| Regex::new(text).expect("a rule of cleaning");
        Rules {
            // The chat and who comes and goes are nobody's business but the players'.
            talk: regex(r"\[CHAT\]|: \S+ (?:joined|left) the game|logged in with entity id| lost connection: |UUID of player |issued server command: | has (?:made the advancement|completed the challenge|reached the goal) "),
            cuts: vec![
                (regex(r#"(?i)([\\/]+(?:Users|home)[\\/]+)[^\\/:*?"<>|\r\n]+"#), "$1<user>"),
                (regex(r#"(?i)([\\/]saves[\\/]+)[^\\/:*?"<>|\r\n]+"#), "$1<world>"),
                (regex(r"(?i)(--(?:accessToken|uuid|username|xuid|clientId|userProperties|server|port|quickPlay\w+)[ ,=]+)\S+"), "$1<cut>"),
                (regex(r"eyJ[\w-]{8,}\.[\w-]+(?:\.[\w-]+)?"), "<key>"),
                (regex(r#"(?i)\b(\w*(?:token|secret|password|passwd|session_?id|api_?key))("?\s*[:=]\s*"?)[^\s",;}\])]+"#), "$1$2<key>"),
                (regex(r"(?i)\b(bearer\s+)\S+"), "$1<key>"),
                (regex(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}\b"), "<mail>"),
                (regex(r"\b[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}\b"), "<id>"),
                (regex(r"\b[0-9a-fA-F]{32,}\b"), "<id>"),
                (regex(r#"(https?://[^\s?#"'<>]+)[?#][^\s"'<>]+"#), "$1?<cut>"),
                (regex(r"(?i)(connecting to |disconnected from |connect to |joining |pinging )[\w-]+(?:\.[\w-]+)+(?:, \d+|:\d+)?"), "$1<server>"),
                (regex(r"(?i)\b(?:[0-9a-f]{1,4}:){5,7}[0-9a-f]{1,4}\b|\bfe80:[0-9a-f:%\w]+"), "<address>"),
            ],
            address: regex(r"(^|[^\w.+-])(\d{1,3}(?:\.\d{1,3}){3})(:\d+)?\b"),
            unknown: regex(r"(UnknownHostException: (?:Failed to resolve ')?)([\w.-]+)"),
        }
    })
}

/// Cuts out what tells about the person and not about the fault.
fn clean(text: &str, names: &[String]) -> String {
    let rules = rules();
    let mut out = String::with_capacity(text.len());
    let mut talk = false;
    for line in text.lines() {
        // A message of several lines goes on until the next one of the log.
        talk = rules.talk.is_match(line) || talk && !line.starts_with('[');
        if !talk {
            out.push_str(line);
            out.push('\n');
        }
    }
    for (rule, instead) in &rules.cuts {
        out = rule.replace_all(&out, *instead).into_owned();
    }
    out = rules
        .address
        .replace_all(&out, |c: &Captures| match c[2].starts_with("127.") || c[2].starts_with("0.") {
            true => c[0].to_owned(),
            false => format!("{}<address>", &c[1]),
        })
        .into_owned();
    // A host of the game or of the site is a fault to mend; any other is the player's server.
    const KNOWN: [&str; 10] = ["mojang", "minecraft.net", "minecraftservices", "mcdev.su", "forum-minecraft", "modrinth", "curseforge", "forgecdn", "fabricmc", "github"];
    out = rules
        .unknown
        .replace_all(&out, |c: &Captures| match KNOWN.iter().any(|k| c[2].contains(k)) {
            true => c[0].to_owned(),
            false => format!("{}<server>", &c[1]),
        })
        .into_owned();
    let of_system = ["USERNAME", "COMPUTERNAME", "USERDOMAIN"].iter().filter_map(|k| std::env::var(k).ok());
    let own = names.iter().cloned().map(|n| (n, "<player>")).chain(of_system.map(|n| (n, "<user>")));
    for (name, instead) in own.filter(|(n, _)| n.chars().count() > 2) {
        if let Ok(name) = Regex::new(&format!(r"(?i)\b{}\b", regex::escape(&name))) {
            out = name.replace_all(&out, instead).into_owned();
        }
    }
    out.trim_end().to_owned()
}

/// The log without the stacks of threads nobody asks about: Java writes all of them when Android
/// or a watchful mod finds the game silent, and they push out what the game has said itself.
fn undumped(log: &str) -> String {
    const START: &str = "Full thread dump ";
    if !log.contains(START) {
        return log.to_owned();
    }
    let mut out = String::with_capacity(log.len());
    let (mut inside, mut keep) = (false, false);
    for line in log.lines() {
        if line.starts_with(START) {
            (inside, keep) = (true, false);
        } else if inside && line.starts_with("JNI global ref") {
            inside = false;
        } else if inside && line.starts_with('"') {
            keep = ["\"Render thread\"", "\"main\"", "\"Client thread\"", "\"Server thread\""].iter().any(|name| line.starts_with(name));
        }
        // The game goes on writing while its threads are being told.
        if !inside || keep || line.starts_with(START) || line.starts_with('[') {
            out.push_str(line);
            out.push('\n');
        }
    }
    out
}

/// The parts of a long log that say what happened: its beginning with the versions, the first
/// error of the end with its causes, and the last lines.
fn gist(log: &str) -> String {
    if log.len() <= LOG {
        return log.to_owned();
    }
    let floor = |mut at: usize| {
        at = at.min(log.len());
        while !log.is_char_boundary(at) {
            at -= 1;
        }
        at
    };
    let end = floor(log.len() - 8 * 1024);
    let near = floor(log.len().saturating_sub(300 * 1024));
    // Java that falls in native code says so in its last words.
    let native = log[near..].rfind("# A fatal error has been detected by the Java Runtime Environment").map(|at| near + at);
    let fault = native.or_else(|| log.rfind("---- Minecraft Crash Report ----")).or_else(|| {
        let marks = ["Exception in thread", "/FATAL]", "Caused by: ", "Exception: ", "/ERROR]"];
        marks.iter().find_map(|m| log[near..].find(m)).map(|at| near + at)
    });
    let mut parts = vec![(0, floor(4 * 1024))];
    if let Some(at) = fault {
        parts.push((floor(at.saturating_sub(1024)), floor(at + 15 * 1024)));
    }
    parts.push((end, log.len()));
    let (mut out, mut done) = (String::new(), 0);
    for (from, to) in parts {
        let from = from.max(done);
        if from >= to {
            continue;
        }
        if from > done {
            out.push_str("\n<…>\n");
        }
        out.push_str(&log[from..to]);
        done = to;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_line_that_stays_dead_is_told_of_once() {
        let lost = AtomicU32::new(0);
        let told = |tries: usize, came: bool| (0..tries).filter(|_| stays_dead(&lost, came)).count();
        assert_eq!((told(7, false), told(1, true), told(7, false), told(1, false), told(90, false)), (0, 0, 0, 1, 0));
        assert_eq!((told(1, true), told(8, false)), (0, 1));
    }

    #[test]
    fn a_file_for_another_version_is_no_fault() {
        let stop = net::Stop::from("У мода нет файла для Minecraft 1.21.11 Fabric.".to_owned());
        assert!(Note::stopped("install", &stop).is_some());
        assert!(Note::stopped("install", &stop.suiting("1.20.1".into(), "forge".into())).is_none());
    }
    #[test]
    fn a_work_left_in_the_middle_is_told_at_the_next_start() {
        let dir = std::env::temp_dir().join(format!("mcdev-open-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let mut note = Note::new("install", "", "");
        note.resource = 7;
        let open = Open::at(dir.clone(), note).unwrap();
        let report = net::Report { text: "Загрузка мода «Sodium 0.8» 3 из 12: файл".into(), done: Some(30 << 20), total: Some(120 << 20), ..Default::default() };
        open.going(&report);
        // The process has ended here: nothing has closed the work.
        std::mem::forget(open);
        let told = left(&dir).unwrap();
        assert_eq!((told.step.as_str(), told.kind.as_str(), told.resource), ("install", "left", 7));
        assert_eq!(told.message, "Лаунчер закрыли, не дождавшись: Загрузка мода 3 из 12 (меньше минуты)");
        assert!(told.detail.starts_with("25 % · 30 из 120 МБ · "), "{}", told.detail);
        assert!(left(&dir).is_none());
        // A work that has ended leaves nothing.
        drop(Open::at(dir.clone(), Note::new("start", "", "")).unwrap());
        assert!(left(&dir).is_none());
        // Nor does one of a player who has switched the reports off.
        fs::write(dir.join("off"), b"").unwrap();
        assert!(Open::at(dir.clone(), Note::new("start", "", "")).is_none());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn nothing_about_the_person_leaves() {
        let log = concat!(
            "[main/INFO]: Setting user: Steve_77\n",
            "java.io.FileNotFoundException: C:\\Users\\Иван Петров\\AppData\\Local\\x\\saves\\Мой дом\\level.dat (denied)\n",
            "[Render thread/INFO]: [System] [CHAT] <Alex> мой пароль 12345\n",
            "вторая строка того же сообщения\n",
            "[Render thread/INFO]: Connecting to mc.example.org, 25565\n",
            "[Server thread/INFO]: Alex[/10.0.0.7:52144] logged in with entity id 7 at (1, 2, 3)\n",
            "[main/INFO]: args --accessToken abcdef --uuid 3f2504e04f8911d39a0c0305e82c3301 --version 1.21.1\n",
            "[main/WARN]: \"token\":\"q1w2e3\", session eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sflKxw\n",
            "[main/WARN]: https://api.example.org/skin?user=Steve_77 said no to ivan@example.org\n",
            "[main/WARN]: java.net.UnknownHostException: play.example.org\n",
            "[main/WARN]: java.net.UnknownHostException: sessionserver.mojang.com\n",
            "[main/WARN]: 93.184.216.34:25565 is away, 127.0.0.1:4711 listens, mod 1.2.3.4 is new\n",
            "[main/ERROR]: mod-2.0.1.7.jar broke: org.example.Thing@1a2b3c4d\n",
            "[Server thread/INFO]: Steve_77 joined the game\n",
        );
        let out = clean(log, &["Steve_77".into()]);
        for private in ["Steve", "Иван", "Петров", "Мой дом", "Alex", "12345", "вторая строка", "mc.example", "play.example", "10.0.0.7", "abcdef", "3f2504", "q1w2e3", "eyJ", "ivan@", "93.184", "user="] {
            assert!(!out.contains(private), "{private} is left in\n{out}");
        }
        for useful in ["Setting user: <player>", "level.dat (denied)", "--version 1.21.1", "sessionserver.mojang.com", "127.0.0.1:4711", "mod-2.0.1.7.jar", "Thing@1a2b3c4d", "https://api.example.org/skin"] {
            assert!(out.contains(useful), "{useful} is lost in\n{out}");
        }
    }

    #[test]
    fn the_stacks_of_all_threads_do_not_push_out_the_log() {
        let log = "[main/INFO]: a\nFull thread dump OpenJDK\n\n\"Worker-1\" #7\n\tat a.B.c\n[main/WARN]: late\n\"Render thread\" #1\n\tat org.lwjgl.glfw.GLFW.glfwSwapBuffers\n\"Worker-2\" #8\n\tat d.E.f\nJNI global refs: 7\n[main/INFO]: b\n\tat kept.After\n";
        let out = undumped(log);
        for kept in ["INFO]: a", "Full thread dump", "Render thread", "glfwSwapBuffers", "late", "INFO]: b", "kept.After"] {
            assert!(out.contains(kept), "{kept}\n{out}");
        }
        assert!(!out.contains("Worker") && !out.contains("d.E.f") && !out.contains("a.B.c"), "{out}");
    }

    #[test]
    fn what_was_told_beside_the_log_leaves_with_it() {
        let note = Note::new("game", "Native", "упала").with(&"[main/INFO]: line\n".repeat(9000), "Steve_77").beside(format!("reason 5\nSteve_77 {}", "é".repeat(BESIDE)));
        let note = note.clean();
        assert!(note.log.contains("reason 5\n<player>"), "{}", &note.log[note.log.len() - 200..]);
        assert!(note.log.len() < LOG + BESIDE + 256, "{}", note.log.len());
    }

    #[test]
    fn a_long_log_keeps_its_fault() {
        let noise = "[main/INFO]: a line of the usual kind\n".repeat(9000);
        let log = format!("Loading Minecraft 1.21.1\n{noise}---- Minecraft Crash Report ----\nDescription: Ой\n{noise}the last line");
        let out = gist(&log);
        assert!(out.len() < LOG + 64, "{}", out.len());
        for part in ["Loading Minecraft 1.21.1", "Description: Ой", "the last line"] {
            assert!(out.contains(part));
        }
        assert_eq!(gist("short"), "short");
    }

    #[test]
    fn equal_faults_are_one_note() {
        let root = tempfile::tempdir().unwrap();
        let note = |n: u32| Note::new("install", "offline", format!("Нет связи, попытка {n}")).with("log", "Steve");
        keep(root.path(), note(1), 100);
        keep(root.path(), note(2), 200);
        keep(root.path(), Note::new("start", "final", "Другое"), 300);
        let mut kept: Vec<_> = notes(root.path()).iter().filter_map(|f| read(f)).collect();
        kept.sort_by_key(|k| k.waits);
        assert_eq!(kept.iter().map(|k| k.waits).collect::<Vec<_>>(), [1, 2]);
        assert_eq!(kept[1].note.message, "Нет связи, попытка 2");
        assert_eq!(kept[0].note.from, kept[1].note.from);
        assert!(!kept[0].note.system.is_empty());
        for n in 0..80u8 {
            keep(root.path(), Note::new("start", &format!("kind {}", char::from(b'a' + n % 26)), "x".repeat(n.into())), 400);
        }
        assert_eq!(notes(root.path()).len(), NOTES);
        fs::write(folder(root.path()).join("off"), b"").unwrap();
        let before = notes(root.path()).len();
        keep(root.path(), Note::new("start", "new", "new"), 500);
        assert_eq!(notes(root.path()).len(), before);
    }

    #[test]
    fn a_letter_to_the_support_carries_the_last_fault() {
        let root = tempfile::tempdir().unwrap();
        assert!(last(root.path(), 100).is_none());
        fs::create_dir_all(folder(root.path())).unwrap();
        // The switch stops the reports, not the letter the player writes.
        fs::write(folder(root.path()).join("off"), b"").unwrap();
        keep(root.path(), Note::new("game", "unknown", "Игра закрылась").with("Setting user: Steve\njava.lang.Error: no biome", "Steve"), 100);
        keep(root.path(), Note { mended: true, ..Note::new("game", "missingmods", "Докачали мод") }, 110);
        keep(root.path(), Note::new("install", "left", "Лаунчер закрыли"), 120);
        keep(root.path(), Note::new("page", "script", "x is undefined"), 130);
        let note = last(root.path(), 200).unwrap();
        assert_eq!(note.message, "Игра закрылась");
        assert!(note.log.contains("no biome") && !note.log.contains("Steve"), "{}", note.log);
        assert_eq!(note.from.len(), 16);
        assert!(notes(root.path()).is_empty());
        assert!(last(root.path(), 100 + 3 * 24 * 3600).is_none());
    }

    #[tokio::test]
    async fn notes_wait_for_the_site() {
        let root = tempfile::tempdir().unwrap();
        keep(root.path(), Note::new("start", "final", "Не запустилось").with("log", ""), 100);
        // Nothing answers here: the note stays.
        let nowhere = reqwest::Client::builder().proxy(reqwest::Proxy::all("http://127.0.0.1:9").unwrap()).build().unwrap();
        send(&nowhere, root.path(), 200).await;
        let file = notes(root.path()).remove(0);
        assert_eq!(read(&file).unwrap().waits, 1);
        // One the site has heard an hour ago and one it has not heard for two weeks.
        write(&file, &Kept { waits: 0, sent: 200, ..read(&file).unwrap() });
        send(&nowhere, root.path(), 300).await;
        assert!(file.exists());
        send(&nowhere, root.path(), 300 + OLD).await;
        assert!(!file.exists());
    }
}
