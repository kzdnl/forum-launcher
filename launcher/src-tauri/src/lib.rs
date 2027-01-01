mod activity;
mod aftermath;
mod apps;
mod appearance;
mod authlib;
mod autoadd;
mod background;
mod client;
mod crash;
mod deeds;
mod desktop;
mod device;
#[cfg(desktop)]
mod fall;
#[cfg(any(all(desktop, not(windows)), all(windows, test)))]
mod ended;
#[cfg(all(desktop, not(windows)))]
mod keys;
#[cfg(desktop)]
mod work;
mod faults;
mod film;
mod findings;
#[cfg(desktop)]
mod former;
#[cfg(windows)]
mod front;
#[cfg(all(desktop, not(windows)))]
#[path = "front_unix.rs"]
mod front;
mod game;
mod gamelog;
mod games;
mod guest;
mod import;
mod install;
mod made_for;
mod memory;
#[cfg(any(windows, test))]
mod lnk;
#[cfg(desktop)]
mod music;
mod nearby;
mod net;
#[cfg(windows)]
mod paging;
#[cfg(windows)]
mod place;
#[cfg(windows)]
mod players;
#[cfg(target_os = "linux")]
#[path = "players_linux.rs"]
mod players;
#[cfg(target_os = "macos")]
#[path = "players_macos.rs"]
mod players;
mod profiles;
#[cfg(desktop)]
mod proxy;
mod relay;
mod remedy;
mod speed;
mod safepath;
#[cfg(windows)]
mod setup;
mod storage;
mod tongue;
mod tuning;
mod update;
#[cfg(windows)]
mod video;
#[cfg(all(desktop, not(windows)))]
#[path = "video_unix.rs"]
mod video;
mod visuals;
mod wanted;
#[cfg(windows)]
mod webview;
mod worlds;

use net::{error, Result};
use profiles::{root, Profile};
use serde::Deserialize;
use serde_json::json;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::sync::atomic::{AtomicUsize, Ordering};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

#[cfg(target_os = "android")]
#[jni::jni_mangle("ru.forumminecraft.launcher.MainActivity")]
pub fn initCertificates<'a>(mut env: jni::EnvUnowned<'a>, context: jni::objects::JObject<'a>) {
    use jni::errors::ThrowRuntimeExAndDefault;
    env.with_env(|env| rustls_platform_verifier::android::init_with_env(env, context))
        .resolve::<ThrowRuntimeExAndDefault>();
}

struct AppState {
    http: reqwest::Client,
    // One piece of work at a time: an install, a repair, a game getting ready. A game that is
    // open is no work any more: the list holds it, and the files of its profile are its own.
    job: std::sync::Arc<tokio::sync::Mutex<()>>,
    // Whether that work is only a game got ready ahead: it gives way to any other.
    ahead: std::sync::Mutex<bool>,
    games: games::Games,
    worlds: std::sync::Mutex<Worlds>,
    nearby: std::sync::Arc<nearby::Nearby>,
    // Whether the game may see what plays, how many games listen now and how many run.
    music: tokio::sync::watch::Sender<bool>,
    #[cfg(desktop)]
    listening: AtomicUsize,
    running: AtomicUsize,
    // When the player was last asked whether to leave a work in the middle.
    #[cfg(desktop)]
    leaving: std::sync::Mutex<Option<std::time::Instant>>,
}

/// The launcher's hands while it works.
type Job = tokio::sync::OwnedMutexGuard<()>;

impl AppState {
    fn work(&self) -> Result<Job, net::Stop> {
        let from = std::time::Instant::now();
        loop {
            let gives_way = {
                let ahead = self.ahead.lock().unwrap_or_else(|e| e.into_inner());
                if let Ok(job) = self.job.clone().try_lock_owned() {
                    return Ok(job);
                }
                if *ahead {
                    portablemc::download::set_stopped(true);
                }
                *ahead
            };
            // A game got ready ahead may be waiting for a silent server and hears of us only after
            // it; what else holds the launcher unseen (a game that has just closed) is short.
            if from.elapsed().as_secs() >= if gives_way { 60 } else { 4 } {
                return Err(net::Stop::new(net::Kind::Busy, "Дождитесь конца текущей установки или запуска игры"));
            }
            tokio::task::block_in_place(|| std::thread::sleep(std::time::Duration::from_millis(10)));
        }
    }
    /// The hands of the launcher for a game that is got ready ahead; None while they are full.
    fn ahead(&self) -> Option<Ahead<'_>> {
        let mut ahead = self.ahead.lock().unwrap_or_else(|e| e.into_inner());
        let job = self.job.clone().try_lock_owned().ok()?;
        *ahead = true;
        Some(Ahead { state: self, job: Some(job) })
    }
    #[cfg(desktop)]
    fn only_ahead(&self) -> bool {
        *self.ahead.lock().unwrap_or_else(|e| e.into_inner())
    }
    /// Work on the files of one profile.
    fn work_on(&self, profile: &str) -> Result<Job, net::Stop> {
        let job = self.work()?;
        self.games.free(profile)?;
        Ok(job)
    }
    /// Work on what all games and the launcher itself read.
    fn work_alone(&self) -> Result<Job, net::Stop> {
        let job = self.work()?;
        self.games.none_open()?;
        Ok(job)
    }
}

struct Ahead<'a> {
    state: &'a AppState,
    job: Option<Job>,
}

impl Drop for Ahead<'_> {
    fn drop(&mut self) {
        // In one step for who waits: the hands are free, and nothing holds the downloads back.
        let mut ahead = self.state.ahead.lock().unwrap_or_else(|e| e.into_inner());
        portablemc::download::set_stopped(false);
        *ahead = false;
        drop(self.job.take());
    }
}

/// The world this launcher opened for friends and the world it lets its game into.
/// Dropping a stop signal ends that world's connections.
#[derive(Default)]
struct Worlds {
    host: Option<World>,
    guest: Option<World>,
}

struct World {
    _stop: tokio::sync::watch::Sender<()>,
    // On Android the launcher keeps carrying the world while the game is on screen.
    _busy: background::Busy,
}

/// While a game runs, the launcher outlives its window: the island goes on showing what
/// plays, and a world open to friends stays open.
#[cfg(desktop)]
struct Running(AppHandle);

#[cfg(desktop)]
impl Running {
    fn start(app: &AppHandle) -> Running {
        app.state::<AppState>().running.fetch_add(1, Ordering::SeqCst);
        #[cfg(windows)]
        webview::rest(app, true);
        Running(app.clone())
    }
}

#[cfg(desktop)]
impl Drop for Running {
    fn drop(&mut self) {
        let last = self.0.state::<AppState>().running.fetch_sub(1, Ordering::SeqCst) == 1;
        #[cfg(windows)]
        webview::rest(&self.0, !last);
        if last && self.0.webview_windows().is_empty() {
            self.0.exit(0);
        }
    }
}

#[cfg(target_os = "android")]
struct Android(tauri::plugin::PluginHandle<tauri::Wry>);
#[cfg(target_os = "android")]
fn mobile(app: &AppHandle, cmd: &str, args: Value) -> Result<Value> {
    app.state::<Android>()
        .0
        .run_mobile_plugin(cmd, args)
        .map_err(error)
}

#[cfg(windows)]
fn vault(key: &str) -> keyring::Result<keyring::Entry> {
    // The name of the first launchers: the key of the player's sign-in lies under it.
    keyring::Entry::new("ru.forumminecraft.launcher", key)
}
fn secret(app: &AppHandle, key: &str) -> Result<Option<String>> {
    #[cfg(target_os = "android")]
    {
        let v = mobile(app, "readSecret", json!({"key":key}))?;
        Ok(v["value"].as_str().map(String::from))
    }
    #[cfg(windows)]
    {
        let _ = app;
        match vault(key).and_then(|e| e.get_password()) {
            Ok(v) => Ok(Some(v)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(error(e)),
        }
    }
    #[cfg(all(desktop, not(windows)))]
    keys::read(&root(app)?, key).map_err(error)
}
/// Signs this computer out, as the launcher is being removed from it.
#[cfg(windows)]
pub(crate) fn forget_secrets() {
    for key in ["pair", "session"] {
        let _ = vault(key).and_then(|e| e.delete_credential());
    }
}
fn session(app: &AppHandle) -> Result<Option<String>> {
    if !root(app)?.join("connected").exists() {
        return Ok(None);
    }
    secret(app, "session")
}
fn store_secret(app: &AppHandle, key: &str, value: Option<&str>) -> Result<()> {
    #[cfg(target_os = "android")]
    {
        mobile(app, "writeSecret", json!({"key":key,"value":value}))?;
        Ok(())
    }
    #[cfg(windows)]
    {
        let _ = app;
        let e = vault(key).map_err(error)?;
        match value {
            Some(v) => e.set_password(v).map_err(error),
            None => match e.delete_credential() {
                Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
                Err(e) => Err(error(e)),
            },
        }
    }
    #[cfg(all(desktop, not(windows)))]
    keys::write(&root(app)?, key, value).map_err(error)
}
async fn post(
    state: &AppState,
    path: &str,
    data: &[(&str, &str)],
    token: Option<&str>,
) -> Result<reqwest::Response, net::Stop> {
    post_with(&state.http, path, data, token).await
}
async fn post_with(
    http: &reqwest::Client,
    path: &str,
    data: &[(&str, &str)],
    token: Option<&str>,
) -> Result<reqwest::Response, net::Stop> {
    let mut req = net::posted(http, net::site_url(path)?, data);
    if let Some(t) = token {
        req = req.bearer_auth(t)
    }
    req.send().await.map_err(|e| net::unanswered(&e))
}
// A random, resettable local alias for guest time. Never use the machine ID
// used by the referral flow, or share this alias with servers or game mods.
fn guest_alias(dir: &std::path::Path) -> String {
    use std::fs;
    let file = dir.join("guest-playtime");
    if let Ok(value) = fs::read_to_string(&file) {
        if value.len() == 32 && value.bytes().all(|c| c.is_ascii_hexdigit()) {
            return value;
        }
    }
    let value = hex::encode(rand::random::<[u8; 16]>());
    let _ = fs::write(file, &value);
    value
}

#[test]
fn guest_alias_is_local_and_resettable() {
    let dir = tempfile::tempdir().unwrap();
    let first = guest_alias(dir.path());
    assert_eq!(first, guest_alias(dir.path()));
    assert_eq!(first.len(), 32);
    std::fs::remove_file(dir.path().join("guest-playtime")).unwrap();
    assert_ne!(first, guest_alias(dir.path()));
}

/// Independent of the renderer, social sharing and the one-time referral reward. With the
/// signal goes where the game is and the modpack of the catalogue it was started from, so
/// that the time counts for them too; those who want no reports sent keep both to themselves.
/// Dropping the sender also signals an exit on error and on an automatic repair.
fn game_presence(app: &AppHandle, run: String, place: activity::Place, pack: u64) -> tokio::sync::oneshot::Sender<()> {
    use std::time::Duration;
    use tokio::time::{sleep, timeout};
    let (end, mut closed) = tokio::sync::oneshot::channel();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        // Do not turn a failed spawn or an immediately crashing JVM into a launch.
        if timeout(Duration::from_secs(15), &mut closed).await.is_ok() {
            return;
        }
        let mut token = session(&app).ok().flatten();
        let state = app.state::<AppState>();
        let mut guest = String::new();
        let mut open = true;
        loop {
            if token.is_none() && guest.is_empty() {
                guest = root(&app).map(|p| guest_alias(&p)).unwrap_or_else(|_| run.clone());
            }
            let (at, server) = place.lock().map(|p| p.told()).unwrap_or_default();
            let pack = if pack > 0 { pack.to_string() } else { String::new() };
            let mut data = vec![
                ("run", run.as_str()),
                ("state", if open { "open" } else { "close" }),
                ("guest", guest.as_str()),
            ];
            if root(&app).is_ok_and(|p| faults::wanted(&p)) {
                data.extend([("place", at), ("server", server.as_str()), ("pack", pack.as_str())]);
            }
            let send = |auth| post(&state, "/api/launcher/game-presence", &data, auth);
            if let Ok(Ok(response)) = timeout(Duration::from_secs(12), send(token.as_deref())).await {
                if response.status().as_u16() == 401 && token.is_some() {
                    token = None;
                    continue;
                }
            }
            if !open {
                break;
            }
            tokio::select! {
                _ = &mut closed => open = false,
                _ = sleep(Duration::from_secs(45)) => {}
            }
        }
    });
    end
}

/// The first game that keeps running for a minute on this device tells the site that the
/// launcher really is installed here: the partner who invited the player gets a reward
/// for an install that played, not for a download. `alive` turns false when the game ends.
pub(crate) fn confirm_install(
    app: &AppHandle,
    instance: String,
    game: String,
    alive: std::sync::Arc<std::sync::atomic::AtomicBool>,
) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(60)).await;
        if alive.load(std::sync::atomic::Ordering::Relaxed) {
            let _ = report_install(&app, &instance, &game).await;
        }
    });
}
async fn report_install(app: &AppHandle, instance: &str, game: &str) -> Result<()> {
    let flag = root(app)?.join("install-confirmed");
    if flag.exists() {
        return Ok(());
    }
    // Without an account the next game asks again.
    let Some(token) = session(app)? else {
        return Ok(());
    };
    #[cfg(target_os = "android")]
    let id = mobile(app, "deviceId", json!({}))
        .ok()
        .and_then(|v| v["value"].as_str().map(String::from));
    #[cfg(desktop)]
    let id = device::machine_id();
    let Some(mark) = device::mark(id) else {
        return Ok(());
    };
    let version = app.package_info().version.to_string();
    let label: String = format!("{instance} · {game}").chars().take(120).collect();
    let state = app.state::<AppState>();
    let res = post(
        &state,
        "/api/launcher/installed",
        &[("device", &mark), ("instance", &label), ("version", &version)],
        Some(&token),
    )
    .await?;
    if res.status().is_success() {
        std::fs::write(flag, b"").map_err(error)?;
    }
    Ok(())
}
/// Opens the site page that confirms this device. Opening it again keeps the proof, so a
/// page the player already confirmed in the browser still lets this launcher in.
#[tauri::command]
fn connect_account(app: AppHandle, again: Option<bool>) -> Result<Value> {
    let kept = if again.unwrap_or(false) {
        secret(&app, "pair")?
    } else {
        None
    };
    let proof = match kept {
        Some(p) => p,
        None => {
            let p = hex::encode(rand::random::<[u8; 32]>());
            store_secret(&app, "pair", Some(&p))?;
            p
        }
    };
    let challenge = hex::encode(Sha256::digest(proof.as_bytes()));
    let url = format!("{}/launcher/connect/?challenge={challenge}", net::SITE);
    app.opener()
        .open_url(url.clone(), None::<&str>)
        .map_err(error)?;
    Ok(json!({"fingerprint": challenge[..8].to_ascii_uppercase(), "url": url}))
}
#[tauri::command]
async fn finish_account(
    app: AppHandle,
    state: State<'_, AppState>,
    code: String,
) -> Result<String> {
    let proof =
        secret(&app, "pair")?.ok_or("Сначала начните подключение аккаунта на этом устройстве")?;
    let res = post(
        &state,
        "/api/launcher/exchange",
        &[("proof", &proof), ("code", code.trim())],
        None,
    )
    .await;
    // Without a code the launcher only asks whether the player has confirmed it in the browser.
    let waits = code.trim().is_empty();
    let res = if waits { faults::asked(&app, res)? } else { faults::login(&app, "offline", res)? };
    if res.status() == 401 {
        if waits {
            return Ok(String::new());
        }
        return Err("Код уже использован или истёк. Начните подключение ещё раз.".into());
    }
    #[derive(Deserialize)]
    struct Session {
        username: String,
        token: String,
    }
    let s: Session = net::json(res).await?;
    faults::login(&app, "store", store_secret(&app, "session", Some(&s.token)))?;
    std::fs::write(root(&app)?.join("connected"), b"").map_err(error)?;
    store_secret(&app, "pair", None)?;
    Ok(s.username)
}
#[tauri::command]
async fn account(app: AppHandle, state: State<'_, AppState>) -> Result<Option<Value>> {
    let Some(t) = session(&app)? else {
        return Ok(None);
    };
    let res = state
        .http
        .get(net::site_url("/api/launcher/account")?)
        .bearer_auth(t)
        .send()
        .await
        .map_err(|e| net::unanswered(&e))?;
    if res.status() == 401 {
        store_secret(&app, "session", None)?;
        return Ok(None);
    }
    net::json(res).await.map(Some)
}
#[tauri::command]
async fn logout(app: AppHandle, state: State<'_, AppState>) -> Result<()> {
    if let Some(t) = session(&app)? {
        let res = post(&state, "/api/launcher/logout", &[], Some(&t)).await?;
        if !res.status().is_success() && res.status() != 401 {
            return Err("Не удалось отключить сессию. Повторите попытку.".into());
        }
    }
    store_secret(&app, "session", None)?;
    let marker = root(&app)?.join("connected");
    if marker.exists() {
        std::fs::remove_file(marker).map_err(error)?;
    }
    Ok(())
}
#[derive(Default, Deserialize)]
#[serde(default)]
struct Query {
    q: String,
    kind: String,
    edition: String,
    id: u64,
    page: u32,
    game: String,
    loader: String,
    sort: String,
    version: String,
    file: String,
    tag: String,
    copy: bool,
    from: String,
}
#[tauri::command]
async fn browse(
    app: AppHandle,
    state: State<'_, AppState>,
    section: &str,
    query: Query,
) -> Result<Value> {
    let path = match section {
        "servers" => "/api/launcher/servers".into(),
        "catalog" => "/api/launcher/catalog".into(),
        "skins" => "/api/launcher/skins".into(),
        "capes" => "/api/launcher/capes".into(),
        "visuals" => "/api/launcher/visuals".into(),
        "versions" => "/api/launcher/versions".into(),
        "builder" => "/api/launcher/builder".into(),
        "presence" => "/api/launcher/presence".into(),
        "apps" => "/api/launcher/apps".into(),
        "files" if query.id > 0 => format!("/api/launcher/resources/{}/files", query.id),
        "resource" if query.id > 0 => format!("/api/launcher/resources/{}", query.id),
        "contents" if query.id > 0 => format!("/api/launcher/resources/{}/contents", query.id),
        _ => return Err("Неизвестный раздел".into()),
    };
    let mut url = net::site_url(&path)?;
    {
        let mut q = url.query_pairs_mut();
        q.append_pair("page", &query.page.clamp(1, 10000).to_string());
        for (k, v) in [
            ("q", &query.q),
            ("kind", &query.kind),
            ("edition", &query.edition),
            ("game", &query.game),
            ("loader", &query.loader),
            ("sort", &query.sort),
            ("version", &query.version),
            ("file", &query.file),
            ("tag", &query.tag),
            ("from", &query.from),
        ] {
            if !v.is_empty() {
                q.append_pair(k, v);
            }
        }
        if query.id > 0 && !matches!(section, "files" | "resource" | "contents") {
            q.append_pair("id", &query.id.to_string());
        }
        // This launcher knows a resource that is a mod and a data pack at once.
        if section == "catalog" {
            q.append_pair("both", "1");
        }
        // The address of a server was copied in the launcher.
        if query.copy {
            q.append_pair("copy", "1");
        }
    }
    // The session is sent only where the site answers for the player: file lists, the
    // Premium themes of the visuals and whether the capes of the catalogue may be worn.
    let token = if matches!(section, "files" | "visuals" | "capes") {
        session(&app)?
    } else {
        None
    };
    net::get(&state.http, url, token.as_deref()).await
}
#[tauri::command]
fn local_profiles(app: AppHandle) -> Result<Vec<Profile>> {
    profiles::list(&root(&app)?)
}
#[tauri::command]
fn local_worlds(app: AppHandle, id: String) -> Result<Vec<String>> {
    profiles::worlds(&profiles::profile_dir(&root(&app)?, &id)?)
}
#[tauri::command]
async fn create_profile(
    app: AppHandle,
    state: State<'_, AppState>,
    name: String,
    game: String,
    loader: String,
) -> Result<Profile> {
    let root = root(&app)?;
    let mut p = profiles::new_profile(&name, &game, &loader, "")?;
    let events = app.clone();
    let shown = move |report: net::Report| {
        let _ = events.emit("progress", report);
    };
    profiles::resolve_loader(&shown, &state.http, &mut p).await?;
    // Not under the name of install leftovers: an install that starts now sweeps those.
    let stage = tempfile::Builder::new().prefix(".new").tempdir_in(&root).map_err(error)?;
    profiles::commit(&root, stage, &p)?;
    Ok(p)
}
#[tauri::command]
fn rename_profile(app: AppHandle, id: String, name: String) -> Result<Profile> {
    Ok(profiles::rename(&root(&app)?, &id, &name)?)
}
/// Why an install stopped, and whether the launcher may go on with it by itself.
#[derive(serde::Serialize, Debug)]
struct Failure {
    message: String,
    /// Passes without the player: a dropped connection, a busy server, a held file.
    again: bool,
    /// The install can be finished without the files that do not arrive.
    partial: bool,
    /// The files belong to a game that is open: the launcher goes on once it is closed.
    playing: bool,
    /// Another game takes the room: the player is asked which of them goes on.
    crowded: bool,
    /// Whose memory was too little: the window offers more, or memory from elsewhere.
    memory: &'static str,
    /// The log of a game that has fallen: the page opens the window about it.
    #[serde(skip_serializing_if = "String::is_empty")]
    journal: String,
    /// The game the file is made for: the player may have it put into a profile of that game.
    #[serde(skip_serializing_if = "Option::is_none")]
    suits: Option<(String, String)>,
}
impl From<net::Stop> for Failure {
    fn from(stop: net::Stop) -> Self {
        Failure {
            again: stop.passes(),
            partial: stop.partial,
            playing: stop.kind == net::Kind::Playing,
            crowded: stop.kind == net::Kind::Crowded,
            memory: stop.memory,
            journal: stop.journal,
            suits: stop.suits,
            message: stop.message,
        }
    }
}
impl From<String> for Failure {
    fn from(message: String) -> Self {
        net::Stop::from(message).into()
    }
}
impl From<&str> for Failure {
    fn from(message: &str) -> Self {
        net::Stop::from(message).into()
    }
}
/// The session for an install. Most files are public, so a secret store that does not
/// open costs only those that need the account.
fn install_session(app: &AppHandle) -> Option<String> {
    session(app).unwrap_or_default()
}
#[tauri::command]
async fn install_release(
    app: AppHandle,
    state: State<'_, AppState>,
    request: install::Install,
) -> Result<install::Installed, Failure> {
    let _job = state.work()?;
    // A game that is open takes a shader, a texture pack or a map at once, while its mods are
    // read as it starts.
    let open = state.games.holds(&request.profile);
    let token = install_session(&app);
    let events = app.clone();
    let into = profiles::read(&root(&app)?, &request.profile).ok();
    let going = into.iter().fold(faults::Note::new("install", "", ""), |note, p| note.of(p)).bringing(request.resource);
    let deed = deeds::Going::begin(&app, "install", into.as_ref()).bringing(request.resource, 0);
    let busy = background::Busy::start(&app, "Установка в mcLauncher").waited(&app, going);
    let progress = move |report: net::Report| {
        busy.report(&report);
        let _ = events.emit("progress", report);
    };
    let root = root(&app)?;
    let (asked, file) = (request.resource, request.url.clone());
    let done = install::install(&progress, &state.http, &root, request, open, token.as_deref()).await;
    deed.end(&done);
    if let Some(note) = done.as_ref().err().and_then(|stop| faults::Note::stopped("install", stop)) {
        let mut note = into.iter().fold(note, |note, p| note.of(p)).bringing(asked);
        note.detail = format!("{} · {file}", note.detail);
        faults::tell(&app, note);
    }
    let mut done = done?;
    wanted::fetch(&progress, &state.http, &root, &done.profile, token.as_deref()).await;
    done.waits_for(wanted::missing(&root, &done.profile.id).len());
    call_player(&app);
    Ok(done)
}
/// «Проверить и исправить файлы»: missing and damaged files of a build come back, worlds
/// and settings stay.
#[tauri::command]
async fn repair_profile(app: AppHandle, state: State<'_, AppState>, id: String) -> Result<install::Installed, Failure> {
    let _job = state.work_on(&id)?;
    let token = install_session(&app);
    let events = app.clone();
    let whose = profiles::read(&root(&app)?, &id).ok();
    let going = whose.iter().fold(faults::Note::new("repair", "", ""), |note, p| note.of(p));
    let deed = deeds::Going::begin(&app, "repair", whose.as_ref());
    let busy = background::Busy::start(&app, "Проверка сборки").waited(&app, going);
    let progress = move |report: net::Report| {
        busy.report(&report);
        let _ = events.emit("progress", report);
    };
    let root = root(&app)?;
    let mended = install::repair(&progress, &state.http, &root, &id, token.as_deref()).await;
    deed.end(&mended);
    let mut done = faults::heard(&app, "repair", profiles::read(&root, &id).ok().as_ref(), mended)?;
    faults::unseen(&app, &done);
    wanted::ask_again(&root, &id);
    wanted::fetch(&progress, &state.http, &root, &done.profile, token.as_deref()).await;
    done.waits_for(wanted::missing(&root, &id).len());
    Ok(done)
}
/// The mods the last stopped game of a profile blames in its log.
#[tauri::command]
async fn blamed_mods(app: AppHandle, id: String) -> Result<Vec<install::Blamed>> {
    let root = root(&app)?;
    let found = tauri::async_runtime::spawn_blocking(move || install::blamed(&root, &id));
    Ok(found.await.map_err(error)??)
}
/// The constructor's "Добавить": the newest release of each catalog mod that fits the
/// profile, with its required dependencies. A set is one piece of work, so on a phone it
/// goes on behind another app from its first mod to its last. Says in the same order what
/// has stopped a mod, or nothing.
#[tauri::command]
async fn add_mods(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    resources: Vec<u64>,
) -> Result<Vec<Option<Failure>>, Failure> {
    let _job = state.work_on(&profile)?;
    let token = install_session(&app);
    let root = root(&app)?;
    let p = profiles::read(&root, &profile)?;
    let title = if resources.len() > 1 { "Установка модов" } else { "Установка мода" };
    let going = faults::Note::new("add", "", "").of(&p).bringing(resources.first().copied().unwrap_or_default());
    let busy = std::sync::Arc::new(background::Busy::start(&app, title).waited(&app, going));
    let deed = deeds::Going::begin(&app, "add", Some(&p)).bringing(resources.first().copied().filter(|_| resources.len() == 1).unwrap_or_default(), resources.len());
    let mut stopped = None;
    let mut said = Vec::with_capacity(resources.len());
    for resource in &resources {
        let place = match resources.len() {
            0 | 1 => String::new(),
            all => format!("Мод {} из {all}: ", said.len() + 1),
        };
        let (shown, events) = (busy.clone(), app.clone());
        let progress = move |mut report: net::Report| {
            report.text.insert_str(0, &place);
            shown.report(&report);
            let _ = events.emit("progress", report);
        };
        let done = install::ensure_mod(&progress, &state.http, &root, *resource, &p, token.as_deref()).await;
        if let Some(note) = done.as_ref().err().and_then(|stop| faults::Note::stopped("add", stop)) {
            faults::tell(&app, note.of(&p).bringing(*resource));
        }
        if let Err(stop) = &done {
            stopped = Some(format!("{:?}", stop.kind).to_lowercase());
        }
        said.push(done.err().map(Failure::from));
    }
    deed.finish(stopped);
    Ok(said)
}
/// Gets the chosen game ready while the launcher rests, so that «Играть» opens it at once. The
/// first start waits for half a gigabyte, and every third player used to leave before its end.
/// True once there is nothing left to bring.
#[tauri::command]
async fn prepare_ahead(app: AppHandle, state: State<'_, AppState>, profile: String, nick: String) -> Result<bool, Failure> {
    let root = root(&app)?;
    if !nick.is_empty() && !game::valid_nick(&nick) || state.games.any() {
        return Ok(false);
    }
    if game::is_ready(&root, &profile, &nick) {
        return Ok(true);
    }
    // Nobody has asked for these bytes: they come only where they cost nothing.
    if device::metered(&app) || storage::free_space(&root).is_some_and(|free| free < 4 << 30) {
        return Ok(false);
    }
    let Some(hands) = state.ahead() else { return Ok(false) };
    let (events, id) = (app.clone(), profile.clone());
    let done = tauri::async_runtime::spawn_blocking(move || {
        let progress = |report: net::Report| {
            let _ = events.emit("ahead", json!({"profile": id, "report": report}));
        };
        game::ahead(&events, &progress, &root, &id, &nick)
    })
    .await;
    drop(hands);
    // A start that is asked for says what is wrong; this one was asked for by nobody.
    Ok(matches!(done, Ok(Ok(()))))
}
#[tauri::command]
async fn play(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    nick: String,
    server_id: Option<u64>,
    from: Option<String>,
    address: Option<String>,
    friend: Option<String>,
    look: Option<appearance::GameLook>,
    speed: Option<speed::Speed>,
    tight: Option<bool>,
    servers: Option<bool>,
) -> Result<String, Failure> {
    if !game::valid_nick(&nick) {
        return Err("Некорректный игровой ник".into());
    }
    let job = state.work()?;
    let server = match (server_id, address.as_deref()) {
        // A server from the list has its address in the window too: it opens the game when
        // the site does not answer.
        (Some(id), known) => match (game::server(&state.http, id, from.as_deref().unwrap_or_default()).await, known.map(game::Server::parse)) {
            (Err(_), Some(Ok(server))) => Some(server),
            (found, _) => Some(found?),
        },
        (None, Some(typed)) => Some(game::Server::parse(typed)?),
        (None, None) => None,
    };
    let java = !server.as_ref().is_some_and(|s| s.edition == "bedrock");
    if java {
        if state.games.plays(&profile, &nick) {
            return Err(format!("Minecraft с ником {nick} уже открыт").into());
        }
        #[cfg(target_os = "android")]
        if state.games.any() {
            return Err(net::Stop::new(net::Kind::Crowded, "На телефоне открывается одна игра.").into());
        }
    }
    let tight = tight.unwrap_or_default();
    let root = root(&app)?;
    #[cfg(desktop)]
    if java && state.games.any() {
        game::room(&root, &profile, tight)?;
        state.games.loaded(&app, &profile).await;
    }
    // One more window of an open profile takes its files as they are, and only the first game
    // carries the player's account (games.rs).
    let shared = state.games.holds(&profile);
    let beside = state.games.first_is_open();
    // A secret store that does not open is no reason not to play.
    let token = install_session(&app);
    // On Android the game files keep loading with the launcher in the background, until
    // the game window opens.
    let build = profiles::read(&root, &profile).ok();
    let going = build.iter().fold(faults::Note::new("start", "", ""), |note, p| note.of(p));
    let deed = std::sync::Arc::new(if java { deeds::Going::begin(&app, "game", build.as_ref()) } else { deeds::Going::silent() });
    let busy = std::sync::Arc::new(background::Busy::start(&app, "Подготовка Minecraft").waited(&app, going));
    if java && !shared {
        let selected = profiles::read(&root, &profile)?;
        let events = app.clone();
        let shown = busy.clone();
        let progress = move |report: net::Report| {
            shown.report(&report);
            let _ = events.emit("progress", report);
        };
        let account = token.as_deref().filter(|_| !beside);
        let came = client::prepare(&progress, &state, &root, &selected, account).await;
        if let Err(e) = &came {
            let _ = app.emit("progress", format!("mcDev Client пропущен: {e}"));
        }
        deed.with_client(client::standing(&root, &selected, came.is_err()));
        autoadd::offer(&state.http, &root, &selected, servers.unwrap_or(true)).await;
    }
    // A game started with the account proves to worlds of friends who joins them.
    let auth = match &token {
        Some(token) if java => game_auth(&state.http, token, &nick).await,
        _ => None,
    };
    let (told, record) = (app.clone(), deed.clone());
    let played = tauri::async_runtime::spawn_blocking(move || {
        if java {
            let selected = profiles::read(&root, &profile)?;
            // The game starts without the skin when its file cannot be written.
            let worn = if shared {
                appearance::wear(&root, &selected, &nick, look.as_ref())
            } else {
                let _ = profiles::profile_dir(&root, &selected.id).and_then(|dir| visuals::settle(&dir.join(".minecraft")));
                appearance::equip(&root, &selected, &nick, look.as_ref())
            };
            if let Err(e) = worn {
                let _ = app.emit("progress", format!("Облик пропущен: {e}"));
            }
        }
        let start = game::Start {
            profile: &profile,
            nick: &nick,
            server,
            friend: friend.as_deref(),
            auth,
            speed: speed.unwrap_or_default(),
            token: token.as_deref(),
            tight,
            going: &record,
        };
        game::launch(&app, &root, start, job, busy)
    })
    .await
    .unwrap_or_else(|e| Err(net::Stop::from("Запуск игры прервался. Попробуйте ещё раз.").because(e)));
    // The last window of the build has closed.
    if let Some(p) = build.as_ref().filter(|p| java && !state.games.holds(&p.id)) {
        let _ = self::root(&told).and_then(|root| autoadd::take(&profiles::profile_dir(&root, &p.id)?));
    }
    deed.end(&played);
    let played = faults::heard(&told, "start", build.as_ref(), played);
    if let (Err(stop), Some(p)) = (&played, &build) {
        aftermath::keep(&self::root(&told)?, &p.id, stop);
    }
    Ok(played?)
}
/// The site's word for the player: without it the game does not get into a friend's world. A site
/// that is only being restarted is asked again; without the internet the game starts at once.
async fn game_auth(http: &reqwest::Client, token: &str, nick: &str) -> Option<game::GameAuth> {
    for pause in [0, 1, 3] {
        tokio::time::sleep(std::time::Duration::from_secs(pause)).await;
        let res = post_with(http, "/api/launcher/game-token", &[("nick", nick)], Some(token)).await.ok()?;
        if res.status().as_u16() != 429 && !res.status().is_server_error() {
            return serde_json::from_value(forum_reply(res).await.ok()?).ok();
        }
    }
    None
}

/* ——— Worlds for friends (relay.rs) ——— */

fn relay_of(state: &AppState) -> relay::Relay {
    relay::Relay::new(net::SITE, state.http.clone(), || net::client().ok())
}
fn text(v: &Value, key: &str) -> String {
    v[key].as_str().unwrap_or_default().to_owned()
}
/// Opens the world the game opened to the network on `port` for friends: they come in
/// through the site, and the window hears of every guest.
#[tauri::command]
async fn world_open(
    app: AppHandle,
    state: State<'_, AppState>,
    port: u16,
    title: Option<String>,
    game: Option<String>,
    loader: Option<String>,
    resource: Option<u64>,
    again: Option<String>,
    profile: Option<String>,
) -> Result<Value> {
    if port == 0 {
        return Err("Сначала откройте мир для сети в игре".into());
    }
    let token = session(&app)?.ok_or("Подключите аккаунт mcDev, чтобы звать друзей")?;
    let resource = resource.filter(|&r| r > 0).map(|r| r.to_string()).unwrap_or_default();
    // What a guest has to have. A world of an unknown profile opens without it.
    let root = root(&app)?;
    let own = profile.and_then(|id| Some((profiles::read(&root, &id).ok()?, profiles::profile_dir(&root, &id).ok()?)));
    let (loader_version, release, mods) = match own {
        Some((p, dir)) => {
            let loader = p.loader;
            let kit = tauri::async_runtime::spawn_blocking(move || guest::kit(&dir, &loader)).await.map_err(error)?;
            (p.loader_version, p.release, serde_json::to_string(&kit).map_err(error)?)
        }
        None => Default::default(),
    };
    let res = post(
        &state,
        "/api/launcher/relay/open",
        &[
            ("title", title.as_deref().unwrap_or_default()),
            ("game", game.as_deref().unwrap_or_default()),
            ("loader", loader.as_deref().unwrap_or_default()),
            ("resource", resource.as_str()),
            // The code the world had before the line broke: its link goes on working.
            ("again", again.as_deref().unwrap_or_default()),
            ("loader_version", loader_version.as_str()),
            ("release", release.as_str()),
            ("mods", mods.as_str()),
        ],
        Some(&token),
    )
    .await?;
    let opened = forum_reply(res).await?;
    let (room, key) = (text(&opened, "room"), text(&opened, "key"));
    if room.is_empty() || key.is_empty() {
        return Err("mcDev не открыл мир. Попробуйте ещё раз.".into());
    }
    let (stop, stopped) = tokio::sync::watch::channel(());
    let busy = background::Busy::start(&app, "Мир открыт для друзей");
    state.worlds.lock().unwrap_or_else(|e| e.into_inner()).host = Some(World { _stop: stop, _busy: busy });
    let (events, guests, gone, closed) = (app.clone(), app.clone(), app.clone(), room.clone());
    let relay = relay_of(&state);
    tauri::async_runtime::spawn(async move {
        let (room_of, room_left) = (closed.clone(), closed.clone());
        relay::host(
            relay,
            closed.clone(),
            key,
            port,
            stopped,
            move |name| {
                let _ = guests.emit("world", json!({"t": "guest", "room": room_of, "name": name}));
            },
            move |name| {
                let _ = gone.emit("world", json!({"t": "left", "room": room_left, "name": name}));
            },
        )
        .await;
        let _ = events.emit("world", json!({"t": "closed", "room": closed}));
    });
    Ok(json!({"room": room, "link": text(&opened, "link")}))
}
/// Closes the world for friends: guests in it lose the connection.
#[tauri::command]
async fn world_close(app: AppHandle, state: State<'_, AppState>) -> Result<()> {
    let open = state.worlds.lock().unwrap_or_else(|e| e.into_inner()).host.take();
    if open.is_some() {
        if let Some(token) = session(&app)? {
            let _ = post(&state, "/api/launcher/relay/shut", &[], Some(&token)).await;
        }
    }
    Ok(())
}
/// Gets ready to let the game into a friend's world by its link or code, or by the friend's
/// name: then it is the world they have open now, at every new connection. The answer says
/// which world it is and the local port the game joins.
#[tauri::command]
async fn world_join(app: AppHandle, state: State<'_, AppState>, link: String, host: Option<String>) -> Result<Value> {
    let token = session(&app)?.ok_or("Подключите аккаунт mcDev, чтобы заходить в миры друзей")?;
    let link: String = link.trim().chars().take(300).collect();
    let host: String = host.unwrap_or_default().trim().chars().take(50).collect();
    let res = post(&state, "/api/launcher/relay/join", &[("room", link.as_str()), ("host", host.as_str()), ("peek", "1")], Some(&token)).await?;
    let mut world = forum_reply(res).await?;
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await.map_err(error)?;
    let port = listener.local_addr().map_err(error)?.port();
    let (stop, stopped) = tokio::sync::watch::channel(());
    let busy = background::Busy::start(&app, "Соединение с миром друга");
    state.worlds.lock().unwrap_or_else(|e| e.into_inner()).guest = Some(World { _stop: stop, _busy: busy });
    let way_in = (link.clone(), host);
    let join: relay::Joiner = std::sync::Arc::new(move |http| {
        let (token, (link, host)) = (token.clone(), way_in.clone());
        Box::pin(async move {
            let res = post_with(&http, "/api/launcher/relay/join", &[("room", link.as_str()), ("host", host.as_str())], Some(&token)).await?;
            serde_json::from_value(forum_reply(res).await?).map_err(error)
        })
    });
    let (events, left) = (app.clone(), app.clone());
    tauri::async_runtime::spawn(relay::guest(
        relay_of(&state),
        listener,
        join,
        stopped,
        move |e| {
            let _ = events.emit("world", json!({"t": "refused", "message": e}));
        },
        move || {
            let _ = left.emit("world", json!({"t": "out", "port": port}));
        },
    ));
    world["port"] = port.into();
    world["link"] = link.into();
    Ok(world)
}
/// Stops letting the game into the friend's world.
#[tauri::command]
fn world_leave(state: State<'_, AppState>) {
    state.worlds.lock().unwrap_or_else(|e| e.into_inner()).guest.take();
}
/// A pause that does not stretch: while the game covers the window, the system wakes the
/// window's own timers only once a minute.
#[tauri::command]
async fn pause(ms: u64) {
    tokio::time::sleep(std::time::Duration::from_millis(ms.min(120_000))).await;
}
/// Turns «Игроки рядом» on or off and says what this launcher tells the network
/// (nothing when `me` is empty: the player is invisible or not signed in).
#[tauri::command]
fn nearby_set(app: AppHandle, state: State<'_, AppState>, on: bool, me: Option<nearby::Beacon>) -> nearby::Around {
    state.nearby.announce(me.filter(|_| on));
    state.nearby.switch(&app, on);
    state.nearby.around()
}
/// Asks the player for what a phone needs before it finds players nearby.
#[tauri::command]
fn nearby_allow(app: AppHandle) -> Result<()> {
    #[cfg(target_os = "android")]
    mobile(&app, "nearbyAllow", json!({}))?;
    let _ = app;
    Ok(())
}
/// Brings the game that runs back to the screen: on Windows its window, on a phone its card
/// among the recent apps.
#[tauri::command]
fn game_front(app: AppHandle, profile: Option<String>, nick: Option<String>) -> Result<()> {
    #[cfg(target_os = "android")]
    {
        let _ = (profile, nick);
        mobile(&app, "gameFront", json!({}))?;
    }
    // The window of this player, else of the game that was there first.
    #[cfg(desktop)]
    {
        let games = app.state::<AppState>().games.list();
        let asked = |g: &&games::Open| profile.as_ref().is_none_or(|p| *p == g.profile) && nick.as_ref().is_some_and(|n| *n == g.nick);
        let game = games.iter().find(asked).or_else(|| games.iter().find(|g| !g.beside)).or(games.first());
        if !game.is_some_and(|g| front::show(g.process)) {
            return Err(if cfg!(target_os = "linux") { "Перейдите в окно игры сами: этот рабочий стол не даёт лаунчеру поднять его" } else { "Окно игры ещё не открылось" }.into());
        }
    }
    Ok(())
}
/// Whether a world in the local network lets this computer in directly.
#[tauri::command]
async fn nearby_probe(address: String, port: u16) -> bool {
    nearby::reachable(&address, port).await
}
/// The player's choice whether the game sees what plays: the window tells it as it opens
/// and when it changes.
#[tauri::command]
fn music_set(state: State<'_, AppState>, on: bool) {
    state.music.send_replace(on);
}
/// What the settings show about the music in the game.
#[tauri::command]
async fn music_state(app: AppHandle) -> Result<Value> {
    #[cfg(target_os = "android")]
    return mobile(&app, "musicState", json!({}));
    #[cfg(desktop)]
    Ok(music::state(&app).await)
}
/// Opens the page of Android where the player lets the launcher see what plays.
#[tauri::command]
fn music_access(app: AppHandle) -> Result<()> {
    #[cfg(target_os = "android")]
    mobile(&app, "musicAccess", json!({}))?;
    let _ = app;
    Ok(())
}
// What a guest may ask the site for: the wardrobe, which the site shows to
// everyone. Buying, wearing and every other path need the account.
fn open_to_guests(method: &str, route: &str) -> bool {
    method == "GET"
        && matches!(
            route,
            "/api/launcher/wardrobe"
                | "/api/launcher/cosmetics"
                | "/api/launcher/quests"
                | "/api/launcher/server-check"
        )
}
// The interface reaches the site only through this gate: launcher API paths,
// the stored session, no redirects. Pairing and logout keep their own commands.
#[tauri::command]
async fn forum(
    app: AppHandle,
    state: State<'_, AppState>,
    method: String,
    path: String,
    data: Option<serde_json::Map<String, Value>>,
) -> Result<Value> {
    let route = path.split('?').next().unwrap_or_default();
    if !route.starts_with("/api/launcher/")
        || route.contains("..")
        || !route
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'/' | b'-' | b'_'))
        || matches!(route, "/api/launcher/exchange" | "/api/launcher/logout")
    {
        return Err("Недоступный адрес mcDev".into());
    }
    let token = session(&app)?;
    if token.is_none() && !open_to_guests(&method, route) {
        return Err("Подключите аккаунт mcDev".into());
    }
    let res = match method.as_str() {
        "GET" => {
            let mut req = tongue::asked(net::pressed(state.http.get(net::site_url(&path)?)));
            if route.ends_with("/voice/poll") {
                // The site answers within half a minute; silence means the line is dead.
                req = req.timeout(std::time::Duration::from_secs(40));
            }
            if let Some(t) = &token {
                req = req.bearer_auth(t);
            }
            req.send().await.map_err(|e| net::unanswered(&e))?
        }
        "POST" => {
            let fields: Vec<(String, String)> = data
                .unwrap_or_default()
                .into_iter()
                .map(|(k, v)| {
                    let v = match v {
                        Value::String(s) => s,
                        Value::Null => String::new(),
                        other => other.to_string(),
                    };
                    (k, v)
                })
                .collect();
            let pairs: Vec<(&str, &str)> = fields
                .iter()
                .map(|(k, v)| (k.as_str(), v.as_str()))
                .collect();
            // What a friend is told now is worth little a minute later: a dead connection
            // gives way to a new one soon.
            let live = matches!(
                route,
                "/api/launcher/activity" | "/api/launcher/voice/open" | "/api/launcher/voice/send"
            );
            let wait = std::time::Duration::from_secs(if live { 15 } else { 60 });
            tokio::time::timeout(wait, post(&state, &path, &pairs, token.as_deref()))
                .await
                .map_err(|_| "mcDev не ответил. Проверьте интернет и попробуйте ещё раз")??
        }
        _ => return Err("Неизвестный метод".into()),
    };
    if res.status() == 401 {
        return Err("Сессия mcDev истекла. Подключите аккаунт заново.".into());
    }
    forum_reply(res).await
}
/// Reads the site's answer: a refusal comes back as its own words.
async fn forum_reply(res: reqwest::Response) -> Result<Value> {
    let status = res.status();
    if !status.is_success() && status.as_u16() < 500 {
        // Launcher handlers explain a refusal in one line of plain text; site
        // handlers send it as {"error": "..."}.
        let text = net::text(res).await;
        let text = text.trim();
        if let Some(message) = serde_json::from_str::<Value>(text)
            .ok()
            .and_then(|v| v.get("error").and_then(Value::as_str).map(str::to_owned))
            .filter(|m| !m.trim().is_empty())
        {
            return Err(message.chars().take(300).collect());
        }
        if !text.is_empty() && text.chars().count() <= 200 && !text.starts_with('<') {
            return Err(text.to_string());
        }
        return Err(format!("mcDev отклонил запрос ({})", status.as_u16()));
    }
    net::json(res).await
}
/// Sign-in by letter for a launcher that could not use the browser: the site mails a
/// code, and a signed-in device of the member may confirm the request instead.
#[tauri::command]
async fn email_code(state: State<'_, AppState>, email: String) -> Result<Value> {
    let res = post(&state, "/api/launcher/email-code", &[("email", email.trim())], None).await?;
    forum_reply(res).await
}
/// Checks the letter's code (and the app code of an account with a second factor).
/// The session stays in the system's secret store; the interface gets only the name.
#[tauri::command]
async fn email_login(
    app: AppHandle,
    state: State<'_, AppState>,
    ticket: String,
    code: String,
    factor: String,
) -> Result<Value> {
    let res = post(
        &state,
        "/api/launcher/email-login",
        &[("ticket", ticket.trim()), ("code", code.trim()), ("factor", factor.trim())],
        None,
    )
    .await;
    let waits = code.trim().is_empty() && factor.trim().is_empty();
    let res = if waits { faults::asked(&app, res)? } else { faults::login(&app, "offline", res)? };
    let reply = forum_reply(res).await?;
    let token = reply.get("token").and_then(Value::as_str);
    let name = reply.get("username").and_then(Value::as_str);
    if let (Some(token), Some(name)) = (token, name) {
        faults::login(&app, "store", store_secret(&app, "session", Some(token)))?;
        std::fs::write(root(&app)?.join("connected"), b"").map_err(error)?;
        store_secret(&app, "pair", None)?;
        return Ok(json!({ "username": name }));
    }
    Ok(reply)
}
/// The answer to the question at closing: the work goes on in the taskbar, or the launcher ends.
#[tauri::command]
fn leave(window: tauri::Window, wait: bool) {
    #[cfg(desktop)]
    let _ = if wait { window.minimize() } else { window.destroy() };
    #[cfg(mobile)]
    let _ = (window, wait);
}
/// An install has ended while the player is busy with something else: the taskbar says so.
fn call_player(app: &AppHandle) {
    #[cfg(desktop)]
    if let Some(w) = app.get_webview_window("main").filter(|w| !w.is_focused().unwrap_or(true)) {
        let _ = w.request_user_attention(Some(tauri::UserAttentionType::Informational));
    }
    #[cfg(mobile)]
    let _ = app;
}
/// Opens the folder where the game of a profile keeps its mods, worlds and settings.
#[tauri::command]
fn profile_folder(app: AppHandle, profile: String) -> Result<()> {
    let mods = profiles::profile_dir(&root(&app)?, &profile)?.join(".minecraft").join("mods");
    std::fs::create_dir_all(&mods).map_err(error)?;
    app.opener().open_path(mods.to_string_lossy(), None::<&str>).map_err(error)
}
#[tauri::command]
fn open_site(app: AppHandle, path: String) -> Result<()> {
    let url = net::site_url(&path)?;
    app.opener()
        .open_url(url.as_str(), None::<&str>)
        .map_err(error)
}
#[tauri::command]
fn platform() -> &'static str {
    std::env::consts::OS
}

/// Where the files of the launcher lie, known before its window is.
#[cfg(desktop)]
pub(crate) static HOME: std::sync::OnceLock<std::path::PathBuf> = std::sync::OnceLock::new();

/// Android opens the launcher through this function, which the attribute below makes. Without it
/// the library is built all the same, and the launcher does not open on any phone.
#[cfg(mobile)]
const _: fn() = _start_app;

/// Brings the window of the launcher before the others. One that was closed while the game runs is
/// opened anew, and `script` tells its page why; false then.
#[cfg(desktop)]
fn forward(app: &AppHandle, script: &str) -> bool {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return true;
    }
    if let Some(config) = app.config().app.windows.first() {
        let _ = tauri::WebviewWindowBuilder::from_config(app, config).and_then(|w| w.initialization_script(script).build());
    }
    false
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // A copy with the rights of an administrator does the one thing it was started for.
    #[cfg(windows)]
    if let Some(code) = paging::errand() {
        std::process::exit(code as i32);
    }
    // And a copy beside a game is its camera.
    #[cfg(windows)]
    if let Some(code) = film::cam::asked() {
        std::process::exit(code);
    }
    // Settings that other programs leave for every Java of the computer: with them the game gets
    // half a gigabyte of memory, looks for a file of theirs or does not start at all.
    #[cfg(desktop)]
    for name in ["_JAVA_OPTIONS", "JAVA_TOOL_OPTIONS", "JDK_JAVA_OPTIONS", "CLASSPATH"] {
        std::env::remove_var(name);
    }
    // The window stays white with the driver of NVIDIA when WebKit hands the pictures over by itself:
    // https://github.com/tauri-apps/tauri/issues/9394
    #[cfg(target_os = "linux")]
    if std::path::Path::new("/proc/driver/nvidia/version").exists() && std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }
    // A copy opened by "install" waits for the window that started it to close.
    desktop::wait_for_previous();
    #[cfg_attr(not(windows), allow(unused_mut))]
    let mut context = tauri::generate_context!();
    #[cfg(windows)]
    {
        if let Some(data) = std::env::var_os("LOCALAPPDATA") {
            let _ = HOME.set(std::path::Path::new(&data).join(&context.config().identifier));
            if let Some(home) = HOME.get() {
                tongue::load(home);
            }
        }
        if setup::errand() || !webview::ready() {
            return;
        }
        webview::renew();
        if webview::plain() {
            for window in &mut context.config_mut().app.windows {
                window.additional_browser_args = Some(webview::PLAIN.into());
            }
        }
        // Whatever stops the start itself must be said: there is no console to read it from.
        let usual = std::panic::take_hook();
        let main = std::thread::current().id();
        std::panic::set_hook(Box::new(move |info| {
            usual(info);
            let mut note = faults::Note::new("launcher", "panic", info.to_string());
            note.mended = std::thread::current().id() == main && webview::again(&info.to_string());
            let mended = note.mended;
            faults::tell_last(note, std::time::Duration::ZERO);
            if mended {
                std::process::exit(1);
            }
            if std::thread::current().id() == main {
                webview::tell(&format!("Лаунчер не открылся.\n\n{info}\n\nПерезагрузите компьютер и попробуйте ещё раз. Если не поможет, пришлите снимок этого окна на mcdev.su/contact/."));
            }
        }));
        webview::watch();
    }
    // What stops the start is told to the site: a program started by its icon has nobody to say it to.
    #[cfg(all(desktop, not(windows)))]
    {
        let own = std::env::var_os("HOME").map(std::path::PathBuf::from);
        let data = if cfg!(target_os = "macos") {
            own.map(|home| home.join("Library/Application Support"))
        } else {
            std::env::var_os("XDG_DATA_HOME").map(std::path::PathBuf::from).filter(|p| p.is_absolute()).or_else(|| own.map(|home| home.join(".local/share")))
        };
        if let Some(data) = data {
            let home = HOME.get_or_init(|| data.join(&context.config().identifier));
            tongue::load(home);
        }
        let usual = std::panic::take_hook();
        std::panic::set_hook(Box::new(move |info| {
            usual(info);
            faults::tell_last(faults::Note::new("launcher", "panic", info.to_string()), std::time::Duration::ZERO);
        }));
    }
    #[cfg(target_os = "macos")]
    if former::leave() {
        return;
    }
    // The game installer names the launcher, resumes cut files, and asks the site
    // relay for any game file whose own host fails. Phones keep fewer transfers open.
    portablemc::download::set_user_agent(net::agent());
    #[cfg(desktop)]
    portablemc::download::set_proxy(proxy::of);
    portablemc::download::set_mirror(net::game_mirror);
    portablemc::download::set_concurrency(if cfg!(target_os = "android") { 16 } else { 32 });
    let builder = tauri::Builder::default();
    #[cfg(windows)]
    let builder = builder.on_page_load(|webview, page| {
        if page.event() == tauri::webview::PageLoadEvent::Finished {
            webview::shown(webview.app_handle());
        }
    });
    #[cfg(all(desktop, not(windows)))]
    let builder = builder.on_page_load(|webview, page| {
        if let (tauri::webview::PageLoadEvent::Finished, Some(home)) = (page.event(), HOME.get()) {
            ended::shown(home);
        }
        #[cfg(target_os = "macos")]
        let _ = webview;
        // WebKit of Linux gives a page no microphone until the program lets it.
        #[cfg(target_os = "linux")]
        if page.event() == tauri::webview::PageLoadEvent::Started {
            let _ = webview.with_webview(|view| {
                use webkit2gtk::{glib::prelude::Cast, PermissionRequestExt, SettingsExt, UserMediaPermissionRequest, UserMediaPermissionRequestExt, WebViewExt};
                let view = view.inner();
                if let Some(settings) = WebViewExt::settings(&view) {
                    settings.set_enable_media_stream(true);
                    settings.set_enable_webrtc(true);
                }
                view.connect_permission_request(|_, request| {
                    let Some(asked) = request.downcast_ref::<UserMediaPermissionRequest>() else { return false };
                    if asked.is_for_audio_device() && !asked.is_for_video_device() { request.allow() } else { request.deny() }
                    true
                });
            });
        }
    });
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _| {
        // The link of an earlier start is answered already: a new window asks for one only when
        // this start has brought it.
        forward(app, &format!("window.linked = {}", args.iter().any(|a| a.starts_with("mcdev:") || a.starts_with("forumcraft:"))));
    }));
    #[cfg(target_os = "macos")]
    let builder = builder.on_web_content_process_terminate(ended::redraw);
    #[cfg(all(desktop, not(windows)))]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry>::new("forum-start")
            .setup(|_, _| {
                if let Some(home) = HOME.get() {
                    ended::begin(home);
                }
                Ok(())
            })
            .build(),
    );
    // Closing the window would cut an install, a start or a film off without a word: the page asks
    // first. A second try closes for certain, even when the page does not answer.
    #[cfg(desktop)]
    let builder = builder.on_window_event(|window, event| {
        if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
            film::shelf::fell(window.app_handle(), paths.clone());
        }
        #[cfg(windows)]
        if let tauri::WindowEvent::Focused(_) = event {
            let app = window.app_handle();
            webview::rest(app, app.try_state::<AppState>().is_some_and(|s| s.running.load(Ordering::SeqCst) > 0));
        }
        let tauri::WindowEvent::CloseRequested { api, .. } = event else { return };
        let Some(state) = window.try_state::<AppState>() else { return };
        let mut asked = state.leaving.lock().unwrap_or_else(|e| e.into_inner());
        let busy = state.job.try_lock().is_err() && !state.only_ahead();
        let busy = busy || film::busy();
        if busy && asked.is_none_or(|t| t.elapsed().as_secs() > 12) {
            *asked = Some(std::time::Instant::now());
            api.prevent_close();
            let _ = window.emit("leaving", ());
        }
    });
    #[cfg(target_os = "android")]
    let builder = builder.plugin(
        tauri::plugin::Builder::<tauri::Wry>::new("forum-mobile")
            .setup(|app, api| {
                let p = api.register_android_plugin("ru.forumminecraft.launcher", "ForumPlugin")?;
                app.manage(Android(p));
                Ok(())
            })
            .build(),
    );
    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // macOS reads the links of the launcher from its package.
            #[cfg(any(windows, target_os = "linux"))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                // The plugin knows a link only when it stands alone, and a launcher that has opened
                // itself anew adds words of its own.
                #[cfg(windows)]
                app.deep_link().handle_cli_arguments(webview::own_args(std::env::args_os()).iter().map(|arg| arg.to_string_lossy()));
                // Linux asks other programs to do it: the window does not wait for them.
                let app = app.handle().clone();
                std::thread::spawn(move || {
                    #[cfg(target_os = "linux")]
                    former::settle(&app);
                    if let Err(err) = app.deep_link().register_all() {
                        eprintln!("Регистрация mcdev: {err}");
                    }
                });
            }
            app.manage(AppState {
                http: net::client()?,
                job: Default::default(),
                ahead: Default::default(),
                games: Default::default(),
                worlds: Default::default(),
                nearby: nearby::Nearby::new(),
                music: tokio::sync::watch::Sender::new(true),
                #[cfg(desktop)]
                listening: AtomicUsize::new(0),
                running: AtomicUsize::new(0),
                #[cfg(desktop)]
                leaving: Default::default(),
            });
            #[cfg(not(windows))]
            if let Ok(home) = app.path().app_local_data_dir() {
                tongue::load(&home);
            }
            update::tidy(app.handle());
            faults::begin(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            tongue::speak,
            tongue::spoken,
            appearance::player_skin,
            appearance::save_appearance,
            client::client_info,
            client::set_client,
            client::game_account,
            visuals::apply_visuals,
            tuning::game_options,
            tuning::profile_files,
            tuning::toggle_mod,
            tuning::use_shader,
            tuning::use_pack,
            memory::memory_state,
            memory::memory_set,
            memory::memory_more,
            apps::app_state,
            apps::app_install,
            apps::app_run,
            apps::app_remove,
            apps::app_open_data,
            storage::disk_usage,
            storage::clean_storage,
            storage::delete_profile,
            storage::delete_file,
            desktop::placement,
            desktop::install_launcher,
            desktop::open_installed,
            desktop::set_shortcut,
            import::import_scan,
            import::import_profile,
            connect_account,
            finish_account,
            email_code,
            email_login,
            account,
            logout,
            browse,
            local_profiles,
            local_worlds,
            worlds::world_list,
            worlds::world_fit,
            worlds::world_send,
            worlds::world_rename,
            worlds::world_remove,
            worlds::world_pack,
            worlds::world_unpack,
            worlds::world_unkeep,
            worlds::world_give,
            worlds::world_bring,
            create_profile,
            rename_profile,
            install_release,
            repair_profile,
            blamed_mods,
            add_mods,
            guest::world_way,
            guest::world_lack,
            guest::world_ready,
            wanted::wanted_files,
            wanted::wanted_fetch,
            wanted::wanted_open,
            wanted::wanted_collect,
            wanted::wanted_give,
            wanted::wanted_skip,
            play,
            game_front,
            games::game_close,
            games::open_games,
            world_open,
            world_close,
            world_join,
            world_leave,
            pause,
            nearby_set,
            nearby_allow,
            nearby_probe,
            music_set,
            music_state,
            music_access,
            film::film_busy,
            film::hush::film_hush,
            film::post::film_post,
            film::post::film_post_stop,
            film::post::film_site,
            film::tunes::film_music,
            film::shelf::films,
            film::shelf::film_voices,
            film::shelf::film_voice,
            film::shelf::film_folder,
            film::shelf::film_size,
            film::shelf::film_read,
            film::shelf::film_rename,
            film::shelf::film_remove,
            film::shelf::film_show,
            film::shelf::film_give,
            film::shelf::film_pick,
            film::shelf::film_fallen,
            film::shelf::film_make,
            film::shelf::film_write,
            film::shelf::film_done,
            film::shelf::film_drop,
            film::shelf::cut_read,
            film::shelf::cut_keep,
            film::shelf::cut_remove,
            forum,
            profile_folder,
            open_site,
            leave,
            prepare_ahead,
            platform,
            faults::fault_notes,
            faults::page_fault,
            faults::support_fault,
            faults::support_send,
            aftermath::fallen,
            aftermath::fallen_letter,
            aftermath::fallen_closed,
            aftermath::fallen_over,
            update::check_update,
            update::apply_update
        ])
        .build(context)
        .expect("Ошибка запуска лаунчера")
        .run(|app, event| {
            // The last window is closed; an exit that the launcher asks for has a code.
            if let tauri::RunEvent::ExitRequested { code: None, api, .. } = &event {
                if app.state::<AppState>().running.load(Ordering::SeqCst) > 0 {
                    api.prevent_exit();
                }
            }
            #[cfg(all(desktop, not(windows)))]
            if let (tauri::RunEvent::Exit, Some(home)) = (&event, HOME.get()) {
                ended::closed(home);
            }
            // A click on the icon in the Dock, while the game holds a launcher without a window.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { has_visible_windows: false, .. } = event {
                forward(app, "window.linked = false");
            }
        });
}

#[cfg(test)]
mod tests {
    use super::open_to_guests;

    #[test]
    fn guests_only_read_the_shop() {
        assert!(open_to_guests("GET", "/api/launcher/wardrobe"));
        assert!(open_to_guests("GET", "/api/launcher/cosmetics"));
        assert!(open_to_guests("GET", "/api/launcher/quests"));
        assert!(!open_to_guests("POST", "/api/launcher/quests"));
        assert!(!open_to_guests("POST", "/api/launcher/cosmetics"));
        assert!(!open_to_guests("GET", "/api/launcher/cosmetics/buy"));
        assert!(!open_to_guests("POST", "/api/launcher/cosmetics/open"));
        assert!(!open_to_guests("GET", "/api/launcher/voice/friends"));
    }
}
