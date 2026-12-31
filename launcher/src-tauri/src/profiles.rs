use crate::{
    net::{self, error, unheld, Kind, Result, Stop},
    safepath::{safe_child, safe_file_name},
};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs,
    io::{self, Read, Write},
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub game: String,
    pub loader: String,
    #[serde(default)]
    pub loader_version: String,
    /// The catalog resource a modpack profile was installed from; friends see it
    /// as the modpack the player is in.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub resource: u64,
    /// The release of the modpack and whether its optional files were taken: the files
    /// of the build are checked against it.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub release: String,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub optional: bool,
}
fn is_zero(v: &u64) -> bool {
    *v == 0
}

/// Where a file of a profile came from: the catalog resource and the provider's release
/// with its hash. The constructor shows what is already in a build, and a build is
/// published from these records.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Origin {
    #[serde(default, skip_serializing_if = "is_zero")]
    pub resource: u64,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub project: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub version: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub sha512: String,
}
const ORIGINS: &str = "content.json";
/// The origins of a profile's files, by path inside the game folder ("mods/a.jar").
pub fn origins(dir: &Path) -> HashMap<String, Origin> {
    fs::File::open(dir.join(ORIGINS))
        .ok()
        .and_then(|f| serde_json::from_reader(f.take(8 << 20)).ok())
        .unwrap_or_default()
}
/// Adds the origins of newly installed files. Records of files that are gone are dropped,
/// so a reinstalled or removed file never keeps a stale origin.
pub fn remember_origins(dir: &Path, add: Vec<(String, Origin)>) -> Result<()> {
    if add.is_empty() {
        return Ok(());
    }
    let game = dir.join(".minecraft");
    let present = |rel: &str| {
        crate::safepath::safe_join(&game, rel).is_ok_and(|p| {
            p.is_file() || p.with_file_name(format!("{}.disabled", p.file_name().unwrap_or_default().to_string_lossy())).is_file()
        })
    };
    let mut all = origins(dir);
    all.retain(|rel, _| present(rel));
    for (rel, origin) in add {
        if present(&rel) {
            all.insert(rel, origin);
        }
    }
    Ok(write_json(&dir.join(ORIGINS), &all)?)
}
pub fn random_id() -> String {
    hex::encode(rand::random::<[u8; 16]>())
}
pub fn root(app: &AppHandle) -> Result<PathBuf> {
    let root = app.path().app_local_data_dir().map_err(error)?;
    #[cfg(windows)]
    let root = crate::place::data(root);
    fs::create_dir_all(root.join("profiles")).map_err(error)?;
    Ok(root)
}
pub fn profile_dir(root: &Path, id: &str) -> Result<PathBuf> {
    if id.len() != 32 || !id.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Неизвестный профиль".into());
    }
    safe_child(&root.join("profiles"), id)
}
/// The description of a profile, and its copy: a power cut may leave the first one empty,
/// and the build with its worlds must not vanish because of that.
const ABOUT: &str = "profile.json";
const COPY: &str = "profile.copy.json";

pub fn read(root: &Path, id: &str) -> Result<Profile> {
    let dir = profile_dir(root, id)?;
    let open = |name: &str| -> Option<Profile> {
        let file = unheld(|| fs::File::open(dir.join(name))).ok()?;
        serde_json::from_reader::<_, Profile>(file.take(1 << 20)).ok().filter(|p| p.id == id)
    };
    if let Some(p) = open(ABOUT) {
        if !dir.join(COPY).exists() {
            let _ = write_json(&dir.join(COPY), &p);
        }
        return Ok(p);
    }
    let p = open(COPY).ok_or("Повреждены данные профиля")?;
    let _ = write_json(&dir.join(ABOUT), &p);
    Ok(p)
}
/// Writes the description of a profile that is already in its place.
pub fn describe(root: &Path, p: &Profile) -> Result<(), Stop> {
    let dir = profile_dir(root, &p.id)?;
    write_json(&dir.join(COPY), p)?;
    write_json(&dir.join(ABOUT), p)
}
pub fn list(root: &Path) -> Result<Vec<Profile>> {
    let mut out = vec![];
    for e in fs::read_dir(root.join("profiles")).map_err(error)?.flatten() {
        let id = e.file_name();
        if let Some(id) = id
            .to_str()
            .filter(|s| s.len() == 32 && s.bytes().all(|c| c.is_ascii_hexdigit()))
        {
            // One damaged profile does not hide the others.
            out.extend(read(root, id))
        }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name).then(a.id.cmp(&b.id)));
    Ok(out)
}
pub fn version(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 80
        && s.as_bytes()[0].is_ascii_alphanumeric()
        && !s.contains("..")
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-' | b'_' | b'+'))
}
fn nameable(name: &str) -> bool {
    !name.trim().is_empty() && name.chars().count() <= 100 && !name.chars().any(char::is_control)
}
/// The player calls a build something else: nothing but the words changes.
pub fn rename(root: &Path, id: &str, name: &str) -> Result<Profile, Stop> {
    if !nameable(name) {
        return Err("В названии должно быть от 1 до 100 знаков".into());
    }
    let p = Profile { name: name.trim().into(), ..read(root, id)? };
    describe(root, &p)?;
    Ok(p)
}
pub fn new_profile(name: &str, game: &str, loader: &str, loader_version: &str) -> Result<Profile> {
    if !nameable(name)
        || !version(game)
        || (!loader_version.is_empty() && !version(loader_version))
        || !matches!(
            loader,
            "vanilla" | "fabric" | "quilt" | "forge" | "neoforge"
        )
    {
        return Err("Проверьте название, версию игры и загрузчик".into());
    }
    Ok(Profile {
        id: random_id(),
        name: name.trim().into(),
        game: game.into(),
        loader: loader.into(),
        loader_version: loader_version.into(),
        resource: 0,
        release: String::new(),
        optional: false,
    })
}
/// Writes a file whole or not at all.
pub fn write_json(path: &Path, data: &impl Serialize) -> Result<(), Stop> {
    let bytes = serde_json::to_vec(data).map_err(error)?;
    let name = path.file_name().ok_or("Нет имени файла")?.to_string_lossy();
    let tmp = path.with_file_name(format!("{name}.part"));
    {
        let mut f = unheld(|| fs::File::create(&tmp))?;
        f.write_all(&bytes)?;
        f.sync_all()?;
    }
    unheld(|| fs::rename(&tmp, path))?;
    Ok(())
}
/// Moves a file over whatever has its name; copies it when it cannot be moved.
pub fn relocate(from: &Path, to: &Path) -> io::Result<()> {
    if unheld(|| fs::rename(from, to)).is_ok() {
        return Ok(());
    }
    // An old read-only file may refuse to be replaced.
    if to.is_file() {
        unheld(|| fs::remove_file(to))?;
    }
    unheld(|| fs::copy(from, to))?;
    let _ = fs::remove_file(from);
    Ok(())
}
/// Moves every file of one folder into another, replacing those that are there.
fn relocate_all(from: &Path, to: &Path) -> io::Result<()> {
    let mut stack = vec![(from.to_path_buf(), to.to_path_buf())];
    while let Some((from, to)) = stack.pop() {
        fs::create_dir_all(&to)?;
        for entry in fs::read_dir(&from)? {
            let entry = entry?;
            let dest = to.join(entry.file_name());
            if entry.file_type()?.is_dir() {
                stack.push((entry.path(), dest));
            } else {
                relocate(&entry.path(), &dest)?;
            }
        }
    }
    Ok(())
}
/// Makes a prepared folder a profile of the launcher. Windows refuses to move a folder
/// while an antivirus reads any file in it: then the files move one by one, and the
/// description goes last, so an interrupted move is not taken for a finished build.
pub fn commit(root: &Path, stage: tempfile::TempDir, p: &Profile) -> Result<(), Stop> {
    fs::create_dir_all(stage.path().join(".minecraft"))?;
    let target = profile_dir(root, &p.id)?;
    fs::create_dir_all(root.join("profiles"))?;
    if !target.exists() {
        write_json(&stage.path().join(COPY), p)?;
        write_json(&stage.path().join(ABOUT), p)?;
        if unheld(|| fs::rename(stage.path(), &target)).is_ok() {
            return Ok(());
        }
        fs::remove_file(stage.path().join(ABOUT))?;
        fs::remove_file(stage.path().join(COPY))?;
    }
    relocate_all(stage.path(), &target)?;
    describe(root, p)
}
pub fn worlds(dir: &Path) -> Result<Vec<String>> {
    let mut out = vec![];
    let saves = dir.join(".minecraft/saves");
    if !saves.is_dir() {
        return Ok(out);
    }
    for entry in fs::read_dir(&saves).map_err(error)? {
        let entry = entry.map_err(error)?;
        if !entry.file_type().map_err(error)?.is_dir() {
            continue;
        }
        if let Some(name) = entry.file_name().to_str() {
            if safe_file_name(name).is_ok() && entry.path().join("level.dat").is_file() {
                out.push(name.to_owned())
            }
        }
    }
    out.sort();
    Ok(out)
}

pub fn same_file(a: &Path, b: &Path) -> Result<bool> {
    let mut a = fs::File::open(a).map_err(error)?;
    let mut b = fs::File::open(b).map_err(error)?;
    if a.metadata().map_err(error)?.len() != b.metadata().map_err(error)?.len() {
        return Ok(false);
    }
    let (mut x, mut y) = ([0u8; 65536], [0u8; 65536]);
    loop {
        let n = a.read(&mut x).map_err(error)?;
        if n == 0 {
            return Ok(true);
        }
        b.read_exact(&mut y[..n]).map_err(error)?;
        if x[..n] != y[..n] {
            return Ok(false);
        }
    }
}
pub fn loader_uid(loader: &str) -> Option<&'static str> {
    match loader {
        "fabric" => Some("net.fabricmc.fabric-loader"),
        "quilt" => Some("org.quiltmc.quilt-loader"),
        "forge" => Some("net.minecraftforge"),
        "neoforge" => Some("net.neoforged"),
        _ => None,
    }
}
/// Names the loader version a profile left open: the stable one for its game.
pub async fn resolve_loader(progress: &net::Progress, client: &reqwest::Client, p: &mut Profile) -> Result<(), Stop> {
    if p.loader_version.is_empty() {
        p.loader_version = fitting_loader(progress, client, p, false).await?;
    }
    Ok(())
}
/// Orders the versions of a loader: a release goes before any beta, the greater number before the less.
pub fn age(version: &str) -> (bool, Vec<u64>) {
    let numbers = version.split(|c: char| !c.is_ascii_digit()).filter_map(|n| n.parse().ok()).collect();
    (!version.contains('-'), numbers)
}
/// Forge has an installer from 1.5.2 on: its builds for older games were laid into the game's own file by hand.
fn too_old(loader: &str, game: &str) -> bool {
    loader == "forge" && age(game).1 < vec![1, 5, 2]
}
/// The loader for a profile's game: the one its authors recommend, or the newest.
pub async fn fitting_loader(progress: &net::Progress, client: &reqwest::Client, p: &Profile, newest: bool) -> Result<String, Stop> {
    let Some(uid) = loader_uid(&p.loader) else {
        return Ok(String::new());
    };
    if too_old(&p.loader, &p.game) {
        let said = format!("Forge для Minecraft {} не ставится сам: установщик у него есть начиная с 1.5.2. Выберите версию новее или игру без загрузчика.", p.game);
        return Err(Stop::new(Kind::Final, said));
    }
    #[derive(Deserialize)]
    struct Index {
        versions: Vec<Loader>,
    }
    #[derive(Deserialize)]
    struct Loader {
        version: String,
        #[serde(default)]
        requires: Vec<Require>,
        #[serde(default)]
        recommended: bool,
    }
    #[derive(Deserialize)]
    struct Require {
        uid: String,
        equals: Option<String>,
    }
    let endpoint = match p.loader.as_str() {
        "fabric" => format!("https://meta.fabricmc.net/v2/versions/loader/{}", p.game),
        "quilt" => format!("https://meta.quiltmc.org/v3/versions/loader/{}", p.game),
        _ => format!("https://meta.prismlauncher.org/v1/{uid}/index.json"),
    };
    let absent = "Загрузчик для этой версии Minecraft отсутствует";
    // A player who cannot reach the loader's own site gets the list through the forum.
    let mut routes = vec![reqwest::Url::parse(&endpoint).map_err(error)?];
    routes.extend(net::game_mirror(&endpoint).and_then(|m| reqwest::Url::parse(&m).ok()));
    let told = |stop: Stop| if stop.passes() { stop } else { Stop::new(Kind::Final, absent) };
    let found = if p.loader == "fabric" || p.loader == "quilt" {
        #[derive(Deserialize)]
        struct Item {
            loader: Version,
        }
        #[derive(Deserialize)]
        struct Version {
            version: String,
            stable: Option<bool>,
        }
        let versions: Vec<Item> = net::patient(progress, client, &routes, None).await.map_err(told)?;
        // Quilt marks no release as the stable one and lists them in no order at all.
        let stable = versions.iter().find(|x| x.loader.stable == Some(true));
        stable.or_else(|| versions.iter().max_by_key(|x| age(&x.loader.version))).map(|x| x.loader.version.clone())
    } else {
        let index: Index = net::patient(progress, client, &routes, None).await.map_err(told)?;
        let fits = |x: &&Loader| {
            x.requires
                .iter()
                .any(|r| r.uid == "net.minecraft" && r.equals.as_deref() == Some(&p.game))
        };
        index
            .versions
            .iter()
            .filter(fits)
            .find(|x| x.recommended && !newest)
            .or_else(|| index.versions.iter().find(fits))
            .map(|x| x.version.clone())
    };
    Ok(found.filter(|s| version(s)).ok_or(absent)?)
}
// Everything is confined to the instance game directory. Runtime, credentials
// and generated local state belong to the launcher or player, never to a pack.
pub fn game_content(relative: &str) -> bool {
    let path = relative.replace('\\', "/");
    let Some(top) = path
        .split('/')
        .next()
        .filter(|s| !s.is_empty() && !s.starts_with('.'))
    else {
        return false;
    };
    !matches!(
        top.to_ascii_lowercase().as_str(),
        "versions"
            | "libraries"
            | "assets"
            | "runtime"
            | "natives"
            | "bin"
            | "logs"
            | "crash-reports"
            | "screenshots"
            | "launcher_profiles.json"
            | "launcher_accounts.json"
            | "accounts.json"
            | "usercache.json"
            | "authentication.json"
            | "launcher_msa_credentials.bin"
            | "webcache"
            | "instance.cfg"
            | "mmc-pack.json"
            | "manifest.json"
            | "modrinth.index.json"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn forge_is_not_promised_to_games_older_than_its_installer() {
        for game in ["1.1", "1.2.5", "1.4.7", "1.5", "1.5.1"] {
            assert!(too_old("forge", game), "{game}");
        }
        for game in ["1.5.2", "1.6.4", "1.12.2", "1.21.1", "26.3", "13w16a"] {
            assert!(!too_old("forge", game), "{game}");
        }
        assert!(!too_old("fabric", "1.3.2"));
    }

    #[test]
    fn the_newest_release_of_a_loader_goes_first() {
        let list = ["0.20.0-beta.9", "0.24.0", "0.16.1-beta.3", "0.30.2", "0.30.10", "0.31.0-beta.1"];
        assert_eq!(list.into_iter().max_by_key(|v| age(v)), Some("0.30.10"));
        assert_eq!(["0.1.0-beta.2", "0.1.0-beta.10"].into_iter().max_by_key(|v| age(v)), Some("0.1.0-beta.10"));
    }

    #[test]
    fn a_damaged_profile_comes_back_and_hides_no_other() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let add = |name: &str| {
            let p = new_profile(name, "1.21.1", "fabric", "0.16.5").unwrap();
            commit(root, tempfile::tempdir_in(root).unwrap(), &p).unwrap();
            p
        };
        let (a, b) = (add("A"), add("B"));
        assert_eq!(list(root).unwrap().len(), 2);
        // A power cut left the description empty: its copy brings the build back.
        let about = profile_dir(root, &a.id).unwrap().join(ABOUT);
        fs::write(&about, b"").unwrap();
        assert_eq!(read(root, &a.id).unwrap().name, "A");
        assert!(fs::metadata(&about).unwrap().len() > 0, "the description is written again");
        // Both are damaged: the other build stays in the list.
        fs::write(&about, b"{").unwrap();
        fs::write(about.with_file_name(COPY), b"{").unwrap();
        let names: Vec<String> = list(root).unwrap().into_iter().map(|p| p.name).collect();
        assert_eq!(names, ["B"]);
        assert!(read(root, &b.id).is_ok());
    }

    #[test]
    fn a_build_is_called_something_else() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let p = new_profile("Fabric 1.21.11", "1.21.11", "fabric", "0.18.4").unwrap();
        commit(root, tempfile::tempdir_in(root).unwrap(), &p).unwrap();
        assert_eq!(rename(root, &p.id, "  Выживание  ").unwrap().name, "Выживание");
        let now = read(root, &p.id).unwrap();
        assert_eq!((now.name.as_str(), now.game.as_str(), now.loader_version.as_str()), ("Выживание", "1.21.11", "0.18.4"));
        // The copy knows the new name as well.
        fs::write(profile_dir(root, &p.id).unwrap().join(ABOUT), b"").unwrap();
        assert_eq!(read(root, &p.id).unwrap().name, "Выживание");
        for bad in ["", "   ", "a\nb", &"я".repeat(101)] {
            assert!(rename(root, &p.id, bad).is_err(), "{bad:?}");
        }
        assert_eq!(read(root, &p.id).unwrap().name, "Выживание");
        assert!(rename(root, "нет такого", "Мир").is_err());
    }

    #[test]
    fn an_interrupted_move_is_finished_by_the_next_one() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let p = new_profile("Сборка", "1.20.1", "forge", "47.3.0").unwrap();
        let target = profile_dir(root, &p.id).unwrap();
        fs::create_dir_all(target.join(".minecraft/mods")).unwrap();
        fs::write(target.join(".minecraft/mods/a.jar"), b"half").unwrap();
        assert!(list(root).unwrap().is_empty(), "a folder without a description is not a build");
        let stage = tempfile::tempdir_in(root).unwrap();
        fs::create_dir_all(stage.path().join(".minecraft/mods/deep")).unwrap();
        fs::write(stage.path().join(".minecraft/mods/a.jar"), b"whole").unwrap();
        fs::write(stage.path().join(".minecraft/mods/deep/b.jar"), b"b").unwrap();
        commit(root, stage, &p).unwrap();
        assert_eq!(fs::read(target.join(".minecraft/mods/a.jar")).unwrap(), b"whole");
        assert_eq!(fs::read(target.join(".minecraft/mods/deep/b.jar")).unwrap(), b"b");
        assert_eq!(list(root).unwrap()[0].name, "Сборка");
    }

    #[cfg(windows)]
    #[test]
    fn a_build_moves_in_while_an_antivirus_reads_it() {
        use std::os::windows::fs::OpenOptionsExt;
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let p = new_profile("Сборка", "1.20.1", "forge", "47.3.0").unwrap();
        let stage = tempfile::tempdir_in(root).unwrap();
        fs::create_dir_all(stage.path().join(".minecraft/mods")).unwrap();
        let jar = stage.path().join(".minecraft/mods/a.jar");
        fs::write(&jar, b"jar").unwrap();
        // Read access shared for reading only, as a scanner opens files.
        let scan = fs::OpenOptions::new().read(true).share_mode(1).open(&jar).unwrap();
        assert!(fs::rename(stage.path(), root.join("elsewhere")).is_err());
        let done = std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(700));
            drop(scan);
        });
        commit(root, stage, &p).unwrap();
        done.join().unwrap();
        assert_eq!(fs::read(profile_dir(root, &p.id).unwrap().join(".minecraft/mods/a.jar")).unwrap(), b"jar");
    }
}
