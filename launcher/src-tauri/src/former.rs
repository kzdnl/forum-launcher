//! Before 2.1.0 the launcher was «Forum Launcher». An update puts the new program in the place of the
//! old one, so its first start still goes under the former name, by the shortcuts the player has. Here
//! it takes its own name, brings the shortcuts along and leaves no second launcher behind. What the
//! player has does not move: its folder is named by the identifier, and that has not changed.

use std::fs;
#[cfg(not(target_os = "linux"))]
use std::path::Path;

/// What the program was called.
pub const NAME: &str = "Forum Launcher";

#[cfg(target_os = "macos")]
pub use mac::{leave, settle};
#[cfg(windows)]
pub use win::{home, leave, settle, PORTABLE, PROGRAM};

#[cfg(windows)]
mod win {
    use super::{fs, Path, NAME};
    use crate::{
        desktop::{self, win},
        faults, net, setup, webview,
    };
    use std::{io, path::PathBuf, time::Duration};
    use windows::{
        core::{Interface, Result, HSTRING, PCWSTR},
        Win32::{
            System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STGM_READ},
            UI::Shell::{IShellLinkW, SHChangeNotify, ShellLink, SHCNE_UPDATEITEM, SHCNF_PATHW},
        },
    };

    /// The installed program and the one of the archive.
    pub const PROGRAM: &str = "forum-launcher.exe";
    pub const PORTABLE: &str = "Forum Launcher.exe";

    /// The folder of the former installation, beside the one of today.
    pub fn home(home: &Path) -> PathBuf {
        home.with_file_name(NAME)
    }

    /// Whether this start was under the former name and the launcher has opened under its own.
    /// Where it cannot move it goes on as it is, and the next start tries again.
    pub fn leave(exe: &Path, home: &Path) -> bool {
        let target = match moved(exe, home, desktop::LOADER_SHA256) {
            Ok(Some(target)) => target,
            Ok(None) => return false,
            Err(why) => {
                faults::tell_last(faults::Note::new("setup", "move", format!("Лаунчер не перешёл под новое имя: {why}")), Duration::ZERO);
                return false;
            }
        };
        let own = webview::own_args(std::env::args_os().skip(1));
        let opened = win::open_with(&target, target.parent().unwrap_or(home), own).is_ok();
        if exe.exists() {
            // The new program follows the shortcuts of the former folder itself, once it is open.
            return opened;
        }
        if opened {
            links(&places(), exe, &target);
        } else {
            let _ = fs::rename(&target, exe);
        }
        opened
    }

    /// The program under its new name; none for one that has it already.
    fn moved(exe: &Path, home: &Path, loader: Option<&str>) -> io::Result<Option<PathBuf>> {
        if desktop::same(exe, &self::home(home).join(PROGRAM)) {
            // One that stands there may be newer: an old installer still puts what it brings into
            // the folder it knows.
            if !desktop::windows_ready(home, loader) {
                desktop::place(exe, home, loader)?;
            }
            return Ok(Some(home.join(win::PROGRAM)));
        }
        let target = exe.with_file_name(win::PROGRAM);
        if !exe.file_name().is_some_and(|name| name.eq_ignore_ascii_case(PORTABLE)) || target.exists() {
            return Ok(None);
        }
        // Windows lets a program that runs be renamed.
        net::unheld(|| fs::rename(exe, &target))?;
        Ok(Some(target))
    }

    /// After the former installation this one takes its shortcuts and removes it.
    pub fn settle(home: &Path, target: &Path) {
        let (folder, target) = (self::home(home), target.to_owned());
        if !folder.is_dir() {
            return;
        }
        std::thread::spawn(move || {
            // A shortcut that Windows does not let us touch goes on opening the old program, and that
            // one opens this.
            let program = folder.join(PROGRAM);
            if !program.is_file() || links(&places(), &program, &target) {
                empty(&folder, 30);
            }
        });
    }

    /// Removes the former installation. It may still be closing after it has opened this one, and the
    /// processes of its window hold the folder a while longer: what does not go at once is tried again
    /// every second, and then at the next start. What the player has put there stays.
    fn empty(folder: &Path, tries: u32) {
        for left in (0..tries).rev() {
            let _ = setup::clear(folder, PROGRAM, &std::env::temp_dir());
            let mut rest = fs::read_dir(folder).into_iter().flatten().flatten();
            let foreign = rest.any(|file| !file.file_name().to_string_lossy().to_lowercase().starts_with("forum-launcher.exe"));
            if foreign || !folder.exists() || left == 0 {
                return;
            }
            std::thread::sleep(Duration::from_secs(1));
        }
    }

    /// Where the player has shortcuts: the desktop, the menu and what is pinned.
    fn places() -> Vec<PathBuf> {
        let quick = std::env::var_os("APPDATA").map(|data| Path::new(&data).join(r"Microsoft\Internet Explorer\Quick Launch"));
        let pinned = |name: &str| quick.as_ref().map(|quick| quick.join("User Pinned").join(name));
        [win::known(&win::DESKTOP), win::known(&win::PROGRAMS), pinned("TaskBar"), pinned("StartMenu"), quick.clone()].into_iter().flatten().collect()
    }

    /// Makes the shortcuts of the program `from` open the program `to`; false when one has stayed.
    fn links(places: &[PathBuf], from: &Path, to: &Path) -> bool {
        let (places, from, to) = (places.to_owned(), from.to_owned(), to.to_owned());
        // The shell wants a thread of its own.
        let done = std::thread::spawn(move || {
            // SAFETY: what is begun here is ended here, on the same thread, after its objects are gone.
            unsafe {
                let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
                let done = places.iter().flat_map(|dir| fs::read_dir(dir).into_iter().flatten().flatten()).fold(true, |done, file| {
                    let file = file.path();
                    let link = file.extension().is_some_and(|kind| kind.eq_ignore_ascii_case("lnk"));
                    (!link || turn(&file, &from, &to).is_ok()) && done
                });
                CoUninitialize();
                done
            }
        });
        done.join().unwrap_or(false)
    }

    /// Gives one shortcut the new program, with its arguments and a picture of the player's choice kept.
    unsafe fn turn(file: &Path, from: &Path, to: &Path) -> Result<()> {
        let is = |text: &[u16]| {
            let text = String::from_utf16_lossy(text.split(|c| *c == 0).next().unwrap_or_default());
            text.to_lowercase() == from.to_string_lossy().to_lowercase() || desktop::same(Path::new(&text), from)
        };
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        let disk: IPersistFile = link.cast()?;
        let mut text = [0u16; 1024];
        // What is no shortcut to a file is none of ours.
        if disk.Load(&HSTRING::from(file), STGM_READ).and_then(|()| link.GetPath(&mut text, std::ptr::null_mut(), 0)).is_err() || !is(&text) {
            return Ok(());
        }
        link.SetPath(&HSTRING::from(to))?;
        link.SetWorkingDirectory(&HSTRING::from(to.parent().unwrap_or(to)))?;
        link.SetDescription(&HSTRING::from(desktop::ABOUT))?;
        let mut at = 0;
        text = [0; 1024];
        if link.GetIconLocation(&mut text, &mut at).is_ok() && is(&text) {
            link.SetIconLocation(&HSTRING::from(to), 0)?;
        }
        disk.Save(&HSTRING::from(file), true)?;
        // The pinned ones are known by the names of their files.
        let pinned = file.components().any(|part| part.as_os_str().eq_ignore_ascii_case("User Pinned"));
        if !pinned && file.file_stem().is_some_and(|name| name.eq_ignore_ascii_case(NAME)) {
            let _ = fs::rename(file, file.with_file_name(format!("{}.lnk", desktop::NAME)));
        } else {
            let name = HSTRING::from(file);
            SHChangeNotify(SHCNE_UPDATEITEM, SHCNF_PATHW, Some(PCWSTR(name.as_ptr()).0.cast()), None);
        }
        Ok(())
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use std::os::windows::fs::OpenOptionsExt;

        fn folder(dir: &Path) -> Vec<String> {
            let mut all: Vec<_> = fs::read_dir(dir).unwrap().map(|f| f.unwrap().file_name().into_string().unwrap()).collect();
            all.sort();
            all
        }

        #[test]
        fn a_former_installation_moves_and_a_newer_one_there_stays() {
            let programs = tempfile::tempdir().unwrap();
            let home = programs.path().join("mcLauncher");
            let old = self::home(&home);
            assert_eq!(old, programs.path().join("Forum Launcher"));
            fs::create_dir_all(&old).unwrap();
            let exe = old.join(PROGRAM);
            fs::write(&exe, "new").unwrap();
            assert_eq!(moved(&exe, &home, None).unwrap(), Some(home.join("mcLauncher.exe")));
            assert_eq!(fs::read_to_string(home.join("mcLauncher.exe")).unwrap(), "new");
            assert!(home.join("licenses/three.txt").is_file() && exe.is_file(), "the former one goes only once the new one is open");
            fs::write(home.join("mcLauncher.exe"), "newer").unwrap();
            assert_eq!(moved(&exe, &home, None).unwrap(), Some(home.join("mcLauncher.exe")));
            assert_eq!(fs::read_to_string(home.join("mcLauncher.exe")).unwrap(), "newer");
            // Without the library of the window the new place is not ready, and nothing is opened from it.
            assert!(moved(&exe, &home, Some("00")).is_err());
            assert_eq!(moved(&home.join("mcLauncher.exe"), &home, None).unwrap(), None);
            setup::clear(&old, PROGRAM, programs.path()).unwrap();
            assert_eq!(folder(programs.path()), ["mcLauncher"]);
        }

        /// A program that runs and a window that closes slowly hold it for a while.
        #[test]
        fn the_former_folder_goes_as_soon_as_it_is_let_go() {
            let programs = tempfile::tempdir().unwrap();
            let folder = programs.path().join(NAME);
            let fill = || {
                fs::create_dir_all(folder.join("licenses")).unwrap();
                for name in [PROGRAM, "forum-launcher.exe.old", "LICENSE", "README.md", "licenses/three.txt"] {
                    fs::write(folder.join(name), "x").unwrap();
                }
            };
            fill();
            // Held as by a program that works in it: it may be read and written, but not removed. A folder
            // opens only with the flag of a backup.
            let held = fs::OpenOptions::new().read(true).share_mode(3).custom_flags(0x0200_0000).open(&folder).unwrap();
            empty(&folder, 1);
            assert!(folder.is_dir(), "it is held and has gone");
            assert!(self::folder(&folder).is_empty(), "the launcher's own files have stayed: {:?}", self::folder(&folder));
            let letting = std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(3));
                drop(held);
            });
            empty(&folder, 30);
            assert!(!folder.exists());
            letting.join().unwrap();
            fill();
            fs::write(folder.join("mine.txt"), "x").unwrap();
            empty(&folder, 30);
            assert_eq!(self::folder(&folder), ["mine.txt"]);
        }

        #[test]
        fn a_program_of_the_archive_takes_the_new_name_beside_itself() {
            let (dir, home) = (tempfile::tempdir().unwrap(), Path::new(r"C:\none\mcLauncher"));
            let exe = dir.path().join(PORTABLE);
            fs::write(&exe, "new").unwrap();
            assert_eq!(moved(&exe, home, None).unwrap(), Some(dir.path().join("mcLauncher.exe")));
            assert_eq!(folder(dir.path()), ["mcLauncher.exe"]);
            // A name that is taken is left alone, and so is a program the player has named.
            fs::write(&exe, "other").unwrap();
            assert_eq!(moved(&exe, home, None).unwrap(), None);
            fs::write(dir.path().join("Мой лаунчер.exe"), "x").unwrap();
            assert_eq!(moved(&dir.path().join("Мой лаунчер.exe"), home, None).unwrap(), None);
            assert_eq!(folder(dir.path()), ["Forum Launcher.exe", "mcLauncher.exe", "Мой лаунчер.exe"]);
        }

        #[test]
        fn shortcuts_follow_the_program() {
            let root = tempfile::tempdir().unwrap();
            let (from, to) = (root.path().join("Игрок").join(PROGRAM), root.path().join("Игрок").join("mcLauncher.exe"));
            let (desk, bar) = (root.path().join("Рабочий стол"), root.path().join("User Pinned").join("TaskBar"));
            for dir in [from.parent().unwrap(), &desk, &bar] {
                fs::create_dir_all(dir).unwrap();
            }
            fs::write(&from, "old").unwrap();
            fs::write(&to, "new").unwrap();
            let other = root.path().join("other.exe");
            fs::write(&other, "x").unwrap();
            let put = |file: &Path, to: &Path| {
                let path = to.to_str().unwrap();
                fs::write(file, crate::lnk::shortcut(path, "", "forum", crate::lnk::id_list(path).as_deref())).unwrap();
            };
            put(&desk.join("Forum Launcher.lnk"), &from);
            put(&desk.join("Майн.lnk"), &from);
            put(&desk.join("other.lnk"), &other);
            fs::write(desk.join("broken.lnk"), "x").unwrap();
            put(&bar.join("Forum Launcher.lnk"), &from);
            // One of them has words for the program.
            let read = |file: &Path, words: Option<&str>| unsafe {
                let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).unwrap();
                let disk: IPersistFile = link.cast().unwrap();
                disk.Load(&HSTRING::from(file), windows::Win32::System::Com::STGM_READWRITE).unwrap();
                if let Some(words) = words {
                    link.SetArguments(&HSTRING::from(words)).unwrap();
                    disk.Save(&HSTRING::from(file), true).unwrap();
                }
                let (mut path, mut args, mut icon, mut at) = ([0u16; 1024], [0u16; 1024], [0u16; 1024], 0);
                link.GetPath(&mut path, std::ptr::null_mut(), 0).unwrap();
                link.GetArguments(&mut args).unwrap();
                link.GetIconLocation(&mut icon, &mut at).unwrap();
                [path, args, icon].map(|text| String::from_utf16_lossy(text.split(|c| *c == 0).next().unwrap()))
            };
            // SAFETY: begun and ended on the thread of this test.
            unsafe {
                let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
            }
            read(&desk.join("Майн.lnk"), Some("mcdev://join/7"));
            assert!(links(&[desk.clone(), bar.clone(), root.path().join("none")], &from, &to));
            assert_eq!(folder(&desk), ["broken.lnk", "mcLauncher.lnk", "other.lnk", "Майн.lnk"]);
            // The folder of a user may have a short name, «RUNNER~1», and Windows gives the long one back.
            let same = |text: &str, file: &Path| desktop::same(Path::new(text), file);
            for (file, words) in [(desk.join("mcLauncher.lnk"), ""), (desk.join("Майн.lnk"), "mcdev://join/7"), (bar.join("Forum Launcher.lnk"), "")] {
                let [path, args, icon] = read(&file, None);
                assert!(same(&path, &to) && args == words && same(&icon, &to), "{}: {path} {args} {icon}", file.display());
            }
            assert!(same(&read(&desk.join("other.lnk"), None)[0], &other));
            unsafe { CoUninitialize() };
        }
    }
}

#[cfg(target_os = "macos")]
mod mac {
    use super::{fs, Path, NAME};
    use crate::update::bundle;
    use std::process::Command;

    /// Whether this start was from «Forum Launcher.app» and the launcher has opened from «mcLauncher.app».
    /// Where the package cannot be renamed it goes on as it is, and the next start tries again.
    pub fn leave() -> bool {
        let Ok(exe) = std::env::current_exe() else { return false };
        let Some(old) = bundle(&exe).filter(|old| old.file_stem().is_some_and(|name| name == NAME)) else { return false };
        let new = old.with_file_name("mcLauncher.app");
        let there = new.exists();
        if if there { !ours(&new) } else { fs::rename(old, &new).is_err() } {
            return false;
        }
        let opened = Command::new("/usr/bin/open").arg("-n").arg(&new).arg("--args").args(std::env::args_os().skip(1)).status().is_ok_and(|done| done.success());
        if !opened && !there {
            let _ = fs::rename(&new, old);
        }
        opened
    }

    /// The former launcher beside this one goes: with one identifier macOS would not know which of
    /// the two a link is to open.
    pub fn settle(home: &Path) {
        let old = home.with_file_name(format!("{NAME}.app"));
        if home == old {
            return;
        }
        let _ = fs::remove_dir_all(old.with_extension("app.old"));
        if ours(&old) {
            let _ = crate::film::pick::bin(&old);
        }
    }

    fn ours(app: &Path) -> bool {
        fs::read_to_string(app.join("Contents/Info.plist")).is_ok_and(|about| about.contains("<string>ru.forumminecraft.launcher</string>"))
    }
}

/// The shortcuts that the former launcher has made on Linux open this one. Its package leaves with
/// the update by itself.
#[cfg(target_os = "linux")]
pub fn settle(app: &tauri::AppHandle) {
    use crate::desktop::linux;
    use tauri::Manager;
    let (Ok(exe), Ok(data)) = (tauri::process::current_binary(&app.env()), app.path().data_dir()) else { return };
    let menu = data.join("applications");
    // Every start of the former launcher has written this one, for the links of the site.
    let links = menu.join("forum-launcher-handler.desktop");
    if links.is_file() {
        pinned();
        let _ = fs::remove_file(links);
    }
    let packaged = exe.starts_with("/usr/");
    for (dir, wanted) in [(app.path().desktop_dir().ok(), true), (Some(menu), !packaged)] {
        let Some(dir) = dir else { continue };
        let old = dir.join("forum-launcher.desktop");
        if old.is_file() && (!wanted || linux::make(app, &dir, &exe).is_ok()) {
            let _ = fs::remove_file(old);
        }
    }
}

/// GNOME keeps the programs of its dock by the names of their files.
#[cfg(target_os = "linux")]
fn pinned() {
    let settings = |verb: &str| {
        let mut asked = std::process::Command::new("gsettings");
        asked.args([verb, "org.gnome.shell", "favorite-apps"]).stderr(std::process::Stdio::null());
        asked
    };
    let Ok(said) = settings("get").output() else { return };
    let now = String::from_utf8_lossy(&said.stdout);
    let new = now.replace(&format!("'{NAME}.desktop'"), "'mcLauncher.desktop'");
    if new != now {
        let _ = settings("set").arg(new.trim()).status();
    }
}
