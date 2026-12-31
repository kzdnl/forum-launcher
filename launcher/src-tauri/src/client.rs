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
use std::{fs, path::Path};
use tauri::{AppHandle, State};

/// The player has turned the mod off. This mark and the next are named as before 2.1.0, or the
/// profiles that have them would lose the choice.
const OFF: &str = "forum-client.off";
/// The mark of a profile whose game did not start with the mod: the sum of the file it was,
/// so the next build of the mod is tried again.
const FAILED: &str = "forum-client.failed";
/// The mod's own files, and those of the days when it was Forum Client: only one may stay.
const PREFIXES: [&str; 2] = ["mcdev-client-", "forum-client-"];
const LIMIT: u64 = 16 * 1024 * 1024;

#[derive(Deserialize)]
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

#[derive(Deserialize)]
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

fn mods(root: &Path, p: &Profile) -> Result<std::path::PathBuf> {
    safe_join(
        &profiles::profile_dir(root, &p.id)?.join(".minecraft"),
        "mods",
    )
}

fn named(name: &str, end: &str) -> bool {
    let name = name.to_ascii_lowercase();
    PREFIXES.iter().any(|prefix| name.starts_with(prefix)) && name.ends_with(end)
}

fn ours(name: &str) -> bool {
    named(name, ".jar")
}

// The player can turn the mod off here or in the profile's mod list.
fn enabled(root: &Path, p: &Profile) -> Result<bool> {
    if profiles::profile_dir(root, &p.id)?.join(OFF).exists() {
        return Ok(false);
    }
    let dir = mods(root, p)?;
    let Ok(list) = fs::read_dir(&dir) else {
        return Ok(true);
    };
    Ok(!list.flatten().any(|e| named(&e.file_name().to_string_lossy(), ".jar.disabled")))
}

fn installed(dir: &Path) -> Vec<std::path::PathBuf> {
    let Ok(list) = fs::read_dir(dir) else {
        return vec![];
    };
    list.flatten()
        .filter(|e| ours(&e.file_name().to_string_lossy()))
        .map(|e| e.path())
        .collect()
}

fn failed(profile: &Path, sum: &str) -> bool {
    fs::read_to_string(profile.join(FAILED)).is_ok_and(|s| s.trim() == sum)
}

/// The game did not start because of the mod: the profile goes on without it.
pub fn step_aside(profile: &Path) -> bool {
    let list = installed(&profile.join(".minecraft").join("mods"));
    let Some(jar) = list.first().and_then(|f| fs::read(f).ok()) else {
        return false;
    };
    write_bytes(&profile.join(FAILED), hex::encode(Sha256::digest(&jar)).as_bytes()).is_ok()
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
pub fn cleared(profile: &Path, window: Option<&str>, began: std::time::SystemTime) {
    let game = profile.join(".minecraft");
    let name = window.map_or_else(|| format!("{CONFIG}/run.json"), |nick| format!("{CONFIG}/windows/{nick}/run.json"));
    let Ok(file) = safe_join(&game, &name) else { return };
    let Some(mut run) = fs::read(&file).ok().and_then(|f| serde_json::from_slice::<serde_json::Value>(&f).ok()) else { return };
    let began = began.duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64);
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

fn has_mod(dir: &Path, stem: &str) -> bool {
    let Ok(list) = fs::read_dir(dir) else {
        return false;
    };
    list.flatten().any(|e| {
        let name = e.file_name().to_string_lossy().to_ascii_lowercase();
        name.starts_with(stem) && name.ends_with(".jar")
    })
}

fn fits(m: &Manifest, p: &Profile) -> bool {
    p.loader.eq_ignore_ascii_case(&m.loader) && p.game == m.minecraft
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
    if !m.url.starts_with("/api/launcher/client/jar?")
        || m.size == 0
        || m.size > LIMIT
        || m.sha256.len() != 64
        || !ours(&m.filename)
        || m.filename.contains(['/', '\\'])
    {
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
    let dir = mods(root, p)?;
    let m = match manifest(state, &p.game).await? {
        (Some(m), _) if fits(&m, p) => m,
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
        install::ensure_mod(progress, &state.http, root, need.resource, p, token).await?;
        if !has_mod(&dir, &stem) {
            return Err(format!("{} не установился", need.title));
        }
    }
    let target = safe_join(&dir, &m.filename)?;
    let current = fs::read(&target)
        .map(|b| hex::encode(Sha256::digest(&b)) == m.sha256)
        .unwrap_or(false);
    if !current {
        progress(format!("mcDev Client {}", m.version).into());
        let data = download(state, &m).await?;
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
