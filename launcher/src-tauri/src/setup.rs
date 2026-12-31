//! What the program does on Windows without its window. A copy named «mcLauncher-Setup.exe»
//! is the launcher itself: it puts the newest launcher of the site, or itself when the site does
//! not answer, into its permanent folder at once, with shortcuts and an entry in «Приложения», and
//! opens it from there. The entry calls it back with `--uninstall`.

use crate::{
    desktop::{self, win},
    former,
    tongue::say,
    update,
    webview::{titled, wide},
};
use std::{
    fs, io,
    path::{Path, PathBuf},
    ptr::null_mut,
    sync::{Arc, Mutex},
    time::Duration,
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HWND},
    System::{
        LibraryLoader::{GetModuleHandleW, GetProcAddress, LoadLibraryW},
        Registry::{RegDeleteTreeW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_DWORD, REG_SZ, RRF_RT_REG_SZ},
        Threading::{OpenMutexW, SYNCHRONIZATION_SYNCHRONIZE},
    },
    UI::Controls::{
        TASKDIALOGCONFIG, TASKDIALOGCONFIG_0, TASKDIALOG_BUTTON, TDE_CONTENT, TDF_ALLOW_DIALOG_CANCELLATION, TDF_CALLBACK_TIMER, TDF_SHOW_MARQUEE_PROGRESS_BAR,
        TDF_USE_HICON_MAIN, TDM_CLICK_BUTTON, TDM_SET_ELEMENT_TEXT, TDM_SET_MARQUEE_PROGRESS_BAR, TDM_SET_PROGRESS_BAR_MARQUEE, TDM_SET_PROGRESS_BAR_POS,
        TDM_SET_PROGRESS_BAR_RANGE, TDN_CREATED, TDN_TIMER,
    },
    UI::WindowsAndMessaging::{LoadIconW, SendMessageW, IDCANCEL, MB_DEFBUTTON2, MB_ICONERROR, MB_ICONINFORMATION, MB_ICONQUESTION, MB_ICONWARNING, MB_OK, MB_OKCANCEL, MB_YESNO},
};

/// The identifier is of the days of forum-minecraft.ru and stays: the player's data, the key of the
/// sign-in and this entry stand under it.
const ID: &str = "ru.forumminecraft.launcher";
const NAME: &str = desktop::NAME;
const REMOVE: &str = "--uninstall";
const ENTRY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\ru.forumminecraft.launcher";
const LINKS: [&str; 2] = [r"Software\Classes\mcdev", r"Software\Classes\forumcraft"];

/// Whether this start was an errand that is done, so no window is to open.
pub fn errand() -> bool {
    let Ok(exe) = std::env::current_exe() else { return false };
    if std::env::args_os().any(|a| a == REMOVE) {
        uninstall();
        return true;
    }
    let Ok(home) = win::home() else { return false };
    let target = home.join(win::PROGRAM);
    if desktop::same(&exe, &target) {
        // The program is replaced in place by its updates: the entry follows it.
        list(&target, env!("CARGO_PKG_VERSION"));
        former::settle(&home, &target);
        return false;
    }
    if former::leave(&exe, &home) {
        return true;
    }
    if !is_setup(&exe) {
        return false;
    }
    let put = || -> Result<(), String> {
        // An installer found in «Загрузки» a year later must not bring an old version back.
        let own = env!("CARGO_PKG_VERSION");
        let there = word(ENTRY, "DisplayVersion").filter(|v| target.is_file() && update::newer(own, v));
        let aside = tempfile::tempdir().map_err(|e| e.to_string())?;
        let fresh = match newest(crate::net::client()?, aside.path(), &home, there.as_deref().unwrap_or(own)) {
            Answer::Stopped => return Ok(()),
            Answer::Newest(fresh) => fresh,
        };
        let placed = fresh.is_some_and(|(program, version)| {
            // What has come but does not stand yields to what is at hand.
            let done = desktop::swap(&program, &home).is_ok();
            if done {
                list(&target, &version);
            }
            done
        });
        if !placed && there.is_none() {
            desktop::place(&exe, &home, desktop::LOADER_SHA256).map_err(|e| e.to_string())?;
            list(&target, own);
        }
        // Without a shortcut the launcher is installed all the same.
        let _ = win::shortcuts(&target, true, true);
        win::open(&target, &home).map_err(|e| e.to_string())
    };
    match put() {
        Ok(()) => true,
        Err(why) => {
            titled(
                NAME,
                &format!("Установить лаунчер в папку программ не получилось.\n\nПричина: {why}\n\nОн откроется прямо отсюда, играть можно и так."),
                MB_OK | MB_ICONWARNING,
            );
            false
        }
    }
}

fn is_setup(exe: &Path) -> bool {
    exe.file_stem().and_then(|n| n.to_str()).is_some_and(|n| n.to_lowercase().contains("setup"))
}

/// What the player has decided about the newest version, and what the site has given.
enum Answer {
    /// The program and its version; none when nothing is newer or the site cannot be reached.
    Newest(Option<(PathBuf, String)>),
    Stopped,
}

/// What the window with the bar shows, told by the work behind it.
#[derive(Default)]
struct Going {
    text: String,
    part: Option<u32>,
    over: bool,
    /// What the window has already, so that it is not drawn anew at every tick.
    shown: (String, Option<u32>),
}

/// Fetches the newest launcher in front of the player. A site that answers «nothing newer» at once
/// is not worth a window.
fn newest(http: reqwest::Client, aside: &Path, home: &Path, have: &str) -> Answer {
    let going = Arc::new(Mutex::new(Going { text: say("Проверяю, нет ли версии новее…"), ..Going::default() }));
    let (told, aside, home, have) = (going.clone(), aside.to_owned(), home.to_owned(), have.to_owned());
    let mut job = tauri::async_runtime::spawn(async move {
        let heard = told.clone();
        let said = move |report: crate::net::Report| {
            let mut going = heard.lock().unwrap_or_else(|e| e.into_inner());
            let of = |bytes: u64| format!("{:.1}", bytes as f64 / 1048576.0).replace('.', ",");
            going.text = say(&report.text);
            if let (Some(done), Some(total)) = (report.done, report.total.filter(|n| *n > 0)) {
                going.text = say(&format!("{} · {} из {} МБ", report.text, of(done), of(total)));
                going.part = Some((done.min(total) * 1000 / total) as u32);
            }
        };
        let done = update::newest(&http, &aside, &home, &have, &said).await;
        told.lock().unwrap_or_else(|e| e.into_inner()).over = true;
        done
    });
    let quick = tauri::async_runtime::block_on(async { tokio::time::timeout(Duration::from_millis(900), &mut job).await });
    let done = match quick {
        Ok(done) => done,
        Err(_) => match window(&going) {
            Some(pressed) => {
                // What the work holds open is given back before its folder goes.
                job.abort();
                let _ = tauri::async_runtime::block_on(job);
                return if pressed == SKIP { Answer::Newest(None) } else { Answer::Stopped };
            }
            None => tauri::async_runtime::block_on(job),
        },
    };
    Answer::Newest(match done {
        Ok(Ok(fresh)) => fresh,
        // The launcher opens in a moment and tells the site of what was kept here.
        Ok(Err(why)) => {
            if let Some(note) = crate::faults::Note::stopped("setup", &why) {
                crate::faults::tell_last(note, Duration::ZERO);
            }
            None
        }
        Err(_) => None,
    })
}

const SKIP: i32 = 101;

/// The window of Windows with a bar and two buttons. It closes by itself when the work is over;
/// none is answered then, and also where Windows has no such window.
fn window(going: &Mutex<Going>) -> Option<i32> {
    type Shows = unsafe extern "system" fn(*const TASKDIALOGCONFIG, *mut i32, *mut i32, *mut i32) -> i32;
    let texts = ["mcLauncher", "Устанавливаю mcLauncher", "Поставить без обновления", "Отмена"].map(|t| wide(&say(t)));
    let first = wide(&going.lock().unwrap_or_else(|e| e.into_inner()).text);
    let buttons = [TASKDIALOG_BUTTON { nButtonID: SKIP, pszButtonText: texts[2].as_ptr() }, TASKDIALOG_BUTTON { nButtonID: IDCANCEL, pszButtonText: texts[3].as_ptr() }];
    let mut pressed = 0;
    // SAFETY: the function is looked up by its name and has this shape (commctrl.h); an older library
    // has none, and the start of the program does not depend on it. Every text, the buttons and what
    // the window is told of live until it closes.
    let shown = unsafe {
        let program = GetModuleHandleW(std::ptr::null());
        let library = LoadLibraryW(wide("comctl32.dll").as_ptr());
        let shows: Shows = std::mem::transmute(GetProcAddress(library, c"TaskDialogIndirect".as_ptr().cast())?);
        let config = TASKDIALOGCONFIG {
            cbSize: std::mem::size_of::<TASKDIALOGCONFIG>() as u32,
            hInstance: program,
            dwFlags: TDF_ALLOW_DIALOG_CANCELLATION | TDF_CALLBACK_TIMER | TDF_SHOW_MARQUEE_PROGRESS_BAR | TDF_USE_HICON_MAIN,
            pszWindowTitle: texts[0].as_ptr(),
            // The icon of the program has this number in every build of Tauri.
            Anonymous1: TASKDIALOGCONFIG_0 { hMainIcon: LoadIconW(program, 32512 as *const u16) },
            pszMainInstruction: texts[1].as_ptr(),
            pszContent: first.as_ptr(),
            cButtons: buttons.len() as u32,
            pButtons: buttons.as_ptr(),
            nDefaultButton: IDCANCEL,
            pfCallback: Some(tick),
            lpCallbackData: std::ptr::from_ref(going) as isize,
            ..std::mem::zeroed()
        };
        shows(&config, &mut pressed, null_mut(), null_mut())
    };
    (shown == 0 && !going.lock().unwrap_or_else(|e| e.into_inner()).over).then_some(pressed)
}

/// Five times a second the window looks at what the work has told.
unsafe extern "system" fn tick(window: HWND, what: u32, _: usize, _: isize, going: isize) -> i32 {
    // SAFETY: `window` gives its own `going`, which outlives the window it opens.
    let going = unsafe { &*(going as *const Mutex<Going>) };
    // A message is sent with the lock given back: the window answers by calling here again.
    let mut tell = Vec::new();
    let mut text = Vec::new();
    if what == TDN_CREATED as u32 {
        tell.push((TDM_SET_PROGRESS_BAR_MARQUEE, 1, 30));
    } else if what == TDN_TIMER as u32 {
        let mut going = going.lock().unwrap_or_else(|e| e.into_inner());
        if going.over {
            tell.push((TDM_CLICK_BUTTON, IDCANCEL as usize, 0));
        }
        if going.shown.0 != going.text {
            text = wide(&going.text);
            tell.push((TDM_SET_ELEMENT_TEXT, TDE_CONTENT as usize, text.as_ptr() as isize));
        }
        if let Some(part) = going.part.filter(|_| going.shown.1 != going.part) {
            if going.shown.1.is_none() {
                tell.push((TDM_SET_MARQUEE_PROGRESS_BAR, 0, 0));
                tell.push((TDM_SET_PROGRESS_BAR_RANGE, 0, 1000 << 16));
            }
            tell.push((TDM_SET_PROGRESS_BAR_POS, part as usize, 0));
        }
        going.shown = (going.text.clone(), going.part);
    }
    for (message, a, b) in tell {
        // SAFETY: the window is alive while it calls, and the text lives until it is read.
        unsafe { SendMessageW(window, message as u32, a, b) };
    }
    drop(text);
    0
}

/// The launcher's line in Параметры → Приложения.
pub fn list(target: &Path, version: &str) {
    let program = target.display().to_string();
    let folder = target.parent().unwrap_or(target).display().to_string();
    let size = fs::metadata(target).map_or(0, |m| (m.len() / 1024) as u32);
    let quoted = format!("\"{program}\"");
    for (name, text) in [
        ("DisplayName", NAME),
        ("DisplayVersion", version),
        ("Publisher", "mcDev"),
        ("DisplayIcon", &quoted),
        ("InstallLocation", &folder),
        ("URLInfoAbout", "https://mcdev.su/launcher/"),
        ("UninstallString", &format!("{quoted} {REMOVE}")),
    ] {
        let data = wide(text);
        set(name, REG_SZ, data.as_ptr().cast(), data.len() * 2);
    }
    for (name, number) in [("NoModify", 1), ("NoRepair", 1), ("EstimatedSize", size)] {
        set(name, REG_DWORD, (&raw const number).cast(), 4);
    }
}

fn set(name: &str, kind: u32, data: *const std::ffi::c_void, bytes: usize) {
    let (key, name) = (wide(ENTRY), wide(name));
    // SAFETY: the names end with a zero, and the data lives across the call and has this size.
    unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), kind, data, bytes as u32) };
}

fn word(key: &str, name: &str) -> Option<String> {
    let (key, name) = (wide(key), wide(name));
    let mut buf = [0u16; 1024];
    let mut size = std::mem::size_of_val(&buf) as u32;
    // SAFETY: both names end with a zero, and size is the buffer's length in bytes.
    let rc = unsafe { RegGetValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), RRF_RT_REG_SZ, null_mut(), buf.as_mut_ptr().cast(), &mut size) };
    (rc == 0).then(|| String::from_utf16_lossy(&buf[..(size as usize / 2).min(buf.len())]).trim_end_matches('\0').to_owned())
}

/// Whether a launcher is open: it holds this name for the rule of one window.
fn open() -> bool {
    let name = wide(&format!("{ID}-sim"));
    // SAFETY: the name ends with a zero, and the handle is closed at once.
    unsafe {
        let held = OpenMutexW(SYNCHRONIZATION_SYNCHRONIZE, 0, name.as_ptr());
        !held.is_null() && CloseHandle(held) != 0
    }
}

fn uninstall() {
    if !titled(NAME, "Удалить mcLauncher с этого компьютера?", MB_YESNO | MB_ICONQUESTION) {
        return;
    }
    while open() {
        if !titled(NAME, "Лаунчер или игра сейчас открыты. Закройте их и нажмите «ОК».", MB_OKCANCEL | MB_ICONWARNING) {
            return;
        }
    }
    let usual = std::env::var_os("LOCALAPPDATA").map(|d| PathBuf::from(d).join(ID));
    let mut data: Vec<PathBuf> = usual.into_iter().flat_map(|d| [crate::place::data(d.clone()), d]).filter(|d| d.is_dir()).collect();
    data.dedup();
    // The worlds cannot be brought back: «Нет» is the button that Enter presses.
    let all = !data.is_empty()
        && titled(
            NAME,
            "Удалить и сборки, миры, настройки и скачанные версии игры? Вернуть их будет нельзя.\n\n«Нет» — оставить: после новой установки всё будет на своём месте.",
            MB_YESNO | MB_DEFBUTTON2 | MB_ICONWARNING,
        );
    let mut left = Vec::new();
    for id in [&win::DESKTOP, &win::PROGRAMS] {
        if let Some(dir) = win::known(id) {
            for name in [NAME, former::NAME] {
                let _ = fs::remove_file(dir.join(format!("{name}.lnk")));
            }
        }
    }
    if let Ok(home) = win::home() {
        // The links of the site open this program; those of another copy stay.
        for links in LINKS {
            if word(&format!(r"{links}\shell\open\command"), "").is_some_and(|c| c.to_lowercase().contains(&home.display().to_string().to_lowercase())) {
                forget(links);
            }
        }
        for (home, program) in [(former::home(&home), former::PROGRAM), (home, win::PROGRAM)] {
            if let Err(e) = clear(&home, program, &std::env::temp_dir()) {
                left.push(format!("{} ({e})", home.display()));
            }
        }
    }
    if all {
        crate::speed::forget_gpu(&data);
        crate::forget_secrets();
        for dir in data {
            if let Err(e) = crate::net::unheld(|| fs::remove_dir_all(&dir)) {
                left.push(format!("{} ({e})", dir.display()));
            }
        }
    }
    forget(ENTRY);
    if left.is_empty() {
        titled(NAME, if all { "mcLauncher удалён вместе со сборками и мирами." } else { "mcLauncher удалён. Сборки и миры остались на месте." }, MB_OK | MB_ICONINFORMATION);
    } else {
        titled(NAME, &format!("mcLauncher удалён, но часть файлов держит другая программа. Их можно удалить самостоятельно:\n\n{}", left.join("\n")), MB_OK | MB_ICONERROR);
    }
}

fn forget(key: &str) {
    let key = wide(key);
    // SAFETY: the key's name ends with a zero; one that is gone already is fine.
    unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, key.as_ptr()) };
}

/// Removes what the launcher has put into its folder and the folder itself when nothing else is
/// in it. Windows does not delete a program that runs, but lets it be moved away.
pub fn clear(home: &Path, program: &str, aside: &Path) -> io::Result<()> {
    if !home.is_dir() {
        return Ok(());
    }
    let program = home.join(program);
    // The papers come with an update too, and with it one more of them (update.rs).
    for file in ["LICENSE", "NOTICE", "README.md", desktop::WEBVIEW_LOADER].map(|name| home.join(name)).into_iter().chain(["exe.old", "exe.part"].map(|kind| program.with_extension(kind))) {
        let _ = fs::remove_file(file);
    }
    let _ = fs::remove_dir_all(home.join("licenses"));
    if program.is_file() && fs::remove_file(&program).is_err() {
        fs::rename(&program, aside.join(format!("mclauncher-{}.old", std::process::id())))?;
    }
    for _ in 0..8 {
        if fs::read_dir(home)?.next().is_some() || fs::remove_dir(home).is_ok() {
            break;
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_installer_installs_itself() {
        for (name, setup) in [("mcLauncher-Setup.exe", true), ("mclauncher-setup (2).exe", true), ("Forum-Launcher-Setup.exe", true), ("mcLauncher.exe", false), ("forum-launcher.exe", false)] {
            assert_eq!(is_setup(&Path::new(r"C:\Users\Игрок\Downloads").join(name)), setup, "{name}");
        }
    }

    /// Asks the server of MCDEV_SETUP_QA (a port of this computer) in place of the site, with the
    /// window; the manifest of the program has to stand beside the test for it.
    #[test]
    #[ignore = "opens a window"]
    fn the_installer_brings_the_newest_launcher() {
        let port = std::env::var("MCDEV_SETUP_QA").unwrap().parse().unwrap();
        let http = crate::net::builder().danger_accept_invalid_certs(true).resolve("mcdev.su", ([127, 0, 0, 1], port).into()).build().unwrap();
        let (aside, dir) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let home = dir.path().join(NAME);
        let since = std::time::Instant::now();
        match newest(http, aside.path(), &home, "1.0.0") {
            Answer::Stopped => println!("stopped"),
            Answer::Newest(None) => println!("nothing"),
            Answer::Newest(Some((program, version))) => {
                desktop::swap(&program, &home).unwrap();
                let mut there: Vec<_> = fs::read_dir(&home).unwrap().map(|f| f.unwrap().file_name().into_string().unwrap()).collect();
                there.sort();
                println!("version {version}: {}, licence {}", there.join(", "), fs::metadata(home.join("LICENSE")).unwrap().len());
            }
        }
        println!("in {:?}, left aside: {}", since.elapsed(), fs::read_dir(aside.path()).unwrap().count());
    }

    #[test]
    fn a_removed_launcher_leaves_only_what_is_not_its_own() {
        let (dir, aside) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let home = dir.path().join(NAME);
        fs::create_dir_all(home.join("licenses")).unwrap();
        for name in [win::PROGRAM, "NOTICE", "LICENSE", "README.md", "licenses/three.txt", "mcLauncher.exe.old"] {
            fs::write(home.join(name), "x").unwrap();
        }
        clear(&home, win::PROGRAM, aside.path()).unwrap();
        assert!(!home.exists());
        fs::create_dir_all(&home).unwrap();
        fs::write(home.join(win::PROGRAM), "x").unwrap();
        fs::write(home.join("моё.txt"), "x").unwrap();
        clear(&home, win::PROGRAM, aside.path()).unwrap();
        assert_eq!(fs::read_dir(&home).unwrap().count(), 1);
        clear(&dir.path().join("none"), win::PROGRAM, aside.path()).unwrap();
    }
}
