//! What a game that stopped left in its log, what the launcher can change before it
//! starts the game once more, and how a profile's Java is started.
use crate::findings::{self, LoaderFinding, ModRef};
#[cfg(desktop)]
use crate::memory::{promised_mb, total_memory_mb, Share, FROM_DISK, PLENTY};
use std::{
    fs,
    io::{self, Read, Seek, SeekFrom},
    path::{Path, PathBuf},
};

#[derive(Debug, PartialEq)]
pub enum Crash {
    /// Forge and NeoForge open their own loading window before the game, and some
    /// drivers and remote desktops refuse it.
    EarlyWindow,
    /// The game could not take the whole screen and lost its window over it.
    Fullscreen,
    /// Java does not start itself: a file of it is lost or damaged.
    BrokenJava,
    /// The driver offers no OpenGL the game can use.
    NoOpenGl,
    /// Vulkan itself has returned an error; the game can draw through OpenGL.
    Vulkan,
    /// A pack of textures has pictures too small for the smoothing of far ones: how much of it they bear.
    Mips(u8),
    /// The game filled its heap.
    OutOfMemory,
    /// The system had no room for the heap or for what the game takes beside it.
    NoRoom,
    /// A mod was built for a newer Java than the game runs on.
    NewerJava(u32),
    /// Mods the game would not start without.
    MissingMods(Vec<Claim>),
    /// Mods, or the loader and the game itself, in a version another mod does not accept.
    WrongMods(Vec<Claim>),
    /// Files of one mod, of which the loaders want a single one: its id and the files, when named.
    Duplicates(Vec<(String, Vec<String>)>),
    /// Mods that are not for this build as they are: the loader names the mod or its file.
    Misfits(Vec<Misfit>),
    /// The mods the log blames: "Name (id)" of a Forge or NeoForge crash report, or the
    /// bare id Fabric and Quilt give.
    Suspected(Vec<String>),
    /// The ids of the mods Forge or NeoForge could not load: the game stands before a list of
    /// errors that leads nowhere.
    Unloaded(Vec<String>),
    /// The game fell in native code: the library it fell in.
    Native(String),
    /// Another program has put a library of its own into the game, and the game fell in it.
    #[cfg_attr(not(windows), allow(dead_code))]
    Foreign { library: String, program: String },
    /// The window did not answer, and Windows or the player closed it.
    #[cfg_attr(not(windows), allow(dead_code))]
    Hung { loading: bool },
    /// Java fell before the game has said a word: no mod had been read yet.
    #[cfg_attr(not(windows), allow(dead_code))]
    NoWord,
    /// The log breaks off in the middle of ordinary work: something has closed the game.
    #[cfg_attr(not(windows), allow(dead_code))]
    Cut { early: bool },
    Unknown,
}

/// How the phone's side (Game.kt) begins to tell that Android closed the game for want of memory.
#[cfg(target_os = "android")]
pub const STARVED: &str = "Телефону не хватило памяти";
/// And how it begins when the phone has closed the game to save its charge or for the sake of another app.
pub const PUT_AWAY: &str = "Телефон закрыл игру сам";

/// A mod the launcher itself puts into a profile: a modpack must start without it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Ours {
    /// CustomSkinLoader, which shows the player's own skin.
    Skins,
    /// mcDev Client.
    Client,
}

/// What one mod asks of another.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Claim {
    /// The mod that is asked for.
    pub id: String,
    /// The mod that asks, by its id and by the name for the player.
    pub by: String,
    pub name: String,
    /// The version that is there; empty when the mod is missing.
    pub have: String,
    /// The versions that would do: `>=1.2 <2`, `*`.
    pub range: String,
}

impl Claim {
    /// The loader the mod is made for, when it asks for one this build does not have at all.
    pub fn foreign(&self) -> Option<&'static str> {
        match self.id.as_str() {
            _ if !self.have.is_empty() => None,
            "neoforge" => Some("NeoForge"),
            "forge" => Some("Forge"),
            "fabricloader" | "fabric-loader" => Some("Fabric"),
            "quilt_loader" => Some("Quilt"),
            _ => None,
        }
    }
}

/// A mod the loader does not take into this build.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Misfit {
    /// The id, or the name of the file when the loader gives no id.
    pub name: String,
    /// What is wrong with it, for the player: «это мод для Fabric».
    pub why: String,
}

/// So much of the end of a log is read for what stopped the game.
const TAIL: u64 = 1 << 20;

/// The last megabyte of a log as plain lines: enough for the error and what led to it.
pub fn tail(path: &Path) -> String {
    let Ok(mut file) = fs::File::open(path) else {
        return String::new();
    };
    let size = file.metadata().map(|m| m.len()).unwrap_or(0);
    let _ = file.seek(SeekFrom::Start(size.saturating_sub(TAIL)));
    let mut bytes = Vec::new();
    let _ = file.read_to_end(&mut bytes);
    crate::gamelog::plain(&bytes)
}

/// The first errors of a log that is longer than its tail, with their causes and the nearest calls:
/// a mod that broke while loading is named there, and thousands of lines about what it lacks follow.
pub fn earlier(path: &Path) -> String {
    let mut bytes = Vec::new();
    if let Ok(file) = fs::File::open(path) {
        let before = file.metadata().map_or(0, |m| m.len()).saturating_sub(TAIL);
        let _ = file.take(before.min(4 << 20)).read_to_end(&mut bytes);
    }
    let log = crate::gamelog::plain(&bytes);
    let (mut told, mut entry) = (Vec::new(), Vec::new());
    for line in log.lines().chain(["["]) {
        if line.starts_with('[') {
            if entry.iter().any(|l: &&str| l.starts_with("\tat ")) || entry.first().is_some_and(|l| l.contains("/FATAL]")) {
                let mut calls = 0;
                entry.retain(|l| {
                    calls = if l.starts_with("\tat ") { calls + 1 } else { 0 };
                    calls <= 3
                });
                told.extend(entry.iter().take(24).map(|l| l.chars().take(300).collect::<String>()));
                if told.len() > 60 {
                    break;
                }
            }
            entry.clear();
        }
        entry.push(line);
    }
    told.join("\n")
}

/// Minecraft that could not open its window says so in the log and closes with code 0,
/// as after an ordinary game.
pub fn windowless(log: &str) -> bool {
    log.contains("Failed to create window: ")
}

/// Forge and NeoForge that could not load a mod write a report of their own and stop before the
/// menu: their list of errors has no way on, and its window closes with code 0. The same with the
/// box they show when their early window does not open: it only offers a page to read.
pub fn halted(line: &str) -> bool {
    let line = line.trim_end();
    line.contains("Crash report saved to ") && line.ends_with("-fml.txt")
        // A Quilt of before its option to go without a window.
        || line.contains("/ERROR]: Crashed! The full crash report has been saved to ")
        || line.ends_with("/ERROR]: ERROR DISPLAY")
        // Later in the game the thread has another name.
        || line.split_once("[main/ERROR]: ").is_some_and(|(_, said)| FABRIC_WINDOW.contains(&said))
}

/// The headings of the window that a Fabric of before its option to go without one opens over an
/// error: its Messages.properties, and what it says of an error it has not caught.
const FABRIC_WINDOW: [&str; 7] = [
    "Incompatible mods found!",
    "A mod crashed on startup!",
    "Failed to start Minecraft!",
    "Minecraft has crashed!",
    "Error parsing dependency overrides!",
    "A critical error occurred",
    "Uncaught exception in thread \"main\"",
];

/// Fabric and Quilt write a mod error to the log and close instead of opening a window that waits for
/// the player: a phone cannot show it, and on a computer the launcher mends the build meanwhile.
pub const NO_WINDOW: [&str; 2] = ["-Dfabric.noGui=true", "-Dloader.noGui=true"];

/// The ids of the mods such a report blames.
fn unloaded_mods(log: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    let mut add = |id: &str| {
        let plain = !id.is_empty() && id.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-' | b'.'));
        if plain && !found.iter().any(|f| f == id) {
            found.push(id.to_owned());
        }
    };
    let list = |text: &str| -> Vec<String> {
        let inside = text.split_once('[').and_then(|(_, rest)| rest.split_once(']')).map_or("", |(inside, _)| inside);
        inside.split(',').map(|id| id.trim().to_owned()).collect()
    };
    for line in log.lines().map(str::trim) {
        // -- MOD somemod --   and in newer NeoForge   -- Mod loading issue for: somemod --
        if let Some(name) = line.strip_prefix("-- ").and_then(|rest| rest.strip_suffix(" --")) {
            if let Some(id) = name.strip_prefix("MOD ").or_else(|| name.strip_prefix("Mod loading issue for: ")) {
                add(id.trim());
            }
        // File C:\mods\some.jar constructed 0 mods: [], but had 1 mods specified: [somemod]
        } else if let Some((made, named)) = line.split_once(" constructed ").and_then(|(_, rest)| rest.split_once("but had ")) {
            let made = list(made);
            list(named).iter().filter(|id| !made.contains(id)).for_each(|id| add(id));
        }
    }
    found
}

/// Without the driver of the video card Windows offers only OpenGL 1.1: 26.x gets a window
/// there and stops at the first newer function, while it still prepares the graphics.
fn bare_driver(log: &str) -> bool {
    log.contains("not available in the current context was called") && log.contains("GlBackend.createDevice")
}

/// Minecraft of before 1.13 asks for its window twice: the second refusal is its end, whatever the
/// words of the old LWJGL are («Pixel format not accelerated», «Failed to choose pixel format»).
fn undrawn(log: &str) -> bool {
    let window = |said: &&str| said.lines().take(16).any(|line| line.contains("at org.lwjgl.opengl.Display.create("));
    log.split("org.lwjgl.LWJGLException: ").skip(1).filter(window).count() > 1
}

/// Whether a game of before 1.6 has fallen and stands with its own page about that: later ones close.
#[cfg(not(target_os = "android"))]
pub fn fallen_old(game: &Path, version: &str, since: std::time::SystemTime) -> bool {
    crate::made_for::numbers(version) < vec![1, 6, 0]
        && fs::read_dir(game.join("crash-reports")).into_iter().flatten().flatten().any(|f| {
            f.file_name().to_string_lossy().starts_with("crash-") && f.metadata().and_then(|m| m.modified()).is_ok_and(|at| at >= since)
        })
}

/// Whether Java closed before the game because a file of its own is lost, empty or cannot be
/// loaded. The words are those of Java 8, 17, 21 and 25 with each such file taken away in turn.
fn broken_java(log: &str) -> bool {
    // The game has begun: what follows is not about Java's own files.
    if log.len() > 8192 {
        return false;
    }
    let unborn = log.contains("Error occurred during initialization of VM");
    log.lines().map(str::trim).any(|l| {
        l == "Error: could not find java.dll"
            || l.starts_with("Error: Could not find Java SE Runtime Environment")
            || l.starts_with("Error: missing `server' JVM")
            || l.starts_with("Error: could not open `") && l.ends_with("jvm.cfg'")
            || (l.starts_with("Error: loading: ") || l.starts_with("Error: Failed to load ")) && l.ends_with("jvm.dll")
            || unborn
                && (l.starts_with("Unable to load ")
                    || l.starts_with("Failed setting boot class path")
                    || l.contains("NoClassDefFoundError: java/lang/Object")
                    || l.contains("error in opening JAR file") && l.ends_with("rt.jar"))
    })
}

pub fn diagnose(log: &str) -> Crash {
    if broken_java(log) {
        return Crash::BrokenJava;
    }
    // The window the loader shows while it works did not open. NeoForge leaves only the text of
    // its message in the log, Forge may leave only a stack. Before 1.13 the window belongs to the
    // game, and a driver may not give it back to it when the loading is over.
    if log.contains("ERROR DISPLAY")
        || log.contains("SplashProgress has detected a error")
        || log.contains("fmlearlydisplay") && (log.contains("primary monitor") || log.contains("Failed to initialize graphics window"))
    {
        return Crash::EarlyWindow;
    }
    // Before 1.13 the window is taken down first and made anew for the whole screen: when that fails
    // the game goes on without one, and the first mod to ask about it gets the blame.
    if log.contains("Couldn't toggle fullscreen")
        && ["of uncreated window", "No OpenGL context found", "Display must be created", "Display not created"].iter().any(|w| log.contains(w))
    {
        return Crash::Fullscreen;
    }
    // Java's own words about the system's memory: a larger heap would only make it worse.
    if [
        "Could not reserve enough space",
        "insufficient memory for the Java Runtime Environment",
        "Native memory allocation (",
        "unable to create native thread",
        // The file on the disk that was to hold the heap.
        "disk space for Java heap",
        "create file for Heap",
        "mapping Java heap",
    ]
    .iter()
    .any(|w| log.contains(w))
    {
        return Crash::NoRoom;
    }
    if log.contains("java.lang.OutOfMemoryError") {
        return Crash::OutOfMemory;
    }
    if let Some(java) = newer_java(log) {
        return Crash::NewerJava(java);
    }
    let said = findings::loader_findings(log);
    let (missing, wrong): (Vec<_>, Vec<_>) = claims(&said).into_iter().partition(|c| c.have.is_empty() && !findings::is_platform_id(&c.id));
    if !missing.is_empty() {
        return Crash::MissingMods(missing);
    }
    if !wrong.is_empty() {
        return Crash::WrongMods(wrong);
    }
    let doubled: Vec<_> = said.iter().filter_map(|f| match f {
        LoaderFinding::Duplicate { id, files } => Some((id.clone(), files.clone())),
        _ => None,
    }).collect();
    if !doubled.is_empty() {
        return Crash::Duplicates(doubled);
    }
    if log.contains("Module optifine reads another module named optifine") {
        return Crash::Duplicates(vec![("optifine".to_owned(), Vec::new())]);
    }
    let mut odd = misfits(&said);
    odd.extend(optifine_refused(log).map(|why| Misfit { name: "optifine".to_owned(), why: why.to_owned() }));
    if !odd.is_empty() {
        return Crash::Misfits(odd);
    }
    if log.contains("WGL: The driver does not appear to support OpenGL")
        || log.contains("GLFW error 65543")
        || log.contains("GLFW error 65542")
        || windowless(log)
        || bare_driver(log)
        || undrawn(log)
    {
        return Crash::NoOpenGl;
    }
    // A phone gives one window at a time: after a Vulkan that does not suit it the game may be left without the second.
    let lone = log.contains("Failed to create backend Vulkan") && log.contains("Could not fetch native window");
    if lone || log.lines().any(|line| line.contains("VK_ERROR_") && (line.contains("Exception") || line.contains("ERROR]"))) {
        return Crash::Vulkan;
    }
    if log.lines().any(halted) {
        let unloaded = unloaded_mods(log);
        if !unloaded.is_empty() {
            return Crash::Unloaded(unloaded);
        }
    }
    if let Some(library) = lost_library(log) {
        return Crash::MissingMods(vec![library]);
    }
    let mut suspected = suspected_mods(&said);
    if suspected.is_empty() {
        suspected = if unmade_entry(log) { broken_mixins(&said) } else { failed_mods(&said) };
    }
    if !suspected.is_empty() {
        return Crash::Suspected(suspected);
    }
    if let Some(most) = small_textures(log) {
        return Crash::Mips(most);
    }
    fallen_in(log).map_or(Crash::Unknown, Crash::Native)
}

/// Java's report of a fall in native code that this start has left in the folder of the game:
/// its head and the thread it fell in. The rest tells about the computer and holds the command
/// line with the key of the player, so it is not taken.
pub fn native_report(game: &Path, since: std::time::SystemTime) -> String {
    let fresh = |f: &fs::DirEntry| f.metadata().and_then(|m| m.modified()).ok().filter(|at| *at >= since);
    let newest = fs::read_dir(game)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|f| {
            let name = f.file_name().to_string_lossy().into_owned();
            name.starts_with("hs_err_pid") && name.ends_with(".log")
        })
        .filter_map(|f| Some((fresh(&f)?, f.path())))
        .max();
    let Some(bytes) = newest.and_then(|(_, path)| fs::read(path).ok()) else {
        return String::new();
    };
    let text = String::from_utf8_lossy(&bytes);
    let mut out: String = text.lines().take_while(|l| l.starts_with('#') || l.is_empty()).filter(|l| l.len() > 1).map(|l| format!("{l}\n")).collect();
    if let Some((_, thread)) = text.split_once("T H R E A D") {
        let told = thread.lines().skip(1).take_while(|l| !l.starts_with("---------------") && !l.starts_with("Register") && !l.starts_with("Top of Stack"));
        out.extend(told.filter(|l| !l.is_empty()).take(90).map(|l| l.chars().take(240).collect::<String>() + "\n"));
    }
    // Whose the library is, its folder tells.
    if let Some(library) = fallen_in(&out) {
        out.extend(text.lines().find(|l| l.starts_with("0x") && l.to_lowercase().ends_with(&format!("\\{}", library.to_lowercase()))).map(|l| format!("{}\n", l.trim_end())));
    }
    out
}

/// The library named by «# Problematic frame:» of Java's report or of the log.
fn fallen_in(text: &str) -> Option<String> {
    let at = text.rfind("# Problematic frame:")?;
    // «# C  [libutils.so+0xff24]  …»; a place inside compiled Java names no library.
    let frame = text[at..].lines().nth(1)?.strip_prefix("# ").filter(|l| l.starts_with("C ") || l.starts_with("V "))?;
    let name = frame.split_once('[')?.1.split(['+', ']']).next()?.trim();
    (!name.is_empty()).then(|| name.to_owned())
}

/// The ids of the mods without which the game may start: those the log blames and those
/// that ask for what is not there.
pub fn culprits(log: &str) -> Vec<String> {
    let said = findings::loader_findings(log);
    let mut ids: Vec<String> = claims(&said).into_iter().map(|c| c.by).collect();
    ids.extend(misfits(&said).into_iter().map(|m| m.name));
    if log.lines().any(halted) {
        ids.extend(unloaded_mods(log));
    }
    ids.extend(suspected_mods(&said).iter().map(|name| bare_id(name).to_owned()));
    ids.extend(failed_mods(&said));
    let mut seen = std::collections::HashSet::new();
    ids.retain(|id| !id.is_empty() && seen.insert(id.clone()));
    ids
}

/// The launcher's own mod that stopped the game: named by the loader, or standing at the top
/// of the trace the game ended with.
pub fn ours(log: &str) -> Option<Ours> {
    let blamed = culprits(log);
    let named = blamed.iter().find_map(|id| match id.as_str() {
        "customskinloader" => Some(Ours::Skins),
        "mcdevclient" | "forumclient" => Some(Ours::Client),
        _ => None,
    });
    if named.is_some() {
        return named;
    }
    // A class of theirs that another one waits for did not come: with Forge that is told by a stack alone.
    // Where the loader has refused other mods, theirs is missing for that very reason.
    let lost = if blamed.is_empty() { findings::lost_links(log) } else { Vec::new() };
    if lost.iter().any(|class| class.starts_with("customskinloader/")) {
        return Some(Ours::Skins);
    }
    if lost.iter().any(|class| class.starts_with("su/mcdev/client/") || class.starts_with("ru/forumminecraft/client/")) {
        return Some(Ours::Client);
    }
    // Mods write traces of what they go on after: only the one the game ended with counts.
    let last = ["---- Minecraft Crash Report ----", "Minecraft has crashed!", "Exception in thread "]
        .iter()
        .find_map(|w| log.rfind(w))?;
    let mut depth = 0;
    for line in log[last..].lines().take(600) {
        if line.starts_with("A detailed walkthrough of the error") {
            break;
        }
        let Some(frame) = line.trim_start().strip_prefix("at ") else {
            depth = 0;
            continue;
        };
        depth += 1;
        // The class and the method; the file of the mod and the mixins of others follow them.
        let place = frame.split('(').next().unwrap_or(frame);
        if depth > 5 {
            continue;
        }
        if place.contains("customskinloader.") || place.contains("$customskinloader$") {
            return Some(Ours::Skins);
        }
        // Before 2.7.0 the mod had the names of Forum Client.
        if ["su.mcdev.client.", "$mcdevclient$", "ru.forumminecraft.client.", "$forumclient$"].iter().any(|own| place.contains(own)) {
            return Some(Ours::Client);
        }
    }
    None
}

/// The module Java could not find for another one while Forge put the files of the mods together, both by
/// name. The game has not begun then, so nothing in the log blames a mod.
pub fn unlinked(log: &str) -> Option<(String, String)> {
    let said = log.lines().rev().find_map(|line| line.split_once("java.lang.module.FindException: Module "))?.1;
    let (lost, by) = said.split_once(" not found, required by ")?;
    let name = |s: &str| s.chars().take_while(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | '$')).take(120).collect::<String>();
    let (lost, by) = (name(lost), name(by));
    (!lost.is_empty() && !by.is_empty()).then_some((lost, by))
}

/// Whether the game fell before its first line because the files of the mods do not go together: one more
/// mod beside them, or one less, may be all there is to it.
pub fn disjoint(log: &str) -> bool {
    ["java.lang.module.FindException", "java.lang.module.ResolutionException", "java.lang.LayerInstantiationException"].iter().any(|w| log.contains(w))
}

/// Whether Java met a file that is cut short, is not the archive it should be or is not
/// there. Some mods say such words of a file of their own and go on, so this is only a
/// reason to check the files.
pub fn damaged(log: &str) -> bool {
    [
        "java.util.zip.ZipException",
        "java.util.zip.DataFormatException",
        "zip END header not found",
        "error in opening zip file",
        "invalid LOC header",
        "invalid CEN header",
        "Unexpected end of ZLIB input stream",
        "Invalid or corrupt jarfile",
        "Could not find or load main class",
        "Error occurred during initialization of boot layer",
        "Truncated class file",
        "java.nio.file.NoSuchFileException",
        // Forge that was not installed to the end.
        "Invalid paths argument, contained no existing paths",
        "Failed to find Minecraft resource version",
        "Cannot find launch target fmlclient",
        "Could not find net/minecraft/client/Minecraft.class in classloader",
    ]
    .iter()
    .any(|w| log.contains(w))
        // Forge without the game itself: a file of it is not there.
        || log.contains("Mod ID: 'minecraft'") && log.lines().any(|l| l.contains("Mod ID: 'minecraft'") && l.contains("'[MISSING]'"))
}

/// The settings that stopped the game: a file the log names, one full of zeros after a power cut,
/// or one the game was cut off in the middle of writing. Mods write such a file anew and do not
/// start with a torn one; many of them say nothing of it, so zeros are looked for after any fall.
pub fn torn_settings(game: &Path, log: &str) -> Vec<PathBuf> {
    const READERS: [&str; 6] = ["ParsingException", "JsonSyntaxException", "MalformedJsonException", "JsonParseException", "JsonIOException", "TomlException"];
    // Forge: "Failed loading config file create-client.toml of type CLIENT for modid create".
    let named: Vec<String> = log
        .lines()
        .filter_map(|line| line.split_once("Failed loading config file ")?.1.split_once(" of type "))
        .map(|(name, _)| name.replace('\\', "/"))
        .collect();
    // The settings of the loader itself fall before it can name them.
    let loaders = log.contains("ParsingException") && log.contains("fml.loading.FMLConfig");
    let spoken = !named.is_empty() || READERS.iter().any(|w| log.contains(w));
    let mut dirs = vec![game.join("config")];
    // Forge keeps the settings of a server beside its world.
    dirs.extend(fs::read_dir(game.join("saves")).into_iter().flatten().flatten().map(|world| world.path().join("serverconfig")));
    let (mut found, mut seen) = (Vec::new(), 0);
    while let Some(dir) = dirs.pop() {
        for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
            seen += 1;
            if seen > 20_000 {
                return found;
            }
            let Ok(kind) = entry.file_type() else { continue };
            let path = entry.path();
            if kind.is_dir() {
                dirs.push(path);
            } else if kind.is_file() {
                let slashed = path.to_string_lossy().replace('\\', "/");
                let told = named.iter().any(|name| slashed.ends_with(&format!("/{name}")));
                if told || loaders && slashed.ends_with("/config/fml.toml") || cut_short(&path, spoken) {
                    found.push(path);
                }
            }
        }
    }
    found
}

/// Whether a file of settings ends before its end: a power cut leaves zeros in it, a game that was
/// closed at that moment leaves JSON without its last bracket. The second has odd but whole files
/// beside it, and counts when the log speaks of settings it could not read.
fn cut_short(path: &Path, spoken: bool) -> bool {
    let kind = path.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    if !matches!(kind.as_str(), "json" | "json5" | "jsonc" | "toml" | "cfg" | "conf" | "properties" | "yml" | "yaml") {
        return false;
    }
    if crate::install::blank(path) {
        return true;
    }
    if !spoken || !kind.starts_with("json") || fs::metadata(path).map_or(true, |m| m.len() > 4 << 20) {
        return false;
    }
    let Ok(text) = fs::read(path) else { return false };
    let text = String::from_utf8_lossy(&text);
    let text = text.trim_start_matches('\u{feff}').trim();
    let last = text.lines().last().unwrap_or_default();
    text.starts_with(['{', '[']) && !text.ends_with(['}', ']']) && !last.contains("//") && !last.ends_with("*/")
}

/// Takes away what a loader has made for itself beside the game, the game and the mods in the names
/// it works with, when a file of it was cut short: the loader believes such a file for ever and falls
/// over it at every start. It makes all of it anew.
pub fn drop_torn_caches(game: &Path) -> io::Result<bool> {
    let mut dropped = false;
    for cache in [".fabric", ".cache/quilt_loader", "mods/.connector"] {
        let root = game.join(cache);
        let (mut dirs, mut torn) = (vec![root.clone()], false);
        while let Some(dir) = dirs.pop().filter(|_| !torn) {
            for entry in fs::read_dir(dir).into_iter().flatten().flatten() {
                let path = entry.path();
                if entry.file_type()?.is_dir() {
                    dirs.push(path);
                } else if path.extension().is_some_and(|e| e == "jar" || e == "zip") && !crate::install::sound(&path) {
                    torn = true;
                }
            }
        }
        if torn {
            fs::remove_dir_all(root)?;
            dropped = true;
        }
    }
    Ok(dropped)
}

/// What stands in the way of a loader by its name, its shape or a cut in it; tells what was done
/// about it.
pub fn tidy(game: &Path, log: &str) -> io::Result<Option<&'static str>> {
    let mods = game.join("mods");
    if damaged(log) && drop_torn_caches(game)? {
        return Ok(Some("Загрузчик модов наткнулся на свой повреждённый файл — убрали его и запускаем ещё раз"));
    }
    if log.contains("Invalid module name: ''") && name_for_forge(&mods)? > 0 {
        return Ok(Some("Имя файла мода не подошло загрузчику — переименовали и запускаем ещё раз"));
    }
    if log.contains("appear to be extracted jar files") || log.contains("Extracted mod jars found") {
        let mut moved = false;
        for entry in fs::read_dir(&mods)?.flatten() {
            let dir = entry.path();
            if entry.file_type()?.is_dir() && ["META-INF/mods.toml", "META-INF/neoforge.mods.toml", "META-INF/MANIFEST.MF", "mcmod.info"].iter().any(|f| dir.join(f).is_file()) {
                let beside = game.join("mods-unpacked");
                fs::create_dir_all(&beside)?;
                let to = (0..99).map(|n| beside.join(format!("{}{}", entry.file_name().to_string_lossy(), if n == 0 { String::new() } else { format!("-{n}") }))).find(|to| !to.exists());
                if let Some(to) = to {
                    fs::rename(dir, to)?;
                    moved = true;
                }
            }
        }
        return Ok(moved.then_some("В папке модов лежал распакованный мод — убрали его и запускаем ещё раз"));
    }
    Ok(None)
}

/// Forge makes the name of a mod's module out of the Latin letters of its file's name and does not
/// start when there is none: such a file gets a name that has them.
pub fn name_for_forge(mods: &Path) -> io::Result<usize> {
    let mut named = 0;
    for entry in fs::read_dir(mods)?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(stem) = name.strip_suffix(".jar").filter(|_| entry.path().is_file()) else { continue };
        if !stem.chars().any(|c| c.is_ascii_alphabetic()) {
            let mark = format!("{:x}", md5::compute(name.as_bytes()));
            fs::rename(entry.path(), mods.join(format!("mod{}-{name}", &mark[..8])))?;
            named += 1;
        }
    }
    Ok(named)
}

/// What a log says where OptiFine does not fit the loader or the game; the lines are those of
/// HMCL's CrashReportAnalyzer (GPL-3.0).
fn optifine_refused(log: &str) -> Option<&'static str> {
    if log.contains("Invalid Services found OptiFine") {
        return Some("OptiFine не работает с NeoForge");
    }
    let told = [
        "'java.lang.Class sun.misc.Unsafe.defineAnonymousClass(java.lang.Class, byte[], java.lang.Object[])'",
        "'void net.minecraft.client.renderer.texture.SpriteContents.<init>(net.minecraft.resources.ResourceLocation, ",
        "'void net.minecraftforge.client.gui.overlay.ForgeGui.renderSelectedItemName(net.minecraft.client.gui.GuiGraphics, int)'",
        "'java.lang.String com.mojang.blaze3d.systems.RenderSystem.getBackendDescription()'",
        "'net.minecraft.network.chat.FormattedText net.minecraft.client.gui.Font.ellipsize(net.minecraft.network.chat.FormattedText, int)'",
        "net.minecraft.world.server.ChunkManager$ProxyTicketManager.shouldForceTicks(J)Z",
        "TRANSFORMER/net.optifine/net.optifine.reflect.Reflector.<clinit>(Reflector.java",
    ];
    let named = log.contains("optifine") || log.contains("OptiFine");
    (named && told.iter().any(|w| log.contains(w))).then_some("эта версия OptiFine не подходит к загрузчику сборки")
}

/// Whether Java refused the launcher's helper (game.rs, helper) and closed before the game.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn helper_refused(log: &str) -> bool {
    ["processing of -javaagent failed", "Error opening zip file or JAR manifest missing", "agent library failed", "Could not find agent library"]
        .iter()
        .any(|w| log.contains(w))
}

/// The mods a crash report suspects, by their names and ids. Not Enough Crashes writes that line
/// itself and finds its own hook in every trace.
fn suspected_mods(said: &[LoaderFinding]) -> Vec<String> {
    said.iter()
        .filter_map(|f| match f {
            LoaderFinding::Suspected { by } if by.id != "notenoughcrashes" => Some(named(by)),
            _ => None,
        })
        .collect()
}

/// "Oculus (oculus)", or the id alone when the loader gives no name.
fn named(of: &ModRef) -> String {
    if of.name == of.id { of.id.clone() } else { format!("{} ({})", of.name, of.id) }
}

/// "class file version 65.0" is Java 21: class files count from Java 1.0 at 45.
fn newer_java(log: &str) -> Option<u32> {
    let at = log.find("UnsupportedClassVersionError")?;
    let rest = &log[at..];
    let rest = &rest[rest.find("class file version ")? + "class file version ".len()..];
    let digits: String = rest.chars().take_while(char::is_ascii_digit).collect();
    digits.parse::<u32>().ok().filter(|&v| v > 44).map(|v| v - 44)
}

/// The id in "Sodium (sodium)", or the word itself when the loader gives no name.
pub fn bare_id(name: &str) -> &str {
    let name = name.trim();
    match name.rsplit_once('(').and_then(|(_, id)| id.split_once(')')) {
        Some((id, _)) => id.trim(),
        None => name.strip_prefix("mod ").unwrap_or(name),
    }
}

/// What the loader says the mods ask for in vain.
fn claims(said: &[LoaderFinding]) -> Vec<Claim> {
    let mut found: Vec<Claim> = said
        .iter()
        .filter_map(|f| match f {
            LoaderFinding::Requires { by, dep, range, present } => Some(Claim {
                id: dep.id.clone(),
                by: by.id.clone(),
                name: by.name.clone(),
                have: present.clone().unwrap_or_default(),
                range: range.clone(),
            }),
            _ => None,
        })
        .collect();
    found.sort();
    found.dedup();
    found
}

/// The mods the loader does not take into this build at all.
fn misfits(said: &[LoaderFinding]) -> Vec<Misfit> {
    let mut found: Vec<Misfit> = Vec::new();
    let mut add = |name: &str, why: String| {
        if !name.is_empty() && !found.iter().any(|m| m.name == name) {
            found.push(Misfit { name: name.to_owned(), why });
        }
    };
    for finding in said {
        match finding {
            LoaderFinding::WrongLoader { file, loader } => add(file, format!("это мод для {}", if loader == "forge" { "Forge".to_owned() } else { loader[..1].to_uppercase() + &loader[1..] })),
            LoaderFinding::WrongGame { file } => add(file, "это мод для другой версии Minecraft".to_owned()),
            LoaderFinding::Incompatible { by, other, .. } => add(&other.id, format!("не работает вместе с «{}»", by.name)),
            // The loader's own module stays, and the other one goes; of two mods it is the second.
            LoaderFinding::PackageClash { a, b, .. } => {
                let (goes, stays) = if findings::is_platform_module(b) { (a, b) } else { (b, a) };
                if !findings::is_platform_module(goes) {
                    add(goes, format!("несёт в себе то же, что и «{stays}»"));
                }
            }
            _ => {}
        }
    }
    found
}

/// What stands under the line with these words: the frames and the causes of one failure.
fn chain<'a>(log: &'a str, head: &'a str) -> impl Iterator<Item = &'a str> {
    let under = log.lines().skip_while(move |line| !line.contains(head)).skip(1).map(str::trim_start);
    under.take_while(|line| ["at ", "...", "Caused by:", "Suppressed:"].iter().any(|part| line.starts_with(part)))
}

/// Whether the class of the entry the loader names could not even be made: the mixins of another mod
/// have stopped that, and the first mod to start is innocent. The frames tell whose they are.
fn unmade_entry(log: &str) -> bool {
    chain(log, "Could not execute entrypoint stage").any(|line| line.contains("Mixin transformation of ") && line.ends_with(" failed"))
}

/// Of the mods the loader names, those whose own mixins have failed.
fn broken_mixins(said: &[LoaderFinding]) -> Vec<String> {
    said.iter().filter_map(|f| if let LoaderFinding::MixinFailed { by } = f { Some(by.id.clone()) } else { None }).collect()
}

/// Libraries that mods call without asking for them in their description, so that the loader lets the
/// game begin without them: how their classes start, and their ids for Fabric and for Forge.
const LIBRARIES: [(&str, &str, &str); 16] = [
    ("net/fabricmc/fabric/", "fabric-api", ""),
    ("me/shedaniel/clothconfig2/", "cloth-config", "cloth_config"),
    ("me/shedaniel/autoconfig/", "cloth-config", "cloth_config"),
    ("me/shedaniel/architectury/", "architectury", "architectury"),
    ("dev/architectury/", "architectury", "architectury"),
    ("software/bernie/geckolib3/", "geckolib3", "geckolib3"),
    ("software/bernie/geckolib/", "geckolib", "geckolib"),
    ("com/terraformersmc/modmenu/", "modmenu", ""),
    ("kotlin/", "fabric-language-kotlin", "kotlinforforge"),
    ("dev/isxander/yacl3/", "yet_another_config_lib_v3", "yet_another_config_lib_v3"),
    ("top/theillusivec4/curios/", "", "curios"),
    ("dev/emi/trinkets/", "trinkets", ""),
    ("vazkii/patchouli/", "patchouli", "patchouli"),
    ("com/simibubi/create/", "create", "create"),
    ("fuzs/puzzleslib/", "puzzleslib", "puzzleslib"),
    ("eu/midnightdust/lib/", "midnightlib", "midnightlib"),
];

/// The library whose class the game fell without. One that is there in another version is not it.
fn lost_library(log: &str) -> Option<Claim> {
    let fabric = log.contains("fabricmc.loader.") || log.contains("quiltmc.loader.");
    let links = findings::lost_links(log);
    let id = links.iter().find_map(|class| LIBRARIES.iter().find(|(starts, ..)| class.starts_with(starts)).map(|(_, on_fabric, on_forge)| if fabric { *on_fabric } else { *on_forge }))?;
    let listed = [format!("- {id} "), format!("|{id} ")];
    if id.is_empty() || listed.iter().any(|entry| log.contains(entry.as_str())) {
        return None;
    }
    let by = findings::frame_culprits(log).into_iter().find_map(|c| if let findings::FrameCulprit::Mixin(id) = c { Some(id) } else { None });
    let by = by.or_else(|| failed_mods(&findings::loader_findings(log)).into_iter().next()).unwrap_or_default();
    Some(Claim { id: id.to_owned(), name: by.clone(), by, have: String::new(), range: "*".to_owned() })
}

pub const OTHER_GAME: &str = "это мод для другой версии Minecraft";

/// Why a mod could not go on, when its last words tell: it was made for another version of the game or
/// for a newer Java.
pub fn unsuited(log: &str) -> Option<String> {
    if let Some(java) = newer_java(log) {
        return Some(format!("собран для Java {java}, а эта версия игры запускается на более старой"));
    }
    findings::lost_links(log).iter().any(|class| class.starts_with("net/minecraft/") || class.starts_with("com/mojang/blaze3d/")).then(|| OTHER_GAME.to_owned())
}

/// How many levels of the smoothing of far textures the smallest one bears. Forge and NeoForge keep to the
/// number of the settings where the game itself would lower it, and from 26.1 such a texture is its end.
fn small_textures(log: &str) -> Option<u8> {
    let said = log.rsplit_once("mipLevels must be at most ")?.1;
    let (levels, rest) = said.split_once(' ')?;
    // The game counts the picture itself as a level.
    rest.starts_with("for a texture of ").then(|| levels.parse::<u8>().ok()?.checked_sub(1)).flatten()
}

/// Whether the game fell while it was drawing through Vulkan: the end may lie in a file of Windows,
/// but the calls that led there tell.
fn through_vulkan(report: &str) -> bool {
    report.lines().any(|line| line.to_ascii_lowercase().starts_with("j ") && line.contains("org.lwjgl.vulkan."))
}

/// The mods whose start a phone has stopped for their native part: it is built for the processors or
/// for the C library of computers, and no other release of the mod would do there.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn for_computers(log: &str) -> Vec<String> {
    let foreign = |line: &str| {
        line.contains("UnsatisfiedLinkError")
            && ["instead of EM_AARCH64", "library \"libc.so.6\" not found", "library \"libm.so.6\" not found", "library \"libstdc++.so.6\" not found", "library \"libpthread.so.0\" not found", "library \"ld-linux"]
                .iter()
                .any(|part| line.contains(part))
    };
    match chain(log, "Could not execute entrypoint stage").any(foreign) {
        true => failed_mods(&findings::loader_findings(log)),
        false => Vec::new(),
    }
}

/// A mod another one does not run beside, by their ids.
#[derive(Debug, PartialEq, Eq)]
pub struct Refusal {
    pub refused: String,
    pub by: String,
    /// The versions of the refused one that would do: None for none at all, empty when it is not told.
    pub instead: Option<String>,
}

pub fn refusals(log: &str) -> Vec<Refusal> {
    let said = findings::loader_findings(log);
    said.into_iter().filter_map(|f| if let LoaderFinding::Incompatible { by, other, instead } = f { Some(Refusal { refused: other.id, by: by.id, instead }) } else { None }).collect()
}

/// The mods whose own code stopped the start, by id. A mixin that is only passed over is a
/// warning, and the game goes on after it.
fn failed_mods(said: &[LoaderFinding]) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for finding in said {
        if let LoaderFinding::FailedToLoad { by } | LoaderFinding::MixinFailed { by } = finding {
            if !found.contains(&by.id) {
                found.push(by.id.clone());
            }
        }
    }
    found
}

impl Crash {
    /// A crash the log does not explain may be explained by the report of the native code.
    pub fn or_native(self, report: &str) -> Self {
        match (self, fallen_in(report)) {
            (Crash::Unknown | Crash::Native(_), Some(_)) if through_vulkan(report) => Crash::Vulkan,
            (Crash::Unknown, Some(library)) => Crash::Native(library),
            (crash, _) => crash,
        }
    }
    /// What to tell the player of a fall without a name of its own: what the log says of it, when it does.
    pub fn told(&self, code: &str, log: &str) -> String {
        match (self, unlinked(log)) {
            (Crash::Unknown, Some((lost, by))) => format!(
                "Моды этой сборки не собрались вместе: библиотеке {by} нужна {lost}, а её нет ни в одном моде. Обычно её приносит мод, который удалили, отключили или обновили: проверьте его в «Файлах профиля»."
            ),
            _ => self.explain(code),
        }
    }
    /// What to tell the player when the launcher could not fix the crash itself.
    pub fn explain(&self, code: &str) -> String {
        match self {
            Crash::EarlyWindow => "Окно загрузки Forge не открылось даже после исправления. Обновите видеодрайвер.".to_owned(),
            Crash::Fullscreen => "Игра не смогла открыться на полный экран. Обновите видеодрайвер или включите полный экран клавишей F11 уже в игре.".to_owned(),
            Crash::BrokenJava => format!(
                "Java, на которой работает игра, не запускается ({code}): её файлы удаляет или держит другая программа, чаще всего антивирус. Лаунчер уже вернул их на место, но это не помогло. Добавьте папку лаунчера в исключения антивируса и запустите игру ещё раз."
            ),
            Crash::Mips(most) => format!("Игра упала на пакете ресурсов с очень мелкими текстурами. Поставьте в её настройках графики «Уровни детализации» не выше {most} или уберите этот пакет."),
            Crash::Vulkan => "Vulkan не справился с этой видеокартой. Обновите её драйвер или выберите OpenGL в настройках графики игры.".to_owned(),
            Crash::NoOpenGl => "Видеодрайвер не поддерживает OpenGL, без которого Minecraft не запускается. Обновите драйвер видеокарты; через удалённый рабочий стол игра обычно не работает.".to_owned(),
            Crash::OutOfMemory => "Игре не хватило памяти даже после увеличения: сборке нужно больше, чем у неё есть. Дайте ей больше памяти или отключите часть модов в «Файлах профиля».".to_owned(),
            #[cfg(windows)]
            Crash::NoRoom if promised_mb().is_some_and(|(_, paging)| paging < 2048) => "Системе не хватило памяти для игры: файл подкачки Windows выключен или слишком мал.".to_owned(),
            Crash::NoRoom => "Системе не хватило памяти для игры. Закройте браузер и другие программы и запустите игру ещё раз.".to_owned(),
            Crash::NewerJava(java) => format!(
                "Один из модов собран для Java {java}, а эта версия Minecraft запускается на более старой Java. Обновите или отключите этот мод в «Файлах профиля»."
            ),
            Crash::MissingMods(list) => {
                let names: Vec<String> = list
                    .iter()
                    .take(6)
                    .map(|c| if c.name.is_empty() { c.id.clone() } else { format!("{} (нужен для {})", c.id, c.name) })
                    .collect();
                format!(
                    "Не хватает модов: {}. Установите их из каталога или отключите зависящие моды в «Файлах профиля».",
                    names.join(", ")
                )
            }
            Crash::WrongMods(list) => {
                let names: Vec<String> = list
                    .iter()
                    .take(4)
                    .map(|c| match c.id.as_str() {
                        "minecraft" => format!("«{}» сделан для другой версии Minecraft", c.name),
                        _ if c.foreign().is_some() => format!("«{}» сделан для {}", c.name, c.foreign().unwrap_or_default()),
                        id => format!("«{}» не подходит {id} {}", c.name, c.have).trim_end().to_owned(),
                    })
                    .collect();
                format!(
                    "Версии модов не подходят друг другу: {}. Обновите эти моды или отключите лишний в «Файлах профиля».",
                    names.join(", ")
                )
            }
            Crash::Duplicates(list) => format!(
                "Один мод лежит в сборке несколькими файлами: {}. Оставьте один из них в «Файлах профиля».",
                list.iter().take(3).map(|(id, files)| if files.is_empty() { id.clone() } else { files.join(" и ") }).collect::<Vec<_>>().join(", ")
            ),
            Crash::Misfits(list) => format!(
                "Сборке не подходит часть модов: {}. Отключите или замените их в «Файлах профиля».",
                list.iter().take(4).map(|m| format!("«{}» ({})", m.name, m.why)).collect::<Vec<_>>().join(", ")
            ),
            Crash::Suspected(mods) => {
                let names: Vec<String> = mods.iter().take(3).map(|m| format!("«{m}»")).collect();
                let (where_, them) = if mods.len() == 1 { ("моде", "его") } else { ("модах", "их") };
                format!(
                    "Игра упала в {where_} {}. Отключите или обновите {them} в «Файлах профиля».",
                    names.join(", ")
                )
            }
            Crash::Unloaded(mods) => {
                let names: Vec<String> = mods.iter().take(3).map(|m| format!("«{m}»")).collect();
                let (word, them, went) = if mods.len() == 1 { ("Мод", "него", "не загрузился") } else { ("Моды", "них", "не загрузились") };
                format!(
                    "{word} {} {went}: в этой версии игры и загрузчика так бывает из-за ошибки автора мода. Запустите игру без {them}.",
                    names.join(", ")
                )
            }
            Crash::Native(library) => {
                let cause = if draws(library) {
                    if cfg!(target_os = "android") {
                        "в видеодрайвере телефона. Отключите шейдеры и уменьшите дальность прорисовки"
                    } else if cfg!(target_os = "macos") {
                        "в видеодрайвере. Он приходит вместе с macOS: поставьте обновления системы, а пока отключите шейдеры"
                    } else {
                        "в видеодрайвере. Обновите драйвер видеокарты с сайта её производителя"
                    }
                } else {
                    "вне самого Minecraft. Запустите игру ещё раз; если это повторится, отключите последние добавленные моды"
                };
                format!("Игра упала в библиотеке {library}, {cause}.")
            }
            Crash::Foreign { library, program } => {
                let whose = if program.is_empty() { String::new() } else { format!(" программы «{program}»") };
                format!("Игра упала в библиотеке {library}{whose}: эта программа встраивается в игры. Закройте её или отключите в ней показ поверх игр и запустите игру ещё раз.")
            }
            #[cfg(not(windows))]
            Crash::Hung { loading: true } => "Окно игры не отвечало, и её закрыли. Пока игра загружается, так бывает: с большой сборкой окно оживает само через минуту-другую. Запустите её ещё раз и подождите, не нажимая на окно.".to_owned(),
            #[cfg(not(windows))]
            Crash::Hung { loading: false } => "Игра перестала отвечать, и её закрыли. Чаще всего так бывает, когда не хватает памяти или зависает видеодрайвер.".to_owned(),
            #[cfg(windows)]
            Crash::Hung { loading: true } => "Окно игры не отвечало, и Windows закрыла его. Пока игра загружается, так бывает: с большой сборкой окно оживает само через минуту-другую. Запустите её ещё раз и подождите, не нажимая на окно.".to_owned(),
            #[cfg(windows)]
            Crash::Hung { loading: false } => "Игра перестала отвечать, и Windows закрыла её. Чаще всего так бывает, когда не хватает памяти или зависает видеодрайвер.".to_owned(),
            Crash::NoWord => format!(
                "Java закрылась раньше, чем игра начала загружаться ({code}). Моды здесь ни при чём: обычно мешает антивирус или программа, которая встраивается в игры, например запись экрана. Закройте такие программы и запустите игру ещё раз."
            ),
            Crash::Cut { .. } if cfg!(not(windows)) => format!(
                "Игра закрылась на полуслове, без ошибки в журнале (код {code}). Так её закрывает система, когда не хватает памяти, или выход из системы."
            ),
            Crash::Cut { .. } => format!(
                "Игра закрылась на полуслове, без ошибки в журнале (код {code}). Так её закрывают диспетчер задач, антивирус или выход из Windows."
            ),
            Crash::Unknown => format!("Minecraft завершился с кодом {code}."),
        }
    }
}

/// Whether a library belongs to the driver of the video card.
pub fn draws(library: &str) -> bool {
    let name = library.to_ascii_lowercase();
    let driver = [
        "nvoglv", "nvwgf2", "nvldumd", "atio", "atig", "atidxx", "amdxx", "amdxc", "amdvlk", "igxel", "ig4", "ig7", "ig8", "ig9", "igd", "igc", "libgles", "libegl", "vulkan", "libgsl",
        "libllvm", "mali", "opengl32", "d3d12", "nvidia-gl", "glx", "gl.", "gallium", "applemetalopengl", "agxmetal", "glengine",
    ];
    driver.iter().any(|d| name.starts_with(d) || name.starts_with(&format!("lib{d}"))) || name.contains("_dri.so") || name.ends_with("gldriver")
}

/// Changes what the crash names so that one more start can succeed, and says what it
/// did; None when the launcher cannot fix it itself. For want of memory there is `memory::mend`.
pub fn repair(game: &Path, crash: &Crash) -> io::Result<Option<&'static str>> {
    match crash {
        Crash::EarlyWindow => {
            let old = game.join("config").join("splash.properties");
            if old.is_file() {
                let text = fs::read_to_string(&old)?;
                fs::write(&old, text.replace("enabled=true", "enabled=false"))?;
            } else {
                disable_early_window(&game.join("config").join("fml.toml"))?;
            }
            Ok(Some("Окно загрузки Forge не открылось — запускаем игру без него"))
        }
        Crash::Fullscreen => Ok(leave_fullscreen(&game.join("options.txt"))?
            .then_some("Полный экран не открылся — запускаем игру в окне")),
        Crash::Mips(most) => {
            let fits = |now: Option<&str>| (now.and_then(|n| n.trim().parse().ok()).unwrap_or(4) > *most).then(|| most.to_string());
            Ok(set_option(&game.join("options.txt"), "mipmapLevels", fits)?.then_some("Текстуры пакета слишком мелкие для сглаживания вдали — уменьшаем его и запускаем ещё раз"))
        }
        Crash::Vulkan => Ok(leave_vulkan(&game.join("options.txt"))?
            .then_some("Vulkan не справился с видеокартой — запускаем игру через OpenGL")),
        Crash::Duplicates(list) => Ok(leave_newest(&game.join("mods"), list)?
            .then_some("Один мод лежал несколькими файлами — оставили самый новый")),
        _ => Ok(None),
    }
}

/// Switches off all but the newest of the files of one mod: by the numbers in the names,
/// and for equal ones by the date.
fn leave_newest(mods: &Path, list: &[(String, Vec<String>)]) -> io::Result<bool> {
    let numbers = |name: &str| -> Vec<u64> {
        name.split(|c: char| !c.is_ascii_digit()).filter_map(|n| n.parse().ok()).collect()
    };
    let mut changed = false;
    for (id, files) in list {
        // Fabric and Quilt name the mod alone.
        let files = &if files.is_empty() { crate::install::files_of(mods, id) } else { files.clone() };
        // A name with a folder in it did not come from this list of files.
        let mut there: Vec<_> = files
            .iter()
            .filter(|f| !f.contains(['/', '\\', ':']))
            .map(|f| (numbers(f), fs::metadata(mods.join(f)).and_then(|m| m.modified()).ok(), f))
            .filter(|(_, date, _)| date.is_some())
            .collect();
        there.sort();
        there.pop();
        for (_, _, old) in there {
            fs::rename(mods.join(old), mods.join(format!("{old}.disabled")))?;
            changed = true;
        }
    }
    Ok(changed)
}

/// Turns the whole screen off in the game's settings and says whether it was on.
fn leave_fullscreen(options: &Path) -> io::Result<bool> {
    set_option(options, "fullscreen", |now| (now == Some("true")).then(|| "false".to_owned()))
}

/// Minecraft draws through Vulkan from 26.2 on where the driver has it, and through OpenGL when told so.
fn leave_vulkan(options: &Path) -> io::Result<bool> {
    set_option(options, "preferredGraphicsBackend", |now| (now != Some("\"opengl\"")).then(|| "\"opengl\"".to_owned()))
}

/// Names the language of the game the way this version does: «ru_ru» from 1.11 on, «ru_RU» before.
/// Settings brought from another version leave an older game in English, and one of before 1.6
/// closes before its window when it has no file of such a name.
pub fn speak(root: &Path, game: &Path, version: &str) -> io::Result<bool> {
    let number = crate::made_for::numbers(version);
    let jar = root.join("runtime").join("versions").join(version).join(format!("{version}.jar"));
    let unknown = |language: &str| {
        let jar = fs::File::open(&jar).ok().and_then(|file| zip::ZipArchive::new(io::BufReader::new(file)).ok());
        jar.is_some_and(|jar| jar.index_for_name(&format!("lang/{language}.lang")).is_none())
    };
    set_option(&game.join("options.txt"), "lang", |now| {
        let now = now?;
        let named = match now.split_once('_') {
            _ if number >= vec![1, 11, 0] => now.to_ascii_lowercase(),
            Some((language, place)) => format!("{}_{}", language.to_ascii_lowercase(), place.to_ascii_uppercase()),
            None => now.to_owned(),
        };
        let named = if number < vec![1, 6, 0] && unknown(&named) { "en_US".to_owned() } else { named };
        (named != now).then_some(named)
    })
}

/// A profile that has not been played yet starts in the language the player has in the one played
/// last, Russian at first, and without the question about the narrator: it is asked in English and
/// stands in the way to a friend's world. The settings that a modpack brings for its first start
/// are left to its mods, which put them only where there are none.
pub fn greet(root: &Path, game: &Path) -> io::Result<bool> {
    let options = game.join("options.txt");
    let brings = |dir: &Path| fs::read_dir(dir).into_iter().flatten().flatten().any(|e| e.path().join("options.txt").is_file());
    if !options.exists() && (brings(game) || brings(&game.join("config"))) {
        return Ok(false);
    }
    fs::create_dir_all(game)?;
    // The game always names its language, so without one it has not written the file yet.
    let new = set_option(&options, "lang", |now| now.is_none().then(|| spoken(root)))?;
    if new {
        set_option(&options, "onboardAccessibility", |now| now.is_none().then(|| "false".to_owned()))?;
    }
    Ok(new)
}
/// The language that the player has chosen in the launcher or, without a choice, the one in the
/// settings that a game has written last.
fn spoken(root: &Path) -> String {
    if let Some(chosen) = crate::tongue::game() {
        return chosen.to_owned();
    }
    let mut all: Vec<_> = fs::read_dir(root.join("profiles"))
        .into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path().join(".minecraft").join("options.txt"))
        .filter_map(|path| Some((fs::metadata(&path).ok()?.modified().ok()?, path)))
        .collect();
    all.sort();
    let language = all.iter().rev().take(8).find_map(|(_, path)| {
        let text = String::from_utf8_lossy(&fs::read(path).ok()?).into_owned();
        text.lines().find_map(|line| option(line, "lang")).map(str::to_owned)
    });
    language.filter(|l| (2..=16).contains(&l.len()) && l.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')).unwrap_or_else(|| "ru_ru".to_owned())
}

/// The value of a setting when the line is about it.
fn option<'a>(line: &'a str, key: &str) -> Option<&'a str> {
    line.trim_end().strip_prefix(key).and_then(|rest| rest.strip_prefix(':'))
}
/// Writes one line of the game's settings when its present value is to be another one.
pub fn set_option(options: &Path, key: &str, new: impl Fn(Option<&str>) -> Option<String>) -> io::Result<bool> {
    let text = match fs::read(options) {
        Ok(text) => String::from_utf8_lossy(&text).into_owned(),
        Err(e) if e.kind() == io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(e),
    };
    let now = text.lines().find_map(|line| option(line, key));
    let Some(value) = new(now) else { return Ok(false) };
    let text = match now {
        // The game may have ended its lines in either way.
        Some(_) => text.split_inclusive('\n').map(|line| if option(line, key).is_some() { format!("{key}:{value}{}", &line[line.trim_end().len()..]) } else { line.to_owned() }).collect(),
        None if text.is_empty() || text.ends_with('\n') => format!("{text}{key}:{value}\n"),
        None => format!("{text}\n{key}:{value}\n"),
    };
    fs::write(options, text)?;
    Ok(true)
}

/// Forge and NeoForge read earlyWindowControl from config/fml.toml and fill in the
/// rest of the file themselves.
fn disable_early_window(path: &Path) -> io::Result<()> {
    let text = fs::read_to_string(path).unwrap_or_default();
    let mut found = false;
    let mut lines: Vec<String> = text
        .lines()
        .map(|line| {
            let key = line.split('=').next().unwrap_or("").trim();
            if key == "earlyWindowControl" {
                found = true;
                "earlyWindowControl = false".to_owned()
            } else {
                line.to_owned()
            }
        })
        .collect();
    if !found {
        lines.push("earlyWindowControl = false".to_owned());
    }
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    fs::write(path, lines.join("\n") + "\n")
}

/// How the official launcher has the game's memory swept before Minecraft 26.1: in short
/// pauses, so with fewer stutters.
const COLLECTOR: [&str; 6] = [
    "-XX:+UnlockExperimentalVMOptions",
    "-XX:+UseG1GC",
    "-XX:G1NewSizePercent=20",
    "-XX:G1ReservePercent=20",
    "-XX:MaxGCPauseMillis=50",
    "-XX:G1HeapRegionSize=32M",
];

/// What Minecraft 26.1 and newer asks of its Java 25: an object's header in half the room,
/// and equal texts kept once.
#[cfg(desktop)]
const SPARING: [&str; 2] = ["-XX:+UseCompactObjectHeaders", "-XX:+UseStringDeduplication"];

/// The computer and the Java a game runs on, as far as they decide how its memory is swept.
#[cfg(desktop)]
#[derive(Clone, Copy)]
pub struct Machine {
    /// The major version of the game's Java; 0 when it does not say.
    java: u32,
    /// Memory in megabytes.
    memory: u64,
    /// Threads of the processor.
    threads: usize,
    /// Whether the system lets Java move the memory of a running game: Windows 10 since 1803, macOS and Linux always.
    moves: bool,
    /// Megabytes Windows will still promise.
    left: u64,
}

#[cfg(desktop)]
impl Machine {
    pub fn of(java: &Path) -> Self {
        #[cfg(windows)]
        use os_info::Version::Semantic;
        Self {
            java: java_major(java),
            memory: total_memory_mb().unwrap_or(0),
            threads: std::thread::available_parallelism().map_or(1, |n| n.get()),
            #[cfg(windows)]
            moves: matches!(os_info::get().version(), Semantic(major, _, build) if (*major, *build) >= (10, 17134)),
            #[cfg(not(windows))]
            moves: true,
            left: promised_mb().map_or_else(|| crate::memory::free_memory_mb().unwrap_or(0), |(left, _)| left),
        }
    }

    /// ZGC sweeps the memory without stopping the game, for a part of the processor and
    /// much spare memory. Minecraft 26.1 and newer asks for it by itself; older versions
    /// get it when the player does. A weaker computer keeps the short pauses.
    fn sweeps_aside(self, heap: u64, smooth: bool) -> bool {
        self.moves
            && self.memory >= PLENTY
            && self.left >= heap + heap / 2
            && heap >= 4096
            && if smooth { self.java >= 21 } else { self.java >= 25 && self.threads >= 6 }
    }
}

/// The major version of a Java, by the note beside it.
#[cfg(desktop)]
pub fn java_major(java: &Path) -> u32 {
    let read = || {
        let note = fs::read_to_string(java.parent()?.parent()?.join("release")).ok()?;
        let version = note.lines().find_map(|l| l.strip_prefix("JAVA_VERSION="))?;
        let mut parts = version.trim_matches('"').split(['.', '_', '+', '-']).map(|n| n.parse().ok());
        // Java 8 calls itself 1.8.
        match parts.next()?? {
            1 => parts.next()?,
            major => Some(major),
        }
    };
    read().unwrap_or(0)
}

/// The prepared JVM arguments with this heap in place of any other, and what the official
/// launcher asks of Java unless a collector is chosen already. `smooth`: the player asked
/// for a game without pauses.
#[cfg(desktop)]
pub fn jvm_args(share: Share, prepared: &[String], machine: Machine, smooth: bool) -> Vec<String> {
    let mut args = vec![format!("-Xmx{}M", share.heap)];
    args.extend(share.disk.then(|| FROM_DISK.to_owned()));
    let chosen = prepared.iter().any(|a| a.starts_with("-XX:+Use") && a.ends_with("GC"));
    // ZGC keeps its memory in a way of its own and would leave the disk alone.
    if !chosen && !share.disk && machine.sweeps_aside(share.heap, smooth) {
        args.push("-XX:+UseZGC".into());
        // Newer versions of Java know no other way and refuse the word.
        if machine.java <= 23 {
            args.push("-XX:+ZGenerational".into());
        }
    } else if !chosen {
        args.extend(COLLECTOR.map(String::from));
    }
    if machine.java >= 25 {
        args.extend(SPARING.map(String::from));
    }
    args.extend(prepared.iter().filter(|a| !a.starts_with("-Xmx")).cloned());
    args
}

/// The prepared JVM arguments with nothing of the launcher's own but the heap.
#[cfg(desktop)]
pub fn bare_args(share: Share, prepared: &[String]) -> Vec<String> {
    std::iter::once(format!("-Xmx{}M", share.heap)).chain(prepared.iter().filter(|a| !a.starts_with("-Xmx")).cloned()).collect()
}

/// The prepared arguments for the game on Android: the collector settings of a computer
/// but with regions Java sizes for the smaller heap. The heap itself goes in the plan, where the game's process bounds it by the device's memory.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn mobile_jvm_args(prepared: &[String]) -> Vec<String> {
    let mut args = prepared.to_vec();
    if !args.iter().any(|a| a.starts_with("-XX:+Use") && a.ends_with("GC")) {
        args.splice(0..0, COLLECTOR[..5].iter().map(|a| a.to_string()));
    }
    if !args.iter().any(|a| a.starts_with("-Dfabric.noGui")) {
        args.splice(0..0, NO_WINDOW.map(String::from));
    }
    args
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn java_that_lost_a_file() {
        let at = "C:\\Users\\Alex\\runtime\\jvm\\jre-legacy";
        for said in [
            "Error: opening registry key 'Software\\JavaSoft\\Java Runtime Environment'\nError: could not find java.dll\nError: Could not find Java SE Runtime Environment.".to_owned(),
            "Error: could not find java.dll\nError: Could not find Java SE Runtime Environment.".to_owned(),
            format!("Error: missing `server' JVM at `{at}\\bin\\server\\jvm.dll'.\nPlease install or use the JRE or JDK that contains these missing components."),
            format!("Error: loading: {at}\\bin\\server\\jvm.dll"),
            format!("Error: Failed to load {at}\\bin\\server\\jvm.dll"),
            format!("Error: could not open `{at}\\lib\\amd64\\jvm.cfg'"),
            "Error occurred during initialization of VM\nUnable to load native library: %1 is not a valid Win32 application".to_owned(),
            "Error occurred during initialization of VM\nUnable to load native library: Can't find dependent libraries".to_owned(),
            format!("Error occurred during initialization of VM\nUnable to load ZIP library: {at}\\bin\\zip.dll"),
            format!("Error occurred during initialization of VM\nUnable to load {at}\\lib\\modules"),
            "Error occurred during initialization of VM\nFailed setting boot class path.".to_owned(),
            "Error occurred during initialization of VM\njava/lang/NoClassDefFoundError: java/lang/Object".to_owned(),
            format!("Error occurred during initialization of VM\njava/lang/ClassNotFoundException: error in opening JAR file <Zip file open error> {at}\\lib\\rt.jar"),
        ] {
            assert_eq!(diagnose(&said), Crash::BrokenJava, "{said}");
        }
        for (said, crash) in [
            ("Error occurred during initialization of VM\nCould not reserve enough space for 4194304KB object heap", Crash::NoRoom),
            ("[main/WARN]: Unable to load native library: discord_game_sdk\n[main/INFO]: Loading 40 mods", Crash::Unknown),
        ] {
            assert_eq!(diagnose(said), crash, "{said}");
        }
        assert!(helper_refused("Error occurred during initialization of VM\nagent library failed to init: instrument"));
        assert!(!broken_java("Error occurred during initialization of VM\nagent library failed to init: instrument"));
    }

    #[test]
    fn torn_settings_are_found_and_whole_ones_stay() {
        let root = tempfile::tempdir().unwrap();
        let game = root.path();
        let put = |name: &str, text: &[u8]| {
            let file = game.join(name);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, text).unwrap();
        };
        put("config/create-client.toml", b"a = 1");
        put("config/jei/own.toml", b"a = 1");
        put("config/empty.toml", b"");
        put("config/zeros.toml", &[0; 300]);
        put("config/torn.json", b"{\n  \"a\": 1,\n  \"b\": [1, 2");
        put("config/whole.json", b"\xef\xbb\xbf{\"a\": 1}\n");
        put("config/noted.json5", b"{a: 1} // the end");
        put("config/fml.toml", b"earlyWindowControl = ");
        put("config/picture.png", &[0; 300]);
        put("saves/world/serverconfig/create-server.toml", b"b = ");
        let found = |log: &str| {
            let mut names: Vec<String> = torn_settings(game, log).iter().map(|f| f.file_name().unwrap().to_string_lossy().into_owned()).collect();
            names.sort();
            names
        };
        // A mod may fall over zeros without a word about its settings.
        assert_eq!(found("java.lang.IllegalArgumentException: Not bootstrapped"), ["zeros.toml"]);
        assert_eq!(found("com.google.gson.JsonSyntaxException: java.io.EOFException"), ["torn.json", "zeros.toml"]);
        let forge = "net.minecraftforge.fml.config.ConfigFileTypeHandler$ConfigLoadingException: Failed loading config file create-client.toml of type CLIENT for modid create\nCaused by: com.electronwill.nightconfig.core.io.ParsingException: Not enough data available";
        assert_eq!(found(forge), ["create-client.toml", "torn.json", "zeros.toml"]);
        assert_eq!(found("Failed loading config file jei\\own.toml of type COMMON for modid jei"), ["own.toml", "torn.json", "zeros.toml"]);
        assert_eq!(found("Failed loading config file create-server.toml of type SERVER for modid create"), ["create-server.toml", "torn.json", "zeros.toml"]);
        let early = "com.electronwill.nightconfig.core.io.ParsingException: Not enough data available\n\tat net.minecraftforge.fml.loading.FMLConfig.loadFrom(FMLConfig.java:100)";
        assert_eq!(found(early), ["fml.toml", "torn.json", "zeros.toml"]);
        // They stand aside, and the next start finds nothing more.
        assert!(crate::remedy::aside(torn_settings(game, forge)));
        assert!(game.join("config/create-client.toml.old").is_file() && !game.join("config/create-client.toml").exists());
        assert!(torn_settings(game, forge).is_empty() && !crate::remedy::aside(torn_settings(game, forge)));
    }

    /// The words are those of a player's log (Fabric 0.20.1, 1.21.11).
    #[test]
    fn a_cut_file_of_the_loader_itself_is_made_anew() {
        let root = tempfile::tempdir().unwrap();
        let game = root.path();
        let whole = |path: &Path| {
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
            zip.start_file("a.class", zip::write::SimpleFileOptions::default()).unwrap();
            zip.finish().unwrap();
        };
        let (remapped, beside) = (game.join(".fabric/remappedJars/minecraft-1.21.11-0.20.1/client-intermediary.jar"), game.join(".fabric/processedMods/a.jar"));
        let (quilt, ours) = (game.join(".cache/quilt_loader/transform-cache-client/files.zip"), game.join("mods/a.jar"));
        for path in [&remapped, &beside, &quilt, &ours] {
            whole(path);
        }
        let log = "Caused by: java.io.IOException: error opening C:\\x\\.fabric\\remappedJars\\minecraft-1.21.11-0.20.1\\client-intermediary.jar: java.util.zip.ZipException: zip END header not found";
        assert!(tidy(game, log).unwrap().is_none(), "nothing of the loader is cut");
        let bytes = fs::read(&remapped).unwrap();
        fs::write(&remapped, &bytes[..bytes.len() / 2]).unwrap();
        assert!(tidy(game, "a game that fell for another reason").unwrap().is_none() && remapped.is_file());
        assert!(tidy(game, log).unwrap().is_some());
        assert!(!game.join(".fabric").exists() && quilt.is_file() && ours.is_file());
        assert!(tidy(game, log).unwrap().is_none());
    }

    #[test]
    fn a_file_gets_the_name_and_the_place_its_loader_can_read() {
        let root = tempfile::tempdir().unwrap();
        let mods = root.path().join("mods");
        for dir in ["резьба-1.0", "мой мод"] {
            fs::create_dir_all(mods.join(dir)).unwrap();
        }
        fs::create_dir_all(mods.join("jei/META-INF")).unwrap();
        fs::write(mods.join("jei/META-INF/mods.toml"), b"x").unwrap();
        for file in ["Индустрия-1.2.jar", "Электрика.jar", "jei-15.jar", "читай.txt"] {
            fs::write(mods.join(file), b"x").unwrap();
        }
        let names = || -> Vec<String> { fs::read_dir(&mods).unwrap().flatten().map(|f| f.file_name().to_string_lossy().into_owned()).collect() };
        assert!(tidy(root.path(), "a game that fell for another reason").unwrap().is_none());
        assert!(tidy(root.path(), "java.lang.IllegalArgumentException: Invalid module name: '' is not a Java identifier").unwrap().is_some());
        let now = names();
        let renamed: Vec<&String> = now.iter().filter(|n| n.starts_with("mod") && n.ends_with(".jar")).collect();
        assert_eq!(renamed.len(), 2);
        assert_ne!(renamed[0][..11], renamed[1][..11], "Forge would take them for one module");
        assert!(now.contains(&"jei-15.jar".to_owned()) && now.contains(&"читай.txt".to_owned()));
        assert_eq!(name_for_forge(&mods).unwrap(), 0);
        // A mod somebody has unpacked goes out of the way, any other folder stays.
        let log = "The directories below appear to be extracted jar files. Fix this before you continue.";
        assert!(tidy(root.path(), log).unwrap().is_some());
        assert!(root.path().join("mods-unpacked/jei/META-INF/mods.toml").is_file() && mods.join("мой мод").is_dir());
        assert!(tidy(root.path(), log).unwrap().is_none());
    }

    #[test]
    fn an_optifine_that_does_not_fit_is_named() {
        let named = |log: &str| match diagnose(log) {
            Crash::Misfits(list) => list.into_iter().map(|m| m.name).collect::<Vec<_>>(),
            _ => Vec::new(),
        };
        assert_eq!(named("cpw.mods.modlauncher.InvalidLauncherSetupException: Invalid Services found OptiFine"), ["optifine"]);
        assert_eq!(named("java.lang.NoSuchMethodError: 'java.lang.Class sun.misc.Unsafe.defineAnonymousClass(java.lang.Class, byte[], java.lang.Object[])'\n\tat TRANSFORMER/net.optifine/x"), ["optifine"]);
        assert!(named("java.lang.NoSuchMethodError: 'java.lang.Class sun.misc.Unsafe.defineAnonymousClass(java.lang.Class, byte[], java.lang.Object[])'").is_empty());
        let root = tempfile::tempdir().unwrap();
        let mods = root.path().join(".minecraft/mods");
        fs::create_dir_all(&mods).unwrap();
        for file in ["OptiFine_1.20.1_HD_U_I6.jar", "OptiFine_1.20.1_HD_U_I5.jar", "optifabric-1.14.3.jar"] {
            fs::write(mods.join(file), b"x").unwrap();
        }
        let twice = diagnose("java.lang.module.ResolutionException: Module optifine reads another module named optifine");
        assert!(repair(&root.path().join(".minecraft"), &twice).unwrap().is_some());
        assert!(mods.join("OptiFine_1.20.1_HD_U_I5.jar.disabled").is_file() && mods.join("OptiFine_1.20.1_HD_U_I6.jar").is_file() && mods.join("optifabric-1.14.3.jar").is_file());
    }

    #[test]
    fn mods_that_do_not_go_together_are_told_by_the_library_they_miss() {
        // Forge 47.4.0 with Valkyrien Skies: the game has not begun, and nobody is blamed.
        let log = "[main/INFO]: Created one ModLauncher transformer for 9 target class(es)\nException in thread \"main\" java.lang.module.FindException: Module com.fasterxml.jackson.core not found, required by com.fasterxml.jackson.module.paramnames\n\tat java.base/java.lang.module.Resolver.findFail(Resolver.java:893)\n\tat MC-BOOTSTRAP/cpw.mods.modlauncher@10.0.9/cpw.mods.modlauncher.Launcher.run(Launcher.java:106)";
        let crash = diagnose(log);
        assert_eq!(crash, Crash::Unknown);
        assert_eq!(ours(log), None);
        assert!(disjoint(log));
        assert_eq!(unlinked(log), Some(("com.fasterxml.jackson.core".to_owned(), "com.fasterxml.jackson.module.paramnames".to_owned())));
        let said = crash.told("1", log);
        assert!(said.contains("нужна com.fasterxml.jackson.core") && !said.contains("с кодом"), "{said}");
        // Another fall, and a fall that has a name, are told as before.
        let other = "Exception in thread \"main\" java.lang.IllegalStateException: x";
        assert!(!disjoint(other) && unlinked(other).is_none());
        assert_eq!(Crash::Unknown.told("1", other), Crash::Unknown.explain("1"));
        assert_eq!(Crash::OutOfMemory.told("1", log), Crash::OutOfMemory.explain("1"));
        // Two mods with one package fall at the same place, and no library is named.
        let split = "Exception in thread \"main\" java.lang.module.ResolutionException: Modules a and b export package c to module d";
        assert!(disjoint(split) && unlinked(split).is_none());
    }

    #[test]
    fn a_refused_helper_is_told_from_a_crash() {
        assert!(helper_refused("Unexpected error (103) returned by AddToSystemClassLoaderSearch\nFATAL ERROR in native method: processing of -javaagent failed, appending to system class path failed"));
        assert!(helper_refused("Error opening zip file or JAR manifest missing : C:/a.jar\nError occurred during initialization of VM\nagent library failed Agent_OnLoad: instrument"));
        assert!(!helper_refused("java.util.zip.ZipException: zip END header not found"));
    }

    #[test]
    fn reads_what_stopped_the_game() {
        let forge = "<log4j:Message><![CDATA[ERROR DISPLAY\nFailed to initialize graphics window]]>\n\tat MC-BOOTSTRAP/fmlearlydisplay@1.20.1-47.4.22/net.minecraftforge.fml.earlydisplay.DisplayWindow.initWindow";
        // As the launcher reads them: the names of the loggers are gone by then.
        let read = |log: &str| diagnose(&crate::gamelog::plain(log.as_bytes()));
        assert_eq!(read(forge), Crash::EarlyWindow);
        let neoforge = "<log4j:Event logger=\"EARLYDISPLAY\" level=\"ERROR\" thread=\"main\">\n<log4j:Message><![CDATA[ERROR DISPLAY\nFailed to initialize the mod loading system and display.\n\n\nFailure details:\nFailed to locate a primary monitor.\nglfwGetPrimaryMonitor failed.";
        assert_eq!(read(neoforge), Crash::EarlyWindow);
        let slow = "<log4j:Event logger=\"EARLYDISPLAY\" level=\"ERROR\" thread=\"main\">\n<log4j:Message><![CDATA[WARNING : glfwInit took 1.127276791 seconds to start.]]>";
        assert_eq!(read(slow), Crash::Unknown);
        assert_eq!(
            diagnose("Failed to create window: GLFW error 65542: WGL: The driver does not appear to support OpenGL"),
            Crash::NoOpenGl
        );
        // 26.x tries Vulkan and OpenGL in turn and names both before it closes with code 0.
        let both = "Failed to create window: \n]]>\nnet.minecraft.client.main.SilentInitException: \n\n- Tried OpenGL: \n  OpenGL is not supported: <no error>";
        assert!(windowless(both) && !windowless("Stopping!"));
        assert_eq!(diagnose(both), Crash::NoOpenGl);
        // A PC with "Microsoft Basic Display Adapter"; the same words later in the game are a mod's.
        let bare = "FATAL ERROR in native method: [LWJGL] Thread[#104,Render thread,5,main]: No context is current or a function that is not available in the current context was called. The JVM will abort execution.\n\tat org.lwjgl.opengl.GL30C.nglGenFramebuffers(Native Method)\n";
        assert_eq!(diagnose(bare), Crash::Unknown);
        let bare = format!("{bare}\tat com.mojang.renderpearl.backend.opengl.GlBackend.createDevice(GlBackend.java:73)");
        assert_eq!(diagnose(&bare), Crash::NoOpenGl);
        assert_eq!(
            diagnose("Exception in thread \"Render thread\" java.lang.OutOfMemoryError: Java heap space"),
            Crash::OutOfMemory
        );
        for full in [
            "Error occurred during initialization of VM\nCould not reserve enough space for 6291456KB object heap",
            "# There is insufficient memory for the Java Runtime Environment to continue.\n# Native memory allocation (mmap) failed to map 268435456 bytes",
            "java.lang.OutOfMemoryError: unable to create native thread: possibly out of memory",
        ] {
            assert_eq!(diagnose(full), Crash::NoRoom, "{full}");
        }
        assert!(damaged("Caused by: java.util.zip.ZipException: zip END header not found"));
        assert!(damaged("Error: Could not find or load main class net.fabricmc.loader.impl.launch.knot.KnotClient"));
        assert!(!damaged("Stopping!"));
        assert_eq!(
            diagnose("java.lang.UnsupportedClassVersionError: a/B has been compiled by a more recent version of the Java Runtime (class file version 65.0), this version of the Java Runtime only recognizes class file versions up to 61.0"),
            Crash::NewerJava(21)
        );
        let claim = |id: &str, by: &str, name: &str, have: &str, range: &str| Claim { id: id.into(), by: by.into(), name: name.into(), have: have.into(), range: range.into() };
        let missing = "Missing or unsupported mandatory dependencies:\n\tMod ID: 'geckolib', Requested by: 'tacz', Expected range: '[4.4,)', Actual version: '[MISSING]'\n\tMod ID: 'forge', Requested by: 'x', Expected range: '[48,)', Actual version: '47.4.22'\n\t - Mod 'Sodium Extra' (sodium-extra) 0.5.1 requires any version of sodium, which is missing!";
        assert_eq!(
            diagnose(missing),
            Crash::MissingMods(vec![claim("geckolib", "tacz", "tacz", "", ">=4.4"), claim("sodium", "sodium-extra", "Sodium Extra", "", "*")])
        );
        // Fabric tells the same of versions, and names the game and itself like any mod.
        let wrong = "\t - Mod 'Iris' (iris) 1.8 requires version 0.6.0 or later of mod 'Sodium' (sodium), but only the wrong version is present: 0.5.8!\n\t - Mod 'Mod Menu' (modmenu) 11.0.2 requires version 0.16 or later of 'Fabric Loader' (fabricloader), but only the wrong version is present: 0.15.11!";
        assert_eq!(
            diagnose(wrong),
            Crash::WrongMods(vec![claim("fabricloader", "modmenu", "Mod Menu", "0.15.11", ">=0.16"), claim("sodium", "iris", "Iris", "0.5.8", ">=0.6.0")])
        );
        assert_eq!(culprits(wrong), ["modmenu", "iris"]);
        let old = "\tMod ID: 'forge', Requested by: 'x', Expected range: '[48,)', Actual version: '47.4.22'";
        assert_eq!(diagnose(old), Crash::WrongMods(vec![claim("forge", "x", "x", "47.4.22", ">=48")]));
        // A mod of NeoForge in a build of Forge asks for its loader, which is not a mod to install.
        let foreign = "[main/ERROR]: Missing or unsupported mandatory dependencies:\n\tMod ID: 'neoforge', Requested by: 'exordium', Expected range: '[20.2,)', Actual version: '[MISSING]'";
        let crash = diagnose(foreign);
        assert!(matches!(&crash, Crash::WrongMods(list) if list.len() == 1 && list[0].foreign() == Some("NeoForge")), "{crash:?}");
        assert!(crash.explain("1.21.11").contains("«exordium» сделан для NeoForge"));
        let nameless = Crash::MissingMods(vec![claim("fabric-api", "", "", "", "*")]);
        assert!(nameless.explain("1").starts_with("Не хватает модов: fabric-api. "));
        assert_eq!(claim("forge", "x", "x", "47.4.22", ">=48").foreign(), None);
        // Quilt names the mods by their titles, and its report comes without the marks of the log.
        let quilt = "---- Quilt Loader: Failed to load ----\n\n-- Error 1 --\n\nQANEEDS requires version [2.0, ?) of zz_nothing_like_it, which is missing!\n\n- <mods>/qa-needs.jar\n";
        assert_eq!(diagnose(quilt), Crash::MissingMods(vec![claim("zz_nothing_like_it", "qaneeds", "QANEEDS", "", ">=2.0")]));
        let doubled = "Found duplicate mods:\n\tMod ID: 'jei' from mod files: jei-1.20.1-15.3.0.4.jar, jei-1.20.1-15.20.0.27.jar\n";
        let files = vec![("jei".to_owned(), vec!["jei-1.20.1-15.3.0.4.jar".to_owned(), "jei-1.20.1-15.20.0.27.jar".to_owned()])];
        assert_eq!(diagnose(doubled), Crash::Duplicates(files));
        let entry = "java.lang.RuntimeException: Could not execute entrypoint stage 'main' due to errors, provided by 'lamb' at 'dev.Lamb'!";
        assert_eq!(diagnose(entry), Crash::Suspected(vec!["lamb".into()]));
        // COBBLEVERSE of 27.12.2026: the first class of all asks every mixin plugin, and one of them reads the game too early.
        let unmade = format!(
            "net.fabricmc.loader.impl.FormattedException: {entry}\n\tat net.fabricmc.loader.impl.FormattedException.ofLocalized(FormattedException.java:63)\nCaused by: {entry}\n\tat net.fabricmc.loader.impl.FabricLoaderImpl.invokeEntrypoints(FabricLoaderImpl.java:413)\n\t... 3 more\nCaused by: java.lang.RuntimeException: Mixin transformation of dev.Lamb failed\n\tat java.base/java.lang.Class.forName(Class.java:515)\nCaused by: java.lang.ExceptionInInitializerError\n\tat knot//me.fzzyhmstrs.particle_core.PcConfigImpl.<init>(PcConfigImpl.kt:50)\nCaused by: java.lang.IllegalArgumentException: Not bootstrapped\n\tat knot//net.minecraft.class_2966.method_36237(class_2966.java:118)\n\t... 44 more\n"
        );
        assert_eq!(diagnose(&unmade), Crash::Unknown);
        let class = "me/fzzyhmstrs/particle_core/PcConfigImpl".to_owned();
        assert_eq!(crate::findings::frame_culprits(&unmade).first(), Some(&crate::findings::FrameCulprit::Class(class)));
        let mixin = "[10:00:00] [main/WARN]: Mixin apply for mod soft failed soft.mixins.json:A from mod soft -> b\n[10:00:01] [Render thread/FATAL]: Mixin apply for mod hard failed hard.mixins.json:B from mod hard -> net.minecraft.class_1: x";
        assert_eq!(diagnose(mixin), Crash::Suspected(vec!["hard".into()]));
        // A 1.21.11 of 30.12.2026: the start of one mod came upon the class another one had broken.
        let broken = "java.lang.RuntimeException: Could not execute entrypoint stage 'client' due to errors, provided by 'forumclient' at 'ru.forumminecraft.client.ForumClient'!\n\tat net.fabricmc.loader.impl.FabricLoaderImpl.invokeEntrypoints(FabricLoaderImpl.java:416)\nCaused by: java.lang.RuntimeException: Mixin transformation of net.minecraft.class_922 failed\n\tat net.fabricmc.loader.impl.launch.knot.KnotClassDelegate.getPostMixinClassByteArray(KnotClassDelegate.java:422)\nCaused by: org.spongepowered.asm.mixin.throwables.MixinApplyError: Mixin [hitcolor.mixins.json:LivingEntityRendererMixin from mod hitcolor] from phase [DEFAULT] in config [hitcolor.mixins.json] FAILED during APPLY\n\t... 9 more";
        assert_eq!((diagnose(broken), ours(broken)), (Crash::Suspected(vec!["hitcolor".into()]), None));
        assert_eq!(diagnose("Stopping!"), Crash::Unknown);
        // World Host carries a part of Fabric API that needs another one.
        let part = "[main/INFO]: Loading Minecraft 1.21.5 with Fabric Loader 0.20.1\n\t- world-host 0.5.2+1.21.5-fabric\n\t   |-- fabric-resource-loader-v0 3.1.6+02ca679649\n---- Minecraft Crash Report ----\nDescription: Initializing game\n\njava.lang.NoClassDefFoundError: net/fabricmc/fabric/impl/base/toposort/SortableNode\n\tat knot//net.fabricmc.fabric.impl.resource.loader.ModResourcePackUtil.getModResourcePacks(ModResourcePackUtil.java:82)\n\tat knot//net.minecraft.class_315.handler$zzn000$fabric-resource-loader-v0$onLoad(class_315.java:1959)\n\tat net.fabricmc.loader.impl.launch.knot.Knot.launch(Knot.java:72)\n";
        let owner = "fabric-resource-loader-v0";
        assert_eq!(diagnose(part), Crash::MissingMods(vec![claim("fabric-api", owner, owner, "", "*")]));
        assert_eq!(diagnose(&part.replace("\t- world-host", "\t- fabric-api 0.128.2+1.21.5\n\t- world-host")), Crash::Unknown);
        // The driver of Vulkan ends in a file of Windows (26.4.1, Intel UHD).
        let fell = "# Problematic frame:\n# C  [ntdll.dll+0x1a12d]\nC  [ntdll.dll+0x1cf92]  (no source info available)\n";
        let drew = format!("{fell}j  org.lwjgl.vulkan.VK10.nvkCreateGraphicsPipelines(Lorg/lwjgl/vulkan/VkDevice;JIJJJ)I+43\n");
        for before in [Crash::Unknown, Crash::Native("ntdll.dll".into())] {
            assert_eq!((before.or_native(&drew), Crash::Unknown.or_native(fell)), (Crash::Vulkan, Crash::Native("ntdll.dll".into())));
        }
        let fell = "#\n# A fatal error has been detected by the Java Runtime Environment:\n#\n#  SIGSEGV (0xb) at pc=0x7a\n# Problematic frame:\n# C  [libutils.so+0xff24]  android::RefBase::incStrong(void const*) const+0x8\n#";
        assert_eq!(diagnose(fell), Crash::Native("libutils.so".into()));
        assert_eq!(diagnose("# Problematic frame:\n# J 27 c2 a.B.c()V (12 bytes) @ 0x0a [0x0b+0x0c]"), Crash::Unknown);
        assert_eq!(Crash::Unknown.or_native("# Problematic frame:\n# V  [jvm.dll+0x12]"), Crash::Native("jvm.dll".into()));
        assert_eq!(Crash::NoRoom.or_native(fell), Crash::NoRoom);
        let report = "---- Minecraft Crash Report ----\r\nDescription: Rendering overlay\r\n\r\n-- Head --\r\nThread: Render thread\r\nSuspected Mods: \r\n\tOculus (oculus), Version: 1.6.9\r\n\t\tIssue tracker URL: https://example.org/issues\r\n\t\tat TRANSFORMER/oculus@1.6.9/a.B.c(B.java:1)\r\n\tEmbeddium (embeddium), Version: 0.3.31\r\n\t\tat TRANSFORMER/embeddium@0.3.31/x.Y.z(Y.java:1)\r\nStacktrace:\r\n\tat a.B.c(B.java:1)\r\n";
        let suspected = diagnose(&format!("{report}{report}"));
        assert_eq!(suspected, Crash::Suspected(vec!["Oculus (oculus)".into(), "Embeddium (embeddium)".into()]));
        assert!(suspected
            .explain("1")
            .starts_with("Игра упала в модах «Oculus (oculus)», «Embeddium (embeddium)». Отключите или обновите их"));
        assert_eq!(diagnose("-- Head --\nSuspected Mods: NONE\nStacktrace:\n\tat a.B.c(B.java:1)"), Crash::Unknown);
    }

    #[test]
    fn a_list_of_errors_that_leads_nowhere_is_a_stop() {
        // Forge 47.4.8 with NoDim 1.3.3-legacy, as the launcher reads it.
        let forge = "[modloading-worker-0/ERROR]: File C:\\Users\\Игрок\\mods\\NoDim-1.3.3-legacy.jar constructed 0 mods: [], but had 1 mods specified: [nodim]\n[Render thread/ERROR]: Mixin apply for mod other failed other.mixins.json:A from mod other -> net.minecraft.B: x\n[Render thread/FATAL]: Crash report saved to C:\\Users\\Игрок\\crash-reports\\crash-2026-12-25_19.36.57-fml.txt\nSuspected Mods: NONE\n-- NO MOD INFO AVAILABLE --\nDetails:\n\tMod File: NO FILE INFO\n";
        assert_eq!(diagnose(forge), Crash::Unloaded(vec!["nodim".into()]));
        assert_eq!(culprits(forge), ["nodim", "other"]);
        assert!(diagnose(forge).explain("1").starts_with("Мод «nodim» не загрузился"));
        let event = "[Render thread/FATAL]: Crash report saved to ./crash-reports/crash-1-fml.txt\r\n-- MOD somemod --\r\nDetails:\r\n-- Mod loading issue for: ae2 --\r\n";
        assert_eq!(diagnose(event), Crash::Unloaded(vec!["somemod".into(), "ae2".into()]));
        // The game goes on after an ordinary report and after a mod that is only not whole.
        assert!(!halted("[main/ERROR]: Crash report saved to crash-1-client.txt"));
        assert!(halted("[12:00:01] [main/ERROR]: Incompatible mods found!\r\n"));
        assert!(!halted("[Render thread/ERROR]: A critical error occurred"));
        // Fabric 0.16.10 with FPS++ for 1.16.5.
        assert!(halted("[17:01:20] [main/ERROR]: Uncaught exception in thread \"main\""));
        assert!(halted("[main/ERROR]: A mod crashed on startup!") && !halted("[main/ERROR]: A mod crashed on startup! Again"));
        assert!(!halted("[main/ERROR]: Uncaught exception in thread \"Render thread\""));
        assert!(halted("[main/ERROR]: ERROR DISPLAY"));
        assert!(halted("[main/ERROR]: Crashed! The full crash report has been saved to C:\\crash-reports\\crash-1-quilt_loader.txt"));
        assert_eq!(diagnose("[a/ERROR]: File a.jar constructed 0 mods: [], but had 1 mods specified: [b]"), Crash::Unknown);
    }

    #[test]
    fn knows_when_its_own_mods_are_to_blame() {
        // NeoForge 26.4.1 with CustomSkinLoader 15.1.
        let report = "---- Minecraft Crash Report ----\nDescription: Initializing game\n\njava.lang.IllegalStateException: Transformation rule 'customskinloader:render-patch/player-tab-overlay.extract-render-state.v2' selected net/minecraft/client/gui/components/PlayerTabOverlay but did not modify any bytecode.\n\tat FML Early Services/customskinloader.bootstrap.transformer.TransformationPlan.transform(TransformationPlan.java:160) ~[CustomSkinLoader-15.1.jar:15.1] {}\n\tat net.neoforged.fml.classloading.ModuleClassLoader.loadClass(ModuleClassLoader.java:245) ~[loader-13.0.0.jar:13.0] {}\n";
        assert_eq!(ours(report), Some(Ours::Skins));
        let entry = "[main/ERROR]: Minecraft has crashed!\nnet.fabricmc.loader.impl.FormattedException: java.lang.RuntimeException: Could not execute entrypoint stage 'client' due to errors, provided by 'forumclient' at 'ru.forumminecraft.client.mc.Start'!\n";
        assert_eq!(ours(entry), Some(Ours::Client));
        let hook = "---- Minecraft Crash Report ----\njava.lang.NullPointerException: x\n\tat knot//net.minecraft.class_310.handler$zcj000$forumclient$drawn(class_310.java:9001)\n\tat knot//net.minecraft.class_310.method_1523(class_310.java:1219)\n";
        assert_eq!(ours(hook), Some(Ours::Client));
        let cause = "Exception in thread \"main\" java.lang.RuntimeException: x\n\tat a.B.c(B.java:1)\nCaused by: java.lang.IllegalStateException: y\n\tat customskinloader.fabric.Plugin.onLoad(Plugin.java:5)\n";
        assert_eq!(ours(cause), Some(Ours::Skins));
        // Another mod's frames above, the mixins of ours named after the file, a trace the game went on after.
        for other in [
            "---- Minecraft Crash Report ----\nx\n\tat a.A.a(A.java:1)\n\tat a.A.b(A.java:2)\n\tat a.A.c(A.java:3)\n\tat a.A.d(A.java:4)\n\tat a.A.e(A.java:5)\n\tat customskinloader.Main.run(Main.java:6)\n",
            "---- Minecraft Crash Report ----\nx\n\tat net.minecraft.client.Main.a(Main.java:1) {neoforge:mixin[APP:customskinloader.mixins.json:A from mod customskinloader]}\n",
            "[main/WARN]: could not load\njava.io.IOException: x\n\tat customskinloader.Main.run(Main.java:6)\n---- Minecraft Crash Report ----\ny\n\tat a.A.a(A.java:1)\n",
            "java.io.IOException: x\n\tat customskinloader.Main.run(Main.java:6)\nStopping!",
        ] {
            assert_eq!(ours(other), None, "{other}");
        }
    }

    #[test]
    fn a_long_log_tells_of_its_first_errors() {
        let dir = tempfile::tempdir().unwrap();
        let log = dir.path().join("latest.log");
        let first = "[worker-0/ERROR]: Caught exception during event FMLClientSetupEvent\njava.lang.IllegalStateException: no window\n\tat a.A.a(A.java:1)\n\tat a.A.b(A.java:2)\n\tat a.A.c(A.java:3)";
        let cause = "Caused by: java.lang.UnsatisfiedLinkError: libfoo.so\n\tat b.B.a(B.java:1)";
        let last = "[Render thread/FATAL]: Failed to complete lifecycle event SIDED_SETUP, 1 errors found";
        let start = format!("[main/INFO]: ModLauncher running\n{first}\n\tat a.A.d(A.java:4)\n{cause}\n[main/ERROR]: a word without a stack\n{last}\n");
        fs::write(&log, &start).unwrap();
        assert_eq!((earlier(&log), earlier(&dir.path().join("none"))), (String::new(), String::new()));
        fs::write(&log, start + &"[Render thread/ERROR]: Errors in an element\n".repeat(40_000)).unwrap();
        assert_eq!(earlier(&log), format!("{first}\n{cause}\n{last}"));
        assert!(!tail(&log).contains("libfoo"));
    }

    #[test]
    fn a_lost_whole_screen_is_left_for_a_window() {
        let lost = "[Client thread/ERROR] [net.minecraft.client.Minecraft]: Couldn't toggle fullscreen\n\
            java.lang.IllegalStateException: Cannot determine focused state of uncreated window\n\
            \tat org.lwjgl.opengl.Display.isActive(Display.java:567)\n\
            \tat club.sk1er.patcher.util.world.sound.SoundHandler.onTick(SoundHandler.java:71)";
        assert_eq!(diagnose(lost), Crash::Fullscreen);
        // The game got over it and stopped of something else.
        assert_ne!(diagnose("[Client thread/ERROR]: Couldn't toggle fullscreen\njava.lang.NullPointerException"), Crash::Fullscreen);
        let root = tempfile::tempdir().unwrap();
        let options = root.path().join("options.txt");
        assert_eq!(repair(root.path(), &Crash::Fullscreen).unwrap(), None);
        fs::write(&options, "fullscreen:true\r\nkey_key.fullscreen:87\r\nlang:ru_ru\r\n").unwrap();
        assert!(repair(root.path(), &Crash::Fullscreen).unwrap().is_some());
        assert_eq!(fs::read_to_string(&options).unwrap(), "fullscreen:false\r\nkey_key.fullscreen:87\r\nlang:ru_ru\r\n");
        assert_eq!(repair(root.path(), &Crash::Fullscreen).unwrap(), None);
    }

    #[test]
    fn an_old_game_without_opengl_is_known_by_its_second_refusal() {
        let refusal = "org.lwjgl.LWJGLException: Failed to choose pixel format\n\tat org.lwjgl.opengl.WindowsPeerInfo.nChoosePixelFormat(Native Method)\n\tat org.lwjgl.opengl.WindowsDisplay.createWindow(WindowsDisplay.java:244)\n\tat org.lwjgl.opengl.Display.create(Display.java:848)\n\tat net.minecraft.client.Minecraft.a(SourceFile:226)\n";
        assert_eq!(diagnose(&format!("{refusal}Setting gameDir to: C:\\Games\n{refusal}")), Crash::NoOpenGl);
        // The second try has given the window, and the game stopped of something else.
        assert_ne!(diagnose(&format!("{refusal}java.lang.NullPointerException\n\tat bp.a(SourceFile:64)")), Crash::NoOpenGl);
        // The loader's own picture asks for a second context, not for the window.
        let splash = "org.lwjgl.LWJGLException: Could not create context\n\tat org.lwjgl.opengl.WindowsContextImplementation.nCreate(Native Method)\n\tat org.lwjgl.opengl.SharedDrawable.<init>(SharedDrawable.java:49)\n\tat cpw.mods.fml.client.SplashProgress.start(SplashProgress.java:213)\n";
        assert_ne!(diagnose(&format!("{splash}{splash}")), Crash::NoOpenGl);
    }

    #[test]
    fn a_game_hears_its_language_under_the_name_it_knows() {
        let root = tempfile::tempdir().unwrap();
        let options = root.path().join("options.txt");
        let named = |lang: &str, version: &str| {
            fs::write(&options, format!("version:3955\r\nlang:{lang}\r\nfov:0.0\r\n")).unwrap();
            speak(root.path(), root.path(), version).unwrap();
            let text = fs::read_to_string(&options).unwrap();
            assert!(text.starts_with("version:3955\r\nlang:") && text.ends_with("\r\nfov:0.0\r\n"), "{text}");
            text.lines().nth(1).unwrap()["lang:".len()..].to_owned()
        };
        assert_eq!(named("ru_ru", "1.10.2"), "ru_RU");
        assert_eq!(named("ru_RU", "1.7.10"), "ru_RU");
        assert_eq!(named("ru_RU", "1.21.1"), "ru_ru");
        assert_eq!(named("ru_RU", "26.4"), "ru_ru");
        assert_eq!(named("rpr", "1.12.2"), "rpr");
        // Without the game's own file nothing more is known of its languages.
        assert_eq!(named("ru_ru", "1.5.2"), "ru_RU");
        let jar = root.path().join("runtime/versions/1.5.2/1.5.2.jar");
        fs::create_dir_all(jar.parent().unwrap()).unwrap();
        let mut zip = zip::ZipWriter::new(fs::File::create(&jar).unwrap());
        zip.start_file("lang/ru_RU.lang", zip::write::SimpleFileOptions::default()).unwrap();
        zip.finish().unwrap();
        assert_eq!(named("ru_ru", "1.5.2"), "ru_RU");
        assert_eq!(named("rpr", "1.5.2"), "en_US");
        assert_eq!(named("be_by", "1.5.2"), "en_US");
        fs::remove_file(&options).unwrap();
        assert!(!speak(root.path(), root.path(), "1.5.2").unwrap() && !options.exists());
    }

    #[test]
    fn an_old_game_that_stands_with_its_report_has_fallen() {
        let root = tempfile::tempdir().unwrap();
        let began = std::time::SystemTime::now() - std::time::Duration::from_secs(5);
        assert!(!fallen_old(root.path(), "1.5.2", began));
        let reports = root.path().join("crash-reports");
        fs::create_dir_all(&reports).unwrap();
        fs::write(reports.join("crash-2026-12-28_16.41.43-client.txt"), "---- Minecraft Crash Report ----").unwrap();
        assert!(fallen_old(root.path(), "1.5.2", began));
        assert!(!fallen_old(root.path(), "1.5.2", began + std::time::Duration::from_secs(60)));
        assert!(!fallen_old(root.path(), "1.12.2", began) && !fallen_old(root.path(), "26.4", began));
    }

    #[test]
    fn a_game_vulkan_fails_goes_on_with_opengl() {
        // Forge 64.1.8 for 26.1.2 with the pack of a server.
        let small = "java.util.concurrent.CompletionException: java.lang.IllegalArgumentException: mipLevels must be at most 4 for a texture of width 5 and height 14 (asked for 5 mipLevels)\n\tat java.base/java.util.concurrent.CompletableFuture.wrapInCompletionException(CompletableFuture.java:323)";
        assert_eq!(diagnose(small), Crash::Mips(3));
        let home = tempfile::tempdir().unwrap();
        let options = home.path().join("options.txt");
        fs::write(&options, "version:4790\nmipmapLevels:4\nfov:0.0\n").unwrap();
        assert!(repair(home.path(), &Crash::Mips(3)).unwrap().is_some());
        assert_eq!(fs::read_to_string(&options).unwrap(), "version:4790\nmipmapLevels:3\nfov:0.0\n");
        assert_eq!(repair(home.path(), &Crash::Mips(3)).unwrap(), None, "it has not helped");
        assert_eq!(diagnose("com.mojang.renderpearl.api.device.GpuDeviceLossException: VK_ERROR_DEVICE_LOST: failed to present image"), Crash::Vulkan);
        assert_eq!(diagnose("[Render thread/INFO]: Vulkan device: GeForce, VK_ERROR_DEVICE_LOST handling enabled"), Crash::Unknown);
        let phone = "[Render thread/ERROR]: Failed to create backend Vulkan\ncom.mojang.renderpearl.api.device.BackendCreationException: Device missing capabilities\n";
        assert_eq!(diagnose(phone), Crash::Unknown);
        assert_eq!(
            diagnose(&format!("{phone}[Render thread/ERROR]: Failed to create backend OpenGL\ncom.mojang.renderpearl.api.device.BackendCreationException: Failed to create window for OpenGL context: Could not fetch native window")),
            Crash::Vulkan
        );
        let root = tempfile::tempdir().unwrap();
        let options = root.path().join("options.txt");
        fs::write(&options, "version:4500\npreferredGraphicsBackend:\"default\"\nfov:0.0\n").unwrap();
        assert!(repair(root.path(), &Crash::Vulkan).unwrap().is_some());
        assert_eq!(fs::read_to_string(&options).unwrap(), "version:4500\npreferredGraphicsBackend:\"opengl\"\nfov:0.0\n");
        assert_eq!(repair(root.path(), &Crash::Vulkan).unwrap(), None);
    }

    #[test]
    fn a_new_profile_starts_in_the_language_of_the_player() {
        let root = tempfile::tempdir().unwrap();
        let game = |id: &str| root.path().join("profiles").join(id).join(".minecraft");
        let text = |id: &str| fs::read_to_string(game(id).join("options.txt")).unwrap_or_default();
        // Linux gives files written one right after another the same time, and here the last one counts.
        let (began, later) = (std::time::SystemTime::now(), std::cell::Cell::new(0));
        let put = |path: &Path, text: &str| {
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, text).unwrap();
            later.set(later.get() + 1);
            fs::File::options().write(true).open(path).unwrap().set_modified(began + std::time::Duration::from_secs(later.get())).unwrap();
        };
        assert!(greet(root.path(), &game("first")).unwrap());
        assert_eq!(text("first"), "lang:ru_ru\nonboardAccessibility:false\n");
        // The next one speaks as the player has told the one before it.
        put(&game("first").join("options.txt"), "version:4671\r\nlang:uk_ua\r\n");
        assert!(greet(root.path(), &game("second")).unwrap());
        assert_eq!(text("second"), "lang:uk_ua\nonboardAccessibility:false\n");
        // What the game has written stays, what others have put there before it is kept.
        assert!(!greet(root.path(), &game("first")).unwrap());
        assert_eq!(text("first"), "version:4671\r\nlang:uk_ua\r\n");
        put(&game("third").join("options.txt"), "resourcePacks:[\"a\"]\n");
        assert!(greet(root.path(), &game("third")).unwrap());
        assert_eq!(text("third"), "resourcePacks:[\"a\"]\nlang:uk_ua\nonboardAccessibility:false\n");
        // A modpack with settings for its first start.
        for (id, own) in [("fourth", "config/yosbr/options.txt"), ("fifth", "configureddefaults/options.txt")] {
            put(&game(id).join(own), "lang:en_us\n");
            assert!(!greet(root.path(), &game(id)).unwrap() && !game(id).join("options.txt").exists(), "{own}");
        }
        // A language that is no language does not spread.
        put(&game("sixth").join("options.txt"), "lang:../../x\n");
        assert!(greet(root.path(), &game("seventh")).unwrap() && text("seventh").starts_with("lang:ru_ru\n"));
    }

    #[test]
    fn turns_the_early_window_off_and_keeps_the_rest() {
        let root = tempfile::tempdir().unwrap();
        let game = root.path().join(".minecraft");
        let crash = Crash::EarlyWindow;
        assert!(repair(&game, &crash).unwrap().is_some());
        let fml = game.join("config/fml.toml");
        assert_eq!(fs::read_to_string(&fml).unwrap(), "earlyWindowControl = false\n");
        fs::write(&fml, "#Early window\nearlyWindowControl = true\nearlyWindowProvider = \"fmlearlywindow\"\n").unwrap();
        repair(&game, &crash).unwrap();
        assert_eq!(
            fs::read_to_string(&fml).unwrap(),
            "#Early window\nearlyWindowControl = false\nearlyWindowProvider = \"fmlearlywindow\"\n"
        );
        assert_eq!(repair(&game, &Crash::Unknown).unwrap(), None);

        // Java's report: its head and the thread, never the command line with the key of the player.
        let before = std::time::SystemTime::now() - std::time::Duration::from_secs(5);
        assert_eq!(native_report(&game, before), "");
        let report = "#\n# A fatal error\n# Problematic frame:\n# C  [nvoglv64.dll+0x1]\n#\n\n---------------  S U M M A R Y ------------\n\nCommand Line: --accessToken abc\n\n---------------  T H R E A D  ---------------\n\nCurrent thread (0x1):  JavaThread \"Render thread\"\nC  [nvoglv64.dll+0x1]\nRegisters:\nRAX=0x1\n---------------  P R O C E S S  ---------------\nUser: me\n";
        fs::write(game.join("hs_err_pid12.log"), report).unwrap();
        let told = native_report(&game, before);
        assert!(told.contains("# C  [nvoglv64.dll+0x1]") && told.contains("Render thread"), "{told}");
        assert!(!told.contains("accessToken") && !told.contains("RAX") && !told.contains("User"), "{told}");
        assert_eq!(native_report(&game, std::time::SystemTime::now() + std::time::Duration::from_secs(60)), "");
        let said = Crash::Unknown.or_native(&told).explain("1");
        assert!(said.contains("nvoglv64.dll") && said.contains("видеодрайвер"), "{said}");
        // Forge before 1.13 keeps the switch in a file of its own.
        let old = tempfile::tempdir().unwrap();
        let splash = old.path().join("config/splash.properties");
        fs::create_dir_all(splash.parent().unwrap()).unwrap();
        fs::write(&splash, "rotate=false\nenabled=true\n").unwrap();
        let said = "Description: Initializing game\n\nSplashProgress has detected a error loading Minecraft.\nThis can sometimes be caused by bad video drivers.";
        assert!(repair(old.path(), &diagnose(said)).unwrap().is_some());
        assert_eq!(fs::read_to_string(&splash).unwrap(), "rotate=false\nenabled=false\n");
        assert!(!old.path().join("config/fml.toml").exists());
    }

    #[test]
    fn sweeps_the_memory_of_a_running_game_where_there_is_room() {
        let strong = Machine { java: 25, memory: 16200, threads: 12, moves: true, left: 9000 };
        let flags = |machine, smooth| jvm_args(Share { heap: 4096, disk: false }, &[], machine, smooth)[1..].to_vec();
        let short_pauses = [&COLLECTOR[..], &SPARING].concat();
        assert_eq!(flags(strong, false), ["-XX:+UseZGC", SPARING[0], SPARING[1]]);
        for weak in [Machine { memory: 8000, ..strong }, Machine { threads: 4, ..strong }, Machine { moves: false, ..strong }, Machine { left: 6000, ..strong }] {
            assert_eq!(flags(weak, false), short_pauses);
        }
        // Before 26.1 only the player's word turns it on, and Java 17 does it worse than pauses.
        assert_eq!(flags(Machine { java: 21, ..strong }, false), COLLECTOR);
        assert_eq!(flags(Machine { java: 21, ..strong }, true), ["-XX:+UseZGC", "-XX:+ZGenerational"]);
        assert_eq!(flags(Machine { java: 17, ..strong }, true), COLLECTOR);
        // A repair has left the game less than the sweeping needs, or its memory comes from the disk.
        assert_eq!(jvm_args(Share { heap: 2700, disk: false }, &[], strong, true)[1..], short_pauses);
        let disk = jvm_args(Share { heap: 4096, disk: true }, &[], strong, true);
        assert_eq!(disk[1], FROM_DISK);
        assert_eq!(disk[2..], short_pauses);
    }

    #[test]
    fn reads_the_version_of_java_beside_it() {
        let root = tempfile::tempdir().unwrap();
        let java = root.path().join("bin").join("javaw.exe");
        assert_eq!(java_major(&java), 0);
        for (said, major) in [("25.0.5.1", 25), ("21.0.7", 21), ("1.8.0_202", 8), ("17", 17), ("?", 0)] {
            fs::write(root.path().join("release"), format!("IMPLEMENTOR=\"x\"\r\nJAVA_VERSION=\"{said}\"\r\n")).unwrap();
            assert_eq!(java_major(&java), major, "{said}");
        }
    }

    #[test]
    fn puts_the_arguments_of_java_together() {
        let mobile = mobile_jvm_args(&["-cp".into(), "a.jar".into()]);
        assert_eq!(&mobile[..2], &NO_WINDOW);
        assert_eq!(&mobile[2..7], &COLLECTOR[..5]);
        assert_eq!(&mobile[7..], ["-cp", "a.jar"]);
        let chosen = mobile_jvm_args(&["-XX:+UseSerialGC".into(), "-Dfabric.noGui=false".into()]);
        assert_eq!(chosen, ["-XX:+UseSerialGC", "-Dfabric.noGui=false"]);
        let old = Machine { java: 21, memory: 16200, threads: 12, moves: true, left: 9000 };
        let share = Share { heap: 3000, disk: false };
        let args = jvm_args(share, &["-Xmx1G".into(), "-Dx=1".into()], old, false);
        assert_eq!((args[0].as_str(), &args[1..7], &args[7..]), ("-Xmx3000M", &COLLECTOR.map(String::from)[..], &["-Dx=1".to_owned()][..]));
        // A collector the version or the player chose stays alone.
        let own = jvm_args(share, &["-XX:+UseZGC".into(), "-Dx=1".into()], old, true);
        assert_eq!(&own[1..], ["-XX:+UseZGC", "-Dx=1"]);
    }

    #[test]
    fn keeps_the_newest_of_the_files_of_a_mod() {
        let root = tempfile::tempdir().unwrap();
        let game = root.path().join(".minecraft");
        // Of several files of one mod the newest stays.
        let mods = game.join("mods");
        fs::create_dir_all(&mods).unwrap();
        let names = ["jei-15.3.0.4.jar", "jei-15.20.0.27.jar"];
        for name in names {
            fs::write(mods.join(name), b"x").unwrap();
        }
        let doubled = Crash::Duplicates(vec![("jei".to_owned(), names.map(str::to_owned).to_vec())]);
        assert!(repair(&game, &doubled).unwrap().is_some());
        assert!(mods.join(names[1]).exists() && !mods.join(names[0]).exists());
        assert!(mods.join("jei-15.3.0.4.jar.disabled").exists());
        assert!(repair(&game, &doubled).unwrap().is_none());
    }

    #[test]
    fn a_mod_built_for_computers_is_named_on_a_phone() {
        let fall = "java.lang.RuntimeException: Could not execute entrypoint stage 'client' due to errors, provided by 'physicsmod' at 'net.diebuddies.physics.ModExecutorClient'!\n\
            \tat net.fabricmc.loader.impl.FabricLoaderImpl.invokeEntrypoints(FabricLoaderImpl.java:407)\n\
            \tat knot//fudge.notenoughcrashes.fabric.mixinhandlers.ModLoaders.fabricEntrypoints(ModLoaders.java:9)\n\
            Caused by: java.lang.ExceptionInInitializerError\n\
            \tat knot//net.diebuddies.physics.StarterClient.onInitializeClient(StarterClient.java:229)\n\
            \t... 2 more\n\
            Caused by: java.lang.UnsatisfiedLinkError: /data/x/libPhysXJniBindings_64.so: dlopen failed: \"/data/x/libPhysXJniBindings_64.so\" is for EM_X86_64 (62) instead of EM_AARCH64 (183)\n\
            \tat java.base/jdk.internal.loader.NativeLibraries.load(Native Method)\n\
            \n\
            \tSuspected Mods: Minecraft (minecraft), Physics Mod (physicsmod), Fabric Loader (fabricloader), Not Enough Crashes (notenoughcrashes)\n";
        assert_eq!(for_computers(fall), ["physicsmod"]);
        assert_eq!(diagnose(fall), Crash::Suspected(vec!["Physics Mod (physicsmod)".into()]));
        // The same words of a part that the mod does without are no reason of another fall.
        let passed = "[Render thread/WARN]: java.lang.UnsatisfiedLinkError: dlopen failed: library \"libc.so.6\" not found\n\
            java.lang.RuntimeException: Could not execute entrypoint stage 'main' due to errors, provided by 'other'!\n\
            \tat other.Start.run(Start.java:1)\n\
            Caused by: java.lang.NullPointerException\n";
        assert!(for_computers(passed).is_empty());
    }

    #[test]
    fn the_mod_that_refuses_another_is_known() {
        let log = "net.fabricmc.loader.impl.FormattedException: Some of your mods are incompatible with the game or each other!\n\
            More details:\n\
            \t - Mod 'Physics Mod' (physicsmod) 3.1.41 is incompatible with any version before 0.8.7 of mod 'Sodium' (sodium), but a matching version is present: 0.8.4+mc1.21.11!\n";
        assert_eq!(refusals(log), [Refusal { refused: "sodium".into(), by: "physicsmod".into(), instead: Some(">=0.8.7".into()) }]);
    }
}
