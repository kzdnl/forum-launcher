//! What the launcher does about the mods of a build that does not start: finds the jar behind the
//! words of the log, switches off what the build can do without, and goes back to the mods the game
//! last ran well with. The rules follow Millida Launcher (GPL-3.0, engine/game/goodrun.rs and
//! crashfix.rs); a mod a world may already hold things of is never switched off by itself.
use crate::{
    crash::Crash,
    findings::{self, FrameCulprit},
    install, made_for,
    net::{self, Progress},
    profiles::{self, Profile},
};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::{
    collections::HashSet,
    fs, io,
    path::{Path, PathBuf},
    time::Duration,
};

const LEDGER: &str = "repairs.json";
/// A game that ran this many seconds past its menu has started well: a crash of a set of mods comes by then.
const WELL: u64 = 60;
/// More new mods than this are a rebuilt pack, not «the mod I have just added».
const ADDED: usize = 40;
/// A mod more than this many others need is a library: the build is nothing without it.
const LEANING: usize = 3;

/// A mod the launcher has switched off, and why.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Off {
    pub file: String,
    pub name: String,
    pub why: String,
    /// The loader has not named it: it may be innocent.
    #[serde(default)]
    guess: bool,
    /// The game has not started since.
    #[serde(default)]
    tried: bool,
    /// The former version that has come back in its place.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    instead: Option<String>,
}

/// The mods of the last start that went well.
#[derive(Default, Serialize, Deserialize)]
struct Good {
    game: String,
    loader: String,
    /// The files and their digests, where the launcher knows them.
    mods: Vec<(String, String)>,
}

#[derive(Default, Serialize, Deserialize)]
struct Ledger {
    #[serde(default)]
    off: Vec<Off>,
    #[serde(default)]
    good: Option<Good>,
    #[serde(default)]
    java: Option<NewJava>,
}

/// A newer Java than the game names, for mods that are built for it.
#[derive(Serialize, Deserialize)]
struct NewJava {
    major: u32,
    /// The game has not started on it yet.
    tried: bool,
    /// It has not started at all: no more of this.
    vain: bool,
}

impl Ledger {
    fn of(dir: &Path) -> Self {
        fs::read(dir.join(LEDGER)).ok().and_then(|raw| serde_json::from_slice(&raw).ok()).unwrap_or_default()
    }
    fn keep(&self, dir: &Path) {
        if let Ok(raw) = serde_json::to_vec(self) {
            let _ = fs::write(dir.join(LEDGER), raw);
        }
    }
}

/// The names of the mods that are on, sorted.
pub fn enabled(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(dir.join(".minecraft").join("mods"))
        .into_iter()
        .flatten()
        .flatten()
        .filter(|f| f.path().is_file())
        .map(|f| f.file_name().to_string_lossy().into_owned())
        .filter(|name| name.to_ascii_lowercase().ends_with(".jar"))
        .collect();
    names.sort();
    names
}

/// Remembers the mods of a game that has just ended and had started well: the player closed it, or
/// it had been played for a while.
pub fn ran(dir: &Path, p: &Profile, story: crate::gamelog::Story, closed: bool) {
    if !story.menu || !closed && story.played < WELL {
        return;
    }
    let origins = profiles::origins(dir);
    let digest = |name: &String| origins.get(&format!("mods/{name}")).map(|o| o.sha512.clone()).unwrap_or_default();
    let mods = enabled(dir).into_iter().map(|name| (name.clone(), digest(&name))).collect();
    let mut ledger = Ledger::of(dir);
    ledger.good = Some(Good { game: p.game.clone(), loader: p.loader.clone(), mods });
    for off in &mut ledger.off {
        off.tried = false;
    }
    if let Some(java) = &mut ledger.java {
        java.tried = false;
    }
    ledger.keep(dir);
}

/// The Java the profile runs on when it is not the game's own.
pub fn java(dir: &Path) -> Option<u32> {
    Ledger::of(dir).java.filter(|java| !java.vain).map(|java| java.major)
}

/// Goes over to a Java that is new enough; None when the game cannot run on it or already does.
/// Minecraft of before 1.17 is made for Java 8 and runs on a newer one under Fabric and Quilt, while
/// Forge of that time does not.
pub fn raise_java(dir: &Path, loader: &str, own: u32, need: u32) -> Option<u32> {
    let mut ledger = Ledger::of(dir);
    let major = [17, 21, 25].into_iter().find(|java| *java >= need && *java > own)?;
    if own < 16 && !matches!(loader, "fabric" | "quilt") || ledger.java.as_ref().is_some_and(|java| java.vain || java.major >= major) {
        return None;
    }
    ledger.java = Some(NewJava { major, tried: true, vain: false });
    ledger.keep(dir);
    Some(major)
}

/// The starts written down for this Java are made anew.
fn forget_starts(dir: &Path) {
    for file in fs::read_dir(dir).into_iter().flatten().flatten() {
        let name = file.file_name().to_string_lossy().into_owned();
        if name.starts_with("offline-") && name.ends_with(".json") {
            let _ = fs::remove_file(file.path());
        }
    }
}

/// Nothing has helped: the mods switched off by a guess are on again, and are not guessed at any more.
pub fn undo(dir: &Path) {
    let mut ledger = Ledger::of(dir);
    let mods = dir.join(".minecraft").join("mods");
    let aside = |file: &str| mods.join(format!("{file}.disabled"));
    let mut done = false;
    if let Some(java) = ledger.java.as_mut().filter(|java| java.tried) {
        (java.tried, java.vain, done) = (false, true, true);
        forget_starts(dir);
    }
    for off in ledger.off.iter_mut().filter(|off| off.tried) {
        (off.tried, done) = (false, true);
        if !off.guess || mods.join(&off.file).exists() || !aside(&off.file).is_file() {
            continue;
        }
        if let Some(former) = off.instead.take() {
            let _ = fs::rename(mods.join(&former), aside(&former));
        }
        let _ = fs::rename(aside(&off.file), mods.join(&off.file));
    }
    if done {
        ledger.keep(dir);
    }
}

/// The mods that have come since the game last ran well; none when it never has, or when the pack
/// has been made anew.
fn since(ledger: &Ledger, dir: &Path, p: &Profile) -> Vec<String> {
    let Some(good) = ledger.good.as_ref().filter(|g| g.game == p.game && g.loader == p.loader) else { return Vec::new() };
    let mut new = enabled(dir);
    // A new build of mcDev Client comes with many a start: it stands aside by itself when it is to blame.
    new.retain(|f| !crate::client::ours(f) && !good.mods.iter().any(|(g, _)| g == f) && !ledger.off.iter().any(|o| o.file == *f));
    if new.len() > ADDED {
        new.clear();
    }
    new
}

/// Whether `go_back` has something to do.
pub fn may_go_back(dir: &Path, p: &Profile) -> bool {
    !since(&Ledger::of(dir), dir, p).is_empty()
}

/// Whether the mods are those the game last ran well with: then none of them is what stopped it.
pub fn unchanged(dir: &Path, p: &Profile) -> bool {
    let good = Ledger::of(dir).good.filter(|g| g.game == p.game && g.loader == p.loader);
    good.is_some_and(|good| good.mods.iter().map(|(name, _)| name).eq(enabled(dir).iter()))
}

/// The reasons for the mods the launcher has switched off, by their files.
pub fn reasons(dir: &Path) -> Vec<Off> {
    Ledger::of(dir).off
}

struct Jar {
    path: PathBuf,
    file: String,
    about: install::About,
}

fn shelf(dir: &Path) -> Vec<Jar> {
    let mods = dir.join(".minecraft").join("mods");
    enabled(dir).into_iter().map(|file| Jar { path: mods.join(&file), about: install::about(&mods.join(&file)), file }).collect()
}

/// Forge writes the module of a mod with other marks than its id has.
fn plain(id: &str) -> String {
    id.to_ascii_lowercase().replace(['-', '.'], "_")
}

impl Jar {
    fn answers(&self, name: &str) -> bool {
        // Quilt tells a mod by its title.
        self.file == name || install::optifine(&self.file, name) || self.about.ids.iter().any(|id| plain(id) == plain(name)) || self.about.names.iter().any(|title| plain(&title.replace(' ', "_")) == plain(name))
    }
    fn ours(&self) -> bool {
        self.about.ids.iter().any(|id| matches!(id.as_str(), "customskinloader" | "mcdevclient" | "forumclient"))
    }
    fn title(&self) -> String {
        self.about.names.first().cloned().unwrap_or_else(|| self.file.trim_end_matches(".jar").to_owned())
    }
}

/// The class a broken link names: the one the other side of a mod does not have, or has in another shape.
fn torn(log: &str) -> Vec<String> {
    const LINKS: [&str; 6] = [
        "java.lang.NoSuchMethodError: ",
        "java.lang.NoSuchFieldError: ",
        "java.lang.NoClassDefFoundError: ",
        "java.lang.AbstractMethodError: ",
        "java.lang.IncompatibleClassChangeError: ",
        "java.lang.UnsupportedClassVersionError: ",
    ];
    let mut found: Vec<String> = Vec::new();
    for line in log.lines() {
        let Some(said) = LINKS.iter().find_map(|l| line.split_once(l).map(|(_, said)| said)) else { continue };
        // 'void com.foo.Bar.run(int)'   com.foo.Bar.run(I)V   com/foo/Bar   com/foo/Bar has been compiled by ...
        let head = said.trim_start_matches(['\'', '"']);
        let head = head.split(['(', '\'']).next().unwrap_or(head);
        let called = said.contains('(') && !said.contains(" has been compiled");
        let word = if called { head.split_whitespace().last() } else { head.split_whitespace().next() };
        let word = word.unwrap_or_default();
        let class = if called { word.rsplit_once('.').map_or(word, |(class, _)| class) } else { word };
        let class = class.trim_end_matches(';').replace('.', "/");
        let good = class.contains('/') && class.chars().all(|c| c.is_alphanumeric() || matches!(c, '/' | '$' | '_'));
        if good && !findings::is_platform_class(&class) && !found.contains(&class) {
            found.push(class);
        }
    }
    found
}

/// The ids of the mods a crash that names nobody went through: by the mixins and the classes at the
/// top of its stack and by the class a broken link names.
pub fn behind(dir: &Path, log: &str) -> Vec<String> {
    let mut classes = torn(log);
    let mut ids: Vec<String> = Vec::new();
    for culprit in findings::frame_culprits(log) {
        match culprit {
            FrameCulprit::Mixin(id) => ids.push(id),
            FrameCulprit::Class(class) => classes.push(class),
        }
    }
    if ids.is_empty() && classes.is_empty() {
        return ids;
    }
    let shelf = shelf(dir);
    ids.retain(|id| shelf.iter().any(|jar| jar.answers(id)));
    for class in classes {
        let file = format!("{class}.class");
        let owner = shelf.iter().find(|jar| install::holds(&jar.path, &file));
        ids.extend(owner.filter(|jar| !jar.ours()).and_then(|jar| jar.about.ids.iter().min()).cloned());
    }
    let mut seen = HashSet::new();
    ids.retain(|id| seen.insert(plain(id)));
    ids.truncate(3);
    ids
}

/// The same crash with the mod that stands behind it, for the player and for the site: a fall that
/// names nobody has gone through somebody's code, and one that names a mod may tell what is wrong with it.
pub fn named(dir: &Path, crash: Crash, log: &str) -> Crash {
    let ids = match &crash {
        Crash::Unknown | Crash::NewerJava(_) => behind(dir, log),
        Crash::Suspected(list) => list.clone(),
        _ => return crash,
    };
    match crate::crash::unsuited(log) {
        _ if ids.is_empty() => crash,
        Some(why) => Crash::Misfits(ids.into_iter().map(|name| crate::crash::Misfit { name, why: why.clone() }).collect()),
        None => Crash::Suspected(ids),
    }
}

/// The same crash with the mods that Forge before 1.13 could not have read: it stops over them without a
/// word about whose fault that is, while newer loaders name them. Such a mod has a description only for
/// those newer loaders. Mods the game has run with before are not to blame.
pub fn strangers(dir: &Path, p: &Profile, crash: Crash) -> Crash {
    let silent = matches!(crash, Crash::Unknown | Crash::NewerJava(_)) && p.loader == "forge";
    if !silent || made_for::numbers(&p.game) >= made_for::numbers("1.13") || unchanged(dir, p) {
        return crash;
    }
    let newer = |jar: &Jar| {
        let about = &jar.about;
        !about.loaders.is_empty() && !about.games.iter().any(|(_, range)| made_for::admits(range, &p.game)) && !install::holds(&jar.path, "mcmod.info")
    };
    let list: Vec<_> = shelf(dir)
        .iter()
        .filter(|jar| !jar.ours() && newer(jar))
        .map(|jar| crate::crash::Misfit { name: jar.about.ids.iter().min().unwrap_or(&jar.file).clone(), why: crate::crash::OTHER_GAME.to_owned() })
        .collect();
    if list.is_empty() { crash } else { Crash::Misfits(list) }
}

/// The ids of what the loader has named by the file.
pub fn ids_of(dir: &Path, name: &str) -> Vec<String> {
    let shelf = shelf(dir);
    shelf.iter().find(|jar| jar.answers(name)).and_then(|jar| jar.about.ids.iter().min().cloned()).into_iter().collect()
}

/// Switches off the named mods, each with those that need it, and tells which. A library of many
/// stays; so does a mod the game has run well with, for a world may hold things of it, and one the
/// player has switched on again.
pub fn switch_off(dir: &Path, p: &Profile, named: &[(String, String)], guess: bool) -> io::Result<Vec<Off>> {
    let shelf = shelf(dir);
    let mut ledger = Ledger::of(dir);
    let known: HashSet<String> = ledger.good.iter().flat_map(|g| g.mods.iter().map(|(file, _)| file.clone())).chain(ledger.off.iter().map(|o| o.file.clone())).collect();
    let loaders = install::runs(p);
    let mut gone: HashSet<&str> = HashSet::new();
    let mut off: Vec<Off> = Vec::new();
    for (name, why) in named {
        let Some(first) = shelf.iter().find(|jar| jar.answers(name) && !gone.contains(jar.file.as_str())) else { continue };
        let mut goes = vec![first];
        loop {
            let lost: HashSet<&String> = goes.iter().flat_map(|jar| &jar.about.ids).collect();
            let kept = |id: &String| shelf.iter().any(|jar| !goes.iter().any(|g| g.file == jar.file) && !gone.contains(jar.file.as_str()) && jar.about.ids.contains(id));
            let more: Vec<&Jar> = shelf
                .iter()
                .filter(|jar| !gone.contains(jar.file.as_str()) && !goes.iter().any(|g| g.file == jar.file))
                .filter(|jar| jar.about.needs.iter().any(|(loader, id)| loaders.contains(loader) && lost.contains(id) && !kept(id)))
                .collect();
            if more.is_empty() || goes.len() > LEANING + 1 {
                break;
            }
            goes.extend(more);
        }
        if goes.len() > LEANING + 1 || goes.iter().any(|jar| jar.ours() || known.contains(&jar.file)) {
            continue;
        }
        for (at, jar) in goes.iter().enumerate() {
            net::unheld(|| fs::rename(&jar.path, jar.path.with_file_name(format!("{}.disabled", jar.file))))?;
            gone.insert(&jar.file);
            let why = if at == 0 { why.clone() } else { format!("ему нужен «{}»", first.title()) };
            off.push(Off { file: jar.file.clone(), name: jar.title(), why, guess, tried: true, instead: None });
        }
    }
    if !off.is_empty() {
        ledger.off.extend(off.iter().cloned());
        ledger.keep(dir);
    }
    Ok(off)
}

/// Whether the loader stops only on mods that were switched off once for this and that the player
/// has switched on again. They have been told why the game does not start: no fault for the site.
pub fn insisted(dir: &Path, crash: &Crash) -> bool {
    let named: Vec<&String> = match crash {
        Crash::WrongMods(list) | Crash::MissingMods(list) => list.iter().map(|c| &c.by).collect(),
        Crash::Misfits(list) => list.iter().map(|m| &m.name).collect(),
        _ => return false,
    };
    let (off, shelf) = (reasons(dir), shelf(dir));
    !named.is_empty() && named.iter().all(|name| shelf.iter().any(|jar| jar.answers(name) && off.iter().any(|o| o.file == jar.file)))
}

/// The name of a mod's file up to its version: an update keeps it.
fn stem(file: &str) -> String {
    file.split(|c: char| c.is_ascii_digit()).next().unwrap_or_default().to_ascii_lowercase()
}

/// Goes back to the mods the game last ran well with: what has come since is switched off, and a mod
/// that has been updated returns in its former version. None when nothing has changed since then.
pub async fn go_back(progress: &Progress, client: &Client, root: &Path, p: &Profile, token: Option<&str>) -> Option<String> {
    let dir = profiles::profile_dir(root, &p.id).ok()?;
    let mut ledger = Ledger::of(&dir);
    let new = since(&ledger, &dir, p);
    if new.is_empty() {
        return None;
    }
    let good = ledger.good.as_ref()?;
    let now = enabled(&dir);
    let mods = dir.join(".minecraft").join("mods");
    let updated = good.mods.iter().filter(|(f, _)| !now.contains(f) && new.iter().any(|n| stem(n) == stem(f)));
    let mut back = Vec::new();
    for (file, digest) in updated {
        let aside = mods.join(format!("{file}.disabled"));
        let returned = match aside.is_file() {
            true => net::unheld(|| fs::rename(&aside, mods.join(file))).is_ok(),
            false => install::bring_back(progress, client, root, p, file, digest, token).await,
        };
        if returned {
            back.push(file.clone());
        }
    }
    let mut off = Vec::new();
    for file in new {
        if net::unheld(|| fs::rename(mods.join(&file), mods.join(format!("{file}.disabled")))).is_ok() {
            let instead = back.iter().find(|b| stem(b) == stem(&file)).cloned();
            back.retain(|b| Some(b) != instead.as_ref());
            off.push(Off { name: file.trim_end_matches(".jar").to_owned(), why: "после его установки игра перестала запускаться".into(), file, guess: true, tried: true, instead });
        }
    }
    if off.is_empty() {
        return None;
    }
    let names: Vec<&str> = off.iter().take(4).map(|o| o.name.as_str()).collect();
    let said = format!(
        "Вернули моды, с которыми сборка запускалась. Отключено добавленное после: {}{}",
        names.join(", "),
        if off.len() > 4 { format!(" и ещё {}", off.len() - 4) } else { String::new() }
    );
    ledger.off.extend(off);
    ledger.keep(&dir);
    Some(said)
}

/// What the site knows of a fault whose cause has been found: words of the log and what helps. It
/// reaches every launcher without a release of it, and may only do what is listed here.
#[derive(Debug, Clone, Deserialize)]
pub struct Rule {
    /// All of these are in the log.
    log: Vec<String>,
    #[serde(default)]
    games: Vec<String>,
    #[serde(default)]
    loaders: Vec<String>,
    /// «android» or «windows»; empty for both.
    #[serde(default)]
    system: String,
    /// Mods to bring in their newest release, by ids.
    #[serde(default)]
    pub bring: Vec<String>,
    /// Mods to switch off, by ids.
    #[serde(default)]
    pub off: Vec<String>,
    /// A newer loader.
    #[serde(default)]
    pub loader: bool,
    /// Files of the config folder to put aside: the mods write them anew.
    #[serde(default)]
    config: Vec<String>,
    /// What was wrong, for the player.
    #[serde(default)]
    pub why: String,
}

impl Rule {
    fn fits(&self, p: &Profile, log: &str) -> bool {
        let system = std::env::consts::OS;
        !self.log.is_empty()
            && self.log.iter().all(|w| w.len() > 7 && log.contains(w.as_str()))
            && (self.games.is_empty() || self.games.contains(&p.game))
            && (self.loaders.is_empty() || self.loaders.contains(&p.loader))
            && (self.system.is_empty() || self.system == system)
    }
}

/// The rules of the site that fit this crash; none when it does not answer.
pub async fn rules(progress: &Progress, client: &Client, p: &Profile, log: &str, token: Option<&str>) -> Vec<Rule> {
    let Ok(ask) = net::site_url("/api/launcher/remedies") else { return Vec::new() };
    // The repair goes on without the site.
    let asked = tokio::time::timeout(Duration::from_secs(8), net::patient::<Vec<Rule>>(progress, client, &[ask], token)).await;
    let all = asked.ok().and_then(|all| all.ok()).unwrap_or_default();
    all.into_iter().filter(|rule| rule.fits(p, log)).collect()
}

/// Puts the config files of the rules aside; true when there was one.
pub fn config_aside(dir: &Path, rules: &[Rule]) -> bool {
    let config = dir.join(".minecraft").join("config");
    aside(rules.iter().flat_map(|rule| &rule.config).filter_map(|name| crate::safepath::safe_join(&config, name).ok()))
}

/// Puts files of settings aside; true when there was one.
pub fn aside(files: impl IntoIterator<Item = PathBuf>) -> bool {
    let mut moved = false;
    for file in files {
        let Some(own) = file.file_name().map(|n| n.to_string_lossy().into_owned()) else { continue };
        // What the player has set stays beside, also when the same happens again.
        let free = (0..9).map(|n| file.with_file_name(format!("{own}.old{}", if n == 0 { String::new() } else { n.to_string() }))).find(|to| !to.exists());
        moved |= file.is_file() && free.is_some_and(|to| fs::rename(&file, to).is_ok());
    }
    moved
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn jar(dir: &Path, file: &str, id: &str, needs: &[&str], class: &str) {
        let mods = dir.join(".minecraft").join("mods");
        fs::create_dir_all(&mods).unwrap();
        let mut zip = zip::ZipWriter::new(fs::File::create(mods.join(file)).unwrap());
        let plain = zip::write::SimpleFileOptions::default();
        let depends: serde_json::Map<_, _> = needs.iter().map(|n| ((*n).to_owned(), "*".into())).collect();
        zip.start_file("fabric.mod.json", plain).unwrap();
        zip.write_all(serde_json::json!({"id": id, "name": id.to_uppercase(), "depends": depends}).to_string().as_bytes()).unwrap();
        if !class.is_empty() {
            zip.start_file(format!("{class}.class"), plain).unwrap();
        }
        zip.finish().unwrap();
    }
    fn build(dir: &Path) -> Profile {
        let _ = dir;
        profiles::new_profile("Сборка", "1.20.1", "fabric", "").unwrap()
    }
    fn why(names: &[&str]) -> Vec<(String, String)> {
        names.iter().map(|n| ((*n).to_owned(), "не запускается".to_owned())).collect()
    }

    #[test]
    fn a_mod_goes_with_those_that_need_it_and_a_library_stays() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        jar(dir, "bad-1.jar", "bad", &["lib"], "");
        jar(dir, "addon-1.jar", "addon", &["bad"], "");
        jar(dir, "lib-1.jar", "lib", &[], "");
        for n in 0..5 {
            jar(dir, &format!("leaf{n}.jar"), &format!("leaf{n}"), &["lib"], "");
        }
        let p = build(dir);
        assert!(switch_off(dir, &p, &why(&["lib"]), false).unwrap().is_empty(), "six mods need it");
        let off = switch_off(dir, &p, &why(&["bad"]), false).unwrap();
        assert_eq!(off.iter().map(|o| o.file.as_str()).collect::<Vec<_>>(), ["bad-1.jar", "addon-1.jar"]);
        assert_eq!(off[1].why, "ему нужен «BAD»");
        assert_eq!(reasons(dir), off);
        // The loader itself has named them: they stay off when something else stops the game too.
        undo(dir);
        assert!(!enabled(dir).contains(&"bad-1.jar".to_owned()));
        // The player has it back, and the launcher does not argue.
        let mods = dir.join(".minecraft").join("mods");
        let stops = |by: &[&str]| Crash::Misfits(by.iter().map(|by| crate::crash::Misfit { name: by.to_string(), why: String::new() }).collect());
        assert!(!insisted(dir, &stops(&["bad"])), "it is off");
        fs::rename(mods.join("bad-1.jar.disabled"), mods.join("bad-1.jar")).unwrap();
        assert!(switch_off(dir, &p, &why(&["bad"]), false).unwrap().is_empty());
        assert!(insisted(dir, &stops(&["bad"])));
        assert!(!insisted(dir, &stops(&["bad", "lib"])) && !insisted(dir, &stops(&[])) && !insisted(dir, &Crash::Unknown));
    }

    #[test]
    fn a_mod_the_game_ran_with_is_not_switched_off() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        jar(dir, "old-1.jar", "old", &[], "");
        let p = build(dir);
        let menu = crate::gamelog::Story { menu: true, loaded: 0, played: 5, world: false };
        ran(dir, &p, menu, false);
        ran(dir, &p, crate::gamelog::Story { menu: false, ..menu }, true);
        assert!(!unchanged(dir, &p), "a game that fell at once is no proof");
        ran(dir, &p, menu, true);
        assert!(unchanged(dir, &p));
        jar(dir, "new-1.jar", "new", &[], "");
        assert!(!unchanged(dir, &p));
        let off = switch_off(dir, &p, &why(&["old", "new"]), true).unwrap();
        assert_eq!(off.iter().map(|o| o.name.as_str()).collect::<Vec<_>>(), ["NEW"]);
        // It was a guess, and the game does not start without the mod either.
        undo(dir);
        assert_eq!(enabled(dir), ["new-1.jar", "old-1.jar"]);
        assert!(switch_off(dir, &p, &why(&["new"]), true).unwrap().is_empty());
    }

    #[test]
    fn a_build_goes_back_to_the_mods_it_ran_with() {
        let home = tempfile::tempdir().unwrap();
        let p = build(home.path());
        let dir = profiles::profile_dir(home.path(), &p.id).unwrap();
        fs::create_dir_all(&dir).unwrap();
        profiles::describe(home.path(), &p).unwrap();
        jar(&dir, "map-1.0.jar", "map", &[], "");
        ran(&dir, &p, crate::gamelog::Story { menu: true, loaded: 0, played: WELL, world: true }, false);
        let client = Client::new();
        let back = || tauri::async_runtime::block_on(go_back(&|_| {}, &client, home.path(), &p, None));
        assert_eq!(back(), None);
        // An update of one mod, its former file put aside, and a mod of another kind.
        let mods = dir.join(".minecraft").join("mods");
        fs::rename(mods.join("map-1.0.jar"), mods.join("map-1.0.jar.disabled")).unwrap();
        jar(&dir, "map-2.0.jar", "map", &[], "");
        jar(&dir, "guns-3.jar", "guns", &[], "");
        let said = back().unwrap();
        assert!(said.ends_with("Отключено добавленное после: guns-3, map-2.0"), "{said}");
        assert_eq!(enabled(&dir), ["map-1.0.jar"]);
        assert!(unchanged(&dir, &p));
        assert!(!may_go_back(&dir, &p));
        // The game does not start with these either: everything is as the player left it.
        undo(&dir);
        assert_eq!(enabled(&dir), ["guns-3.jar", "map-2.0.jar"]);
        assert_eq!(back(), None);
    }

    #[test]
    fn mods_for_a_newer_java_get_it_once() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        assert_eq!((raise_java(dir, "forge", 8, 17), raise_java(dir, "forge", 17, 26)), (None, None));
        assert_eq!(java(dir), None);
        assert_eq!(raise_java(dir, "forge", 17, 21), Some(21));
        assert_eq!((java(dir), raise_java(dir, "forge", 17, 21)), (Some(21), None));
        fs::write(dir.join("offline-Nick.json"), "{}").unwrap();
        // The game does not start on it: back to its own, and not asked again.
        undo(dir);
        assert!(!dir.join("offline-Nick.json").exists());
        assert_eq!((java(dir), raise_java(dir, "forge", 17, 21)), (None, None));
        // Four mods of FPS++ for 1.16.5 ask for Java 16 and 17.
        let home = tempfile::tempdir().unwrap();
        assert_eq!((raise_java(home.path(), "fabric", 8, 17), java(home.path())), (Some(17), Some(17)));
        assert_eq!((raise_java(home.path(), "fabric", 8, 17), raise_java(home.path(), "fabric", 8, 21)), (None, Some(21)));
    }

    #[test]
    fn a_player_is_shown_the_mod_a_game_fell_in() {
        let home = tempfile::tempdir().unwrap();
        let id = "0123456789abcdef0123456789abcdef";
        let dir = home.path().join("profiles").join(id);
        jar(&dir, "crow.jar", "crows", &[], "com/birds/crow/Crow");
        jar(&dir, "nest.jar", "nests", &[], "com/nest/api/Nest");
        let seen = |log: &str| {
            fs::write(dir.join("game-latest.log"), log).unwrap();
            install::blamed(home.path(), id).unwrap().into_iter().map(|b| (b.file, b.within)).collect::<Vec<_>>()
        };
        let fall = "---- Minecraft Crash Report ----\nDescription: Unexpected error\n\njava.lang.IllegalStateException: no\n\tat knot//com.birds.crow.Crow.fly(Crow.java:7)\n\tat knot//net.minecraft.class_310.method_1574(class_310.java:1999)\n\nA detailed walkthrough of the error, its code path and all known details is as follows:\n";
        assert_eq!(seen(fall), [("crow.jar".to_owned(), true)]);
        // The word of the loader goes before what the stack shows.
        assert_eq!(seen(&format!("{fall}\n-- Head --\nThread: Render thread\nSuspected Mods: Nest (nests)\n")), [("nest.jar".to_owned(), false)]);
        assert!(seen("Stopping!").is_empty());
        // And the words name it, with what is wrong with it when that is known.
        assert_eq!(named(&dir, Crash::Unknown, fall), Crash::Suspected(vec!["crows".into()]));
        assert_eq!(named(&dir, Crash::Unknown, "Stopping!"), Crash::Unknown);
        assert_eq!(named(&dir, Crash::NoRoom, fall), Crash::NoRoom);
        let old = fall.replace("java.lang.IllegalStateException: no", "java.lang.NoSuchMethodError: 'void net.minecraft.class_1657.method_37908()'");
        let why = |crash: Crash| match crash {
            Crash::Misfits(list) => list.into_iter().map(|m| format!("{}: {}", m.name, m.why)).collect::<Vec<_>>(),
            other => panic!("{other:?}"),
        };
        assert_eq!(why(named(&dir, Crash::Unknown, &old)), ["crows: это мод для другой версии Minecraft"]);
        let newer = "java.lang.RuntimeException: x\nCaused by: java.lang.UnsupportedClassVersionError: com/nest/api/Nest has been compiled by a more recent version of the Java Runtime (class file version 69.0)";
        assert_eq!(why(named(&dir, Crash::NewerJava(25), newer)), ["nests: собран для Java 25, а эта версия игры запускается на более старой"]);
    }

    // A player had put three mods for 1.20.1 into a build of 1.12.2, and Forge said only
    // «ClassNotFoundException: org.spongepowered.asm.launch.MixinTweaker».
    #[test]
    fn an_old_forge_is_told_which_mods_are_for_a_newer_game() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        let mods = dir.join(".minecraft").join("mods");
        fs::create_dir_all(&mods).unwrap();
        let put = |file: &str, parts: &[(&str, &str)]| {
            let mut zip = zip::ZipWriter::new(fs::File::create(mods.join(file)).unwrap());
            for (name, text) in parts {
                zip.start_file(*name, zip::write::SimpleFileOptions::default()).unwrap();
                zip.write_all(text.as_bytes()).unwrap();
            }
            zip.finish().unwrap();
        };
        let toml = |id: &str, game: &str| format!("[[mods]]\nmodId=\"{id}\"\n[[dependencies.{id}]]\nmodId=\"minecraft\"\nmandatory=true\nversionRange=\"{game}\"\n");
        let old = "[{\"modid\":\"jei\",\"mcversion\":\"1.12\"}]";
        put("jei_1.12.2.jar", &[("mcmod.info", old)]);
        put("core.jar", &[("META-INF/MANIFEST.MF", "FMLCorePlugin: a.B\n")]);
        put("both.jar", &[("mcmod.info", old), ("META-INF/mods.toml", &toml("both", "[1.16,)"))]);
        put("wide.jar", &[("META-INF/mods.toml", &toml("wide", "[1.12,)"))]);
        let old_forge = profiles::new_profile("Сборка", "1.12.2", "forge", "").unwrap();
        assert_eq!(strangers(dir, &old_forge, Crash::Unknown), Crash::Unknown);
        put("ParCool-1.20.1.jar", &[("META-INF/mods.toml", &toml("parcool", "[1.20.1,1.21)"))]);
        put("zoom.jar", &[("fabric.mod.json", "{\"id\":\"zoom\",\"depends\":{\"minecraft\":\"1.20.x\"}}")]);
        let named = |crash: Crash| match crash {
            Crash::Misfits(list) => list.into_iter().map(|m| m.name).collect::<Vec<_>>(),
            other => panic!("{other:?}"),
        };
        let mut found = named(strangers(dir, &old_forge, Crash::Unknown));
        found.sort();
        assert_eq!(found, ["parcool", "zoom"]);
        assert_eq!(named(strangers(dir, &old_forge, Crash::NewerJava(17))).len(), 2);
        // Another cause has been named, or the loader tells such mods itself.
        assert_eq!(strangers(dir, &old_forge, Crash::NoRoom), Crash::NoRoom);
        let newer = profiles::new_profile("Сборка", "1.16.5", "forge", "").unwrap();
        assert_eq!(strangers(dir, &newer, Crash::Unknown), Crash::Unknown);
    }

    #[test]
    fn a_crash_that_names_nobody_is_read_by_its_stack() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        jar(dir, "crow.jar", "crows", &[], "com/birds/crow/Crow");
        jar(dir, "nest.jar", "nests", &[], "com/nest/api/Nest");
        let log = "---- Minecraft Crash Report ----\nDescription: Initializing game\n\njava.lang.NoSuchMethodError: 'void com.nest.api.Nest.put(int)'\n\tat com.birds.crow.Crow.init(Crow.java:7)\n\tat net.minecraft.client.main.Main.main(Main.java:1)\n";
        assert_eq!(behind(dir, log), ["nests", "crows"]);
        assert!(behind(dir, "Stopping!").is_empty());
        assert_eq!(torn("java.lang.NoClassDefFoundError: com/foo/Bar\njava.lang.NoSuchMethodError: com.old.Way.go(I)V\njava.lang.NoSuchMethodError: net.minecraft.world.World.a()V"), ["com/foo/Bar", "com/old/Way"]);
        assert_eq!(torn("java.lang.UnsupportedClassVersionError: a/B has been compiled by a more recent version of the Java Runtime (class file version 65.0)"), ["a/B"]);
    }

    #[test]
    fn a_rule_of_the_site_fits_its_own_crash_only() {
        let rule: Rule = serde_json::from_str(r#"{"log":["no fabric renderer found"],"loaders":["fabric"],"bring":["indium"],"config":["../options.txt","a.json"]}"#).unwrap();
        let home = tempfile::tempdir().unwrap();
        let p = build(home.path());
        assert!(rule.fits(&p, "x: no fabric renderer found!") && !rule.fits(&p, "Stopping!"));
        let forge = Profile { loader: "forge".into(), ..build(home.path()) };
        assert!(!rule.fits(&forge, "no fabric renderer found"));
        let config = home.path().join(".minecraft").join("config");
        fs::create_dir_all(&config).unwrap();
        fs::write(home.path().join(".minecraft").join("options.txt"), "x").unwrap();
        fs::write(config.join("a.json"), "x").unwrap();
        assert!(config_aside(home.path(), std::slice::from_ref(&rule)));
        assert!(config.join("a.json.old").is_file() && home.path().join(".minecraft").join("options.txt").is_file());
        assert!(!config_aside(home.path(), &[rule]));
    }
}
