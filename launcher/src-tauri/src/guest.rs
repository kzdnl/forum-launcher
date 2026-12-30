//! Getting a game ready for a friend's world with mods. Minecraft lets in only a game that knows the
//! blocks, items and creatures the mods have added to the world. So the launcher of the host names
//! the mods of its game as the world opens, and the launcher of a guest looks which of its profiles
//! has them. When none has, the friend gets a profile of its own: the same files, found in the
//! catalogue by their digests. Nothing is taken from the computer of the host, and the player's own
//! profiles stay as they are.

use crate::{
    import,
    install::{self, About, Replacement},
    net::{self, error, Meter, Progress, Report, Stop},
    profiles::{self, Origin, Profile},
    safepath::{safe_child, storable_name},
    AppState, Failure,
};
use futures_util::{stream, StreamExt, TryStreamExt};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256, Sha512};
use std::{
    collections::{HashMap, HashSet},
    fs, io,
    path::{Path, PathBuf},
    sync::{Arc, LazyLock, Mutex},
    time::SystemTime,
};
use tauri::{AppHandle, Emitter, State};

type Result<T> = net::Result<T, Stop>;

/// The forum takes no longer list, and the largest packs have fewer.
const MOST: usize = 800;
/// Mods looked for by their id, one by one, when nobody has published their files.
const NAMED: usize = 20;

/// A mod both sides of a world need.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Need {
    pub id: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub version: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub name: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub sha512: String,
    /// It has blocks, items or creatures of its own: nobody is let in without it, and it has to be
    /// the same version.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub adds: bool,
    /// Its two sides talk to each other, and Forge turns away a game without it.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub talks: bool,
}
impl Need {
    /// Whether the world stays closed to a game without the mod.
    fn must(&self) -> bool {
        self.adds || self.talks
    }
}

/// A friend's world as the forum tells of it.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct World {
    host: String,
    game: String,
    loader: String,
    loader_version: String,
    resource: u64,
    release: String,
    /// Nothing when the launcher of the host is too old to name them.
    mods: Option<Vec<Need>>,
}

/// Forge looks through the mods of both sides, and does not connect a game that has more either.
fn strict(loader: &str) -> bool {
    matches!(loader, "forge" | "neoforge")
}
/// The game itself and the loaders whose game goes anywhere, mods or no mods.
fn easy(loader: &str) -> bool {
    matches!(loader, "" | "vanilla" | "fabric" | "quilt")
}

impl World {
    /// Whether a profile on this loader may be let in. A world with nothing of its own is open to
    /// any game of its version: the player goes there with the mods they are used to.
    fn takes(&self, loader: &str) -> bool {
        let plain = matches!(self.loader.as_str(), "" | "vanilla") || self.mods.as_ref().is_some_and(|mods| !mods.iter().any(Need::must));
        self.loader.is_empty() || self.loader.eq_ignore_ascii_case(loader) || plain && easy(&self.loader) && easy(loader)
    }
    fn needs(&self) -> &[Need] {
        self.mods.as_deref().unwrap_or_default()
    }
    /// The profile made for this friend: the same one every time.
    fn own(&self) -> String {
        let mut id = Sha256::new();
        for part in ["world", &self.host.to_lowercase(), &self.game, &self.loader, &self.resource.to_string(), &self.release] {
            id.update(part);
            id.update([0]);
        }
        hex::encode(&id.finalize()[..16])
    }
}

/// What keeps a profile out of a world.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Lack {
    /// Mods that are not there, or are there in another version.
    mods: Vec<Need>,
    /// Mods with things the world does not know, where that matters.
    extra: Vec<String>,
}
impl Lack {
    fn none(&self) -> bool {
        self.mods.is_empty() && self.extra.is_empty()
    }
}

/// How the player gets into the world.
#[derive(Debug, Default, Serialize)]
pub struct Way {
    /// The profile the world lets in as it is; empty when there is none.
    profile: String,
    #[serde(flatten)]
    lack: Lack,
    /// The profile the friend's one is made of; empty when it is made anew.
    base: String,
    /// That is the friend's own one, made before: it only has to follow the world.
    own: bool,
    /// The player's nearest profile, to try without the mods or to take the settings from.
    near: String,
    /// The modpack of the world has to come first: it is not here, or only in another release.
    pack: bool,
}

/// What a jar says of itself, read once while the file stays the same.
fn look(jar: &Path) -> Arc<About> {
    type Known = HashMap<PathBuf, (u64, Option<SystemTime>, Arc<About>)>;
    static SEEN: LazyLock<Mutex<Known>> = LazyLock::new(Mutex::default);
    let meta = fs::metadata(jar).ok();
    let (size, time) = (meta.as_ref().map_or(0, fs::Metadata::len), meta.and_then(|m| m.modified().ok()));
    let seen = |known: &Known| known.get(jar).filter(|(s, t, _)| (*s, *t) == (size, time)).map(|(_, _, about)| about.clone());
    if let Some(about) = seen(&SEEN.lock().unwrap_or_else(|e| e.into_inner())) {
        return about;
    }
    let about = Arc::new(install::about(jar));
    SEEN.lock().unwrap_or_else(|e| e.into_inner()).insert(jar.to_owned(), (size, time, about.clone()));
    about
}

/// A mod file of a profile, on or switched off.
struct Jar {
    path: PathBuf,
    on: bool,
    /// The digest it came with from the catalogue.
    sha512: String,
}
impl Jar {
    fn about(&self) -> Arc<About> {
        look(&self.path)
    }
    fn answers(&self, id: &str) -> bool {
        let about = self.about();
        about.id.eq_ignore_ascii_case(id) || about.ids.iter().any(|own| own.eq_ignore_ascii_case(id))
    }
    fn same_file(&self, need: &Need) -> bool {
        self.sha512.len() == 128 && self.sha512.eq_ignore_ascii_case(&need.sha512)
    }
    /// The very mod in the very version, by its own words.
    fn is(&self, need: &Need) -> bool {
        let known = |version: &str| !version.is_empty() && !version.contains(['$', '@']);
        let own = &self.about().version;
        self.answers(&need.id) && (*own == need.version || !known(own) || !known(&need.version))
    }
    fn name(&self) -> String {
        let file = self.path.file_name().unwrap_or_default().to_string_lossy();
        self.about().names.first().cloned().unwrap_or_else(|| file.trim_end_matches(".jar").to_owned())
    }
}

/// The mods of a profile, by the names of their files.
fn shelf(dir: &Path) -> Vec<Jar> {
    let origins = profiles::origins(dir);
    let mut paths: Vec<PathBuf> = fs::read_dir(dir.join(".minecraft/mods")).into_iter().flatten().flatten().map(|f| f.path()).collect();
    paths.sort();
    paths
        .into_iter()
        .filter_map(|path| {
            let file = path.file_name()?.to_string_lossy().into_owned();
            let name = file.strip_suffix(".disabled").unwrap_or(&file);
            let sha512 = origins.get(&format!("mods/{name}")).map(|o| o.sha512.clone()).unwrap_or_default();
            (name.to_ascii_lowercase().ends_with(".jar") && path.is_file()).then(|| Jar { on: name == file, sha512, path })
        })
        .collect()
}

fn digest(path: &Path) -> Option<String> {
    let mut sum = Sha512::new();
    io::copy(&mut fs::File::open(path).ok()?, &mut sum).ok()?;
    Some(hex::encode(sum.finalize()))
}

/// The mods of a game that both sides of its world need. What only draws something for the player,
/// Forum Client among them, stays out, and so does what a server does alone.
pub fn kit(dir: &Path, loader: &str) -> Vec<Need> {
    let mut all: Vec<Need> = shelf(dir)
        .into_iter()
        .filter(|jar| jar.on)
        .filter_map(|jar| {
            let about = jar.about();
            (!about.id.is_empty() && !about.lone).then(|| Need {
                id: about.id.clone(),
                version: about.version.clone(),
                name: about.names.first().cloned().unwrap_or_default(),
                sha512: Some(jar.sha512).filter(|sum| sum.len() == 128).or_else(|| digest(&jar.path)).unwrap_or_default(),
                adds: about.adds,
                talks: about.talks && strict(loader),
            })
        })
        .collect();
    // Should the list be too long, what nobody gets in without goes first.
    all.sort_by_key(|need| (!need.adds, !need.talks));
    all.truncate(MOST);
    all
}

/// Mods of the profile with things the world does not know.
fn strangers<'a>(jars: &'a [Jar], world: &World) -> Vec<&'a Jar> {
    let Some(needs) = world.mods.as_ref().filter(|_| strict(&world.loader)) else {
        return vec![];
    };
    let known = |jar: &Jar| needs.iter().any(|need| jar.same_file(need)) || needs.iter().any(|need| jar.answers(&need.id));
    jars.iter().filter(|jar| jar.on && jar.about().adds && !jar.about().lone && !known(jar)).collect()
}

fn lack(dir: &Path, world: &World) -> Lack {
    let jars = shelf(dir);
    let here = |need: &&Need| {
        let on = || jars.iter().filter(|jar| jar.on);
        on().any(|jar| jar.same_file(need)) || on().any(|jar| if need.adds { jar.is(need) } else { jar.answers(&need.id) })
    };
    Lack {
        mods: world.needs().iter().filter(|need| need.must() && !here(need)).cloned().collect(),
        extra: strangers(&jars, world).into_iter().map(Jar::name).collect(),
    }
}

/// Mods of one build with blocks, items or creatures of their own that another has not: what they have
/// put into a world is lost there.
pub fn missing(from: &Path, to: &Path) -> Vec<String> {
    let (here, there) = (shelf(from), shelf(to));
    let known = |jar: &Jar| there.iter().any(|other| other.on && other.answers(&jar.about().id));
    here.iter().filter(|jar| jar.on && jar.about().adds && !jar.about().lone && !jar.about().id.is_empty() && !known(jar)).map(Jar::name).collect()
}

/// Looks for a profile the world lets in: the one made for this friend, the one on the screen, the
/// player's others, and the packs last. When there is none, tells what the nearest one lacks.
fn way(root: &Path, world: &World, active: &str) -> Result<Way> {
    let own = world.own();
    let mut all = profiles::list(root)?;
    all.retain(|p| {
        (world.game.is_empty() || world.game == p.game) && world.takes(&p.loader) && (world.resource == 0 || world.resource == p.resource)
    });
    all.sort_by_key(|p| (p.id != own, p.id != active, !p.loader.eq_ignore_ascii_case(&world.loader), world.resource == 0 && p.resource != 0));
    let near = all.first().map(|p| p.id.clone()).unwrap_or_default();
    let mut nearest: Option<(&Profile, Lack)> = None;
    for p in &all {
        let lack = lack(&profiles::profile_dir(root, &p.id)?, world);
        if lack.none() {
            return Ok(Way { profile: p.id.clone(), ..Way::default() });
        }
        // A copy is made of the same release of the pack; another one is no use.
        if nearest.is_none() && (p.id == own || world.resource != 0 && (world.release.is_empty() || p.release == world.release)) {
            nearest = Some((p, lack));
        }
    }
    Ok(match nearest {
        Some((p, lack)) => Way { base: p.id.clone(), own: p.id == own, lack, near, ..Way::default() },
        None => Way {
            near,
            pack: world.resource != 0,
            lack: Lack { mods: world.needs().iter().filter(|need| need.must()).cloned().collect(), extra: vec![] },
            ..Way::default()
        },
    })
}

/// Makes the profile for this friend: a copy of the build, or a new one with the settings of the
/// player's nearest profile.
async fn make(progress: &Progress, client: &Client, root: &Path, world: &World, base: Option<Profile>, near: &str) -> Result<()> {
    let of = base.as_ref().map_or_else(
        || [world.game.as_str(), install::loader_name(&world.loader)].join(" ").trim_end().to_owned(),
        |p| p.name.clone(),
    );
    let host: String = world.host.chars().filter(|c| !c.is_control()).take(40).collect();
    let name = format!("{} — к {host}", of.chars().take(55).collect::<String>().trim_end());
    let stage = tempfile::Builder::new().prefix(".new").tempdir_in(root)?;
    let mut p = match base {
        Some(base) => {
            let from = profiles::profile_dir(root, &base.id)?;
            import::copy_build(&from.join(".minecraft"), &stage.path().join(".minecraft"), progress)?;
            let _ = profiles::remember_origins(stage.path(), profiles::origins(&from).into_iter().collect());
            Profile { name, ..base }
        }
        None => {
            let loader = if world.loader.is_empty() { "vanilla" } else { &world.loader };
            let version = Some(world.loader_version.as_str()).filter(|v| loader != "vanilla" && profiles::version(v)).unwrap_or_default();
            let mut p = profiles::new_profile(&name, &world.game, loader, version)?;
            profiles::resolve_loader(progress, client, &mut p).await?;
            // The language, the keys and the sound are those the player is used to.
            if let Ok(near) = profiles::profile_dir(root, near) {
                let game = stage.path().join(".minecraft");
                let _ = fs::create_dir_all(&game).and_then(|()| fs::copy(near.join(".minecraft/options.txt"), game.join("options.txt")));
            }
            p
        }
    };
    p.id = world.own();
    profiles::commit(root, stage, &p)
}

#[derive(Deserialize)]
struct Files {
    files: HashMap<String, Replacement>,
}

/// Puts the mods of the world into the profile made for the friend, in the versions the world has.
/// What the catalogue does not have stays out: lack() tells of it.
async fn bring(progress: &Progress, client: &Client, root: &Path, p: &Profile, world: &World, token: Option<&str>) -> Result<()> {
    let dir = profiles::profile_dir(root, &p.id)?;
    let game = dir.join(".minecraft");
    fs::create_dir_all(game.join("mods"))?;
    let jars = shelf(&dir);
    let mut wanted = Vec::new();
    for need in world.needs() {
        let fits: Vec<&Jar> = jars.iter().filter(|jar| jar.same_file(need) || jar.is(need)).collect();
        match fits.iter().find(|jar| jar.on).or(fits.first()) {
            Some(jar) if jar.on => {}
            Some(jar) => profiles::relocate(&jar.path, &jar.path.with_extension(""))?,
            None => wanted.push(need),
        }
    }
    let sums: Vec<&str> = wanted.iter().map(|need| need.sha512.as_str()).filter(|sum| sum.len() == 128).collect();
    let mut found = HashMap::new();
    if !sums.is_empty() {
        progress("Ищем моды мира в каталоге".into());
        let sums = sums.join(",");
        found = net::patient_form::<Files>(progress, client, net::site_url("/api/launcher/world-files")?, &[("sha512", &sums)], token).await?.files;
    }
    let mut files: Vec<(Need, Replacement)> = Vec::new();
    let mut unknown = Vec::new();
    for need in wanted {
        match found.remove(&need.sha512) {
            Some(file) => files.push((need.clone(), file)),
            None if need.must() => unknown.push(need),
            None => {}
        }
    }
    for need in unknown.into_iter().take(NAMED) {
        let file = install::by_id(progress, client, token, (&p.game, &p.loader), &need.id, &format!("={}", need.version)).await?;
        files.extend(file.map(|file| (need.clone(), file)));
    }

    let tmp = tempfile::tempdir_in(root)?;
    let staged = tmp.path().join("mods");
    fs::create_dir_all(&staged)?;
    let mut names = HashSet::new();
    files.retain(|(_, file)| {
        let name = storable_name(&file.filename).to_ascii_lowercase();
        name.ends_with(".jar") && names.insert(name)
    });
    let bytes = files.iter().map(|(_, file)| file.size).sum();
    install::enough_space(root, bytes + (128 << 20))?;
    let meter = Meter::new(progress, "Моды мира", bytes, files.len() as u64);
    let cache = root.join("objects");
    let (staged, cache, meter) = (&staged, &cache, &meter);
    let came: Vec<Option<(Need, String, Replacement)>> = stream::iter(files.into_iter().map(|(need, file)| async move {
        let name = storable_name(&file.filename);
        let jar = safe_child(staged, &name)?;
        match install::bring(client, &file, &jar, cache, Some(meter)).await {
            Ok(()) => {}
            // Gone from everywhere: the world may still let in without it.
            Err(stop) if !stop.passes() => return Ok(None),
            Err(stop) => return Err(stop),
        }
        meter.file_done();
        // A file found by the id alone may be another mod.
        let right = file.sha512.eq_ignore_ascii_case(&need.sha512) || Jar { path: jar, on: true, sha512: String::new() }.answers(&need.id);
        Ok::<_, Stop>(right.then_some((need, name, file)))
    }))
    .buffer_unordered(6)
    .try_collect()
    .await?;

    let (mut paths, mut origins) = (Vec::new(), Vec::new());
    for (need, name, file) in came.into_iter().flatten() {
        for old in jars.iter().filter(|jar| jar.on && jar.path.exists() && jar.answers(&need.id)) {
            net::unheld(|| fs::remove_file(&old.path))?;
        }
        let (project, version) = install::modrinth_release(&file.url).unwrap_or_default();
        paths.push(format!("mods/{name}"));
        origins.push((format!("mods/{name}"), Origin { resource: 0, project, version, sha512: file.sha512.to_ascii_lowercase() }));
    }
    install::commit_files(&game, tmp.path(), &paths, "")?;
    let _ = profiles::remember_origins(&dir, origins);
    Ok(())
}

/// The profile the player enters with, and what the catalogue did not have.
#[derive(Serialize)]
pub struct Ready {
    profile: Profile,
    #[serde(flatten)]
    lack: Lack,
}

/// Which profile the world of a friend lets in, and what is missing when none is.
#[tauri::command]
pub async fn world_way(app: AppHandle, world: World, active: String) -> net::Result<Way> {
    let root = profiles::root(&app)?;
    Ok(tauri::async_runtime::spawn_blocking(move || way(&root, &world, &active)).await.map_err(error)??)
}

/// What keeps a game that is open out of the world.
#[tauri::command]
pub async fn world_lack(app: AppHandle, world: World, profile: String) -> net::Result<Lack> {
    let dir = profiles::profile_dir(&profiles::root(&app)?, &profile)?;
    tauri::async_runtime::spawn_blocking(move || lack(&dir, &world)).await.map_err(error)
}

/// Makes the profile for this friend, or brings it up to what the world has now.
#[tauri::command]
pub async fn world_ready(app: AppHandle, state: State<'_, AppState>, world: World, base: String, near: String) -> std::result::Result<Ready, Failure> {
    let _job = state.work()?;
    let root = profiles::root(&app)?;
    let token = crate::install_session(&app);
    let id = world.own();
    state.games.free(&id)?;
    let events = app.clone();
    let progress = move |report: Report| {
        let _ = events.emit("progress", report);
    };
    if profiles::read(&root, &id).is_err() {
        let base = if base.is_empty() { None } else { Some(profiles::read(&root, &base)?) };
        make(&progress, &state.http, &root, &world, base, &near).await?;
    }
    let profile = profiles::read(&root, &id)?;
    // When nobody is kept out for want of a mod, the rest are not needed either.
    if world.needs().iter().any(Need::must) {
        bring(&progress, &state.http, &root, &profile, &world, token.as_deref()).await?;
    }
    let dir = profiles::profile_dir(&root, &id)?;
    for jar in strangers(&shelf(&dir), &world) {
        profiles::relocate(&jar.path, &install::switched_off(&jar.path)).map_err(Stop::from)?;
    }
    let lack = tauri::async_runtime::spawn_blocking(move || lack(&dir, &world)).await.map_err(error)?;
    Ok(Ready { profile, lack })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    /// A mod for Fabric or Forge; `adds` gives it a block of its own.
    fn put(path: &Path, loader: &str, id: &str, version: &str, side: &str, adds: bool) {
        let (name, text) = match loader {
            "fabric" => ("fabric.mod.json", format!(r#"{{"id":"{id}","name":"Mod {id}","version":"{version}","environment":"{side}"}}"#)),
            _ => (
                "META-INF/mods.toml",
                format!("[[mods]]\nmodId=\"{id}\"\ndisplayName=\"Mod {id}\"\nversion=\"{version}\"\n[[dependencies.{id}]]\nmodId=\"minecraft\"\nmandatory=true\nside=\"{side}\"\n"),
            ),
        };
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
        let plain = zip::write::SimpleFileOptions::default();
        zip.start_file(name, plain).unwrap();
        zip.write_all(text.as_bytes()).unwrap();
        if adds {
            zip.start_file(format!("assets/{id}/blockstates/a.json"), plain).unwrap();
        }
        zip.finish().unwrap();
    }
    /// A profile with mods: file, id, version, side and whether the mod has a block.
    fn profile(root: &Path, n: u8, loader: &str, pack: (u64, &str), mods: &[(&str, &str, &str, &str, bool)]) -> String {
        let p = Profile {
            id: format!("{n:032x}"),
            resource: pack.0,
            release: pack.1.into(),
            ..profiles::new_profile(&format!("P{n}"), "1.20.1", loader, "0.16.9").unwrap()
        };
        let dir = profiles::profile_dir(root, &p.id).unwrap();
        fs::create_dir_all(dir.join(".minecraft/mods")).unwrap();
        profiles::describe(root, &p).unwrap();
        for (file, id, version, side, adds) in mods {
            put(&dir.join(".minecraft/mods").join(file), loader, id, version, side, *adds);
        }
        p.id
    }
    fn dir(root: &Path, id: &str) -> PathBuf {
        profiles::profile_dir(root, id).unwrap()
    }
    fn world(loader: &str, mods: Option<Vec<Need>>) -> World {
        World { host: "Bob".into(), game: "1.20.1".into(), loader: loader.into(), mods, ..World::default() }
    }
    fn ids(needs: &[Need]) -> Vec<&str> {
        needs.iter().map(|need| need.id.as_str()).collect()
    }

    #[test]
    fn the_host_names_the_mods_both_sides_need() {
        let tmp = tempfile::tempdir().unwrap();
        let id = profile(tmp.path(), 1, "fabric", (0, ""), &[
            ("api.jar", "fabric-api", "0.9", "*", false),
            ("create.jar", "create", "6.0", "*", true),
            ("sodium.jar", "sodium", "0.6", "client", false),
            ("off.jar.disabled", "off", "1", "*", true),
        ]);
        let dir = dir(tmp.path(), &id);
        fs::write(dir.join(".minecraft/mods/notes.txt"), "x").unwrap();
        fs::write(dir.join(".minecraft/mods/broken.jar"), "x").unwrap();
        let sum = "ab".repeat(64);
        profiles::remember_origins(&dir, vec![("mods/create.jar".into(), Origin { sha512: sum.clone(), ..Origin::default() })]).unwrap();
        let kit = kit(&dir, "fabric");
        assert_eq!(ids(&kit), ["create", "fabric-api"]);
        assert_eq!((kit[0].version.as_str(), kit[0].name.as_str(), &kit[0].sha512, kit[0].adds), ("6.0", "Mod create", &sum, true));
        // The digest of a file the player has put in is counted.
        assert_eq!(kit[1].sha512, digest(&dir.join(".minecraft/mods/api.jar")).unwrap());
        // What the forum gets and gives back is the same.
        assert_eq!(serde_json::from_str::<Vec<Need>>(&serde_json::to_string(&kit).unwrap()).unwrap(), kit);
    }

    #[test]
    fn a_profile_is_measured_by_the_world() {
        let tmp = tempfile::tempdir().unwrap();
        let host = profile(tmp.path(), 1, "fabric", (0, ""), &[
            ("create.jar", "create", "6.0", "*", true),
            ("farm.jar", "farm", "1.2", "*", true),
            ("lithium.jar", "lithium", "0.14", "*", false),
        ]);
        let place = world("fabric", Some(kit(&dir(tmp.path(), &host), "fabric")));
        let guest = |mods: &[(&str, &str, &str, &str, bool)]| {
            let id = profile(tmp.path(), 2, "fabric", (0, ""), mods);
            let lack = lack(&dir(tmp.path(), &id), &place);
            fs::remove_dir_all(dir(tmp.path(), &id)).unwrap();
            lack
        };
        // Other names of the files, a mod that adds nothing left out, and one more of the player's own.
        assert!(guest(&[("c.jar", "create", "6.0", "*", true), ("f.jar", "farm", "1.2", "*", true), ("own.jar", "own", "1", "*", true)]).none());
        assert_eq!(ids(&guest(&[("c.jar", "create", "6.1", "*", true), ("f.jar.disabled", "farm", "1.2", "*", true)]).mods), ["create", "farm"]);
        assert_eq!(ids(&guest(&[]).mods), ["create", "farm"]);
        // The same file is the same mod, whatever it says of itself.
        let id = profile(tmp.path(), 3, "fabric", (0, ""), &[("c.jar", "other", "0", "*", true), ("f.jar", "farm", "1.2", "*", true)]);
        profiles::remember_origins(&dir(tmp.path(), &id), vec![("mods/c.jar".into(), Origin { sha512: place.needs()[0].sha512.clone(), ..Origin::default() })]).unwrap();
        assert!(lack(&dir(tmp.path(), &id), &place).none());
        // A launcher that names no mods: nothing is known, and nothing stands in the way.
        assert!(lack(&dir(tmp.path(), &id), &world("fabric", None)).none());
    }

    #[test]
    fn forge_does_not_take_a_game_with_more_than_the_world_has() {
        let tmp = tempfile::tempdir().unwrap();
        let mine = profile(tmp.path(), 1, "forge", (0, ""), &[
            ("quark.jar", "quark", "4", "BOTH", true),
            ("jei.jar", "jei", "15", "BOTH", false),
            ("map.jar", "map", "1", "CLIENT", true),
        ]);
        let need = |id: &str| Need { id: id.into(), version: "4".into(), adds: true, ..Need::default() };
        let lack = |needs| lack(&dir(tmp.path(), &mine), &world("forge", needs));
        assert_eq!(lack(Some(vec![])), Lack { mods: vec![], extra: vec!["Mod quark".into()] });
        assert!(lack(Some(vec![need("quark")])).none());
        assert!(lack(None).none());
        // A mod that only talks to its other side has to be there, in whatever version.
        let talks = |id: &str| Need { id: id.into(), version: "99".into(), talks: true, ..Need::default() };
        assert!(lack(Some(vec![need("quark"), talks("jei")])).none());
        assert_eq!(ids(&lack(Some(vec![need("quark"), talks("curios")])).mods), ["curios"]);
        // Only Forge asks for it, so only a host on Forge tells of it.
        let path = dir(tmp.path(), &mine).join(".minecraft/mods/curios.jar");
        put(&path, "forge", "curios", "5", "BOTH", false);
        let mut zip = zip::ZipWriter::new_append(fs::OpenOptions::new().read(true).write(true).open(&path).unwrap()).unwrap();
        zip.start_file("top/curios/network/Hello.class", zip::write::SimpleFileOptions::default()).unwrap();
        zip.finish().unwrap();
        let told = |loader: &str| kit(&dir(tmp.path(), &mine), loader).into_iter().filter(Need::must).map(|need| need.id).collect::<Vec<_>>();
        assert_eq!((told("forge"), told("fabric")), (vec!["quark".to_owned(), "curios".into()], vec!["quark".into()]));
    }

    #[test]
    fn the_nearest_profile_is_found_for_a_world() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let farm: (&str, &str, &str, &str, bool) = ("farm.jar", "farm", "1", "*", true);
        let plain = profile(root, 1, "fabric", (0, ""), &[]);
        let farmer = profile(root, 2, "fabric", (0, ""), &[farm]);
        let other = profile(root, 3, "fabric", (0, ""), &[farm]);
        let pack = profile(root, 4, "fabric", (77, "https://a/1"), &[farm]);
        let _forge = profile(root, 5, "forge", (0, ""), &[]);
        let need = || vec![Need { id: "farm".into(), version: "1".into(), adds: true, ..Need::default() }];
        let go = |world: &World, active: &str| way(root, world, active).unwrap();

        // A world with nothing of its own takes the game of any easy loader, the same one first.
        let vanilla = world("vanilla", Some(vec![]));
        assert_eq!((go(&vanilla, "").profile, go(&vanilla, &farmer).profile), (plain.clone(), farmer.clone()));
        assert_eq!(go(&World { loader: "quilt".into(), ..vanilla.clone() }, "").profile, plain);
        assert_eq!(go(&world("quilt", None), "").profile, "");
        assert_eq!(go(&world("quilt", Some(need())), "").profile, "");
        // Any profile does for a world without mods; the one on the screen comes first.
        assert_eq!(go(&world("fabric", Some(vec![])), &pack).profile, pack);
        assert_eq!(go(&world("fabric", None), "").profile, plain);
        assert_eq!(go(&world("fabric", Some(need())), &plain).profile, farmer);
        assert_eq!(go(&world("fabric", Some(need())), &other).profile, other);
        // None fits: a new profile is made, of nothing.
        let mut far = world("fabric", Some(vec![Need { version: "2".into(), ..need().remove(0) }]));
        let found = go(&far, &farmer);
        assert_eq!((found.profile.as_str(), found.base.as_str(), found.pack, ids(&found.lack.mods)), ("", "", false, vec!["farm"]));
        assert_eq!((found.near.as_str(), found.own), (farmer.as_str(), false));
        // The profile made for this friend before is brought up to date.
        let own = Profile { id: far.own(), ..profiles::read(root, &plain).unwrap() };
        fs::create_dir_all(dir(root, &own.id).join(".minecraft/mods")).unwrap();
        profiles::describe(root, &own).unwrap();
        let found = go(&far, &farmer);
        assert_eq!((found.base.as_str(), found.own, found.near.as_str()), (own.id.as_str(), true, own.id.as_str()));
        put(&dir(root, &own.id).join(".minecraft/mods/farm.jar"), "fabric", "farm", "2", "*", true);
        assert_eq!(go(&far, &farmer).profile, own.id);
        far.host = "Carol".into();
        assert_ne!(far.own(), own.id);

        // A modpack: the same one, whatever its release, when it has the mods of the world.
        let mut packed = World { resource: 77, release: "https://a/2".into(), ..world("fabric", Some(need())) };
        assert_eq!(go(&packed, &farmer).profile, pack);
        packed.mods = Some(vec![Need { id: "more".into(), adds: true, ..Need::default() }]);
        // Another release: the pack of the host comes first.
        assert_eq!((go(&packed, "").pack, go(&packed, "").base.as_str()), (true, ""));
        packed.release = "https://a/1".into();
        assert_eq!((go(&packed, "").pack, go(&packed, "").base, go(&packed, "").own), (false, pack, false));
        packed.resource = 78;
        assert!(go(&packed, "").pack);
        // Nobody has this version of the game.
        let strange = World { game: "1.8.9".into(), ..world("vanilla", None) };
        let found = go(&strange, &farmer);
        assert!(found.profile.is_empty() && found.lack.none() && !found.pack && found.base.is_empty());
    }

    #[test]
    fn a_copy_of_a_build_is_made_for_the_friend() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let pack = profile(root, 4, "fabric", (77, "https://a/1"), &[("farm.jar", "farm", "1", "*", true)]);
        let game = dir(root, &pack).join(".minecraft");
        for file in ["config/farm.toml", "saves/World/level.dat", "screenshots/a.png", "logs/latest.log", "options.txt"] {
            fs::create_dir_all(game.join(file).parent().unwrap()).unwrap();
            fs::write(game.join(file), file).unwrap();
        }
        profiles::remember_origins(&dir(root, &pack), vec![("mods/farm.jar".into(), Origin { sha512: "ab".repeat(64), ..Origin::default() })]).unwrap();
        let place = World { resource: 77, release: "https://a/1".into(), ..world("fabric", Some(vec![])) };
        let base = profiles::read(root, &pack).unwrap();
        let client = net::client().unwrap();
        tauri::async_runtime::block_on(make(&|_| {}, &client, root, &place, Some(base), "")).unwrap();
        let made = profiles::read(root, &place.own()).unwrap();
        assert_eq!((made.name.as_str(), made.resource, made.release.as_str(), made.loader_version.as_str()), ("P4 — к Bob", 77, "https://a/1", "0.16.9"));
        let copy = dir(root, &made.id).join(".minecraft");
        assert!(copy.join("mods/farm.jar").is_file() && copy.join("config/farm.toml").is_file() && copy.join("options.txt").is_file());
        assert!(!copy.join("saves").exists() && !copy.join("screenshots").exists() && !copy.join("logs").exists());
        assert_eq!(profiles::origins(&dir(root, &made.id)).len(), 1);
        assert!(game.join("saves/World/level.dat").is_file());
        // What is taken away from the copy stays in the build, and the settings are not shared.
        fs::remove_file(copy.join("mods/farm.jar")).unwrap();
        fs::write(copy.join("config/farm.toml"), "own").unwrap();
        assert!(game.join("mods/farm.jar").is_file());
        assert_eq!(fs::read_to_string(game.join("config/farm.toml")).unwrap(), "config/farm.toml");

        // A profile made of nothing speaks the language of the player.
        let plain = World { host: "Bob".into(), game: "1.20.1".into(), loader: "vanilla".into(), ..World::default() };
        tauri::async_runtime::block_on(make(&|_| {}, &client, root, &plain, None, &pack)).unwrap();
        let made = dir(root, &plain.own()).join(".minecraft");
        assert_eq!(fs::read_to_string(made.join("options.txt")).unwrap(), "options.txt");
        assert!(!made.join("config").exists() && !made.join("mods/farm.jar").exists());
        assert_eq!(profiles::read(root, &plain.own()).unwrap().name, "1.20.1 — к Bob");
    }
}
