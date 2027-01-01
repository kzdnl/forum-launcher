use crate::{
    net::{self, error, unheld, Kind, Stop},
    profiles::{self, Profile},
    safepath::{climbs, safe_child, safe_file_name, safe_join, storable_name, storable_path},
    storage,
};
use futures_util::{stream, StreamExt, TryStreamExt};
use reqwest::{Client, Url};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeSet, HashMap, HashSet},
    fs,
    io::{self, Read, Seek, Write},
    path::{Path, PathBuf},
};
type Progress = net::Progress;
type Result<T> = net::Result<T, Stop>;

/// The profile an install made or completed, with the pack files that no source could
/// deliver and that had no replacement: the profile works without them, and the
/// launcher names them so the player knows what is missing.
#[derive(Serialize, Debug)]
pub struct Installed {
    #[serde(flatten)]
    pub profile: Profile,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub skipped: Vec<String>,
    /// What the player should know besides: another release was installed, files were put back.
    #[serde(skip_serializing_if = "String::is_empty")]
    pub note: String,
    /// Files the author of the pack only names: the player fetches them (wanted.rs).
    pub wanted: usize,
    /// Why the archive of the pack could not be looked into: then only its mods were checked.
    #[serde(skip)]
    pub unseen: Option<Stop>,
}
impl From<Profile> for Installed {
    fn from(profile: Profile) -> Self {
        Installed {
            profile,
            skipped: Vec::new(),
            note: String::new(),
            wanted: 0,
            unseen: None,
        }
    }
}

#[derive(Deserialize)]
pub struct Replacement {
    pub filename: String,
    pub url: String,
    pub sha512: String,
    pub size: u64,
    same: bool,
}

/// The project a Modrinth file address belongs to: /data/<project>/versions/...
pub fn modrinth_project(raw: &str) -> Option<String> {
    let u = Url::parse(raw).ok()?;
    if u.scheme() != "https" || u.host_str() != Some("cdn.modrinth.com") {
        return None;
    }
    let mut parts = u.path_segments()?;
    if parts.next()? != "data" {
        return None;
    }
    let project = parts.next()?;
    (parts.next()? == "versions"
        && !project.is_empty()
        && project.len() <= 32
        && project.bytes().all(|c| c.is_ascii_alphanumeric()))
    .then(|| project.to_owned())
}

/// The project and release of a Modrinth file address: /data/<project>/versions/<release>/<file>.
pub fn modrinth_release(raw: &str) -> Option<(String, String)> {
    let project = modrinth_project(raw)?;
    let u = Url::parse(raw).ok()?;
    let release = u.path_segments()?.nth(3)?;
    (!release.is_empty() && release.len() <= 32 && release.bytes().all(|c| c.is_ascii_alphanumeric()))
        .then(|| (project, release.to_owned()))
}
/// Files a build is made of: mods, resource packs and shader packs.
fn build_part(path: &str) -> bool {
    ["mods/", "resourcepacks/", "shaderpacks/"]
        .iter()
        .any(|folder| path.strip_prefix(folder).is_some_and(|name| !name.is_empty() && !name.contains('/')))
}

/// Asks the site for a file by its hash and, when nobody has it, for the newest release
/// of its project for this game and loader, or for the very release another mod names as the
/// one it needs. None when there is none of them.
async fn look_for(
    progress: &Progress,
    client: &Client,
    token: Option<&str>,
    hash: &str,
    project: Option<&str>,
    named: &str,
    (game, loader): (&str, &str),
) -> Result<Option<Replacement>> {
    if !matches!(loader, "forge" | "neoforge" | "fabric" | "quilt") || hash.is_empty() && project.is_none() {
        return Ok(None);
    }
    let mut ask = net::site_url("/api/launcher/replacement")?;
    {
        let mut q = ask.query_pairs_mut();
        q.append_pair("game", game).append_pair("loader", loader);
        if !hash.is_empty() {
            q.append_pair("sha512", hash);
        }
        if let Some(project) = project {
            q.append_pair("project", project);
        }
        if !named.is_empty() {
            q.append_pair("version", named);
        }
    }
    let found: Replacement = match net::patient(progress, client, &[ask], token).await {
        Err(stop) if !stop.passes() => return Ok(None),
        answer => answer?,
    };
    let sound = found.sha512.len() == 128 && found.sha512.bytes().all(|c| c.is_ascii_hexdigit());
    Ok(Some(found).filter(|_| sound))
}
/// Downloads a file the site found, from the site's relay or its own host.
pub async fn bring(client: &Client, found: &Replacement, path: &Path, cache: &Path, meter: Option<&net::Meter<'_>>) -> Result<()> {
    let cdn = Url::parse(&found.url).map_err(error)?;
    let relay = net::upstream(&cdn).ok_or("Неверный адрес замены")?;
    let artifact = net::Artifact {
        size: found.size,
        sha512: &found.sha512,
        sha256: "",
    };
    net::download(client, &[relay, cdn], path, artifact, None, cache, meter).await
}
/// Asks the site for a mod by the id the game calls it, in the versions that would do. It may
/// guess the project wrong: the jar itself tells whether it is the one.
pub async fn by_id(
    progress: &Progress,
    client: &Client,
    token: Option<&str>,
    (game, loader): (&str, &str),
    id: &str,
    range: &str,
) -> Result<Option<Replacement>> {
    let mut ask = net::site_url("/api/launcher/replacement")?;
    ask.query_pairs_mut().append_pair("game", game).append_pair("loader", loader).append_pair("mod", id);
    if !matches!(range, "" | "*") {
        ask.query_pairs_mut().append_pair("range", range);
    }
    match net::patient(progress, client, &[ask], token).await {
        Err(stop) if !stop.passes() => Ok(None),
        answer => answer.map(Some),
    }
}
/// A pack file none of its sources delivered: the site looks for the same file by its
/// hash, then for the newest release of its project for this game and loader. Returns
/// the paths the file now has, or None when there is no replacement, so the pack
/// installs without it. A failure to reach the site stays an error: the install can
/// be continued later, and nothing is skipped because of a dropped connection.
async fn replace(
    progress: &Progress,
    client: &Client,
    token: Option<&str>,
    hash: &str,
    originals: &[String],
    target: (&str, &str),
    paths: &[PathBuf],
    cache: &Path,
) -> Result<Option<Vec<PathBuf>>> {
    let project = originals.iter().find_map(|u| modrinth_project(u));
    let Some(found) = look_for(progress, client, token, hash, project.as_deref(), "", target).await? else {
        return Ok(None);
    };
    let placed: Vec<PathBuf> = if found.same && found.sha512.eq_ignore_ascii_case(hash) {
        paths.to_vec()
    } else {
        // Another release of the project stands in for a mod under its own name; other
        // kinds of files need the exact bytes the pack named.
        let name = storable_name(&found.filename);
        let in_mods = |p: &PathBuf| p.parent().and_then(|d| d.file_name()).is_some_and(|d| d == "mods");
        if !name.to_ascii_lowercase().ends_with(".jar") || !paths.iter().all(in_mods) {
            return Ok(None);
        }
        let placed: Vec<PathBuf> = paths.iter().map(|p| p.with_file_name(&name)).collect();
        if placed.iter().any(|p| p.exists()) {
            // The pack already brings a file of that name: it carries the project.
            return Ok(Some(Vec::new()));
        }
        placed
    };
    match bring(client, &found, &placed[0], cache, None).await {
        // The site knows the file, but nobody gives its bytes any more.
        Err(stop) if stop.kind == Kind::Unavailable => return Ok(None),
        done => done?,
    }
    for path in &placed[1..] {
        unheld(|| fs::copy(&placed[0], path))?;
    }
    Ok(Some(placed))
}

#[derive(Deserialize, Clone)]
struct Dependency {
    project_id: Option<String>,
    version_id: Option<String>,
    dependency_type: String,
}
#[derive(Deserialize)]
struct Release {
    version: String,
    #[serde(default)]
    version_id: String,
    filename: String,
    size: u64,
    url: String,
    #[serde(default)]
    sha512: String,
    #[serde(default)]
    sha256: String,
    /// Original addresses of the same bytes, used when the site cannot deliver.
    #[serde(default)]
    sources: Vec<String>,
    #[serde(default)]
    games: Vec<String>,
    #[serde(default)]
    loaders: Vec<String>,
    #[serde(default)]
    primary: bool,
    #[serde(default, deserialize_with = "deps_or_empty")]
    dependencies: Vec<Dependency>,
}
fn deps_or_empty<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> std::result::Result<Vec<Dependency>, D::Error> {
    Ok(Option::<Vec<Dependency>>::deserialize(d)?.unwrap_or_default())
}
#[derive(Deserialize)]
struct Releases {
    items: Vec<Release>,
    more: bool,
    kind: String,
}
#[derive(Deserialize)]
struct Catalog {
    items: Vec<Project>,
}
#[derive(Deserialize)]
struct Project {
    id: u64,
    title: String,
    /// The loaders its releases are for; empty when the site does not know.
    #[serde(default, deserialize_with = "names_or_empty")]
    platforms: Vec<String>,
}
fn names_or_empty<'de, D: serde::Deserializer<'de>>(d: D) -> std::result::Result<Vec<String>, D::Error> {
    Ok(Option::<Vec<String>>::deserialize(d)?.unwrap_or_default())
}
impl Project {
    /// One file of a mod often serves several loaders, and its author names the libraries of all
    /// of them together: the one of another loader is not missed here.
    fn foreign(&self, p: &Profile) -> bool {
        !self.platforms.is_empty() && !runs(p).iter().any(|l| self.platforms.iter().any(|x| x.eq_ignore_ascii_case(l)))
    }
}
#[derive(Default, Deserialize)]
pub struct Install {
    pub resource: u64,
    pub page: u32,
    pub url: String,
    pub profile: String,
    #[serde(default)]
    pub world: String,
    #[serde(default)]
    pub optional: bool,
    /// As what the player takes it: one page of the catalog may be a mod and a data pack.
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub filter_game: String,
    #[serde(default)]
    pub filter_loader: String,
    /// The player chose to go without the files that do not arrive.
    #[serde(default)]
    pub partial: bool,
}
async fn catalog(progress: &Progress, client: &Client, key: &str, v: &str) -> Result<Option<Project>> {
    let mut url = net::site_url("/api/launcher/catalog")?;
    url.query_pairs_mut().append_pair(key, v);
    let list: Catalog = net::patient(progress, client, &[url], None).await?;
    Ok(list.items.into_iter().next())
}
async fn files(
    progress: &Progress,
    client: &Client,
    id: u64,
    page: u32,
    kind: &str,
    (game, loader): (&str, &str),
    token: Option<&str>,
) -> Result<Releases> {
    let mut url = net::site_url(&format!("/api/launcher/resources/{id}/files"))?;
    url.query_pairs_mut()
        .append_pair("page", &page.to_string())
        .append_pair("kind", kind)
        .append_pair("game", game)
        .append_pair("loader", loader);
    net::patient(progress, client, &[url], token).await
}
/// Loaders whose mods a profile runs, its own first: Quilt loads Fabric mods, and the
/// first NeoForge still loaded those of Forge.
pub fn runs(p: &Profile) -> &'static [&'static str] {
    match (p.loader.as_str(), p.game.as_str()) {
        ("quilt", _) => &["quilt", "fabric"],
        ("neoforge", "1.20.1") => &["neoforge", "forge"],
        ("neoforge", _) => &["neoforge"],
        ("forge", _) => &["forge"],
        ("fabric", _) => &["fabric"],
        _ => &[],
    }
}
/// Whether a profile reads the description a jar carries for this loader.
fn reads(p: &Profile, loader: &str) -> bool {
    match (p.loader.as_str(), loader) {
        // Until 1.20.5 NeoForge kept the description of a mod under the name Forge gave it.
        ("neoforge", "forge") => matches!(p.game.as_str(), "1.20.1" | "1.20.2" | "1.20.3" | "1.20.4"),
        ("quilt", "fabric") => true,
        (own, other) => own == other,
    }
}
/// The loader a jar was made for, when the profile runs another one: the catalog often does
/// not tell it, and the game would leave such a mod out or stop at its start.
fn foreign(about: &About, p: &Profile) -> Option<&'static str> {
    let named = about.loaders.first()?;
    (!about.loaders.iter().any(|loader| reads(p, loader))).then(|| loader_name(named))
}
fn compatible(file: &Release, p: &Profile, kind: &str) -> bool {
    (file.games.is_empty() || file.games.contains(&p.game))
        && (kind != "mod"
            || file.loaders.is_empty()
            || file
                .loaders
                .iter()
                .any(|l| runs(p).iter().any(|own| l.eq_ignore_ascii_case(own))))
}
/// The game a file is made for: its newest version the file names, and a loader for a mod.
/// None when the launcher cannot make a profile for it.
fn home_of(file: &Release, kind: &str) -> Option<(String, String)> {
    let number = |v: &str| v.split('.').map(|n| n.parse::<u32>().ok()).collect::<Option<Vec<_>>>();
    let game = file.games.iter().filter_map(|g| Some((number(g)?, g))).max()?.1;
    let loader = match kind {
        "mod" => ["fabric", "neoforge", "forge", "quilt"].into_iter().find(|l| file.loaders.iter().any(|f| f.eq_ignore_ascii_case(l)))?,
        "shader" => "fabric",
        _ => "vanilla",
    };
    Some((game.clone(), loader.to_owned()))
}
/// For which versions and loaders a file was made, in words.
fn made_for(file: &Release) -> String {
    let games = match file.games.as_slice() {
        [] => "другой версии Minecraft".to_owned(),
        [one] => format!("Minecraft {one}"),
        [first, .., last] => {
            // Catalogs list versions from the newest down or the other way round.
            let number = |v: &str| v.split('.').map(|n| n.parse::<u32>().unwrap_or(0)).collect::<Vec<_>>();
            let (low, high) = if number(first) <= number(last) { (first, last) } else { (last, first) };
            format!("Minecraft {low}–{high}")
        }
    };
    let loaders: Vec<&str> = file.loaders.iter().map(|l| loader_name(l)).filter(|l| !l.is_empty()).collect();
    if loaders.is_empty() { games } else { format!("{games} ({})", loaders.join(", ")) }
}
pub fn loader_name(id: &str) -> &'static str {
    match id.to_ascii_lowercase().as_str() {
        "fabric" => "Fabric",
        "quilt" => "Quilt",
        "forge" => "Forge",
        "neoforge" => "NeoForge",
        _ => "",
    }
}
async fn fetch(
    progress: &Progress,
    text: &str,
    client: &Client,
    file: &Release,
    path: &Path,
    token: Option<&str>,
    cache: &Path,
) -> Result<()> {
    if !file.url.starts_with("/api/launcher/releases/")
        && !file.url.starts_with("/api/launcher/files/")
    {
        return Err("Неверная ссылка релиза".into());
    }
    let meter = net::Meter::new(progress, text, file.size, 0);
    net::download(
        client,
        &net::sources(net::site_url(&file.url)?, &file.sources),
        path,
        net::Artifact {
            size: file.size,
            sha512: &file.sha512,
            sha256: &file.sha256,
        },
        token,
        cache,
        Some(&meter),
    )
    .await
}
#[derive(Deserialize)]
struct Index {
    #[serde(rename = "formatVersion")]
    format: u32,
    #[serde(default)]
    game: String,
    #[serde(default)]
    name: String,
    dependencies: HashMap<String, String>,
    /// Read one by one: a single odd entry does not cost the whole pack.
    #[serde(default)]
    files: Vec<serde_json::Value>,
}
#[derive(Deserialize)]
struct PackFile {
    path: String,
    #[serde(default)]
    hashes: HashMap<String, String>,
    env: Option<HashMap<String, Option<String>>>,
    #[serde(default)]
    downloads: Vec<String>,
    #[serde(rename = "fileSize", default)]
    size: u64,
}

const MAX_EXPANDED: u64 = 8 * 1024 * 1024 * 1024;
const MAX_ENTRIES: usize = 65535;
/// SHA-512 of a file without a single byte.
const EMPTY: &str = "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e";
/// Space the game itself needs to start and to write its worlds.
const RESERVE: u64 = 300 << 20;

fn no_space(need: u64, free: u64) -> Stop {
    format!(
        "Для установки нужно {} МБ свободного места, а сейчас свободно {} МБ. Освободите место и повторите: скачанное сохранится.",
        need.div_ceil(1 << 20),
        free >> 20
    )
    .into()
}
pub fn enough_space(root: &Path, need: u64) -> Result<()> {
    match storage::free_space(root) {
        Some(free) if free < need => Err(no_space(need, free)),
        _ => Ok(()),
    }
}
pub(crate) fn open_zip(path: &Path) -> Result<zip::ZipArchive<io::BufReader<fs::File>>> {
    let file = unheld(|| fs::File::open(path))?;
    zip::ZipArchive::new(io::BufReader::new(file)).map_err(|_| "Файл не является ZIP-архивом".into())
}
/// A jar or a ZIP whose list of files reads to the end: a download cut short or a power
/// cut leaves one that does not.
pub fn sound(path: &Path) -> bool {
    open_zip(path).is_ok()
}
fn unpacked(e: zip::result::ZipError) -> Stop {
    match e {
        zip::result::ZipError::Io(e) => e.into(),
        zip::result::ZipError::UnsupportedArchive(_) => "Архив сжат способом, который лаунчер не умеет читать".into(),
        _ => "Архив повреждён".into(),
    }
}
/// Reads the packed data from `start` to its own end, whatever sizes the list of the archive
/// gives, and believes the sum. None when the data is damaged or longer than `most`.
fn inflate(path: &Path, start: u64, sum: u32, most: u64, out: &Path) -> Result<Option<u64>> {
    let mut packed = io::BufReader::new(unheld(|| fs::File::open(path))?);
    packed.seek(io::SeekFrom::Start(start))?;
    let mut data = flate2::CrcReader::new(flate2::bufread::DeflateDecoder::new(packed));
    let mut to = unheld(|| fs::File::create(out))?;
    let (mut part, mut size) = (vec![0; 1 << 16], 0u64);
    loop {
        let read = match data.read(&mut part) {
            Ok(0) => return Ok((data.crc().sum() == sum).then_some(size)),
            Ok(n) => n,
            Err(_) => return Ok(None),
        };
        size += read as u64;
        if size > most {
            return Ok(None);
        }
        to.write_all(&part[..read])?;
    }
}
/// Unpacks a pack. A name the system cannot store is left out, the way every unpacker
/// does; a path that leads out of the folder condemns the archive.
pub fn unzip(progress: &Progress, what: &str, path: &Path, dir: &Path) -> Result<()> {
    let mut zip = open_zip(path)?;
    if zip.len() > MAX_ENTRIES {
        return Err("Слишком много файлов в архиве".into());
    }
    let mut total = 0u64;
    for i in 0..zip.len() {
        let entry = zip.by_index_raw(i).map_err(unpacked)?;
        if climbs(entry.name()) {
            return Err("Недопустимый путь в архиве".into());
        }
        total = total
            .checked_add(entry.size().max(entry.compressed_size()))
            .filter(|n| *n <= MAX_EXPANDED)
            .ok_or("Слишком большой архив")?;
    }
    enough_space(dir, total + RESERVE)?;
    let meter = net::Meter::new(progress, what, total, zip.len() as u64);
    let mut spare = MAX_EXPANDED - total;
    for i in 0..zip.len() {
        let mut f = zip.by_index(i).map_err(unpacked)?;
        // What Windows does not keep under its own name gets the nearest one.
        let out = match safe_join(dir, f.name()).or_else(|_| safe_join(dir, &storable_path(f.name()))) {
            Ok(out) if !f.is_symlink() => out,
            _ => continue,
        };
        if f.is_dir() {
            if !out.is_file() {
                fs::create_dir_all(out)?;
            }
            continue;
        }
        let size = f.size();
        if size > net::MAX_FILE {
            return Err("Слишком большой файл в архиве".into());
        }
        let folder = out.parent().ok_or("Пустой путь")?;
        // One name for a file and a folder: the first of them stays.
        if out.is_dir() || fs::create_dir_all(folder).is_err() && !folder.is_dir() {
            continue;
        }
        // Of two entries with one path the later stays, as in any other unpacker.
        let mut dest = unheld(|| fs::File::create(&out))?;
        let copied = io::copy(&mut (&mut f).take(size + 1), &mut dest);
        drop(dest);
        let size = match copied {
            Ok(n) if n == size => size,
            // Some packers write the two sizes of a file into each other's places.
            copied => {
                let packed = f.compression() == zip::CompressionMethod::Deflated;
                let whole = if packed { inflate(path, f.data_start(), f.crc32(), net::MAX_FILE.min(size + spare), &out)? } else { None };
                let Some(n) = whole else {
                    copied?;
                    return Err("Размер файла в архиве неверен".into());
                };
                spare = spare.saturating_sub(n.saturating_sub(size));
                n
            }
        };
        meter.add(size);
        meter.file_done();
    }
    Ok(())
}
// Minecraft checks these entries at the ZIP root. Repack a single wrapper
// directory frequently added by archive tools, after validating every path.
fn normalize_game_zip(file: &Path, kind: &str) -> Result<()> {
    let mut zip = open_zip(file).map_err(|stop| match stop.kind {
        Kind::Final => "Повреждён ZIP/JAR каталога".into(),
        _ => stop,
    })?;
    if kind == "mod" {
        return Ok(());
    }
    let marker = if kind == "shader" {
        "shaders/"
    } else {
        "pack.mcmeta"
    };
    let marker_matches = |name: &str| {
        if kind == "shader" {
            name.starts_with(marker)
        } else {
            name == marker
        }
    };
    if zip.file_names().any(marker_matches) {
        return Ok(());
    }
    if zip.len() > MAX_ENTRIES {
        return Err("Слишком много файлов в архиве".into());
    }
    let mut prefix = None;
    for name in zip.file_names() {
        let Some((folder, rest)) = name.split_once('/') else {
            continue;
        };
        if !marker_matches(rest) {
            continue;
        }
        if prefix.as_deref().is_some_and(|p| p != folder) {
            return Err("Несколько пакетов в одном ZIP".into());
        }
        prefix = Some(folder.to_owned());
    }
    let prefix = format!(
        "{}/",
        prefix.ok_or_else(|| format!("В архиве отсутствует {marker}"))?
    );
    let tmp = file.with_extension("repacked.part");
    let mut writer = zip::ZipWriter::new(fs::File::create(&tmp)?);
    let mut total = 0u64;
    let mut seen = HashSet::new();
    for i in 0..zip.len() {
        let entry = zip.by_index(i).map_err(unpacked)?;
        let Some(name) = entry.name().strip_prefix(&prefix).map(str::to_owned) else {
            continue;
        };
        if entry.is_dir() || entry.is_symlink() || climbs(&name) || !seen.insert(name.to_lowercase()) {
            continue;
        }
        total = total
            .checked_add(entry.size())
            .filter(|n| *n <= MAX_EXPANDED)
            .ok_or("Пакет слишком велик")?;
        writer.raw_copy_file_rename(entry, name).map_err(unpacked)?;
    }
    writer.finish().map_err(unpacked)?.sync_all()?;
    drop(zip);
    profiles::relocate(&tmp, file)?;
    Ok(())
}
fn pack_root(dir: &Path) -> PathBuf {
    if [
        "modrinth.index.json",
        "mmc-pack.json",
        "manifest.json",
        "mods",
        "level.dat",
    ]
    .iter()
    .any(|x| dir.join(x).exists())
    {
        return dir.into();
    }
    let mut entries = fs::read_dir(dir)
        .ok()
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| !e.file_name().to_string_lossy().starts_with(['.', '_']));
    match (entries.next(), entries.next()) {
        (Some(e), None) if e.path().is_dir() => e.path(),
        _ => dir.into(),
    }
}
fn move_content(from: &Path, to: &Path) -> Result<()> {
    if !from.is_dir() {
        return Ok(());
    }
    let mut stack = vec![from.to_path_buf()];
    while let Some(dir) = stack.pop() {
        for e in fs::read_dir(dir)? {
            let path = e?.path();
            let rel = path
                .strip_prefix(from)
                .map_err(error)?
                .to_string_lossy()
                .replace('\\', "/");
            if !profiles::game_content(&rel) {
                continue;
            }
            let Ok(dst) = safe_join(to, &rel) else {
                continue;
            };
            if path.is_dir() {
                if dst.is_file() {
                    unheld(|| fs::remove_file(&dst))?;
                }
                fs::create_dir_all(&dst)?;
                stack.push(path)
            } else if !dst.is_dir() {
                if let Some(parent) = dst.parent() {
                    fs::create_dir_all(parent)?
                }
                profiles::relocate(&path, &dst)?
            }
        }
    }
    Ok(())
}
fn bundled_game(dir: &Path) -> PathBuf {
    [dir.join(".minecraft"), dir.join("minecraft")]
        .into_iter()
        .find(|p| p.is_dir())
        .unwrap_or_else(|| dir.to_owned())
}

/// Some packs are the inside of a mods folder: jars, and what lies beside them, in the archive
/// itself. They go where the game looks for them.
fn gather_mods(content: &Path) -> Result<()> {
    let mods = content.join("mods");
    if mods.exists() || content.join("saves").exists() || crate::made_for::of(content).is_none() {
        return Ok(());
    }
    let inside: Vec<PathBuf> = fs::read_dir(content)?.map(|e| Ok(e?.path())).collect::<io::Result<_>>()?;
    fs::create_dir(&mods)?;
    for path in inside {
        if let Some(name) = path.file_name() {
            unheld(|| fs::rename(&path, mods.join(name)))?;
        }
    }
    Ok(())
}

/// The loader a pack's index asks for, with its version or nothing when the index leaves
/// it open. Of two loaders the one that runs the mods of the other is taken.
fn pack_loader(game: &str, dependencies: &HashMap<String, String>) -> Result<(&'static str, String)> {
    let known: [(&str, &str); 6] = if game == "1.20.1" {
        [("quilt-loader", "quilt"), ("fabric-loader", "fabric"), ("forge", "forge"), ("neoforge", "neoforge"), ("neo-forge", "neoforge"), ("neoforged", "neoforge")]
    } else {
        [("quilt-loader", "quilt"), ("fabric-loader", "fabric"), ("neoforge", "neoforge"), ("neo-forge", "neoforge"), ("neoforged", "neoforge"), ("forge", "forge")]
    };
    for (key, loader) in known {
        if let Some(version) = dependencies.get(key) {
            // Some tools write "1.20.1-47.2.0" where the others write "47.2.0".
            let version = version.trim();
            let version = version.strip_prefix(&format!("{game}-")).unwrap_or(version);
            let named = profiles::version(version) && version.as_bytes()[0].is_ascii_digit();
            return Ok((loader, if named { version.to_owned() } else { String::new() }));
        }
    }
    match dependencies.keys().find(|k| *k != "minecraft") {
        Some(other) => Err(format!("Сборка сделана для загрузчика «{other}», лаунчер его не запускает").into()),
        None => Ok(("vanilla", String::new())),
    }
}
/// A file of a pack with every place it goes to: the same bytes are downloaded once.
struct Wanted {
    size: u64,
    paths: Vec<PathBuf>,
    originals: Vec<String>,
}
/// How a file of a pack ended up.
enum Fate {
    Here(String),
    Replaced,
    /// Nobody has it any more, and nothing stands in for it.
    Gone(String),
    /// Its sources do not deliver it now.
    Late(String),
}
/// The end of a name list for a message: the first three and how many more.
fn named(list: &[String]) -> String {
    let more = list.len().saturating_sub(3);
    let shown = list.iter().take(3).cloned().collect::<Vec<_>>().join(", ");
    if more > 0 { format!("{shown} и ещё {more}") } else { shown }
}
/// The name of a build for the list of profiles.
fn build_name(names: &[&str]) -> String {
    names
        .iter()
        .map(|n| n.chars().filter(|c| !c.is_control()).take(100).collect::<String>().trim().to_owned())
        .find(|n| !n.is_empty())
        .unwrap_or_else(|| "Сборка".into())
}
/// The same release with the same choices is the same build: installing it again puts its
/// files back instead of making a second profile.
fn build_id(file: &Release, p: &Profile, optional: bool) -> String {
    let mut id = Sha256::new();
    for field in [
        &file.url,
        &file.sha512,
        &file.sha256,
        &p.game,
        &p.loader,
        &p.loader_version,
    ] {
        id.update(field.as_bytes());
        id.update([0]);
    }
    id.update([optional as u8]);
    hex::encode(&id.finalize()[..16])
}

/// The folder of a build: the one it already has with the other choice of optional files, so that
/// installing it again never makes a second copy.
fn home_id(root: &Path, file: &Release, p: &Profile, optional: bool) -> String {
    let there = |id: &String| profiles::profile_dir(root, id).is_ok_and(|dir| dir.exists());
    let (own, other) = (build_id(file, p, optional), build_id(file, p, !optional));
    if !there(&own) && there(&other) { other } else { own }
}

#[allow(clippy::too_many_arguments)]
async fn install_pack(
    progress: &Progress,
    client: &Client,
    root: &Path,
    dir: &Path,
    req: &Install,
    title: &str,
    base: Option<&Profile>,
    file: &Release,
    into: Option<&str>,
    token: Option<&str>,
) -> Result<Installed> {
    let mut skipped = Vec::new();
    let mut origins = Vec::new();
    let mut hashes = Vec::new();
    let stage = tempfile::tempdir_in(root)?;
    let game = stage.path().join(".minecraft");
    fs::create_dir(&game)?;
    let cache = root.join("objects");
    let mut p;
    let index = dir.join("modrinth.index.json");
    if index.is_file() {
        if fs::metadata(&index)?.len() > 16 * 1024 * 1024 {
            return Err("Слишком большой манифест сборки".into());
        }
        let text = fs::read(index)?;
        let text = text.strip_prefix(b"\xef\xbb\xbf").unwrap_or(&text);
        let idx: Index = serde_json::from_slice(text).map_err(|e| format!("Манифест сборки не читается: {e}"))?;
        if idx.format != 1 || !matches!(idx.game.as_str(), "" | "minecraft") || idx.files.len() > MAX_ENTRIES {
            return Err("Неизвестный формат сборки".into());
        }
        let version = idx
            .dependencies
            .get("minecraft")
            .ok_or("В сборке отсутствует версия игры")?;
        let (loader, loader_version) = pack_loader(version, &idx.dependencies)?;
        p = profiles::new_profile(&build_name(&[title, &idx.name, &file.filename]), version, loader, &loader_version)?;
        profiles::resolve_loader(progress, client, &mut p).await?;
        let mut total = 0u64;
        let mut destinations = HashSet::new();
        // Pack files keep their release, so the player can publish the build later.
        let mut parts = Vec::new();
        // One transfer per hash even when several paths reference the same bytes.
        let mut objects: HashMap<String, Wanted> = HashMap::new();
        for entry in idx.files {
            let named = entry["path"].as_str().unwrap_or("файл без имени").to_owned();
            let Ok(f) = serde_json::from_value::<PackFile>(entry) else {
                skipped.push(named);
                continue;
            };
            let client_env = f
                .env
                .as_ref()
                .and_then(|env| env.get("client"))
                .and_then(Option::as_deref);
            if client_env == Some("unsupported") || (client_env == Some("optional") && !req.optional) {
                continue;
            }
            if climbs(&f.path) {
                return Err(format!("Недопустимый путь сборки: {}", f.path).into());
            }
            // Folders of the launcher and of the system are not a pack's business.
            if !profiles::game_content(&f.path) {
                continue;
            }
            let rel = f.path.replace('\\', "/");
            // A mod works under any name, so one the system cannot store gets another.
            let rel = match rel.rsplit_once('/') {
                Some((folder, name)) if build_part(&rel) => format!("{folder}/{}", storable_name(name)),
                _ => rel,
            };
            let Ok(path) = safe_join(&game, &rel) else {
                skipped.push(f.path);
                continue;
            };
            // Of two entries with one path the first counts, as in the other launchers.
            let key = path.to_string_lossy().into_owned();
            if !destinations.insert(if cfg!(windows) { key.to_lowercase() } else { key }) {
                continue;
            }
            total = total
                .checked_add(f.size)
                .filter(|n| *n <= MAX_EXPANDED)
                .ok_or("Сборка слишком велика")?;
            let hash = f
                .hashes
                .get("sha512")
                .filter(|h| h.len() == 128 && h.bytes().all(|c| c.is_ascii_hexdigit()))
                .map(|h| h.to_ascii_lowercase());
            let folder = path.parent().ok_or("Пустой путь")?;
            let (Some(hash), true) = (hash, f.size <= net::MAX_FILE && fs::create_dir_all(folder).is_ok()) else {
                skipped.push(rel);
                continue;
            };
            // A list may leave the size out; a file that is empty says so by its hash.
            if hash == EMPTY {
                fs::File::create(&path)?;
                continue;
            }
            if build_part(&rel) {
                if let Some((project, version)) = f.downloads.iter().find_map(|u| modrinth_release(u)) {
                    parts.push((rel, hash.clone(), project, version));
                }
            }
            let wanted = objects.entry(hash).or_insert_with(|| Wanted {
                size: f.size,
                paths: Vec::new(),
                originals: Vec::new(),
            });
            wanted.paths.push(path);
            for u in f.downloads {
                if !wanted.originals.contains(&u) {
                    wanted.originals.push(u);
                }
            }
        }
        // A file takes its place twice, in the build and in the cache an install goes on
        // from after a break. Where there is no room for that, the cache gives its files away.
        let object = |hash: &str| cache.join(&hash[..2]).join(hash);
        let load: u64 = objects
            .iter()
            .filter(|(hash, _)| !object(hash).is_file())
            .map(|(_, w)| w.size)
            .sum();
        let bytes: u64 = objects.values().map(|w| w.size).sum();
        enough_space(root, load + RESERVE)?;
        let tight = storage::free_space(root).is_some_and(|free| free < load + bytes + RESERVE);
        let count = objects.len();
        hashes = objects.keys().cloned().collect();
        let meter = net::Meter::new(progress, "Файлы сборки", bytes, count as u64);
        let target = (p.game.clone(), p.loader.clone());
        let jobs = stream::iter(objects.into_iter().map(|(hash, wanted)| {
            let (cache, meter, target, object) = (&cache, &meter, &target, object(&hash));
            async move {
                let Wanted { size, paths, originals } = wanted;
                let name = paths[0]
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_default();
                let mut url = net::site_url(&file.url)?;
                url.query_pairs_mut().append_pair("member", &hash);
                // The pack index names the original hosts of every file: the launcher
                // uses them when the site cannot deliver one.
                let artifact = net::Artifact {
                    size,
                    sha512: &hash,
                    sha256: "",
                };
                let sources = net::sources(url, &originals);
                let fate = match net::download(client, &sources, &object, artifact, token, cache, Some(meter)).await {
                    Ok(()) => {
                        for path in &paths[usize::from(tight)..] {
                            unheld(|| fs::copy(&object, path))?;
                        }
                        if tight {
                            profiles::relocate(&object, &paths[0])?;
                        }
                        Fate::Here(hash)
                    }
                    Err(stop) if stop.kind == Kind::Unavailable => {
                        let target = (target.0.as_str(), target.1.as_str());
                        match replace(progress, client, token, &hash, &originals, target, &paths, cache).await {
                            Ok(Some(_)) => Fate::Replaced,
                            Ok(None) => Fate::Gone(name),
                            Err(stop) if stop.kind == Kind::Busy => Fate::Late(name),
                            Err(stop) => return Err(stop),
                        }
                    }
                    // One stubborn file does not hold up the others: they arrive now, and
                    // the next attempt has only this one left.
                    Err(stop) if stop.kind == Kind::Busy => Fate::Late(name),
                    Err(stop) => return Err(stop),
                };
                meter.file_done();
                Ok::<_, Stop>(fate)
            }
        }))
        .buffer_unordered(6);
        futures_util::pin_mut!(jobs);
        let (mut delivered, mut gone, mut late) = (HashSet::new(), Vec::new(), Vec::new());
        while let Some(fate) = jobs.try_next().await? {
            match fate {
                Fate::Here(hash) => {
                    delivered.insert(hash);
                }
                Fate::Replaced => {}
                Fate::Gone(name) => gone.push(name),
                Fate::Late(name) => late.push(name),
            }
        }
        late.sort();
        gone.sort();
        if !late.is_empty() && !req.partial {
            return Err(Stop::new(
                Kind::Busy,
                format!("Пока не загрузились {} из {count} файлов сборки: {}. Остальные сохранены.", late.len(), named(&late)),
            )
            .partly());
        }
        // A few vanished files leave a playable pack; many mean something else went
        // wrong, and the player decides whether half a pack is of use.
        if gone.len() > (count / 10).max(3) && !req.partial {
            return Err(Stop::new(
                Kind::Unavailable,
                format!("Авторы удалили {} из {count} файлов сборки: {}.", gone.len(), named(&gone)),
            )
            .partly());
        }
        skipped.append(&mut gone);
        skipped.append(&mut late);
        skipped.sort();
        // A replacement is another file: only what the pack itself named keeps its release.
        origins = parts
            .into_iter()
            .filter(|(_, hash, _, _)| delivered.contains(hash))
            .map(|(path, sha512, project, version)| {
                (path, profiles::Origin { resource: 0, project, version, sha512 })
            })
            .collect();
        progress("Настройки сборки".into());
        move_content(&dir.join("overrides"), &game)?;
        move_content(&dir.join("client-overrides"), &game)?;
    } else if dir.join("mmc-pack.json").is_file() {
        #[derive(Deserialize)]
        struct Component {
            uid: String,
            #[serde(default)]
            version: String,
        }
        #[derive(Deserialize)]
        struct MultiMc {
            #[serde(rename = "formatVersion")]
            format: u32,
            components: Vec<Component>,
        }
        let manifest = fs::File::open(dir.join("mmc-pack.json"))?;
        let pack: MultiMc = serde_json::from_reader(manifest.take(1 << 20)).map_err(error)?;
        if pack.format != 1 {
            return Err("Неизвестный формат MultiMC".into());
        }
        let mc = pack
            .components
            .iter()
            .find(|c| c.uid == "net.minecraft")
            .ok_or("Нет версии Minecraft")?;
        let loaders = ["forge", "neoforge", "quilt", "fabric"];
        let mut chosen = ("vanilla", "");
        for c in &pack.components {
            if let Some(loader) = loaders
                .iter()
                .find(|l| profiles::loader_uid(l) == Some(&c.uid))
            {
                if chosen.0 != "vanilla" {
                    return Err("Несовместимые загрузчики в сборке".into());
                }
                chosen = (loader, &c.version);
            } else if !matches!(
                c.uid.as_str(),
                "net.minecraft" | "org.lwjgl" | "org.lwjgl3" | "net.fabricmc.intermediary" | "org.quiltmc.hashed"
            ) {
                return Err(format!("Неподдерживаемый компонент MultiMC: {}", c.uid).into());
            }
        }
        p = profiles::new_profile(&build_name(&[title, &file.filename]), &mc.version, chosen.0, chosen.1)?;
        profiles::resolve_loader(progress, client, &mut p).await?;
        let content = [dir.join(".minecraft"), dir.join("minecraft")]
            .into_iter()
            .find(|d| d.is_dir())
            .ok_or("В сборке MultiMC отсутствует игровая папка")?;
        move_content(&content, &game)?;
    } else {
        let content = bundled_game(dir);
        let mods = content.join("mods");
        gather_mods(&content)?;
        if !mods.is_dir() && !content.join("saves").is_dir() {
            return Err("В ZIP отсутствует манифест сборки, папка mods или saves".into());
        }
        let title = build_name(&[title, &file.filename]);
        // The mods know better than the profile the player has picked for them.
        p = if let Some((version, loader)) = crate::made_for::of(&mods) {
            let known = base
                .filter(|p| p.game == version && p.loader == loader)
                .map(|p| p.loader_version.as_str())
                .unwrap_or("");
            let mut profile = profiles::new_profile(&title, &version, loader, known)?;
            profiles::resolve_loader(progress, client, &mut profile).await?;
            profile
        } else {
            let base = base.ok_or(
                "Для ZIP без манифеста выберите профиль с нужной версией Minecraft и загрузчиком",
            )?;
            if mods.is_dir() && base.loader == "vanilla" {
                return Err(
                    "В архиве есть моды. Выберите профиль с загрузчиком для этой сборки".into(),
                );
            }
            profiles::new_profile(&title, &base.game, &base.loader, &base.loader_version)?
        };
        move_content(&content, &game)?;
    }
    if matches!(p.loader.as_str(), "forge" | "neoforge") && game.join("mods").is_dir() {
        crate::crash::name_for_forge(&game.join("mods"))?;
    }
    p.id = into.map_or_else(|| home_id(root, file, &p, req.optional), str::to_owned);
    p.resource = req.resource;
    p.release = file.url.clone();
    p.optional = req.optional;
    let target = profiles::profile_dir(root, &p.id)?;
    let mut note = String::new();
    if target.exists() {
        // Restore missing game files on reinstall. Settings and saved worlds may have changed in play.
        let known = profiles::read(root, &p.id).ok();
        let mended = mend(&target.join(".minecraft"), &game, known.is_none())?;
        let present = |name: &String| {
            ["", "mods/", "resourcepacks/", "shaderpacks/"]
                .iter()
                .any(|folder| safe_join(&target.join(".minecraft"), &format!("{folder}{name}")).is_ok_and(|p| p.is_file()))
        };
        skipped.retain(|name| !present(name));
        if let Some(known) = known {
            p.name = known.name;
            note = match mended {
                0 => WHOLE.into(),
                n => format!("Возвращено файлов сборки: {n}."),
            };
        }
        let _ = profiles::remember_origins(&target, origins);
        profiles::describe(root, &p)?;
    } else {
        let _ = profiles::remember_origins(stage.path(), origins);
        profiles::commit(root, stage, &p)?;
    }
    // On a device short of space the second copy of the files goes: the build has its own.
    if storage::free_space(root).is_some_and(|free| free < 2 << 30) {
        for hash in &hashes {
            let _ = fs::remove_file(cache.join(&hash[..2]).join(hash));
        }
    }
    Ok(Installed {
        profile: p,
        skipped,
        note,
        wanted: 0,
        unseen: None,
    })
}

const WHOLE: &str = "Все файлы сборки на месте.";

impl Installed {
    /// So many files of the pack still wait for the player: it is not whole without them.
    pub fn waits_for(&mut self, files: usize) {
        self.wanted = files;
        if files > 0 && self.note == WHOLE {
            self.note = "Все файлы из архива сборки на месте.".into();
        }
    }
}

/// Puts back what a build lost: files that are gone, jars and packs that no longer open or
/// whose bytes changed under the same size. Settings, worlds, mods the player switched off and
/// mods the player updated stay. A build that was never finished takes every file.
fn mend(game: &Path, stage: &Path, unfinished: bool) -> Result<usize> {
    let mut mended = 0;
    let mut dirs = vec![stage.to_path_buf()];
    while let Some(dir) = dirs.pop() {
        for entry in fs::read_dir(dir)? {
            let path = entry?.path();
            if path.is_dir() {
                dirs.push(path);
                continue;
            }
            let rel = path
                .strip_prefix(stage)
                .map_err(error)?
                .to_string_lossy()
                .replace('\\', "/");
            let Ok(dst) = safe_join(game, &rel) else {
                continue;
            };
            let part = build_part(&rel);
            if dst.exists() {
                let damaged = || {
                    let size = |p: &Path| fs::metadata(p).map_or(0, |m| m.len());
                    !sound(&dst) || size(&dst) == size(&path) && !profiles::same_file(&dst, &path).unwrap_or(true)
                };
                let lost = part && sound(&path) && damaged() || blank(&dst) && !blank(&path);
                if dst.is_dir() || !unfinished && !lost {
                    continue;
                }
            } else if part && !unfinished && switched_off(&dst).is_file() {
                continue;
            }
            fs::create_dir_all(dst.parent().ok_or("Пустой путь")?)?;
            profiles::relocate(&path, &dst)?;
            mended += 1;
        }
    }
    Ok(mended)
}
/// A power cut leaves files of the right size with nothing but zeros in them.
pub fn blank(path: &Path) -> bool {
    let mut head = [0u8; 4096];
    let n = fs::File::open(path).and_then(|mut f| f.read(&mut head)).unwrap_or(0);
    n > 0 && head[..n].iter().all(|b| *b == 0)
}
/// The name of a mod the player switched off.
pub fn switched_off(path: &Path) -> PathBuf {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    path.with_file_name(format!("{name}.disabled"))
}

/// Puts prepared files into a build. What is there already stays, except the file the
/// player asked for and damaged ones. A failure takes back everything that was put.
pub fn commit_files(game: &Path, stage: &Path, paths: &[String], asked: &str) -> Result<()> {
    let mut put: Vec<(PathBuf, Option<PathBuf>)> = vec![];
    let result = (|| {
        for name in paths {
            let (dst, src) = (safe_join(game, name)?, safe_join(stage, name)?);
            if !src.is_file() {
                return Err(Stop::from("Подготовленный файл пропал. Повторите установку."));
            }
            let mut old = None;
            if dst.exists() {
                if name != asked && sound(&dst) || profiles::same_file(&dst, &src)? {
                    continue;
                }
                let aside = dst.with_file_name(format!("{}.old.part", dst.file_name().unwrap_or_default().to_string_lossy()));
                profiles::relocate(&dst, &aside)?;
                old = Some(aside);
            }
            put.push((dst.clone(), old));
            fs::create_dir_all(dst.parent().ok_or("Пустой путь")?)?;
            // Android restricts hard links: the staged file itself moves.
            profiles::relocate(&src, &dst)?;
        }
        Ok(())
    })();
    for (path, old) in put.into_iter().rev() {
        match (&result, old) {
            (Ok(()), Some(old)) => {
                let _ = fs::remove_file(old);
            }
            (Err(_), old) => {
                let _ = fs::remove_file(&path);
                if let Some(old) = old {
                    let _ = profiles::relocate(&old, &path);
                }
            }
            _ => {}
        }
    }
    result
}
/// Installs the newest file of a catalog mod that fits the profile, with its required
/// dependencies, the way the player would from the catalog.
pub async fn ensure_mod(
    progress: &Progress,
    client: &Client,
    root: &Path,
    resource: u64,
    profile: &Profile,
    token: Option<&str>,
) -> Result<()> {
    let (file, title) = newest(progress, client, resource, profile, "mod", "", token).await?;
    let file = file.ok_or_else(|| format!("В каталоге нет версии {title} для этого профиля"))?;
    add_file(progress, client, root, resource, "mod", file, &profile.id, "", token).await?;
    Ok(())
}
/// The file of a resource that fits the profile: the wanted release, or else the newest one.
async fn newest(
    progress: &Progress,
    client: &Client,
    resource: u64,
    p: &Profile,
    kind: &str,
    wanted: &str,
    token: Option<&str>,
) -> Result<(Option<Release>, String)> {
    let mut fallback = None;
    // Only a mod depends on the loader.
    let loaders = if kind == "mod" { runs(p) } else { &[""][..] };
    for loader in loaders {
        for page in 1..=20 {
            let list = files(progress, client, resource, page, kind, (&p.game, loader), token).await?;
            if kind == "mod" && list.kind != "mod" {
                return Err("Ресурс каталога не является модом".into());
            }
            let mut fitting: Vec<Release> = list.items.into_iter().filter(|f| compatible(f, p, kind)).collect();
            let release = match fitting.iter().find(|f| !wanted.is_empty() && f.version_id == wanted) {
                Some(f) => Some((true, f.version_id.clone())),
                None => fitting.first().filter(|_| fallback.is_none()).map(|f| (wanted.is_empty(), f.version_id.clone())),
            };
            if let Some((found, id)) = release {
                let at = fitting
                    .iter()
                    .position(|f| f.version_id == id && f.primary)
                    .or_else(|| fitting.iter().position(|f| f.version_id == id))
                    .unwrap_or(0);
                let file = fitting.swap_remove(at);
                if found {
                    return Ok((Some(file), String::new()));
                }
                fallback = Some(file);
            }
            if !list.more {
                break;
            }
        }
    }
    let title = match &fallback {
        Some(_) => String::new(),
        None => catalog(progress, client, "id", &resource.to_string()).await?.map_or_else(String::new, |r| format!("«{}»", r.title)),
    };
    Ok((fallback, title))
}
/// The release the player chose. Lists shift when authors publish, so the other pages are
/// looked through as well; for a release that is gone the newest one of a pack stands in,
/// unless this very one is needed.
async fn chosen(
    progress: &Progress,
    client: &Client,
    req: &Install,
    exact: bool,
    token: Option<&str>,
) -> Result<(Release, String, String)> {
    let filter = (req.filter_game.as_str(), req.filter_loader.as_str());
    let first = files(progress, client, req.resource, req.page.max(1), &req.kind, filter, token).await?;
    let kind = first.kind;
    if let Some(file) = first.items.into_iter().find(|f| f.url == req.url) {
        return Ok((file, kind, String::new()));
    }
    let mut newest: Option<Release> = None;
    for page in 1..=20 {
        let list = files(progress, client, req.resource, page, &req.kind, ("", ""), token).await?;
        for f in list.items {
            if f.url == req.url {
                return Ok((f, kind, String::new()));
            }
            let fits = (filter.0.is_empty() || f.games.is_empty() || f.games.iter().any(|g| g == filter.0))
                && (filter.1.is_empty() || f.loaders.is_empty() || f.loaders.iter().any(|l| l.eq_ignore_ascii_case(filter.1)));
            // The first release that fits, by its main file when it has several.
            let better = newest.as_ref().is_none_or(|n| f.version_id == n.version_id && f.primary && !n.primary);
            if fits && better {
                newest = Some(f);
            }
        }
        if !list.more {
            break;
        }
    }
    match newest.filter(|_| kind == "modpack" && !exact) {
        Some(f) => {
            let note = format!("Выбранной версии больше нет в каталоге, установлена самая новая: {}.", f.version);
            Ok((f, kind, note))
        }
        None => Err("Этой версии больше нет в каталоге. Выберите другую.".into()),
    }
}
pub async fn install(
    progress: &Progress,
    client: &Client,
    root: &Path,
    req: Install,
    open: bool,
    token: Option<&str>,
) -> Result<Installed> {
    install_into(progress, client, root, req, None, open, token).await
}
async fn install_into(
    progress: &Progress,
    client: &Client,
    root: &Path,
    req: Install,
    into: Option<&str>,
    open: bool,
    token: Option<&str>,
) -> Result<Installed> {
    fs::create_dir_all(root.join("profiles"))?;
    // An install the system closed left its unpacked files behind.
    storage::sweep(root);
    let (file, kind, note) = chosen(progress, client, &req, into.is_some(), token).await?;
    if open && matches!(kind.as_str(), "mod" | "modpack") {
        return Err(Stop::new(Kind::Playing, "Эта сборка сейчас открыта, а моды читаются при запуске. Закройте Minecraft и повторите"));
    }
    if kind != "modpack" && kind != "world" {
        let profile = profiles::read(root, &req.profile)?;
        let mut file = file;
        let mut note = String::new();
        // A link of the site may lead to a file for another version of the game than the chosen build has.
        if !compatible(&file, &profile, &kind) {
            let meant = made_for(&file);
            let (better, title) = newest(progress, client, req.resource, &profile, &kind, "", token).await?;
            let own = [profile.game.as_str(), loader_name(&profile.loader)].join(" ");
            file = match better {
                Some(better) => better,
                None => {
                    let title = if title.is_empty() { "этого ресурса".to_owned() } else { title };
                    let stop = Stop::from(format!("У {title} нет файла для Minecraft {}. Выбранный файл сделан для {meant}.", own.trim_end()));
                    return Err(match home_of(&file, &kind) {
                        Some((game, loader)) => stop.suiting(game, loader),
                        None => stop,
                    });
                }
            };
            note = format!("Выбранный файл сделан для {meant}, поэтому установлен подходящий вашей сборке: {}.", file.filename);
        }
        let mut done = add_file(progress, client, root, req.resource, &kind, file, &req.profile, &req.world, token).await?;
        if !note.is_empty() {
            done.note = note;
        }
        return Ok(done);
    }
    enough_space(root, file.size + RESERVE)?;
    let tmp = tempfile::tempdir_in(root)?;
    let source = tmp.path().join("archive.zip");
    let text = format!("Загрузка {}", file.filename);
    fetch(progress, &text, client, &file, &source, token, &root.join("objects")).await?;
    let extracted = tmp.path().join("extract");
    fs::create_dir(&extracted)?;
    unzip(progress, "Распаковка сборки", &source, &extracted)?;
    fs::remove_file(&source)?;
    let dir = pack_root(&extracted);
    let base = if req.profile.is_empty() {
        None
    } else {
        profiles::read(root, &req.profile).ok()
    };
    if kind == "modpack" || bundled_game(&dir).join("saves").is_dir() {
        let title = match catalog(progress, client, "id", &req.resource.to_string()).await {
            Ok(Some(project)) => project.title,
            // The pack names itself when the catalog is silent.
            _ => String::new(),
        };
        let mut done = install_pack(progress, client, root, &dir, &req, &title, base.as_ref(), &file, into, token).await?;
        if !note.is_empty() {
            done.note = note;
        }
        return Ok(done);
    }
    let profile = base.ok_or("Выберите игровой профиль для карты")?;
    if !compatible(&file, &profile, &kind) {
        return Err("Версия карты не подходит профилю".into());
    }
    let map = crate::worlds::map(&dir, progress)?;
    let game = profiles::profile_dir(root, &profile.id)?.join(".minecraft");
    let saves = safe_join(&game, "saves")?;
    fs::create_dir_all(&saves)?;
    let mut moved = vec![];
    for map in map.worlds {
        let dest = safe_child(
            &saves,
            &format!("mcdev-{}-{}", req.resource, &profiles::random_id()[..16]),
        )?;
        if let Err(e) = unheld(|| fs::rename(&map, &dest)) {
            for (from, to) in moved.into_iter().rev() {
                let _ = fs::rename(from, to);
            }
            return Err(e.into());
        }
        moved.push((dest, map));
    }
    let mut done = Installed::from(profile);
    let looks = crate::worlds::keep_looks(&game, &map.looks);
    if !looks.is_empty() {
        done.note = format!("Вместе с картой поставлены наборы ресурсов: {}. Включите их в настройках игры.", looks.join(", "));
    }
    Ok(done)
}
/// Puts one file of the catalog into a profile, a mod together with the mods it requires.
#[allow(clippy::too_many_arguments)]
async fn add_file(
    progress: &Progress,
    client: &Client,
    root: &Path,
    resource: u64,
    kind: &str,
    file: Release,
    profile: &str,
    world: &str,
    token: Option<&str>,
) -> Result<Installed> {
    let profile = profiles::read(root, profile)?;
    let dir = profiles::profile_dir(root, &profile.id)?;
    let game = dir.join(".minecraft");
    if !compatible(&file, &profile, kind) {
        return Err("Версия игры или загрузчик не подходит профилю".into());
    }
    let folder = match kind {
        "mod" => "mods".to_owned(),
        "shader" => "shaderpacks".into(),
        "resourcepack" => "resourcepacks".into(),
        "datapack" => {
            if !profiles::worlds(&dir)?.iter().any(|w| w == world) {
                return Err("Сначала выберите существующий мир".into());
            }
            format!("saves/{}/datapacks", safe_file_name(world)?)
        }
        _ => return Err("Этот тип ресурса нельзя установить в игровой профиль".into()),
    };
    let tmp = tempfile::tempdir_in(root)?;
    let staged = safe_join(tmp.path(), &folder)?;
    fs::create_dir_all(&staged)?;
    // Mods of the profile whose project is known: a library that is there already is not
    // added a second time, two copies of one mod stop Forge.
    let present: Vec<(String, profiles::Origin)> = profiles::origins(&dir)
        .into_iter()
        .filter(|(rel, _)| safe_join(&game, rel).is_ok_and(|p| p.is_file()))
        .collect();
    let have = |id: u64, project: &str| {
        present
            .iter()
            .any(|(_, o)| id != 0 && o.resource == id || !project.is_empty() && o.project == project)
    };
    let project_of = |f: &Release| f.sources.iter().find_map(|u| modrinth_project(u)).unwrap_or_default();
    let mut names = HashSet::new();
    let mut seen = HashSet::new();
    let mut paths = Vec::new();
    let mut origins = Vec::new();
    let mut asked = (String::new(), String::new());
    let mut absent = Vec::new();
    let mut pending = vec![(resource, file)];
    while let Some((id, file)) = pending.pop() {
        let project = project_of(&file);
        // Two mods may need one library: its first chosen release serves both.
        if !seen.insert(id) || !project.is_empty() && !seen_project(&mut names, &project) {
            continue;
        }
        if seen.len() > 128 {
            return Err("Слишком много зависимостей".into());
        }
        let mut name = storable_name(&file.filename);
        if !names.insert(name.to_lowercase()) {
            name = format!("{id}-{name}");
        }
        let text = format!("Установка {} · {}", file.filename, file.version);
        let path = safe_child(&staged, &name)?;
        fetch(progress, &text, client, &file, &path, token, &root.join("objects")).await?;
        normalize_game_zip(&path, kind)?;
        if let Some(other) = foreign(&about(&path), &profile).filter(|_| kind == "mod" && !translates(&game.join("mods"))) {
            if paths.is_empty() {
                let own = match profile.loader.as_str() {
                    "fabric" => "сборка работает на Fabric",
                    "quilt" => "сборка работает на Quilt",
                    "forge" => "сборка работает на Forge",
                    "neoforge" => "сборка работает на NeoForge",
                    _ => "в этой сборке нет загрузчика модов",
                };
                return Err(format!("Этот файл мода сделан для {other}, а {own}. Выберите другой файл мода или сборку на {other}").into());
            }
            // A library for another loader is of no use; the right one is found by its id below.
            fs::remove_file(&path)?;
            continue;
        }
        let rel = format!("{folder}/{name}");
        if paths.is_empty() {
            asked = (rel.clone(), project.clone());
        }
        if build_part(&rel) {
            origins.push((
                rel.clone(),
                profiles::Origin {
                    resource: id,
                    project,
                    version: file.version_id.clone(),
                    sha512: file.sha512.to_ascii_lowercase(),
                },
            ));
        }
        paths.push(rel);
        if kind != "mod" {
            continue;
        }
        for dep in file
            .dependencies
            .into_iter()
            .filter(|d| d.dependency_type == "required")
        {
            let project = dep.project_id.as_deref().unwrap_or_default();
            let version = dep.version_id.as_deref().unwrap_or_default();
            if have(0, project) || !project.is_empty() && names.contains(&project_key(project)) {
                continue;
            }
            let mut title = String::new();
            let found = match (project, version) {
                ("", "") => continue,
                ("", version) => catalog(progress, client, "version", version).await?,
                (project, _) => catalog(progress, client, "project", project).await?,
            };
            if let Some(found) = found {
                if have(found.id, "") || found.foreign(&profile) {
                    continue;
                }
                title = format!("«{}»", found.title);
                match newest(progress, client, found.id, &profile, "mod", version, token).await {
                    Ok((Some(file), _)) => {
                        if !have(0, &project_of(&file)) {
                            pending.push((found.id, file));
                        }
                        continue;
                    }
                    Ok((None, _)) => {}
                    // A resource pack or a data pack is not a mod the game would miss.
                    Err(stop) if !stop.passes() => continue,
                    Err(stop) => return Err(stop),
                }
            }
            // The catalog has no such mod or no release for this game: the site asks its source, at
            // last for the very release the author named, whose own page may tell fewer games.
            let mut found = None;
            for loader in runs(&profile) {
                found = look_for(progress, client, token, "", Some(project).filter(|p| !p.is_empty()), version, (&profile.game, loader)).await?;
                if found.is_some() {
                    break;
                }
            }
            let Some(found) = found else {
                let need = if title.is_empty() { "ещё один мод" } else { &title };
                absent.push((path.clone(), format!("Для «{}» нужен {need}, а версии для Minecraft {} у него нет", asked.0.rsplit('/').next().unwrap_or_default(), profile.game)));
                continue;
            };
            let name = storable_name(&found.filename);
            if !seen_project(&mut names, project) || !names.insert(name.to_lowercase()) {
                continue;
            }
            progress(format!("Установка {name}").into());
            bring(client, &found, &safe_child(&staged, &name)?, &root.join("objects"), None).await?;
            let rel = format!("{folder}/{name}");
            origins.push((
                rel.clone(),
                profiles::Origin { resource: 0, project: project.to_owned(), version: String::new(), sha512: found.sha512.to_ascii_lowercase() },
            ));
            paths.push(rel);
        }
    }
    let came: Vec<PathBuf> = paths.iter().map(|rel| tmp.path().join(rel)).collect();
    if let Some((_, why)) = absent.into_iter().find(|(owner, _)| !spares(owner, &game.join("mods"), &profile, &came)) {
        return Err(why.into());
    }
    commit_files(&game, tmp.path(), &paths, &asked.0)?;
    if build_part(&asked.0) {
        // The player chose this release: the others of the same project give way to it.
        for (rel, o) in profiles::origins(&dir) {
            if rel != asked.0 && (o.resource == resource || !asked.1.is_empty() && o.project == asked.1) {
                for old in safe_join(&game, &rel).into_iter().flat_map(|p| [switched_off(&p), p]) {
                    let _ = unheld(|| fs::remove_file(&old));
                }
            }
        }
        let _ = fs::remove_file(switched_off(&safe_join(&game, &asked.0)?));
    }
    let _ = profiles::remember_origins(&dir, origins);
    let mut done = Installed::from(profile);
    if kind == "mod" {
        let fresh: Vec<PathBuf> = paths.iter().filter_map(|rel| safe_join(&game, rel).ok()).collect();
        let lacking = complete(progress, client, root, &done.profile, fresh, token).await;
        if !lacking.is_empty() {
            done.note = format!("Моду нужны ещё: {}. Поставить их не удалось, без них игра может не запуститься", lacking.join(", "));
        }
    }
    Ok(done)
}
/// Whether the profile has Sinytra Connector, which runs mods of Fabric on Forge and NeoForge.
fn translates(mods: &Path) -> bool {
    jars(mods).is_ok_and(|have| ["connector", "connectormod"].iter().any(|id| have.get(*id).is_some_and(|jar| jar.extension().is_some_and(|x| x == "jar"))))
}
/// The mod to ask for when this id is missing: Fabric API is made of dozens of parts, each
/// with an id of its own, and they come together.
fn whole_of(id: &str) -> &str {
    let part = id.strip_prefix("fabric-").and_then(|rest| rest.rsplit_once("-v")).is_some_and(|(_, n)| !n.is_empty() && n.bytes().all(|c| c.is_ascii_digit()));
    if part || matches!(id, "fabric" | "fabric-api-base") {
        return "fabric-api";
    }
    id
}
/// Brings the libraries that freshly installed mods say they need: authors often forget to
/// name them in the catalog, and the player would learn of it from a stopped game. Returns
/// the ids of those that did not come; the mod itself is installed anyway.
async fn complete(
    progress: &Progress,
    client: &Client,
    root: &Path,
    p: &Profile,
    mut fresh: Vec<PathBuf>,
    token: Option<&str>,
) -> Vec<String> {
    let Ok(mods) = profiles::profile_dir(root, &p.id).map(|dir| dir.join(".minecraft").join("mods")) else {
        return Vec::new();
    };
    let (mut asked, mut lacking) = (HashSet::new(), Vec::new());
    // A library may need another one, but no chain of them is long.
    for _ in 0..5 {
        let missing = missing(&mods, p, &fresh);
        let wanted: Vec<(&str, &str)> = missing.iter().map(|id| (id.as_str(), "")).filter(|(id, _)| asked.insert(id.to_string())).collect();
        if wanted.is_empty() {
            break;
        }
        let came = supply(progress, client, root, &p.id, &wanted, false, token).await.unwrap_or_default();
        lacking.extend(wanted.iter().filter(|(id, _)| !came.iter().any(|c| c == id)).map(|(id, _)| id.to_string()));
        let have = jars(&mods).unwrap_or_default();
        fresh = came.iter().filter_map(|id| have.get(id).cloned()).collect();
    }
    lacking
}
/// The ids that these mods need and the folder does not have.
fn missing(mods: &Path, p: &Profile, fresh: &[PathBuf]) -> Vec<String> {
    let mut needs = BTreeSet::new();
    for jar in fresh {
        needs.extend(about(jar).needs.into_iter().filter(|(loader, _)| reads(p, loader)).map(|(_, id)| id));
    }
    let drop = |needs: &mut BTreeSet<String>, have: &HashSet<String>| needs.retain(|id| !have.contains(id) && !have.contains(whole_of(id)));
    // The folder of a big pack is read only when the mod does not bring everything itself.
    for jar in fresh {
        drop(&mut needs, &brings(jar));
    }
    if needs.is_empty() {
        return Vec::new();
    }
    let on: HashSet<PathBuf> = jars(mods).unwrap_or_default().into_values().filter(|jar| jar.extension().is_some_and(|x| x == "jar")).collect();
    for jar in on.iter().filter(|jar| !fresh.contains(jar)) {
        if needs.is_empty() {
            break;
        }
        drop(&mut needs, &brings(jar));
    }
    needs.iter().map(|id| whole_of(id).to_owned()).collect::<BTreeSet<_>>().into_iter().collect()
}
/// Whether a mod runs without what its page asks for and nobody has: a page names the libraries of
/// every loader the file is made for, and those of Quilt are no loss on Fabric. The file itself tells
/// what it needs on this one; an old one that tells nothing is taken at the word of its page. Fabric
/// API comes by itself after the mod.
fn spares(owner: &Path, mods: &Path, p: &Profile, came: &[PathBuf]) -> bool {
    about(owner).loaders.iter().any(|loader| reads(p, loader)) && missing(mods, p, came).iter().all(|id| id == "fabric-api")
}
/// Projects stand in the set of file names under a key no file can have.
fn project_key(project: &str) -> String {
    format!("project:{project}")
}
fn seen_project(names: &mut HashSet<String>, project: &str) -> bool {
    names.insert(project_key(project))
}

/// Checks a build against the release it was made from and every mod against its hash, and
/// puts back what is missing or damaged. Worlds and settings are not touched.
pub async fn repair(progress: &Progress, client: &Client, root: &Path, id: &str, token: Option<&str>) -> Result<Installed> {
    let p = profiles::read(root, id)?;
    let dir = profiles::profile_dir(root, id)?;
    // The next start prepares the game anew and checks its own files too.
    crate::game::forget_starts(&dir)?;
    let mut done = Installed::from(p.clone());
    let mut mended = 0;
    if p.resource != 0 {
        progress("Проверка файлов сборки".into());
        if let Some((url, optional)) = made_from(progress, client, &p, token).await? {
            let req = Install {
                resource: p.resource,
                page: 1,
                url,
                optional,
                partial: true,
                ..Install::default()
            };
            match install_into(progress, client, root, req, Some(id), false, token).await {
                Ok(checked) => done = checked,
                // The release is gone from the catalog: its mods are still checked one by one.
                Err(stop) if !stop.passes() => {
                    done.note = "Архив сборки не открылся, поэтому проверены только её моды.".into();
                    done.unseen = Some(stop);
                }
                Err(stop) => return Err(stop),
            }
        }
    }
    let game = dir.join(".minecraft");
    let kept: Vec<_> = profiles::origins(&dir)
        .into_iter()
        .filter(|(rel, o)| o.sha512.len() == 128 && safe_join(&game, rel).is_ok_and(|p| p.is_file()))
        .collect();
    let size = kept.iter().filter_map(|(rel, _)| Some(fs::metadata(safe_join(&game, rel).ok()?).ok()?.len())).sum();
    let meter = net::Meter::new(progress, "Проверка модов", size, kept.len() as u64);
    for (rel, o) in kept {
        let path = safe_join(&game, &rel)?;
        meter.add(fs::metadata(&path).map_or(0, |m| m.len()));
        if !sound(&path) {
            let project = [format!("https://cdn.modrinth.com/data/{}/versions/x/x", o.project)];
            let aside = path.with_extension("damaged.part");
            profiles::relocate(&path, &aside)?;
            let put = replace(progress, client, token, &o.sha512, &project, (&p.game, &p.loader), std::slice::from_ref(&path), &root.join("objects")).await;
            if matches!(&put, Ok(Some(placed)) if !placed.is_empty()) {
                let _ = fs::remove_file(&aside);
                mended += 1;
            } else {
                profiles::relocate(&aside, &path)?;
                done.skipped.push(rel);
            }
        }
        meter.file_done();
    }
    let cache = crate::crash::drop_torn_caches(&game)?;
    done.note = match (mended, done.note.is_empty()) {
        (0, _) if cache => format!("{} Загрузчик модов соберёт свой повреждённый кэш заново.", done.note).trim().to_owned(),
        (0, true) => "Все файлы на месте.".into(),
        (0, false) => done.note,
        (n, _) => format!("{} Восстановлено модов: {n}.", done.note).trim().to_owned(),
    };
    Ok(done)
}
/// What a mod says of itself in its jar: the ids it answers to, its own and those it stands in
/// for, its names and its pages, the loaders it has a description for and what it needs there.
#[derive(Default)]
pub struct About {
    pub ids: HashSet<String>,
    pub names: Vec<String>,
    pub pages: Vec<String>,
    pub loaders: Vec<&'static str>,
    pub needs: Vec<(&'static str, String)>,
    /// The versions of the game it accepts, in the words of the loader.
    pub games: Vec<(&'static str, String)>,
    /// What the first mod of the jar calls itself, and its version.
    pub id: String,
    pub version: String,
    /// Made for the game of a player alone or for a server alone: the other side does without it.
    pub lone: bool,
    /// Has blocks, items or creatures of its own: a world with them lets in only a game that knows
    /// them too.
    pub adds: bool,
    /// Its two sides send messages to each other: Forge turns away a game where the other is missing.
    pub talks: bool,
}

pub fn about(jar: &Path) -> About {
    open_zip(jar).map(|mut zip| told(&mut zip)).unwrap_or_default()
}

/// The ids of a jar and of the mods packed inside it, which the loader reads too.
fn brings(jar: &Path) -> HashSet<String> {
    fn inside<R: Read + Seek>(zip: &mut zip::ZipArchive<R>, depth: u8, ids: &mut HashSet<String>) {
        ids.extend(told(zip).ids);
        let nested: Vec<String> = zip.file_names().filter(|n| n.starts_with("META-INF/") && n.ends_with(".jar")).map(str::to_owned).collect();
        for name in nested.iter().filter(|_| depth > 0) {
            let mut raw = Vec::new();
            let read = zip.by_name(name).map_err(io::Error::from).and_then(|file| file.take(64 << 20).read_to_end(&mut raw));
            if let Some(mut zip) = read.ok().and_then(|_| zip::ZipArchive::new(io::Cursor::new(raw)).ok()) {
                inside(&mut zip, depth - 1, ids);
            }
        }
    }
    let mut ids = HashSet::new();
    if let Ok(mut zip) = open_zip(jar) {
        inside(&mut zip, 2, &mut ids);
    }
    ids
}

/// What a loader has in itself or what is the game: no mod to look for.
fn built_in(id: &str) -> bool {
    matches!(id, "" | "minecraft" | "java" | "forge" | "neoforge" | "fml" | "fabricloader" | "fabric-loader" | "quilt_loader" | "mixinextras")
}

/// Whether a class is about messages between the two sides of a game, by its name.
fn message(class: &str) -> bool {
    let class = class.to_ascii_lowercase();
    let (place, own) = class.rsplit_once('/').unwrap_or(("", &class));
    place.split('/').skip(1).any(|part| matches!(part, "net" | "network" | "networking" | "packet" | "packets" | "message" | "messages"))
        || ["packet", "message", "networkhandler"].iter().any(|word| own.contains(word))
}
/// What the names of a mod's files tell: whether it has blocks, items or creatures of its own, and
/// whether its two sides talk to each other. The states of a block are there only for a block that
/// exists. A model of an item may also lie in a mod that only draws something, so it counts together
/// with the name of an item.
fn marks<R: Read + Seek>(zip: &mut zip::ZipArchive<R>) -> (bool, bool) {
    let (mut blocks, mut items, mut words, mut talks) = (false, false, Vec::new(), false);
    for name in zip.file_names() {
        if let Some(class) = name.strip_suffix(".class") {
            talks = talks || message(class);
            continue;
        }
        let mut parts = name.split('/');
        let (Some("assets"), Some(space), Some(kind), Some(file)) = (parts.next(), parts.next(), parts.next(), parts.next()) else {
            continue;
        };
        if matches!(space, "" | "minecraft") {
            continue;
        }
        match kind {
            "blockstates" => blocks |= file.ends_with(".json"),
            "items" => items = true,
            "models" => items |= file == "item",
            "lang" if matches!(file.to_ascii_lowercase().as_str(), "en_us.json" | "en_us.lang") => words.push((space.to_owned(), name.to_owned())),
            _ => {}
        }
    }
    let adds = blocks || words.into_iter().take(4).any(|(space, name)| {
        let mut raw = Vec::new();
        let read = zip.by_name(&name).map_err(io::Error::from).and_then(|file| file.take(2 << 20).read_to_end(&mut raw));
        let text = String::from_utf8_lossy(&raw);
        // A key stands at the start of its line or in quotes.
        let named = |what: &str| text.match_indices(&format!("{what}.{space}.")).any(|(at, _)| at == 0 || matches!(text.as_bytes()[at - 1], b'"' | b'\n'));
        read.is_ok() && (["entity", "effect", "enchantment"].iter().any(|what| named(what)) || items && ["item", "block", "tile"].iter().any(|what| named(what)))
    });
    (adds, talks)
}

fn told<R: Read + Seek>(zip: &mut zip::ZipArchive<R>) -> About {
    let (adds, talks) = marks(zip);
    let mut all = About { adds, talks, ..About::default() };
    let mut text = |name: &str| -> Option<String> {
        let mut raw = Vec::new();
        zip.by_name(name).ok()?.take(1 << 20).read_to_end(&mut raw).ok()?;
        Some(String::from_utf8_lossy(&raw).into_owned())
    };
    for (name, inside) in [("fabric.mod.json", ""), ("quilt.mod.json", "quilt_loader")] {
        // Authors break lines inside strings, which JSON forbids and the loaders allow.
        let Some(whole) = text(name).and_then(|t| serde_json::from_str::<serde_json::Value>(&t.replace(['\n', '\r', '\t'], " ")).ok()) else {
            continue;
        };
        let (about, side) = if inside.is_empty() { (&whole, &whole["environment"]) } else { (&whole[inside], &whole["minecraft"]["environment"]) };
        all.lone |= matches!(side.as_str(), Some("client" | "server" | "dedicated_server"));
        if all.id.is_empty() {
            all.id = about["id"].as_str().unwrap_or_default().to_owned();
            all.version = about["version"].as_str().unwrap_or_default().to_owned();
        }
        all.ids.extend(about["id"].as_str().map(str::to_owned));
        for other in about["provides"].as_array().into_iter().flatten() {
            all.ids.extend(other.as_str().or(other["id"].as_str()).map(str::to_owned));
        }
        // Quilt keeps the words for people one step deeper.
        let told = if inside.is_empty() { about } else { &about["metadata"] };
        all.names.extend(told["name"].as_str().map(str::to_owned));
        all.pages.extend(told["contact"].as_object().into_iter().flat_map(|c| c.values()).filter_map(|v| v.as_str()).map(str::to_owned));
        let loader = if inside.is_empty() { "fabric" } else { "quilt" };
        all.loaders.push(loader);
        // Fabric lists them as «id: version», Quilt as words or as tables of its own.
        let ids = about["depends"].as_object().into_iter().flat_map(|d| d.keys().map(String::as_str)).chain(
            about["depends"].as_array().into_iter().flatten().filter(|d| d["optional"] != true).filter_map(|d| d.as_str().or(d["id"].as_str())),
        );
        all.needs.extend(ids.map(|id| id.rsplit(':').next().unwrap_or(id)).filter(|id| !built_in(id)).map(|id| (loader, id.to_owned())));
        // One of several ranges in a list is enough.
        let listed = about["depends"].as_array().into_iter().flatten().find(|d| d["id"] == "minecraft").map(|d| &d["versions"]);
        let game = listed.unwrap_or(&about["depends"]["minecraft"]);
        let game: Vec<&str> = game.as_str().into_iter().chain(game.as_array().into_iter().flatten().filter_map(|v| v.as_str())).collect();
        all.games.extend((!game.is_empty()).then(|| (loader, game.join(" || "))));
    }
    for (name, loader) in [("META-INF/mods.toml", "forge"), ("META-INF/neoforge.mods.toml", "neoforge")] {
        let Some(lines) = text(name) else { continue };
        all.loaders.push(loader);
        // The tables of the mods themselves and those of what they need have an id of one name.
        #[derive(PartialEq)]
        enum Table {
            Head,
            Own,
            Need,
            Other,
        }
        let mut table = Table::Head;
        // The id, whether the mod starts without it, and the side that wants it.
        let mut need = (String::new(), None::<bool>, String::new());
        let mut range = String::new();
        // The sides that need the game itself: a mod of one side says so here.
        let mut sides = Vec::new();
        // The last table ends with the text.
        for line in lines.lines().map(str::trim).chain(["["]) {
            if line.starts_with('[') {
                let (id, must, side) = std::mem::take(&mut need);
                let range = std::mem::take(&mut range);
                if id == "minecraft" && !range.is_empty() {
                    all.games.push((loader, range));
                }
                // Forge has each of them say it, for NeoForge silence means that it is needed.
                if must.unwrap_or(loader == "neoforge") && side != "server" && !built_in(&id) {
                    all.needs.push((loader, id));
                } else if matches!(id.as_str(), "minecraft" | "forge" | "neoforge") {
                    sides.push(side);
                }
                table = match line {
                    l if l.starts_with("[[mods]]") => Table::Own,
                    l if l.starts_with("[[dependencies") => Table::Need,
                    _ => Table::Other,
                };
            } else if let Some((key, value)) = line.split_once('=') {
                let value = value.trim();
                // A name may hold the mark that does not frame it: "Alex's Mobs".
                let framed = value.chars().next().filter(|c| matches!(c, '"' | '\'')).and_then(|c| value[1..].split(c).next());
                let word = framed.unwrap_or_else(|| value.split('#').next().unwrap_or_default().trim()).to_owned();
                match (&table, key.trim()) {
                    (Table::Own, "modId") => {
                        if all.id.is_empty() {
                            all.id.clone_from(&word);
                        }
                        all.ids.insert(word);
                    }
                    (Table::Own, "version") if all.version.is_empty() => all.version = word,
                    (Table::Own, "displayName") => all.names.push(word),
                    (Table::Own, "displayURL") => all.pages.push(word),
                    (Table::Need, "modId") => need.0 = word,
                    (Table::Need, "versionRange") => range = word,
                    (Table::Need, "mandatory") => need.1 = Some(word == "true"),
                    (Table::Need, "type") => need.1 = Some(word.eq_ignore_ascii_case("required")),
                    (Table::Need, "side") => need.2 = word.to_ascii_lowercase(),
                    (Table::Head, "clientSideOnly") => all.lone |= word == "true",
                    // The author says that the other side may do without the mod.
                    (Table::Own, "displayTest") => all.talks &= word == "MATCH_VERSION",
                    // Mods in Kotlin name the library only as the language they are written in.
                    (Table::Head, "modLoader") if word == "kotlinforforge" => all.needs.push((loader, word)),
                    _ => {}
                }
            }
        }
        all.lone |= ["client", "server"].iter().any(|one| !sides.is_empty() && sides.iter().all(|side| side == one));
    }
    // Forge takes the version from the list of the jar when the description refers to it.
    if all.version.contains("${") {
        let list = text("META-INF/MANIFEST.MF").unwrap_or_default();
        all.version = list.lines().find_map(|line| line.strip_prefix("Implementation-Version:")).unwrap_or_default().trim().to_owned();
    }
    if let Some(old) = text("mcmod.info").filter(|_| all.loaders.is_empty()) {
        all.loaders.push("forge");
        // The old one asks both sides for every mod.
        all.talks = true;
        let first = |key: &str| old.split(key).nth(1).and_then(|t| t.split('"').nth(1)).filter(|v| !v.contains(['$', '@'])).unwrap_or_default().to_owned();
        (all.id, all.version) = (first("\"modid\""), first("\"version\""));
        all.names.extend(Some(first("\"name\"")).filter(|name| !name.is_empty()));
        // The file is JSON only by intent: authors leave commas and broken lines in it.
        let named = old.split("\"mcversion\"").skip(1).filter_map(|t| t.split('"').nth(1));
        all.games.extend(named.filter(|v| profiles::version(v)).map(|v| ("forge", v.to_owned())));
    }
    all.ids.remove("");
    let own = std::mem::take(&mut all.needs);
    all.needs = own.into_iter().filter(|(_, id)| !all.ids.contains(id)).collect();
    all
}

/// Whether an archive has a file of this name.
pub fn holds(path: &Path, name: &str) -> bool {
    open_zip(path).is_ok_and(|mut zip| zip.by_name(name).is_ok())
}

/// The ids a mod answers to, read from the jar.
fn mod_ids(jar: &Path) -> HashSet<String> {
    about(jar).ids
}

/// OptiFine is no mod to the loaders and carries no id: its file alone tells it.
pub fn optifine(file: &str, id: &str) -> bool {
    id == "optifine" && file.to_ascii_lowercase().contains("optifine")
}

/// The names of the files that are on and answer to an id.
pub fn files_of(mods: &Path, id: &str) -> Vec<String> {
    let names = fs::read_dir(mods).into_iter().flatten().flatten().map(|f| f.file_name().to_string_lossy().into_owned());
    names.filter(|name| name.ends_with(".jar") && (optifine(name, id) || mod_ids(&mods.join(name)).iter().any(|own| own.eq_ignore_ascii_case(id)))).collect()
}

/// The jars of a mods folder by the ids they answer to; one that is on goes before one
/// that is switched off.
fn jars(mods: &Path) -> Result<HashMap<String, PathBuf>> {
    let mut found: Vec<PathBuf> = fs::read_dir(mods)?.flatten().map(|entry| entry.path()).collect();
    let off = |path: &PathBuf| path.extension().is_some_and(|x| x == "disabled");
    found.retain(|path| {
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        name.ends_with(".jar") || name.ends_with(".jar.disabled")
    });
    found.sort_by_key(|path| !off(path));
    Ok(found.iter().flat_map(|path| mod_ids(path).into_iter().map(|id| (id, path.clone()))).collect())
}

/// Mods whose native parts are made for computers only: with one of them the game falls on a phone
/// before its menu. The first three are what Millida Launcher for Android has met on its players'
/// phones; Voxy asks for «libc.so.6», which Android has not; the PhysX of Physics Mod is built for
/// the processors of computers. Beside the mod of the second name it runs on a phone as well: Roxy
/// starts Voxy in a way of its own.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
const COMPUTER_ONLY: [(&str, &str); 5] = [("flashback", ""), ("axiom", ""), ("distanthorizons", ""), ("voxy", "roxy"), ("physicsmod", "")];

/// Switches off the mods a phone cannot run, each with those that need it, and names them. Each
/// file once: a player who switches it back on has it so.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn leave_to_computers(dir: &Path, p: &Profile) -> Vec<String> {
    let known = fs::read_to_string(dir.join("phone-mods.txt")).unwrap_or_default();
    let mods = dir.join(".minecraft").join("mods");
    let jars = crate::remedy::enabled(dir);
    let has = |file: &str, id: &str| {
        let plain: String = file.to_ascii_lowercase().chars().filter(char::is_ascii_alphanumeric).collect();
        plain.contains(id) && mod_ids(&mods.join(file)).contains(id)
    };
    let falls = |file: &str| COMPUTER_ONLY.iter().any(|(id, with)| has(file, id) && (with.is_empty() || !jars.iter().any(|other| has(other, with))));
    let named: Vec<(String, String)> =
        jars.iter().filter(|file| !known.lines().any(|k| k == *file) && falls(file)).map(|file| (file.clone(), "на телефоне он не работает".to_owned())).collect();
    crate::remedy::switch_off(dir, p, &named, false).unwrap_or_default().into_iter().map(|off| off.name).collect()
}

/// Mods made for a computer that a phone runs with a helper: the mod, its helper, the loader and the game.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
const PHONE_HELPERS: [(&str, &str, &str, &str); 1] = [("sable", "sablebridge", "neoforge", "1.21.1")];

/// The helpers this pack lacks on a phone. Each is named once: a player who takes it out has it so.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn phone_helpers(p: &Profile, dir: &Path) -> Vec<&'static str> {
    let list = dir.join("phone-mods.txt");
    let known = fs::read_to_string(&list).unwrap_or_default();
    let mods = dir.join(".minecraft").join("mods");
    let jars: Vec<PathBuf> = fs::read_dir(&mods).into_iter().flatten().flatten().map(|f| f.path()).filter(|f| f.extension().is_some_and(|x| x == "jar")).collect();
    let has = |id: &str| {
        jars.iter().any(|jar| jar.file_name().is_some_and(|n| n.to_string_lossy().to_ascii_lowercase().contains(id)) && mod_ids(jar).contains(id))
    };
    PHONE_HELPERS
        .iter()
        .filter(|(of, helper, loader, game)| p.loader == *loader && p.game == *game && !known.lines().any(|k| k == *helper) && has(of) && !has(helper))
        .map(|(_, helper, ..)| *helper)
        .collect()
}

/// Writes down that a helper has come.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn phone_helped(dir: &Path, helper: &str) {
    let list = dir.join("phone-mods.txt");
    let known = fs::read_to_string(&list).unwrap_or_default();
    let _ = fs::write(&list, format!("{known}{helper}\n"));
}

/// A mod that a stopped game blames, for the window to offer to switch it off.
#[derive(Serialize)]
pub struct Blamed {
    pub id: String,
    pub file: String,
    /// Nobody names it: the game fell while it was in its code.
    pub within: bool,
}

pub fn blamed(root: &Path, id: &str) -> Result<Vec<Blamed>> {
    let dir = profiles::profile_dir(root, id)?;
    let log = crate::crash::tail(&dir.join("game-latest.log"));
    let have = jars(&dir.join(".minecraft").join("mods")).unwrap_or_default();
    let files = |ids: Vec<String>, within: bool| {
        let mut found: Vec<Blamed> = Vec::new();
        for id in ids {
            let file = have.get(&id).map(|jar| jar.file_name().unwrap_or_default().to_string_lossy().into_owned());
            if let Some(file) = file.filter(|f| f.ends_with(".jar") && !found.iter().any(|b| b.file == *f)) {
                found.push(Blamed { id, file, within });
            }
        }
        found
    };
    let named = files(crate::crash::culprits(&log), false);
    Ok(if named.is_empty() { files(crate::remedy::behind(&dir, &log), true) } else { named })
}

/// Brings the very file a build had, by its digest; false when the site does not have it.
pub async fn bring_back(progress: &Progress, client: &Client, root: &Path, p: &Profile, file: &str, digest: &str, token: Option<&str>) -> bool {
    let bring_it = async {
        let dir = profiles::profile_dir(root, &p.id)?;
        let found = match digest.len() {
            128 => look_for(progress, client, token, digest, None, "", (&p.game, &p.loader)).await?,
            _ => None,
        };
        let Some(found) = found.filter(|f| f.same && f.sha512.eq_ignore_ascii_case(digest)) else {
            return Ok::<bool, Stop>(false);
        };
        progress(format!("Возвращаем {file}").into());
        let tmp = tempfile::tempdir_in(root)?;
        let staged = tmp.path().join("mods");
        fs::create_dir_all(&staged)?;
        bring(client, &found, &safe_child(&staged, file)?, &root.join("objects"), None).await?;
        commit_files(&dir.join(".minecraft"), tmp.path(), &[format!("mods/{file}")], "")?;
        Ok(true)
    };
    bring_it.await.unwrap_or(false)
}

/// Gives a profile the newest loader when its mods ask for one; false when it has it.
pub async fn newer_loader(progress: &Progress, client: &Client, root: &Path, id: &str) -> Result<bool> {
    let mut p = profiles::read(root, id)?;
    let newest = profiles::fitting_loader(progress, client, &p, true).await?;
    // The names of Forge and NeoForge differ from game to game: only Fabric and Quilt compare.
    let older = matches!(p.loader.as_str(), "fabric" | "quilt") && profiles::age(&newest) < profiles::age(&p.loader_version);
    if newest.is_empty() || newest == p.loader_version || older {
        return Ok(false);
    }
    p.loader_version = newest;
    profiles::describe(root, &p)?;
    Ok(true)
}

/// Mods the game would not start without, by the ids it named: one the player switched
/// off is switched on, and for the rest the site finds the newest release for this game
/// and loader. With `newer` the mod is there in a version another one does not accept, and
/// the newest release that suits it takes its place. Each comes with the versions that would do.
/// Returns the ids that are in place now.
#[allow(clippy::too_many_arguments)]
pub async fn supply(
    progress: &Progress,
    client: &Client,
    root: &Path,
    id: &str,
    wanted: &[(&str, &str)],
    newer: bool,
    token: Option<&str>,
) -> Result<Vec<String>> {
    let p = profiles::read(root, id)?;
    let dir = profiles::profile_dir(root, id)?;
    let game = dir.join(".minecraft");
    let mods = game.join("mods");
    fs::create_dir_all(&mods)?;
    let have = jars(&mods)?;
    let tmp = tempfile::tempdir_in(root)?;
    let staged = tmp.path().join("mods");
    fs::create_dir_all(&staged)?;
    let (mut came, mut paths, mut origins, mut replaced) = (Vec::new(), Vec::new(), Vec::new(), Vec::new());
    'wanted: for &(id, range) in wanted.iter().take(20) {
        let present = have.get(id);
        if let Some(jar) = present.filter(|_| !newer) {
            if let Some(on) = jar.to_string_lossy().strip_suffix(".disabled").map(PathBuf::from) {
                profiles::relocate(jar, &on)?;
            }
            came.push(id.to_owned());
            continue;
        }
        let plain = !id.is_empty() && id.len() <= 64 && id.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-' | b'.'));
        if !plain || matches!(id, "minecraft" | "java" | "forge" | "neoforge" | "fabricloader" | "fabric-loader" | "quilt_loader") {
            continue;
        }
        for loader in runs(&p) {
            let Some(found) = by_id(progress, client, token, (&p.game, loader), id, range).await? else {
                continue;
            };
            let name = storable_name(&found.filename);
            if !name.to_ascii_lowercase().ends_with(".jar") {
                continue;
            }
            progress(format!("Установка {name}").into());
            let jar = safe_child(&staged, &name)?;
            bring(client, &found, &jar, &root.join("objects"), None).await?;
            // The site guesses the project by the id, and the jar itself tells whether it is the one.
            let same = present.is_some_and(|old| profiles::same_file(old, &jar).unwrap_or(false));
            if same || !brings(&jar).contains(id) {
                fs::remove_file(&jar)?;
                continue;
            }
            replaced.extend(present.filter(|old| old.extension().is_some_and(|x| x == "jar")).cloned());
            let project = modrinth_project(&found.url).unwrap_or_default();
            origins.push((
                format!("mods/{name}"),
                profiles::Origin { resource: 0, project, version: String::new(), sha512: found.sha512.to_ascii_lowercase() },
            ));
            paths.push(format!("mods/{name}"));
            came.push(id.to_owned());
            continue 'wanted;
        }
    }
    // The version that did not suit stays beside, switched off.
    let aside = |old: &Path| PathBuf::from(format!("{}.disabled", old.display()));
    replaced.sort();
    replaced.dedup();
    for old in &replaced {
        profiles::relocate(old, &aside(old))?;
    }
    if let Err(stop) = commit_files(&game, tmp.path(), &paths, "") {
        for old in &replaced {
            let _ = profiles::relocate(&aside(old), old);
        }
        return Err(stop);
    }
    let _ = profiles::remember_origins(&dir, origins);
    Ok(came)
}

/// The release a build was made from. Builds of earlier launchers did not write it down,
/// but their id was made of it.
async fn made_from(progress: &Progress, client: &Client, p: &Profile, token: Option<&str>) -> Result<Option<(String, bool)>> {
    if !p.release.is_empty() {
        return Ok(Some((p.release.clone(), p.optional)));
    }
    for page in 1..=20 {
        let list = match files(progress, client, p.resource, page, "modpack", ("", ""), token).await {
            Err(stop) if !stop.passes() => return Ok(None),
            list => list?,
        };
        for f in &list.items {
            for optional in [false, true] {
                if build_id(f, p, optional) == p.id {
                    return Ok(Some((f.url.clone(), optional)));
                }
            }
        }
        if !list.more {
            break;
        }
    }
    Ok(None)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_library_of_another_loader_is_not_missed() {
        let of = |text: &str| serde_json::from_str::<Project>(text).unwrap();
        let on = |loader: &str, game: &str| serde_json::from_value::<Profile>(serde_json::json!({ "id": "", "name": "", "game": game, "loader": loader })).unwrap();
        let kotlin = of(r#"{"id":7506,"title":"KotlinLangForge","platforms":["Forge","NeoForge"]}"#);
        assert!(kotlin.foreign(&on("fabric", "26.3")) && !kotlin.foreign(&on("neoforge", "26.3")));
        let api = of(r#"{"id":6077,"title":"Fabric API","platforms":["Fabric"]}"#);
        assert!(api.foreign(&on("neoforge", "1.21.1")) && !api.foreign(&on("quilt", "1.21.1")));
        // What the site does not know is asked for as before.
        for text in [r#"{"id":1,"title":"A"}"#, r#"{"id":1,"title":"A","platforms":null}"#, r#"{"id":1,"title":"A","platforms":[]}"#] {
            assert!(!of(text).foreign(&on("fabric", "1.21.1")));
        }
    }
    #[test]
    fn wrapped_world_with_forge_mods_keeps_its_game_version() {
        use std::io::Write;
        let tmp = tempfile::tempdir().unwrap();
        let game = tmp.path().join(".minecraft");
        let mods = game.join("mods");
        fs::create_dir_all(&mods).unwrap();
        let world = game.join("saves").join("Adventure");
        fs::create_dir_all(&world).unwrap();
        fs::write(world.join("level.dat"), b"world").unwrap();
        fs::write(tmp.path().join("Readme.txt"), b"readme").unwrap();
        let mut jar = zip::ZipWriter::new(fs::File::create(mods.join("adventure.jar")).unwrap());
        jar.start_file("mcmod.info", zip::write::SimpleFileOptions::default())
            .unwrap();
        jar.write_all(br#"[{"mcversion":"1.12.2"},{"mcversion":"${mcversion}"}]"#)
            .unwrap();
        jar.finish().unwrap();
        assert_eq!(bundled_game(&pack_root(tmp.path())), game);
        // The inside of a mods folder by itself is a pack too, with the folders the mods keep there.
        let bare = tempfile::tempdir().unwrap();
        for name in ["TConstruct-1.12.2-2.13.0.jar", "Baubles-1.12.2-1.5.2.jar"] {
            let mut jar = zip::ZipWriter::new(fs::File::create(bare.path().join(name)).unwrap());
            jar.start_file("mcmod.info", zip::write::SimpleFileOptions::default()).unwrap();
            jar.write_all(br#"[{"modid":"some","mcversion":"1.12.2"}]"#).unwrap();
            jar.finish().unwrap();
        }
        fs::create_dir(bare.path().join("memory_repo")).unwrap();
        gather_mods(bare.path()).unwrap();
        assert_eq!(crate::made_for::of(&bare.path().join("mods")), Some(("1.12.2".into(), "forge")));
        assert!(bare.path().join("mods/memory_repo").is_dir());
        // An archive of anything else stays as it is.
        let other = tempfile::tempdir().unwrap();
        fs::write(other.path().join("readme.txt"), "x").unwrap();
        gather_mods(other.path()).unwrap();
        assert!(!other.path().join("mods").exists());
        assert_eq!(crate::made_for::of(&mods), Some(("1.12.2".to_owned(), "forge")));
        assert_eq!(crate::worlds::found(&game.join("saves")).unwrap(), vec![world]);
    }
    #[test]
    fn a_phone_starts_without_the_mods_of_a_computer() {
        use std::io::Write;
        let put = |dir: &Path, file: &str, id: &str, needs: &str| {
            let mods = dir.join(".minecraft").join("mods");
            fs::create_dir_all(&mods).unwrap();
            let mut jar = zip::ZipWriter::new(fs::File::create(mods.join(file)).unwrap());
            jar.start_file("fabric.mod.json", zip::write::SimpleFileOptions::default()).unwrap();
            jar.write_all(format!(r#"{{"id":"{id}","name":"{}","depends":{{"{needs}":"*"}}}}"#, id.to_uppercase()).as_bytes()).unwrap();
            jar.finish().unwrap();
        };
        let p = profiles::new_profile("Сборка", "26.3", "fabric", "").unwrap();
        let tmp = tempfile::tempdir().unwrap();
        let mods = tmp.path().join(".minecraft").join("mods");
        for (file, id, needs) in [
            ("DistantHorizons-2.3.0-b.jar", "distanthorizons", "minecraft"),
            ("axiomatic-1.0.jar", "axiomatic", "minecraft"),
            ("sodium.jar", "sodium", "minecraft"),
            ("voxy-0.2.20-beta.jar", "voxy", "sodium"),
            ("voxygen-26.3-3.0.0.jar", "voxyworldgenv3", "voxy"),
        ] {
            put(tmp.path(), file, id, needs);
        }
        assert_eq!(leave_to_computers(tmp.path(), &p), ["DISTANTHORIZONS", "VOXY", "VOXYWORLDGENV3"]);
        assert_eq!(crate::remedy::enabled(tmp.path()), ["axiomatic-1.0.jar", "sodium.jar"]);
        // The player has switched it back on.
        fs::rename(mods.join("DistantHorizons-2.3.0-b.jar.disabled"), mods.join("DistantHorizons-2.3.0-b.jar")).unwrap();
        assert!(leave_to_computers(tmp.path(), &p).is_empty());
        assert!(mods.join("DistantHorizons-2.3.0-b.jar").is_file());
        // An older launcher kept a list of its own; with Roxy beside it Voxy starts on phones.
        let other = tempfile::tempdir().unwrap();
        fs::write(other.path().join("phone-mods.txt"), "flashback-0.39.jar\n").unwrap();
        for (file, id) in [("flashback-0.39.jar", "flashback"), ("voxy-0.2.16-beta+1.21.11.jar", "voxy"), ("roxy-1.2.jar", "roxy")] {
            put(other.path(), file, id, "minecraft");
        }
        assert!(leave_to_computers(other.path(), &p).is_empty());
    }
    #[test]
    fn a_phone_gets_the_helper_of_a_mod_once() {
        use std::io::Write;
        let tmp = tempfile::tempdir().unwrap();
        let mods = tmp.path().join(".minecraft").join("mods");
        fs::create_dir_all(&mods).unwrap();
        let put = |file: &str, id: &str| {
            let mut jar = zip::ZipWriter::new(fs::File::create(mods.join(file)).unwrap());
            jar.start_file("META-INF/neoforge.mods.toml", zip::write::SimpleFileOptions::default()).unwrap();
            jar.write_all(format!("[[mods]]\nmodId=\"{id}\"\n").as_bytes()).unwrap();
            jar.finish().unwrap();
        };
        put("sable-neoforge-1.21.1-2.0.7.jar", "sable");
        let on = |loader: &str| profiles::new_profile("Сборка", "1.21.1", loader, "").unwrap();
        assert_eq!(phone_helpers(&on("neoforge"), tmp.path()), ["sablebridge"]);
        assert!(phone_helpers(&on("fabric"), tmp.path()).is_empty());
        put("sablebridge-2.2.2.jar", "sablebridge");
        assert!(phone_helpers(&on("neoforge"), tmp.path()).is_empty());
        fs::remove_file(mods.join("sablebridge-2.2.2.jar")).unwrap();
        phone_helped(tmp.path(), "sablebridge");
        assert!(phone_helpers(&on("neoforge"), tmp.path()).is_empty());
    }
    #[test]
    fn a_file_for_another_version_has_a_game_of_its_own() {
        let file = |games: &[&str], loaders: &[&str]| -> Release {
            serde_json::from_value(serde_json::json!({"version": "1", "filename": "a.jar", "size": 1, "url": "", "games": games, "loaders": loaders})).unwrap()
        };
        let home = |f: Release, kind: &str| home_of(&f, kind).map(|(game, loader)| format!("{game} {loader}"));
        assert_eq!(home(file(&["1.20.1", "1.21", "1.9.4"], &["forge", "fabric"]), "mod").as_deref(), Some("1.21 fabric"));
        assert_eq!(home(file(&["1.21.4", "24w14a"], &[]), "resourcepack").as_deref(), Some("1.21.4 vanilla"));
        assert_eq!(home(file(&["1.21"], &["paper"]), "mod"), None);
        assert_eq!(home(file(&[], &["fabric"]), "mod"), None);
    }
    #[test]
    fn a_file_for_another_version_says_which() {
        let file = |games: &[&str], loaders: &[&str]| -> Release {
            serde_json::from_value(serde_json::json!({"version": "1", "filename": "a.zip", "size": 1, "url": "", "games": games, "loaders": loaders})).unwrap()
        };
        // Fresh Animations as the catalog gives it: the newest version first.
        assert_eq!(made_for(&file(&["26.4.1", "26.4", "26.3", "26.1"], &["minecraft"])), "Minecraft 26.1–26.4.1");
        assert_eq!(made_for(&file(&["1.9.4", "1.20.1"], &["forge", "neoforge"])), "Minecraft 1.9.4–1.20.1 (Forge, NeoForge)");
        assert_eq!(made_for(&file(&["1.12.2"], &[])), "Minecraft 1.12.2");
        assert_eq!(made_for(&file(&[], &["fabric"])), "другой версии Minecraft (Fabric)");
        assert!(!compatible(&file(&["26.4.1"], &["minecraft"]), &profile_of("1.21.11", "fabric"), "resourcepack"));
        assert!(compatible(&file(&["1.21.11"], &["minecraft"]), &profile_of("1.21.11", "fabric"), "resourcepack"));
    }
    #[test]
    fn a_mod_tells_the_ids_it_answers_to() {
        use std::io::Write;
        let tmp = tempfile::tempdir().unwrap();
        let jar = |name: &str, about: &str| {
            let path = tmp.path().join("mod.jar");
            let mut zip = zip::ZipWriter::new(fs::File::create(&path).unwrap());
            zip.start_file(name, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(about.as_bytes()).unwrap();
            zip.finish().unwrap();
            let mut ids: Vec<_> = mod_ids(&path).into_iter().collect();
            ids.sort();
            ids
        };
        let fabric = "{\"id\":\"cloth-config\",\"description\":\"two\nlines\",\"provides\":[\"cloth-config2\"],\"depends\":{\"id\":\"x\"}}";
        assert_eq!(jar("fabric.mod.json", fabric), ["cloth-config", "cloth-config2"]);
        assert_eq!(jar("quilt.mod.json", r#"{"quilt_loader":{"id":"qsl","provides":[{"id":"quilted"},"other"]}}"#), ["other", "qsl", "quilted"]);
        let forge = "modLoader=\"javafml\"\r\n[[mods]]\r\nmodId=\"geckolib\" #mandatory\r\n[[dependencies.geckolib]]\r\nmodId=\"forge\"\r\n[[mods]]\r\n  modId = 'second'";
        assert_eq!(jar("META-INF/mods.toml", forge), ["geckolib", "second"]);
        assert_eq!(jar("META-INF/neoforge.mods.toml", forge), ["geckolib", "second"]);
        assert!(jar("readme.txt", "nothing").is_empty());
    }
    /// A jar with these files; one named «.jar» holds the bytes of another jar.
    fn packed(files: &[(&str, &[u8])]) -> Vec<u8> {
        let mut zip = zip::ZipWriter::new(io::Cursor::new(Vec::new()));
        for (name, content) in files {
            zip.start_file(*name, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(content).unwrap();
        }
        zip.finish().unwrap().into_inner()
    }
    fn profile_of(game: &str, loader: &str) -> Profile {
        serde_json::from_value(serde_json::json!({"id": "p", "name": "p", "game": game, "loader": loader, "loader_version": "", "resource": 0})).unwrap()
    }
    #[test]
    fn a_mod_for_another_loader_is_known_by_its_jar() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("mod.jar");
        let made = |files: &[&str]| {
            fs::write(&path, packed(&files.iter().map(|f| (*f, b"{}".as_slice())).collect::<Vec<_>>())).unwrap();
            about(&path)
        };
        let fabric = made(&["fabric.mod.json"]);
        assert_eq!(foreign(&fabric, &profile_of("1.20.1", "forge")), Some("Fabric"));
        assert_eq!(foreign(&fabric, &profile_of("1.20.1", "vanilla")), Some("Fabric"));
        assert_eq!(foreign(&fabric, &profile_of("1.20.1", "quilt")), None);
        let forge = made(&["META-INF/mods.toml"]);
        assert_eq!(foreign(&forge, &profile_of("1.20.1", "neoforge")), None);
        assert_eq!(foreign(&forge, &profile_of("1.21.1", "neoforge")), Some("Forge"));
        assert_eq!(foreign(&made(&["META-INF/neoforge.mods.toml"]), &profile_of("1.21.1", "forge")), Some("NeoForge"));
        assert_eq!(foreign(&made(&["mcmod.info"]), &profile_of("1.12.2", "fabric")), Some("Forge"));
        // One jar for several loaders, and one that says nothing of itself.
        assert_eq!(foreign(&made(&["fabric.mod.json", "META-INF/mods.toml"]), &profile_of("1.20.1", "forge")), None);
        assert_eq!(foreign(&made(&["a.class"]), &profile_of("1.12.2", "forge")), None);
        // Connector runs mods of Fabric on Forge.
        assert!(!translates(tmp.path()));
        fs::write(tmp.path().join("connector.jar"), packed(&[("META-INF/mods.toml", b"[[mods]]\nmodId=\"connectormod\"")])).unwrap();
        assert!(translates(tmp.path()));
    }
    #[test]
    fn a_mod_tells_which_side_needs_it() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("mod.jar");
        let talks = std::cell::Cell::new(false);
        let told = |files: &[(&str, &str)]| {
            fs::write(&path, packed(&files.iter().map(|(name, text)| (*name, text.as_bytes())).collect::<Vec<_>>())).unwrap();
            let all = about(&path);
            talks.set(all.talks);
            (all.id, all.version, all.lone, all.adds)
        };
        let is = |id: &str, version: &str, lone: bool, adds: bool| (id.to_owned(), version.to_owned(), lone, adds);
        let fabric = |side: &str| format!(r#"{{"id":"m","version":"1.2+1.21.1","environment":"{side}"}}"#);
        assert_eq!(told(&[("fabric.mod.json", &fabric("*"))]), is("m", "1.2+1.21.1", false, false));
        assert_eq!(told(&[("fabric.mod.json", &fabric("client"))]), is("m", "1.2+1.21.1", true, false));
        assert_eq!(told(&[("fabric.mod.json", r#"{"id":"m","version":"1"}"#)]), is("m", "1", false, false));
        let quilt = r#"{"quilt_loader":{"id":"q","version":"3"},"minecraft":{"environment":"client"}}"#;
        assert_eq!(told(&[("quilt.mod.json", quilt)]), is("q", "3", true, false));

        let toml = |head: &str, version: &str, sides: &[(&str, &str)]| {
            let needs: String = sides.iter().map(|(id, side)| format!("[[dependencies.f]]\nmodId=\"{id}\"\nmandatory=true\nside=\"{side}\"\n")).collect();
            format!("modLoader=\"javafml\"\n{head}\n[[mods]]\nmodId=\"f\"\nversion=\"{version}\" # own\n[[mods]]\nmodId=\"g\"\nversion=\"9\"\n{needs}")
        };
        let forge = |text: &str| told(&[("META-INF/mods.toml", text), ("META-INF/MANIFEST.MF", "Manifest-Version: 1.0\r\nImplementation-Version: 4.5.6\r\n")]);
        assert_eq!(forge(&toml("", "1.0", &[("forge", "BOTH"), ("minecraft", "BOTH")])), is("f", "1.0", false, false));
        assert_eq!(forge(&toml("", "${file.jarVersion}", &[("minecraft", "CLIENT")])), is("f", "4.5.6", true, false));
        assert_eq!(forge(&toml("", "1.0", &[("minecraft", "BOTH"), ("forge", "CLIENT")])), is("f", "1.0", false, false));
        // A library for one side says nothing of the mod itself.
        assert_eq!(forge(&toml("", "1.0", &[("jei", "CLIENT")])), is("f", "1.0", false, false));
        assert_eq!(forge(&toml("clientSideOnly=true", "1.0", &[("minecraft", "BOTH")])), is("f", "1.0", true, false));
        let old = r#"[{"modid": "old", "name": "Old Mod", "version": "${version}", "mcversion": "1.12.2",}]"#;
        assert_eq!(told(&[("mcmod.info", old), ("assets/old/blockstates/a.json", "{}")]), is("old", "", false, true));
        assert!(talks.get());

        // Whether its two sides talk to each other.
        let speaks = |class: &str, own: &str| {
            told(&[("META-INF/mods.toml", &format!("[[mods]]\nmodId=\"f\"\n{own}")), (class, "")]);
            talks.get()
        };
        assert!(speaks("dev/f/network/Hello.class", "") && speaks("dev/f/HelloPacket.class", "displayTest=\"MATCH_VERSION\""));
        assert!(!speaks("dev/f/network/Hello.class", "displayTest=\"IGNORE_ALL_VERSION\""));
        assert!(!speaks("net/f/Hello.class", "") && !speaks("dev/f/Planet.class", ""));

        // What a world has to know from a mod.
        let adds = |files: &[(&str, &str)]| told(files).3;
        assert!(adds(&[("assets/create/blockstates/cogwheel.json", "{}")]));
        assert!(!adds(&[("assets/minecraft/blockstates/bed.json", "{}"), ("assets/minecraft/models/item/bed.json", "{}")]));
        assert!(!adds(&[("assets/emi/models/item/icon.json", "{}"), ("assets/emi/lang/en_us.json", r#"{"emi.title":"EMI"}"#)]));
        assert!(adds(&[("assets/book/models/item/book.json", "{}"), ("assets/book/lang/en_us.json", r#"{"item.book.guide":"Guide"}"#)]));
        assert!(adds(&[("assets/bags/items/bag.json", "{}"), ("assets/bags/lang/en_US.lang", "itemGroup.bags=Bags\nitem.bags.bag=Bag")]));
        assert!(adds(&[("assets/beasts/lang/en_us.json", r#"{"entity.beasts.wolf":"Wolf"}"#)]));
        assert!(!adds(&[("assets/jade/lang/en_us.json", r#"{"entity.minecraft.cow":"Cow","enchantment.farm.x.desc":"x"}"#)]));
        assert!(!adds(&[("assets/m/lang/ru_ru.json", r#"{"entity.m.wolf":"Волк"}"#)]));
    }
    #[test]
    fn a_mod_tells_what_it_lacks() {
        let tmp = tempfile::tempdir().unwrap();
        let put = |name: &str, files: &[(&str, &[u8])]| {
            let path = tmp.path().join(name);
            fs::write(&path, packed(files)).unwrap();
            path
        };
        let part = packed(&[("fabric.mod.json", br#"{"id":"inner-lib"}"#)]);
        let new = put("new.jar", &[
            ("fabric.mod.json", br#"{"id":"new","depends":{"minecraft":"1.20.1","fabricloader":"*","fabric-rendering-v1":"*","fabric-api-base":"*","geckolib":">=4","inner-lib":"*","there":"*","off":"*"},"suggests":{"extra":"*"}}"#),
            ("META-INF/jars/inner.jar", &part),
        ]);
        put("there.jar", &[("fabric.mod.json", br#"{"id":"there"}"#)]);
        put("off.jar.disabled", &[("fabric.mod.json", br#"{"id":"off"}"#)]);
        let fabric = profile_of("1.20.1", "fabric");
        assert_eq!(missing(tmp.path(), &fabric, &[new.clone()]), ["fabric-api", "geckolib", "off"]);
        // The parts of Fabric API lie inside its jar.
        put("fabric-api.jar", &[("fabric.mod.json", br#"{"id":"fabric-api"}"#), ("META-INF/jars/r.jar", &packed(&[("fabric.mod.json", br#"{"id":"fabric-rendering-v1"}"#)]))]);
        assert_eq!(missing(tmp.path(), &fabric, &[new.clone()]), ["geckolib", "off"]);
        assert!(missing(tmp.path(), &profile_of("1.20.1", "forge"), &[new]).is_empty());

        let toml = "modLoader=\"kotlinforforge\"\nloaderVersion=\"[4,)\"\n[[mods]]\nmodId=\"m\"\n[[dependencies.m]]\nmodId=\"forge\"\nmandatory=true\n[[dependencies.m]] # one\nmodId = 'curios'\nmandatory = true # yes\nside=\"BOTH\"\n[[dependencies.m]]\nmodId=\"jei\"\nmandatory=false\n[[dependencies.m]]\nmodId=\"panel\"\nmandatory=true\nside=\"SERVER\"\n[[dependencies.m]]\nmodId=\"silent\"";
        let forge = put("m.jar", &[("META-INF/mods.toml", toml.as_bytes())]);
        assert_eq!(missing(tmp.path(), &profile_of("1.20.1", "forge"), &[forge]), ["curios", "kotlinforforge"]);
        let neo = "[[mods]]\nmodId=\"n\"\n[[dependencies.n]]\nmodId=\"silent\"\n[[dependencies.n]]\nmodId=\"jei\"\ntype=\"optional\"\n[[dependencies.n]]\nmodId=\"curios\"\ntype=\"required\"";
        let neo = put("n.jar", &[("META-INF/neoforge.mods.toml", neo.as_bytes())]);
        assert_eq!(missing(tmp.path(), &profile_of("1.21.1", "neoforge"), &[neo]), ["curios", "silent"]);

        // A page asks for a library of Quilt; the mod runs on Fabric without it, and one that needs more does not.
        let both = put("both.jar", &[
            ("fabric.mod.json", br#"{"id":"both","depends":{"minecraft":"*","fabric-lifecycle-events-v1":"*"}}"#),
            ("quilt.mod.json", br#"{"quilt_loader":{"id":"both","depends":[{"id":"quilted_fabric_api"}]}}"#),
        ]);
        let needy = put("needy.jar", &[("fabric.mod.json", br#"{"id":"needy","depends":{"nowhere":"*"}}"#)]);
        let old = put("old.jar", &[("a/B.class", b"x")]);
        let spared = |jar: &Path| spares(jar, tmp.path(), &fabric, &[jar.to_path_buf()]);
        assert!(spared(&both));
        assert!(!spared(&needy) && !spared(&old));
        assert!(!spares(&both, tmp.path(), &profile_of("1.20.1", "forge"), &[both.clone()]));
    }
    #[test]
    fn build_parts_keep_their_release() {
        assert_eq!(
            modrinth_release("https://cdn.modrinth.com/data/AANobbMI/versions/u1OEbNKx/sodium-fabric-0.6.0.jar"),
            Some(("AANobbMI".into(), "u1OEbNKx".into()))
        );
        for bad in [
            "https://cdn.modrinth.com/data/AANobbMI/versions/",
            "https://cdn.modrinth.com/data/AANobbMI/files/u1OEbNKx/a.jar",
            "https://example.com/data/AANobbMI/versions/u1OEbNKx/a.jar",
            "https://cdn.modrinth.com/data/AANobbMI/versions/u1O..x/a.jar",
        ] {
            assert_eq!(modrinth_release(bad), None, "{bad}");
        }
        assert!(build_part("mods/sodium.jar") && build_part("shaderpacks/BSL.zip") && build_part("resourcepacks/Faithful.zip"));
        assert!(!build_part("config/sodium.json") && !build_part("mods/") && !build_part("mods/sub/a.jar"));

        let dir = tempfile::tempdir().unwrap();
        let mods = dir.path().join(".minecraft/mods");
        fs::create_dir_all(&mods).unwrap();
        fs::write(mods.join("a.jar"), b"a").unwrap();
        fs::write(mods.join("b.jar.disabled"), b"b").unwrap();
        let origin = |resource| profiles::Origin { resource, project: "P".into(), version: "V".into(), sha512: "h".into() };
        profiles::remember_origins(
            dir.path(),
            vec![("mods/a.jar".into(), origin(1)), ("mods/b.jar".into(), origin(2)), ("mods/gone.jar".into(), origin(3))],
        )
        .unwrap();
        let saved = profiles::origins(dir.path());
        assert_eq!(saved.len(), 2);
        assert_eq!(saved["mods/b.jar"].resource, 2);
        // A removed file loses its record at the next install.
        fs::remove_file(mods.join("a.jar")).unwrap();
        fs::write(mods.join("c.jar"), b"c").unwrap();
        profiles::remember_origins(dir.path(), vec![("mods/c.jar".into(), origin(4))]).unwrap();
        let saved = profiles::origins(dir.path());
        assert!(!saved.contains_key("mods/a.jar") && saved["mods/c.jar"].resource == 4 && saved.len() == 2);
    }
    /// A jar with one entry, which is how the content of a test file is told apart.
    fn jar(path: &Path, content: &str) {
        use std::io::Write;
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
        zip.start_file("content", zip::write::SimpleFileOptions::default()).unwrap();
        zip.write_all(content.as_bytes()).unwrap();
        zip.finish().unwrap();
    }
    fn content(path: &Path) -> String {
        let mut text = String::new();
        open_zip(path).unwrap().by_name("content").unwrap().read_to_string(&mut text).unwrap();
        text
    }
    #[test]
    fn a_build_keeps_its_folder_when_the_choice_of_files_changes() {
        let root = tempfile::tempdir().unwrap();
        let file: Release = serde_json::from_value(serde_json::json!({"version": "1", "url": "https://cdn.modrinth.com/data/a/versions/b/c.mrpack", "filename": "c.mrpack", "size": 1})).unwrap();
        let p = profiles::new_profile("Сборка", "1.20.1", "fabric", "0.16.0").unwrap();
        let (with, without) = (build_id(&file, &p, true), build_id(&file, &p, false));
        assert_ne!(with, without);
        assert_eq!(home_id(root.path(), &file, &p, true), with);
        fs::create_dir_all(profiles::profile_dir(root.path(), &without).unwrap()).unwrap();
        assert_eq!(home_id(root.path(), &file, &p, true), without, "the build is there already");
        assert_eq!(home_id(root.path(), &file, &p, false), without);
        fs::create_dir_all(profiles::profile_dir(root.path(), &with).unwrap()).unwrap();
        assert_eq!(home_id(root.path(), &file, &p, true), with);
    }

    #[test]
    fn a_library_stays_and_a_damaged_or_chosen_file_gives_way() {
        let (game, stage) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let (game, stage) = (game.path(), stage.path());
        jar(&game.join("mods/library.jar"), "mine");
        jar(&game.join("mods/chosen.jar"), "old");
        fs::write(game.join("mods/damaged.jar"), b"PK cut short").unwrap();
        for name in ["library", "chosen", "damaged", "new"] {
            jar(&stage.join(format!("mods/{name}.jar")), "theirs");
        }
        let paths = ["library", "chosen", "damaged", "new"].map(|n| format!("mods/{n}.jar"));
        commit_files(game, stage, &paths, "mods/chosen.jar").unwrap();
        let now = |name: &str| content(&game.join(format!("mods/{name}.jar")));
        assert_eq!([now("library"), now("chosen"), now("damaged"), now("new")], ["mine", "theirs", "theirs", "theirs"]);
        assert_eq!(fs::read_dir(game.join("mods")).unwrap().count(), 4, "nothing is left aside");
    }
    #[test]
    fn a_reinstall_puts_back_only_what_was_lost() {
        let (game, stage) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let (game, stage) = (game.path(), stage.path());
        for name in ["same", "gone", "cut", "off", "updated"] {
            jar(&stage.join(format!("mods/{name}.jar")), "pack");
        }
        fs::create_dir_all(stage.join("config")).unwrap();
        fs::create_dir_all(game.join("config")).unwrap();
        for name in ["mine.toml", "zeros.toml"] {
            fs::write(stage.join("config").join(name), b"pack").unwrap();
        }
        jar(&game.join("mods/same.jar"), "pack");
        fs::write(game.join("mods/cut.jar"), &fs::read(stage.join("mods/cut.jar")).unwrap()[..20]).unwrap();
        jar(&game.join("mods/off.jar.disabled"), "pack");
        jar(&game.join("mods/updated.jar"), "a newer release of the mod");
        fs::write(game.join("config/mine.toml"), b"player").unwrap();
        fs::write(game.join("config/zeros.toml"), [0u8; 4]).unwrap();
        assert_eq!(mend(game, stage, false).unwrap(), 3);
        assert_eq!(content(&game.join("mods/gone.jar")), "pack");
        assert_eq!(content(&game.join("mods/cut.jar")), "pack");
        assert_eq!(content(&game.join("mods/updated.jar")), "a newer release of the mod");
        assert!(!game.join("mods/off.jar").exists(), "a mod that is switched off stays off");
        assert_eq!(fs::read(game.join("config/mine.toml")).unwrap(), b"player");
        assert_eq!(fs::read(game.join("config/zeros.toml")).unwrap(), b"pack");
    }
    #[test]
    fn a_pack_names_its_loader_in_several_ways() {
        let ask = |game: &str, pairs: &[(&str, &str)]| {
            let map = pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect();
            pack_loader(game, &map).map(|(l, v)| format!("{l} {v}"))
        };
        let mc = ("minecraft", "1.21.1");
        assert_eq!(ask("1.21.1", &[mc]).unwrap(), "vanilla ");
        assert_eq!(ask("1.21.1", &[mc, ("fabric-loader", "0.16.5")]).unwrap(), "fabric 0.16.5");
        assert_eq!(ask("1.21.1", &[mc, ("neo-forge", "21.1.77")]).unwrap(), "neoforge 21.1.77");
        assert_eq!(ask("1.20.1", &[("forge", "1.20.1-47.2.0")]).unwrap(), "forge 47.2.0");
        assert_eq!(ask("1.20.1", &[("forge", "47.2.0"), ("neoforge", "47.1.106")]).unwrap(), "forge 47.2.0");
        assert_eq!(ask("1.21.1", &[("fabric-loader", "0.16.5"), ("quilt-loader", "0.27.1")]).unwrap(), "quilt 0.27.1");
        assert_eq!(ask("1.21.1", &[("fabric-loader", "latest")]).unwrap(), "fabric ");
        assert!(ask("1.21.1", &[mc, ("liteloader", "1")]).unwrap_err().message.contains("liteloader"));
    }
    #[test]
    fn an_odd_archive_unpacks_and_a_hostile_one_does_not() {
        use std::io::Write;
        let tmp = tempfile::tempdir().unwrap();
        let make = |name: &str, entries: &[(&str, &str)]| {
            let path = tmp.path().join(name);
            let mut zip = zip::ZipWriter::new(fs::File::create(&path).unwrap());
            for (entry, text) in entries {
                zip.start_file(*entry, zip::write::SimpleFileOptions::default()).unwrap();
                zip.write_all(text.as_bytes()).unwrap();
            }
            zip.finish().unwrap();
            path
        };
        let odd = make("odd.zip", &[("overrides/config/a.toml", "a"), ("overrides/config/why?.toml", "b"), ("overrides/con/c", "c"), ("overrides/dot.", "d"), ("Путь /saves/Дом/level.dat", "w")]);
        let out = tmp.path().join("out");
        fs::create_dir(&out).unwrap();
        unzip(&|_| {}, "", &odd, &out).unwrap();
        assert_eq!(fs::read(out.join("overrides/config/a.toml")).unwrap(), b"a");
        // A name Windows does not keep is changed, and nothing under it is lost.
        for (file, text) in [("overrides/config/why_.toml", "b"), ("overrides/_con/c", "c"), ("overrides/dot", "d"), ("Путь/saves/Дом/level.dat", "w")] {
            assert_eq!(fs::read_to_string(out.join(file)).unwrap(), text);
        }
        let hostile = make("hostile.zip", &[("a", "a"), ("../evil", "x")]);
        let out = tmp.path().join("out2");
        fs::create_dir(&out).unwrap();
        assert!(unzip(&|_| {}, "", &hostile, &out).is_err());
        assert!(!out.join("a").exists() && !tmp.path().join("evil").exists());
        fs::write(tmp.path().join("page.zip"), b"<html>").unwrap();
        assert!(unzip(&|_| {}, "", &tmp.path().join("page.zip"), &out).is_err());
        // A packer that writes the packed size and the whole one into each other's places.
        let long = "colour = 1\n".repeat(9_000);
        let swapped = make("swapped.zip", &[("long.toml", long.as_str()), ("tiny.json", "{}"), ("empty.txt", "")]);
        let mut raw = fs::read(&swapped).unwrap();
        let heads: Vec<usize> = (0..raw.len() - 4).filter(|&i| raw[i..].starts_with(b"PK\x01\x02")).collect();
        assert_eq!(heads.len(), 3);
        for head in heads {
            let (packed, whole) = raw[head + 20..head + 28].split_at_mut(4);
            packed.swap_with_slice(whole);
        }
        fs::write(&swapped, &raw).unwrap();
        let out = tmp.path().join("out3");
        fs::create_dir(&out).unwrap();
        unzip(&|_| {}, "", &swapped, &out).unwrap();
        assert_eq!(fs::read_to_string(out.join("long.toml")).unwrap(), long);
        assert_eq!(fs::read(out.join("tiny.json")).unwrap(), b"{}");
        assert_eq!(fs::read(out.join("empty.txt")).unwrap(), b"");
        // The sum still tells damaged data.
        let at = raw.windows(9).position(|w| w == b"long.toml").unwrap() + 9 + 20;
        raw[at] ^= 0x55;
        fs::write(&swapped, &raw).unwrap();
        assert!(unzip(&|_| {}, "", &swapped, &out).is_err());
    }
    #[test]
    fn pack_files_name_their_modrinth_project() {
        let cdn = "https://cdn.modrinth.com/data/AANobbMI/versions/OihdIimA/sodium.jar";
        assert_eq!(modrinth_project(cdn).as_deref(), Some("AANobbMI"));
        for other in [
            "https://cdn.modrinth.com/user/AANobbMI/versions/x/a.jar",
            "https://cdn.modrinth.com/data/AANobbMI/a.jar",
            "http://cdn.modrinth.com/data/AANobbMI/versions/x/a.jar",
            "https://edge.forgecdn.net/files/1/2/a.jar",
            "https://cdn.modrinth.com/data/a%2Fb/versions/x/a.jar",
            "not a url",
        ] {
            assert_eq!(modrinth_project(other), None, "{other}");
        }
    }
    #[test]
    fn failed_install_removes_only_new_files() {
        let game = tempfile::tempdir().unwrap();
        let stage = tempfile::tempdir().unwrap();
        jar(&game.path().join("chosen.jar"), "old");
        jar(&stage.path().join("chosen.jar"), "new");
        jar(&stage.path().join("new.jar"), "new");
        let paths = [
            "chosen.jar".into(),
            "new.jar".into(),
            "missing.jar".into(),
        ];
        assert!(commit_files(game.path(), stage.path(), &paths, "chosen.jar").is_err());
        assert_eq!(content(&game.path().join("chosen.jar")), "old");
        assert_eq!(fs::read_dir(game.path()).unwrap().count(), 1);
    }
    #[test]
    #[ignore = "Uses a real public forum release and a private QA directory"]
    fn install_live_pack() {
        let root = PathBuf::from(std::env::var_os("MCDEV_PACK_QA").expect("isolated QA directory"));
        fs::create_dir_all(root.join("profiles")).unwrap();
        tauri::async_runtime::block_on(async {
            let client = net::client().unwrap();
            // MCDEV_PACK_ID picks another public modpack from the catalog.
            let id = std::env::var("MCDEV_PACK_ID")
                .ok()
                .and_then(|v| v.parse().ok())
                .unwrap_or(227038);
            let file = files(&|_| {}, &client, id, 1, "", ("", ""), None)
                .await
                .unwrap()
                .items
                .into_iter()
                .find(|f| f.primary && f.filename.ends_with(".mrpack"))
                .unwrap();
            let request = || Install {
                resource: id,
                page: 1,
                url: file.url.clone(),
                ..Install::default()
            };
            let report = |r: net::Report| println!("{} {:?}/{:?} {:?}", r.text, r.done, r.total, r.files);
            let done = install(&report, &client, &root, request(), false, None)
                .await
                .unwrap();
            assert!(done.skipped.is_empty(), "skipped {:?}", done.skipped);
            let p = done.profile;
            let dir = profiles::profile_dir(&root, &p.id)
                .unwrap()
                .join(".minecraft");
            let mods = fs::read_dir(dir.join("mods"))
                .unwrap()
                .collect::<std::io::Result<Vec<_>>>()
                .unwrap();
            assert!(mods.len() > 1);
            let one = mods[0].path();
            let original = fs::read(&one).unwrap();
            fs::remove_file(&one).unwrap();
            fs::write(dir.join("options.txt"), b"QA player settings").unwrap();
            let repeated = install(&|_| {}, &client, &root, request(), false, None)
                .await
                .unwrap()
                .profile;
            assert_eq!(p.id, repeated.id);
            assert_eq!(fs::read(one).unwrap(), original);
            assert_eq!(
                fs::read(dir.join("options.txt")).unwrap(),
                b"QA player settings"
            );
            println!(
                "Verified {} mod files in {} {} {} (profile {})",
                mods.len(),
                p.loader,
                p.loader_version,
                p.game,
                p.id
            );
        });
    }
}
