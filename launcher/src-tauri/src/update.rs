//! The launcher's own updates. The interface asks at start and every six hours whether
//! the site has a newer release for this system, and the player starts the update from
//! its card. The package streams from the site, resumes after a restart and must match the
//! size and SHA-256 the site lists before anything is replaced. Windows and macOS swap the
//! program beside itself and start again; Linux gives the package to its own installer, and Android
//! opens its, which keeps the app's data because every release is signed with one key.

use crate::net::{self, error, Result};
use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager, State};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");

/// The package the site lists for this system. A launcher before 2.1.0 asks for «Forum-Launcher-…»,
/// and the site goes on giving it that, see internal/app/launcher_former.go.
const PACKAGE: &str = if cfg!(windows) {
    "mcLauncher-Windows-x64.zip"
} else if cfg!(target_os = "macos") {
    "mcLauncher-macOS.dmg"
} else if cfg!(target_os = "linux") {
    "mclauncher-amd64.deb"
} else {
    "mcLauncher-Android.apk"
};

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Release {
    pub version: String,
    #[serde(default)]
    pub newer: bool,
    #[serde(default)]
    pub file: String,
    #[serde(default)]
    pub path: String,
    #[serde(default)]
    pub sha256: String,
    #[serde(default)]
    pub size: u64,
    #[serde(default)]
    pub notes: Vec<String>,
}

fn parse(v: &str) -> Option<[u64; 3]> {
    let mut out = [0; 3];
    let mut parts = v.split('.');
    for slot in &mut out {
        let p = parts.next()?;
        if p.is_empty() || p.len() > 3 || !p.bytes().all(|c| c.is_ascii_digit()) {
            return None;
        }
        *slot = p.parse().ok()?;
    }
    parts.next().is_none().then_some(out)
}

/// Whether `other` is a later release than `have`; anything unreadable is not.
pub fn newer(have: &str, other: &str) -> bool {
    matches!((parse(have), parse(other)), (Some(a), Some(b)) if b > a)
}

impl Release {
    /// A release this launcher may install: later than itself, the package of this
    /// system, from the site's own download link, with a hash and a sane size.
    fn usable(&self, running: &str) -> bool {
        self.newer
            && newer(running, &self.version)
            && self.file == PACKAGE
            && self.path == format!("/launcher/download/{}", self.file)
            && self.sha256.len() == 64
            && self.sha256.bytes().all(|c| c.is_ascii_hexdigit())
            && self.size > 0
            && self.size <= net::MAX_FILE
    }

    fn artifact(&self) -> net::Artifact<'_> {
        net::Artifact { size: self.size, sha512: "", sha256: &self.sha256 }
    }
}

/// The release of the site later than `have`, for this system.
async fn latest(http: &reqwest::Client, have: &str) -> Result<Option<Release>> {
    let mut url = net::site_url("/api/launcher/update")?;
    url.query_pairs_mut()
        .append_pair("platform", std::env::consts::OS)
        .append_pair("version", have);
    let release: Release = net::get(http, url, None).await?;
    if !release.newer {
        return Ok(None);
    }
    if !release.usable(have) {
        return Err("Получены неверные данные обновления лаунчера".into());
    }
    Ok(Some(release))
}

/// The running version and the newer release, if the site has one. A failed check
/// still names the running version, with the reason next to it.
#[tauri::command]
pub async fn check_update(state: State<'_, AppState>) -> Result<Value> {
    Ok(match latest(&state.http, VERSION).await {
        Ok(update) => json!({ "current": VERSION, "update": update }),
        Err(e) => json!({ "current": VERSION, "update": null, "error": e }),
    })
}

fn folder(app: &AppHandle) -> Result<PathBuf> {
    let dir = app.path().app_cache_dir().map_err(error)?.join("updates");
    fs::create_dir_all(&dir).map_err(error)?;
    Ok(dir)
}

/// What the folder holds after a finished download: the release the package belongs to.
#[derive(Serialize, Deserialize)]
struct Downloaded {
    version: String,
    sha256: String,
}

#[tauri::command]
pub async fn apply_update(app: AppHandle, state: State<'_, AppState>) -> Result<String> {
    // The launcher starts anew, and with it would go the line to the open game.
    let _job = state.work_alone()?;
    let deed = crate::deeds::Going::begin(&app, "update", None);
    let done = renew(&app, &state).await;
    deed.end(&done);
    Ok(crate::faults::heard(&app, "update", None, done)?)
}
async fn renew(app: &AppHandle, state: &AppState) -> std::result::Result<String, net::Stop> {
    let Some(release) = latest(&state.http, VERSION).await? else {
        return Ok(format!("Установлена последняя версия {VERSION}"));
    };
    let dir = folder(app)?;
    let file = dir.join(&release.file);
    let artifact = release.artifact();
    if !artifact.matches(&file)? {
        // Parts of other releases are of no use any more; this one's part is kept.
        let keep = release.sha256[..2].to_ascii_lowercase();
        for entry in fs::read_dir(&dir).map_err(error)?.flatten() {
            if entry.file_name().to_string_lossy() != keep {
                let p = entry.path();
                let _ = if p.is_dir() { fs::remove_dir_all(&p) } else { fs::remove_file(&p) };
            }
        }
        let going = crate::faults::Note::new("update", "", "");
        let busy = std::sync::Arc::new(crate::background::Busy::start(app, "Обновление mcLauncher").waited(app, going));
        let shown = busy.clone();
        let events = app.clone();
        let progress = move |report: net::Report| {
            shown.report(&report);
            let _ = events.emit("progress", report);
        };
        let meter = net::Meter::new(
            &progress,
            format!("Загрузка mcLauncher {}", release.version),
            release.size,
            1,
        );
        let object = dir.join(&keep).join(release.sha256.to_ascii_lowercase());
        let sources = net::sources(net::site_url(&release.path)?, &[]);
        net::download(&state.http, &sources, &object, artifact, None, &dir, Some(&meter)).await?;
        drop(meter);
        fs::rename(&object, &file).map_err(error)?;
        let _ = fs::remove_dir(dir.join(&keep));
        let record = Downloaded {
            version: release.version.clone(),
            sha256: release.sha256.clone(),
        };
        let _ = fs::write(dir.join("release.json"), serde_json::to_vec(&record).map_err(error)?);
    }
    let _ = app.emit("progress", net::Report::from("Установка обновления"));
    let handle = app.clone();
    let done = tauri::async_runtime::spawn_blocking(move || install(&handle, &file, &release));
    Ok(done.await.map_err(error)??)
}

/// The newest program of the site, unpacked into `aside`, and its version; none when nothing is
/// later than `have`. What stands beside the program goes into `home` at once. The installer asks for it: its file stays the same from release to release
/// (a file that does not change is known to Windows and to antiviruses), and what it puts in
/// place has to be new. What it reads of the site and of the archive may therefore never change.
#[cfg(windows)]
pub async fn newest(http: &reqwest::Client, aside: &Path, home: &Path, have: &str, said: &net::Progress) -> Result<Option<(PathBuf, String)>, net::Stop> {
    let asked = tokio::time::timeout(std::time::Duration::from_secs(20), latest(http, have)).await;
    let Some(release) = asked.map_err(|_| "mcDev не ответил")?? else { return Ok(None) };
    let zip = aside.join(PACKAGE);
    let meter = net::Meter::new(said, format!("Скачиваю версию {}", release.version), release.size, 1);
    net::download(http, &net::sources(net::site_url(&release.path)?, &[]), &zip, release.artifact(), None, aside, Some(&meter)).await?;
    Ok(Some((unpack_beside(&zip, aside, home)?, release.version)))
}

#[cfg(any(windows, test))]
const PROGRAM: &str = "mcLauncher.exe";

/// Unpacks a release for a folder that may have nothing yet: the program waits in `aside`, and what
/// stands beside it goes into `home`.
#[cfg(any(windows, test))]
fn unpack_beside(zip: &Path, aside: &Path, home: &Path) -> Result<PathBuf> {
    let program = aside.join(PROGRAM);
    fs::create_dir_all(home).map_err(error)?;
    // The licences of the archive go only where they are kept already.
    let licence = home.join("LICENSE");
    if !licence.is_file() {
        fs::write(licence, "").map_err(error)?;
    }
    unpack_windows(zip, home, &program)?;
    Ok(program)
}

/// Tidies up after an update when the launcher starts: the previous program on Windows
/// and a package that is already installed.
pub fn tidy(app: &AppHandle) {
    #[cfg(windows)]
    if let Ok(exe) = tauri::process::current_binary(&app.env()) {
        // The old program may still be closing for a moment after the new one starts.
        std::thread::spawn(move || {
            let _ = fs::remove_file(exe.with_extension("exe.new"));
            let mut old = vec![exe.with_extension("exe.old"), exe.with_file_name(crate::former::PORTABLE).with_extension("exe.old")];
            for _ in 0..20 {
                old.retain(|old| old.exists() && fs::remove_file(old).is_err());
                if old.is_empty() {
                    return;
                }
                std::thread::sleep(std::time::Duration::from_secs(1));
            }
        });
    }
    #[cfg(target_os = "macos")]
    if let Some(home) = tauri::process::current_binary(&app.env()).ok().as_deref().and_then(bundle) {
        let _ = fs::remove_dir_all(home.with_extension("app.old"));
        crate::former::settle(home);
    }
    let Ok(dir) = app.path().app_cache_dir().map(|d| d.join("updates")) else {
        return;
    };
    let done = fs::read(dir.join("release.json"))
        .ok()
        .and_then(|b| serde_json::from_slice::<Downloaded>(&b).ok())
        .is_some_and(|d| !newer(VERSION, &d.version));
    if done {
        let _ = fs::remove_dir_all(&dir);
    }
}

#[cfg(windows)]
fn install(app: &AppHandle, file: &Path, release: &Release) -> Result<String> {
    use crate::desktop::win;
    let exe = tauri::process::current_binary(&app.env()).map_err(error)?;
    let dir = exe.parent().ok_or("Папка лаунчера не найдена")?;
    let fresh = exe.with_extension("exe.new");
    let old = exe.with_extension("exe.old");
    let swapped = || -> Result<()> {
        unpack_windows(file, dir, &fresh)?;
        let _ = fs::remove_file(&old);
        // Windows lets a running program be renamed, not replaced: the old one steps aside.
        net::unheld(|| fs::rename(&exe, &old)).map_err(error)?;
        net::unheld(|| fs::rename(&fresh, &exe)).map_err(|e| {
            let _ = fs::rename(&old, &exe);
            error(e)
        })
    };
    let done = Ok(format!("mcLauncher {} установлен, перезапуск…", release.version));
    let Err(why) = swapped() else {
        app.request_restart();
        return done;
    };
    let _ = fs::remove_file(&fresh);
    // A folder that takes no writing (a disk of another system, «Program Files», a guarded one): the
    // new version goes into the folder of the user's programs and opens from there.
    let home = win::home()?;
    if crate::desktop::same(dir, &home) {
        return Err(format!("Нет доступа к папке лаунчера ({why}). Скачайте версию {} со страницы лаунчера.", release.version));
    }
    let moved = || -> Result<()> {
        let aside = tempfile::tempdir().map_err(error)?;
        let program = unpack_beside(file, aside.path(), &home)?;
        crate::desktop::swap(&program, &home).map_err(error)?;
        let target = home.join(win::PROGRAM);
        crate::setup::list(&target, &release.version);
        let _ = win::shortcuts(&target, true, true);
        win::open(&target, &home).map_err(error)
    };
    moved().map_err(|e| format!("Нет доступа к папке лаунчера ({why}), и в папку программ он не встал ({e}). Скачайте версию {} со страницы лаунчера.", release.version))?;
    let quit = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(700));
        quit.exit(0);
    });
    done
}

/// Writes the program from the release archive to `fresh` and refreshes the licence
/// files beside it when they are there, as in the unpacked archive.
#[cfg(any(windows, test))]
fn unpack_windows(zip: &Path, dir: &Path, fresh: &Path) -> Result<()> {
    use std::io::{Read, Write};
    let mut archive = zip::ZipArchive::new(fs::File::open(zip).map_err(error)?).map_err(error)?;
    let ours = dir.join("LICENSE").is_file();
    let mut program = false;
    let mut loader = None;
    let mut total = 0u64;
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(error)?;
        if entry.is_dir() {
            continue;
        }
        let Some(name) = entry.enclosed_name() else {
            return Err("Архив обновления повреждён".into());
        };
        let Ok(rest) = name.strip_prefix("mcLauncher") else {
            continue;
        };
        total += entry.size();
        if total > 512 * 1024 * 1024 {
            return Err("Архив обновления слишком велик".into());
        }
        let target = if rest == Path::new(PROGRAM) {
            program = true;
            fresh.to_path_buf()
        } else if rest == Path::new(crate::desktop::WEBVIEW_LOADER) {
            if loader.is_some() || entry.size() == 0 || entry.size() > 1024 * 1024 {
                return Err("В архиве обновления повреждён WebView2Loader.dll".into());
            }
            let mut bytes = Vec::new();
            entry.read_to_end(&mut bytes).map_err(error)?;
            loader = Some(bytes);
            continue;
        } else if ours
            && (rest.starts_with("licenses")
                || ["LICENSE", "NOTICE", "README.md"].iter().any(|n| rest == Path::new(n)))
        {
            dir.join(rest)
        } else {
            continue;
        };
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(error)?;
        }
        let mut bytes = Vec::with_capacity(entry.size() as usize);
        entry.read_to_end(&mut bytes).map_err(error)?;
        let mut out = fs::File::create(&target).map_err(error)?;
        out.write_all(&bytes).map_err(error)?;
        out.sync_all().map_err(error)?;
    }
    if !program {
        return Err("В архиве обновления нет программы".into());
    }
    // The entire ZIP was verified against the release SHA-256 before extraction.
    if let Some(bytes) = loader {
        crate::desktop::write_loader(dir, &bytes).map_err(error)?;
    }
    Ok(())
}

#[cfg(target_os = "linux")]
fn install(app: &AppHandle, file: &Path, release: &Release) -> Result<String> {
    use tauri_plugin_opener::OpenerExt;
    let exe = tauri::process::current_binary(&app.env()).map_err(error)?;
    let pkexec = Path::new("/usr/bin/pkexec");
    if exe.starts_with("/usr/bin") && pkexec.is_file() && Path::new("/usr/bin/apt-get").is_file() {
        // The system asks for the password in its own window; the launcher never sees it.
        let status = std::process::Command::new(pkexec)
            .args(["/usr/bin/apt-get", "install", "-y"])
            .arg(file)
            .status()
            .map_err(error)?;
        if status.success() {
            app.request_restart();
            return Ok(format!("mcLauncher {} установлен, перезапуск…", release.version));
        }
    }
    if let Some(dir) = file.parent() {
        let _ = app.opener().open_path(dir.to_string_lossy(), None::<&str>);
    }
    Err(format!(
        "Пакет {} скачан и проверен. Установите его командой: sudo apt install {}",
        release.version,
        file.display()
    ))
}

/// The package «mcLauncher.app» a program runs from.
#[cfg(target_os = "macos")]
pub fn bundle(exe: &Path) -> Option<&Path> {
    exe.ancestors().find(|dir| dir.extension().is_some_and(|kind| kind == "app"))
}

/// Puts the program of the image in the place of the one that runs. Where this cannot be done the
/// image is shown to the player, who drags the program over by hand.
#[cfg(target_os = "macos")]
fn install(app: &AppHandle, file: &Path, release: &Release) -> Result<String> {
    use tauri_plugin_opener::OpenerExt;
    let exe = tauri::process::current_binary(&app.env()).map_err(error)?;
    let done = match bundle(&exe) {
        // A program that was opened right after its download runs from a hidden place that nobody may
        // write to, until the player moves it to the applications.
        Some(home) if !home.to_string_lossy().contains("/AppTranslocation/") && !home.starts_with("/Volumes") => replace(file, home),
        _ => Err("mcLauncher запущен не из «Программ»".into()),
    };
    match done {
        Ok(()) => {
            app.request_restart();
            Ok(format!("mcLauncher {} установлен, перезапуск…", release.version))
        }
        Err(e) => {
            app.opener().open_path(file.to_string_lossy(), None::<&str>).map_err(error)?;
            Err(format!("{e}. Открыт образ версии {}: закройте лаунчер и перетащите его в «Программы»", release.version))
        }
    }
}

#[cfg(target_os = "macos")]
fn replace(image: &Path, home: &Path) -> Result<()> {
    let run = |program: &str, args: &[&std::ffi::OsStr]| -> Result<()> {
        let said = std::process::Command::new(program).args(args).output().map_err(error)?;
        if said.status.success() {
            return Ok(());
        }
        let why = String::from_utf8_lossy(&said.stderr);
        Err(format!("{program}: {}", why.lines().last().unwrap_or("ошибка").trim()))
    };
    let mount = tempfile::tempdir().map_err(error)?;
    let (at, fresh, old) = (mount.path().as_os_str(), home.with_extension("app.new"), home.with_extension("app.old"));
    run("/usr/bin/hdiutil", &["attach".as_ref(), "-nobrowse".as_ref(), "-readonly".as_ref(), "-noautoopen".as_ref(), "-mountpoint".as_ref(), at, image.as_os_str()])?;
    let _ = fs::remove_dir_all(&fresh);
    let copied = run("/usr/bin/ditto", &[mount.path().join("mcLauncher.app").as_os_str(), fresh.as_os_str()])
        .and_then(|()| run("/usr/bin/codesign", &["--verify".as_ref(), "--deep".as_ref(), "--strict".as_ref(), fresh.as_os_str()]));
    let _ = run("/usr/bin/hdiutil", &["detach".as_ref(), "-force".as_ref(), at]);
    if let Err(e) = copied {
        let _ = fs::remove_dir_all(&fresh);
        return Err(e);
    }
    let _ = fs::remove_dir_all(&old);
    fs::rename(home, &old).map_err(error)?;
    if let Err(e) = fs::rename(&fresh, home) {
        let _ = fs::rename(&old, home);
        return Err(error(e));
    }
    Ok(())
}

#[cfg(target_os = "android")]
fn install(app: &AppHandle, file: &Path, release: &Release) -> Result<String> {
    let reply = crate::mobile(app, "installUpdate", json!({ "path": file }))?;
    if reply["permission"].as_bool() == Some(true) {
        return Ok("Разрешите mcLauncher устанавливать приложения и нажмите «Обновить» ещё раз".into());
    }
    Ok(format!("Открыта установка mcLauncher {}", release.version))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions_compare_by_number() {
        assert!(newer("1.0.2", "1.0.3"));
        assert!(newer("1.0.9", "1.0.10"));
        assert!(newer("1.9.9", "2.0.0"));
        assert!(!newer("1.0.2", "1.0.2"));
        assert!(!newer("1.0.10", "1.0.9"));
        assert!(!newer("1.0.2", "1.0"));
        assert!(!newer("1.0.2", "1.0.2.1"));
        assert!(!newer("1.0.2", "1.0.x"));
        assert!(!newer("1.0.2", "1.0.1000"));
    }

    #[test]
    fn only_a_later_package_of_this_system_from_the_site_is_usable() {
        let good = Release {
            version: "9.0.0".into(),
            newer: true,
            file: PACKAGE.into(),
            path: format!("/launcher/download/{PACKAGE}"),
            sha256: "ab".repeat(32),
            size: 1024,
            ..Default::default()
        };
        assert!(good.usable("1.0.2"));
        assert!(!good.usable("9.0.0"));
        let bad = [
            Release { newer: false, ..good.clone() },
            Release { version: "1.0.1".into(), ..good.clone() },
            Release { file: "other.zip".into(), ..good.clone() },
            Release { path: "https://example.com/x".into(), ..good.clone() },
            Release { path: "/launcher/download/../x".into(), ..good.clone() },
            Release { sha256: "zz".repeat(32), ..good.clone() },
            Release { sha256: "ab".into(), ..good.clone() },
            Release { size: 0, ..good.clone() },
            Release { size: net::MAX_FILE + 1, ..good.clone() },
        ];
        for r in bad {
            assert!(!r.usable("1.0.2"), "{r:?}");
        }
    }

    #[test]
    fn the_program_and_its_licences_come_out_of_the_archive() {
        use std::io::Write;
        let dir = tempfile::tempdir().unwrap();
        let zip_path = dir.path().join("update.zip");
        {
            let mut w = zip::ZipWriter::new(fs::File::create(&zip_path).unwrap());
            let opts = zip::write::SimpleFileOptions::default();
            for (name, body) in [
                ("mcLauncher/mcLauncher.exe", "new program"),
                ("mcLauncher/LICENSE", "license"),
                ("mcLauncher/licenses/zalith.txt", "zalith"),
                ("mcLauncher/WebView2Loader.dll", "loader"),
                ("mcLauncher/untrusted.dll", "ignored"),
                ("mcLauncher/other.txt", "ignored"),
                ("elsewhere/mcLauncher.exe", "ignored"),
            ] {
                w.start_file(name, opts).unwrap();
                w.write_all(body.as_bytes()).unwrap();
            }
            w.finish().unwrap();
        }
        let install = dir.path().join("app");
        fs::create_dir_all(&install).unwrap();
        fs::write(install.join("LICENSE"), "old").unwrap();
        let fresh = install.join("mcLauncher.exe.new");
        unpack_windows(&zip_path, &install, &fresh).unwrap();
        assert_eq!(fs::read_to_string(&fresh).unwrap(), "new program");
        assert_eq!(fs::read_to_string(install.join("LICENSE")).unwrap(), "license");
        assert_eq!(fs::read_to_string(install.join("licenses/zalith.txt")).unwrap(), "zalith");
        assert!(!install.join("other.txt").exists());
        assert!(!install.join("untrusted.dll").exists());
        assert_eq!(fs::read(install.join("WebView2Loader.dll")).unwrap(), b"loader");
        fs::remove_file(install.join("LICENSE")).unwrap();
        fs::remove_file(install.join("WebView2Loader.dll")).unwrap();
        unpack_windows(&zip_path, &install, &fresh).unwrap();
        assert_eq!(fs::read(install.join("WebView2Loader.dll")).unwrap(), b"loader");
        assert!(!install.join("LICENSE").exists());

        // Into a folder that has nothing yet the whole release goes, and its program waits aside.
        let (aside, home) = (dir.path().join("aside"), dir.path().join("Программы").join("mcLauncher"));
        fs::create_dir_all(&aside).unwrap();
        let program = unpack_beside(&zip_path, &aside, &home).unwrap();
        assert_eq!((fs::read_to_string(program).unwrap().as_str(), fs::read_to_string(home.join("LICENSE")).unwrap().as_str()), ("new program", "license"));
        assert!(home.join("licenses/zalith.txt").is_file() && home.join("WebView2Loader.dll").is_file() && !home.join("mcLauncher.exe").exists());

        // An archive without the program changes nothing that runs.
        let empty = dir.path().join("empty.zip");
        {
            let mut w = zip::ZipWriter::new(fs::File::create(&empty).unwrap());
            w.start_file("mcLauncher/README.md", zip::write::SimpleFileOptions::default()).unwrap();
            w.write_all(b"readme").unwrap();
            w.finish().unwrap();
        }
        assert!(unpack_windows(&empty, &install, &install.join("x.new")).is_err());
    }

    /// Takes the place of an older program with the one of a real image:
    ///   MCDEV_IMAGE=out/mcLauncher-macOS.dmg cargo test --lib an_image_takes -- --ignored
    #[cfg(target_os = "macos")]
    #[test]
    #[ignore]
    fn an_image_takes_the_place_of_the_program() {
        let image = PathBuf::from(std::env::var_os("MCDEV_IMAGE").unwrap());
        let apps = tempfile::tempdir().unwrap();
        let home = apps.path().join("mcLauncher.app");
        fs::create_dir_all(home.join("Contents/MacOS")).unwrap();
        fs::write(home.join("Contents/MacOS/mclauncher"), b"old").unwrap();
        assert_eq!(bundle(&home.join("Contents/MacOS/mclauncher")), Some(home.as_path()));
        replace(&image, &home).unwrap();
        assert!(fs::metadata(home.join("Contents/MacOS/mclauncher")).unwrap().len() > 1 << 20);
        assert_eq!(fs::read(home.with_extension("app.old").join("Contents/MacOS/mclauncher")).unwrap(), b"old");
        assert!(!home.with_extension("app.new").exists());
        // What is no image leaves the program as it was.
        assert!(replace(&home.join("Contents/Info.plist"), &home).is_err());
        assert!(home.join("Contents/Info.plist").is_file());
    }
}
