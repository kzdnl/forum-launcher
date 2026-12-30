//! Profiles from other launchers on this computer: Prism Launcher (and PolyMC),
//! CurseForge, and the Minecraft folder the official launcher and TLauncher share.
//! An import is a copy: the other launcher keeps all its files, and account files
//! of other launchers are never read or copied.

use crate::{
    net::{error, Meter, Progress, Report, Result, Stop},
    profiles::{self, root, Profile},
    AppState,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
enum Kind {
    /// A self-contained instance: everything but caches and logs comes along.
    #[default]
    Instance,
    /// The folder several versions share: only worlds, packs and settings.
    Shared,
    /// A build copied for a friend's world: without what the player has made in it.
    Build,
}

#[derive(Serialize, Clone, Debug, Default, PartialEq)]
pub struct Found {
    /// The game folder; also the key an import names it by.
    pub path: String,
    pub source: String,
    pub name: String,
    /// Empty when the folder is not tied to one version of the game.
    pub game: String,
    pub loader: String,
    pub loader_version: String,
    pub mods: u32,
    pub worlds: u32,
    pub bytes: u64,
    #[serde(skip)]
    kind: Kind,
}

/// Where other launchers keep their folders: the system's data folder (Roaming on
/// Windows, ~/.local/share on Linux, Application Support on macOS) and home.
pub struct Places {
    pub data: PathBuf,
    pub home: PathBuf,
}

fn places(app: &AppHandle) -> Result<Places> {
    Ok(Places {
        data: app.path().data_dir().map_err(error)?,
        home: app.path().home_dir().map_err(error)?,
    })
}

/// Nothing of these comes along: downloads the game makes again, logs, and other
/// launchers' own files.
const SKIP: &[&str] = &[
    "logs", "crash-reports", ".cache", ".fabric", ".mixin.out", "libraries", "versions", "assets", "natives",
    "runtime", "webcache", "webcache2", "downloads", ".curseclient", "minecraftinstance.json", "bin", "debug",
    "usercache.json", "usernamecache.json", "command_history.txt", ".replay_cache", "local",
];
/// The shared folder gives only these.
const SHARED: &[&str] = &["saves", "resourcepacks", "shaderpacks", "options.txt", "optionsof.txt", "optionsshaders.txt", "servers.dat"];

/// What the player has made in a build and has no use for in a copy.
const OWN: &[&str] = &["saves", "backups", "screenshots", "replay_recordings", "replay_videos"];

/// Account and token files of other launchers, whatever the folder.
fn private(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    n.starts_with("launcher_") || n.starts_with("tlauncher") || ["account", "credential", "token", "session", "auth"].iter().any(|w| n.contains(w))
}

fn wanted(kind: Kind, name: &str) -> bool {
    !private(name)
        && match kind {
            Kind::Instance => !SKIP.contains(&name),
            Kind::Shared => SHARED.contains(&name),
            Kind::Build => !SKIP.contains(&name) && !OWN.contains(&name),
        }
}

/// A walk stops here: no game folder worth importing holds more.
const MAX_FILES: u64 = 300_000;

/// Bytes and files of what an import copies.
fn measure(kind: Kind, game: &Path) -> (u64, u64) {
    fn walk(dir: &Path, depth: u32, out: &mut (u64, u64)) {
        if depth > 32 || out.1 > MAX_FILES {
            return;
        }
        let Ok(entries) = fs::read_dir(dir) else { return };
        for e in entries.flatten() {
            let Ok(meta) = fs::symlink_metadata(e.path()) else { continue };
            if meta.is_dir() {
                walk(&e.path(), depth + 1, out);
            } else if meta.is_file() {
                out.0 += meta.len();
                out.1 += 1;
            }
        }
    }
    let mut out = (0, 0);
    let Ok(entries) = fs::read_dir(game) else { return out };
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if !wanted(kind, &name) {
            continue;
        }
        let Ok(meta) = fs::symlink_metadata(e.path()) else { continue };
        if meta.is_dir() {
            walk(&e.path(), 1, &mut out);
        } else if meta.is_file() {
            out.0 += meta.len();
            out.1 += 1;
        }
    }
    out
}

fn count(dir: &Path, keep: impl Fn(&fs::DirEntry) -> bool) -> u32 {
    fs::read_dir(dir).map(|r| r.flatten().filter(|e| keep(e)).count() as u32).unwrap_or(0)
}

fn found(source: &str, name: &str, game_dir: &Path, game: &str, loader: &str, loader_version: &str, kind: Kind) -> Found {
    let (bytes, _) = measure(kind, game_dir);
    let jar = |e: &fs::DirEntry| e.file_name().to_string_lossy().ends_with(".jar");
    Found {
        path: game_dir.display().to_string(),
        source: source.into(),
        name: name.chars().filter(|c| !c.is_control()).take(100).collect::<String>().trim().to_owned(),
        game: if profiles::version(game) { game.into() } else { String::new() },
        loader: loader.into(),
        loader_version: if profiles::version(loader_version) { loader_version.into() } else { String::new() },
        mods: if kind == Kind::Instance { count(&game_dir.join("mods"), jar) } else { 0 },
        worlds: count(&game_dir.join("saves"), |e| e.path().join("level.dat").is_file()),
        bytes,
        kind,
    }
}

/// Prism Launcher and the MultiMC family: `instance.cfg` names the instance and
/// `mmc-pack.json` lists the game and its loader.
fn prism(source: &str, instances: &Path, out: &mut Vec<Found>) {
    #[derive(Deserialize)]
    struct Pack {
        components: Vec<Component>,
    }
    #[derive(Deserialize)]
    struct Component {
        uid: String,
        #[serde(default)]
        version: String,
    }
    let Ok(entries) = fs::read_dir(instances) else { return };
    for e in entries.flatten() {
        let dir = e.path();
        let folder = e.file_name().to_string_lossy().into_owned();
        if folder.starts_with('.') || folder.starts_with('_') || !dir.is_dir() {
            continue;
        }
        let Some(game_dir) = [".minecraft", "minecraft"].iter().map(|n| dir.join(n)).find(|p| p.is_dir()) else {
            continue;
        };
        let Some(pack) = read_small(&dir.join("mmc-pack.json")).and_then(|b| serde_json::from_slice::<Pack>(&b).ok()) else {
            continue;
        };
        let mut game = String::new();
        let (mut loader, mut loader_version) = ("vanilla", String::new());
        for c in pack.components {
            match c.uid.as_str() {
                "net.minecraft" => game = c.version,
                "net.fabricmc.fabric-loader" => (loader, loader_version) = ("fabric", c.version),
                "org.quiltmc.quilt-loader" => (loader, loader_version) = ("quilt", c.version),
                "net.minecraftforge" => (loader, loader_version) = ("forge", c.version),
                "net.neoforged" => (loader, loader_version) = ("neoforge", c.version),
                _ => {}
            }
        }
        if game.is_empty() {
            continue;
        }
        let name = read_small(&dir.join("instance.cfg"))
            .and_then(|b| {
                String::from_utf8_lossy(&b)
                    .lines()
                    .find_map(|l| l.strip_prefix("name=").map(|v| v.replace("\\\\", "\\").replace("\\n", " ")))
            })
            .filter(|n| !n.trim().is_empty())
            .unwrap_or(folder);
        out.push(found(source, &name, &game_dir, &game, loader, &loader_version, Kind::Instance));
    }
}

/// CurseForge: `minecraftinstance.json` names the game and the loader as
/// "forge-47.2.0", "neoforge-21.1.77" or "fabric-0.15.11-1.20.1".
fn curseforge(instances: &Path, out: &mut Vec<Found>) {
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Instance {
        #[serde(default)]
        name: String,
        #[serde(default)]
        game_version: String,
        base_mod_loader: Option<Loader>,
    }
    #[derive(Deserialize)]
    struct Loader {
        #[serde(default)]
        name: String,
    }
    let Ok(entries) = fs::read_dir(instances) else { return };
    for e in entries.flatten() {
        let dir = e.path();
        let Some(meta) = read_limited(&dir.join("minecraftinstance.json"), 64 << 20).and_then(|b| serde_json::from_slice::<Instance>(&b).ok()) else {
            continue;
        };
        let (loader, version) = curse_loader(meta.base_mod_loader.map(|l| l.name).unwrap_or_default().as_str(), &meta.game_version);
        let name = if meta.name.trim().is_empty() { e.file_name().to_string_lossy().into_owned() } else { meta.name };
        out.push(found("CurseForge", &name, &dir, &meta.game_version, loader, &version, Kind::Instance));
    }
}

fn curse_loader(name: &str, game: &str) -> (&'static str, String) {
    let Some((kind, rest)) = name.split_once('-') else {
        return ("vanilla", String::new());
    };
    let version = rest.strip_suffix(&format!("-{game}")).unwrap_or(rest).to_owned();
    match kind {
        "fabric" => ("fabric", version),
        "quilt" => ("quilt", version),
        "forge" => ("forge", version),
        "neoforge" => ("neoforge", version),
        _ => ("vanilla", String::new()),
    }
}

fn read_small(path: &Path) -> Option<Vec<u8>> {
    read_limited(path, 1 << 20)
}

fn read_limited(path: &Path, limit: u64) -> Option<Vec<u8>> {
    let meta = fs::metadata(path).ok()?;
    (meta.is_file() && meta.len() <= limit).then(|| fs::read(path).ok()).flatten()
}

/// Everything another launcher keeps on this computer that a profile can come from.
pub fn scan(p: &Places) -> Vec<Found> {
    let mut out = vec![];
    for (source, dir) in [
        ("Prism Launcher", p.data.join("PrismLauncher").join("instances")),
        ("Prism Launcher", p.home.join(".var/app/org.prismlauncher.PrismLauncher/data/PrismLauncher/instances")),
        ("PolyMC", p.data.join("PolyMC").join("instances")),
        ("MultiMC", p.home.join("MultiMC").join("instances")),
    ] {
        prism(source, &dir, &mut out);
    }
    for dir in [
        p.home.join("curseforge/minecraft/Instances"),
        p.home.join("Documents/curseforge/minecraft/Instances"),
    ] {
        curseforge(&dir, &mut out);
    }
    // The game's own folder: in Roaming on Windows, in the home of Linux, without a dot on macOS.
    for shared in [p.data.join(".minecraft"), p.home.join(".minecraft"), p.data.join("minecraft")] {
        if !shared.join("saves").is_dir() && !shared.join("options.txt").is_file() {
            continue;
        }
        let tl = ["TlauncherProfiles.json", "tlauncher_profiles.json"].iter().any(|n| shared.join(n).is_file());
        let source = if tl { "TLauncher" } else { "Minecraft Launcher" };
        out.push(found(source, "Minecraft", &shared, "", "vanilla", "", Kind::Shared));
    }
    // One folder can be reached by two of the places above.
    let mut seen = std::collections::HashSet::new();
    out.retain(|f| seen.insert(fs::canonicalize(&f.path).unwrap_or_else(|_| PathBuf::from(&f.path))));
    out
}

/// Copies what an import takes from `from` into `to`. Links are not followed.
fn copy(kind: Kind, from: &Path, to: &Path, meter: &Meter) -> std::io::Result<()> {
    fn tree(from: &Path, to: &Path, depth: u32, whole: bool, meter: &Meter) -> std::io::Result<()> {
        if depth > 32 {
            return Ok(());
        }
        fs::create_dir_all(to)?;
        for e in fs::read_dir(from)? {
            let e = e?;
            let meta = fs::symlink_metadata(e.path())?;
            let target = to.join(e.file_name());
            if meta.is_dir() {
                tree(&e.path(), &target, depth + 1, whole, meter)?;
            } else if meta.is_file() {
                put(&e.path(), &target, whole)?;
                meter.add(meta.len());
                meter.file_done();
            }
        }
        Ok(())
    }
    fs::create_dir_all(to)?;
    for e in fs::read_dir(from)? {
        let e = e?;
        let name = e.file_name().to_string_lossy().into_owned();
        if !wanted(kind, &name) {
            continue;
        }
        let meta = fs::symlink_metadata(e.path())?;
        if meta.is_dir() {
            tree(&e.path(), &to.join(e.file_name()), 1, matches!(kind, Kind::Build) && WHOLE.contains(&name.as_str()), meter)?;
        } else if meta.is_file() {
            fs::copy(e.path(), to.join(e.file_name()))?;
            meter.add(meta.len());
            meter.file_done();
        }
    }
    Ok(())
}

/// Folders whose archives a copy of a build shares with it: such a file is put in whole or taken
/// away, and nothing ever writes into one.
const WHOLE: &[&str] = &["mods", "resourcepacks", "shaderpacks"];

/// One file under two names where the disk allows it, or else a copy.
fn put(from: &Path, to: &Path, whole: bool) -> std::io::Result<()> {
    let archive = || from.extension().is_some_and(|x| ["jar", "zip", "disabled"].iter().any(|one| x.eq_ignore_ascii_case(one)));
    if whole && archive() && fs::hard_link(from, to).is_ok() {
        return Ok(());
    }
    fs::copy(from, to).map(drop)
}

/// Copies the game folder of a build of this launcher for a friend's world.
pub fn copy_build(from: &Path, to: &Path, progress: &Progress) -> Result<(), Stop> {
    let (bytes, files) = measure(Kind::Build, from);
    let shared: u64 = WHOLE.iter().map(|folder| measure(Kind::Instance, &from.join(folder)).0).sum();
    crate::install::enough_space(from, bytes.saturating_sub(shared) + (256 << 20))?;
    Ok(copy(Kind::Build, from, to, &Meter::new(progress, "Копия сборки", bytes, files))?)
}

#[tauri::command]
pub async fn import_scan(app: AppHandle) -> Result<Vec<Found>> {
    let p = places(&app)?;
    tauri::async_runtime::spawn_blocking(move || scan(&p)).await.map_err(error)
}

/// Makes a profile of a folder `import_scan` found. `game` is the version for a
/// folder that names none.
#[tauri::command]
pub async fn import_profile(app: AppHandle, state: State<'_, AppState>, path: String, name: String, game: String) -> Result<Profile> {
    let _job = state.work()?;
    let p = places(&app)?;
    let f = tauri::async_runtime::spawn_blocking(move || scan(&p).into_iter().find(|f| f.path == path))
        .await
        .map_err(error)?
        .ok_or("Папка для импорта больше не найдена")?;
    let game = if f.game.is_empty() { game } else { f.game.clone() };
    let name = if name.trim().is_empty() { f.name.clone() } else { name };
    let mut profile = profiles::new_profile(&name, &game, &f.loader, &f.loader_version)?;
    let events = app.clone();
    let shown = move |r: Report| {
        let _ = events.emit("progress", r);
    };
    profiles::resolve_loader(&shown, &state.http, &mut profile).await?;
    let root = root(&app)?;
    if let Some(free) = crate::storage::free_space(&root) {
        if free < f.bytes + (256 << 20) {
            return Err(format!(
                "Для импорта нужно {} МБ, свободно {} МБ",
                (f.bytes >> 20) + 256,
                free >> 20
            ));
        }
    }
    let stage = tempfile::tempdir_in(&root).map_err(error)?;
    let target = stage.path().join(".minecraft");
    let events = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let progress: Box<Progress> = Box::new(move |r: Report| {
            let _ = events.emit("progress", r);
        });
        let (bytes, files) = measure(f.kind, Path::new(&f.path));
        let meter = Meter::new(&*progress, format!("Перенос из {}", f.source), bytes, files);
        copy(f.kind, Path::new(&f.path), &target, &meter).map_err(|e| format!("Не удалось скопировать файлы: {e}"))
    })
    .await
    .map_err(error)??;
    profiles::commit(&root, stage, &profile)?;
    Ok(profile)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write(path: &Path, body: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, body).unwrap();
    }

    #[test]
    fn finds_prism_curseforge_and_the_shared_folder() {
        let t = tempfile::tempdir().unwrap();
        let p = Places { data: t.path().join("data"), home: t.path().join("home") };
        let inst = p.data.join("PrismLauncher/instances/Fabulously");
        write(&inst.join("instance.cfg"), "[General]\nname=Fabulously Optimized\n");
        write(&inst.join("mmc-pack.json"), r#"{"components":[{"uid":"net.minecraft","version":"1.21.1"},{"uid":"net.fabricmc.fabric-loader","version":"0.16.5"}]}"#);
        write(&inst.join(".minecraft/mods/sodium.jar"), "jar");
        write(&inst.join(".minecraft/saves/World/level.dat"), "nbt");
        write(&inst.join(".minecraft/logs/latest.log"), "log");
        let cf = p.home.join("curseforge/minecraft/Instances/All the Mods");
        write(&cf.join("minecraftinstance.json"), r#"{"name":"All the Mods 9","gameVersion":"1.20.1","baseModLoader":{"name":"forge-47.2.0","minecraftVersion":"1.20.1"},"installedAddons":[]}"#);
        write(&cf.join("mods/a.jar"), "jar");
        let shared = p.data.join(".minecraft");
        write(&shared.join("saves/Old/level.dat"), "nbt");
        write(&shared.join("options.txt"), "lang:ru_ru");
        write(&shared.join("launcher_accounts.json"), "secret");
        write(&shared.join("TlauncherProfiles.json"), "{}");
        write(&shared.join("versions/1.12.2/1.12.2.jar"), "game");

        let all = scan(&p);
        assert_eq!(all.len(), 3, "{all:?}");
        let prism = all.iter().find(|f| f.source == "Prism Launcher").unwrap();
        assert_eq!((prism.name.as_str(), prism.game.as_str(), prism.loader.as_str(), prism.loader_version.as_str()), ("Fabulously Optimized", "1.21.1", "fabric", "0.16.5"));
        assert_eq!((prism.mods, prism.worlds), (1, 1));
        assert_eq!(prism.bytes, 3 + 3, "logs stay behind");
        let curse = all.iter().find(|f| f.source == "CurseForge").unwrap();
        assert_eq!((curse.name.as_str(), curse.game.as_str(), curse.loader.as_str(), curse.loader_version.as_str()), ("All the Mods 9", "1.20.1", "forge", "47.2.0"));
        let tl = all.iter().find(|f| f.source == "TLauncher").unwrap();
        assert_eq!((tl.game.as_str(), tl.worlds, tl.mods), ("", 1, 0));
        assert_eq!(tl.bytes, 3 + 10, "only worlds and settings");
    }

    #[test]
    fn copies_without_accounts_logs_or_game_files() {
        let t = tempfile::tempdir().unwrap();
        let from = t.path().join("from");
        write(&from.join("saves/W/level.dat"), "nbt");
        write(&from.join("options.txt"), "o");
        write(&from.join("launcher_accounts.json"), "secret");
        write(&from.join("versions/x/x.jar"), "game");
        write(&from.join("mods/m.jar"), "jar");
        let to = t.path().join("to");
        let quiet: Box<Progress> = Box::new(|_| {});
        let (bytes, files) = measure(Kind::Shared, &from);
        assert_eq!((bytes, files), (4, 2));
        copy(Kind::Shared, &from, &to, &Meter::new(&*quiet, "", bytes, files)).unwrap();
        assert!(to.join("saves/W/level.dat").is_file() && to.join("options.txt").is_file());
        assert!(!to.join("launcher_accounts.json").exists() && !to.join("versions").exists() && !to.join("mods").exists());

        let to = t.path().join("to2");
        copy(Kind::Instance, &from, &to, &Meter::new(&*quiet, "", 1, 1)).unwrap();
        assert!(to.join("mods/m.jar").is_file());
        assert!(!to.join("launcher_accounts.json").exists() && !to.join("versions").exists());
    }

    #[test]
    fn curseforge_loader_names() {
        assert_eq!(curse_loader("fabric-0.15.11-1.20.1", "1.20.1"), ("fabric", "0.15.11".into()));
        assert_eq!(curse_loader("forge-47.2.0", "1.20.1"), ("forge", "47.2.0".into()));
        assert_eq!(curse_loader("neoforge-21.1.77", "1.21.1"), ("neoforge", "21.1.77".into()));
        assert_eq!(curse_loader("", "1.21.1"), ("vanilla", String::new()));
    }
}
