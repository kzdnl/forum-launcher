// mcDev Client, the site's game mod. The launcher keeps it in Fabric profiles of
// the game versions it is built for, next to Fabric API from the catalog, and hands
// it a token of the site account at every start, so other players with the mod
// see the player's badge, looks, wardrobe and microphone.
use crate::{
    appearance::write_bytes,
    crash::{Crash, Ours},
    install,
    net::{self, error, Result},
    profiles::{self, root, Profile},
    safepath::safe_join,
    session, AppState,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, State};

/// The player has turned the mod off. This mark and the next are named as before 2.1.0, or the
/// profiles that have them would lose the choice.
const OFF: &str = "forum-client.off";
/// The mark of a profile whose game did not start with the mod: the sum of the file it was, how many times
/// that has happened and when the last time was. The next build of the mod is tried at once, the same one
/// after a rest.
const FAILED: &str = "forum-client.failed";
/// The mod's own files, and those of the days when it was Forum Client: only one may stay.
const PREFIXES: [&str; 2] = ["mcdev-client-", "forum-client-"];
const LIMIT: u64 = 16 * 1024 * 1024;
/// Days without the mod after the first start it has stopped, the second and so on.
const RESTS: [u64; 4] = [1, 3, 7, 14];
/// What the site last said of the mod, on the launcher's own shelf of it.
const ABOUT: &str = "about.json";
/// The hook of the mod that draws the servers of mcDev in the game's list.
const SERVERS: &str = "MultiplayerServerListWidgetMixin";

#[derive(Deserialize, Serialize)]
struct Manifest {
    version: String,
    minecraft: String,
    loader: String,
    filename: String,
    url: String,
    sha256: String,
    size: u64,
    #[serde(default)]
    requires: Vec<Requirement>,
    // The game versions the mod is built for; a site before per-version builds
    // leaves it out.
    #[serde(default)]
    games: Vec<String>,
}

#[derive(Deserialize, Default)]
struct Games {
    #[serde(default)]
    games: Vec<String>,
}

#[derive(Deserialize, Serialize)]
struct Requirement {
    resource: u64,
    title: String,
    file: String,
}

#[derive(Deserialize)]
struct Token {
    token: String,
}

#[derive(Serialize)]
pub struct Info {
    version: String,
    minecraft: String,
    fits: bool,
    enabled: bool,
    installed: bool,
    games: Vec<String>,
}

fn mods(root: &Path, p: &Profile) -> Result<PathBuf> {
    safe_join(
        &profiles::profile_dir(root, &p.id)?.join(".minecraft"),
        "mods",
    )
}

fn named(name: &str, end: &str) -> bool {
    let name = name.to_ascii_lowercase();
    PREFIXES.iter().any(|prefix| name.starts_with(prefix)) && name.ends_with(end)
}

pub fn ours(name: &str) -> bool {
    named(name, ".jar")
}

/// Whether the mod of this build draws its own block of servers: it is there, and its hook into the game's
/// list has not been left out as one that does not get along with another mod (Run.java).
pub fn shows_servers(profile: &Path) -> bool {
    let game = profile.join(".minecraft");
    let run = fs::read(game.join(CONFIG).join("run.json")).ok().and_then(|f| serde_json::from_slice::<serde_json::Value>(&f).ok());
    let left_out = run.is_some_and(|run| run["skips"].as_array().is_some_and(|all| all.iter().any(|hook| hook == SERVERS)));
    !left_out && !installed(&game.join("mods")).is_empty()
}

/// Until 3.0.0 the launcher switched the mod off together with others when it went back to the mods of the
/// last good start, and took that for the player's choice afterwards: such a file goes, and the mod comes back.
fn undo_own_choice(profile: &Path) {
    let off = crate::remedy::reasons(profile);
    let mods = profile.join(".minecraft").join("mods");
    for o in off.iter().filter(|o| ours(&o.file)) {
        let _ = fs::remove_file(mods.join(format!("{}.disabled", o.file)));
    }
}

// The player can turn the mod off here or in the profile's mod list.
fn enabled(root: &Path, p: &Profile) -> Result<bool> {
    let home = profiles::profile_dir(root, &p.id)?;
    if home.join(OFF).exists() {
        return Ok(false);
    }
    undo_own_choice(&home);
    let dir = mods(root, p)?;
    let Ok(list) = fs::read_dir(&dir) else {
        return Ok(true);
    };
    Ok(!list.flatten().any(|e| named(&e.file_name().to_string_lossy(), ".jar.disabled")))
}

fn installed(dir: &Path) -> Vec<PathBuf> {
    let Ok(list) = fs::read_dir(dir) else {
        return vec![];
    };
    list.flatten()
        .filter(|e| ours(&e.file_name().to_string_lossy()))
        .map(|e| e.path())
        .collect()
}

/// How many starts this very file has stopped in the profile, and when it did last.
fn stopped(profile: &Path, sum: &str) -> (usize, u64) {
    let kept = fs::read_to_string(profile.join(FAILED)).unwrap_or_default();
    let mut words = kept.split_whitespace();
    if words.next() != Some(sum) {
        return (0, 0);
    }
    // Before 3.0.0 the sum stood there alone, and the mod never came back: it has rested enough.
    let times = words.next().and_then(|n| n.parse().ok()).unwrap_or(1);
    (times, words.next().and_then(|n| n.parse().ok()).unwrap_or(0))
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

/// Whether the mod rests in this profile after a start it has stopped.
fn failed(profile: &Path, sum: &str) -> bool {
    let (times, last) = stopped(profile, sum);
    times > 0 && now() < last + RESTS[times.min(RESTS.len()) - 1] * 24 * 3600
}

/// In a word, for the record of a start: whether the mod is in the build, or why it is not.
pub fn standing(root: &Path, p: &Profile, lost: bool) -> &'static str {
    let Ok(home) = profiles::profile_dir(root, &p.id) else { return "" };
    match () {
        _ if !installed(&home.join(".minecraft").join("mods")).is_empty() => "on",
        _ if !p.loader.eq_ignore_ascii_case("fabric") => "none",
        _ if !enabled(root, p).unwrap_or(true) => "off",
        _ if lost => "lost",
        _ if home.join(FAILED).exists() => "rest",
        _ => "none",
    }
}

/// The game did not start because of the mod: the profile goes on without it.
pub fn step_aside(profile: &Path) -> bool {
    let list = installed(&profile.join(".minecraft").join("mods"));
    let Some(jar) = list.first().and_then(|f| fs::read(f).ok()) else {
        return false;
    };
    let sum = hex::encode(Sha256::digest(&jar));
    let times = stopped(profile, &sum).0 + 1;
    write_bytes(&profile.join(FAILED), format!("{sum} {times} {}", now()).as_bytes()).is_ok()
        && list.iter().all(|f| net::unheld(|| fs::remove_file(f)).is_ok())
}

/// Whether the mod may be what stopped the game: the log names it, or names nothing.
pub fn suspect(crash: &Crash, ours: Option<Ours>) -> bool {
    ours == Some(Ours::Client) || matches!(crash, Crash::Unknown | Crash::Native(_) | Crash::Hung { loading: true })
}

/// The folder of the mod's settings in a game. The mod keeps it as it was before 2.1.0: the settings
/// of the players are there, and an older launcher goes on writing the account into it.
pub const CONFIG: &str = "config/forumclient";

/// The mod counts the starts that failed and after two in a row leaves the game untouched (Run.java). One
/// that something else has stopped, or the player, is taken off the count: a driver without OpenGL would
/// bring the game up without the functions of the mod.
pub fn cleared(profile: &Path, window: Option<&str>, began: SystemTime) {
    let game = profile.join(".minecraft");
    let name = window.map_or_else(|| format!("{CONFIG}/run.json"), |nick| format!("{CONFIG}/windows/{nick}/run.json"));
    let Ok(file) = safe_join(&game, &name) else { return };
    let Some(mut run) = fs::read(&file).ok().and_then(|f| serde_json::from_slice::<serde_json::Value>(&f).ok()) else { return };
    let began = began.duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64);
    // The mark of an earlier start stays: this one has not come as far as the mod.
    if run["stage"] == "start" && run["at"].as_u64().is_some_and(|at| at >= began) {
        run["stage"] = "closed".into();
        let _ = write_bytes(&file, run.to_string().as_bytes());
    }
}

/// The mod was not to blame, or the player wants it back.
pub fn come_back(profile: &Path) {
    let _ = fs::remove_file(profile.join(FAILED));
}

fn files(dir: &Path) -> Vec<PathBuf> {
    fs::read_dir(dir).map_or_else(|_| vec![], |list| list.flatten().map(|e| e.path()).collect())
}

fn begins(file: &Path, stem: &str) -> bool {
    let name = file.file_name().unwrap_or_default().to_string_lossy().to_ascii_lowercase();
    name.starts_with(stem) && name.ends_with(".jar")
}

fn has_mod(dir: &Path, stem: &str) -> bool {
    files(dir).iter().any(|f| begins(f, stem))
}

fn fits(m: &Manifest, p: &Profile) -> bool {
    p.loader.eq_ignore_ascii_case(&m.loader) && p.game == m.minecraft
}

fn sound(m: &Manifest) -> bool {
    m.url.starts_with("/api/launcher/client/jar?")
        && (1..=LIMIT).contains(&m.size)
        && m.sha256.len() == 64
        && ours(&m.filename)
        && !m.filename.contains(['/', '\\'])
}

/// The launcher's own copy of the mod and of what it needs, for each version of the game. A start that the
/// site does not answer to takes them from there: the mod must not vanish with the network.
fn shelf(root: &Path, game: &str) -> Result<PathBuf> {
    safe_join(&root.join("client"), game)
}

/// Repeats what the network may fail at, for as long as the start can wait.
async fn insist<T, F: std::future::Future<Output = Result<T>>>(patience: Duration, mut act: impl FnMut() -> F) -> Result<T> {
    let until = Instant::now() + patience;
    let mut pause = Duration::from_secs(1);
    loop {
        let left = until.saturating_duration_since(Instant::now()).max(Duration::from_secs(1));
        let trouble = match tokio::time::timeout(left, act()).await {
            Ok(Ok(done)) => return Ok(done),
            Ok(Err(e)) => e,
            Err(_) => "mcDev не отвечает".into(),
        };
        if Instant::now() + pause >= until {
            return Err(trouble);
        }
        tokio::time::sleep(pause).await;
        pause = (pause * 2).min(Duration::from_secs(8));
    }
}

/// The build for the version of a profile: of the site, or the last one it has given when it does not answer.
async fn build(state: &AppState, shelf: &Path, game: &str) -> Result<Option<Manifest>> {
    let about = shelf.join(ABOUT);
    let kept = fs::read(&about).ok().and_then(|f| serde_json::from_slice::<Manifest>(&f).ok()).filter(sound);
    // The first one is worth a wait: without it the player would begin without the mod.
    let patience = Duration::from_secs(if kept.is_some() { 8 } else { 40 });
    match insist(patience, || manifest(state, game)).await {
        Ok((found, _)) => {
            if let Some(body) = found.as_ref().and_then(|m| serde_json::to_vec(m).ok()) {
                let _ = write_bytes(&about, &body);
            }
            Ok(found)
        }
        Err(e) => kept.map(Some).ok_or(e),
    }
}

/// The build for a game version, or None when the mod is not built for it, with the
/// versions it is built for.
async fn manifest(state: &AppState, game: &str) -> Result<(Option<Manifest>, Vec<String>)> {
    let mut url = net::site_url("/api/launcher/client")?;
    url.query_pairs_mut().append_pair("minecraft", game);
    let res = state
        .http
        .get(url)
        .send()
        .await
        .map_err(|e| error(e.without_url()))?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        let body = res.text().await.unwrap_or_default();
        let g: Games = serde_json::from_str(&body).unwrap_or_default();
        return Ok((None, g.games));
    }
    let m: Manifest = net::json(res).await?;
    if !sound(&m) {
        return Err("mcDev описал mcDev Client с ошибкой".into());
    }
    let games = if m.games.is_empty() {
        vec![m.minecraft.clone()]
    } else {
        m.games.clone()
    };
    Ok((Some(m), games))
}

async fn download(state: &AppState, m: &Manifest) -> Result<Vec<u8>> {
    let mut res = state
        .http
        .get(net::site_url(&m.url)?)
        .send()
        .await
        .map_err(|e| error(e.without_url()))?;
    if !res.status().is_success() {
        return Err(format!("mcDev не отдал mcDev Client ({})", res.status()));
    }
    let mut data = Vec::with_capacity(m.size as usize);
    while let Some(chunk) = res.chunk().await.map_err(|e| error(e.without_url()))? {
        if (data.len() + chunk.len()) as u64 > m.size {
            return Err("mcDev Client больше, чем обещал mcDev".into());
        }
        data.extend_from_slice(&chunk);
    }
    if data.len() as u64 != m.size || hex::encode(Sha256::digest(&data)) != m.sha256 {
        return Err("mcDev Client повредился при загрузке".into());
    }
    Ok(data)
}

// The token of one game start. A guest plays without it: the mod still shows the
// other players, but nobody sees the guest's badge.
async fn account_file(state: &AppState, game: &Path, token: Option<&str>) -> Result<()> {
    let mut account = serde_json::json!({ "api": net::SITE });
    if let Some(token) = token {
        let csrf = hex::encode(rand::random::<[u8; 32]>());
        let res = state
            .http
            .post(net::site_url("/api/launcher/client/token")?)
            .header("Cookie", format!("fm_csrf={csrf}"))
            .header("X-CSRF-Token", csrf)
            .bearer_auth(token)
            .send()
            .await
            .map_err(|e| error(e.without_url()))?;
        if res.status().is_success() {
            let t: Token = net::json(res).await?;
            if t.token.len() == 64 && t.token.bytes().all(|c| c.is_ascii_hexdigit()) {
                account["token"] = t.token.into();
            }
        }
    }
    let file = safe_join(game, &format!("{CONFIG}/account.json"))?;
    write_bytes(&file, account.to_string().as_bytes())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&file, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

/// Puts the current mcDev Client into a fitting profile before the game starts. A
/// profile of another version or loader loses the mod; nothing here stops the game.
pub async fn prepare(
    progress: &net::Progress,
    state: &AppState,
    root: &Path,
    p: &Profile,
    token: Option<&str>,
) -> Result<()> {
    if !p.loader.eq_ignore_ascii_case("fabric") || !enabled(root, p)? {
        return Ok(());
    }
    let (dir, shelf) = (mods(root, p)?, shelf(root, &p.game)?);
    let m = match build(state, &shelf, &p.game).await? {
        Some(m) if fits(&m, p) => m,
        _ => {
            for old in installed(&dir) {
                fs::remove_file(old).map_err(error)?;
            }
            return Ok(());
        }
    };
    if failed(&profiles::profile_dir(root, &p.id)?, &m.sha256) {
        return Ok(());
    }
    for need in &m.requires {
        let stem = need.file.to_ascii_lowercase();
        if stem.is_empty() || has_mod(&dir, &stem) {
            continue;
        }
        progress(format!("mcDev Client: устанавливаем {}", need.title).into());
        let came = insist(Duration::from_secs(60), || async { install::ensure_mod(progress, &state.http, root, need.resource, p, token).await.map_err(String::from) }).await;
        if !has_mod(&dir, &stem) {
            // The copy that served another build of this version.
            let copy = files(&shelf).into_iter().find(|f| begins(f, &stem));
            let Some((copy, name)) = copy.and_then(|f| Some((f.clone(), f.file_name()?.to_owned()))) else {
                return Err(came.err().unwrap_or_else(|| format!("{} не установился", need.title)));
            };
            write_bytes(&dir.join(name), &fs::read(copy).map_err(error)?)?;
        } else if !has_mod(&shelf, &stem) {
            for jar in files(&dir).into_iter().filter(|f| begins(f, &stem)).take(1) {
                if let (Some(name), Ok(bytes)) = (jar.file_name(), fs::read(&jar)) {
                    let _ = write_bytes(&shelf.join(name), &bytes);
                }
            }
        }
    }
    let target = safe_join(&dir, &m.filename)?;
    let whole = |file: &Path| fs::read(file).ok().filter(|b| hex::encode(Sha256::digest(b)) == m.sha256);
    if whole(&target).is_none() {
        let copy = safe_join(&shelf, &m.filename)?;
        let data = match whole(&copy) {
            Some(data) => data,
            None => {
                progress(format!("mcDev Client {}", m.version).into());
                let data = insist(Duration::from_secs(90), || download(state, &m)).await?;
                for old in installed(&shelf) {
                    let _ = fs::remove_file(old);
                }
                let _ = write_bytes(&copy, &data);
                data
            }
        };
        write_bytes(&target, &data)?;
    }
    for old in installed(&dir) {
        if old != target {
            fs::remove_file(old).map_err(error)?;
        }
    }
    let game = profiles::profile_dir(root, &p.id)?.join(".minecraft");
    account_file(state, &game, token).await
}

#[tauri::command]
pub async fn client_info(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
) -> Result<Info> {
    let root = root(&app)?;
    let p = profiles::read(&root, &profile)?;
    let (m, games) = manifest(&state, &p.game).await?;
    let Some(m) = m else {
        return Ok(Info {
            fits: false,
            enabled: enabled(&root, &p)?,
            installed: false,
            version: String::new(),
            minecraft: games.first().cloned().unwrap_or_default(),
            games,
        });
    };
    Ok(Info {
        fits: fits(&m, &p),
        enabled: enabled(&root, &p)? && !failed(&profiles::profile_dir(&root, &p.id)?, &m.sha256),
        installed: installed(&mods(&root, &p)?).iter().any(|f| {
            f.file_name().is_some_and(|n| n.eq_ignore_ascii_case(m.filename.as_str()))
        }),
        version: m.version,
        minecraft: m.minecraft,
        games,
    })
}

/// Gives a running game the account of a player who signed in after its start: the mod
/// finds the new file by itself. A game without mcDev Client has nothing to be given.
#[tauri::command]
pub async fn game_account(app: AppHandle, state: State<'_, AppState>, profile: String) -> Result<()> {
    let root = root(&app)?;
    let p = profiles::read(&root, &profile)?;
    let game = profiles::profile_dir(&root, &p.id)?.join(".minecraft");
    if !safe_join(&game, &format!("{CONFIG}/account.json"))?.is_file() {
        return Ok(());
    }
    match session(&app)? {
        Some(token) => account_file(&state, &game, Some(&token)).await,
        None => Ok(()),
    }
}

/// Turns the mod on (installing it now) or off (taking it out of the profile).
#[tauri::command]
pub async fn set_client(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    on: bool,
) -> Result<()> {
    let _job = state.work_on(&profile)?;
    let root = root(&app)?;
    let p = profiles::read(&root, &profile)?;
    let flag = profiles::profile_dir(&root, &p.id)?.join(OFF);
    let dir = mods(&root, &p)?;
    if let Ok(list) = fs::read_dir(&dir) {
        for e in list.flatten() {
            if named(&e.file_name().to_string_lossy(), ".jar.disabled") {
                fs::remove_file(e.path()).map_err(error)?;
            }
        }
    }
    if !on {
        write_bytes(&flag, b"off\n")?;
        for old in installed(&dir) {
            fs::remove_file(old).map_err(error)?;
        }
        return Ok(());
    }
    if flag.exists() {
        fs::remove_file(&flag).map_err(error)?;
    }
    come_back(&profiles::profile_dir(&root, &p.id)?);
    let token = session(&app)?;
    let events = app.clone();
    prepare(
        &move |report: net::Report| {
            use tauri::Emitter;
            let _ = events.emit("progress", report);
        },
        &state,
        &root,
        &p,
        token.as_deref(),
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn profile(game: &str, loader: &str) -> Profile {
        Profile {
            id: "0".repeat(32),
            name: "Test".into(),
            game: game.into(),
            loader: loader.into(),
            loader_version: String::new(),
            resource: 0,
            release: String::new(),
            optional: false,
        }
    }

    fn manifest() -> Manifest {
        Manifest {
            version: "1.0.0".into(),
            minecraft: "1.21.1".into(),
            loader: "fabric".into(),
            filename: "mcdev-client-1.0.0+1.21.1.jar".into(),
            url: "/api/launcher/client/jar?v=0".into(),
            sha256: "0".repeat(64),
            size: 1,
            requires: vec![],
            games: vec![],
        }
    }

    #[test]
    fn only_its_version_and_loader() {
        let m = manifest();
        assert!(fits(&m, &profile("1.21.1", "fabric")));
        assert!(fits(&m, &profile("1.21.1", "Fabric")));
        assert!(!fits(&m, &profile("1.21.4", "fabric")));
        assert!(!fits(&m, &profile("1.21.1", "quilt")));
        assert!(!fits(&m, &profile("1.21.1", "forge")));
    }

    fn with_mod() -> (tempfile::TempDir, PathBuf) {
        let home = tempfile::tempdir().unwrap();
        let mods = home.path().join(".minecraft").join("mods");
        fs::create_dir_all(&mods).unwrap();
        let jar = mods.join("mcdev-client-3.0.0+1.21.11.jar");
        fs::write(&jar, b"mod").unwrap();
        (home, jar)
    }

    #[test]
    fn a_mod_that_has_stopped_the_game_is_tried_again_after_a_rest() {
        let (home, jar) = with_mod();
        let (dir, sum) = (home.path(), hex::encode(Sha256::digest(b"mod")));
        let ago = |days: u64| {
            let (times, last) = stopped(dir, &sum);
            fs::write(dir.join(FAILED), format!("{sum} {times} {}", last - days * 24 * 3600)).unwrap();
        };
        assert!(step_aside(dir) && !jar.exists());
        assert!(failed(dir, &sum) && !failed(dir, "the next build"));
        ago(1);
        assert!(!failed(dir, &sum));
        // The second time it rests longer.
        fs::write(&jar, b"mod").unwrap();
        assert!(step_aside(dir) && failed(dir, &sum));
        ago(1);
        assert!(failed(dir, &sum));
        ago(2);
        assert!(!failed(dir, &sum));
        // A mark of an older launcher has no day: the mod was away for long enough.
        fs::write(dir.join(FAILED), &sum).unwrap();
        assert!(!failed(dir, &sum));
        come_back(dir);
        assert_eq!(stopped(dir, &sum), (0, 0));
    }

    #[test]
    fn only_the_player_switches_the_mod_off() {
        let (home, jar) = with_mod();
        let dir = home.path();
        let off = jar.with_file_name("mcdev-client-3.0.0+1.21.11.jar.disabled");
        fs::rename(&jar, &off).unwrap();
        undo_own_choice(dir);
        assert!(off.exists(), "the player has done it");
        // The launcher has done it itself on its way back to the mods of the last good start.
        fs::write(dir.join("repairs.json"), r#"{"off":[{"file":"mcdev-client-3.0.0+1.21.11.jar","name":"mcDev Client","why":""}]}"#).unwrap();
        undo_own_choice(dir);
        assert!(!off.exists());
    }

    #[test]
    fn knows_whether_the_mod_lists_the_servers() {
        let (home, jar) = with_mod();
        let run = home.path().join(".minecraft").join(CONFIG).join("run.json");
        assert!(shows_servers(home.path()));
        write_bytes(&run, br#"{"stage":"closed","skips":["HeldItemRendererMixin"]}"#).unwrap();
        assert!(shows_servers(home.path()));
        write_bytes(&run, br#"{"stage":"closed","skips":["MultiplayerServerListWidgetMixin"]}"#).unwrap();
        assert!(!shows_servers(home.path()));
        fs::remove_file(run).unwrap();
        fs::remove_file(jar).unwrap();
        assert!(!shows_servers(home.path()));
    }

    #[test]
    fn a_start_that_something_else_has_stopped_does_not_count() {
        let dir = tempfile::tempdir().unwrap();
        let began = std::time::UNIX_EPOCH + std::time::Duration::from_millis(5_000);
        let said = |name: &str, stage: &str, at: u64| {
            let file = dir.path().join(".minecraft").join(CONFIG).join(name);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(&file, serde_json::json!({"version": "2.4.0", "stage": stage, "at": at, "starts": 1, "skips": ["SkyMixin"]}).to_string()).unwrap();
            file
        };
        let now = |file: &Path| serde_json::from_slice::<serde_json::Value>(&fs::read(file).unwrap()).unwrap();
        let file = said("run.json", "start", 5_000);
        cleared(dir.path(), None, began);
        // What was learned before stays as it is.
        assert_eq!(now(&file), serde_json::json!({"version": "2.4.0", "stage": "closed", "at": 5_000, "starts": 1, "skips": ["SkyMixin"]}));
        for (stage, at) in [("start", 4_999), ("world", 5_000), ("title", 6_000)] {
            let file = said("run.json", stage, at);
            cleared(dir.path(), None, began);
            assert_eq!(now(&file)["stage"], stage);
        }
        // A window beside the first keeps its own count.
        let (first, second) = (said("run.json", "start", 5_000), said("windows/Alex/run.json", "start", 5_000));
        cleared(dir.path(), Some("Alex"), began);
        assert_eq!((now(&first)["stage"].clone(), now(&second)["stage"].clone()), ("start".into(), "closed".into()));
        // Nothing was kept, or it cannot be read.
        cleared(dir.path(), Some("Bob"), began);
        fs::write(&first, b"\0\0").unwrap();
        cleared(dir.path(), None, began);
        assert_eq!(fs::read(&first).unwrap(), b"\0\0");
    }

    #[test]
    fn the_mod_suspects_itself_only_when_nothing_else_is_named() {
        for crash in [Crash::Unknown, Crash::Native("ig9icd64.dll".into()), Crash::Hung { loading: true }] {
            assert!(suspect(&crash, None), "{crash:?}");
        }
        for crash in [Crash::NoOpenGl, Crash::NoRoom, Crash::OutOfMemory, Crash::NoWord, Crash::Cut { early: true }, Crash::Hung { loading: false }, Crash::MissingMods(vec![]), Crash::Suspected(vec!["create".into()])] {
            assert!(!suspect(&crash, None), "{crash:?}");
            assert!(suspect(&crash, Some(Ours::Client)));
            assert!(!suspect(&crash, Some(Ours::Skins)));
        }
    }

    #[test]
    fn finds_its_own_files() {
        assert!(ours("mcdev-client-1.0.0+1.21.1.jar") && ours("forum-client-1.0.0+1.21.1.jar"));
        assert!(ours("Forum-Client-2.jar"));
        assert!(!ours("mcdev-client-1.0.0+1.21.1.jar.disabled") && named("forum-client-1.0.0+1.21.1.jar.disabled", ".jar.disabled"));
        assert!(!ours("fabric-api-0.116.jar"));
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("fabric-api-0.116.19+1.21.1.jar"), b"x").unwrap();
        fs::write(dir.path().join("forum-client-0.9.jar"), b"x").unwrap();
        fs::write(dir.path().join("mcdev-client-1.0.jar"), b"x").unwrap();
        assert!(has_mod(dir.path(), "fabric-api"));
        assert!(!has_mod(dir.path(), "sodium"));
        assert_eq!(installed(dir.path()).len(), 2);
    }
}
