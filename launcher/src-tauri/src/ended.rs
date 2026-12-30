//! What ends the launcher of macOS and Linux without a word: a fall in native code, or a program
//! that is gone before its window. No code of its own runs then, so every start leaves a mark, and
//! the next one tells the forum how the last has ended, with the report that macOS writes about a
//! fall. The game is read the same way: an abort in a library of macOS leaves no report of Java.

#![cfg_attr(windows, allow(dead_code))]

use crate::faults::{self, Note};
use serde_json::Value;
use std::{
    fs,
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

/// Beside the notes of faults.rs: the version, the second of the start and how far it has come.
const MARK: &str = "began";
const WAITS: &str = "waits";
/// A window that has not opened by then is told about.
const LATE: Duration = Duration::from_secs(60);
/// So far back the first start of this launcher looks for the falls of earlier tries.
const BACK: Duration = Duration::from_secs(7 * 86400);

static SHOWN: AtomicBool = AtomicBool::new(false);

fn mark(home: &Path) -> PathBuf {
    home.join("faults").join(MARK)
}
fn put(home: &Path, at: u64, state: &str) {
    let _ = fs::create_dir_all(home.join("faults"));
    let _ = fs::write(mark(home), format!("{} {at} {state}", env!("CARGO_PKG_VERSION")));
}

/// Tells of the last start and marks this one. It stands behind the check for an open launcher: a
/// second one, which only brings the first to the front, is no start.
#[cfg(not(windows))]
pub fn begin(home: &Path) {
    let before = fs::read_to_string(mark(home)).unwrap_or_default();
    let fall = |since| report("forum-launcher", None, since);
    let note = last(&before, fall);
    let whole = note.as_ref().is_some_and(|note| !note.log.is_empty());
    if let Some(note) = note {
        faults::keep(home, note, faults::now());
    }
    put(home, faults::now(), WAITS);
    let home = home.to_owned();
    std::thread::spawn(move || {
        std::thread::sleep(LATE);
        // A player opens the launcher again at once, and macOS may still be writing its report.
        if let Some(note) = (!whole).then(|| last(&before, fall)).flatten().filter(|note| !note.log.is_empty()) {
            put(&home, faults::now(), if SHOWN.load(Ordering::Relaxed) { "shown" } else { WAITS });
            faults::tell_last(note, Duration::from_secs(6));
        }
        if !SHOWN.load(Ordering::Relaxed) {
            let mut note = Note::new("launcher", "webview", "Окно лаунчера не открылось за минуту");
            note.detail = tauri::webview_version().unwrap_or_default();
            faults::tell_last(note, Duration::from_secs(6));
        }
    });
}

/// The page of the window has opened.
pub fn shown(home: &Path) {
    if !SHOWN.swap(true, Ordering::Relaxed) {
        put(home, faults::now(), "shown");
    }
}

/// The system has ended the process that draws the page: the window would stay white. It is loaded
/// anew, but not for ever.
#[cfg(target_os = "macos")]
pub fn redraw(page: &tauri::Webview) {
    static TIMES: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
    let again = TIMES.fetch_add(1, Ordering::Relaxed) < 3 && page.reload().is_ok();
    let mut note = Note::new("launcher", "page", "Окно лаунчера перестало рисоваться");
    if again {
        (note.mended, note.how) = (true, "Открыли страницу окна заново".into());
    }
    faults::tell(tauri::Manager::app_handle(page), note.with(&report("com.apple.WebKit.WebContent", None, SystemTime::now() - LATE), ""));
}

/// The player has closed the launcher: a window that was still on its way is no fault.
pub fn closed(home: &Path) {
    if !SHOWN.load(Ordering::Relaxed) {
        let _ = fs::remove_file(mark(home));
    }
}

/// How the start with this mark has ended, when it was not the player who ended it.
fn last(mark: &str, report: impl Fn(SystemTime) -> String) -> Option<Note> {
    let mut words = mark.split(' ');
    let version = words.next().unwrap_or_default();
    let since = words.next().and_then(|at| at.parse().ok()).map_or_else(|| SystemTime::now() - BACK, |at| UNIX_EPOCH + Duration::from_secs(at));
    let log = report(since);
    let (kind, message) = match words.next() {
        Some(WAITS) => ("unopened", "Лаунчер закрылся, не показав окна"),
        _ if log.is_empty() => return None,
        _ => ("fell", "Лаунчер неожиданно закрылся"),
    };
    let mut note = Note::new("launcher", kind, message).with(&log, "");
    note.detail = if version.is_empty() { String::new() } else { format!("Forum Launcher {version}") };
    Some(note)
}

/// The newest report of macOS about a fall of the program since then, in the words of `told`.
#[cfg(target_os = "macos")]
pub fn report(program: &str, process: Option<u32>, since: SystemTime) -> String {
    let Some(home) = std::env::var_os("HOME") else { return String::new() };
    let folder = Path::new(&home).join("Library/Logs/DiagnosticReports");
    let mut all: Vec<_> = fs::read_dir(folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|f| {
            let name = f.file_name().to_string_lossy().into_owned();
            name.strip_prefix(program).is_some_and(|rest| rest.starts_with(['-', '_'])) && name.ends_with(".ips")
        })
        .filter_map(|f| {
            let about = f.metadata().ok().filter(|about| about.len() < 8 << 20)?;
            Some((about.modified().ok().filter(|at| *at >= since)?, f.path()))
        })
        .collect();
    all.sort();
    all.iter().rev().take(20).find_map(|(_, file)| told(&fs::read_to_string(file).ok()?, process)).unwrap_or_default()
}
/// Linux keeps such reports for the administrator alone.
#[cfg(target_os = "linux")]
pub fn report(_: &str, _: Option<u32>, _: SystemTime) -> String {
    String::new()
}

/// The same for a game that has just fallen: macOS writes its report a few seconds later.
#[cfg(target_os = "macos")]
pub fn report_of_game(process: u32, since: SystemTime) -> String {
    for _ in 0..12 {
        let said = report("java", Some(process), since);
        if !said.is_empty() {
            return said;
        }
        std::thread::sleep(Duration::from_millis(500));
    }
    String::new()
}

/// A report of macOS in the form in which Java writes its own, so that the launcher and the forum
/// read both alike. Its parts: developer.apple.com, «Interpreting the JSON format of a crash report».
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn told(text: &str, process: Option<u32>) -> Option<String> {
    // These only carry the fall on: the place that matters stands behind them.
    const CARRY: [&str; 6] = ["libsystem_", "CoreFoundation", "libobjc.", "libc++abi", "libdyld", "dyld"];
    let (head, body) = text.split_once('\n')?;
    let (head, body): (Value, Value) = (serde_json::from_str(head).ok()?, serde_json::from_str(body).ok()?);
    if head["bug_type"].as_str() != Some("309") || process.is_some_and(|id| body["pid"].as_u64() != Some(id.into())) {
        return None;
    }
    let word = |v: &Value| v.as_str().unwrap_or_default().to_owned();
    let frames = |list: &Value| -> Vec<(String, u64, String)> {
        let list = list.as_array().map(Vec::as_slice).unwrap_or_default();
        let name = |f: &Value| f["imageIndex"].as_u64().map(|at| word(&body["usedImages"][at as usize]["name"])).filter(|n| !n.is_empty());
        list.iter().map(|f| (name(f).unwrap_or_else(|| "?".into()), f["imageOffset"].as_u64().unwrap_or(0), word(&f["symbol"]))).collect()
    };
    let threads = body["threads"].as_array().map(Vec::as_slice).unwrap_or_default();
    let fallen = body["faultingThread"].as_u64().and_then(|at| threads.get(at as usize)).or_else(|| threads.iter().find(|t| t["triggered"] == true));
    // An error of Objective-C is thrown in one place and ends the program in another.
    let thrown = frames(&body["lastExceptionBacktrace"]);
    let stack = if thrown.is_empty() { fallen.map(|t| frames(&t["frames"])).unwrap_or_default() } else { thrown };
    let line = |(library, offset, symbol): &(String, u64, String)| format!("# C  [{library}+{offset:#x}]  {symbol}\n");
    let signal = Some(word(&body["exception"]["signal"])).filter(|s| s.starts_with("SIG")).unwrap_or_else(|| "SIGKILL".into());
    let mut out = format!("# macOS has ended the program:\n#  {signal} ({}) {}\n", word(&body["exception"]["type"]), word(&body["exception"]["subtype"]));
    if let Some(place) = stack.iter().find(|f| !CARRY.iter().any(|c| f.0.starts_with(c))).or(stack.first()) {
        out += &format!("# Problematic frame:\n{}", line(place));
    }
    let end = &body["termination"];
    out += &format!("Termination: {} {} {}\n", word(&end["namespace"]), end["code"].as_i64().unwrap_or(0), word(&end["indicator"]));
    for said in body["asi"].as_object().into_iter().flat_map(|all| all.values()).filter_map(Value::as_array).flatten().chain(end["reasons"].as_array().into_iter().flatten()) {
        out += &format!("{}\n", word(said).chars().take(600).collect::<String>());
    }
    out += &format!("{}{}\n", word(&body["osVersion"]["train"]), if body["translated"] == true { ", Rosetta" } else { "" });
    out.extend(stack.iter().take(40).map(line));
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fallen(more: &str) -> String {
        format!(
            r#"{{"app_name":"java","timestamp":"2026-12-30 12:00:00.00 +0300","bug_type":"309","os_version":"macOS 15.2"}}
{{"pid":77,"procName":"java","osVersion":{{"train":"macOS 15.2"}},"translated":true,{more}
"exception":{{"type":"EXC_CRASH","signal":"SIGABRT"}},"termination":{{"namespace":"SIGNAL","code":6,"indicator":"Abort trap: 6"}},
"asi":{{"libsystem_c.dylib":["abort() called"]}},"faultingThread":1,
"threads":[{{"frames":[]}},{{"triggered":true,"frames":[{{"imageOffset":16,"symbol":"__pthread_kill","imageIndex":0}},{{"imageOffset":4660,"symbol":"_glfwInitCocoa","imageIndex":1}}]}}],
"usedImages":[{{"name":"libsystem_kernel.dylib"}},{{"name":"libglfw.dylib"}},{{"name":"AppKit"}}]}}"#
        )
    }

    #[test]
    fn a_report_of_macos_reads_like_one_of_java() {
        let said = told(&fallen(""), Some(77)).unwrap();
        assert!(said.contains("#  SIGABRT (EXC_CRASH)") && said.contains("# Problematic frame:\n# C  [libglfw.dylib+0x1234]  _glfwInitCocoa\n"), "{said}");
        assert!(said.contains("Abort trap: 6") && said.contains("abort() called") && said.contains("macOS 15.2, Rosetta"), "{said}");
        assert_eq!(crate::crash::Crash::Unknown.or_native(&said), crate::crash::Crash::Native("libglfw.dylib".into()));
        // What Objective-C has thrown is told by the place that threw it.
        let thrown = told(&fallen(r#""lastExceptionBacktrace":[{"imageOffset":1,"symbol":"objc_exception_throw","imageIndex":0},{"imageOffset":2,"symbol":"-[NSWindow init]","imageIndex":2}],"#), None).unwrap();
        assert!(thrown.contains("# Problematic frame:\n# C  [AppKit+0x2]  -[NSWindow init]"), "{thrown}");
        // The report of another process, of another kind, or cut off.
        assert_eq!(told(&fallen(""), Some(78)), None);
        assert_eq!(told(&fallen("").replacen("309", "288", 1), None), None);
        assert_eq!(told("{\"bug_type\":\"309\"}\n{\"pid\"", None), None);
    }

    #[test]
    fn a_start_that_ended_without_a_word_is_told_by_the_next_one() {
        let home = tempfile::tempdir().unwrap();
        let (home, none) = (home.path(), |_: SystemTime| String::new());
        let text = || fs::read_to_string(mark(home)).unwrap_or_default();
        assert_eq!(last(&text(), none), None);
        // The very first try may have been stopped by the system itself: nothing of ours has run.
        assert_eq!(last(&text(), |_| "# C".into()).unwrap().kind, "fell");
        put(home, 1_798_000_000, WAITS);
        let note = last(&text(), none).unwrap();
        assert_eq!((note.step.as_str(), note.kind.as_str(), note.detail), ("launcher", "unopened", format!("Forum Launcher {}", env!("CARGO_PKG_VERSION"))));
        closed(home);
        assert_eq!(last(&text(), none), None);
        put(home, 1_798_000_000, "shown");
        assert_eq!(last(&text(), none), None);
        let note = last(&text(), |since| if since == UNIX_EPOCH + Duration::from_secs(1_798_000_000) { "# C".into() } else { String::new() }).unwrap();
        assert_eq!((note.kind.as_str(), note.log.as_str()), ("fell", "# C"));
    }
}
