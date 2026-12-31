//! What Windows tells of a game that has said nothing itself: whether its window was closed because
//! it did not answer, and whose file it fell in. A program that puts itself into games, such as an
//! overlay or a recorder of the screen, is named to the player, and no mod is blamed for it.

#[cfg(windows)]
use std::path::PathBuf;
use std::path::Path;
use std::time::Duration;

#[cfg(windows)]
use windows_sys::Win32::Storage::FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW};

use crate::crash::Crash;

/// The window did not answer and was closed: STATUS_APPLICATION_HANG, 0xCFFFFFFF, on Windows, and a
/// kill on macOS, as «Force Quit» does it. Linux kills in the same way when the memory is over.
#[cfg(windows)]
const HUNG: Option<i32> = Some(-805_306_369);
#[cfg(target_os = "macos")]
const HUNG: Option<i32> = Some(137);
#[cfg(target_os = "linux")]
const HUNG: Option<i32> = None;

/// The code a game has ended with; a signal counts as in a shell, 128 and its number.
pub fn code(exit: &std::process::ExitStatus) -> Option<i32> {
    #[cfg(windows)]
    return exit.code();
    #[cfg(unix)]
    exit.code().or_else(|| std::os::unix::process::ExitStatusExt::signal(exit).map(|signal| 128 + signal))
}

/// A game that breaks off within this time of its start was not closed by the player: he has not
/// seen it yet.
const EARLY: Duration = Duration::from_secs(90);

/// The end of a game, as the launcher has seen it.
pub struct End<'a> {
    pub code: Option<i32>,
    pub log: &'a str,
    /// Java's own report of a fall in native code.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub report: &'a str,
    #[cfg_attr(not(windows), allow(dead_code))]
    pub process: u32,
    pub ran: Duration,
    /// It has not come to its menu.
    pub loading: bool,
    /// The folder of the launcher: Java and everything the game loads lies there.
    #[cfg_attr(not(windows), allow(dead_code))]
    pub root: &'a Path,
}

/// Looks closer at a fall that the log does not explain.
pub fn judge(crash: Crash, end: &End) -> Crash {
    if HUNG.is_some() && end.code == HUNG {
        return Crash::Hung { loading: end.loading };
    }
    #[cfg(windows)]
    return placed(crash, end);
    #[cfg(not(windows))]
    if crash == Crash::Unknown { unspoken(end) } else { crash }
}

/// Whose file the game fell in.
#[cfg(windows)]
fn placed(crash: Crash, end: &End) -> Crash {
    let place = match &crash {
        Crash::Native(library) => loaded_from(end.report, library),
        Crash::Unknown if end.code.is_some_and(fault) => written_down(end.process),
        _ => return if crash == Crash::Unknown { unspoken(end) } else { crash },
    };
    let Some(place) = place else { return if crash == Crash::Unknown { unspoken(end) } else { crash } };
    let library = place.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    if foreign(&place, end.root) {
        return Crash::Foreign { program: program(&place).unwrap_or_default(), library };
    }
    // Every program falls in Windows' own files; before the first word it says nothing of the game.
    if crash == Crash::Unknown && end.log.trim().is_empty() { Crash::NoWord } else { Crash::Native(library) }
}

fn unspoken(end: &End) -> Crash {
    if end.log.trim().is_empty() {
        Crash::NoWord
    } else if end.code == Some(1) && breaks_off(end.log) {
        Crash::Cut { early: end.ran < EARLY }
    } else {
        Crash::Unknown
    }
}

/// Whether a code is an error of the system: Minecraft itself ends with −1 or 1.
#[cfg(windows)]
fn fault(code: i32) -> bool {
    (0xC000_0000..0xF000_0000).contains(&(code as u32))
}

/// The log stops in the middle of ordinary work: its last line is no error and no goodbye.
fn breaks_off(log: &str) -> bool {
    let last = log.lines().rev().find(|l| !l.trim().is_empty()).unwrap_or_default();
    ["/INFO]", "/WARN]", "/DEBUG]"].iter().any(|level| last.contains(level))
        && !["crash", "Stopping!", "Exception", "Error", "error"].iter().any(|word| last.contains(word))
}

/// Where a library named by Java's report was loaded from: «0x… - 0x… <tab>C:\…\name.dll».
#[cfg(windows)]
fn loaded_from(report: &str, library: &str) -> Option<PathBuf> {
    report.lines().filter(|l| l.starts_with("0x") && l.contains(" - 0x")).find_map(|line| {
        let path = Path::new(line.split_once('\t')?.1.trim());
        path.file_name()?.to_string_lossy().eq_ignore_ascii_case(library).then(|| path.to_owned())
    })
}

/// The file a process fell in, by Windows' own journal of programs. The entry may come a moment
/// after the process has ended.
#[cfg(windows)]
fn written_down(process: u32) -> Option<PathBuf> {
    for turn in 0..4 {
        if turn > 0 {
            std::thread::sleep(Duration::from_millis(600));
        }
        if let Some(place) = journal().and_then(|said| place_in(&said, process)) {
            return Some(place);
        }
    }
    None
}

#[cfg(windows)]
fn journal() -> Option<String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let tool = PathBuf::from(std::env::var_os("SystemRoot")?).join("System32").join("wevtutil.exe");
    let query = "/q:*[System[Provider[@Name='Application Error'] and EventID=1000 and TimeCreated[timediff(@SystemTime) <= 180000]]]";
    let said = std::process::Command::new(tool)
        .args(["qe", "Application", query, "/c:12", "/rd:true", "/f:xml", "/uni:true"])
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(std::process::Stdio::null())
        .output()
        .ok()?;
    let wide: Vec<u16> = said.stdout.chunks_exact(2).map(|b| u16::from_le_bytes([b[0], b[1]])).collect();
    Some(String::from_utf16_lossy(&wide))
}

/// The module of the newest entry about this process. The values are the same in every version of
/// Windows and stand in the same order; the older ones do not name them.
#[cfg(windows)]
fn place_in(said: &str, process: u32) -> Option<PathBuf> {
    said.split("<EventData>").skip(1).find_map(|event| {
        let event = event.split("</EventData>").next()?;
        let values: Vec<String> = event
            .split("<Data")
            .skip(1)
            .map(|part| part.split_once('>').map(|(_, rest)| rest.split("</Data>").next().unwrap_or_default()).map(plain).unwrap_or_default())
            .collect();
        let of = values.get(8)?.trim_start_matches("0x");
        let place = values.get(11).filter(|p| p.contains('\\'))?;
        (u32::from_str_radix(of, 16) == Ok(process)).then(|| PathBuf::from(place))
    })
}

#[cfg(windows)]
fn plain(xml: &str) -> String {
    xml.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&")
}

/// Whether a file belongs to another program: not to Windows, not to the launcher with its Java and
/// its games, and not to what a mod has unpacked for itself.
#[cfg(windows)]
fn foreign(place: &Path, root: &Path) -> bool {
    let low = |p: &Path| p.to_string_lossy().to_lowercase().replace('/', "\\");
    let place = low(place);
    let own = [std::env::var_os("SystemRoot").map(PathBuf::from), Some(root.to_owned()), Some(std::env::temp_dir())];
    place.contains(":\\") && !own.iter().flatten().map(|p| low(p)).any(|own| !own.is_empty() && place.starts_with(&own))
}

/// The name of the program a file belongs to, as its author has written it into the file.
#[cfg(windows)]
fn program(file: &Path) -> Option<String> {
    use std::os::windows::ffi::OsStrExt;
    let wide = |s: &std::ffi::OsStr| s.encode_wide().chain([0]).collect::<Vec<u16>>();
    let name = wide(file.as_os_str());
    // SAFETY: the buffer is as large as Windows asks, and what it points to is read only while it lives.
    unsafe {
        let size = GetFileVersionInfoSizeW(name.as_ptr(), std::ptr::null_mut());
        let mut block = vec![0u8; size as usize];
        if size == 0 || GetFileVersionInfoW(name.as_ptr(), 0, size, block.as_mut_ptr().cast()) == 0 {
            return None;
        }
        let ask = |what: &str| {
            let (what, mut at, mut len) = (wide(what.as_ref()), std::ptr::null_mut(), 0u32);
            (VerQueryValueW(block.as_ptr().cast(), what.as_ptr(), &mut at, &mut len) != 0 && !at.is_null() && len > 0).then_some((at, len as usize))
        };
        let (at, len) = ask("\\VarFileInfo\\Translation")?;
        if len < 4 {
            return None;
        }
        let (language, page) = (at.cast::<u16>().read_unaligned(), at.cast::<u16>().add(1).read_unaligned());
        ["ProductName", "FileDescription"].iter().find_map(|key| {
            let (at, len) = ask(&format!("\\StringFileInfo\\{language:04x}{page:04x}\\{key}"))?;
            let text: Vec<u16> = (0..len).map(|i| at.cast::<u16>().add(i).read_unaligned()).take_while(|c| *c != 0).collect();
            let text: String = String::from_utf16_lossy(&text).trim().chars().take(60).collect();
            (!text.is_empty()).then_some(text)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn end<'a>(code: i32, log: &'a str, report: &'a str) -> End<'a> {
        End { code: Some(code), log, report, process: 1, ran: Duration::from_secs(20), loading: true, root: Path::new("C:\\Users\\Алекс\\AppData\\Local\\launcher") }
    }

    #[cfg(windows)]
    #[test]
    fn a_window_that_did_not_answer() {
        let said = "[12:00:01] [Render thread/INFO]: Reloading ResourceManager: vanilla\n";
        assert_eq!(judge(Crash::Unknown, &end(-805306369, said, "")), Crash::Hung { loading: true });
        // It hung for want of memory all the same, but the code tells of the end.
        assert_eq!(judge(Crash::Unknown, &End { loading: false, ..end(-805306369, said, "") }), Crash::Hung { loading: false });
    }

    #[test]
    fn a_game_that_breaks_off() {
        let said = "[12:00:01] [Datafixer Bootstrap/INFO]: 287 Datafixer optimizations took 981 milliseconds\n[12:00:02] [Render thread/INFO]: Setting user: Steve\n\n";
        assert_eq!(judge(Crash::Unknown, &end(1, said, "")), Crash::Cut { early: true });
        assert_eq!(judge(Crash::Unknown, &End { ran: Duration::from_secs(200), ..end(1, said, "") }), Crash::Cut { early: false });
        for told in ["#@!@# Game crashed! Crash report saved to: #@!@# x.txt\n", "\tat java.lang.Thread.run(Thread.java:1583)\n", "[12:00:03] [Render thread/INFO]: Stopping!\n", "[12:00:03] [main/ERROR]: No\n"] {
            assert_eq!(judge(Crash::Unknown, &end(1, &format!("{said}{told}"), "")), Crash::Unknown, "{told}");
        }
        // Minecraft ends so after a crash it has told of.
        assert_eq!(judge(Crash::Unknown, &end(-1, said, "")), Crash::Unknown);
        assert_eq!(judge(Crash::Unknown, &end(1, " \n", "")), Crash::NoWord);
        assert_eq!(judge(Crash::OutOfMemory, &end(1, "", "")), Crash::OutOfMemory);
    }

    #[cfg(windows)]
    #[test]
    fn a_library_of_another_program() {
        let report = "#\n# C  [RTSSHooks64.dll+0x1b2c]\n0x00007ff6a9c40000 - 0x00007ff6a9c4e000 \tC:\\Users\\Алекс\\AppData\\Local\\launcher\\runtime\\bin\\javaw.exe\n0x00007ffa11110000 - 0x00007ffa11180000 \tD:\\Programs\\RivaTuner Statistics Server\\RTSSHooks64.dll\n0x00007ffa22220000 - 0x00007ffa22280000 \tC:\\Windows\\System32\\atio6axx.dll\n";
        let own = |library: &str| judge(Crash::Native(library.to_owned()), &end(1, "x", report));
        assert_eq!(own("rtsshooks64.dll"), Crash::Foreign { library: "RTSSHooks64.dll".to_owned(), program: String::new() });
        for library in ["atio6axx.dll", "lost.dll", "javaw.exe"] {
            assert_eq!(own(library), Crash::Native(library.to_owned()));
        }
        let root = Path::new("C:\\Games\\launcher");
        assert!(!foreign(&std::env::temp_dir().join("jna-1").join("jna1.dll"), root));
        assert!(!foreign(Path::new("c:/games/Launcher/runtime/jvm.dll"), root));
        assert!(!foreign(Path::new("ntdll.dll"), root));
    }

    #[cfg(windows)]
    #[test]
    fn windows_journal_of_programs() {
        let new = "<Event xmlns='x'><System><EventID>1000</EventID></System><EventData><Data Name='AppName'>javaw.exe</Data><Data Name='AppVersion'>21.0.7.0</Data><Data Name='AppTimeStamp'>1</Data><Data Name='ModuleName'>hook.dll</Data><Data Name='ModuleVersion'></Data><Data Name='ModuleTimeStamp'>2</Data><Data Name='ExceptionCode'>c0000005</Data><Data Name='FaultingOffset'>00c1</Data><Data Name='ProcessId'>0x1A4c</Data><Data Name='ProcessCreationTime'>0x1</Data><Data Name='AppPath'>C:\\j\\javaw.exe</Data><Data Name='ModulePath'>C:\\Program Files\\Rec &amp; Play\\hook.dll</Data><Data Name='IntegratorReportId'>7</Data></EventData></Event>";
        assert_eq!(place_in(new, 0x1a4c), Some(PathBuf::from("C:\\Program Files\\Rec & Play\\hook.dll")));
        assert_eq!(place_in(new, 0x1a4d), None);
        // An older Windows names nothing.
        let old = new.replace("0x1A4c", "1a4c");
        let mut bare = String::new();
        for (n, part) in old.split(" Name='").enumerate() {
            bare.push_str(if n == 0 { part } else { part.split_once('\'').unwrap().1 });
        }
        assert!(bare.contains("<Data>hook.dll</Data>"), "{bare}");
        assert_eq!(place_in(&bare, 0x1a4c), place_in(new, 0x1a4c));
        assert_eq!(place_in("", 1), None);
    }

    #[cfg(windows)]
    #[test]
    fn the_author_of_a_file_names_his_program() {
        let system = PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32");
        assert!(program(&system.join("kernel32.dll")).is_some_and(|name| name.contains("Windows")));
        assert_eq!(program(&system.join("drivers").join("etc").join("hosts")), None);
    }

    /// A program that falls is found in the journal of this very Windows:
    ///   cargo test --lib falls_are_found -- --ignored
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn falls_are_found_in_the_journal_of_windows() {
        if std::env::var_os("MCDEV_FALL").is_some() {
            // SAFETY: this process is started to fall.
            unsafe { std::ptr::null_mut::<u8>().wrapping_add(8).write_volatile(1) };
        }
        use std::os::windows::process::CommandExt;
        // A shell may have told Windows to keep silent about falls, and its programs inherit that.
        const CREATE_DEFAULT_ERROR_MODE: u32 = 0x0400_0000;
        let own = std::env::current_exe().unwrap();
        let mut fall = std::process::Command::new(&own);
        fall.args(["--ignored", "falls_are_found"]).env("MCDEV_FALL", "1").creation_flags(CREATE_DEFAULT_ERROR_MODE);
        let mut child = fall.stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null()).spawn().unwrap();
        let (process, code) = (child.id(), child.wait().unwrap().code());
        let asked = std::time::Instant::now();
        let place = written_down(process);
        println!("code {code:?}, {place:?} in {:?}", asked.elapsed());
        assert_eq!(place.as_deref(), Some(own.as_path()));
        assert_eq!(code, Some(-1073741819));
    }
}
