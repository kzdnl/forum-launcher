//! The launcher draws its window with WebView2, a part of Windows 10 and 11. Stripped builds of
//! Windows, LTSC and «cleaners» leave it out, and then no window opens and nothing says why.
//! It is looked for before the window: when it is missing, the player gets a question in a
//! window of Windows itself and Microsoft's own small installer does the rest.

use std::{
    ffi::OsString,
    os::windows::ffi::OsStrExt,
    path::Path,
    process::Command,
    ptr::{null, null_mut},
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    FindWindowW, MessageBoxW, PostMessageW, IDOK, IDYES, MB_ICONERROR, MB_ICONQUESTION, MB_OK, MB_OKCANCEL,
    MB_SETFOREGROUND, MB_YESNO, WM_CLOSE,
};

use crate::desktop::win::AFTER;

/// Microsoft's installer of WebView2: two megabytes that bring the rest, for one user without
/// the rights of an administrator.
const INSTALLER: &str = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
/// The whole installer, for x64 and for ARM64. It brings WebView2 in itself, where the small one leaves
/// the work to the updater of Edge, which a system may have lost.
const WHOLE: [&str; 2] = ["https://go.microsoft.com/fwlink/?linkid=2124701", "https://go.microsoft.com/fwlink/?linkid=2099616"];

pub fn wide(text: &str) -> Vec<u16> {
    std::ffi::OsStr::new(text).encode_wide().chain(Some(0)).collect()
}

fn ask(text: &str, kind: u32) -> bool {
    titled("mcLauncher", text, kind)
}

pub fn titled(title: &str, text: &str, kind: u32) -> bool {
    let (text, title) = (wide(&crate::tongue::say(text)), wide(&crate::tongue::say(title)));
    // SAFETY: both strings end with a zero and live across the call.
    let answer = unsafe { MessageBoxW(null_mut(), text.as_ptr(), title.as_ptr(), kind | MB_SETFOREGROUND) };
    matches!(answer, IDYES | IDOK)
}

/// Says that the launcher could not open: without its window nothing else can.
pub fn tell(text: &str) {
    ask(text, MB_OK | MB_ICONERROR);
}

/// With less than this free a game needs what the launcher's window holds.
const LITTLE: u64 = 3072;

/// While a game has the screen of a computer that is short of memory, the pages of the launcher give
/// back what they can: WebView2 empties its stores and lets Windows take the rest. They go on running,
/// only slower at the first look, and have it all again when the player comes back or the game ends.
pub fn rest(app: &tauri::AppHandle, playing: bool) {
    use tauri::Manager;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW as LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL as NORMAL,
    };
    use windows_core::Interface;
    static RESTS: AtomicBool = AtomicBool::new(false);
    let little = || crate::memory::free_memory_mb().is_some_and(|free| free < LITTLE);
    let windows = app.webview_windows();
    let away = !windows.values().any(|w| w.is_focused().unwrap_or(true));
    let low = playing && away && (RESTS.load(Ordering::Relaxed) || little());
    if RESTS.swap(low, Ordering::Relaxed) == low {
        return;
    }
    for window in windows.values() {
        let _ = window.with_webview(move |view| {
            // SAFETY: called on the thread of the window with its own living controller; a WebView2
            // before 114 does not know this interface and says so.
            let _ = unsafe {
                view.controller().CoreWebView2().and_then(|page| page.cast::<ICoreWebView2_19>()).and_then(|page| page.SetMemoryUsageTargetLevel(if low { LOW } else { NORMAL }))
            };
        });
    }
}

fn present() -> bool {
    tauri::webview_version().is_ok()
}

/// Whether the window can be drawn; brings what it needs when the player agrees.
pub fn ready() -> bool {
    if present() {
        return true;
    }
    if !ask(
        "На этом компьютере нет компонента Windows «Microsoft Edge WebView2»: без него окно лаунчера не открывается.\n\nУстановить его сейчас? Это бесплатная программа Microsoft. Нужен интернет, установка займёт пару минут, после неё лаунчер откроется сам.",
        MB_YESNO | MB_ICONQUESTION,
    ) {
        return false;
    }
    let brought = bring();
    if present() {
        return true;
    }
    let said = brought.err().unwrap_or_default();
    crate::faults::tell_last(crate::faults::Note::new("launcher", "webview", said.as_str()), Duration::from_secs(6));
    let why = if said.is_empty() { said } else { format!("\n\nПричина: {said}") };
    if ask(
        &format!("Установить WebView2 не получилось.{why}\n\nСкачать в браузере полный установщик Microsoft, около 300 МБ? Когда он скачается, запустите его: лаунчер откроется сам."),
        MB_YESNO | MB_ICONERROR,
    ) {
        let _ = tauri_plugin_opener::open_url(WHOLE[usize::from(crate::device::arm())], None::<&str>);
        // For half an hour the launcher looks whether the player has run it.
        for _ in 0..900 {
            std::thread::sleep(Duration::from_secs(2));
            if present() {
                std::thread::sleep(Duration::from_secs(3));
                return true;
            }
        }
    }
    false
}

/// What every further try to open the window adds: new files of WebView2, for a power cut or a
/// «cleaner» spoils them and a launcher once opened as administrator holds them; then no video card,
/// whose driver may hang every program that draws with it.
const MEASURES: [(&str, &str); 2] = [
    ("--fresh-window", "Окно открылось с новыми служебными файлами"),
    ("--plain-window", "Окно открылось без видеокарты"),
];
/// The words of Tauri itself for WebView2, and a window without the video card: its pictures are
/// drawn by the processor.
pub const PLAIN: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required --disable-gpu --enable-unsafe-swiftshader";
/// What the earlier tries of this start ran into.
const TOLD: &str = "MCDEV_WINDOW";
const NOTE: &str = "Окно не открылось: WebView2 не отвечает";

/// How many of the measures this try has.
fn taken() -> usize {
    let has = |flag: &str| std::env::args_os().any(|a| a == flag);
    MEASURES.iter().rposition(|(flag, _)| has(flag)).map_or(0, |i| i + 1)
}

/// The driver without which alone the window has opened. A new one is given its chance.
fn card() -> Option<std::path::PathBuf> {
    crate::HOME.get().map(|home| home.join("plain-window"))
}

/// Whether the window is to be drawn without the video card.
pub fn plain() -> bool {
    taken() == MEASURES.len() || card().and_then(|f| std::fs::read_to_string(f).ok()).is_some_and(|known| known == crate::video::driver())
}

/// The launcher opens itself once more with the next measure when the window could not be made;
/// false when none is left or something else has stopped it.
pub fn again(said: &str) -> bool {
    ["WebView2Error", "CreateWebview", "WebView2 error"].iter().any(|sign| said.contains(sign)) && reopen(said)
}

fn reopen(said: &str) -> bool {
    let Some((flag, _)) = MEASURES.get(taken()) else { return false };
    let args = own_args(std::env::args_os().skip(1));
    let said: String = said.chars().map(|c| if c.is_control() { ' ' } else { c }).take(300).collect();
    let told = std::env::var(TOLD).map(|before| format!("{before} · {said}")).unwrap_or(said);
    let pid = std::process::id().to_string();
    let open = |exe| Command::new(exe).args(&args).args([flag, AFTER, &pid]).env(TOLD, &told).spawn();
    std::env::current_exe().and_then(open).is_ok()
}

/// What the player or Windows has started the launcher with, without its own words to itself.
pub fn own_args(given: impl Iterator<Item = OsString>) -> Vec<OsString> {
    let mut given = given;
    let mut own = Vec::new();
    while let Some(arg) = given.next() {
        if arg == AFTER {
            given.next();
        } else if !MEASURES.iter().any(|(flag, _)| arg == *flag) {
            own.push(arg);
        }
    }
    own
}

/// The page of the window has opened.
static SHOWN: AtomicBool = AtomicBool::new(false);

pub fn shown(app: &tauri::AppHandle) {
    if SHOWN.swap(true, Ordering::Relaxed) || taken() == 0 {
        return;
    }
    if taken() == MEASURES.len() {
        let _ = card().map(|file| std::fs::write(file, crate::video::driver()));
    }
    let mut note = crate::faults::Note::new("launcher", "webview", NOTE);
    (note.mended, note.how) = (true, MEASURES[taken() - 1].1.to_owned());
    note.detail = std::env::var(TOLD).unwrap_or_default();
    crate::faults::tell(app, note);
}

/// What the browser of this launcher has done so far. While it grows, the window is on its way.
#[derive(Default, Clone, Copy, Debug)]
struct Work {
    processes: usize,
    /// The time of the processor, in milliseconds.
    time: u64,
    /// Pages of memory it had to fetch: a program that is still being read from the disk does little else.
    pages: u64,
    files: u64,
}

impl Work {
    fn moved(&self, from: &Work) -> bool {
        self.processes != from.processes
            || self.time >= from.time + 60
            || self.pages >= from.pages + 300
            || self.files >= from.files + 60
    }
}

/// With spoiled files or a hanging driver the window stays black for ever without a word of an
/// error. One that stands still is opened anew with the next measure; while it works, the computer
/// is only slow, and the player says what to do. The question goes away as the page opens.
pub fn watch() {
    const STEP: Duration = Duration::from_millis(500);
    // In steps: a computer that has slept meanwhile has not waited for its window.
    const SOON: u32 = 40;
    const STILL: u32 = 24;
    const LONG: u32 = 120;
    static AGREED: AtomicBool = AtomicBool::new(false);
    static ASKED: AtomicBool = AtomicBool::new(false);
    std::thread::spawn(|| {
        let last = taken() == MEASURES.len();
        let (mut waited, mut still, mut patience, mut seen) = (0, 0, LONG, Work::default());
        loop {
            std::thread::sleep(STEP);
            if SHOWN.load(Ordering::Relaxed) {
                return close_question();
            }
            let now = work();
            waited += 1;
            still += 1;
            if now.moved(&seen) {
                (still, seen) = (0, now);
            }
            let stands = waited >= SOON && still >= STILL;
            if stands && !last || AGREED.load(Ordering::Relaxed) {
                let version = tauri::webview_version().unwrap_or_default();
                let said = format!("WebView2 {version}: {} с, из них без движения {}, процессов {}", waited / 2, still / 2, now.processes);
                stop_browser();
                if !reopen(&said) {
                    let mut note = crate::faults::Note::new("launcher", "webview", NOTE);
                    note.detail = std::env::var(TOLD).map(|before| format!("{before} · {said}")).unwrap_or(said);
                    crate::faults::tell_last(note, Duration::from_secs(6));
                }
                std::process::exit(1);
            }
            if (stands || waited >= patience) && !ASKED.swap(true, Ordering::Relaxed) {
                patience = waited + LONG;
                std::thread::spawn(move || {
                    let text = if last {
                        "Окно лаунчера не открывается ни с новыми файлами, ни без видеокарты: не отвечает компонент Windows «Microsoft Edge WebView2».\n\nПерезагрузите компьютер. Если не поможет: Параметры → Приложения → Microsoft Edge WebView2 Runtime → Изменить → Исправить. Антивирусу скажите, что лаунчеру можно доверять.\n\nЗакрыть лаунчер? «Отмена» — подождать ещё."
                    } else {
                        "Окно лаунчера открывается дольше обычного: компьютер ещё читает его файлы.\n\nОткрыть заново с чистыми? Ник, профили и миры останутся на месте. «Отмена» — подождать ещё."
                    };
                    if titled(TITLE, text, MB_OKCANCEL | MB_ICONQUESTION) && !SHOWN.load(Ordering::Relaxed) {
                        AGREED.store(true, Ordering::Relaxed);
                    } else if !last {
                        ASKED.store(false, Ordering::Relaxed);
                    }
                });
            }
        }
    });
}

const TITLE: &str = "mcLauncher открывается";

fn close_question() {
    let title = wide(TITLE);
    // SAFETY: the title ends with a zero; a window that is gone is no window at all.
    unsafe {
        let question = FindWindowW(null(), title.as_ptr());
        if !question.is_null() {
            PostMessageW(question, WM_CLOSE, 0, 0);
        }
    }
}

/// The processes of this launcher's own browser, the first of them first.
fn browser() -> Vec<u32> {
    use windows_sys::Win32::{
        Foundation::{CloseHandle, INVALID_HANDLE_VALUE},
        System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS},
    };
    let name: Vec<u16> = "msedgewebview2.exe".encode_utf16().collect();
    let mut all = Vec::new();
    // SAFETY: the record carries its size, and the handle opened here is closed here.
    unsafe {
        let list = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if list == INVALID_HANDLE_VALUE {
            return Vec::new();
        }
        let mut one: PROCESSENTRY32W = std::mem::zeroed();
        one.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut more = Process32FirstW(list, &mut one);
        while more != 0 {
            if one.szExeFile.starts_with(&name) {
                all.push((one.th32ProcessID, one.th32ParentProcessID));
            }
            more = Process32NextW(list, &mut one);
        }
        CloseHandle(list);
    }
    descendants(std::process::id(), &all)
}

/// Those who come from a process, by who started whom.
fn descendants(of: u32, all: &[(u32, u32)]) -> Vec<u32> {
    let mut found = vec![of];
    let mut next = 0;
    while next < found.len() {
        let parent = found[next];
        found.extend(all.iter().filter(|(id, from)| *from == parent && *id != parent).map(|(id, _)| *id).filter(|id| !found.contains(id)).collect::<Vec<_>>());
        next += 1;
    }
    found.split_off(1)
}

fn work() -> Work {
    use windows_sys::Win32::{
        Foundation::{CloseHandle, FILETIME},
        System::{
            ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS},
            Threading::{GetProcessIoCounters, GetProcessTimes, OpenProcess, IO_COUNTERS, PROCESS_QUERY_LIMITED_INFORMATION},
        },
    };
    let processes = browser();
    let mut all = Work { processes: processes.len(), ..Work::default() };
    for id in processes {
        // SAFETY: every record is of the size its call is told, and the handle is closed here.
        unsafe {
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, id);
            if process.is_null() {
                continue;
            }
            let (mut made, mut ended, mut system, mut own): (FILETIME, FILETIME, FILETIME, FILETIME) = std::mem::zeroed();
            if GetProcessTimes(process, &mut made, &mut ended, &mut system, &mut own) != 0 {
                let of = |t: FILETIME| (u64::from(t.dwHighDateTime) << 32 | u64::from(t.dwLowDateTime)) / 10_000;
                all.time += of(system) + of(own);
            }
            let mut memory: PROCESS_MEMORY_COUNTERS = std::mem::zeroed();
            if GetProcessMemoryInfo(process, &mut memory, std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32) != 0 {
                all.pages += u64::from(memory.PageFaultCount);
            }
            let mut files: IO_COUNTERS = std::mem::zeroed();
            if GetProcessIoCounters(process, &mut files) != 0 {
                all.files += files.ReadOperationCount + files.WriteOperationCount + files.OtherOperationCount;
            }
            CloseHandle(process);
        }
    }
    all
}

/// Ends the browser part this launcher has started: one that hangs outlives its window and would
/// hold the files at every next start.
fn stop_browser() {
    use windows_sys::Win32::{
        Foundation::CloseHandle,
        System::Threading::{OpenProcess, TerminateProcess, PROCESS_TERMINATE},
    };
    for id in browser() {
        // SAFETY: the handle opened here is closed here.
        unsafe {
            let process = OpenProcess(PROCESS_TERMINATE, 0, id);
            if !process.is_null() {
                TerminateProcess(process, 1);
                CloseHandle(process);
            }
        }
    }
}

/// Gives the window new files when the launcher has opened itself for that; those put aside go
/// away at the next usual start.
pub fn renew() {
    let Some(home) = crate::HOME.get() else { return };
    if taken() == 0 {
        let old = home.join("EBWebView.old");
        std::thread::spawn(move || std::fs::remove_dir_all(&old).or_else(|_| std::fs::remove_file(&old)));
    } else if !put_aside(home) {
        std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", home.join("EBWebView.2"));
    }
}

/// Puts the files that did not open aside. What the page itself has written, the nick and the
/// settings, stays; false when another program holds them.
fn put_aside(home: &Path) -> bool {
    let (view, old) = (home.join("EBWebView"), home.join("EBWebView.old"));
    let _ = std::fs::remove_dir_all(&old).or_else(|_| std::fs::remove_file(&old));
    for _ in 0..20 {
        if !view.exists() || std::fs::rename(&view, &old).is_ok() {
            let kept = Path::new("Default").join("Local Storage").join("leveldb");
            let _ = copy(&old.join(&kept), &view.join(&kept));
            return true;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    false
}

fn copy(from: &Path, to: &Path) -> std::io::Result<()> {
    let files: Vec<_> = std::fs::read_dir(from)?.collect::<Result<_, _>>()?;
    std::fs::create_dir_all(to)?;
    for file in files {
        std::fs::copy(file.path(), to.join(file.file_name()))?;
    }
    Ok(())
}

/// Why Microsoft's installer has stopped, and how long what it brings may still be on its way. It is
/// made from Google's Omaha, whose codes these are: with some it leaves the work to another copy of
/// itself, and with one it could not reach the updater of Edge, which may answer the next time.
fn stopped(code: u32) -> (String, Duration) {
    match code {
        0x8004_0710..=0x8004_0712 => ("другая установка компонентов Microsoft Edge ещё не закончилась".into(), Duration::from_secs(300)),
        UNREACHED => ("не отвечает служба обновления Microsoft Edge: её могли отключить программой для настройки Windows".into(), Duration::from_secs(10)),
        _ => (format!("установщик Microsoft закрылся с кодом {code:#x}"), Duration::from_secs(10)),
    }
}
const UNREACHED: u32 = 0x8004_0708;

/// Fetches the installer and waits until it has done its work; it shows the progress itself.
fn bring() -> Result<(), String> {
    let dir = std::env::temp_dir().join(format!("mcdev-webview2-{}", std::process::id()));
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join("MicrosoftEdgeWebview2Setup.exe");
    let done = tauri::async_runtime::block_on(fetch(INSTALLER, &file)).and_then(|()| {
        let mut again = true;
        loop {
            let code = Command::new(&file).arg("/install").status().map_err(|e| e.to_string())?.code().unwrap_or(-1) as u32;
            let (why, wait) = stopped(code);
            // The installer may close before the last file of it is in place.
            for _ in 0..wait.as_millis() / 500 {
                if present() {
                    return Ok(());
                }
                std::thread::sleep(Duration::from_millis(500));
            }
            if code != UNREACHED || !std::mem::take(&mut again) {
                return Err(why);
            }
        }
    });
    let _ = std::fs::remove_dir_all(&dir);
    done
}

async fn fetch(address: &str, file: &Path) -> Result<(), String> {
    let client = crate::net::builder()
        .https_only(true)
        .connect_timeout(Duration::from_secs(12))
        .read_timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;
    let mut last = String::new();
    for _ in 0..3 {
        let got = async { client.get(address).send().await?.error_for_status()?.bytes().await }.await;
        match got {
            // A page of a provider or a cut file is not a program.
            Ok(bytes) if bytes.starts_with(b"MZ") && bytes.len() > 500_000 => {
                return std::fs::write(file, &bytes).map_err(|e| e.to_string());
            }
            Ok(_) => last = "вместо установщика пришёл другой файл".into(),
            Err(e) => last = format!("сайт Microsoft не отвечает ({e})"),
        }
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
    Err(last)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_window_with_new_files_keeps_what_the_page_wrote() {
        let home = tempfile::tempdir().unwrap();
        let kept = Path::new("Default").join("Local Storage").join("leveldb");
        let (view, old) = (home.path().join("EBWebView"), home.path().join("EBWebView.old"));
        std::fs::create_dir_all(view.join(&kept)).unwrap();
        std::fs::write(view.join(&kept).join("000003.log"), "nick").unwrap();
        std::fs::write(view.join("Local State"), "spoiled").unwrap();
        // One left by an earlier time is no obstacle, and neither is a file in its place.
        std::fs::write(&old, "").unwrap();
        assert!(put_aside(home.path()));
        assert_eq!(std::fs::read_to_string(view.join(&kept).join("000003.log")).unwrap(), "nick");
        assert!(!view.join("Local State").exists() && old.join("Local State").exists());
        std::fs::remove_dir_all(&view).unwrap();
        std::fs::write(&view, "").unwrap();
        assert!(put_aside(home.path()) && !view.exists());
    }

    #[test]
    fn the_next_try_gets_only_what_the_player_has_given() {
        let given = |words: &[&str]| own_args(words.iter().map(OsString::from)).into_iter().map(|a| a.into_string().unwrap()).collect::<Vec<_>>();
        assert_eq!(given(&["mcdev://join/7", "--fresh-window", "--after", "12", "--after", "9"]), ["mcdev://join/7"]);
        assert!(given(&["--after"]).is_empty() && given(&[]).is_empty());
    }

    #[test]
    fn a_browser_that_works_is_told_from_one_that_stands() {
        let was = Work { processes: 5, time: 900, pages: 40_000, files: 3_000 };
        assert!(!Work { time: 940, pages: 40_200, files: 3_010, ..was }.moved(&was));
        for now in [Work { processes: 6, ..was }, Work { time: 960, ..was }, Work { pages: 40_300, ..was }, Work { files: 3_060, ..was }] {
            assert!(now.moved(&was), "{now:?}");
        }
        // One child ended while another began, and a parent's number was given to a stranger.
        assert_eq!(descendants(1, &[(5, 4), (2, 1), (4, 2), (3, 2), (9, 8)]), [2, 4, 3, 5]);
        assert!(descendants(1, &[(1, 1), (3, 2)]).is_empty());
    }

    #[test]
    fn the_codes_of_the_installer_in_words() {
        assert!(stopped(-2147219696i32 as u32).1.as_secs() == 300);
        assert!(stopped(-2147219704i32 as u32).0.contains("служба обновления"));
        assert_eq!(stopped(0x8007_0005).0, "установщик Microsoft закрылся с кодом 0x80070005");
    }

    #[test]
    #[ignore = "asks Microsoft"]
    fn the_installer_is_where_it_was() {
        let file = std::env::temp_dir().join("mcdev-webview2-test.exe");
        tauri::async_runtime::block_on(fetch(INSTALLER, &file)).unwrap();
        assert!(std::fs::metadata(&file).unwrap().len() > 500_000);
        std::fs::remove_file(file).unwrap();
    }
}
