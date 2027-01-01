//! Tells the site how a start of the game, an install or a repair went: also when all was well.
//! Faults (faults.rs) say what broke; this says how many got to the menu and to a world, on which
//! versions and devices, and how long they waited, so that a pack that stops players is seen
//! without a letter from them. A record holds versions, times and marks and nothing about the
//! person. It lives in the folder of the faults and obeys the same switch.

use crate::{faults, gamelog::Story, net, profiles::Profile};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

/// Records that wait for the network; the oldest give way.
const WAITING: usize = 60;
/// So many go in one letter.
const TOGETHER: usize = 20;

/// One work of the launcher, as the site gets it.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Deed {
    /// A random number of this record: a letter that is sent twice counts once.
    pub id: String,
    /// first, game, install, repair, add, update.
    pub what: String,
    /// ok, failed, or left when the launcher was closed before the end.
    pub result: String,
    /// What stopped it, as the launcher names it to itself.
    pub kind: String,
    /// The faults the launcher put right by itself on the way.
    pub mended: Vec<String>,
    pub resource: u64,
    pub title: String,
    pub game: String,
    pub loader: String,
    pub loader_version: String,
    pub release: String,
    /// Mods in the build; for `add` how many were asked for.
    pub mods: u32,
    /// Whether mcDev Client is in the build, or why it is not (client.rs, standing).
    pub client: String,
    /// How many times the game itself was started.
    pub tries: u32,
    /// Seconds from the press of the button to the game's process, or to the end of the work.
    pub waited: u64,
    /// Seconds from the game's process to its menu.
    pub loaded: u64,
    /// Seconds from the menu to the end.
    pub played: u64,
    pub menu: bool,
    pub world: bool,
    launcher: String,
    system: String,
    memory: u64,
    from: String,
    /// Seconds between the end and the sending: the clocks of players differ.
    ago: u64,
}

/// A record on the disk. What stands beside it does not leave the device.
#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
struct Kept {
    deed: Deed,
    /// The log of the game, to learn after a closed launcher how far it had come.
    log: PathBuf,
    at: u64,
}

static FILES: Mutex<()> = Mutex::new(());

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}
fn folder(root: &Path) -> PathBuf {
    root.join("faults").join("deeds")
}
fn kept(root: &Path) -> Vec<(PathBuf, Kept)> {
    let mut all = Vec::new();
    for file in fs::read_dir(folder(root)).into_iter().flatten().flatten().map(|f| f.path()) {
        match fs::read(&file).ok().and_then(|text| serde_json::from_slice::<Kept>(&text).ok()) {
            Some(k) => all.push((file, k)),
            None => {
                let _ = fs::remove_file(&file);
            }
        }
    }
    all.sort_by_key(|(_, k)| k.at);
    all
}

/// A work that goes on. It stands in a file from its beginning: a launcher that is killed in the
/// middle tells of it at its next start.
pub struct Going {
    file: Option<PathBuf>,
    began: Instant,
    kept: Mutex<Kept>,
    app: Option<AppHandle>,
}

impl Going {
    /// Nothing is told about this one.
    pub fn silent() -> Self {
        Going { file: None, began: Instant::now(), kept: Mutex::default(), app: None }
    }
    pub fn begin(app: &AppHandle, what: &str, p: Option<&Profile>) -> Self {
        let Ok(root) = crate::root(app) else { return Self::silent() };
        let mut going = Self::at(&root, what, p);
        going.app = Some(app.clone());
        going
    }
    fn at(root: &Path, what: &str, p: Option<&Profile>) -> Self {
        if !faults::wanted(root) || fs::create_dir_all(folder(root)).is_err() {
            return Self::silent();
        }
        let about = faults::about(root);
        let mut deed = Deed { id: hex::encode(rand::random::<[u8; 8]>()), what: what.into(), launcher: about.launcher, system: about.system, memory: about.memory, from: about.from, ..Default::default() };
        if let Some(p) = p {
            // An own build may have any name; the name of a pack is in the catalog.
            if p.resource != 0 {
                (deed.resource, deed.title) = (p.resource, p.name.clone());
            }
            (deed.game, deed.loader, deed.loader_version, deed.release) = (p.game.clone(), p.loader.clone(), p.loader_version.clone(), p.release.clone());
        }
        let all = kept(root);
        for (file, _) in all.iter().take((all.len() + 1).saturating_sub(WAITING)) {
            let _ = fs::remove_file(file);
        }
        let going = Going { file: Some(folder(root).join(&deed.id).with_extension("json")), began: Instant::now(), kept: Mutex::new(Kept { deed, log: PathBuf::new(), at: now() }), app: None };
        going.change(|_| {});
        going
    }
    fn change(&self, how: impl FnOnce(&mut Kept)) {
        let Some(file) = &self.file else { return };
        let mut kept = self.kept.lock().unwrap_or_else(|e| e.into_inner());
        how(&mut kept);
        let _files = FILES.lock().unwrap_or_else(|e| e.into_inner());
        if let Ok(text) = serde_json::to_vec(&*kept) {
            let _ = fs::write(file, text);
        }
    }

    /// What is being brought, and how much of it.
    pub fn bringing(self, resource: u64, mods: usize) -> Self {
        self.change(|k| {
            (k.deed.resource, k.deed.mods) = (resource, mods as u32);
            k.deed.title.clear();
            k.deed.release.clear();
        });
        self
    }
    /// The game's process has started with so many mods.
    pub fn opened(&self, log: &Path, mods: usize) {
        self.change(|k| {
            if k.deed.tries == 0 {
                k.deed.waited = self.began.elapsed().as_secs();
            }
            k.deed.tries += 1;
            k.deed.mods = mods as u32;
            k.log = log.to_owned();
        });
    }
    pub fn with_client(&self, word: &str) {
        self.change(|k| k.deed.client = word.into());
    }
    /// The process has ended, and its log says how far it got.
    pub fn closed(&self, story: Story) {
        self.change(|k| k.deed.heard(story));
    }
    /// Something stopped the game; the launcher starts it again when it has put that right.
    pub fn fell(&self, kind: &str, mended: bool) {
        self.change(|k| if mended { k.deed.mended.push(kind.into()) } else { k.deed.kind = kind.into() });
    }
    pub fn end<T>(&self, done: &Result<T, net::Stop>) {
        self.finish(done.as_ref().err().map(|stop| format!("{:?}", stop.kind).to_lowercase()));
    }
    pub fn finish(&self, stopped: Option<String>) {
        self.change(|k| {
            if k.deed.tries == 0 {
                k.deed.waited = self.began.elapsed().as_secs();
            }
            k.deed.result = if stopped.is_none() { "ok" } else { "failed" }.into();
            match stopped {
                // What the game itself fell over says more than the kind of the refusal.
                Some(kind) if k.deed.kind.is_empty() => k.deed.kind = kind,
                Some(_) => {}
                None => k.deed.kind.clear(),
            }
            k.at = now();
        });
        if let Some(app) = self.app.clone().filter(|_| self.file.is_some()) {
            tauri::async_runtime::spawn(async move {
                let http = app.state::<crate::AppState>().http.clone();
                if let Ok(root) = crate::root(&app) {
                    send(&http, &root).await;
                }
            });
        }
    }
}

impl Deed {
    fn heard(&mut self, story: Story) {
        (self.menu, self.world) = (story.menu, story.world);
        (self.loaded, self.played) = (story.loaded, story.played);
    }
}

/// The first start on this device: nothing of the launcher has been here before. The site counts
/// the installation by it. A launcher that comes over an older one has its folder already.
pub fn first(root: &Path) {
    let known = |name: &str| root.join(name).exists();
    if !known("faults") && !known("guest-playtime") && !known("install-confirmed") && fs::read_dir(root.join("profiles")).map_or(true, |mut all| all.next().is_none()) {
        Going::at(root, "first", None).finish(None);
    }
}

/// What a closed launcher has left without an end.
pub fn settle(root: &Path) {
    for (file, mut k) in kept(root) {
        if !k.deed.result.is_empty() {
            continue;
        }
        if k.deed.tries > 0 {
            k.deed.heard(crate::gamelog::story(&k.log));
        }
        // An update ends with the start of the new launcher.
        let renewed = k.deed.what == "update" && k.deed.launcher != env!("CARGO_PKG_VERSION");
        k.deed.result = if renewed { "ok" } else { "left" }.into();
        k.log = PathBuf::new();
        if let Ok(text) = serde_json::to_vec(&k) {
            let _ = fs::write(file, text);
        }
    }
}

/// Sends what has ended. Without a network it waits for the next time.
pub async fn send(http: &reqwest::Client, root: &Path) {
    static ONE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _one = ONE.lock().await;
    let Ok(address) = net::site_url("/api/launcher/deeds") else { return };
    let mut ended: Vec<_> = kept(root).into_iter().filter(|(_, k)| !k.deed.result.is_empty()).collect();
    while !ended.is_empty() {
        let some: Vec<_> = ended.drain(..ended.len().min(TOGETHER)).collect();
        let deeds: Vec<_> = some.iter().map(|(_, k)| Deed { ago: now().saturating_sub(k.at), ..k.deed.clone() }).collect();
        let res = http.post(address.clone()).json(&deeds).timeout(Duration::from_secs(40)).send().await;
        // What the site cannot read it will not read later either.
        if !res.is_ok_and(|r| r.status().is_success() || matches!(r.status().as_u16(), 400 | 413)) {
            return;
        }
        let _files = FILES.lock().unwrap_or_else(|e| e.into_inner());
        for (file, _) in some {
            let _ = fs::remove_file(file);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn profile() -> Profile {
        serde_json::from_value(serde_json::json!({"id": "a", "name": "Сборка", "resource": 7, "game": "1.20.1", "loader": "forge"})).unwrap()
    }
    fn only(root: &Path) -> Kept {
        let mut all = kept(root);
        assert_eq!(all.len(), 1);
        all.remove(0).1
    }

    #[test]
    fn a_start_of_the_game_tells_how_far_it_came() {
        let home = tempfile::tempdir().unwrap();
        let going = Going::at(home.path(), "game", Some(&profile()));
        assert_eq!(only(home.path()).deed.result, "", "it stands on the disk from its beginning");
        going.opened(Path::new("game-latest.log"), 54);
        going.closed(Story::default());
        going.fell("MissingMods", true);
        going.opened(Path::new("game-latest.log"), 55);
        going.closed(Story { menu: true, world: true, loaded: 40, played: 900 });
        going.finish(None);
        let deed = only(home.path()).deed;
        assert_eq!((deed.what.as_str(), deed.result.as_str(), deed.kind.as_str()), ("game", "ok", ""));
        assert_eq!((deed.tries, deed.mods, deed.menu, deed.world, deed.loaded, deed.played), (2, 55, true, true, 40, 900));
        assert_eq!((deed.mended, deed.title.as_str()), (vec!["MissingMods".to_owned()], "Сборка"));
    }

    #[test]
    fn what_stopped_the_game_is_told_before_the_kind_of_the_refusal() {
        let home = tempfile::tempdir().unwrap();
        let going = Going::at(home.path(), "game", None);
        going.fell("OutOfMemory", false);
        going.finish(Some("final".into()));
        assert_eq!(only(home.path()).deed.kind, "OutOfMemory");
        let going = Going::at(home.path(), "install", Some(&profile())).bringing(12, 1);
        going.finish(Some("offline".into()));
        let deed = kept(home.path()).into_iter().map(|(_, k)| k.deed).find(|d| d.what == "install").unwrap();
        assert_eq!((deed.kind.as_str(), deed.resource, deed.title.as_str()), ("offline", 12, ""));
    }

    #[test]
    fn a_closed_launcher_tells_at_its_next_start() {
        let home = tempfile::tempdir().unwrap();
        let log = home.path().join("game-latest.log");
        fs::write(&log, "<log4j:Event timestamp=\"1000\">\nSound engine started\n<log4j:Event timestamp=\"61000\">\nConnecting to example\n").unwrap();
        Going::at(home.path(), "game", None).opened(&log, 1);
        settle(home.path());
        let k = only(home.path());
        assert_eq!((k.deed.result.as_str(), k.deed.menu, k.deed.world, k.deed.played), ("left", true, true, 60));
        assert_eq!(k.log, PathBuf::new(), "a place on the disk is not kept longer than needed");
        assert!(!serde_json::to_string(&k.deed).unwrap().contains("game-latest"));
    }

    #[test]
    fn an_installation_is_told_once_and_never_by_an_old_launcher() {
        let home = tempfile::tempdir().unwrap();
        fs::create_dir_all(home.path().join("profiles")).unwrap();
        first(home.path());
        let deed = only(home.path()).deed;
        assert_eq!((deed.what.as_str(), deed.result.as_str()), ("first", "ok"));
        first(home.path());
        assert_eq!(kept(home.path()).len(), 1);
        for old in ["profiles/pack", "faults", "guest-playtime"] {
            let home = tempfile::tempdir().unwrap();
            fs::create_dir_all(home.path().join(old)).unwrap();
            first(home.path());
            assert!(kept(home.path()).is_empty(), "{old}");
        }
    }

    #[test]
    fn the_switch_of_the_faults_holds_here_too_and_old_records_give_way() {
        let home = tempfile::tempdir().unwrap();
        for _ in 0..WAITING + 5 {
            Going::at(home.path(), "repair", None).finish(None);
        }
        assert_eq!(kept(home.path()).len(), WAITING);
        fs::remove_dir_all(home.path().join("faults")).unwrap();
        fs::create_dir_all(home.path().join("faults")).unwrap();
        fs::write(home.path().join("faults").join("off"), b"").unwrap();
        Going::at(home.path(), "game", None).finish(None);
        assert!(kept(home.path()).is_empty());
    }
}
