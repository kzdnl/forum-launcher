use std::{
    collections::HashMap,
    io::{self, Write},
    path::{Path, PathBuf},
    sync::{Arc, LazyLock, Mutex},
    time::{Duration, Instant},
};

use portablemc::download::Pace;
use reqwest::{Client, Response, StatusCode};
use serde::de::DeserializeOwned;
use sha2::{Digest, Sha256, Sha512};
use url::Url;

pub const SITE: &str = "https://mcdev.su";
/// The address of the site before 2.1.0. Answers of the site and what the player has kept may still
/// name it.
const FORMER_SITE: &str = "https://forum-minecraft.ru";
pub const MAX_FILE: u64 = 2 * 1024 * 1024 * 1024;
pub type Result<T, E = String> = std::result::Result<T, E>;
pub fn error(e: impl std::fmt::Display) -> String {
    e.to_string()
}

/// What can be done about a step of an install that failed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    /// Only the player can change it: another version, a full disk, no access.
    Final,
    /// No source gives the file, and waiting does not change that.
    Unavailable,
    /// The servers answer, but do not deliver now.
    Busy,
    /// Nothing answers: the connection is down.
    Offline,
    /// Another program holds a file.
    Held,
    /// A game that is open has the files: the work can go on once it is closed.
    Playing,
    /// There is no room for one more game: the player says which of them goes on.
    Crowded,
}
/// A step of an install that failed, in words for the player.
#[derive(Debug, Clone, PartialEq)]
pub struct Stop {
    pub kind: Kind,
    pub message: String,
    /// Only some files of a build are missing: the player may go without them.
    pub partial: bool,
    /// What the library or the system said, for the site's journal of faults alone.
    pub detail: String,
    /// What a program the launcher ran has said before it stopped, for the same journal.
    pub log: String,
    /// The journal has this fault already.
    pub told: bool,
    /// The chosen file is made for another game: the newest version it suits and its loader.
    pub suits: Option<(String, String)>,
    /// Whose memory was too little: «game» filled what it had, «system» had none left for it,
    /// and «busy» stood still with its game because other programs held all there is.
    pub memory: &'static str,
    /// Where the log of a game that has fallen lies. By it the page knows such a stop, whatever its
    /// words are, and opens the window about it.
    pub journal: String,
}
impl Stop {
    pub fn new(kind: Kind, message: impl Into<String>) -> Self {
        Stop { kind, message: message.into(), partial: false, detail: String::new(), log: String::new(), told: false, suits: None, memory: "", journal: String::new() }
    }
    pub fn because(self, detail: impl std::fmt::Display) -> Self {
        Stop { detail: detail.to_string(), ..self }
    }
    pub fn saying(self, log: impl Into<String>) -> Self {
        Stop { log: log.into(), ..self }
    }
    pub fn suiting(self, game: String, loader: String) -> Self {
        Stop { suits: Some((game, loader)), ..self }
    }
    pub fn starved(self, crash: &crate::crash::Crash) -> Self {
        let memory = match crash {
            crate::crash::Crash::OutOfMemory => "game",
            crate::crash::Crash::NoRoom => "system",
            _ => "",
        };
        Stop { memory, ..self }
    }
    pub fn fallen(self, log: &Path) -> Self {
        Stop { journal: log.display().to_string(), ..self }
    }
    pub fn noted(self) -> Self {
        Stop { told: true, ..self }
    }
    pub fn partly(self) -> Self {
        Stop { partial: true, ..self }
    }
    /// Whether the same install can succeed later with nothing changed by the player.
    pub fn passes(&self) -> bool {
        matches!(self.kind, Kind::Busy | Kind::Offline | Kind::Held)
    }
}
impl std::fmt::Display for Stop {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}
impl From<String> for Stop {
    fn from(message: String) -> Self {
        Stop::new(Kind::Final, message)
    }
}
impl From<&str> for Stop {
    fn from(message: &str) -> Self {
        Stop::new(Kind::Final, message)
    }
}
impl From<Stop> for String {
    fn from(stop: Stop) -> Self {
        stop.message
    }
}
impl From<io::Error> for Stop {
    /// The system does not say which file it was: the journal gets the line that asked for it.
    #[track_caller]
    fn from(e: io::Error) -> Self {
        let at = std::panic::Location::caller();
        let stop: Stop = if matches!(e.kind(), io::ErrorKind::StorageFull | io::ErrorKind::QuotaExceeded) {
            "На диске закончилось место. Освободите место и повторите: скачанное сохранится.".into()
        } else if held(&e) {
            Stop::new(
                Kind::Held,
                "Файл занят другой программой, чаще всего это антивирус. Добавьте папку лаунчера в его исключения.",
            )
        } else if e.kind() == io::ErrorKind::PermissionDenied {
            "Нет доступа к папке лаунчера".into()
        } else {
            e.to_string().into()
        };
        let file = at.file().rsplit(['/', '\\']).next().unwrap_or_default();
        stop.because(format!("{e} · {file}:{}", at.line()))
    }
}
/// A request that got no answer. The library's own words are English and name addresses.
pub fn unanswered(e: &reqwest::Error) -> Stop {
    in_words(e).because(whole(e))
}
/// An error with everything that has led to it.
pub fn whole(e: &dyn std::error::Error) -> String {
    let mut said = e.to_string();
    let mut cause = e.source();
    while let Some(e) = cause {
        said += &format!(": {e}");
        cause = e.source();
    }
    said
}
fn in_words(e: &reqwest::Error) -> Stop {
    let mut cause: Option<&dyn std::error::Error> = Some(e);
    while let Some(e) = cause {
        let said = e.to_string();
        // A clock set years back makes every certificate wrong; one signed by nobody known is of
        // a program between the launcher and the site.
        if said.contains("certificate") {
            return Stop::new(Kind::Offline, if said.contains("UnknownIssuer") {
                "Защищённое соединение подменяет антивирус, прокси или VPN. Отключите в нём проверку HTTPS для mcLauncher и попробуйте ещё раз."
            } else {
                "Сервер не подтвердил свой сертификат. Проверьте дату и время на устройстве."
            });
        }
        cause = e.source();
    }
    Stop::new(Kind::Offline, if e.is_timeout() { "Сервер не ответил вовремя" } else { "Нет связи с сервером" })
}

/// Windows refuses to move or replace a file that an antivirus or the indexer has just
/// opened to look at.
fn held(e: &io::Error) -> bool {
    cfg!(windows) && matches!(e.raw_os_error(), Some(5 | 32 | 33))
}
/// Pauses between attempts at a held file: about fifteen seconds in all.
fn pauses() -> impl Iterator<Item = Duration> {
    (0..13u32).map(|i| Duration::from_millis(50 << i.min(5)))
}
/// Repeats a file operation while another program holds the file.
pub fn unheld<T>(mut act: impl FnMut() -> io::Result<T>) -> io::Result<T> {
    let mut pauses = pauses();
    loop {
        match act() {
            Err(e) if held(&e) => std::thread::sleep(pauses.next().ok_or(e)?),
            done => return done,
        }
    }
}
/// The same where several downloads share the thread.
async fn unheld_file<T>(mut act: impl FnMut() -> io::Result<T>) -> io::Result<T> {
    let mut pauses = pauses();
    loop {
        match act() {
            Err(e) if held(&e) => tokio::time::sleep(pauses.next().ok_or(e)?).await,
            done => return done,
        }
    }
}

/// Takes the part of a download away and tells whether it was there: a phone short of space or a
/// cleaning program may have been first, and nothing is wrong with that.
async fn drop_part(part: &Path) -> io::Result<bool> {
    match unheld_file(|| std::fs::remove_file(part)).await {
        Ok(()) => Ok(true),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e),
    }
}

/// One file is brought by one download at a time: two of them would write into the same part. The
/// others wait and find the file ready.
struct Turn {
    file: PathBuf,
    held: Option<tokio::sync::OwnedMutexGuard<()>>,
}
static UNDERWAY: LazyLock<Mutex<HashMap<PathBuf, Arc<tokio::sync::Mutex<()>>>>> = LazyLock::new(Mutex::default);
impl Turn {
    async fn wait(file: &Path) -> Turn {
        let own = UNDERWAY.lock().unwrap_or_else(|e| e.into_inner()).entry(file.to_owned()).or_default().clone();
        Turn { file: file.to_owned(), held: Some(own.lock_owned().await) }
    }
}
impl Drop for Turn {
    fn drop(&mut self) {
        let mut all = UNDERWAY.lock().unwrap_or_else(|e| e.into_inner());
        self.held = None;
        if all.get(&self.file).is_some_and(|own| Arc::strong_count(own) == 1) {
            all.remove(&self.file);
        }
    }
}

/// The site counts open launchers by this name; the system tells its analytics which
/// package they came from. The game installer sends it too, so the site relays game
/// files only to the launcher. It begins as before 2.1.0: by that the guard in front of
/// the site lets the launcher in, and the statistics go on.
pub fn agent() -> String {
    format!(
        "ForumLauncher/{} ({}; mcLauncher; mcdev.su)",
        env!("CARGO_PKG_VERSION"),
        std::env::consts::OS
    )
}

pub fn client() -> Result<Client> {
    let builder = builder();
    // The same for what has been sent and nobody has confirmed: Android waits for minutes.
    #[cfg(target_os = "android")]
    let builder = builder.tcp_user_timeout(Duration::from_secs(20));
    builder
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(12))
        .read_timeout(Duration::from_secs(60))
        // A network that has changed leaves its connections open and silent. The system asks those
        // that rest whether they live, and none of them is kept for long: a request that took a dead
        // one would wait for a minute.
        .tcp_keepalive(Duration::from_secs(10))
        .tcp_keepalive_interval(Duration::from_secs(3))
        .tcp_keepalive_retries(3)
        .pool_idle_timeout(Duration::from_secs(30))
        .https_only(true)
        .build()
        .map_err(error)
}

/// What every client of the launcher shares: its name and the way out of the player's network.
pub fn builder() -> reqwest::ClientBuilder {
    let builder = Client::builder().user_agent(agent());
    #[cfg(desktop)]
    let builder = builder.proxy(reqwest::Proxy::custom(crate::proxy::last));
    builder
}

/// Statuses that pass by themselves: a site being updated, a busy relay, a gateway between.
fn passing(status: StatusCode) -> bool {
    matches!(status.as_u16(), 408 | 425 | 429 | 500 | 502 | 503 | 504 | 520..=527)
}
/// What a status other than success means for the player.
fn refusal(status: StatusCode) -> Stop {
    match status {
        StatusCode::UNAUTHORIZED => "Войдите в аккаунт mcDev".into(),
        StatusCode::FORBIDDEN => "Для этого файла требуется доступ на mcDev".into(),
        StatusCode::NOT_FOUND | StatusCode::GONE => Stop::new(Kind::Unavailable, "Публикация или файл больше недоступны"),
        s if passing(s) => Stop::new(Kind::Busy, format!("Сервер временно не отвечает ({}). Повторите через минуту.", s.as_u16())),
        s => format!("Сервис вернул ошибку {}", s.as_u16()).into(),
    }
}
/// The longest answer the launcher reads, in transit and unpacked.
const MOST_JSON: usize = 8 * 1024 * 1024;

/// Asks for the answer in gzip: a shelf of the wardrobe is a tenth of its size then. Files are
/// asked for as they are, their length and their parts are counted.
pub fn pressed(request: reqwest::RequestBuilder) -> reqwest::RequestBuilder {
    request.header(reqwest::header::ACCEPT_ENCODING, "gzip")
}
fn unpressed(bytes: &[u8]) -> Result<Vec<u8>, Stop> {
    use std::io::Read;
    let mut out = Vec::new();
    // Broken off on the way: it is asked for again like any unfinished answer.
    flate2::read::GzDecoder::new(bytes)
        .take(MOST_JSON as u64 + 1)
        .read_to_end(&mut out)
        .map_err(|_| Stop::new(Kind::Busy, "Сервер прислал неполный ответ. Повторите через минуту."))?;
    if out.len() > MOST_JSON {
        return Err("Ответ сервиса слишком велик".into());
    }
    Ok(out)
}
async fn body(mut response: Response) -> Result<Vec<u8>, Stop> {
    let pressed = response.headers().get(reqwest::header::CONTENT_ENCODING).is_some_and(|v| v.as_bytes().eq_ignore_ascii_case(b"gzip"));
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| unanswered(&e))? {
        if bytes.len() + chunk.len() > MOST_JSON {
            return Err("Ответ сервиса слишком велик".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    if pressed { unpressed(&bytes) } else { Ok(bytes) }
}
/// The words of a refusal; nothing when they did not arrive.
pub async fn text(response: Response) -> String {
    body(response).await.map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or_default()
}
async fn read<T: DeserializeOwned>(response: Response) -> Result<T, Stop> {
    if !response.status().is_success() {
        return Err(refusal(response.status()));
    }
    let bytes = body(response).await?;
    // A page of a provider or a gateway in place of the answer is a passing trouble too.
    serde_json::from_slice(&bytes).map_err(|_| Stop::new(Kind::Busy, "Сервер прислал неполный ответ. Повторите через минуту."))
}
pub async fn json<T: DeserializeOwned>(response: Response) -> Result<T> {
    Ok(read(response).await?)
}
/// How long the server asked to wait.
fn retry_after(response: &Response) -> Option<Duration> {
    let seconds = response.headers().get(reqwest::header::RETRY_AFTER)?.to_str().ok()?.trim().parse::<u64>().ok()?;
    Some(Duration::from_secs(seconds.clamp(1, 30)))
}
/// An answer the install cannot go on without. A dropped connection and a site being
/// updated are waited out, every route is asked in turn; a refusal is final at once.
pub async fn patient<T: DeserializeOwned>(
    progress: &Progress,
    client: &Client,
    routes: &[Url],
    token: Option<&str>,
) -> Result<T, Stop> {
    ask(progress, client, routes, &[], token, Duration::from_secs(180)).await
}
/// The same for a question too long for an address: it goes to the site as a form.
pub async fn patient_form<T: DeserializeOwned>(
    progress: &Progress,
    client: &Client,
    url: Url,
    form: &[(&str, &str)],
    token: Option<&str>,
) -> Result<T, Stop> {
    ask(progress, client, &[url], form, token, Duration::from_secs(180)).await
}
/// A form for the site.
pub fn posted(client: &Client, url: Url, form: &[(&str, &str)]) -> reqwest::RequestBuilder {
    marked(client, url).form(form)
}
/// Something that is no plain form, a file for one. The site takes it only with the same mark in the cookie
/// and in the header. The kind of the body is left to the caller: a header set twice goes out twice, and the
/// site believes the first one.
pub fn marked(client: &Client, url: Url) -> reqwest::RequestBuilder {
    let csrf = hex::encode(rand::random::<[u8; 32]>());
    crate::tongue::asked(client.post(url)).header("Cookie", format!("fm_csrf={csrf}")).header("X-CSRF-Token", csrf)
}
async fn ask<T: DeserializeOwned>(
    progress: &Progress,
    client: &Client,
    routes: &[Url],
    form: &[(&str, &str)],
    token: Option<&str>,
    patience: Duration,
) -> Result<T, Stop> {
    let until = Instant::now() + patience;
    let mut pause = Duration::from_secs(1);
    let mut closed: Vec<&Url> = Vec::new();
    loop {
        let mut trouble = None;
        let mut refused = Stop::new(Kind::Unavailable, "Сервис недоступен");
        let mut wait = pause;
        for url in routes.iter().filter(|u| !closed.contains(u)).collect::<Vec<_>>() {
            let mut request = if form.is_empty() { pressed(client.get(url.clone())) } else { posted(client, url.clone(), form) };
            if url.origin().ascii_serialization() == SITE {
                if form.is_empty() {
                    request = crate::tongue::asked(request);
                }
                if let Some(t) = token {
                    request = request.bearer_auth(t);
                }
            }
            let stop = match request.send().await {
                Ok(response) => {
                    wait = wait.max(retry_after(&response).unwrap_or_default());
                    match read(response).await {
                        Ok(value) => return Ok(value),
                        Err(stop) => stop,
                    }
                }
                Err(e) => unanswered(&e),
            };
            if stop.passes() {
                trouble = Some(stop);
            } else {
                closed.push(url);
                refused = stop;
            }
        }
        let Some(trouble) = trouble else {
            return Err(refused);
        };
        if Instant::now() + wait > until {
            return Err(trouble);
        }
        progress("Связь с сервером прервалась, повторяем".into());
        tokio::time::sleep(wait).await;
        pause = (pause * 2).min(Duration::from_secs(20));
    }
}
pub fn site_url(path: &str) -> Result<Url> {
    if !path.starts_with('/') || path.starts_with("//") || path.contains('\\') {
        return Err("Неверный путь mcDev".into());
    }
    Url::parse(&format!("{SITE}{path}")).map_err(error)
}
/// An address of the site as it is today: the former one only sends on to it, and a request of
/// the launcher is not sent on.
pub fn todays(address: &str) -> String {
    match address.strip_prefix(FORMER_SITE) {
        Some(rest) if rest.is_empty() || rest.starts_with(['/', '?']) => format!("{SITE}{rest}"),
        _ => address.to_owned(),
    }
}
pub async fn get<T: DeserializeOwned>(client: &Client, url: Url, token: Option<&str>) -> Result<T> {
    let mut req = pressed(client.get(url));
    if let Some(t) = token {
        req = req.bearer_auth(t)
    }
    json(req.send().await.map_err(|e| unanswered(&e))?).await
}
/// Original hosts the catalog may name for a file: the same list the site mirror
/// copies from, so a player can fetch the bytes directly when the site cannot.
fn origin_url(url: &Url) -> bool {
    url.host_str().is_some_and(|h| {
        matches!(
            h,
            "cdn.modrinth.com"
                | "cdn-raw.modrinth.com"
                | "github.com"
                | "codeload.github.com"
                | "objects.githubusercontent.com"
                | "release-assets.githubusercontent.com"
                | "raw.githubusercontent.com"
                | "gitlab.com"
        )
    })
}
fn delivery_url(url: &Url) -> bool {
    url.scheme() == "https"
        && url.username().is_empty()
        && url.password().is_none()
        && url.port().is_none()
        && (url.origin().ascii_serialization() == SITE || origin_url(url))
}
/// Both site routes stream the bytes directly. For cold catalog files the
/// relay can also fetch a validated original while the mirror is filling. Last comes
/// the site's relay of the original itself, which needs neither the catalog nor the mirror.
pub fn sources(site: Url, originals: &[String]) -> Vec<Url> {
    let mut relay = site.clone();
    relay.query_pairs_mut().append_pair("relay", "1");
    let mut list = vec![site, relay];
    for raw in originals.iter().take(6) {
        match Url::parse(raw) {
            Ok(u) if delivery_url(&u) && origin_url(&u) && !list.contains(&u) => list.push(u),
            _ => {}
        }
    }
    let relayed: Vec<Url> = list[2..]
        .iter()
        .filter(|u| u.host_str() == Some("cdn.modrinth.com") && u.query().is_none())
        .filter_map(upstream)
        .collect();
    list.extend(relayed);
    list
}
/// The site's relay of a public file at its own address.
pub fn upstream(url: &Url) -> Option<Url> {
    let mut relay = site_url("/api/launcher/upstream").ok()?;
    relay.query_pairs_mut().append_pair("url", url.as_str());
    Some(relay)
}
/// Hosts the game installer reads Minecraft, Java and the loaders from: the same list
/// the site relays for players who cannot reach them.
const GAME_HOSTS: &[&str] = &[
    "piston-meta.mojang.com",
    "piston-data.mojang.com",
    "launchermeta.mojang.com",
    "launcher.mojang.com",
    "libraries.minecraft.net",
    "resources.download.minecraft.net",
    "maven.minecraftforge.net",
    "files.minecraftforge.net",
    "maven.neoforged.net",
    "meta.fabricmc.net",
    "maven.fabricmc.net",
    "meta.quiltmc.org",
    "maven.quiltmc.org",
    "repo1.maven.org",
    "repo.maven.apache.org",
    "meta.legacyfabric.net",
    "maven.legacyfabric.net",
    "meta.babric.glass-launcher.net",
    "maven.glass-launcher.net",
    "meta.prismlauncher.org",
];

/// The site relay for a game file: the installer asks it after the file's own host
/// fails, and checks the bytes against the version manifest either way.
pub fn game_mirror(raw: &str) -> Option<String> {
    let url = Url::parse(raw).ok()?;
    let host = url.host_str()?;
    if url.scheme() != "https"
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || !GAME_HOSTS.contains(&host)
    {
        return None;
    }
    upstream(&url).map(Into::into)
}

/// One line of progress for the interface: what is happening and, when it can be
/// measured, the bytes or files done of their total and the step of several.
#[derive(serde::Serialize, Clone, Debug, Default, PartialEq)]
pub struct Report {
    pub text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub done: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub files: Option<[u64; 2]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub step: Option<[u64; 2]>,
}
impl From<&str> for Report {
    fn from(text: &str) -> Self {
        Report {
            text: text.into(),
            ..Default::default()
        }
    }
}
impl From<String> for Report {
    fn from(text: String) -> Self {
        Report {
            text,
            ..Default::default()
        }
    }
}
pub type Progress = dyn Fn(Report) + Send + Sync;

/// Bytes and files of one measured step, shown to the player a few times a second.
pub struct Meter<'a> {
    progress: &'a Progress,
    text: String,
    total: u64,
    files: u64,
    done: std::sync::atomic::AtomicU64,
    files_done: std::sync::atomic::AtomicU64,
    waiting: std::sync::atomic::AtomicBool,
    shown: std::sync::Mutex<Option<Instant>>,
}
impl<'a> Meter<'a> {
    pub fn new(progress: &'a Progress, text: impl Into<String>, total: u64, files: u64) -> Self {
        let meter = Meter {
            progress,
            text: text.into(),
            total,
            files,
            done: Default::default(),
            files_done: Default::default(),
            waiting: Default::default(),
            shown: Default::default(),
        };
        meter.show(true);
        meter
    }
    pub fn add(&self, bytes: u64) {
        self.done
            .fetch_add(bytes, std::sync::atomic::Ordering::Relaxed);
        let waited = self.waiting.swap(false, std::sync::atomic::Ordering::Relaxed);
        self.show(waited);
    }
    /// No source delivers now: the player sees that the launcher waits, not that it hangs.
    fn wait(&self) {
        if !self.waiting.swap(true, std::sync::atomic::Ordering::Relaxed) {
            self.show(true);
        }
    }
    pub fn file_done(&self) {
        self.files_done
            .fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        self.show(true);
    }
    fn show(&self, force: bool) {
        use std::sync::atomic::Ordering::Relaxed;
        let now = Instant::now();
        {
            let mut shown = self.shown.lock().unwrap_or_else(|e| e.into_inner());
            if !force && shown.is_some_and(|t| now.duration_since(t) < Duration::from_millis(250)) {
                return;
            }
            *shown = Some(now);
        }
        (self.progress)(Report {
            text: if self.waiting.load(Relaxed) {
                format!("{}: связь прервалась, ждём", self.text)
            } else {
                self.text.clone()
            },
            done: Some(self.done.load(Relaxed).min(self.total)),
            total: Some(self.total),
            files: (self.files > 1).then(|| [self.files_done.load(Relaxed), self.files]),
            step: None,
        });
    }
}

#[derive(Default, Clone, Copy)]
struct Health {
    failures: u32,
    until: Option<Instant>,
}
// Routes that failed recently wait their turn for the rest of the session, so one
// unreachable host does not slow every file of a large pack.
static HEALTH: std::sync::OnceLock<std::sync::Mutex<std::collections::HashMap<String, Health>>> =
    std::sync::OnceLock::new();
fn route(url: &Url) -> String {
    let way = if url.path() == "/api/launcher/upstream" {
        "+upstream"
    } else if url.query_pairs().any(|(k, v)| k == "relay" && v == "1") {
        "+relay"
    } else {
        ""
    };
    format!("{}{way}", url.host_str().unwrap_or_default())
}
fn ranked(sources: &[Url]) -> Vec<&Url> {
    let now = Instant::now();
    let map = HEALTH
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    let mut list: Vec<(bool, usize, &Url)> = sources
        .iter()
        .enumerate()
        .map(|(i, u)| {
            let cooling = map
                .get(&route(u))
                .and_then(|h| h.until)
                .is_some_and(|t| t > now);
            (cooling, i, u)
        })
        .collect();
    list.sort_by_key(|(cooling, i, _)| (*cooling, *i));
    list.into_iter().map(|(_, _, u)| u).collect()
}
fn remember(url: &Url, ok: bool) {
    let mut map = HEALTH
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    let h = map.entry(route(url)).or_default();
    if ok {
        *h = Health::default();
    } else {
        h.failures = h.failures.saturating_add(1);
        let pause = (15 * u64::from(h.failures)).min(300);
        h.until = Some(Instant::now() + Duration::from_secs(pause));
    }
}
/// A file as somebody has described it. Where there is a hash, the hash decides: the lists of
/// some packs name a size that is off by a few bytes or not at all (0), and the file is right.
#[derive(Clone, Copy)]
pub struct Artifact<'a> {
    pub size: u64,
    pub sha512: &'a str,
    pub sha256: &'a str,
}
impl Artifact<'_> {
    fn digest(&self) -> Result<Option<&str>> {
        let d = if !self.sha512.is_empty() {
            Some((self.sha512, 128))
        } else if !self.sha256.is_empty() {
            Some((self.sha256, 64))
        } else {
            None
        };
        if let Some((hash, len)) = d {
            if hash.len() != len || !hash.bytes().all(|c| c.is_ascii_hexdigit()) {
                return Err("Некорректный хеш каталога".into());
            }
        }
        Ok(d.map(|(hash, _)| hash))
    }
    /// How long the file may be at most.
    fn most(&self) -> u64 {
        match (self.sha512.is_empty() && self.sha256.is_empty(), self.size) {
            (true, size) => size,
            (_, 0) => MAX_FILE,
            (_, size) => (size + size / 2 + (4 << 20)).min(MAX_FILE),
        }
    }
    /// Whether a file of this length may be the one.
    fn fits(&self, length: u64) -> bool {
        length == self.size || length <= self.most() && self.most() != self.size
    }
    /// Whether the file at `path` already has the size and hash of the artifact.
    pub fn matches(&self, path: &Path) -> Result<bool> {
        self.digest()?;
        Ok(unheld(|| self.verify(path)).map_err(Stop::from)?)
    }
    fn verify(&self, path: &Path) -> io::Result<bool> {
        let mut f = match std::fs::File::open(path) {
            Ok(f) => f,
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(false),
            Err(e) => return Err(e),
        };
        if !self.fits(f.metadata()?.len()) {
            return Ok(false);
        }
        if !self.sha512.is_empty() {
            let mut h = Sha512::new();
            io::copy(&mut f, &mut h)?;
            return Ok(hex::encode(h.finalize()).eq_ignore_ascii_case(self.sha512));
        }
        if !self.sha256.is_empty() {
            let mut h = Sha256::new();
            io::copy(&mut f, &mut h)?;
            return Ok(hex::encode(h.finalize()).eq_ignore_ascii_case(self.sha256));
        }
        Ok(true)
    }
}
/// How one request for a file ended. Troubles of this computer are errors instead.
enum Transfer {
    Ready,
    /// The route asks to come back a little later.
    Wait(Duration),
    Failed(Stop),
}
async fn transfer(
    client: &Client,
    origin: &Url,
    part: &Path,
    artifact: Artifact<'_>,
    token: Option<&str>,
    allowed: fn(&Url) -> bool,
    meter: Option<&Meter<'_>>,
    counted: &mut u64,
) -> Result<Transfer, Stop> {
    use reqwest::header::{CONTENT_RANGE, LOCATION, RANGE};
    use std::fs;
    let mut url = origin.clone();
    let offset = length(part);
    for _ in 0..6 {
        if !allowed(&url) {
            return Ok(Transfer::Failed("Источник доставки не разрешён".into()));
        }
        let mut req = client.get(url.clone());
        if let Some(t) = token.filter(|_| {
            url.origin().ascii_serialization() == SITE
                && url.path().starts_with("/api/launcher/files/")
        }) {
            req = req.bearer_auth(t)
        }
        if offset > 0 {
            req = req.header(RANGE, format!("bytes={offset}-"))
        }
        let mut res = match req.send().await {
            Ok(res) => res,
            Err(e) => return Ok(Transfer::Failed(unanswered(&e))),
        };
        let status = res.status();
        if status.is_redirection() {
            let next = res.headers().get(LOCATION).and_then(|v| v.to_str().ok()).and_then(|v| url.join(&todays(v)).ok());
            match next {
                Some(next) => url = next,
                None => return Ok(Transfer::Failed(Stop::new(Kind::Busy, "Пустой адрес загрузки"))),
            }
            continue;
        }
        if status.as_u16() == 202 || matches!(status.as_u16(), 429 | 503) && retry_after(&res).is_some() {
            return Ok(Transfer::Wait(retry_after(&res).unwrap_or(Duration::from_secs(3))));
        }
        let append = match status {
            StatusCode::OK => false,
            StatusCode::PARTIAL_CONTENT if offset > 0 => {
                let rest = res.headers().get(CONTENT_RANGE).and_then(|v| v.to_str().ok());
                let whole = rest.and_then(|v| v.rsplit_once('/')?.1.parse::<u64>().ok()).filter(|n| *n > offset && artifact.fits(*n));
                if whole.is_none() || rest != whole.map(|n| format!("bytes {offset}-{}/{n}", n - 1)).as_deref() {
                    return Ok(Transfer::Failed("Размер файла отличается от каталога".into()));
                }
                true
            }
            // The part is all there is, where the list promised more, or it is of another file.
            StatusCode::RANGE_NOT_SATISFIABLE if offset > 0 => {
                if unheld_file(|| artifact.verify(part)).await? {
                    return Ok(Transfer::Ready);
                }
                drop_part(part).await?;
                return Ok(Transfer::Failed(Stop::new(Kind::Busy, "Сервер не продолжил загрузку с места обрыва")));
            }
            status => return Ok(Transfer::Failed(refusal(status))),
        };
        let mut wrote = if append { offset } else { 0 };
        let whole = res.content_length().map(|n| wrote + n);
        if whole.is_some_and(|n| !artifact.fits(n)) {
            return Ok(Transfer::Failed("Размер файла отличается от каталога".into()));
        }
        let mut out = unheld_file(|| {
            fs::OpenOptions::new()
                .create(true)
                .write(true)
                .truncate(!append)
                .append(append)
                .open(part)
        })
        .await?;
        let mut pace = Pace::new(Instant::now());
        loop {
            let chunk = match res.chunk().await {
                Ok(Some(chunk)) => chunk,
                Ok(None) => break,
                Err(e) => return Ok(Transfer::Failed(unanswered(&e))),
            };
            wrote += chunk.len() as u64;
            if wrote > artifact.most() {
                return Ok(Transfer::Failed("Размер файла отличается от каталога".into()));
            }
            out.write_all(&chunk)?;
            // Bytes fetched again after a restart were counted the first time.
            if let Some(m) = meter.filter(|_| wrote > *counted) {
                m.add(wrote - *counted);
                *counted = wrote;
            }
            if pace.crawls(Instant::now(), chunk.len()) && whole.is_some_and(|n| wrote < n) {
                return Ok(Transfer::Failed(Stop::new(Kind::Offline, "Файл приходит слишком медленно")));
            }
        }
        if whole.map_or(!artifact.fits(wrote), |n| n != wrote) {
            return Ok(Transfer::Failed(Stop::new(Kind::Offline, "Файл загружен не полностью")));
        }
        out.sync_all()?;
        return Ok(Transfer::Ready);
    }
    Ok(Transfer::Failed(Stop::new(Kind::Busy, "Слишком много перенаправлений файла")))
}
fn length(path: &Path) -> u64 {
    std::fs::metadata(path).map_or(0, |m| m.len())
}
/// How long a download goes on without one new byte: a router restarts and the site is
/// updated in less.
pub const QUIET: Duration = Duration::from_secs(240);

/// Brings a file to `path` through the first source that delivers its exact bytes. What
/// has arrived stays in the cache, so a repeated call goes on from there.
pub async fn download(
    client: &Client,
    sources: &[Url],
    path: &Path,
    artifact: Artifact<'_>,
    token: Option<&str>,
    cache: &Path,
    meter: Option<&Meter<'_>>,
) -> Result<(), Stop> {
    if sources
        .first()
        .map_or(true, |u| u.origin().ascii_serialization() != SITE)
        || !sources.iter().all(delivery_url)
    {
        return Err("Файл не относится к каталогу mcDev".into());
    }
    deliver(client, sources, path, artifact, token, cache, meter, delivery_url, QUIET).await
}
/// Brings a file of a library the launcher itself needs: from its own host, or through the site for
/// a player who cannot reach that one. The hash is written in the launcher.
#[cfg(windows)]
pub async fn library(client: &Client, url: &str, path: &Path, artifact: Artifact<'_>, cache: &Path, meter: Option<&Meter<'_>>) -> Result<(), Stop> {
    let own = Url::parse(url).map_err(error)?;
    let relay = upstream(&own).ok_or("Источники файла недоступны")?;
    let allowed = |url: &Url| delivery_url(url) || game_mirror(url.as_str()).is_some();
    deliver(client, &[own, relay], path, artifact, None, cache, meter, allowed, QUIET).await
}
#[allow(clippy::too_many_arguments)]
async fn deliver(
    client: &Client,
    sources: &[Url],
    path: &Path,
    artifact: Artifact<'_>,
    token: Option<&str>,
    cache: &Path,
    meter: Option<&Meter<'_>>,
    allowed: fn(&Url) -> bool,
    quiet: Duration,
) -> Result<(), Stop> {
    use std::fs;
    let digest = artifact.digest()?;
    if artifact.size == 0 && digest.is_none() || artifact.size > MAX_FILE {
        return Err("Размер файла выходит за пределы установки".into());
    }
    let object = digest.map(|s| cache.join(&s[..2]).join(s.to_lowercase()));
    let _turn = Turn::wait(object.as_deref().unwrap_or(path)).await;
    if let Some(obj) = &object {
        fs::create_dir_all(obj.parent().unwrap())?;
        if unheld_file(|| artifact.verify(obj)).await? {
            // The caller may keep the file in the cache itself.
            if obj != path {
                unheld_file(|| fs::copy(obj, path)).await?;
            }
            if let Some(m) = meter {
                m.add(artifact.size);
            }
            return Ok(());
        }
    }
    let part = object.as_deref().unwrap_or(path).with_extension("partial");
    // Sources that refuse this file or sent other bytes are not asked again.
    let mut spent: Vec<&Url> = Vec::new();
    let mut refused = Stop::new(Kind::Unavailable, "Источники файла недоступны");
    let mut trouble = None;
    let mut wrong = 0;
    let mut counted = 0u64;
    let mut heard = Instant::now();
    let mut pause = Duration::from_secs(1);
    'search: loop {
        for url in ranked(sources) {
            if spent.contains(&url) {
                continue;
            }
            let had = length(&part);
            if had >= artifact.size.max(1) {
                if unheld_file(|| artifact.verify(&part)).await? {
                    break 'search;
                }
                // Longer than the list says, it may be the beginning of a longer file.
                if had == artifact.size || had >= artifact.most() {
                    drop_part(&part).await?;
                }
            }
            let had = length(&part);
            // Wait for the mirror to prepare a cold file only while no other route
            // is left; otherwise try the next one after a short while.
            let others = sources.len() - spent.len() > 1;
            let patience = Instant::now() + if others { quiet.min(Duration::from_secs(45)) } else { quiet };
            let failed = loop {
                match transfer(client, url, &part, artifact, token, allowed, meter, &mut counted).await? {
                    Transfer::Ready => break None,
                    Transfer::Failed(stop) => break Some(stop),
                    Transfer::Wait(delay) if Instant::now() + delay > patience => {
                        break Some(Stop::new(Kind::Busy, "mcDev ещё готовит файл"));
                    }
                    Transfer::Wait(delay) => tokio::time::sleep(delay).await,
                }
            };
            if length(&part) > had {
                heard = Instant::now();
                pause = Duration::from_secs(1);
            }
            match failed {
                None if unheld_file(|| artifact.verify(&part)).await? => {
                    remember(url, true);
                    break 'search;
                }
                None => {
                    // The route is wrong when the whole file came from it; a part begun by
                    // another route or before a power cut proves nothing yet, nor does one that is gone.
                    let came = drop_part(&part).await?;
                    wrong += 1;
                    if came && had == 0 || wrong > 4 {
                        spent.push(url);
                        refused.message = "Контрольная сумма файла не совпала с каталогом".into();
                    }
                }
                Some(stop) if stop.passes() => {
                    remember(url, false);
                    trouble = Some(stop);
                }
                Some(stop) => {
                    spent.push(url);
                    // A plain "not found" says less than any other refusal.
                    if stop.kind == Kind::Final || spent.len() == 1 {
                        refused.message = stop.message;
                    }
                }
            }
        }
        if spent.len() == sources.len() {
            return Err(refused);
        }
        if heard.elapsed() > quiet {
            return Err(trouble.unwrap_or(refused));
        }
        if let Some(m) = meter {
            m.wait();
        }
        tokio::time::sleep(pause).await;
        pause = (pause * 2).min(Duration::from_secs(20));
    }
    if let Some(m) = meter.filter(|_| artifact.size > counted) {
        m.add(artifact.size - counted);
    }
    let file = object.as_deref().unwrap_or(path);
    // A rename replaces the bytes an earlier object of this name held.
    unheld_file(|| fs::rename(&part, file)).await?;
    if file != path {
        unheld_file(|| fs::copy(file, path)).await?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_crawling_route_is_left() {
        let start = Instant::now();
        let at = |secs: u64| start + Duration::from_secs(secs);
        let mut slow = Pace::new(start);
        // Two kilobytes a second are slow, but they arrive.
        assert!((1..200).all(|s| !slow.crawls(at(s), 2048)));
        let mut dead = Pace::new(start);
        assert!((1..40).all(|s| !dead.crawls(at(s), 16)));
        assert!(dead.crawls(at(40), 16));
        // A long line that stopped and a line that wakes up are told apart by the newest minute.
        assert!(!dead.crawls(at(41), 1 << 20));
        assert!(!dead.crawls(at(80), 16));
        assert!(dead.crawls(at(120), 16));
    }

    #[test]
    fn verified_cache_works_without_a_request() {
        let root = tempfile::tempdir().unwrap();
        let data = b"verified object";
        let hash = hex::encode(Sha512::digest(data));
        let cache = root.path().join("objects");
        let object = cache.join(&hash[..2]).join(&hash);
        std::fs::create_dir_all(object.parent().unwrap()).unwrap();
        std::fs::write(&object, data).unwrap();
        let target = root.path().join("restored.jar");
        let artifact = Artifact {
            size: data.len() as u64,
            sha512: &hash,
            sha256: "",
        };
        assert!(artifact.verify(&object).unwrap());
        tauri::async_runtime::block_on(download(
            &client().unwrap(),
            &sources(
                site_url("/api/launcher/releases/nonexistent/version/file").unwrap(),
                &[],
            ),
            &target,
            artifact,
            None,
            &cache,
            None,
        ))
        .unwrap();
        assert_eq!(std::fs::read(target).unwrap(), data);
        std::fs::write(&object, vec![0; data.len()]).unwrap();
        assert!(!artifact.verify(&object).unwrap());
    }
    #[test]
    fn game_files_have_a_site_relay() {
        assert_eq!(
            game_mirror("https://piston-data.mojang.com/v1/objects/ab12/client.jar").as_deref(),
            Some("https://mcdev.su/api/launcher/upstream?url=https%3A%2F%2Fpiston-data.mojang.com%2Fv1%2Fobjects%2Fab12%2Fclient.jar")
        );
        assert!(game_mirror("https://maven.minecraftforge.net/net/minecraftforge/forge/x.jar").is_some());
        for other in [
            "http://piston-data.mojang.com/x.jar",
            "https://evil.example/x.jar",
            "https://piston-data.mojang.com:444/x.jar",
            "https://piston-data.mojang.com/x.jar?a=1",
            "https://cdn.modrinth.com/data/x.jar",
        ] {
            assert_eq!(game_mirror(other), None, "{other}");
        }
    }
    #[test]
    fn meter_counts_each_byte_once() {
        let seen = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let log = seen.clone();
        let progress = move |r: Report| log.lock().unwrap().push(r);
        let meter = Meter::new(&progress, "Файлы сборки", 100, 2);
        meter.add(30);
        meter.file_done();
        meter.add(500);
        meter.file_done();
        let seen = seen.lock().unwrap();
        let last = seen.last().unwrap();
        assert_eq!((last.done, last.total, last.files), (Some(100), Some(100), Some([2, 2])));
        assert_eq!(seen[0].done, Some(0));
        assert!(seen.len() >= 3, "every finished file is shown");
    }
    #[test]
    fn the_former_address_leads_to_the_one_of_today() {
        for (named, today) in [
            ("https://forum-minecraft.ru/api/yggdrasil", "https://mcdev.su/api/yggdrasil"),
            ("https://forum-minecraft.ru", "https://mcdev.su"),
            ("https://mcdev.su/a", "https://mcdev.su/a"),
            ("/launcher/download/x", "/launcher/download/x"),
            ("https://forum-minecraft.ru.example/a", "https://forum-minecraft.ru.example/a"),
            ("http://forum-minecraft.ru/a", "http://forum-minecraft.ru/a"),
        ] {
            assert_eq!(todays(named), today);
        }
    }
    #[test]
    fn delivery_routes_and_their_order() {
        let site = site_url("/api/launcher/releases/p/v/f?member=ab").unwrap();
        let list = sources(
            site.clone(),
            &[
                "https://cdn.modrinth.com/data/p/versions/v/a.jar".into(),
                "https://evil.example/a.jar".into(),
                "http://github.com/a.jar".into(),
                "https://cdn.modrinth.com/data/p/versions/v/a.jar".into(),
            ],
        );
        let shown: Vec<&str> = list.iter().map(Url::as_str).collect();
        assert_eq!(
            shown,
            [
                "https://mcdev.su/api/launcher/releases/p/v/f?member=ab",
                "https://mcdev.su/api/launcher/releases/p/v/f?member=ab&relay=1",
                "https://cdn.modrinth.com/data/p/versions/v/a.jar",
                "https://mcdev.su/api/launcher/upstream?url=https%3A%2F%2Fcdn.modrinth.com%2Fdata%2Fp%2Fversions%2Fv%2Fa.jar",
            ]
        );
        assert!(list.iter().all(delivery_url));
        for other in ["https://bucket.regru.cloud/file", "https://mcdev.su.example/file", "https://mcdev.su:444/file", "http://mcdev.su/file"] {
            assert!(!delivery_url(&Url::parse(other).unwrap()), "{other}");
        }
        // A route that failed waits behind the others until it recovers.
        remember(&list[0], false);
        assert_eq!(ranked(&list)[0], &list[1]);
        assert_eq!(ranked(&list).last(), Some(&&list[0]));
        remember(&list[0], true);
        assert_eq!(ranked(&list)[0], &list[0]);
        // Only the site may be the first route.
        let artifact = Artifact {
            size: 1,
            sha512: "",
            sha256: "",
        };
        let outside = vec![Url::parse("https://cdn.modrinth.com/x.jar").unwrap()];
        let root = tempfile::tempdir().unwrap();
        let refused = tauri::async_runtime::block_on(download(
            &client().unwrap(),
            &outside,
            &root.path().join("x.jar"),
            artifact,
            None,
            root.path(),
            None,
        ));
        assert!(refused.is_err());
    }

    /// A server that gives one prepared reply per connection and notes what it was asked.
    fn answers(replies: Vec<Vec<u8>>) -> (String, std::thread::JoinHandle<Vec<String>>) {
        use std::io::Read;
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let server = std::thread::spawn(move || {
            let mut asked = Vec::new();
            for reply in replies {
                let mut stream = listener.accept().unwrap().0;
                let mut request = [0; 4096];
                let n = stream.read(&mut request).unwrap();
                asked.push(String::from_utf8_lossy(&request[..n]).to_ascii_lowercase());
                let _ = stream.write_all(&reply);
            }
            asked
        });
        (base, server)
    }
    fn reply(head: &str, body: &[u8]) -> Vec<u8> {
        [format!("HTTP/1.1 {head}\r\nConnection: close\r\n\r\n").as_bytes(), body].concat()
    }
    fn local(url: &Url) -> bool {
        url.host_str() == Some("127.0.0.1")
    }
    fn gzip(body: &[u8]) -> Vec<u8> {
        let mut out = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
        out.write_all(body).unwrap();
        out.finish().unwrap()
    }
    #[test]
    fn answers_come_in_gzip_and_broken_ones_are_asked_for_again() {
        let whole = gzip(r#"{"items":["Крылья","Нимб"]}"#.as_bytes());
        let (base, server) = answers(vec![
            reply("200 OK\r\nContent-Encoding: gzip", &whole[..whole.len() / 2]),
            reply("200 OK\r\nContent-Encoding: gzip", &whole),
            reply("200 OK", r#"{"items":["Плащ"]}"#.as_bytes()),
            reply("403 Forbidden\r\nContent-Encoding: gzip", &gzip("Нужна подписка".as_bytes())),
        ]);
        tauri::async_runtime::block_on(async {
            let client = Client::new();
            let url = Url::parse(&base).unwrap();
            let first: serde_json::Value = patient(&|_| {}, &client, &[url.clone()], None).await.unwrap();
            assert_eq!(first["items"][1], "Нимб");
            let plain: serde_json::Value = get(&client, url.clone(), None).await.unwrap();
            assert_eq!(plain["items"][0], "Плащ");
            let refused = pressed(client.get(url)).send().await.unwrap();
            assert_eq!(text(refused).await, "Нужна подписка");
        });
        assert!(server.join().unwrap().iter().all(|asked| asked.contains("accept-encoding: gzip")));
    }
    fn bring(sources: &[Url], path: &Path, artifact: Artifact<'_>, cache: &Path, quiet: u64) -> Result<(), Stop> {
        tauri::async_runtime::block_on(deliver(
            &Client::builder().redirect(reqwest::redirect::Policy::none()).build().unwrap(),
            sources,
            path,
            artifact,
            None,
            cache,
            None,
            local,
            Duration::from_secs(quiet),
        ))
    }
    #[test]
    fn a_cut_download_goes_on_and_passes_over_bad_sources() {
        let data = b"0123456789";
        let hash = hex::encode(Sha512::digest(data));
        let artifact = Artifact { size: 10, sha512: &hash, sha256: "" };
        let root = tempfile::tempdir().unwrap();
        let (good, first) = answers(vec![
            reply("502 Bad Gateway\r\nContent-Length: 0", b""),
            reply("200 OK\r\nContent-Length: 10", b"0123"),
            reply("206 Partial Content\r\nContent-Range: bytes 4-9/10\r\nContent-Length: 6", b"456789"),
        ]);
        // Other bytes of the right size, asked once.
        let (bad, second) = answers(vec![reply("200 OK\r\nContent-Length: 10", b"abcdefghij")]);
        let sources = [Url::parse(&format!("{bad}/a")).unwrap(), Url::parse(&format!("{good}/a")).unwrap()];
        let target = root.path().join("a.jar");
        bring(&sources, &target, artifact, &root.path().join("objects"), 30).unwrap();
        assert_eq!(std::fs::read(&target).unwrap(), data);
        assert!(first.join().unwrap()[2].contains("range: bytes=4-"));
        assert_eq!(second.join().unwrap().len(), 1);
    }
    #[test]
    fn one_file_is_brought_once_for_all_who_want_it() {
        let data = b"0123456789";
        let hash = hex::encode(Sha512::digest(data));
        let root = tempfile::tempdir().unwrap();
        // The server has one answer: a second request would wait for it in vain.
        let (site, server) = answers(vec![reply("200 OK\r\nContent-Length: 10", data)]);
        let sources = [Url::parse(&format!("{site}/a")).unwrap()];
        let cache = root.path().join("objects");
        let client = Client::builder().redirect(reqwest::redirect::Policy::none()).build().unwrap();
        let artifact = Artifact { size: 10, sha512: &hash, sha256: "" };
        let targets = ["a", "b", "c"].map(|name| root.path().join(name));
        let one = |path| deliver(&client, &sources, path, artifact, None, &cache, None, local, Duration::from_secs(5));
        let (a, b, c) = tauri::async_runtime::block_on(async { tokio::join!(one(&targets[0]), one(&targets[1]), one(&targets[2])) });
        a.and(b).and(c).unwrap();
        assert!(targets.iter().all(|path| std::fs::read(path).unwrap() == data));
        assert_eq!(server.join().unwrap().len(), 1);
        assert!(!UNDERWAY.lock().unwrap().keys().any(|path| path.starts_with(root.path())), "nothing is remembered of a finished one");
        // A part somebody has taken away is not missed.
        let gone = root.path().join("x.partial");
        assert!(!tauri::async_runtime::block_on(drop_part(&gone)).unwrap());
        std::fs::write(&gone, b"1").unwrap();
        assert!(tauri::async_runtime::block_on(drop_part(&gone)).unwrap() && !gone.exists());
    }
    #[test]
    fn the_hash_decides_and_not_the_size_in_a_list() {
        let data = b"0123456789";
        let hash = hex::encode(Sha512::digest(data));
        let root = tempfile::tempdir().unwrap();
        // The list of a pack says a little less, a little more or nothing at all.
        for size in [8, 13, 0] {
            let (site, server) = answers(vec![
                reply("200 OK\r\nContent-Length: 10", b"0123"),
                reply("206 Partial Content\r\nContent-Range: bytes 4-9/10\r\nContent-Length: 6", b"456789"),
            ]);
            let sources = [Url::parse(&format!("{site}/a")).unwrap()];
            let (target, cache) = (root.path().join(format!("{size}.jar")), root.path().join(format!("objects-{size}")));
            bring(&sources, &target, Artifact { size, sha512: &hash, sha256: "" }, &cache, 30).unwrap();
            assert_eq!(std::fs::read(&target).unwrap(), data, "{size}");
            assert!(server.join().unwrap()[1].contains("range: bytes=4-"), "{size}");
            // The next pack takes it from the cache, whatever its list says.
            bring(&sources, &target, Artifact { size: 11, sha512: &hash, sha256: "" }, &cache, 0).unwrap();
        }
        // The computer went off with the last byte: the part is the file already.
        let (site, server) = answers(vec![reply("416 Range Not Satisfiable\r\nContent-Length: 0", b"")]);
        let cache = root.path().join("objects-416");
        let object = cache.join(&hash[..2]).join(&hash);
        std::fs::create_dir_all(object.parent().unwrap()).unwrap();
        std::fs::write(object.with_extension("partial"), data).unwrap();
        bring(&[Url::parse(&site).unwrap()], &root.path().join("c"), Artifact { size: 13, sha512: &hash, sha256: "" }, &cache, 0).unwrap();
        assert!(server.join().unwrap()[0].contains("range: bytes=10-") && object.is_file());
        // Without a hash the size is all there is.
        let (site, server) = answers(vec![reply("200 OK\r\nContent-Length: 10", data)]);
        let stop = bring(&[Url::parse(&site).unwrap()], &root.path().join("b"), Artifact { size: 9, sha512: "", sha256: "" }, root.path(), 0).unwrap_err();
        assert_eq!((stop.kind, stop.message.as_str()), (Kind::Unavailable, "Размер файла отличается от каталога"));
        server.join().unwrap();
        // A file far longer than the list says is not fetched to the end.
        let big = Artifact { size: 100, sha512: &hash, sha256: "" };
        assert!(big.fits(4 << 20) && !big.fits(5 << 20) && Artifact { size: 0, ..big }.fits(1 << 30));
    }
    #[test]
    fn a_vanished_file_is_told_from_a_dropped_connection() {
        let hash = "a".repeat(128);
        let artifact = Artifact { size: 10, sha512: &hash, sha256: "" };
        let root = tempfile::tempdir().unwrap();
        let (gone, server) = answers(vec![reply("410 Gone\r\nContent-Length: 0", b""), reply("404 Not Found\r\nContent-Length: 0", b"")]);
        let sources = [Url::parse(&format!("{gone}/a")).unwrap(), Url::parse(&format!("{gone}/b")).unwrap()];
        let stop = bring(&sources, &root.path().join("a"), artifact, root.path(), 30).unwrap_err();
        assert_eq!(stop.kind, Kind::Unavailable, "{stop}");
        assert_eq!(server.join().unwrap().len(), 2, "nobody is asked twice for a file that is gone");
        // Nothing listens on the port any more.
        let stop = bring(&sources[..1], &root.path().join("b"), artifact, root.path(), 0).unwrap_err();
        assert!(stop.kind == Kind::Offline && stop.passes(), "{stop:?}");
        assert!(!stop.message.contains("http"), "{stop}");
    }
    #[test]
    fn metadata_waits_for_the_site_and_believes_a_refusal() {
        let client = Client::new();
        let quiet = |_: Report| {};
        let ask_for = |base: &str| {
            tauri::async_runtime::block_on(ask::<Vec<u32>>(&quiet, &client, &[Url::parse(base).unwrap()], &[], None, Duration::from_secs(20)))
        };
        let (site, server) = answers(vec![
            reply("503 Unavailable\r\nRetry-After: 1\r\nContent-Length: 0", b""),
            reply("200 OK\r\nContent-Length: 14", b"<html>..."),
            reply("200 OK\r\nContent-Length: 5", b"[1,2]"),
        ]);
        assert_eq!(ask_for(&site).unwrap(), [1, 2]);
        server.join().unwrap();
        let (site, server) = answers(vec![reply("403 Forbidden\r\nContent-Length: 0", b"")]);
        assert_eq!(ask_for(&site).unwrap_err(), "Для этого файла требуется доступ на mcDev".into());
        server.join().unwrap();
    }
    #[cfg(windows)]
    #[test]
    fn a_file_held_for_a_moment_is_waited_for() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = tempfile::tempdir().unwrap();
        let (a, b) = (dir.path().join("a"), dir.path().join("b"));
        std::fs::write(&a, b"x").unwrap();
        let hold = std::fs::OpenOptions::new().read(true).share_mode(0).open(&a).unwrap();
        assert!(held(&std::fs::rename(&a, &b).unwrap_err()));
        let release = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(400));
            drop(hold);
        });
        unheld(|| std::fs::rename(&a, &b)).unwrap();
        release.join().unwrap();
        assert!(b.is_file());
        assert_eq!(Stop::from(io::Error::from_raw_os_error(32)).kind, Kind::Held);
        // The journal learns which line of the launcher the system refused.
        let refused = || -> Result<(), Stop> { Ok(Err::<(), _>(io::Error::from_raw_os_error(161))?) };
        assert!(refused().unwrap_err().detail.contains(" · net.rs:"));
        assert!(Stop::from(io::Error::from_raw_os_error(112)).message.contains("место"));
    }
}
