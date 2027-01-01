use crate::{
    crash::{Crash, Ours},
    net::{self, error, Kind, Report, Result, Stop},
    profiles::{self, Profile},
};
use serde::Deserialize;
use std::{
    cell::Cell,
    fs, io,
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Deserialize, Clone)]
pub struct Server {
    pub id: u64,
    pub edition: String,
    pub host: String,
    pub port: u16,
}
impl Server {
    fn address(&self) -> Result<String> {
        if self.port == 0 || self.host.is_empty() || self.host.len() > 253 {
            return Err("Некорректный адрес сервера".into());
        }
        if let Ok(ip) = self.host.parse::<std::net::Ipv6Addr>() {
            return Ok(format!("[{ip}]:{}", self.port));
        }
        if !self
            .host
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-'))
            || self.host.starts_with(['.', '-'])
        {
            return Err("Некорректный адрес сервера".into());
        }
        Ok(format!("{}:{}", self.host, self.port))
    }
    /// A Java Edition server typed by the player: host, host:port or [IPv6]:port.
    pub fn parse(raw: &str) -> Result<Server> {
        let raw = raw.trim();
        let raw = raw.strip_prefix("minecraft://").unwrap_or(raw);
        let (host, port) = if let Some(rest) = raw.strip_prefix('[') {
            let (host, tail) = rest.split_once(']').ok_or("Некорректный адрес сервера")?;
            (host, tail.strip_prefix(':'))
        } else {
            match raw.rsplit_once(':') {
                Some((host, port)) => (host, Some(port)),
                None => (raw, None),
            }
        };
        let port = match port {
            Some(p) => p.parse::<u16>().map_err(|_| "Некорректный порт сервера")?,
            None => 25565,
        };
        let server = Server {
            id: 0,
            edition: "java".into(),
            host: host.to_ascii_lowercase(),
            port,
        };
        server.address()?;
        Ok(server)
    }
}
// Looks the server up right before the game starts on it; `join=1` lets the
// site count the join in the server's statistics, and `from` tells it what brought the
// player: the list of servers, where a bought place acts, or a page of the site.
pub async fn server(client: &reqwest::Client, id: u64, from: &str) -> Result<Server> {
    #[derive(Deserialize)]
    struct Items {
        items: Vec<Server>,
    }
    let list: Items = net::get(
        client,
        net::site_url(&match from {
            "list" | "page" => format!("/api/launcher/servers?id={id}&join=1&from={from}"),
            _ => format!("/api/launcher/servers?id={id}&join=1"),
        })?,
        None,
    )
    .await?;
    list.items
        .into_iter()
        .find(|s| s.id == id)
        .ok_or("Сервер снят с публикации".into())
}

/// What the site gave the game to prove who joins a world: a token for this nick and
/// the site's session service (internal/app/yggdrasil.go).
#[derive(Deserialize, Clone)]
pub struct GameAuth {
    pub token: String,
    pub session: String,
    pub discovery: String,
}

/// How the game's auth library lets the session service be changed, read from the
/// library itself: games since 26.1 read a directory of services, 1.16 to 1.21 read
/// host names, older ones know only Mojang and get another library (authlib.rs).
#[derive(Debug, PartialEq)]
enum AuthHosts {
    Directory,
    Hosts,
}

fn auth_hosts(jvm: &[String]) -> Option<AuthHosts> {
    use std::io::Read;
    let jar = crate::authlib::jar(jvm)?;
    let mut zip = zip::ZipArchive::new(fs::File::open(jar).ok()?).ok()?;
    let mut hosts = false;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).ok()?;
        if !entry.name().ends_with(".class") || entry.size() > 1 << 20 {
            continue;
        }
        let mut bytes = Vec::new();
        entry.read_to_end(&mut bytes).ok()?;
        let has = |needle: &[u8]| bytes.windows(needle.len()).any(|w| w == needle);
        if has(b"minecraft.api.discovery.host") {
            return Some(AuthHosts::Directory);
        }
        hosts |= has(b"minecraft.api.session.host");
    }
    hosts.then_some(AuthHosts::Hosts)
}

/// The properties that send the game's questions about joining a world to the site:
/// friends with offline accounts get into each other's worlds opened to the network.
/// Everything else (skins, licensed players) stays with Mojang.
fn session_properties(hosts: AuthHosts, auth: &GameAuth) -> Vec<String> {
    match hosts {
        AuthHosts::Directory => vec![format!("-Dminecraft.api.discovery.host={}", auth.discovery)],
        // Each library reads some of these and only uses them when every one it reads is
        // set: 1.16 the first four, 1.21.1 the session and the services, 1.21.9 and later
        // the profiles as well.
        AuthHosts::Hosts => vec![
            "-Dminecraft.api.auth.host=https://authserver.mojang.com".into(),
            "-Dminecraft.api.account.host=https://api.mojang.com".into(),
            format!("-Dminecraft.api.session.host={}", auth.session),
            "-Dminecraft.api.services.host=https://api.minecraftservices.com".into(),
            "-Dminecraft.api.profiles.host=https://api.mojang.com".into(),
        ],
    }
}

/// How long the game and its mods wait for a site that does not answer. They set no limit of
/// their own: before its first server the game asks Mojang for the list of closed ones, and where
/// a provider holds that line «Connecting to the server…» never ended; old mods stop the loading
/// of a modpack in the same way. What the player has set in the profile stays.
fn patient(jvm: &mut Vec<String>) {
    for limit in ["-Dsun.net.client.defaultConnectTimeout=", "-Dsun.net.client.defaultReadTimeout="] {
        if !jvm.iter().any(|a| a.starts_with(limit)) {
            jvm.push(format!("{limit}10000"));
        }
    }
}

/// The launcher's helper inside Java (patience/Patience.java): Java's newer client, which mods of
/// 1.17 and later use, knows no such property and waits for a silent site for good. The helper also
/// keeps the game up to 1.20.4 from hanging at «Connecting to the server…» and a quick join up to
/// 1.19.4 from coming before the game has loaded.
#[cfg(desktop)]
const HELPER: &[u8] = include_bytes!("../resources/mcdev-patience.jar");

/// What brings the helper into the game. An open game holds its file, so every edition of it
/// lies under a name of its own.
#[cfg(desktop)]
fn helper(root: &Path, java: &Path) -> Option<String> {
    use sha2::{Digest, Sha256};
    if crate::crash::java_major(java) < 8 || !takes_helpers(java) {
        return None;
    }
    let sum = hex::encode(Sha256::digest(HELPER));
    let jar = root.join("runtime").join(format!("mcdev-patience-{}.jar", &sum[..8]));
    if fs::read(&jar).ok().as_deref() != Some(HELPER) {
        fs::write(&jar, HELPER).ok()?;
    }
    #[cfg(windows)]
    if !crate::place::readable(&jar) {
        return None;
    }
    Some(format!("-javaagent:{}", jar.display()))
}

/// Whether a Java has the library that lets a helper in: beside the program on Windows, among the
/// others elsewhere, where Java 8 for Linux keeps them by the kind of the processor.
#[cfg(desktop)]
fn takes_helpers(java: &Path) -> bool {
    if cfg!(windows) {
        return java.with_file_name("instrument.dll").is_file();
    }
    let name = if cfg!(target_os = "macos") { "libinstrument.dylib" } else { "libinstrument.so" };
    let Some(lib) = java.parent().and_then(Path::parent).map(|home| home.join("lib")) else { return false };
    lib.join(name).is_file() || lib.join("amd64").join(name).is_file()
}

/// Gives the game the site's token instead of the placeholder of an offline account.
fn set_access_token(args: &mut [String], token: &str) -> bool {
    match args.iter().position(|a| a == "--accessToken") {
        Some(i) if i + 1 < args.len() => {
            args[i + 1] = token.to_owned();
            true
        }
        _ => false,
    }
}

pub fn valid_nick(nick: &str) -> bool {
    (3..=16).contains(&nick.len())
        && nick.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_')
        && !nick.eq_ignore_ascii_case("Guest")
        && !nick.eq_ignore_ascii_case("Player")
}

/// Who plays, where and with what.
pub struct Start<'a> {
    pub profile: &'a str,
    pub nick: &'a str,
    pub server: Option<Server>,
    /// Whose world this address leads into; none for a server.
    pub friend: Option<&'a str>,
    pub auth: Option<GameAuth>,
    pub speed: crate::speed::Speed,
    pub token: Option<&'a str>,
    /// Beside another game with less memory than the pack wants: the player has been asked.
    pub tight: bool,
    /// The record of this start for the site.
    pub going: &'a crate::deeds::Going,
}

/// Tells mcDev Client whose world the game is opened in (Live.java): the site may say it later than the
/// player comes in, and in a home network without the internet never. The name may have any letters, and
/// Java reads its words in the code page of the system.
fn world_of(address: &str, friend: &str) -> String {
    let said = format!("{address} {friend}");
    format!("-Dforum.friend={}", percent_encoding::utf8_percent_encode(&said, percent_encoding::NON_ALPHANUMERIC))
}

/// The Java of a phone comes with the launcher.
fn mobile_java(app: &AppHandle, dir: &Path, game: &str) -> Result<Option<PathBuf>, Stop> {
    #[cfg(target_os = "android")]
    {
        let v = crate::mobile(app, "prepareJava", serde_json::json!({"major": java_of(dir, game)}))?;
        Ok(Some(v["java"].as_str().ok_or("Java недоступна на устройстве")?.into()))
    }
    #[cfg(desktop)]
    {
        let _ = (app, dir, game);
        Ok(None)
    }
}

/// Whether the next start of a profile finds everything in its place.
pub fn is_ready(root: &Path, profile: &str, nick: &str) -> bool {
    let Ok(dir) = profiles::profile_dir(root, profile) else { return false };
    let kept = fs::read(recipe(&dir, nick)).ok().and_then(|b| serde_json::from_slice::<Prepared>(&b).ok());
    kept.is_some_and(|start| intact(&start))
}

/// Brings what the first start of a profile would wait for: the game, its Java and the loader.
/// It ends with an error as soon as the launcher has something else to do, and whoever comes
/// next goes on from there. A Forge of a pack is left to the start itself, for its installer
/// works for a minute and cannot be stopped halfway; the game it needs comes ahead.
pub fn ahead(app: &AppHandle, progress: &dyn Fn(Report), root: &Path, profile: &str, nick: &str) -> Result<(), Stop> {
    let mut p = profiles::read(root, profile)?;
    let dir = profiles::profile_dir(root, &p.id)?;
    let java = mobile_java(app, &dir, &p.game)?;
    let forge = matches!(p.loader.as_str(), "forge" | "neoforge");
    if forge {
        p.loader = "vanilla".into();
    }
    // A start is written down for a nick, and the player may still be choosing one.
    if forge || nick.is_empty() {
        prepare(progress, root, &dir, &p, "Player", java.as_deref(), false)?;
    } else {
        prepared(progress, root, &dir, &p, nick, java.as_deref(), false)?;
    }
    Ok(())
}

/// Whether one more game has room beside those that are open: asked at once, and not after a
/// minute of preparing.
#[cfg(desktop)]
pub fn room(root: &Path, id: &str, tight: bool) -> Result<(), Stop> {
    let dir = profiles::profile_dir(root, id)?;
    let java = java_of(&dir, &profiles::read(root, id)?.game);
    crate::memory::share(root, &dir, crate::memory::Start { java, beside: true, tight, disk: true }).map(drop)
}

/// Opens the game and stays with it to its end. `job` is the launcher's one piece of work: it is
/// given back once the window of the game opens, and taken again to mend a game that fell.
pub fn launch(
    app: &AppHandle,
    root: &Path,
    start: Start,
    job: tokio::sync::OwnedMutexGuard<()>,
    busy: Arc<crate::background::Busy>,
) -> Result<String, Stop> {
    use tauri_plugin_opener::OpenerExt;
    let Start {
        profile: profile_id,
        nick,
        server: s,
        friend,
        auth,
        speed,
        token,
        tight,
        going,
    } = start;
    #[cfg(target_os = "android")]
    let _ = tight;
    let state = app.state::<crate::AppState>();
    let mut job = Some(job);
    let addr = s.as_ref().map(Server::address).transpose()?;
    if let Some(s) = s.as_ref().filter(|s| s.edition == "bedrock") {
        let mut uri = url::Url::parse("minecraft://connect").map_err(error)?;
        uri.query_pairs_mut()
            .append_pair("serverUrl", &s.host)
            .append_pair("serverPort", &s.port.to_string());
        app.opener()
            .open_url(uri.as_str(), None::<&str>)
            .map_err(error)?;
        return Ok("Сервер передан в Minecraft Bedrock".into());
    }
    let profile = profiles::read(root, profile_id)?;
    let p = &profile;
    let dir = profiles::profile_dir(root, &p.id)?;
    #[cfg(target_os = "android")]
    match crate::install::leave_to_computers(&dir, p).as_slice() {
        [] => {}
        off => {
            let names = off.join(", ");
            let text = if off.len() == 1 {
                format!("На телефоне не работает {names}: запускаем без него. Включить обратно можно в «Файлах профиля»")
            } else {
                format!("На телефоне не работают {names}: запускаем без них. Включить обратно можно в «Файлах профиля»")
            };
            let _ = app.emit("told", text);
        }
    }
    #[cfg(target_os = "android")]
    for helper in crate::install::phone_helpers(p, &dir) {
        let events = app.clone();
        let progress = move |report: Report| _ = events.emit("progress", report);
        // Without the network the game starts as it is, and the next start asks again.
        let wanted = [(helper, "")];
        let ask = crate::install::supply(&progress, &state.http, root, &p.id, &wanted, false, token);
        if tauri::async_runtime::block_on(ask).is_ok_and(|came| !came.is_empty()) {
            crate::install::phone_helped(&dir, helper);
        }
    }
    let ours = |address: &str| Some(net::todays(address)).filter(|now| now.strip_prefix(net::SITE).is_some_and(|rest| rest.starts_with('/')));
    let auth = auth.and_then(|a| Some(GameAuth { session: ours(&a.session)?, discovery: ours(&a.discovery)?, ..a }));
    // One more window of a game that is open: its files are in use, so they are taken as they are.
    let shared = state.games.start_of(&p.id);
    // The account, the statuses and the friends stay with the game that was there first.
    let beside = state.games.first_is_open();
    // The game as it was prepared, and the same with what belongs to this start alone: the
    // site's word for the player and the server to join.
    let start = |busy: &crate::background::Busy, check: bool| -> Result<(Arc<Prepared>, Prepared), Stop> {
        // Read anew: a repair may have changed the loader.
        let p = &profiles::read(root, profile_id)?;
        let plain = Arc::new(match &shared {
            Some(open) => open
                .for_player(nick, offline_uuid(root, nick))
                .ok_or("Эта версия Minecraft не умеет открываться вторым окном")?,
            None => {
                let progress = |report: Report| {
                    busy.report(&report);
                    let _ = app.emit("progress", report);
                };
                // Asked anew as well: the mods may have turned out to be for a newer Java.
                prepared(&progress, root, &dir, p, nick, mobile_java(app, &dir, &p.game)?.as_deref(), check)?
            }
        });
        if shared.is_none() {
            crate::wanted::settle(&dir);
            // A start that cannot write the settings goes on with those there are.
            let _ = crate::crash::greet(root, &dir.join(".minecraft"));
            let _ = crate::crash::speak(root, &dir.join(".minecraft"), &p.game);
        }
        let _spoken = crate::tongue::during(&dir.join(".minecraft"));
        let mut start = Prepared::clone(&plain);
        if shared.is_some() {
            own_log(&mut start.jvm, &dir, nick);
        }
        if beside {
            start.jvm.push("-Dforum.beside=true".to_owned());
            // Both would write into the same files of mcDev Client: this window has its own.
            if shared.is_some() {
                start.jvm.push(format!("-Dforum.window={nick}"));
            }
        }
        // A place of the game it does not know is no reason for the skin mod to stop the game.
        start.jvm.push("-Dcustomskinloader.ignorePatchFailure=true".to_owned());
        patient(&mut start.jvm);
        if let Some(auth) = &auth {
            let more = match auth_hosts(&start.jvm) {
                Some(hosts) => Some(session_properties(hosts, auth)),
                None => crate::authlib::redirect(&mut start.jvm, &auth.session, &root.join("runtime").join("authlib")).then(Vec::new),
            };
            if let Some(more) = more {
                if set_access_token(&mut start.args, &auth.token) {
                    start.jvm.extend(more);
                }
            }
        }
        if let (Some(s), Some(addr)) = (&s, &addr) {
            if modern_quickplay(&p.game) {
                start.args.extend(["--quickPlayMultiplayer".to_owned(), addr.clone()]);
            } else {
                start.args.extend(["--server".to_owned(), s.host.clone(), "--port".to_owned(), s.port.to_string()]);
                // The helper keeps the connection until the game is ready for it.
                start.jvm.push(format!("-Dforum.join={addr}"));
                if crate::made_for::numbers(&p.game) >= vec![1, 14, 0] {
                    start.jvm.push("-Dforum.joinLoaded=true".to_owned());
                }
            }
            start.jvm.extend(friend.map(|name| world_of(addr, name)));
        }
        Ok((plain, start))
    };
    let (mut plain, mut ready) = start(&busy, false)?;
    // Android opens the game only over a launcher the player sees, so one that got ready behind
    // another app waits for them; until then the launcher must not fall asleep.
    #[cfg(target_os = "android")]
    let seen = || crate::mobile(app, "gameReady", serde_json::json!({"title": p.name}));
    #[cfg(target_os = "android")]
    seen()?;
    drop(busy);
    // The files of the game are checked and prepared again after some repairs.
    let anew = || start(&crate::background::Busy::start(app, "Проверка файлов игры"), true);
    let mut mended: Vec<String> = Vec::new();
    let mut how = String::new();
    // What stopped this start was not mcDev Client.
    let cleared = |began| crate::client::cleared(&dir, shared.as_ref().map(|_| nick), began);
    // A game that has shown its menu needs no mending any more.
    let well = |story: crate::gamelog::Story| {
        if story.menu {
            crate::aftermath::well(root, &p.id);
        }
    };
    let log_path = dir.join(if shared.is_some() { format!("game-latest-{nick}.log") } else { "game-latest.log".to_owned() });
    // What stopped the game goes to the site's journal, also when the launcher puts it right.
    let note = |crash: &Crash, said: &str, code: Option<i32>, log: &str, how: Option<&str>, beside: String| {
        let whole = format!("{crash:?}");
        let kind = whole.split(['(', '{', ' ']).next().unwrap_or_default();
        if how.is_none() && crate::remedy::insisted(&dir, crash) {
            return going.fell(kind, false);
        }
        let beside = [beside, crate::crash::earlier(&log_path)].join("\n").trim().to_owned();
        let mut fault = crate::faults::Note::new("game", kind, said).of(p).with(log, nick).beside(beside);
        (fault.code, fault.mended) = (code, how.is_some());
        fault.how = how.unwrap_or_default().to_owned();
        fault.detail = whole.clone();
        crate::faults::tell(app, fault);
        going.fell(kind, how.is_some());
    };
    let mods = || crate::remedy::enabled(&dir).len();
    let seat = |process: u32, plain: &Arc<Prepared>, log: &Path| {
        let game = crate::games::Open {
            profile: p.id.clone(),
            nick: nick.to_owned(),
            beside,
            process,
            start: plain.clone(),
            log: log.to_owned(),
            since: std::time::Instant::now(),
            leaves: false,
        };
        crate::games::Seat::take(app, game)
    };
    // What the launcher mends it needs its hands for, and the files of the profile for itself.
    // An install that has begun meanwhile goes on, and the player hears what stopped the game.
    let again = |job: &mut Option<tokio::sync::OwnedMutexGuard<()>>| {
        if job.is_none() && !state.games.holds(&p.id) {
            *job = state.work().ok();
        }
        job.is_some()
    };
    // A fresh run per JVM links a standalone mod heartbeat with the launcher's.
    // It is never a device ID, a credential or part of the cached recipe.
    #[cfg(target_os = "android")]
    {
        let game = dir.join(".minecraft");
        // The game process reads from private storage instead of the size-limited Android intent.
        let plan = dir.join("android-session.json");
        let music = *tauri::Manager::state::<crate::AppState>(app).music.borrow();
        loop {
            let run = hex::encode(rand::random::<[u8; 16]>());
            let (heap, java) = (crate::memory::heap(&dir), java_of(&dir, &p.game));
            let mut jvm = crate::crash::mobile_jvm_args(&ready.jvm);
            jvm.push(format!("-Dforum.gameRun={run}"));
            jvm.extend(crate::memory::diary(&dir, java));
            let launch = serde_json::json!({
                "directory": game, "game": p.game, "major": java,
                "mainClass": ready.class, "jvm": jvm, "args": ready.args,
                "heap": heap,
                "music": music,
                "picture": speed.picture, "full": speed.full,
            });
            profiles::write_json(&plan, &launch)?;
            seen()?;
            let _ = app.emit("progress", Report::from("Minecraft запущен"));
            let alive = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(true));
            crate::confirm_install(app, p.name.clone(), p.game.clone(), alive.clone());
            // The game's own process writes this log; the launcher reads it like on a computer,
            // so friends see the server or the world opened to them. The last session's lines
            // go first, or an old «Started serving on» would open a closed world.
            let _ = fs::write(&log_path, b"");
            let watch = crate::activity::watch(app, log_path.clone());
            let presence = crate::game_presence(app, run, watch.place(), p.resource);
            let started = std::time::Instant::now();
            let began = std::time::SystemTime::now();
            let open = seat(0, &plain, &log_path);
            going.opened(&log_path, mods());
            drop(job.take());
            let played = crate::mobile(app, "playJava", serde_json::json!({"plan":plan}));
            let asked = state.games.leaves(0, nick);
            drop(open);
            alive.store(false, std::sync::atomic::Ordering::Relaxed);
            drop(presence);
            drop(watch);
            let log = crate::crash::tail(&log_path);
            ours_said(app, p, nick, &log);
            let story = crate::gamelog::story(&log_path).over(started.elapsed());
            crate::remedy::ran(&dir, p, story, played.is_ok());
            going.closed(story);
            crate::memory::learn(&dir, heap);
            if asked {
                cleared(began);
                well(story);
                return Ok("Игра закрыта".to_owned());
            }
            // Android's own word about the end of the game, and Java's report of a fall in native code.
            let mut beside = no_class(&log, &ready) + &crate::faults::of_phone(app);
            let fell = crate::crash::native_report(&game, began);
            if !fell.is_empty() {
                beside = format!("{fell}\n{beside}");
            }
            let closed = match played {
                Err(closed) => closed,
                // The player shut the loader's list of errors before the launcher did.
                Ok(_) if log.lines().any(crate::crash::halted) => "Загрузчик не смог загрузить один из модов".to_owned(),
                Ok(_) => {
                    cleared(began);
                    well(story);
                    return Ok("Игра завершена".to_owned());
                }
            };
            // The log of a game that Android has closed ends in the middle of a word.
            let (starved, away) = (closed.contains(crate::crash::STARVED), closed.contains(crate::crash::PUT_AWAY));
            let crash = if starved {
                Crash::NoRoom
            } else if away {
                Crash::Cut { early: false }
            } else { crate::remedy::strangers(&dir, p, crate::crash::diagnose(&log).or_native(&fell))
            };
            let ours = crate::crash::ours(&log);
            if !crate::client::suspect(&crash, ours) || away {
                cleared(began);
            }
            // As on a computer: one more start when the launcher can fix what stopped the game.
            if unplayed(started, &crash) && again(&mut job) {
                if let Some(check) = mend(app, root, p, nick, &dir, (java, heap), &crash, ours, (&log, story), token, &mut mended, &mut how) {
                    note(&crash, &closed, None, &log, Some(&how), beside);
                    if check {
                        (plain, ready) = anew()?;
                    }
                    // The game's process ends a moment after its window closes.
                    std::thread::sleep(Duration::from_secs(2));
                    continue;
                }
            }
            innocent(&dir, &mended);
            let crash = if starved || away { crash } else { crate::remedy::named(&dir, crash, &log) };
            let said = if starved || away || crash == Crash::Unknown && crate::crash::unlinked(&log).is_none() {
                format!("{}.", closed.trim_end_matches('.'))
            } else {
                crash.told(&closed, &log)
            };
            note(&crash, &said, None, &log, None, beside);
            return Err(Stop::from(said).noted().starved(&crash).fallen(&log_path));
        }
    }
    #[cfg(desktop)]
    {
        let game = dir.join(".minecraft");
        let _running = crate::Running::start(app);
        let mut helped = true;
        let mut disk = true;
        let mut way = crate::video::way(root);
        loop {
            // The first game has its memory already; the next one gets what the computer can still give.
            let java = crate::crash::java_major(&ready.java);
            let beside_one = state.games.any();
            // Java has twice fallen before its first word: once more with nothing added to it.
            let bare = mended.iter().filter(|m| m.starts_with("NoWord")).count() > 1;
            let share = crate::memory::share(root, &dir, crate::memory::Start { java, beside: beside_one, tight, disk: disk && !bare })?;
            if share.disk && crate::memory::make_place(root, !beside_one).is_err() {
                disk = false;
                continue;
            }
            let room = crate::memory::note(share);
            #[cfg(windows)]
            crate::speed::prefer_gpu(root, &ready.java, speed.gpu);
            let run = hex::encode(rand::random::<[u8; 16]>());
            // The game hears what plays on the computer for as long as it runs.
            let music = crate::music::open(app);
            // And its player may keep what happens there.
            #[cfg(windows)]
            let clips = crate::film::open(app);
            #[cfg(windows)]
            let clips_flag = clips.as_ref().map(|c| &c.flag);
            #[cfg(not(windows))]
            let clips_flag = None::<&String>;
            let drawn = way.and_then(|way| crate::video::agent(root, &ready.java, way));
            let mut command = std::process::Command::new(&ready.java);
            command
                .current_dir(&game)
                .args(if bare { crate::crash::bare_args(share, &ready.jvm) } else { crate::crash::jvm_args(share, &ready.jvm, crate::crash::Machine::of(&ready.java), speed.smooth) })
                .args((shared.is_none() && !bare).then(|| crate::memory::diary(&dir, java)).unwrap_or_default())
                .args((helped && !bare).then(|| helper(root, &ready.java)).flatten())
                .args(&drawn)
                .arg(format!("-Dforum.gameRun={run}"))
                .args(music.as_ref().map(|m| &m.flag))
                .args(clips_flag)
                .args(crate::crash::NO_WINDOW.iter().filter(|_| matches!(p.loader.as_str(), "fabric" | "quilt")))
                .arg(&ready.class)
                .args(&ready.args);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                command.creation_flags(CREATE_NO_WINDOW | crate::speed::priority_flag(speed));
            }
            #[cfg(target_os = "linux")]
            command.envs(crate::speed::gpu_env(speed)).envs(way.map(crate::video::env).unwrap_or_default());
            let log = net::unheld(|| fs::File::create(&log_path))?;
            command.stdout(log.try_clone()?).stderr(log);
            let started = std::time::Instant::now();
            let began = std::time::SystemTime::now();
            let mut child = match net::unheld(|| command.spawn()) {
                Ok(child) => child,
                // Java is gone or does not start: it is checked and put back once.
                Err(_) if shared.is_none() && !mended.iter().any(|m| m == "java") => {
                    mended.push("java".to_owned());
                    (plain, ready) = anew()?;
                    continue;
                }
                Err(e) => return Err(Stop::from(Crash::BrokenJava.explain(&e.to_string())).fallen(&log_path).because(e)),
            };
            let open = seat(child.id(), &plain, &log_path);
            going.opened(&log_path, mods());
            let opened = if share.disk { "Minecraft запущен, память берётся с диска" } else { "Minecraft запущен" };
            let _ = app.emit("progress", Report::from(way.filter(|_| drawn.is_some()).map_or(opened, crate::video::told)));
            // From here on the launcher is free for other work.
            drop(job.take());
            let alive = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(true));
            crate::confirm_install(app, p.name.clone(), p.game.clone(), alive.clone());
            // Friends see where the player is while the game runs, and the site counts players,
            // not windows.
            let watch = (!beside).then(|| crate::activity::watch(app, log_path.clone()));
            let presence = watch.as_ref().map(|w| crate::game_presence(app, run, w.place(), p.resource));
            let Over { exit, left, least } = until_over(&mut child, &log_path, || crate::crash::fallen_old(&game, &p.game, began))?;
            let asked = state.games.leaves(child.id(), nick);
            drop(open);
            alive.store(false, std::sync::atomic::Ordering::Relaxed);
            drop(presence);
            drop(watch);
            drop(music);
            #[cfg(windows)]
            drop(clips);
            let log = crate::crash::tail(&log_path);
            ours_said(app, p, nick, &log);
            let story = crate::gamelog::story(&log_path).over(started.elapsed());
            crate::remedy::ran(&dir, p, story, exit.success() || left || asked || crate::gamelog::left_well(&log));
            going.closed(story);
            let drew = way.filter(|_| drawn.is_some());
            if crate::video::cardless(drew, &log) {
                crate::video::keep(root, crate::video::next(drew));
            }
            if shared.is_none() {
                crate::memory::learn(&dir, share.heap);
            }
            if asked {
                cleared(began);
                well(story);
                return Ok("Игра закрыта".into());
            }
            if (exit.success() || left || crate::gamelog::left_well(&log)) && !crate::crash::windowless(&log) && !log.lines().any(crate::crash::halted) {
                cleared(began);
                well(story);
                return Ok("Игра завершена".into());
            }
            // A Java that does not take the helper starts the game without it.
            if (helped || drawn.is_some()) && crate::crash::helper_refused(&log) {
                if !helped {
                    way = None;
                }
                helped = false;
                continue;
            }
            // The disk has not taken the memory of the game: it starts with the usual one.
            if share.disk && crate::memory::disk_refused(&log) {
                disk = false;
                continue;
            }
            let fell = crate::crash::native_report(&game, began);
            // A library of macOS that aborts the game leaves only the report of the system.
            #[cfg(target_os = "macos")]
            let fell = if fell.is_empty() && exit.code().is_none() { crate::ended::report_of_game(child.id(), began) } else { fell };
            let code = crate::fall::code(&exit);
            let end = crate::fall::End { code, log: &log, report: &fell, process: child.id(), ran: started.elapsed(), loading: !story.menu, root };
            let mut crash = crate::remedy::strangers(&dir, p, crate::fall::judge(crate::crash::diagnose(&log).or_native(&fell), &end));
            let fell = format!("{room}Least free memory while it ran: {least} MB\n{}{fell}", no_class(&log, &ready));
            // Windows could not load Java's own libraries: a file of it is lost or damaged.
            if matches!(code, Some(-1073741515 | -1073741701 | -1073741511 | -1073741502)) {
                crash = Crash::BrokenJava;
            }
            if crash == Crash::BrokenJava && shared.is_none() && !mended.iter().any(|m| m == "java") && again(&mut job) {
                mended.push("java".to_owned());
                note(&crash, "", code, &log, Some("Возвращаем файлы Java"), fell);
                let _ = app.emit("progress", Report::from("Возвращаем файлы Java"));
                (plain, ready) = anew()?;
                continue;
            }
            if crate::video::stand_in_fell(drew, code, &crash) {
                crash = Crash::Native("d3d12.dll".into());
                // In a world it is not started again by itself: the next start goes the other way.
                crate::video::keep(root, crate::video::next(drew));
            }
            let ours = crate::crash::ours(&log);
            // The driver fell as the game opened its window: the game draws without it from now on.
            let driver = !story.menu && crate::video::fell(&crash);
            if driver || !crate::client::suspect(&crash, ours) {
                cleared(began);
            }
            if driver && shared.is_none() && again(&mut job) {
                let next = crate::video::next(drew);
                if let Some(next) = next.filter(|_| video(app, root, p, &ready.java)) {
                    way = Some(next);
                    crate::video::keep(root, way);
                    note(&crash, "", code, &log, Some(crate::video::told(next)), fell);
                    let _ = app.emit("mending", serde_json::json!({"profile": p.id, "nick": nick}));
                    let _ = app.emit("progress", Report::from(crate::video::told(next)));
                    continue;
                }
                // No way round it has helped: the next start is an ordinary one.
                way = None;
                crate::video::keep(root, None);
            }
            // A game that crashed after a while of play is not started again by itself.
            if unplayed(started, &crash) && shared.is_none() && again(&mut job) {
                if let Some(check) = mend(app, root, p, nick, &dir, (java, share.heap), &crash, ours, (&log, story), token, &mut mended, &mut how) {
                    note(&crash, "", code, &log, Some(&how), fell);
                    if check {
                        (plain, ready) = anew()?;
                    }
                    continue;
                }
            }
            innocent(&dir, &mended);
            let crash = crate::remedy::named(&dir, crash, &log);
            // The number alone: Windows would write «exit code: 1» after «с кодом».
            let told = code.map_or_else(|| exit.to_string(), |c| c.to_string());
            let said = crash.told(&told, &log);
            note(&crash, &said, code, &log, None, fell);
            let stop = Stop::from(said).noted().starved(&crash).fallen(&log_path);
            // A game that has hung may have been short of memory: then the player is offered more.
            let short = if crate::memory::was_tight(&dir) { "game" } else if least < 300 { "busy" } else { "" };
            return Err(if matches!(crash, Crash::Hung { .. }) { Stop { memory: short, ..stop } } else { stop });
        }
    }
}

/// Brings what draws the game without the driver's own OpenGL; false when it could not come.
#[cfg(desktop)]
fn video(app: &AppHandle, root: &Path, p: &Profile, java: &Path) -> bool {
    let busy = crate::background::Busy::start(app, "Загрузка замены видеодрайвера");
    let events = app.clone();
    let progress = move |report: Report| {
        busy.report(&report);
        let _ = events.emit("progress", report);
    };
    let http = &app.state::<crate::AppState>().http;
    let came = tauri::async_runtime::block_on(crate::video::bring(&progress, http, root, java));
    crate::faults::heard(app, "start", Some(p), came).unwrap_or(false)
}

/// How long a pack may load before nothing more is expected of its loader.
#[cfg(desktop)]
const LOADING: std::time::Duration = std::time::Duration::from_secs(1800);

/// How a game has ended.
#[cfg(desktop)]
struct Over {
    exit: std::process::ExitStatus,
    /// The player had left it, and it did not end by itself.
    left: bool,
    /// Megabytes that were free at the worst moment.
    least: u64,
}

/// Waits for the end of the game. One that stands before the loader's list of errors is closed:
/// there is no way on from it, and the launcher puts the mod right or says in plain words what to do.
/// A box about the video driver is pressed away for the same reason, and `fallen` tells of an old game
/// that stands with its report. A game that the player has left and that never ends is ended too: it
/// would hold its memory and the files of the pack.
#[cfg(desktop)]
fn until_over(child: &mut std::process::Child, log: &Path, fallen: impl Fn() -> bool) -> std::io::Result<Over> {
    use crate::front::{self, Window, Work};
    use std::io::{Read, Seek, SeekFrom};
    let started = std::time::Instant::now();
    let (mut offset, mut lines, mut turn) = (0u64, crate::gamelog::Lines::default(), 0u32);
    let mut leaving: Option<Work> = None;
    let mut least = u64::MAX;
    loop {
        if let Some(exit) = child.try_wait()? {
            return Ok(Over { exit, left: false, least });
        }
        std::thread::sleep(Duration::from_millis(300));
        least = least.min(crate::memory::free_memory_mb().unwrap_or(u64::MAX));
        turn += 1;
        if turn % 5 != 0 {
            continue;
        }
        let loading = started.elapsed() < LOADING;
        if loading {
            front::past_driver(child.id());
        }
        // The window stands while the world is being saved.
        if leaving.as_mut().is_some_and(|work| front::window(child.id()) != Window::Answers && work.over()) {
            front::end(child.id());
            let _ = child.kill();
            return Ok(Over { exit: child.wait()?, left: true, least });
        }
        let Ok(mut file) = fs::File::open(log) else { continue };
        let mut fresh = Vec::new();
        if file.seek(SeekFrom::Start(offset)).is_err() || file.take(4 << 20).read_to_end(&mut fresh).is_err() {
            continue;
        }
        offset += fresh.len() as u64;
        let said = lines.feed(&fresh);
        if loading && said.iter().any(|line| crate::crash::halted(line)) || fallen() {
            // The report itself follows its name.
            std::thread::sleep(Duration::from_secs(2));
            // An older Quilt shows its window in a process of its own: it goes with the game.
            front::end(child.id());
            let _ = child.kill();
            return Ok(Over { exit: child.wait()?, left: false, least });
        }
        if leaving.is_some() && front::window(child.id()) == Window::Answers || said.iter().any(|line| crate::gamelog::stopping(line)) {
            leaving = Some(Work::of(child.id()));
        }
    }
}

/// mcDev Client goes on when a part of it fails and says so in the log: the site hears it even
/// when the game itself ended well.
fn ours_said(app: &AppHandle, p: &Profile, nick: &str, log: &str) {
    let Some(entry) = own_fault(log) else { return };
    let said = entry.lines().next().unwrap_or_default().trim_start_matches(OWN_WARNING);
    let near: String = entry.lines().take(80).collect::<Vec<_>>().join("\n");
    crate::faults::tell(app, crate::faults::Note::new("client", "mod", said).of(p).with(&near, nick));
}

const OWN_WARNING: &str = "/WARN]: mcDev Client: ";

/// The first warning of mcDev Client that is about itself. A player without a network, or behind one
/// that lets the site through badly, hears of it from the mod: there is nothing to mend in that.
fn own_fault(log: &str) -> Option<&str> {
    const NETWORK: [&str; 5] = ["java.net.", "java.nio.channels.UnresolvedAddressException", "java.nio.channels.ClosedChannelException", "javax.net.ssl.", "java.util.concurrent.TimeoutException"];
    log.match_indices(OWN_WARNING).map(|(at, _)| &log[at..]).find(|entry| {
        let trace = entry.lines().skip(1).take_while(|line| !line.starts_with('['));
        // The exceptions themselves and not the places they went through.
        let mut thrown = trace.filter(|line| !line.starts_with(['\t', ' '])).map(|line| line.trim_start_matches("Caused by: "));
        !thrown.any(|line| NETWORK.iter().any(|name| line.starts_with(name)))
    })
}

/// Stands before the id of a mod whose version the repair has changed, in the list of what it has tried.
const SWAPPED: &str = "swapped:";

/// A game that stops within this many seconds of its start is mended and started again;
/// a large pack takes minutes to say what it lacks.
const SOON: u64 = 600;

/// Whether the game stopped before it was played. The message of a loader that did not let it
/// begin may have waited for the player much longer than that.
fn unplayed(started: std::time::Instant, crash: &Crash) -> bool {
    started.elapsed().as_secs() < SOON
        || matches!(
            crash,
            Crash::EarlyWindow | Crash::Fullscreen | Crash::MissingMods(_) | Crash::WrongMods(_) | Crash::Duplicates(_) | Crash::Unloaded(_) | Crash::Misfits(_)
        )
}

/// The game stops without the launcher's own mods as well: they come back with the next start. So do
/// the player's mods that were switched off by a guess.
fn innocent(dir: &Path, mended: &[String]) {
    crate::remedy::undo(dir);
    if mended.iter().any(|m| m == "own mod") {
        crate::appearance::come_back(dir);
        crate::client::come_back(dir);
    }
}

/// Puts right what stopped the game right after its start, each thing once, and says
/// whether the game's own files must be prepared again; None when nothing can be done.
#[allow(clippy::too_many_arguments)]
fn mend(
    app: &AppHandle,
    root: &Path,
    p: &Profile,
    nick: &str,
    dir: &Path,
    (java, heap): (u32, u64),
    crash: &Crash,
    ours: Option<Ours>,
    (log, story): (&str, crate::gamelog::Story),
    token: Option<&str>,
    mended: &mut Vec<String>,
    how: &mut String,
) -> Option<bool> {
    // A repair before this one may have changed the loader.
    let fresh = profiles::read(root, &p.id);
    let p = fresh.as_ref().unwrap_or(p);
    let damaged = crate::crash::damaged(log);
    let said = format!("{crash:?} {ours:?}");
    let before = mended.iter().filter(|m| **m == said).count();
    // A new release of a mod may fall as the former one did: then the build goes on without it.
    // A system without memory is asked for the disk's and then for less, twice.
    if mended.iter().filter(|m| !m.starts_with(SWAPPED)).count() >= 8 || before > if *crash == Crash::NoRoom { 2 } else { 1 } {
        return None;
    }
    // Something outside of the game has ended it: there is nothing in the build to mend.
    let outside = match crash {
        Crash::Hung { .. } | Crash::Cut { early: false } => return None,
        Crash::Foreign { .. } if before > 0 => return None,
        Crash::Foreign { .. } | Crash::NoWord => true,
        Crash::Cut { .. } => before == 0,
        _ => false,
    };
    mended.push(said);
    let how = std::cell::RefCell::new(how);
    let show = |text: String| {
        how.borrow_mut().clone_from(&text);
        // The launcher is at work on this game again.
        let _ = app.emit("mending", serde_json::json!({"profile": p.id, "nick": nick}));
        let _ = app.emit("progress", Report::from(text));
    };
    if outside {
        show(if before == 0 { "Игра закрылась не по своей вине — запускаем ещё раз" } else { "Java закрылась до начала игры — запускаем её без добавок лаунчера" }.to_owned());
        return Some(false);
    }
    if before == 0 || *crash == Crash::NoRoom {
        let fix = match crate::memory::mend(root, dir, java, crash, heap) {
            Ok(None) => crate::crash::repair(&dir.join(".minecraft"), crash),
            fix => fix,
        };
        if let Ok(Some(fix)) = fix {
            show(fix.to_owned());
            return Some(false);
        }
    }
    if !mended.iter().any(|m| m == "tidy") {
        if let Ok(Some(fix)) = crate::crash::tidy(&dir.join(".minecraft"), log) {
            mended.push("tidy".to_owned());
            show(fix.to_owned());
            return Some(false);
        }
    }
    // What the launcher has added itself must never stand in the way of the player's game, also when
    // the game says nothing of what stopped it. A damaged file speaks for itself and is put right first.
    let silent = matches!(crash, Crash::Unknown | Crash::Cut { .. } | Crash::Native(_)) && (!damaged || mended.iter().any(|m| m == "files"));
    // The bundled mod adds files of its own to those Forge puts together, and is done with that before the
    // others fall: that it has run says nothing then.
    let added = crate::appearance::never_ran(dir) || crate::crash::disjoint(log);
    let ours = ours.or_else(|| (silent && added).then_some(Ours::Skins));
    let aside = match ours {
        Some(Ours::Skins) if crate::appearance::step_aside(dir) => Some("Мод скинов не подошёл этой сборке — запускаем без него"),
        Some(Ours::Client) if crate::client::step_aside(dir) => Some("mcDev Client не подошёл этой сборке — запускаем без него"),
        _ => None,
    };
    if let Some(aside) = aside {
        mended.push("own mod".to_owned());
        show(aside.to_owned());
        return Some(false);
    }
    let going = crate::faults::Note::new("repair", "", "").of(p);
    let busy = crate::background::Busy::start(app, "Восстановление сборки").waited(app, going);
    let events = app.clone();
    let progress = move |report: Report| {
        busy.report(&report);
        let _ = events.emit("progress", report);
    };
    let http = &app.state::<crate::AppState>().http;
    let lost = matches!(crash, Crash::MissingMods(_));
    let (mut checked, mut whole) = (false, false);
    // Forge names one file of settings at a time.
    let torn = mended.iter().filter(|m| *m == "settings").count() < 3 && crate::remedy::aside(crate::crash::torn_settings(&dir.join(".minecraft"), log));
    // An archive without a manifest went into the profile the player had picked: its mods tell better.
    let astray = || {
        let asked = matches!(crash, Crash::Unknown | Crash::MissingMods(_) | Crash::WrongMods(_) | Crash::Misfits(_) | Crash::Unloaded(_));
        let made = (asked && p.resource != 0 && story == Default::default()).then(|| crate::made_for::of(&dir.join(".minecraft").join("mods"))).flatten();
        made.is_some_and(|(game, loader)| game != p.game || loader != p.loader)
    };
    // A pack names every file it needs: what is gone or damaged comes back as it was.
    if torn && p.resource != 0 || !mended.iter().any(|m| m == "files") && (damaged || lost && p.resource != 0 || astray()) {
        mended.push("files".to_owned());
        show("Проверяем файлы сборки".to_owned());
        let repair = crate::install::repair(&progress, http, root, &p.id, token);
        let done = tauri::async_runtime::block_on(repair);
        // The game's own files come from elsewhere: they are looked through without the site too.
        checked = done.is_ok() || damaged;
        if let Ok(done) = crate::faults::heard(app, "repair", Some(p), done) {
            crate::faults::unseen(app, &done);
            whole = done.unseen.is_none();
        }
    }
    if torn {
        mended.push("settings".to_owned());
        show(format!("Файл настроек мода был повреждён: {} запускаем ещё раз", if whole { "вернули исходный," } else { "мод создаст новый," }));
        return Some(checked);
    }
    // What the site has learned of this fault goes first.
    let rules = tauri::async_runtime::block_on(crate::remedy::rules(&progress, http, p, log, token));
    let aside = before == 0 && crate::remedy::config_aside(dir, &rules);
    // Mods it asks for are brought first. When they do not help or cannot be had, the crash is judged like any other.
    let asked: Vec<(&str, &str)> = rules.iter().flat_map(|rule| &rule.bring).map(|id| (id.as_str(), "")).collect();
    if before == 0 && !asked.is_empty() {
        let came = tauri::async_runtime::block_on(crate::install::supply(&progress, http, root, &p.id, &asked, !lost, token)).unwrap_or_default();
        if !came.is_empty() {
            show(format!("Поставили нужные моды: {}. Запускаем ещё раз", came.join(", ")));
            return Some(checked);
        }
    }
    // The mods to bring, each with the versions that would do, and those to go without, each with the reason.
    let mut wanted: Vec<(String, String)> = Vec::new();
    let mut without: Vec<(String, String)> = Vec::new();
    let mut loader = false;
    for rule in &rules {
        loader |= rule.loader;
        without.extend(rule.off.iter().map(|id| (id.clone(), if rule.why.is_empty() { "с ним игра не запускается".to_owned() } else { rule.why.clone() })));
    }
    // Launchers up to 1.2.3 took whatever beta of Quilt came first in its list.
    loader |= p.loader == "quilt" && p.loader_version.contains('-');
    #[cfg(target_os = "android")]
    without.extend(crate::crash::for_computers(log).into_iter().map(|id| (id, "на телефоне он не работает".to_owned())));
    let known = !without.is_empty();
    let swapped = |id: &str, mended: &[String]| mended.iter().any(|m| m.strip_prefix(SWAPPED) == Some(id));
    // The loader names the mod itself in these; elsewhere it is found by the traces of the crash.
    let guess = !known && !matches!(crash, Crash::MissingMods(_) | Crash::WrongMods(_) | Crash::Misfits(_) | Crash::Unloaded(_));
    // Mods built for a newer Java than the game's own.
    let need = match crash {
        Crash::NewerJava(java) => Some(*java),
        Crash::WrongMods(list) => list.iter().filter(|c| c.id == "java").map(|c| c.range.split(|r: char| !r.is_ascii_digit()).filter_map(|n| n.parse().ok()).max().unwrap_or(21)).max(),
        _ => None,
    };
    if let Some(java) = need.and_then(|need| crate::remedy::raise_java(dir, &p.loader, java_major(&p.game), need)) {
        show(format!("Моды собраны для Java {java}: запускаем игру на ней"));
        return Some(true);
    }
    let refusals = crate::crash::refusals(log);
    let any = String::new;
    let falls = |id: String| (id, "с ним игра останавливается при запуске".to_owned());
    match crash {
        _ if known => {}
        Crash::MissingMods(list) => {
            wanted.extend(list.iter().map(|c| (c.id.clone(), c.range.clone())));
            without.extend(list.iter().map(|c| (c.by.clone(), format!("ему нужен мод «{}», которого нет в каталоге", c.id))));
        }
        Crash::WrongMods(list) => {
            for c in list {
                // The version this repair has chosen asks for more than the build has: it goes again.
                if swapped(&c.by, mended) {
                    without.push((c.by.clone(), "его версии для этой сборки нет".to_owned()));
                    continue;
                }
                // A mod for another loader: its file for the loader of this build takes its place.
                if let Some(other) = c.foreign() {
                    wanted.push((c.by.clone(), any()));
                    without.push((c.by.clone(), format!("он для {other}")));
                    continue;
                }
                match c.id.as_str() {
                    "forge" | "neoforge" | "fabricloader" | "fabric-loader" | "quilt_loader" | "javafml" => loader = true,
                    // A mod for another version of the game: the one for this version replaces it.
                    "minecraft" | "java" => wanted.push((c.by.clone(), any())),
                    // Quilt names it by its title.
                    id => wanted.push((crate::remedy::ids_of(dir, id).pop().unwrap_or_else(|| id.to_owned()), c.range.clone())),
                }
                without.push((c.by.clone(), if c.id == "minecraft" { "он для другой версии Minecraft".to_owned() } else { format!("ему нужна другая версия «{}»", if c.id == "java" { "Java" } else { &c.id }) }));
            }
        }
        Crash::Misfits(list) => {
            for m in list {
                let quarrel = refusals.iter().find(|r| r.refused == m.name);
                // What this repair has changed itself gives way to what was here before it.
                if let Some(r) = quarrel.filter(|r| swapped(&r.by, mended)) {
                    without.push((r.by.clone(), "его новая версия не работает с модами сборки".to_owned()));
                    continue;
                }
                // Another version of it may suit both.
                if let Some(range) = quarrel.map_or(Some(any()), |r| r.instead.clone()).filter(|_| !swapped(&m.name, mended)) {
                    wanted.extend(crate::remedy::ids_of(dir, &m.name).into_iter().map(|id| (id, range.clone())));
                }
                without.push((m.name.clone(), m.why.clone()));
            }
        }
        // None of the mods the game has run with before is what stopped it now.
        _ if crate::remedy::unchanged(dir, p) => {}
        // A newer release of the mod may load where this one does not.
        Crash::Unloaded(list) | Crash::Suspected(list) => {
            let ids = || list.iter().map(|name| crate::crash::bare_id(name).to_owned());
            wanted.extend(ids().map(|id| (id, any())));
            without.extend(ids().map(falls));
        }
        Crash::NewerJava(_) | Crash::Cut { .. } | Crash::Unknown => {
            let ids = crate::remedy::behind(dir, log);
            // The author of a pack has fitted its mods to each other: another version may fall next to them.
            if p.resource == 0 {
                wanted.extend(ids.iter().cloned().map(|id| (id, any())));
            }
            without.extend(ids.into_iter().map(falls));
        }
        _ => {}
    }
    // The world that is open may hold things of the mod: the player decides.
    if story.world && !known {
        (wanted, without) = Default::default();
    }
    if loader && before == 0 {
        show("Обновляем загрузчик модов".to_owned());
        loader = tauri::async_runtime::block_on(crate::install::newer_loader(&progress, http, root, &p.id)).unwrap_or(false);
    } else {
        loader = false;
    }
    if !wanted.is_empty() && before == 0 || loader {
        wanted.sort();
        wanted.dedup_by(|a, b| a.0 == b.0);
        let ask: Vec<(&str, &str)> = wanted.iter().map(|(id, range)| (id.as_str(), range.as_str())).collect();
        let came = tauri::async_runtime::block_on(crate::install::supply(&progress, http, root, &p.id, &ask, !lost, token)).unwrap_or_default();
        if !came.is_empty() || loader {
            if matches!(crash, Crash::Misfits(_) | Crash::Suspected(_) | Crash::Unloaded(_)) {
                mended.extend(came.iter().map(|id| format!("{SWAPPED}{id}")));
            }
            show(match came.is_empty() {
                true => "Обновили загрузчик модов, запускаем ещё раз".to_owned(),
                false => format!("Поставили нужные моды: {}. Запускаем ещё раз", came.join(", ")),
            });
            return Some(checked || loader);
        }
    }
    let told = |text: String| {
        let _ = app.emit("told", format!("«{}». {text}", p.name));
        show(text);
    };
    let mut off = crate::remedy::switch_off(dir, p, &without, guess).unwrap_or_default();
    if off.is_empty() && matches!(crash, Crash::Misfits(_)) {
        // The refused mod is one that many need: then it is the other of the two that goes.
        let others: Vec<(String, String)> = refusals.iter().map(|r| (r.by.clone(), format!("не работает вместе с «{}»", r.refused))).collect();
        off = crate::remedy::switch_off(dir, p, &others, guess).unwrap_or_default();
    }
    if !off.is_empty() {
        let names: Vec<String> = off.iter().take(4).map(|o| format!("{} ({})", o.name, o.why)).collect();
        told(format!("Запускаем без {}. Вернуть можно в «Файлах профиля»", names.join(", ")));
        return Some(checked);
    }
    if !story.world && matches!(crash, Crash::Unknown | Crash::Cut { .. } | Crash::Native(_) | Crash::Suspected(_) | Crash::Unloaded(_) | Crash::NewerJava(_)) {
        // A fall in native code may come by chance: the same start is tried before the mods are blamed.
        if before == 0 && matches!(crash, Crash::Native(_)) && crate::remedy::may_go_back(dir, p) {
            show("Запускаем ещё раз".to_owned());
            return Some(checked);
        }
        if let Some(back) = tauri::async_runtime::block_on(crate::remedy::go_back(&progress, http, root, p, token)) {
            told(back);
            return Some(checked);
        }
    }
    if aside {
        show("Вернули настройки мода к исходным, запускаем ещё раз".to_owned());
        return Some(checked);
    }
    if checked {
        show("Файлы проверены, запускаем ещё раз".to_owned());
    }
    checked.then_some(true)
}

#[derive(serde::Serialize, Deserialize, Clone, Default)]
pub struct Prepared {
    java: PathBuf,
    jvm: Vec<String>,
    class: String,
    args: Vec<String>,
}

impl Prepared {
    /// The same game for another player; None where it does not take the name as a word of its own.
    fn for_player(&self, nick: &str, id: uuid::Uuid) -> Option<Prepared> {
        let mut args = self.args.clone();
        let mut name = |key: &str, value: String| {
            let at = args.iter().position(|a| a == key)?;
            *args.get_mut(at + 1)? = value;
            Some(())
        };
        name("--username", nick.to_owned())?;
        // Versions before 1.7.6 know players by their names alone.
        let _ = name("--uuid", id.simple().to_string());
        Some(Prepared { args, ..self.clone() })
    }
}

/// Two games would write one log and cut each other's lines: the second keeps its own in a folder
/// with the name of its player.
fn own_log(jvm: &mut [String], dir: &Path, nick: &str) {
    const KEY: &str = "-Dlog4j.configurationFile=";
    for arg in jvm {
        let Some(config) = arg.strip_prefix(KEY) else { continue };
        let Ok(text) = fs::read_to_string(config) else { continue };
        let own = dir.join(format!("log-{nick}.xml"));
        if fs::write(&own, text.replace("\"logs/", &format!("\"logs/{nick}/"))).is_ok() {
            *arg = format!("{KEY}{}", own.display());
        }
    }
}

/// The game prepared for a nick is kept beside its profile.
fn recipe(dir: &Path, nick: &str) -> PathBuf {
    dir.join(format!("offline-{nick}.json"))
}

/// Takes back the prepared starts of a profile: the next one checks every file of the
/// game. The rest of each stays, for it holds the id the player's worlds know them by.
pub fn forget_starts(dir: &Path) -> Result<(), Stop> {
    for entry in fs::read_dir(dir)?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if !name.starts_with("offline-") || !name.ends_with(".json") {
            continue;
        }
        // One that does not read is prepared anew as it is.
        let bytes = net::unheld(|| fs::read(entry.path())).unwrap_or_default();
        if let Ok(mut start) = serde_json::from_slice::<Prepared>(&bytes) {
            start.java = PathBuf::new();
            profiles::write_json(&entry.path(), &start)?;
        }
    }
    Ok(())
}

/// The files Java reads the game from: the class path and the module path.
fn class_path(jvm: &[String]) -> Vec<&Path> {
    let separator = if cfg!(windows) { ';' } else { ':' };
    jvm.windows(2)
        .filter(|pair| matches!(pair[0].as_str(), "-cp" | "-classpath" | "--class-path" | "-p" | "--module-path"))
        .flat_map(|pair| pair[1].split(separator))
        .filter(|file| !file.is_empty())
        .map(Path::new)
        .collect()
}

/// Whether every file of a Java the launcher has put in place is there in its full size, by the
/// list that lies beside its folder. Without one of them Java says «could not find java.dll» or
/// closes without a word, and a look at four hundred files takes some milliseconds.
fn java_whole(java: &Path) -> bool {
    #[derive(Deserialize)]
    struct List {
        files: std::collections::HashMap<String, Entry>,
    }
    #[derive(Deserialize)]
    struct Entry {
        downloads: Option<Downloads>,
    }
    #[derive(Deserialize)]
    struct Downloads {
        raw: Raw,
    }
    #[derive(Deserialize)]
    struct Raw {
        size: u64,
    }
    let Some(home) = java.parent().and_then(Path::parent) else { return false };
    // Java for macOS lies in a bundle inside its folder.
    let home = home.ancestors().find(|dir| dir.ends_with("jre.bundle")).and_then(Path::parent).unwrap_or(home);
    let Ok(list) = net::unheld(|| fs::read(home.with_extension("json"))) else { return false };
    serde_json::from_slice::<List>(&list).is_ok_and(|list| {
        let java = java.strip_prefix(home).ok().map(|p| p.to_string_lossy().replace('\\', "/"));
        java.is_some_and(|java| list.files.contains_key(&java))
            && list.files.iter().all(|(name, entry)| {
                entry.downloads.as_ref().is_none_or(|d| fs::metadata(home.join(name)).is_ok_and(|m| m.len() == d.raw.size))
            })
    })
}

/// Whether everything a prepared start names is still there: an antivirus, a cleaner or
/// the player may have taken a part of it away.
fn intact(start: &Prepared) -> bool {
    // On a phone Java and the native libraries come with the launcher itself.
    present(start) && (cfg!(target_os = "android") || java_whole(&start.java))
}

/// The same without a look into Java's own files, which a Java of another program has no list of.
fn present(start: &Prepared) -> bool {
    if start.java.as_os_str().is_empty() || !class_path(&start.jvm).iter().all(|f| f.exists()) {
        return false;
    }
    cfg!(target_os = "android")
        || start.java.is_file()
            && start
                .jvm
                .iter()
                .filter_map(|arg| arg.strip_prefix("-Djava.library.path="))
                .all(|natives| Path::new(natives).is_dir())
}

/// Whether a jar reads to its end with every part as it was packed.
fn whole(jar: &Path) -> bool {
    let read = || -> io::Result<bool> {
        let mut zip = match zip::ZipArchive::new(io::BufReader::new(net::unheld(|| fs::File::open(jar))?)) {
            Ok(zip) => zip,
            Err(_) => return Ok(false),
        };
        for i in 0..zip.len() {
            match zip.by_index(i) {
                Ok(mut entry) => drop(io::copy(&mut entry, &mut io::sink())?),
                // A way of packing this reader does not know says nothing about the jar.
                Err(zip::result::ZipError::UnsupportedArchive(_)) => {}
                Err(_) => return Ok(false),
            }
        }
        Ok(true)
    };
    read().unwrap_or(false)
}

/// Whether the jars that a Forge or NeoForge installer built on this computer are whole.
/// Nobody publishes their sums, so the usual check passes over them.
fn loader_whole(runtime: &Path, game: &str, version: &str) -> bool {
    let net = runtime.join("libraries").join("net");
    let entries = |dir: &Path| -> Vec<PathBuf> { fs::read_dir(dir).into_iter().flatten().flatten().map(|e| e.path()).collect() };
    let of_game = |dir: &PathBuf| {
        let name = dir.file_name().unwrap_or_default().to_string_lossy().into_owned();
        name.strip_prefix(game).is_some_and(|rest| rest.is_empty() || rest.starts_with('-'))
    };
    let mut made: Vec<PathBuf> = entries(&net.join("minecraft").join("client")).into_iter().filter(of_game).collect();
    for path in ["minecraftforge/forge", "neoforged/neoforge", "neoforged/forge", "neoforged/minecraft-client-patched"] {
        made.push(net.join(path).join(version));
    }
    made.iter()
        .flat_map(|dir| entries(dir))
        .filter(|file| file.extension().is_some_and(|x| x == "jar"))
        .all(|jar| whole(&jar))
}

/// The start of a profile for a nick: the one prepared before while it is whole, or a new
/// one. `check` compares every file of the game with its sum.
#[allow(clippy::too_many_arguments)]
fn prepared(
    progress: &dyn Fn(Report),
    root: &Path,
    dir: &Path,
    p: &Profile,
    nick: &str,
    mobile_java: Option<&Path>,
    check: bool,
) -> Result<Prepared, Stop> {
    let recipe = recipe(dir, nick);
    let before = fs::read(&recipe).ok();
    let kept = before.as_deref().and_then(|b| serde_json::from_slice::<Prepared>(b).ok());
    if let Some(start) = kept.as_ref().filter(|start| !check && intact(start)) {
        return Ok(start.clone());
    }
    // Launchers up to 1.1.0 took a suitable Java of the system. It serves until our own is there:
    // a player without a network must not lose the game they had yesterday.
    let borrowed = kept.filter(|start| !check && !start.java.starts_with(root.join("runtime").join("jvm")) && present(start));
    progress("Подготовка Minecraft и Java".into());
    let game = match prepare(
        progress,
        root,
        dir,
        p,
        nick,
        mobile_java,
        // A start that is not whole any more lost something: the rest is looked over too.
        check || before.is_some() && borrowed.is_none(),
    ) {
        Ok(game) => game,
        Err(stop) => return borrowed.ok_or(stop),
    };
    let start = Prepared {
        java: game.jvm_file,
        jvm: game.jvm_args,
        class: game.main_class,
        args: game.game_args,
    };
    // Only a shortcut for the next start: the game runs without it.
    let _ = profiles::write_json(&recipe, &start);
    Ok(start)
}

/// One pass of preparing the game: `check` compares every file with its sum, `anew` also
/// installs the loader from the start.
#[derive(Clone, Copy)]
struct Pass {
    check: bool,
    anew: bool,
}

/// What stopped a pass, and what may help.
#[derive(Debug)]
enum Trouble {
    /// A dropped connection, a busy host, a held file: the same again a little later.
    Wait(Stop),
    /// Something that came or lay on the disk is not what it should be.
    Broken(Stop),
    /// Only the player can change it.
    Final(Stop),
}

fn disk_trouble(e: &io::Error) -> Trouble {
    let e = match e.raw_os_error() {
        Some(code) => io::Error::from_raw_os_error(code),
        None => io::Error::new(e.kind(), e.to_string()),
    };
    let known = matches!(
        e.kind(),
        io::ErrorKind::StorageFull | io::ErrorKind::QuotaExceeded | io::ErrorKind::PermissionDenied
    );
    match Stop::from(e) {
        stop if stop.passes() => Trouble::Wait(stop),
        stop if known => Trouble::Final(stop),
        stop => Trouble::Broken(stop),
    }
}

/// The same with the file it was about, for the site's journal: its name and its folder, for the way
/// to them holds the name of the computer's owner.
fn about(trouble: Trouble, file: &Path) -> Trouble {
    let mut names: Vec<_> = file.iter().rev().take(2).map(|part| part.to_string_lossy()).collect();
    names.reverse();
    let add = |stop: Stop| {
        let detail = format!("{} · {}", stop.detail, names.join("/"));
        stop.because(detail)
    };
    match trouble {
        Trouble::Wait(stop) => Trouble::Wait(add(stop)),
        Trouble::Broken(stop) => Trouble::Broken(add(stop)),
        Trouble::Final(stop) => Trouble::Final(add(stop)),
    }
}

fn file_trouble(file: &portablemc::download::EntryError) -> Trouble {
    use portablemc::download::EntryErrorKind;
    let name = file.file().file_name().and_then(|n| n.to_str()).unwrap_or("Minecraft");
    let stop = |kind, reason: &str| Stop::new(kind, format!("Не удалось загрузить {name} ({reason})"));
    match file.kind() {
        EntryErrorKind::InvalidSize | EntryErrorKind::InvalidSha1 => {
            Trouble::Broken(stop(Kind::Busy, "файл не прошёл проверку"))
        }
        EntryErrorKind::InvalidStatus(code) if matches!(code, 403 | 408 | 425 | 429 | 451 | 500..=599) => {
            Trouble::Wait(stop(Kind::Busy, &format!("HTTP {code}")))
        }
        EntryErrorKind::InvalidStatus(code) => Trouble::Final(stop(Kind::Unavailable, &format!("HTTP {code}"))),
        EntryErrorKind::Internal(inner) => match inner.downcast_ref::<io::Error>() {
            Some(e) => about(disk_trouble(e), file.file()),
            None => Trouble::Wait(stop(Kind::Offline, "нет связи")),
        },
    }
}

/// The installer of a loader runs programs of its own, and only their words tell what
/// went wrong.
fn program_trouble(said: &str) -> Trouble {
    if ["java.net.", "javax.net.ssl", "UnknownHostException", "Connection reset", "timed out"]
        .iter()
        .any(|w| said.contains(w))
    {
        return Trouble::Wait(Stop::new(Kind::Offline, "Установщик загрузчика не дождался ответа сервера").saying(said));
    }
    let mut lines = said.lines().rev().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with("at "));
    // A program without an error of Java's kind has still said something before it stopped.
    let line = lines.clone().find(|l| l.contains("Exception") || l.contains("Error")).or_else(|| lines.next());
    let line: String = line.unwrap_or("он не сказал ни слова").chars().take(160).collect();
    Trouble::Broken(Stop::new(Kind::Final, format!("Установщик загрузчика остановился: {line}")).saying(said))
}

/// The common errors of the installer in words for the player.
fn plain(e: &(dyn std::error::Error + 'static)) -> Option<String> {
    use portablemc::{base, fabric};
    match e.downcast_ref() {
        Some(fabric::Error::GameVersionNotFound { game_version }) => {
            return Some(format!("Загрузчик не поддерживает Minecraft {game_version}"));
        }
        Some(fabric::Error::LoaderVersionNotFound { game_version, loader_version }) => {
            return Some(format!("Загрузчика {loader_version} нет для Minecraft {game_version}"));
        }
        _ => {}
    }
    match e.downcast_ref() {
        Some(base::Error::VersionNotFound { version }) => Some(format!("Версии Minecraft {version} нет в списке игры")),
        Some(base::Error::RosettaNotFound {}) => Some(
            "Эта версия Minecraft сделана для процессоров Intel, и Mac запускает её через Rosetta. Откройте «Терминал», выполните команду softwareupdate --install-rosetta и повторите запуск"
                .into(),
        ),
        Some(base::Error::JvmNotFound { major_version }) => Some(format!("Для этой системы нет Java {major_version}")),
        _ => None,
    }
}

fn trouble(err: &(dyn std::error::Error + 'static)) -> Trouble {
    use portablemc::{base, forge};
    let mut cause = Some(err);
    let mut place = None;
    while let Some(e) = cause {
        if let Some(base::Error::Internal { origin, .. }) = e.downcast_ref() {
            place = Some(Path::new(&**origin));
        }
        if let Some(base::Error::Download { batch }) = e.downcast_ref() {
            // A file is given up only when no other is still on its way.
            let mut found = None;
            for file in batch.iter_errors() {
                match (file_trouble(file), &found) {
                    (wait @ Trouble::Wait(_), _) => return wait,
                    (broken @ Trouble::Broken(_), None | Some(Trouble::Final(_))) => found = Some(broken),
                    (last, None) => found = Some(last),
                    _ => {}
                }
            }
            if let Some(found) = found {
                return found;
            }
        }
        if let Some(forge::Error::InstallerProcessorFailed { output, .. }) = e.downcast_ref() {
            let said = [&output.stdout[..], &output.stderr[..]].concat();
            return program_trouble(&String::from_utf8_lossy(&said));
        }
        if let Some(e) = e.downcast_ref::<io::Error>() {
            return match place {
                Some(file) => about(disk_trouble(e), file),
                None => disk_trouble(e),
            };
        }
        if portablemc::download::is_connection_error(e) {
            return Trouble::Wait(Stop::new(Kind::Offline, "Нет связи с серверами Minecraft"));
        }
        // The host of Forge at times denies for minutes the very files it has.
        if let Some(forge::Error::InstallerNotFound { version }) = e.downcast_ref() {
            let said = format!("Сервер загрузчика не отдал установщик версии {version}. Повторите через несколько минут, а если не поможет, выберите другую версию загрузчика.");
            return Trouble::Wait(Stop::new(Kind::Unavailable, said));
        }
        if let Some(said) = plain(e) {
            return Trouble::Broken(said.into());
        }
        cause = e.source();
    }
    Trouble::Broken(format!("Не удалось подготовить Minecraft: {err}").into())
}

/// Prepares the game until it is whole. A dropped connection, a busy host or a held file
/// is waited out, and the count starts anew with every pass that got further; `quiet` is how
/// long none may; a file that its host denies is asked for during half a minute. Something broken gets two more passes, where every file is checked by its sum
/// and the site is asked first: a provider may answer in place of the game's own hosts.
fn install_game<T, E: std::error::Error + 'static>(
    progress: &dyn Fn(Report),
    arrived: &Cell<bool>,
    check: bool,
    quiet: Duration,
    mut install: impl FnMut(Pass) -> std::result::Result<T, E>,
) -> Result<T, Stop> {
    const PAUSES: [u64; 10] = [1, 2, 4, 8, 15, 20, 30, 30, 30, 30];
    let mut pass = Pass { check, anew: false };
    let (mut waited, mut broken) = (0, 0);
    let mut heard = std::time::Instant::now();
    let mut passes = 0;
    let done = loop {
        let err = match install(pass) {
            Ok(game) => break Ok(game),
            Err(err) => err,
        };
        passes += 1;
        if arrived.take() {
            waited = 0;
            heard = std::time::Instant::now();
        }
        match trouble(&err) {
            Trouble::Final(stop) | Trouble::Wait(stop) | Trouble::Broken(stop) if portablemc::download::stopped() => break Err(stop),
            Trouble::Final(stop) => break Err(stop),
            Trouble::Wait(stop) => {
                let denied = stop.kind == Kind::Unavailable;
                let Some(&pause) = PAUSES.get(waited).filter(|_| passes < 200 && heard.elapsed() < quiet && !(denied && waited > 4)) else {
                    break Err(stop);
                };
                waited += 1;
                progress(match stop.kind {
                    Kind::Held => "Файл игры занят другой программой, ждём".into(),
                    Kind::Unavailable => "Сервер загрузчика не отдаёт установщик, ждём".into(),
                    _ => "Связь с серверами Minecraft прервалась, ждём".into(),
                });
                let until = std::time::Instant::now() + Duration::from_secs(pause);
                while std::time::Instant::now() < until && !portablemc::download::stopped() {
                    std::thread::sleep(Duration::from_millis(50));
                }
            }
            Trouble::Broken(stop) => {
                if broken == 2 {
                    break Err(stop);
                }
                broken += 1;
                portablemc::download::set_mirror_first(true);
                pass = Pass { check: true, anew: true };
                progress("Проверяем файлы игры и скачиваем повреждённые заново".into());
            }
        }
    };
    portablemc::download::set_mirror_first(false);
    done
}

/// NeoForge began on 1.20.1 as a copy of Forge and named those releases after the game,
/// all but one; packs leave the game's number out.
fn neoforge_name(game: &str, version: &str) -> String {
    if game == "1.20.1" && version != "47.1.82" && !version.starts_with("1.20.1-") {
        format!("1.20.1-{version}")
    } else {
        version.to_owned()
    }
}

/// Builds of Forge whose file has a tail after the number: 1.8.9-11.15.1.2318-1.8.9. Packs and
/// the lists of loaders name the number alone, and there is no installer under that name.
/// Taken from the whole list of the repository; these versions get no new builds.
const FORGE_TAILS: [(&str, u16, u16, &str); 22] = [
    ("1.7.2", 1154, 1161, "mc172"),
    ("1.7.10", 1210, 1216, "new"),
    ("1.7.10", 1300, 1388, "1.7.10"),
    ("1.7.10", 1389, 1395, "1710ls"),
    ("1.7.10", 1399, 1400, "1.7.10"),
    ("1.7.10", 1401, 1401, "1710ls"),
    ("1.7.10", 1403, 1614, "1.7.10"),
    ("1.8", 1237, 1295, "1.8"),
    ("1.8.8", 1575, 1654, "1.8.8"),
    ("1.8.9", 1890, 2318, "1.8.9"),
    ("1.9", 1766, 1885, "1.9"),
    ("1.9", 1938, 1938, "1.9.0"),
    ("1.9.4", 1908, 1918, "1.9.4"),
    ("1.9.4", 1919, 1919, "EHUnit"),
    ("1.9.4", 1920, 1936, "1.9.4"),
    ("1.9.4", 1974, 1974, "1.9.4"),
    ("1.9.4", 2317, 2317, "1.9.4"),
    ("1.10", 1981, 2000, "1.10.0"),
    ("1.10.2", 2001, 2007, "1.10.0"),
    ("1.11", 2126, 2129, "1.11.x"),
    ("1.11.2", 2245, 2245, "3630"),
    ("1.12.2", 2720, 2720, "4627"),
];

/// The name of a Forge build in its repository.
fn forge_name(game: &str, version: &str) -> String {
    let build = version.rsplit('.').next().and_then(|n| n.parse::<u16>().ok());
    let tail = build.and_then(|n| FORGE_TAILS.iter().find(|(g, from, to, _)| *g == game && (*from..=*to).contains(&n)));
    match tail {
        Some((.., tail)) => format!("{game}-{version}-{tail}"),
        None => format!("{game}-{version}"),
    }
}

/// The Java a profile runs on: that of the game, or a newer one its mods are built for.
pub(crate) fn java_of(dir: &Path, game: &str) -> u32 {
    crate::remedy::java(dir).unwrap_or_default().max(java_major(game))
}

/// The Java a version of the game is made for.
fn java_major(game: &str) -> u32 {
    // Weekly snapshots are named by year and week: 24w14a needs what 1.20.5 needs.
    let b = game.as_bytes();
    if b.len() >= 6 && b[2] == b'w' && [b[0], b[1], b[3], b[4]].iter().all(u8::is_ascii_digit) {
        let year = u32::from(b[0] - b'0') * 10 + u32::from(b[1] - b'0');
        let week = u32::from(b[3] - b'0') * 10 + u32::from(b[4] - b'0');
        return match (year, week) {
            (26.., _) => 25,
            (25, _) | (24, 14..) => 21,
            (22..=24, _) | (21, 19..) => 17,
            _ => 8,
        };
    }
    // Pre-releases and release candidates need what their release needs.
    let release = game.split(['-', ' ']).next().unwrap_or(game);
    let parts: Vec<_> = release
        .split('.')
        .map(|part| part.parse::<u32>().unwrap_or_default())
        .collect();
    match parts.as_slice() {
        [year, ..] if *year >= 25 => 25,
        [1, minor, ..] if *minor >= 21 => 21,
        [1, 20, patch, ..] if *patch >= 5 => 21,
        [1, minor, ..] if *minor >= 17 => 17,
        _ => 8,
    }
}

fn modern_quickplay(game: &str) -> bool {
    let mut parts = game.split('.');
    let major = parts
        .next()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0);
    major > 1
        || (major == 1
            && parts
                .next()
                .and_then(|s| s.parse::<u32>().ok())
                .unwrap_or(0)
                >= 20)
}
fn offline_uuid(root: &Path, nick: &str) -> uuid::Uuid {
    let digest = md5::compute(format!("OfflinePlayer:{nick}")).0;
    let id = uuid::Uuid::from_bytes(digest);
    // Previous builds set RFC version bits. Keep that identity for players with existing worlds.
    let previous = uuid::Builder::from_bytes(digest)
        .with_variant(uuid::Variant::RFC4122)
        .with_version(uuid::Version::Md5)
        .into_uuid();
    let written = [previous.simple().to_string(), previous.to_string()];
    for p in profiles::list(root).unwrap_or_default() {
        // Read as text: a start cut short by a power cut still tells the player's id.
        let Ok(start) = fs::read(recipe(&root.join("profiles").join(p.id), nick)) else {
            continue;
        };
        let start = String::from_utf8_lossy(&start);
        if written.iter().any(|id| start.contains(id)) {
            return previous;
        }
    }
    id
}

fn prepare(
    progress: &dyn Fn(Report),
    root: &Path,
    dir: &Path,
    p: &Profile,
    nick: &str,
    mobile_java: Option<&Path>,
    check: bool,
) -> Result<portablemc::base::Game, Stop> {
    use portablemc::{base, fabric, forge, moj};
    struct Progress<'a> {
        emit: &'a dyn Fn(Report),
        // Set by every byte of the files and by every step that was not reached before: a slow
        // connection is not a lost one. The small lists are read again on each pass and say nothing.
        arrived: &'a Cell<bool>,
        reached: Vec<String>,
        // What the next download batch is for, and the step of the loader install.
        phase: String,
        step: Option<[u64; 2]>,
        last: Option<std::time::Instant>,
    }
    impl Progress<'_> {
        fn say(&mut self, text: String) {
            if !self.reached.contains(&text) {
                self.reached.push(text.clone());
                self.arrived.set(true);
            }
            self.phase = text.clone();
            self.step = None;
            (self.emit)(text.into());
        }
    }
    impl base::Handler for Progress<'_> {
        fn on_event(&mut self, event: base::Event<'_>) {
            match event {
                base::Event::LoadLibraries => self.say("Проверка библиотек".into()),
                base::Event::LoadAssets { .. } => self.say("Проверка ресурсов Minecraft".into()),
                base::Event::LoadJvm { major_version } => {
                    self.say(format!("Проверка Java {major_version}"))
                }
                base::Event::DownloadResources { .. } => self.phase = "Файлы игры".into(),
                base::Event::DownloadedResources => self.say("Распаковка файлов игры".into()),
                // Single small files (version descriptions) are not worth a bar.
                base::Event::DownloadProgress {
                    count,
                    total_count,
                    size,
                    total_size,
                } if total_count > 1 || total_size >= 2 << 20 => {
                    if size > 0 {
                        self.arrived.set(true);
                    }
                    let end = count == total_count;
                    if !end
                        && self.last.is_some_and(|t| {
                            t.elapsed() < std::time::Duration::from_millis(250)
                        })
                    {
                        return;
                    }
                    self.last = Some(std::time::Instant::now());
                    (self.emit)(Report {
                        text: self.phase.clone(),
                        done: Some(u64::from(size.min(total_size))).filter(|_| total_size > 0),
                        total: Some(u64::from(total_size)).filter(|&t| t > 0),
                        files: (total_count > 1)
                            .then_some([u64::from(count), u64::from(total_count)]),
                        step: self.step,
                    })
                }
                _ => {}
            }
        }
    }
    impl moj::Handler for Progress<'_> {
        fn on_event(&mut self, event: moj::Event) {
            match event {
                moj::Event::Base(e) => base::Handler::on_event(self, e),
                moj::Event::FetchVersion { version } => {
                    self.say(format!("Описание версии {version}"))
                }
                _ => {}
            }
        }
    }
    impl forge::Handler for Progress<'_> {
        fn on_event(&mut self, event: forge::Event) {
            match event {
                forge::Event::Mojang(e) => moj::Handler::on_event(self, e),
                forge::Event::FetchInstaller { version } => {
                    self.say(format!("Загрузка установщика · {version}"))
                }
                forge::Event::InstallingGame => {
                    self.say("Minecraft для установщика загрузчика".into())
                }
                forge::Event::FetchInstallerLibraries => {
                    self.say("Библиотеки установщика".into())
                }
                forge::Event::RunInstallerProcessor { index, count, .. } => {
                    let step = [index as u64 + 1, count as u64];
                    self.phase = "Установка загрузчика".into();
                    self.step = Some(step);
                    (self.emit)(Report {
                        text: self.phase.clone(),
                        step: Some(step),
                        ..Default::default()
                    });
                }
                forge::Event::Installed => self.say("Загрузчик установлен".into()),
                _ => {}
            }
        }
    }
    impl fabric::Handler for Progress<'_> {
        fn on_event(&mut self, event: fabric::Event) {
            if let fabric::Event::Mojang(e) = event {
                moj::Handler::on_event(self, e);
            }
        }
    }
    let id = offline_uuid(root, nick);
    let configure = |moj: &mut moj::Installer| {
        moj.set_auth_offline(id, nick);
        // The game comes with a Java of its own. One of the system may be for 32 bits and hold no
        // more than a gigabyte, half removed, or belong to another launcher that changes it.
        moj.base_mut()
            .set_jvm_policy(match mobile_java {
                Some(java) => base::JvmPolicy::Static(java.to_path_buf()),
                None => base::JvmPolicy::MojangThenSystem,
            })
            .set_jvm_major(crate::remedy::java(dir))
            .set_main_dir(root.join("runtime"))
            .set_mc_dir(dir.join(".minecraft"))
            .set_launcher_name("mcLauncher");
    };
    let harden = |moj: &mut moj::Installer, check: bool| {
        moj.base_mut()
            .set_strict_assets_check(check)
            .set_strict_libraries_check(check)
            .set_strict_jvm_check(check);
    };
    let arrived = Cell::new(false);
    let mut handler = Progress {
        emit: progress,
        arrived: &arrived,
        reached: Vec::new(),
        phase: "Файлы игры".into(),
        step: None,
        last: None,
    };
    // The description of the loader stays on the disk: without it the loader is installed from the start.
    let described = match p.loader.as_str() {
        "forge" => Some(format!("forge-{}", forge_name(&p.game, &p.loader_version))),
        "neoforge" => Some(format!("neoforge-{}", neoforge_name(&p.game, &p.loader_version))),
        "fabric" | "quilt" => Some(format!("{}-{}-{}", p.loader, p.game, p.loader_version)),
        _ => None,
    }
    .map(|name| root.join("runtime").join("versions").join(name));
    let forget = || described.as_ref().is_some_and(|dir| net::unheld(|| fs::remove_dir_all(dir)).is_ok());
    let mut install = |check: bool| match p.loader.as_str() {
        "vanilla" => {
            let mut i = moj::Installer::new(p.game.clone());
            configure(&mut i);
            install_game(progress, &arrived, check, crate::net::QUIET, |pass| {
                harden(&mut i, pass.check);
                i.install(&mut handler)
            })
        }
        "fabric" | "quilt" => {
            let loader = if p.loader == "fabric" {
                fabric::Loader::Fabric
            } else {
                fabric::Loader::Quilt
            };
            let mut i = fabric::Installer::new(loader, p.game.clone(), p.loader_version.clone());
            configure(i.mojang_mut());
            install_game(progress, &arrived, check, crate::net::QUIET, |pass| {
                harden(i.mojang_mut(), pass.check);
                if pass.anew {
                    forget();
                }
                i.install(&mut handler)
            })
        }
        "forge" | "neoforge" => {
            let (loader, v) = if p.loader == "forge" {
                (forge::Loader::Forge, forge_name(&p.game, &p.loader_version))
            } else {
                (forge::Loader::NeoForge, neoforge_name(&p.game, &p.loader_version))
            };
            let runtime = root.join("runtime");
            let mut i = forge::Installer::new(loader, forge::Version::Name(v.clone()));
            configure(i.mojang_mut());
            install_game(progress, &arrived, check, crate::net::QUIET, |pass| {
                harden(i.mojang_mut(), pass.check);
                if pass.anew || pass.check && !loader_whole(&runtime, &p.game, &v) {
                    forget();
                }
                i.install(&mut handler)
            })
        }
        _ => Err("Неизвестный загрузчик".into()),
    };
    let game = install(check)?;
    if check {
        // Libraries that come without a sum are checked by reading them.
        let broken: Vec<_> = class_path(&game.jvm_args).into_iter().filter(|jar| jar.is_file() && !whole(jar)).collect();
        if !broken.is_empty() {
            for jar in broken {
                net::unheld(|| fs::remove_file(jar))?;
            }
            return install(true);
        }
        // A description that does not name the loader reads well and starts nothing.
        if holder(&game.jvm_args, &game.main_class).is_none() && forget() {
            return install(true);
        }
    }
    Ok(game)
}

/// The jar that holds the class the game begins with.
fn holder<'a>(jvm: &'a [String], class: &str) -> Option<&'a Path> {
    let entry = format!("{}.class", class.replace('.', "/"));
    let holds = |jar: &Path| fs::File::open(jar).ok().and_then(|file| zip::ZipArchive::new(io::BufReader::new(file)).ok()).is_some_and(|zip| zip.index_for_name(&entry).is_some());
    class_path(jvm).into_iter().find(|jar| holds(jar))
}

/// What the site should know when Java has not found the class the game begins with.
fn no_class(log: &str, start: &Prepared) -> String {
    if !log.contains("Could not find or load main class") {
        return String::new();
    }
    let files = class_path(&start.jvm);
    let gone = files.iter().filter(|file| !file.exists()).count();
    let held = holder(&start.jvm, &start.class).map_or_else(
        || "no file holds it".to_owned(),
        |jar| {
            let size = fs::metadata(jar).map_or(0, |m| m.len());
            format!("{} holds it, {size} bytes, {}", jar.file_name().unwrap_or_default().to_string_lossy(), if whole(jar) { "whole" } else { "damaged" })
        },
    );
    format!("Main class {}: {held}; {} files in the class path, {gone} gone\n", start.class, files.len())
}
#[cfg(all(test, not(target_os = "android")))]
mod tests {
    use super::*;

    #[test]
    fn a_network_that_is_away_is_no_fault_of_the_mod() {
        let away = "[10:00:00] [Worker/WARN]: mcDev Client: A view of the menus could not be read\n\
                    java.net.ConnectException\n\
                    \tat java.net.http/jdk.internal.net.http.common.Utils.toConnectException(Utils.java:1065)\n\
                    Caused by: java.nio.channels.UnresolvedAddressException\n\
                    \t... 22 more\n\
                    [10:00:01] [Render thread/INFO]: Stopping!\n";
        assert_eq!(own_fault(away), None);
        let own = "[10:00:02] [Render thread/WARN]: mcDev Client: The map could not be drawn\n\
                   java.lang.NullPointerException: x\n\
                   \tat java.net.http/a.B.c(B.java:1)\n";
        let both = format!("{away}{own}");
        assert!(own_fault(&both).unwrap().starts_with("/WARN]: mcDev Client: The map could not be drawn"));
        assert!(own_fault("[Render thread/WARN]: mcDev Client: No room for the chat\n[main/INFO]: next").is_some());
        assert_eq!(own_fault("[main/INFO]: mcDev Client is here"), None);
    }

    #[test]
    fn a_build_of_forge_is_named_as_in_its_repository() {
        for (game, version, name) in [
            ("1.8.9", "11.15.1.2318", "1.8.9-11.15.1.2318-1.8.9"),
            ("1.8.9", "11.15.1.2318-1.8.9", "1.8.9-11.15.1.2318-1.8.9"),
            ("1.8.9", "11.15.1.1875", "1.8.9-11.15.1.1875"),
            ("1.7.10", "10.13.4.1614", "1.7.10-10.13.4.1614-1.7.10"),
            ("1.7.10", "10.13.4.1614-1.7.10", "1.7.10-10.13.4.1614-1.7.10"),
            ("1.7.10", "10.13.4.1401", "1.7.10-10.13.4.1401-1710ls"),
            ("1.7.2", "10.12.2.1161", "1.7.2-10.12.2.1161-mc172"),
            ("1.8", "11.14.4.1563", "1.8-11.14.4.1563"),
            ("1.9.4", "12.17.0.2317", "1.9.4-12.17.0.2317-1.9.4"),
            ("1.10", "12.18.0.2000", "1.10-12.18.0.2000-1.10.0"),
            ("1.12.2", "14.23.5.2859", "1.12.2-14.23.5.2859"),
            ("1.20.1", "47.4.0", "1.20.1-47.4.0"),
        ] {
            assert_eq!(forge_name(game, version), name);
        }
    }

    #[cfg(windows)]
    #[test]
    fn java_gets_the_helper() {
        use sha2::{Digest, Sha256};
        use std::io::Read;
        // The jar carries the sum of the source it was built from: node launcher/patience/build.mjs
        let source = include_str!("../../patience/Patience.java").replace('\r', "");
        let mut manifest = String::new();
        let mut jar = zip::ZipArchive::new(io::Cursor::new(HELPER)).unwrap();
        jar.by_name("META-INF/MANIFEST.MF").unwrap().read_to_string(&mut manifest).unwrap();
        assert!(manifest.contains(&hex::encode(Sha256::digest(source))[..32]), "the helper is older than its source");

        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        let java = |name: &str, version: &str| {
            let bin = root.join("runtime").join(name).join("bin");
            fs::create_dir_all(&bin).unwrap();
            fs::write(bin.join("instrument.dll"), b"").unwrap();
            fs::write(bin.with_file_name("release"), format!("JAVA_VERSION=\"{version}\"\n")).unwrap();
            bin.join("java.exe")
        };
        assert_eq!(helper(root, &java("old", "1.7.0_80")), None);
        assert!(helper(root, &java("legacy", "1.8.0_51")).is_some());
        let java = java("new", "17.0.15");
        let option = helper(root, &java).unwrap();
        let file = Path::new(option.strip_prefix("-javaagent:").unwrap());
        assert_eq!(fs::read(file).unwrap(), HELPER);
        fs::write(file, b"half").unwrap();
        assert_eq!(helper(root, &java).as_deref(), Some(option.as_str()));
        assert_eq!(fs::read(file).unwrap(), HELPER);
        fs::remove_file(java.with_file_name("instrument.dll")).unwrap();
        assert_eq!(helper(root, &java), None);
    }

    #[test]
    fn the_forum_vouches_for_joins() {
        use std::io::Write;
        let dir = tempfile::tempdir().unwrap();
        let jar = |name: &str, class: &[u8]| {
            let path = dir.path().join(name);
            let mut zip = zip::ZipWriter::new(fs::File::create(&path).unwrap());
            zip.start_file("com/mojang/authlib/EnvironmentParser.class", zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(class).unwrap();
            zip.finish().unwrap();
            path.to_string_lossy().into_owned()
        };
        let sep = if cfg!(windows) { ";" } else { ":" };
        let cp = |jar: String| vec!["-Xmx2G".to_owned(), "-cp".to_owned(), format!("{}{sep}{jar}{sep}{}", "lwjgl.jar", "client.jar")];
        let hosts = jar("authlib-6.0.54.jar", b"\x01\x00\x1aminecraft.api.session.host\x01");
        let directory = jar("authlib-13.0.85.jar", b"minecraft.api.discovery.host minecraft.api.session.host");
        let old = jar("authlib-1.5.25.jar", b"com/mojang/authlib/yggdrasil");
        assert_eq!(auth_hosts(&cp(hosts)), Some(AuthHosts::Hosts));
        assert_eq!(auth_hosts(&cp(directory)), Some(AuthHosts::Directory));
        assert_eq!(auth_hosts(&cp(old)), None);
        assert_eq!(auth_hosts(&["-cp".into(), "client.jar".into()]), None);
        let auth = GameAuth {
            token: "Alex.0123".into(),
            session: format!("{}/api/yggdrasil", net::SITE),
            discovery: format!("{}/api/yggdrasil/discovery", net::SITE),
        };
        let props = session_properties(AuthHosts::Hosts, &auth);
        assert!(props.contains(&"-Dminecraft.api.session.host=https://mcdev.su/api/yggdrasil".to_owned()));
        // The library of 1.21.11 passes over all of them while one of its three is missing.
        for name in ["auth", "account", "session", "services", "profiles"] {
            assert_eq!(props.iter().filter(|p| p.starts_with(&format!("-Dminecraft.api.{name}.host=https://"))).count(), 1, "{name}");
        }
        assert_eq!(session_properties(AuthHosts::Directory, &auth), vec!["-Dminecraft.api.discovery.host=https://mcdev.su/api/yggdrasil/discovery".to_owned()]);
        let mut args: Vec<String> = ["--username", "Alex", "--accessToken", "0", "--userType", "legacy"].map(String::from).to_vec();
        assert!(set_access_token(&mut args, "Alex.0123"));
        assert_eq!(args[3], "Alex.0123");
        assert!(!set_access_token(&mut ["--username".to_owned()], "x"));
        assert_eq!(world_of("192.168.1.20:51234", "Вася_1"), "-Dforum.friend=192%2E168%2E1%2E20%3A51234%20%D0%92%D0%B0%D1%81%D1%8F%5F1");
        let mut jvm = vec!["-Xmx2G".to_owned(), "-Dsun.net.client.defaultReadTimeout=60000".to_owned()];
        patient(&mut jvm);
        assert_eq!(jvm[1..], ["-Dsun.net.client.defaultReadTimeout=60000", "-Dsun.net.client.defaultConnectTimeout=10000"]);
    }
    #[test]
    fn one_more_window_is_the_same_game_for_another_player() {
        let words = |list: &[&str]| list.iter().map(|w| w.to_string()).collect::<Vec<_>>();
        let dir = tempfile::tempdir().unwrap();
        let config = dir.path().join("client-1.21.2.xml");
        fs::write(&config, r#"<File fileName="logs/latest.log" filePattern="logs/%d{yyyy-MM-dd}-%i.log.gz">"#).unwrap();
        let log = format!("-Dlog4j.configurationFile={}", config.display());
        let first = Prepared {
            java: "javaw.exe".into(),
            jvm: words(&["-Xss1M", &log]),
            class: "Main".into(),
            args: words(&["--username", "Steve", "--uuid", "0f", "--accessToken", "0"]),
        };
        let id = uuid::Uuid::from_bytes([7; 16]);
        let mut second = first.for_player("Alex", id).unwrap();
        assert_eq!(second.args, words(&["--username", "Alex", "--uuid", &"07".repeat(16), "--accessToken", "0"]));
        assert_eq!((&second.java, &second.class), (&first.java, &first.class));
        own_log(&mut second.jvm, dir.path(), "Alex");
        assert_eq!(second.jvm[0], "-Xss1M");
        let own = second.jvm[1].strip_prefix("-Dlog4j.configurationFile=").unwrap();
        assert_eq!(fs::read_to_string(own).unwrap(), r#"<File fileName="logs/Alex/latest.log" filePattern="logs/Alex/%d{yyyy-MM-dd}-%i.log.gz">"#);
        assert!(fs::read_to_string(&config).unwrap().contains(r#""logs/latest.log""#));
        // A game that is not told the name this way has no second player.
        assert!(Prepared::default().for_player("Alex", id).is_none());
    }
    #[test]
    fn typed_server_addresses() {
        let s = Server::parse(" Play.Example.ru ").unwrap();
        assert_eq!((s.host.as_str(), s.port, s.edition.as_str()), ("play.example.ru", 25565, "java"));
        assert_eq!(Server::parse("mc.example.ru:25570").unwrap().port, 25570);
        assert_eq!(Server::parse("[2001:db8::1]:25566").unwrap().address().unwrap(), "[2001:db8::1]:25566");
        for bad in ["", "-bad.ru", "a b.ru", "host:0x", "host:70000", "evil.ru/path"] {
            assert!(Server::parse(bad).is_err(), "{bad}");
        }
    }
    /// One of these tests stops the downloads, and that is said to the whole program.
    static DOWNLOADS: std::sync::Mutex<()> = std::sync::Mutex::new(());

    #[test]
    fn game_download_resumes_and_retries() {
        let _alone = DOWNLOADS.lock().unwrap_or_else(|e| e.into_inner());
        use std::{
            io::{Read, Write},
            net::TcpListener,
        };
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/game.jar", listener.local_addr().unwrap());
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("game.jar");
        let part = tmp.path().join("game.jar.part");
        let came = part.clone();
        let server = std::thread::spawn(move || {
            let mut asked = Vec::new();
            let mut stopped = std::time::Instant::now();
            // A busy server, a transfer cut after four bytes, the rest on request,
            // then a missing file.
            for reply in [
                "HTTP/1.1 503 Unavailable\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                "HTTP/1.1 200 OK\r\nContent-Length: 10\r\nConnection: close\r\n\r\n0123",
                "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 4-9/10\r\nContent-Length: 6\r\nConnection: close\r\n\r\n456789",
                "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                "HTTP/1.1 200 OK\r\nContent-Length: 10\r\n\r\n01234",
            ] {
                let mut stream = listener.accept().unwrap().0;
                let mut request = [0; 2048];
                let n = stream.read(&mut request).unwrap();
                asked.push(String::from_utf8_lossy(&request[..n]).to_ascii_lowercase());
                stream.write_all(reply.as_bytes()).unwrap();
                if reply.ends_with("01234") {
                    // The rest never comes, and the player wants something else once a part is there.
                    // A busy computer writes it down when it can.
                    let from = std::time::Instant::now();
                    while fs::read(&came).map_or(true, |b| b.len() < 5) && from.elapsed() < Duration::from_secs(60) {
                        std::thread::sleep(Duration::from_millis(20));
                    }
                    stopped = std::time::Instant::now();
                    portablemc::download::set_stopped(true);
                    let _ = stream.read(&mut request);
                }
            }
            (asked, stopped)
        });
        let sha1: [u8; 20] = hex::decode("87acec17cd9dcd20a716cc2cf67417b71c8a7016")
            .unwrap()
            .try_into()
            .unwrap();
        let fetch = || {
            portablemc::download::single(url.as_str(), path.clone())
                .set_expected_size(Some(10))
                .set_expected_sha1(Some(sha1))
                .download(())
                .map_err(portablemc::base::Error::from)
        };
        let arrived = Cell::new(false);
        install_game(&|r| panic!("the downloader itself retries: {}", r.text), &arrived, false, crate::net::QUIET, |_| fetch()).unwrap();
        assert_eq!(fs::read(&path).unwrap(), b"0123456789");
        assert!(!tmp.path().join("game.jar.part").exists());
        fs::remove_file(&path).unwrap();
        let gone = install_game(&|_| panic!("Permanent failure retried"), &arrived, false, crate::net::QUIET, |_| fetch()).unwrap_err();
        assert_eq!(gone, Stop::new(Kind::Unavailable, "Не удалось загрузить game.jar (HTTP 404)"));
        // One that gives way ends at once, without a pause, and keeps what has come.
        let ended = install_game(&|_| (), &arrived, false, crate::net::QUIET, |_| fetch());
        let now = std::time::Instant::now();
        portablemc::download::set_stopped(false);
        assert_eq!(fs::read(&part).unwrap(), b"01234");
        let (asked, stopped) = server.join().unwrap();
        assert!(ended.is_err() && now.duration_since(stopped).as_secs() < 5);
        assert!(asked[2].contains("range: bytes=4-"), "{}", asked[2]);
        assert!(!asked[1].contains("range:"));
    }

    /// A host that answers every request with the same, or with nothing.
    fn host(reply: &'static str) -> String {
        use io::{Read, Write};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = format!("http://{}", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            let mut open = Vec::new();
            while let Ok((mut stream, _)) = listener.accept() {
                let _ = stream.read(&mut [0; 2048]);
                let _ = stream.write_all(reply.as_bytes());
                if reply.is_empty() {
                    open.push(stream);
                }
            }
        });
        address
    }

    #[test]
    fn lists_of_loaders_come_from_the_site_when_their_host_does_not_answer() {
        static SITE: std::sync::OnceLock<String> = std::sync::OnceLock::new();
        SITE.set(host("HTTP/1.1 200 OK\r\nContent-Length: 8\r\nConnection: close\r\n\r\n[\"site\"]")).unwrap();
        portablemc::download::set_mirror(|url| url.ends_with("/list").then(|| SITE.get().unwrap().clone()));
        let ask = |url: String| {
            let from = std::time::Instant::now();
            let said = tauri::async_runtime::block_on(portablemc::download::answer::<Vec<String>>(&url));
            (said, from.elapsed())
        };
        let own = host("HTTP/1.1 200 OK\r\nContent-Length: 7\r\nConnection: close\r\n\r\n[\"own\"]");
        assert_eq!(ask(format!("{own}/list")).0.unwrap(), ["own"]);
        // A provider's page in place of the list, a refusal, a closed door.
        for reply in ["HTTP/1.1 200 OK\r\nContent-Length: 6\r\nConnection: close\r\n\r\n<html>", "HTTP/1.1 403 No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"] {
            assert_eq!(ask(format!("{}/list", host(reply))).0.unwrap(), ["site"], "{reply}");
        }
        let closed = std::net::TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap();
        assert_eq!(ask(format!("http://{closed}/list")).0.unwrap(), ["site"]);
        // Silence is waited out once: after it the site is asked first.
        let silent = host("");
        let (said, first) = ask(format!("{silent}/list"));
        assert!(said.unwrap() == ["site"] && first.as_secs() < 8, "{first:?}");
        let (said, second) = ask(format!("{silent}/list"));
        assert!(said.unwrap() == ["site"] && second.as_secs() < 2, "{second:?}");
        // The list itself has no such version, and without a copy its refusal stands as it is.
        let none = host("HTTP/1.1 400 No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        for page in ["list", "other"] {
            assert_eq!(ask(format!("{none}/{page}")).0.unwrap_err().status().map(|s| s.as_u16()), Some(400));
        }
    }

    #[test]
    fn a_pass_waits_mends_or_gives_up() {
        let _alone = DOWNLOADS.lock().unwrap_or_else(|e| e.into_inner());
        use portablemc::base;
        let broken = |error: io::Error| base::Error::Internal { error: Box::new(error), origin: "test".into() };
        let said = std::cell::RefCell::new(Vec::new());
        let progress = |r: Report| said.borrow_mut().push(r.text);
        // A cut jar is checked for and downloaded again, twice at most.
        let mut passes = Vec::new();
        let done = install_game(&progress, &Cell::new(false), false, crate::net::QUIET, |pass| {
            passes.push((pass.check, pass.anew));
            if passes.len() < 3 {
                return Err(broken(io::ErrorKind::UnexpectedEof.into()));
            }
            Ok("game")
        });
        assert_eq!(done, Ok("game"));
        assert_eq!(passes, [(false, false), (true, true), (true, true)]);
        assert_eq!(said.borrow().len(), 2);
        let mut passes = 0;
        let stop = install_game(&progress, &Cell::new(false), false, crate::net::QUIET, |_| {
            passes += 1;
            Err::<(), _>(base::Error::VersionNotFound { version: "9.9.9".into() })
        });
        assert_eq!((passes, stop.unwrap_err().message.as_str()), (3, "Версии Minecraft 9.9.9 нет в списке игры"));
        // The host of a loader denies the installer it has, and gives it a little later.
        said.borrow_mut().clear();
        let missing = || portablemc::forge::Error::InstallerNotFound { version: "1.20.1-47.4.10".into() };
        let mut passes = 0;
        install_game(&progress, &Cell::new(false), false, crate::net::QUIET, |pass| {
            passes += 1;
            assert!(!pass.anew, "nothing is broken");
            if passes == 1 { Err(missing()) } else { Ok(()) }
        })
        .unwrap();
        assert_eq!(*said.borrow(), ["Сервер загрузчика не отдаёт установщик, ждём"]);
        let denied = install_game(&|_| (), &Cell::new(false), false, Duration::from_millis(500), |_| Err::<(), _>(missing())).unwrap_err();
        assert!(denied.kind == Kind::Unavailable && denied.message.contains("1.20.1-47.4.10"));
        // A full disk is the player's to free.
        let mut passes = 0;
        let full = install_game(&progress, &Cell::new(false), false, crate::net::QUIET, |_| {
            passes += 1;
            Err::<(), _>(broken(io::ErrorKind::StorageFull.into()))
        });
        assert_eq!((passes, full.unwrap_err().kind), (1, Kind::Final));
        // A connection that stays lost is waited for only so long.
        #[cfg(windows)]
        for (gets_further, tries) in [(false, 3), (true, 5)] {
            let (mut passes, arrived) = (0, Cell::new(false));
            let lost = install_game(&|_| (), &arrived, false, Duration::from_millis(1500), |_| {
                passes += 1;
                arrived.set(gets_further && passes < 4);
                Err::<(), _>(broken(io::Error::from_raw_os_error(32)))
            });
            assert_eq!((lost.unwrap_err().kind, passes), (Kind::Held, tries));
        }
        // An antivirus holds a file for a while.
        #[cfg(windows)]
        {
            said.borrow_mut().clear();
            let mut passes = 0;
            install_game(&progress, &Cell::new(false), false, crate::net::QUIET, |_| {
                passes += 1;
                if passes == 1 { Err(broken(io::Error::from_raw_os_error(32))) } else { Ok(()) }
            })
            .unwrap();
            assert_eq!(said.borrow()[0], "Файл игры занят другой программой, ждём");
        }
        assert!(matches!(program_trouble("java.net.SocketTimeoutException: Read timed out"), Trouble::Wait(_)));
        // The phone's own words about its worker, without a single error of Java.
        let Trouble::Broken(stop) = program_trouble("Processing\nНекорректный classpath обработчика\n") else { panic!() };
        assert_eq!(stop.message, "Установщик загрузчика остановился: Некорректный classpath обработчика");
        assert!(stop.log.starts_with("Processing"));
        let Trouble::Broken(stop) = program_trouble("Processing\njava.util.zip.ZipException: zip END header not found\n\tat a.b") else {
            panic!("a broken jar is mended")
        };
        assert!(stop.message.ends_with("zip END header not found"), "{}", stop.message);
    }

    #[test]
    fn a_start_is_used_while_it_is_whole() {
        use io::Write;
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();
        let jar = dir.join("client.jar");
        let mut zip = zip::ZipWriter::new(fs::File::create(&jar).unwrap());
        zip.start_file("a.class", zip::write::SimpleFileOptions::default()).unwrap();
        zip.write_all(&[7; 4000]).unwrap();
        zip.finish().unwrap();
        assert!(whole(&jar));
        let home = dir.join("java-runtime-gamma");
        let java = home.join("bin").join("javaw.exe");
        fs::create_dir_all(java.parent().unwrap()).unwrap();
        fs::write(&java, b"java").unwrap();
        fs::write(home.join("bin").join("java.dll"), b"library").unwrap();
        let list = r#"{"files":{"bin":{"type":"directory"},"bin/javaw.exe":{"type":"file","executable":true,"downloads":{"raw":{"size":4,"sha1":"","url":""}}},"bin/java.dll":{"type":"file","executable":false,"downloads":{"lzma":{"size":3},"raw":{"size":7}}}}}"#;
        fs::write(dir.join("java-runtime-gamma.json"), list).unwrap();
        let natives = dir.join("natives");
        fs::create_dir(&natives).unwrap();
        let sep = if cfg!(windows) { ";" } else { ":" };
        let start = || Prepared {
            java: java.clone(),
            jvm: vec![
                format!("-Djava.library.path={}", natives.display()),
                "-cp".into(),
                format!("{}{sep}{}", jar.display(), java.display()),
            ],
            class: "Main".into(),
            args: vec!["--uuid".into(), "fe2b8354052c307cac406683ea7230a3".into()],
        };
        assert!(intact(&start()));
        assert_eq!(class_path(&start().jvm), [jar.as_path(), java.as_path()]);
        // Java without one of its files, or with a part of it, does not start: it is put back first.
        if !cfg!(target_os = "android") {
            fs::write(home.join("bin").join("java.dll"), b"lib").unwrap();
            assert!(present(&start()) && !intact(&start()));
            fs::remove_file(home.join("bin").join("java.dll")).unwrap();
            assert!(!intact(&start()));
            fs::write(home.join("bin").join("java.dll"), b"library").unwrap();
            assert!(intact(&start()));
        }
        // The class the game begins with is looked for in the jars, and the site hears where it was.
        assert_eq!(holder(&start().jvm, "a"), Some(jar.as_path()));
        assert_eq!(holder(&start().jvm, "net.fabricmc.Knot"), None);
        let lost = "Error: Could not find or load main class Main";
        assert_eq!(no_class("Stopping!", &start()), "");
        assert_eq!(no_class(lost, &start()), "Main class Main: no file holds it; 2 files in the class path, 0 gone\n");
        assert!(no_class(lost, &Prepared { class: "a".into(), ..start() }).contains("client.jar holds it, "));
        // Freeing space or a repair takes the start back and keeps the player's id.
        profiles::write_json(&recipe(dir, "Alex"), &start()).unwrap();
        forget_starts(dir).unwrap();
        let kept: Prepared = serde_json::from_slice(&fs::read(recipe(dir, "Alex")).unwrap()).unwrap();
        assert!(!intact(&kept));
        assert_eq!(kept.args, start().args);
        // A jar cut short no longer reads to its end; one that is gone ends the start.
        let bytes = fs::read(&jar).unwrap();
        fs::write(&jar, &bytes[..bytes.len() / 2]).unwrap();
        assert!(!whole(&jar));
        fs::remove_file(&jar).unwrap();
        assert!(!intact(&start()));

        let runtime = tmp.path().join("runtime");
        let made = runtime.join("libraries/net/minecraft/client/1.20.1-20230612.114412");
        fs::create_dir_all(&made).unwrap();
        assert!(loader_whole(&runtime, "1.20.1", "1.20.1-47.3.0"));
        fs::write(made.join("client-1.20.1-20230612.114412-srg.jar"), &bytes[..100]).unwrap();
        assert!(!loader_whole(&runtime, "1.20.1", "1.20.1-47.3.0"));
        assert!(loader_whole(&runtime, "1.20", "1.20-46.0.14"), "another version's jar");
    }

    #[test]
    fn offline_player_identity() {
        for (game, major) in [
            ("1.12.2", 8),
            ("1.18.2", 17),
            ("1.20.4", 17),
            ("1.20.5", 21),
            ("1.21.1", 21),
            ("26.3", 25),
            ("26.1-snapshot-1", 25),
            ("1.20.5-rc1", 21),
            ("1.21.5-pre2", 21),
            ("24w14a", 21),
            ("25w14craftmine", 21),
            ("23w51b", 17),
            ("21w37a", 17),
            ("20w45a", 8),
            ("b1.7.3", 8),
            ("rd-132211", 8),
        ] {
            assert_eq!(java_major(game), major, "{game}");
        }
        let root = tempfile::tempdir().unwrap();
        let profile = profiles::new_profile("Test", "1.21.1", "vanilla", "").unwrap();
        let dir = root.path().join("profiles").join(&profile.id);
        fs::create_dir_all(&dir).unwrap();
        profiles::write_json(&dir.join("profile.json"), &profile).unwrap();
        assert!(valid_nick("AlexCraft"));
        for invalid in ["ab", "guest", "Player", "name/escape", "Имя"] {
            assert!(!valid_nick(invalid));
        }
        let raw = offline_uuid(root.path(), "AlexCraft");
        assert_eq!(raw.to_string(), "fe2b8354-052c-307c-2c40-6683ea7230a3");
        let previous = "fe2b8354-052c-307c-ac40-6683ea7230a3";
        let prepared = Prepared {
            java: "java".into(),
            jvm: vec![],
            class: "Main".into(),
            args: vec!["--uuid".into(), previous.into()],
        };
        profiles::write_json(&dir.join("offline-AlexCraft.json"), &prepared).unwrap();
        assert_eq!(offline_uuid(root.path(), "AlexCraft").to_string(), previous);
        forget_starts(&dir).unwrap();
        assert_eq!(offline_uuid(root.path(), "AlexCraft").to_string(), previous);
        // Cut short by a power cut.
        fs::write(dir.join("offline-AlexCraft.json"), r#"{"java":"","args":["--uuid","fe2b8354052c307cac406683ea7230a3","--ver"#).unwrap();
        assert_eq!(offline_uuid(root.path(), "AlexCraft").to_string(), previous);
    }
    #[test]
    #[ignore = "Downloads the game. Set MCDEV_GAME_QA to an isolated directory and MCDEV_GAME_LOADER to fabric:VERSION."]
    fn a_loader_described_badly_comes_back() {
        let root = PathBuf::from(std::env::var_os("MCDEV_GAME_QA").expect("isolated directory required"));
        let loader = std::env::var("MCDEV_GAME_LOADER").unwrap();
        let (loader, version) = loader.split_once(':').unwrap();
        let profile = profiles::new_profile("QA", "1.21.11", loader, version).unwrap();
        let dir = root.join("profiles").join("described");
        fs::create_dir_all(dir.join(".minecraft")).unwrap();
        let run = |check| prepare(&|_| {}, &root, &dir, &profile, "ForumQA", None, check);
        let name = format!("{loader}-1.21.11-{version}");
        let file = root.join("runtime/versions").join(&name).join(format!("{name}.json"));
        let good = run(true).unwrap();
        assert!(holder(&good.jvm_args, &good.main_class).is_some());
        // The loader is not among its own libraries.
        let mut told: serde_json::Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
        told["libraries"].as_array_mut().unwrap().retain(|l| !l["name"].as_str().unwrap().contains("-loader:"));
        fs::write(&file, told.to_string()).unwrap();
        let without = run(false).unwrap();
        assert!(holder(&without.jvm_args, &without.main_class).is_none(), "nothing was spoilt");
        let mended = run(true).unwrap();
        assert!(holder(&mended.jvm_args, &mended.main_class).is_some());
        // Cut short in the middle of a word.
        let whole = fs::read(&file).unwrap();
        fs::write(&file, &whole[..whole.len() / 2]).unwrap();
        let mended = run(false).unwrap();
        assert!(holder(&mended.jvm_args, &mended.main_class).is_some());
        assert!(!file.with_extension("json.part").exists());
    }

    #[test]
    #[ignore = "Downloads Mojang runtime and starts a real game window. Set MCDEV_GAME_QA to an isolated directory."]
    // MCDEV_GAME_LOADER=fabric:0.16.14 starts a loader, MCDEV_GAME_MODS names a folder
    // of jars for its mods, and MCDEV_GAME_KEEP leaves the window open until it closes.
    // MCDEV_GAME_DIR starts an installed profile folder instead, MCDEV_GAME_VERSION picks
    // its Minecraft version, and MCDEV_GAME_WAIT gives a large pack more seconds to load.
    fn launch_real_game() {
        let root = std::path::PathBuf::from(
            std::env::var_os("MCDEV_GAME_QA").expect("isolated directory required"),
        );
        let (loader, loader_version) = std::env::var("MCDEV_GAME_LOADER")
            .ok()
            .and_then(|v| v.split_once(':').map(|(l, v)| (l.to_owned(), v.to_owned())))
            .unwrap_or(("vanilla".into(), String::new()));
        let dir = match std::env::var_os("MCDEV_GAME_DIR") {
            Some(installed) => std::path::PathBuf::from(installed),
            None => root.join(if loader == "vanilla" {
                "qa-instance".to_owned()
            } else {
                format!("qa-{loader}")
            }),
        };
        let version = std::env::var("MCDEV_GAME_VERSION").unwrap_or_else(|_| "1.21.1".into());
        let wait: u64 = std::env::var("MCDEV_GAME_WAIT")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(150);
        fs::create_dir_all(dir.join(".minecraft/mods")).unwrap();
        if let Some(mods) = std::env::var_os("MCDEV_GAME_MODS") {
            for e in fs::read_dir(mods).unwrap().flatten() {
                if e.path().extension().is_some_and(|x| x == "jar") {
                    fs::copy(e.path(), dir.join(".minecraft/mods").join(e.file_name())).unwrap();
                }
            }
        }
        let profile = profiles::new_profile("QA", &version, &loader, &loader_version).unwrap();
        let recipe = dir.join("offline-ForumQA.json");
        if !recipe.exists() {
            let game = prepare(
                &|r| eprintln!("{} {:?} {:?} {:?}", r.text, r.done, r.total, r.step),
                &root,
                &dir,
                &profile,
                "ForumQA",
                None,
                false,
            )
            .unwrap();
            profiles::write_json(
                &recipe,
                &Prepared {
                    java: game.jvm_file,
                    jvm: game.jvm_args,
                    class: game.main_class,
                    args: game.game_args,
                },
            )
            .unwrap();
        }
        let p: Prepared = serde_json::from_slice(&fs::read(recipe).unwrap()).unwrap();
        let log = dir.join("smoke.log");
        let game = dir.join(".minecraft");
        if std::env::var_os("MCDEV_GAME_KEEP").is_some() {
            let status = std::process::Command::new(&p.java)
                .current_dir(&game)
                .args(crate::crash::jvm_args(crate::memory::Share { heap: crate::memory::heap(&dir), disk: false }, &p.jvm, crate::crash::Machine::of(&p.java), false))
                .arg(&p.class)
                .args(&p.args)
                .stdout(fs::File::create(&log).unwrap())
                .stderr(fs::File::create(dir.join("smoke.err.log")).unwrap())
                .status()
                .unwrap();
            assert!(status.success(), "game exited with {status}, see {}", log.display());
            return;
        }
        // The same repair the launcher makes: one more start after a fixable crash.
        let mut repaired = false;
        let ready = loop {
            let out = fs::File::create(&log).unwrap();
            let mut child = std::process::Command::new(&p.java)
                .current_dir(&game)
                .args(crate::crash::jvm_args(crate::memory::Share { heap: crate::memory::heap(&dir), disk: false }, &p.jvm, crate::crash::Machine::of(&p.java), false))
                .arg(&p.class)
                .args(&p.args)
                .stdout(out.try_clone().unwrap())
                .stderr(out)
                .spawn()
                .unwrap();
            let start = std::time::Instant::now();
            let ready = loop {
                let report = fs::read_to_string(&log).unwrap_or_default();
                if report.contains("Sound engine started")
                    || report.contains("Created:") && report.contains("textures/atlas/blocks.png")
                {
                    break true;
                }
                if child.try_wait().unwrap().is_some() || start.elapsed().as_secs() > wait {
                    break false;
                }
                std::thread::sleep(std::time::Duration::from_millis(400));
            };
            // One that has loaded still has to draw its menu and to stay open.
            let stay = std::env::var("MCDEV_GAME_STAY").ok().and_then(|v| v.parse().ok()).unwrap_or(0u32);
            let ready = ready
                && (0..stay).all(|_| {
                    std::thread::sleep(std::time::Duration::from_secs(1));
                    child.try_wait().unwrap().is_none()
                });
            let _ = child.kill();
            let _ = child.wait();
            if ready || repaired {
                break ready;
            }
            let crash = crate::crash::diagnose(&crate::crash::tail(&log));
            let fix = crate::memory::mend(&root, &dir, crate::crash::java_major(&p.java), &crash, u64::MAX).unwrap();
            match fix.or_else(|| crate::crash::repair(&game, &crash).unwrap()) {
                Some(fix) => {
                    eprintln!("{fix}");
                    repaired = true;
                }
                None => {
                    eprintln!("{} {}", crash.explain("?"), log.display());
                    break false;
                }
            }
        };
        assert!(
            ready,
            "game did not reach asset initialization, see {}",
            log.display()
        );
    }
}
