use crate::{
    net::{error, Result},
    profiles::{self, root},
    safepath::{safe_child, safe_file_name},
    AppState,
};
use serde::Serialize;
use std::{
    fs, io,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, State};

/// Where the launcher's disk space goes, for the settings: every profile, the game
/// files the profiles share, the download cache and transfers that were cut off.
#[derive(Serialize, Default, Debug)]
pub struct Usage {
    total: u64,
    free: Option<u64>,
    profiles: Vec<ProfileSpace>,
    game: u64,
    cache: u64,
    partial: u64,
    other: u64,
}

#[derive(Serialize, Debug)]
pub struct ProfileSpace {
    id: String,
    name: String,
    game: String,
    loader: String,
    bytes: u64,
    mods: u64,
    saves: u64,
}

/// A walk stops here: no launcher folder holds this many files.
const MAX_WALK: usize = 400_000;

fn walk(dir: &Path, each: &mut dyn FnMut(&Path, u64)) {
    let mut stack = vec![dir.to_path_buf()];
    let mut seen = 0usize;
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            seen += 1;
            if seen > MAX_WALK {
                return;
            }
            // Links are not followed: a link to elsewhere is not the launcher's space.
            match entry.file_type() {
                Ok(t) if t.is_dir() => stack.push(entry.path()),
                Ok(t) if t.is_file() => {
                    if let Ok(meta) = entry.metadata() {
                        each(&entry.path(), meta.len());
                    }
                }
                _ => {}
            }
        }
    }
}

fn size(dir: &Path) -> u64 {
    let mut total = 0;
    walk(dir, &mut |_, len| total += len);
    total
}

/// A download that stopped before its end: the launcher continues these files.
fn unfinished(path: &Path) -> bool {
    path.extension()
        .is_some_and(|x| x == "part" || x == "partial")
}

/// Install staging folders left by an install that did not finish.
fn staging(root: &Path) -> Vec<PathBuf> {
    fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| {
            e.file_name().to_string_lossy().starts_with(".tmp")
                && e.file_type().is_ok_and(|t| t.is_dir())
        })
        .map(|e| e.path())
        .collect()
}

/// Removes what installs the system closed left behind; only one install runs at a time.
pub(crate) fn sweep(root: &Path) {
    for dir in staging(root) {
        let _ = fs::remove_dir_all(dir);
    }
}

fn measure(dir: &Path, partial: &mut u64) -> u64 {
    let mut total = 0;
    walk(dir, &mut |path, len| {
        if unfinished(path) {
            *partial += len
        } else {
            total += len
        }
    });
    total
}

pub fn usage(root: &Path) -> Usage {
    let mut u = Usage::default();
    let mut known = Vec::new();
    for p in profiles::list(root).unwrap_or_default() {
        let Ok(dir) = profiles::profile_dir(root, &p.id) else {
            continue;
        };
        let game = dir.join(".minecraft");
        u.profiles.push(ProfileSpace {
            bytes: measure(&dir, &mut u.partial),
            mods: size(&game.join("mods")),
            saves: size(&game.join("saves")),
            id: p.id,
            name: p.name,
            game: p.game,
            loader: p.loader,
        });
        known.push(dir);
    }
    u.profiles.sort_by(|a, b| b.bytes.cmp(&a.bytes).then(a.name.cmp(&b.name)));
    u.game = measure(&root.join("runtime"), &mut u.partial);
    u.cache = measure(&root.join("objects"), &mut u.partial);
    for dir in staging(root) {
        u.partial += size(&dir);
    }
    // Whatever else lies in the folder: settings, logs, folders of removed profiles.
    for entry in fs::read_dir(root).into_iter().flatten().flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        if matches!(name.as_str(), "runtime" | "objects") || name.starts_with(".tmp") {
            continue;
        }
        if name == "profiles" {
            for e in fs::read_dir(&path).into_iter().flatten().flatten() {
                if !known.contains(&e.path()) {
                    u.other += if e.file_type().is_ok_and(|t| t.is_dir()) {
                        measure(&e.path(), &mut u.partial)
                    } else {
                        e.metadata().map_or(0, |m| m.len())
                    };
                }
            }
        } else if entry.file_type().is_ok_and(|t| t.is_dir()) {
            u.other += measure(&path, &mut u.partial);
        } else if let Ok(meta) = entry.metadata() {
            if unfinished(&path) {
                u.partial += meta.len()
            } else {
                u.other += meta.len()
            }
        }
    }
    u.total = u.profiles.iter().map(|p| p.bytes).sum::<u64>() + u.game + u.cache + u.partial + u.other;
    u.free = free_space(root);
    u
}

#[cfg(unix)]
pub(crate) fn free_space(path: &Path) -> Option<u64> {
    use std::os::unix::ffi::OsStrExt;
    let c = std::ffi::CString::new(path.as_os_str().as_bytes()).ok()?;
    // SAFETY: statvfs only writes into the zeroed struct it is given.
    let mut st: libc::statvfs = unsafe { std::mem::zeroed() };
    if unsafe { libc::statvfs(c.as_ptr(), &mut st) } != 0 {
        return None;
    }
    #[allow(clippy::unnecessary_cast)]
    Some(st.f_bavail as u64 * st.f_frsize as u64)
}

#[cfg(windows)]
pub(crate) fn free_space(path: &Path) -> Option<u64> {
    use std::os::windows::ffi::OsStrExt;
    let wide: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
    let mut free = 0u64;
    // SAFETY: a nul-terminated path and one out pointer; the others may be null.
    let ok = unsafe {
        windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW(
            wide.as_ptr(),
            &mut free,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        )
    };
    (ok != 0).then_some(free)
}

fn remove_measured(dir: &Path) -> Result<u64> {
    let freed = size(dir);
    match fs::remove_dir_all(dir) {
        Ok(()) => Ok(freed),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(0),
        Err(e) => Err(error(e)),
    }
}

/// Frees one kind of shared space. Profiles, worlds and settings are never touched:
/// everything removed here the launcher downloads again when it needs it.
fn clean(root: &Path, what: &str) -> Result<u64> {
    match what {
        "cache" => remove_measured(&root.join("objects")),
        "partial" => {
            let mut freed = 0;
            for dir in staging(root) {
                freed += remove_measured(&dir)?;
            }
            let mut parts = Vec::new();
            walk(root, &mut |path, len| {
                if unfinished(path) {
                    parts.push((path.to_path_buf(), len))
                }
            });
            for (path, len) in parts {
                if fs::remove_file(path).is_ok() {
                    freed += len;
                }
            }
            Ok(freed)
        }
        "game" => {
            let freed = remove_measured(&root.join("runtime"))?;
            // Prepared launch commands point into the removed files: the next start
            // prepares the game again.
            for p in profiles::list(root).unwrap_or_default() {
                let Ok(dir) = profiles::profile_dir(root, &p.id) else {
                    continue;
                };
                crate::game::forget_starts(&dir)?;
                let _ = fs::remove_file(dir.join("android-session.json"));
            }
            Ok(freed)
        }
        _ => Err("Неизвестный раздел хранилища".into()),
    }
}

fn delete_profile_dir(root: &Path, id: &str) -> Result<u64> {
    profiles::read(root, id)?;
    remove_measured(&profiles::profile_dir(root, id)?)
}

/// Removes a mod, shader pack or resource pack from a profile, switched on or off.
fn delete_game_file(game: &Path, folder: &str, file: &str) -> Result<u64> {
    if !matches!(folder, "mods" | "shaderpacks" | "resourcepacks") {
        return Err("Удалять можно моды, шейдеры и наборы ресурсов".into());
    }
    let name = safe_file_name(file)?;
    let dir = game.join(folder);
    let mut freed = None;
    for candidate in [name.clone(), format!("{name}.disabled")] {
        let path = safe_child(&dir, &candidate)?;
        if let Ok(meta) = fs::symlink_metadata(&path) {
            if meta.is_file() {
                fs::remove_file(&path).map_err(error)?;
                *freed.get_or_insert(0) += meta.len();
            }
        }
    }
    freed.ok_or_else(|| "Файла нет в профиле".into())
}

#[tauri::command]
pub async fn disk_usage(app: AppHandle) -> Result<Usage> {
    let root = root(&app)?;
    tauri::async_runtime::spawn_blocking(move || usage(&root))
        .await
        .map_err(error)
}

#[tauri::command]
pub async fn clean_storage(app: AppHandle, state: State<'_, AppState>, what: String) -> Result<u64> {
    let _job = state.work_alone()?;
    let root = root(&app)?;
    tauri::async_runtime::spawn_blocking(move || clean(&root, &what))
        .await
        .map_err(error)?
}

#[tauri::command]
pub async fn delete_profile(app: AppHandle, state: State<'_, AppState>, id: String) -> Result<u64> {
    let _job = state.work_on(&id)?;
    let root = root(&app)?;
    tauri::async_runtime::spawn_blocking(move || delete_profile_dir(&root, &id))
        .await
        .map_err(error)?
}

#[tauri::command]
pub fn delete_file(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    folder: String,
    file: String,
) -> Result<u64> {
    let _job = state.work_on(&profile)?;
    let game = profiles::profile_dir(&root(&app)?, &profile)?.join(".minecraft");
    delete_game_file(&game, &folder, &file)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn put(path: &Path, len: usize) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, vec![0u8; len]).unwrap();
    }

    #[test]
    fn space_is_counted_by_kind_and_freed_without_touching_profiles() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let p = profiles::new_profile("Сборка", "1.20.1", "forge", "47.3.0").unwrap();
        let dir = root.join("profiles").join(&p.id);
        fs::create_dir_all(&dir).unwrap();
        profiles::write_json(&dir.join("profile.json"), &p).unwrap();
        put(&dir.join(".minecraft/mods/a.jar"), 100);
        put(&dir.join(".minecraft/saves/World/level.dat"), 40);
        fs::write(dir.join("offline-Steve.json"), br#"{"java":"java","jvm":[],"class":"Main","args":["--uuid","0f"]}"#).unwrap();
        put(&root.join("runtime/libraries/x.jar"), 1000);
        put(&root.join("runtime/assets/objects/ab/abcd.part"), 7);
        put(&root.join("objects/ab/abcd"), 300);
        put(&root.join("objects/cd/cdef.partial"), 5);
        put(&root.join(".tmpXYZ/extract/big.zip"), 50);
        put(&root.join("settings.json"), 3);

        let u = usage(root);
        assert_eq!(u.profiles.len(), 1);
        let space = &u.profiles[0];
        assert_eq!((space.mods, space.saves), (100, 40));
        assert!(space.bytes >= 150, "{}", space.bytes);
        assert_eq!((u.game, u.cache, u.partial, u.other), (1000, 300, 62, 3));
        assert_eq!(u.total, space.bytes + 1000 + 300 + 62 + 3);

        assert_eq!(clean(root, "partial").unwrap(), 62);
        assert!(!root.join(".tmpXYZ").exists());
        assert!(root.join("objects/ab/abcd").exists());
        assert_eq!(clean(root, "cache").unwrap(), 300);
        assert_eq!(clean(root, "game").unwrap(), 1000);
        let start = fs::read_to_string(dir.join("offline-Steve.json")).unwrap();
        assert!(start.contains(r#""java":"""#) && start.contains(r#""--uuid","0f""#), "the start pointed into runtime: {start}");
        assert!(dir.join(".minecraft/saves/World/level.dat").exists());
        assert!(dir.join(".minecraft/mods/a.jar").exists());
        assert_eq!(clean(root, "cache").unwrap(), 0);
        assert!(clean(root, "profiles").is_err());

        let game = dir.join(".minecraft");
        put(&game.join("mods/b.jar.disabled"), 20);
        assert_eq!(delete_game_file(&game, "mods", "b.jar").unwrap(), 20);
        assert_eq!(delete_game_file(&game, "mods", "a.jar").unwrap(), 100);
        assert!(delete_game_file(&game, "mods", "a.jar").is_err());
        for (folder, file) in [("saves", "World"), ("mods", "../profile.json"), ("config", "x.toml")] {
            assert!(delete_game_file(&game, folder, file).is_err(), "{folder}/{file}");
        }

        assert!(delete_profile_dir(root, &"0".repeat(32)).is_err());
        assert!(delete_profile_dir(root, &p.id).unwrap() > 0);
        assert!(!dir.exists());
        assert!(usage(root).profiles.is_empty());
    }
}
