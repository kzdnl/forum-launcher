//! Whole clients the forum offers beside Minecraft profiles, such as Horizon Orbital:
//! one program file each, downloaded through the forum, checked against its hash and
//! started by the launcher. The program keeps its own settings and worlds; the
//! launcher keeps only the file, in `apps/<key>`.
use crate::{
    net::{self, error, Result},
    profiles::root,
    safepath::{safe_child, safe_file_name},
    AppState,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Emitter, State};

/// The newest file of the program, as the forum lists it.
#[derive(Deserialize)]
pub struct AppFile {
    url: String,
    filename: String,
    size: u64,
    sha256: String,
}

/// What the launcher installed: written only after the file passed its hash.
#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
pub struct Installed {
    file: String,
    size: u64,
    sha256: String,
    version: String,
}

const RECORD: &str = "installed.json";

fn valid_key(key: &str) -> Result<&str> {
    let ok = (3..=40).contains(&key.len()) && key.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-');
    if ok {
        Ok(key)
    } else {
        Err("Неизвестная программа".into())
    }
}

fn app_dir(root: &Path, key: &str) -> Result<PathBuf> {
    Ok(root.join("apps").join(valid_key(key)?))
}

fn read_record(dir: &Path) -> Option<Installed> {
    let rec: Installed = serde_json::from_slice(&fs::read(dir.join(RECORD)).ok()?).ok()?;
    safe_child(dir, &rec.file).ok()?.is_file().then_some(rec)
}

fn windows_only() -> Result<()> {
    if cfg!(windows) {
        Ok(())
    } else {
        Err("Эта сборка работает только на Windows".into())
    }
}

/// Programs of earlier versions and parts of other downloads go once a file is in place.
fn tidy(dir: &Path, keep: &str) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name == keep || name == RECORD {
            continue;
        }
        let path = entry.path();
        let _ = if path.is_dir() { fs::remove_dir_all(&path) } else { fs::remove_file(&path) };
    }
}

#[tauri::command]
pub fn app_state(app: AppHandle, key: String) -> Result<Option<Installed>> {
    Ok(read_record(&app_dir(&root(&app)?, &key)?))
}

#[tauri::command]
pub async fn app_install(app: AppHandle, state: State<'_, AppState>, key: String, title: String, version: String, file: AppFile) -> Result<Installed> {
    windows_only()?;
    let name = safe_file_name(&file.filename)?;
    if !name.to_ascii_lowercase().ends_with(".exe") {
        return Err("Файл сборки должен быть программой .exe".into());
    }
    let sha256 = file.sha256.to_ascii_lowercase();
    let artifact = net::Artifact {
        size: file.size,
        sha512: "",
        sha256: &sha256,
    };
    let url = reqwest::Url::parse(&file.url).map_err(error)?;
    let _job = state.work()?;
    let dir = app_dir(&root(&app)?, &key)?;
    fs::create_dir_all(&dir).map_err(error)?;
    let target = safe_child(&dir, &name)?;
    if !artifact.matches(&target)? {
        let title: String = title.chars().filter(|c| !c.is_control()).take(60).collect();
        let busy = std::sync::Arc::new(crate::background::Busy::start(&app, &format!("Загрузка {title}")));
        let shown = busy.clone();
        let events = app.clone();
        let progress = move |report: net::Report| {
            shown.report(&report);
            let _ = events.emit("progress", report);
        };
        let meter = net::Meter::new(&progress, format!("Загрузка {title}"), file.size, 1);
        // The part goes where the download keeps its pieces, so a broken connection or a
        // restart continues it instead of starting over.
        let object = dir.join(&sha256[..2]).join(&sha256);
        net::download(&state.http, &net::sources(url, &[]), &object, artifact, None, &dir, Some(&meter)).await?;
        drop(meter);
        if let Err(e) = fs::rename(&object, &target) {
            return Err(if target.exists() {
                format!("Закройте {title} и нажмите «Обновить» снова")
            } else {
                error(e)
            });
        }
    }
    tidy(&dir, &name);
    let rec = Installed {
        file: name,
        size: file.size,
        sha256,
        version: version.chars().filter(|c| !c.is_control()).take(40).collect(),
    };
    fs::write(dir.join(RECORD), serde_json::to_vec(&rec).map_err(error)?).map_err(error)?;
    Ok(rec)
}

/// Starts the program after checking it is still the file the forum gave.
#[tauri::command]
pub async fn app_run(app: AppHandle, key: String) -> Result<()> {
    windows_only()?;
    let dir = app_dir(&root(&app)?, &key)?;
    let rec = read_record(&dir).ok_or("Сборка ещё не установлена")?;
    tauri::async_runtime::spawn_blocking(move || {
        let exe = safe_child(&dir, &rec.file)?;
        let artifact = net::Artifact {
            size: rec.size,
            sha512: "",
            sha256: &rec.sha256,
        };
        if !artifact.matches(&exe)? {
            return Err("Файл сборки изменился после установки. Удалите её и установите заново.".into());
        }
        std::process::Command::new(&exe).current_dir(&dir).spawn().map_err(error)?;
        Ok(())
    })
    .await
    .map_err(error)?
}

/// Takes the program's file away. Its settings and worlds stay where it keeps them.
#[tauri::command]
pub fn app_remove(app: AppHandle, state: State<'_, AppState>, key: String) -> Result<()> {
    let _job = state.work()?;
    let dir = app_dir(&root(&app)?, &key)?;
    match fs::remove_dir_all(&dir) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(_) => Err("Не удалось удалить файл: закройте программу и попробуйте снова".into()),
    }
}

/// Opens the folder where the program keeps its settings and worlds, a folder of the
/// user's local application data named by the forum.
#[tauri::command]
pub fn app_open_data(app: AppHandle, data: String) -> Result<()> {
    use tauri_plugin_opener::OpenerExt;
    windows_only()?;
    let name = safe_file_name(&data)?;
    if name.len() > 60 || !name.bytes().all(|c| c.is_ascii_alphanumeric() || b" _.-".contains(&c)) {
        return Err("Неизвестная папка программы".into());
    }
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).ok_or("Папка данных Windows не найдена")?;
    let dir = safe_child(&base, &name)?;
    if !dir.is_dir() {
        return Err("Папка появится после первого запуска".into());
    }
    app.opener().open_path(dir.to_string_lossy(), None::<&str>).map_err(error)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_name_one_folder() {
        assert!(valid_key("horizon-orbital").is_ok());
        for bad in ["", "ab", "../x", "Horizon", "a/b", "a b", &"x".repeat(41)] {
            assert!(valid_key(bad).is_err(), "{bad}");
        }
        let root = Path::new("root");
        assert_eq!(app_dir(root, "horizon-orbital").unwrap(), root.join("apps").join("horizon-orbital"));
    }

    #[test]
    fn keeps_the_checked_file_and_its_record() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();
        fs::write(dir.join("Horizon-Old.exe"), b"old").unwrap();
        fs::create_dir_all(dir.join("e6")).unwrap();
        fs::write(dir.join("e6").join("piece"), b"part").unwrap();
        fs::write(dir.join("Horizon-Orbital.exe"), b"new").unwrap();
        let rec = Installed { file: "Horizon-Orbital.exe".into(), size: 3, sha256: "e6".repeat(32), version: "2026-10-30".into() };
        fs::write(dir.join(RECORD), serde_json::to_vec(&rec).unwrap()).unwrap();
        tidy(dir, "Horizon-Orbital.exe");
        let mut left: Vec<String> = fs::read_dir(dir).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().into_owned()).collect();
        left.sort();
        assert_eq!(left, ["Horizon-Orbital.exe", RECORD]);
        assert_eq!(read_record(dir), Some(rec.clone()));
        // A record of a file that is gone, or that names a path, is no record.
        fs::remove_file(dir.join("Horizon-Orbital.exe")).unwrap();
        assert_eq!(read_record(dir), None);
        let bad = Installed { file: "../x.exe".into(), ..rec };
        fs::write(dir.join(RECORD), serde_json::to_vec(&bad).unwrap()).unwrap();
        assert_eq!(read_record(dir), None);
    }
}
