//! Where the launcher lives on a computer: a permanent folder instead of an unpacked
//! archive in Downloads, and shortcuts on the desktop and in the menu.
//!
//! Windows: "install" copies the running program into the user's program folder
//! (%LOCALAPPDATA%\Programs\mcLauncher, no administrator needed), adds shortcuts
//! to the desktop and the Start menu and opens the copy. Updates keep replacing the
//! program in place, as before. Profiles live in the app's data folder, not beside the
//! program, so nothing moves with it. One installed under the former name moves here by
//! itself, see former.rs.

use crate::net::{error, unheld, Result};
use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

#[cfg(any(windows, target_os = "linux"))]
pub(crate) const NAME: &str = "mcLauncher";
#[cfg(any(windows, target_os = "linux"))]
pub(crate) const ABOUT: &str = "Minecraft, моды и серверы mcDev";

#[derive(Serialize, Debug, Default)]
pub struct Placement {
    /// This system has shortcuts the launcher can make.
    supported: bool,
    /// The running program.
    exe: String,
    /// The permanent folder.
    home: String,
    /// Runs from the permanent folder.
    installed: bool,
    /// Another copy is already installed and this one runs from elsewhere.
    installed_elsewhere: bool,
    /// Runs from a temporary folder, as when opened straight from the archive.
    temporary: bool,
    desktop: bool,
    menu: bool,
}

#[cfg_attr(not(windows), allow(dead_code))]
fn exe(app: &AppHandle) -> Result<PathBuf> {
    tauri::process::current_binary(&app.env()).map_err(error)
}

/// The same file, whatever the letter case and the spelling of the path.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn same(a: &Path, b: &Path) -> bool {
    match (fs::canonicalize(a), fs::canonicalize(b)) {
        (Ok(a), Ok(b)) => a == b,
        _ => false,
    }
}

#[tauri::command]
pub fn placement(app: AppHandle) -> Result<Placement> {
    #[cfg(windows)]
    {
        let exe = exe(&app)?;
        let temporary = exe.starts_with(std::env::temp_dir()) || fs::canonicalize(std::env::temp_dir()).is_ok_and(|t| exe.starts_with(t));
        let home = win::home()?;
        let target = home.join(win::PROGRAM);
        let installed = same(&exe, &target);
        Ok(Placement {
            supported: true,
            exe: crate::safepath::plain(&exe).display().to_string(),
            home: crate::safepath::plain(&home).display().to_string(),
            installed,
            installed_elsewhere: !installed && windows_ready(&home, LOADER_SHA256),
            temporary,
            desktop: win::known(&win::DESKTOP).is_some_and(|d| d.join(format!("{NAME}.lnk")).is_file()),
            menu: win::known(&win::PROGRAMS).is_some_and(|d| d.join(format!("{NAME}.lnk")).is_file()),
        })
    }
    #[cfg(target_os = "linux")]
    {
        let exe = exe(&app)?;
        let temporary = exe.starts_with(std::env::temp_dir());
        let packaged = exe.starts_with("/usr/");
        Ok(Placement {
            supported: true,
            exe: exe.display().to_string(),
            installed: packaged,
            temporary,
            desktop: app.path().desktop_dir().is_ok_and(|d| d.join(linux::FILE).is_file()),
            menu: packaged || app.path().data_dir().is_ok_and(|d| d.join("applications").join(linux::FILE).is_file()),
            ..Default::default()
        })
    }
    #[cfg(not(any(windows, target_os = "linux")))]
    {
        let _ = app;
        Ok(Placement::default())
    }
}

/// Windows: copies the program to its permanent folder, adds both shortcuts and opens
/// the copy once this window has closed.
#[tauri::command]
pub fn install_launcher(app: AppHandle) -> Result<String> {
    #[cfg(windows)]
    {
        let exe = exe(&app)?;
        let home = win::home()?;
        let target = home.join(win::PROGRAM);
        if !same(&exe, &target) {
            place(&exe, &home, LOADER_SHA256).map_err(|e| format!("Не удалось скопировать лаунчер в {}: {e}", home.display()))?;
        }
        let links = win::shortcuts(&target, true, true);
        if same(&exe, &target) {
            links?;
            return Ok("Ярлыки на рабочем столе и в меню «Пуск» готовы".into());
        }
        win::open(&target, &home).map_err(|e| format!("Лаунчер установлен, но не запустился: {e}"))?;
        let quit = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(700));
            quit.exit(0);
        });
        Ok("Лаунчер установлен. Открываю его из новой папки…".into())
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err("Установка нужна только на Windows".into())
    }
}

/// Windows: opens the installed copy instead of this one.
#[tauri::command]
pub fn open_installed(app: AppHandle) -> Result<()> {
    #[cfg(windows)]
    {
        let home = win::home()?;
        let target = home.join(win::PROGRAM);
        if !windows_ready(&home, LOADER_SHA256) {
            return Err("Установленный лаунчер не найден".into());
        }
        win::open(&target, &home).map_err(error)?;
        let quit = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(400));
            quit.exit(0);
        });
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = app;
        Err("Установка нужна только на Windows".into())
    }
}

/// Adds (or, with `on` false, removes) the desktop shortcut or the menu entry.
#[tauri::command]
pub fn set_shortcut(app: AppHandle, place: String, on: bool) -> Result<String> {
    if !matches!(place.as_str(), "desktop" | "menu") {
        return Err("Неизвестное место ярлыка".into());
    }
    let desktop = place == "desktop";
    #[cfg(windows)]
    {
        let exe = exe(&app)?;
        let home = win::home()?;
        let installed = home.join(win::PROGRAM);
        // A shortcut goes to the installed copy when there is one: the running copy may
        // sit in an archive folder that gets deleted.
        let target = if windows_ready(&home, LOADER_SHA256) { installed } else { exe };
        if on {
            win::shortcuts(&target, desktop, !desktop)?;
            Ok(if desktop { "Ярлык на рабочем столе создан" } else { "Лаунчер добавлен в меню «Пуск»" }.into())
        } else {
            let dir = win::known(if desktop { &win::DESKTOP } else { &win::PROGRAMS }).ok_or("Папка не найдена")?;
            let _ = fs::remove_file(dir.join(format!("{NAME}.lnk")));
            Ok("Ярлык удалён".into())
        }
    }
    #[cfg(target_os = "linux")]
    {
        let exe = exe(&app)?;
        let dir = if desktop {
            app.path().desktop_dir().map_err(error)?
        } else {
            app.path().data_dir().map_err(error)?.join("applications")
        };
        let file = dir.join(linux::FILE);
        if !on {
            let _ = fs::remove_file(&file);
            return Ok("Ярлык удалён".into());
        }
        linux::make(&app, &dir, &exe)?;
        Ok(if desktop { "Ярлык на рабочем столе создан" } else { "Лаунчер добавлен в меню приложений" }.into())
    }
    #[cfg(not(any(windows, target_os = "linux")))]
    {
        let _ = (app, on, desktop);
        Err("На этой системе ярлыки делает сама система".into())
    }
}

pub(crate) const WEBVIEW_LOADER: &str = "WebView2Loader.dll";

// The x64 GNU build imports the loader shipped by webview2-com-sys 0.39.1.
// MSVC links it statically. Never install an arbitrary DLL from Downloads.
#[cfg(windows)]
pub(crate) const LOADER_SHA256: Option<&str> = if cfg!(target_env = "gnu") {
    Some("86545b66cdb0603bc26b626fb9ad610cb6e71f28d468f5ea66df23b03dda96d5")
} else {
    None
};

fn checked_loader(dir: &Path, digest: &str) -> std::io::Result<Vec<u8>> {
    use sha2::{Digest, Sha256};
    let loader = dir.join(WEBVIEW_LOADER);
    if fs::metadata(&loader).is_ok_and(|m| m.is_file() && m.len() <= 1024 * 1024) {
        let bytes = fs::read(loader)?;
        if hex::encode(Sha256::digest(&bytes)) == digest {
            return Ok(bytes);
        }
    }
    Err(std::io::Error::new(
        std::io::ErrorKind::InvalidData,
        "Отсутствует или повреждён WebView2Loader.dll. Распакуйте весь ZIP с сайта mcDev и повторите установку.",
    ))
}

#[cfg(any(windows, test))]
pub(crate) fn windows_ready(home: &Path, loader: Option<&str>) -> bool {
    home.join(win_program()).is_file() && loader.is_none_or(|digest| checked_loader(home, digest).is_ok())
}

pub(crate) fn write_loader(dir: &Path, bytes: &[u8]) -> std::io::Result<()> {
    use std::io::Write;
    let target = dir.join(WEBVIEW_LOADER);
    // Windows locks an already loaded library. Identical bytes need no replacement.
    if fs::metadata(&target).is_ok_and(|m| m.len() == bytes.len() as u64) && fs::read(&target)? == bytes {
        return Ok(());
    }
    let mut tmp = tempfile::NamedTempFile::new_in(dir)?;
    tmp.write_all(bytes)?;
    tmp.as_file().sync_all()?;
    tmp.persist(target)?;
    Ok(())
}

/// The licences of the launcher and of what it is made of. The program carries them itself: an
/// installer is one file with nothing beside it.
macro_rules! papers {
    ($($name:literal),+ $(,)?) => { &[$(($name, include_bytes!(concat!("../../", $name)))),+] };
}
#[cfg_attr(not(windows), allow(dead_code))]
const PAPERS: &[(&str, &[u8])] = papers![
    "LICENSE",
    "NOTICE",
    "licenses/Android-runtime.txt",
    "licenses/CustomSkinLoader-15.1-source.tar.gz",
    "licenses/CustomSkinLoader.txt",
    "licenses/FidelityFX-FSR1.txt",
    "licenses/Lucide.txt",
    "licenses/Minetest-Game-items.txt",
    "licenses/Minetest-Game-skin.txt",
    "licenses/mediabunny.txt",
    "licenses/nnnoiseless.txt",
    "licenses/skinview-utils.txt",
    "licenses/skinview3d.txt",
    "licenses/three.txt",
];

/// Puts the program, with its licences beside it, into `home`. The copy is written aside and swapped in, so a cut-off copy never replaces a
/// working program.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn place(exe: &Path, home: &Path, loader: Option<&str>) -> std::io::Result<()> {
    let from = exe.parent().unwrap_or(Path::new("."));
    fs::create_dir_all(home)?;
    if let Some(digest) = loader {
        write_loader(home, &checked_loader(from, digest)?)?;
    }
    swap(exe, home)?;
    // The program stands already: a text that somebody holds open spoils nothing.
    let _ = fs::create_dir_all(home.join("licenses"));
    for (name, text) in PAPERS {
        let _ = fs::write(home.join(name), text);
    }
    Ok(())
}

/// Puts the program alone into `home`, in place of the one that is there.
#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn swap(exe: &Path, home: &Path) -> std::io::Result<()> {
    let target = home.join(win_program());
    let part = target.with_extension("exe.part");
    // Written anew, as every installer does: a copied file would keep the mark of a download,
    // and Windows would ask about the program again at each shortcut.
    let program = fs::read(exe)?;
    unheld(|| fs::write(&part, &program))?;
    let old = target.with_extension("exe.old");
    if target.exists() {
        let _ = fs::remove_file(&old);
        unheld(|| fs::rename(&target, &old))?;
    }
    if let Err(e) = unheld(|| fs::rename(&part, &target)) {
        let _ = fs::rename(&old, &target);
        return Err(e);
    }
    let _ = fs::remove_file(&old);
    Ok(())
}

const fn win_program() -> &'static str {
    "mcLauncher.exe"
}

/// Windows: a copy opened by `install_launcher` waits for the window that started it
/// to close, so the one-window rule lets it in.
pub fn wait_for_previous() {
    #[cfg(windows)]
    win::wait_for_previous();
}

#[cfg(windows)]
pub(crate) mod win {
    use super::{Path, PathBuf, Result, ABOUT, NAME};
    use std::{
        ffi::{c_void, OsString},
        fs,
        os::windows::ffi::OsStringExt,
    };

    pub const PROGRAM: &str = super::win_program();
    pub const AFTER: &str = "--after";

    #[repr(C)]
    pub struct Guid(u32, u16, u16, [u8; 8]);
    pub const DESKTOP: Guid = Guid(0xB4BF_CC3A, 0xDB2C, 0x424C, [0xB0, 0x29, 0x7F, 0xE9, 0x9A, 0x87, 0xC6, 0x41]);
    pub const PROGRAMS: Guid = Guid(0xA77F_5D77, 0x2E2B, 0x44C3, [0xA6, 0xA2, 0xAB, 0xA6, 0x01, 0x05, 0x4A, 0x51]);
    pub const USER_PROGRAM_FILES: Guid = Guid(0x5CD7_AEE2, 0x2219, 0x4A67, [0xB8, 0x5D, 0x6C, 0x9C, 0xE1, 0x56, 0x60, 0xCB]);

    #[link(name = "shell32")]
    extern "system" {
        fn SHGetKnownFolderPath(id: *const Guid, flags: u32, token: *mut c_void, path: *mut *mut u16) -> i32;
    }
    #[link(name = "ole32")]
    extern "system" {
        fn CoTaskMemFree(p: *const c_void);
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut c_void;
        fn WaitForSingleObject(handle: *mut c_void, ms: u32) -> u32;
        fn CloseHandle(handle: *mut c_void) -> i32;
    }

    /// A folder the shell knows, where the user (or their organisation) moved it,
    /// created when it is not there yet.
    pub fn known(id: &Guid) -> Option<PathBuf> {
        const KF_FLAG_CREATE: u32 = 0x8000;
        let mut p: *mut u16 = std::ptr::null_mut();
        // SAFETY: the shell writes a terminated UTF-16 string it allocated, which is
        // read up to its terminator and then freed; it is freed on failure too.
        unsafe {
            let hr = SHGetKnownFolderPath(id, KF_FLAG_CREATE, std::ptr::null_mut(), &mut p);
            if p.is_null() {
                return None;
            }
            let path = (hr >= 0).then(|| {
                let len = (0..).take_while(|&i| *p.add(i) != 0).count();
                PathBuf::from(std::ffi::OsString::from_wide(std::slice::from_raw_parts(p, len)))
            });
            CoTaskMemFree(p as *const c_void);
            path
        }
    }

    pub fn home() -> Result<PathBuf> {
        known(&USER_PROGRAM_FILES)
            .map(|d| d.join(NAME))
            .ok_or_else(|| "Папка программ пользователя не найдена".into())
    }

    pub fn shortcuts(target: &Path, desktop: bool, menu: bool) -> Result<()> {
        let path = target.to_str().ok_or("Путь к лаунчеру не читается")?;
        let folder = target.parent().and_then(Path::to_str).unwrap_or("");
        let bytes = crate::lnk::shortcut(path, folder, ABOUT, crate::lnk::id_list(path).as_deref());
        // Windows may keep programs out of the desktop («Контролируемый доступ к папкам»): the
        // other shortcut is made all the same.
        let mut done = Ok(());
        for (on, id) in [(desktop, &DESKTOP), (menu, &PROGRAMS)] {
            if on {
                done = done.and(known(id).ok_or("Папка для ярлыка не найдена".into()).and_then(|dir| link(&dir, &bytes)));
            }
        }
        done
    }

    fn link(dir: &Path, bytes: &[u8]) -> Result<()> {
        let (file, part) = (dir.join(format!("{NAME}.lnk")), dir.join(format!("{NAME}.lnk.part")));
        fs::write(&part, bytes).and_then(|()| fs::rename(&part, &file)).map_err(|e| {
            let _ = fs::remove_file(&part);
            format!("Windows не дала создать ярлык в папке {}: {e}", dir.display())
        })
    }

    /// Opens the installed copy; it waits for this process to close.
    pub fn open(target: &Path, home: &Path) -> std::io::Result<()> {
        open_with(target, home, Vec::new())
    }

    /// The same with what this process itself was started with.
    pub fn open_with(target: &Path, home: &Path, own: Vec<OsString>) -> std::io::Result<()> {
        std::process::Command::new(target).args(own).arg(AFTER).arg(std::process::id().to_string()).current_dir(home).spawn().map(drop)
    }

    pub fn wait_for_previous() {
        let args: Vec<String> = std::env::args().collect();
        let Some(pid) = args
            .iter()
            .position(|a| a == AFTER)
            .and_then(|i| args.get(i + 1))
            .and_then(|s| s.parse::<u32>().ok())
        else {
            return;
        };
        const SYNCHRONIZE: u32 = 0x0010_0000;
        // SAFETY: a handle opened here is waited on and closed here.
        unsafe {
            let h = OpenProcess(SYNCHRONIZE, 0, pid);
            if !h.is_null() {
                WaitForSingleObject(h, 15_000);
                CloseHandle(h);
            }
        }
    }
}

#[cfg(target_os = "linux")]
pub(crate) mod linux {
    use super::{error, Path, Result, ABOUT, NAME};
    use std::fs;
    use tauri::{AppHandle, Manager};

    pub const FILE: &str = "mclauncher.desktop";

    /// A shortcut of this program in `dir`, with a picture of its own.
    pub fn make(app: &AppHandle, dir: &Path, exe: &Path) -> Result<()> {
        let data = app.path().app_local_data_dir().map_err(error)?;
        fs::create_dir_all(&data).map_err(error)?;
        let icon = data.join("mclauncher.png");
        fs::write(&icon, include_bytes!("../icons/128x128.png")).map_err(error)?;
        fs::create_dir_all(dir).map_err(error)?;
        write(&dir.join(FILE), exe, &icon)
    }

    /// One argument of an Exec line, quoted as the desktop entry format asks.
    pub fn quote(arg: &str) -> String {
        let mut out = String::from("\"");
        for c in arg.chars() {
            if matches!(c, '"' | '`' | '$' | '\\') {
                out.push('\\');
            }
            out.push(c);
        }
        out.push('"');
        out
    }

    pub fn entry(exe: &Path, icon: &Path) -> String {
        format!(
            "[Desktop Entry]\nType=Application\nName={NAME}\nComment={ABOUT}\nExec={} %u\nIcon={}\nTerminal=false\nCategories=Game;\nMimeType=x-scheme-handler/mcdev;x-scheme-handler/forumcraft;\nStartupWMClass=mclauncher\n",
            quote(&exe.display().to_string()).replace('%', "%%"),
            icon.display()
        )
    }

    pub fn write(file: &Path, exe: &Path, icon: &Path) -> Result<()> {
        use std::os::unix::fs::PermissionsExt;
        let part = file.with_extension("desktop.part");
        fs::write(&part, entry(exe, icon)).map_err(error)?;
        fs::set_permissions(&part, fs::Permissions::from_mode(0o755)).map_err(error)?;
        fs::rename(&part, file).map_err(error)?;
        // GNOME opens a desktop file from the desktop only when it is marked trusted.
        let _ = std::process::Command::new("gio")
            .args(["set", &file.display().to_string(), "metadata::trusted", "true"])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();
        Ok(())
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn exec_line_quotes_the_path() {
            let e = entry(Path::new("/home/a b/$x/mclauncher"), Path::new("/i.png"));
            assert!(e.contains("Exec=\"/home/a b/\\$x/mclauncher\" %u\n"), "{e}");
            assert!(e.starts_with("[Desktop Entry]\nType=Application\nName=mcLauncher\n"));
            assert_eq!(quote("100%"), "\"100%\"");
            assert!(entry(Path::new("/x/100%"), Path::new("/i.png")).contains("Exec=\"/x/100%%\" %u"));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn install_repairs_a_missing_loader_but_never_copies_an_unverified_one() {
        use sha2::{Digest, Sha256};
        let archive = tempfile::tempdir().unwrap();
        let install = tempfile::tempdir().unwrap();
        let home = install.path();
        let exe = archive.path().join("mcLauncher.exe");
        let dll = archive.path().join(WEBVIEW_LOADER);
        let digest = hex::encode(Sha256::digest(b"verified"));
        let required = Some(digest.as_str());
        fs::write(&exe, b"new").unwrap();
        fs::write(home.join(win_program()), b"old").unwrap();
        assert!(!windows_ready(home, required));
        assert!(place(&exe, home, required).is_err());
        fs::write(&dll, b"wrong").unwrap();
        assert!(place(&exe, home, required).is_err());
        assert_eq!(fs::read(home.join(win_program())).unwrap(), b"old");
        fs::write(&dll, b"verified").unwrap();
        place(&exe, home, required).unwrap();
        assert!(windows_ready(home, required));
        assert_eq!(fs::read(home.join(win_program())).unwrap(), b"new");
        assert_eq!(fs::read(home.join(WEBVIEW_LOADER)).unwrap(), b"verified");
    }

    #[test]
    fn every_licence_goes_with_the_program() {
        let beside = Path::new(env!("CARGO_MANIFEST_DIR")).join("../licenses");
        let mut there: Vec<_> = fs::read_dir(beside).unwrap().map(|e| format!("licenses/{}", e.unwrap().file_name().to_string_lossy())).collect();
        there.extend(["LICENSE".to_owned(), "NOTICE".to_owned()]);
        there.sort();
        assert_eq!(there, PAPERS.iter().map(|(name, _)| *name).collect::<Vec<_>>());
    }

    #[test]
    fn place_copies_the_program_and_its_notices() {
        let from = tempfile::tempdir().unwrap();
        let home = tempfile::tempdir().unwrap();
        let exe = from.path().join("mcLauncher (1).exe");
        fs::write(&exe, b"new program").unwrap();
        #[cfg(windows)]
        fs::write(from.path().join("mcLauncher (1).exe:Zone.Identifier"), b"[ZoneTransfer]").unwrap();
        let dest = home.path().join("mcLauncher");
        fs::create_dir_all(&dest).unwrap();
        let program = dest.join(win_program());
        fs::write(&program, b"old program").unwrap();

        place(&exe, &dest, None).unwrap();
        assert_eq!(fs::read(&program).unwrap(), b"new program");
        assert!(fs::read(format!("{}:Zone.Identifier", program.display())).is_err());
        for (name, text) in PAPERS {
            assert_eq!(&fs::read(dest.join(name)).unwrap(), text);
        }
        assert!(!program.with_extension("exe.part").exists());
        assert!(!program.with_extension("exe.old").exists());
        assert!(same(&program, &dest.join(".").join(win_program())));
    }
}
