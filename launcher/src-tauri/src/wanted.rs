//! Files a modpack only names. Some authors do not let their mods travel inside a pack, so the pack
//! brings a list of them and a mod, Missing Mods Checker, that reads it as the game starts. With a
//! file absent it opens an English window, sends the player to the authors' pages and ends the
//! game; a phone cannot show that window at all. The launcher reads the same list before the game
//! does: what the catalogue has comes by itself, the pages of the rest open in the browser a few at
//! a time, and every file that has arrived goes where the pack wants it. The mod itself is left
//! with nothing to ask for: an older one does not know a file by the very name its list gives.
//!
//! Other packs ask in the menu of the game: until a certain mod is there, FancyMenu shows the
//! addresses of the pages in place of the buttons that open a world. Such a page does not tell the
//! name of its file, so a file that has come is known by the words of its page.

use crate::{
    install::{self, About},
    net::{self, error, unheld, Kind, Stop},
    profiles::{self, Profile},
    safepath::{safe_file_name, safe_join, storable_name},
    AppState, Failure,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use futures_util::{stream, StreamExt};
use regex::{Regex, RegexBuilder};
use reqwest::{Client, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::{Arc, LazyLock, Mutex},
    time::{Duration, SystemTime},
};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

type Result<T> = net::Result<T, Stop>;

/// The list as the mod reads it, in the folder of the game.
const LIST: &str = "config/missing_mods_checker.json";
/// Where the menus of the game are described.
const MENUS: &str = "config/fancymenu/customization";
/// The author's list in the folder of the profile, while the game reads only what is absent.
const WHOLE: &str = "wanted.json";
/// More files than any pack leaves to the player, and longer than any list of them.
const MOST: usize = 500;
const LONGEST: u64 = 1 << 20;
/// Pages opened with one word of the player.
const PAGES: usize = 6;
/// What a browser calls a file that is still on its way.
const HALF: [&str; 6] = ["crdownload", "part", "partial", "download", "opdownload", "tmp"];
/// How much a file has to have in common with the words of a page to be taken for its file.
const LIKE: f32 = 0.5;
/// A page that hands over one certain file, whatever stands before its address.
static LINK: LazyLock<Regex> = LazyLock::new(|| {
    let page = r"minecraft/([a-z-]+)/([\w.-]+)/(?:download|files)/\d+";
    Regex::new(&format!(r"https://(?:www\.)?curseforge\.com/(?:{page}|api/v1/mods/\d+/files/\d+/download)")).unwrap()
});

/// One file of the list.
struct Named {
    title: String,
    /// The name of the file, or a pattern for it; the name of the page when the list gives no more.
    name: String,
    /// The list gives no more than a page.
    unnamed: bool,
    mask: Option<Regex>,
    page: Option<Url>,
    /// The name of the file when the address leads to it and not to a page.
    direct: Option<String>,
    folder: String,
    /// The words of the author, as they go back into the list.
    entry: Value,
}

/// A file the player still has to fetch, as the window shows it.
#[derive(Serialize, Debug, PartialEq, Clone)]
pub struct Wanted {
    pub title: String,
    pub file: String,
    pub folder: String,
    /// The site its page is on; empty when the list gives none.
    pub site: String,
    /// The name of the file is not known, and the pack opens without it.
    pub loose: bool,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
struct Whole {
    list: Vec<Value>,
    /// The sum of the list written for the game: another one there came with a new pack.
    short: String,
    /// The files the player goes on without.
    without: Vec<String>,
    /// The files that have come for pages that do not tell their names.
    came: HashMap<String, String>,
    /// The menus that ask for files and that the launcher has switched off.
    quiet: Vec<String>,
    /// The menus that ask for these files, and the mods that end the asking.
    #[serde(skip)]
    menus: Vec<String>,
    #[serde(skip)]
    guards: Vec<String>,
}

impl Named {
    fn read(entry: Value) -> Option<Self> {
        let word = |key: &str| entry[key].as_str().unwrap_or_default().trim().to_owned();
        let (name, unnamed) = Some((word("pattern"), false)).filter(|(name, _)| !name.is_empty()).unwrap_or_else(|| (word("slug"), true));
        if name.is_empty() || name.len() > 300 {
            return None;
        }
        let folder = Some(word("destination")).filter(|f| !f.is_empty() && !f.eq_ignore_ascii_case("mods"));
        let title = Some(word("displayName")).filter(|t| !t.is_empty());
        let page = Url::parse(&word("url")).ok().filter(|u| u.scheme() == "https" && u.username().is_empty() && u.host_str().is_some());
        let last = page.as_ref().and_then(|u| u.path_segments()?.next_back());
        let direct = last.map(|s| percent_encoding::percent_decode_str(s).decode_utf8_lossy().into_owned()).filter(|s| archive(s));
        // Some lists give no more than the beginning of a name.
        let mask = if archive(&name) || name.contains('*') { format!("^(?:{name})$") } else { format!(r"^(?:{name})(?:[^a-z].*)?\.(?:jar|zip)$") };
        Some(Self {
            title: title.unwrap_or_else(|| name.clone()).chars().take(120).collect(),
            mask: RegexBuilder::new(&mask).case_insensitive(true).size_limit(1 << 20).build().ok(),
            page,
            direct,
            folder: folder.unwrap_or_else(|| "mods".to_owned()),
            name,
            unnamed,
            entry,
        })
    }

    /// Whether a file already there is the one of this page: its name, or what the mod says of itself, is
    /// the name of the page.
    fn called(&self, name: &str, about: &About) -> bool {
        let own = words(&self.name).concat();
        let same = |text: &str| !own.is_empty() && words(text).concat() == own;
        same(told(name)) || about.names.iter().chain(&about.ids).any(|text| same(text)) || self.leads(about)
    }

    /// Whether the mod itself names this page as its own.
    fn leads(&self, about: &About) -> bool {
        about.pages.iter().any(|page| page.contains("curseforge.com/") && page.split('/').any(|part| part.eq_ignore_ascii_case(&self.name)))
    }

    /// How close a file is to the words of this page.
    fn close(&self, name: &str, about: &About) -> f32 {
        if self.leads(about) {
            return 2.0;
        }
        let own = [words(&self.name), words(&self.title)];
        let mut best = 0.0;
        for text in about.names.iter().chain(&about.ids).map(String::as_str).chain([told(name)]) {
            let text = words(text);
            best = own.iter().map(|own| alike(own, &text)).fold(best, f32::max);
        }
        best
    }

    /// The very name of the file, when the list tells it.
    fn file(&self) -> &str {
        self.direct.as_deref().unwrap_or(&self.name)
    }

    /// Whether a file of this name is the one the author means.
    fn is(&self, name: &str) -> bool {
        if self.unnamed {
            return false;
        }
        let same = |own: &str| own.to_lowercase() == name.to_lowercase();
        same(&self.name) || same(self.file()) || self.mask.as_ref().is_some_and(|m| m.is_match(name))
    }

    /// The name a downloaded file has to have in the pack; None when it is another file. A browser
    /// numbers a second download of a name and may write its spaces in another way.
    fn stands_as(&self, saved: &str) -> Option<String> {
        let name = unnumbered(saved);
        if self.is(&name) {
            return Some(name);
        }
        let plain = |s: &str| s.to_lowercase().replace("%20", " ").replace("%2b", " ").replace(['+', '_'], " ");
        (plain(&name) == plain(self.file())).then(|| self.file().to_owned())
    }

    fn shown(&self) -> Wanted {
        Wanted {
            title: self.title.clone(),
            file: self.file().to_owned(),
            folder: self.folder.clone(),
            site: self.page.as_ref().and_then(|u| u.host_str()).unwrap_or_default().trim_start_matches("www.").to_owned(),
            loose: self.unnamed,
        }
    }
}

/// The words a name is made of, without those that say only what the mod is for.
fn words(text: &str) -> Vec<String> {
    let mut all = vec![String::new()];
    let mut small = false;
    for c in text.chars().filter(|c| !matches!(c, '\'' | '’')) {
        // One word may follow another with no more than a capital letter.
        if !c.is_alphabetic() || c.is_uppercase() && small {
            all.push(String::new());
        }
        small = c.is_lowercase();
        if c.is_alphabetic() {
            all.last_mut().unwrap().extend(c.to_lowercase());
        }
    }
    all.retain(|word| word.chars().count() > 1);
    let plain = |word: &String| !matches!(word.as_str(), "fabric" | "forge" | "neoforge" | "quilt" | "mod" | "the" | "for" | "and");
    if all.iter().any(plain) {
        all.retain(plain);
    }
    all
}

/// The name of a file up to its version.
fn told(name: &str) -> &str {
    let stem = name.rsplit_once('.').map_or(name, |(stem, _)| stem);
    let digit = |i: usize| stem[i..].trim_start_matches(['v', 'V']).starts_with(|c: char| c.is_ascii_digit());
    let end = stem.char_indices().skip(1).find(|&(i, c)| !c.is_alphanumeric() && digit(i + c.len_utf8())).map(|(i, _)| i);
    &stem[..end.unwrap_or(stem.len())]
}

/// The share of the words that two names have in common, from both sides.
fn alike(a: &[String], b: &[String]) -> f32 {
    let share = |of: &[String], text: &str| {
        let whole: usize = of.iter().map(String::len).sum();
        // «Dangers» and «danger» are one word here.
        let stem = |word: &String| word.strip_suffix('s').filter(|w| w.len() > 2).unwrap_or(word).to_owned();
        let found: usize = of.iter().filter(|word| text.contains(&stem(word))).map(String::len).sum();
        found as f32 / whole.max(1) as f32
    };
    (share(a, &b.concat()) + share(b, &a.concat())) / 2.0
}

fn archive(name: &str) -> bool {
    let name = name.to_lowercase();
    name.ends_with(".jar") || name.ends_with(".zip")
}

/// «mod (1).jar» is «mod.jar» that was downloaded once more.
fn unnumbered(name: &str) -> String {
    let (stem, end) = name.rsplit_once('.').unwrap_or((name, ""));
    let short = stem.strip_suffix(')').and_then(|s| s.rsplit_once(" (")).filter(|(s, n)| !s.is_empty() && !n.is_empty() && n.len() < 4 && n.bytes().all(|c| c.is_ascii_digit()));
    match short {
        Some((stem, _)) if !end.is_empty() => format!("{stem}.{end}"),
        _ => name.to_owned(),
    }
}

fn little(path: &Path) -> Option<Vec<u8>> {
    let mut bytes = Vec::new();
    unheld(|| fs::File::open(path)).ok()?.take(LONGEST + 1).read_to_end(&mut bytes).ok()?;
    (bytes.len() as u64 <= LONGEST).then_some(bytes)
}

fn sum(bytes: &[u8]) -> String {
    hex::encode(Sha256::digest(bytes))
}

/// The files the menus of the game ask for.
#[derive(Default)]
struct Menus {
    list: Vec<Value>,
    /// The mods that end the asking.
    guards: Vec<String>,
    /// The files that describe these menus.
    names: Vec<String>,
}

impl Menus {
    fn read(game: &Path, quiet: &[String]) -> Self {
        let mut all = Self::default();
        let mut names: Vec<String> = fs::read_dir(game.join(MENUS)).into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect();
        names.retain(|name| name.ends_with(".txt"));
        names.sort();
        for name in names {
            let Some(text) = little(&game.join(MENUS).join(&name)).map(|b| String::from_utf8_lossy(&b).into_owned()) else {
                continue;
            };
            let (list, guards, on) = menu(&text);
            // Without a mod that it waits for, a menu only tells of more mods to those who want them.
            if list.is_empty() || guards.is_empty() || !(on || quiet.contains(&name)) {
                continue;
            }
            for entry in list {
                if !all.list.iter().any(|other| other["slug"] == entry["slug"]) {
                    all.list.push(entry);
                }
            }
            all.guards.extend(guards);
            all.names.push(name);
        }
        all
    }
}

/// One menu: the files its buttons lead to, the mods it waits for, and whether it is on.
fn menu(text: &str) -> (Vec<Value>, Vec<String>, bool) {
    let (mut list, mut guards, mut on) = (Vec::new(), Vec::new(), true);
    let (mut meta, mut label, mut links) = (false, "", Vec::new());
    if !text.contains("curseforge.com/") {
        return (list, guards, on);
    }
    for line in text.lines() {
        if line.starts_with('}') {
            // A button of one file is called by the name of the file.
            let own = if links.len() == 1 { label } else { "" };
            list.extend(links.drain(..).filter_map(|link| entry(&link, own)));
            (meta, label) = (false, "");
        } else if let Some((key, value)) = line.trim().split_once(" = ") {
            if meta && key == "is_enabled" {
                on = value == "true";
            } else if meta && key.contains("_is_mod_loaded]") && key.contains("[requirement_mode:if_not]") {
                guards.extend(value.split(',').map(|id| id.trim().to_owned()).filter(|id| !id.is_empty()));
            } else if key == "label" {
                label = value;
            } else if key.contains("[action_type:openlink]") {
                links.extend(LINK.captures(value));
            }
        } else if line.starts_with("layout-meta") {
            meta = true;
        }
    }
    (list, guards, on)
}

/// A file behind a button, put the way the list of a pack names its files.
fn entry(link: &regex::Captures, label: &str) -> Option<Value> {
    let folder = match link.get(1).map_or("mc-mods", |kind| kind.as_str()) {
        "mc-mods" => "mods",
        "texture-packs" | "mc-addons" => "resourcepacks",
        "shaders" => "shaderpacks",
        "data-packs" => "datapacks",
        _ => return None,
    };
    let named = words(label);
    let slug = link.get(2).map_or_else(|| named.join("-"), |slug| slug.as_str().to_lowercase());
    let title = if named.is_empty() { titled(&slug) } else { label.trim().to_owned() };
    (!slug.is_empty()).then(|| json!({ "displayName": title, "slug": slug, "url": &link[0], "destination": folder }))
}

/// «ftb-quests-fabric» is «FTB Quests» to a reader.
fn titled(slug: &str) -> String {
    let mut title = String::new();
    for word in slug.split('-').filter(|w| !matches!(*w, "" | "fabric" | "forge" | "neoforge" | "quilt")) {
        let small = !title.is_empty() && matches!(word, "of" | "the" | "and" | "for" | "in" | "to" | "n" | "x" | "o");
        let short = matches!(word, "ftb" | "gui" | "hud" | "nbt" | "uuid" | "rpg" | "api" | "deuf");
        let (first, rest) = word.split_at(word.chars().next().map_or(0, char::len_utf8));
        if !title.is_empty() {
            title.push(' ');
        }
        match (short, small) {
            (true, _) => title += &word.to_uppercase(),
            (_, true) => title += word,
            _ => title += &(first.to_uppercase() + rest),
        }
    }
    if title.is_empty() { slug.to_owned() } else { title }
}

/// Switches a menu on or off: the mark stands in its own description.
fn turn(menu: &Path, on: bool) -> Result<()> {
    const MARK: &str = "is_enabled = ";
    let text = unheld(|| fs::read_to_string(menu))?;
    let Some(at) = text.find(MARK).map(|at| at + MARK.len()) else {
        return Ok(());
    };
    let end = text[at..].find(['\r', '\n']).map_or(text.len(), |end| at + end);
    if &text[at..end] == if on { "true" } else { "false" } {
        return Ok(());
    }
    let part = menu.with_extension("txt.part");
    unheld(|| fs::write(&part, format!("{}{on}{}", &text[..at], &text[end..])))?;
    Ok(unheld(|| fs::rename(&part, menu))?)
}

/// What the mods of a folder say of themselves. A window that waits for files asks every two
/// seconds: a jar is read again only when it has changed.
fn told_by(mods: &Path) -> HashMap<String, Arc<About>> {
    type Read = (u64, SystemTime, Arc<About>);
    static READ: LazyLock<Mutex<HashMap<PathBuf, Read>>> = LazyLock::new(Mutex::default);
    let mut read = READ.lock().unwrap_or_else(|e| e.into_inner());
    let (mut now, mut all) = (HashMap::new(), HashMap::new());
    for e in fs::read_dir(mods).into_iter().flatten().flatten() {
        let (path, name) = (e.path(), switched(&e.file_name().to_string_lossy()).to_owned());
        let Some(file) = e.metadata().ok().filter(|m| m.is_file() && archive(&name)) else {
            continue;
        };
        let (size, changed) = (file.len(), file.modified().unwrap_or(SystemTime::UNIX_EPOCH));
        let known = read.remove(&path).filter(|r| (r.0, r.1) == (size, changed)).map(|r| r.2);
        let about = known.unwrap_or_else(|| Arc::new(install::about(&path)));
        all.insert(name, about.clone());
        now.insert(path, (size, changed, about));
    }
    *read = now;
    all
}

/// The name of a mod, also of one that the player has switched off: that one is not asked for again.
fn switched(name: &str) -> &str {
    name.strip_suffix(".disabled").unwrap_or(name)
}

impl Whole {
    /// The author's list, whatever part of it the game reads now.
    fn read(dir: &Path) -> Self {
        let game = dir.join(".minecraft");
        let kept = little(&dir.join(WHOLE)).and_then(|b| serde_json::from_slice::<Self>(&b).ok()).unwrap_or_default();
        let mut now = Self::default();
        if let Some(list) = little(&game.join(LIST)) {
            now.short = sum(&list);
            now.list = serde_json::from_slice(&list).unwrap_or_default();
        } else {
            let menus = Menus::read(&game, &kept.quiet);
            now.short = sum(&serde_json::to_vec(&menus.list).unwrap_or_default());
            (now.list, now.guards, now.menus) = (menus.list, menus.guards, menus.names);
        }
        if kept.short != now.short {
            return now;
        }
        Self { guards: now.guards, menus: now.menus, ..kept }
    }

    /// Writes for the game a list of what the player still has to fetch.
    fn settle(mut self, dir: &Path) -> Result<()> {
        if !self.menus.is_empty() {
            return self.hush(dir);
        }
        let left: Vec<Value> = self.asked(dir).into_iter().map(|file| file.entry).collect();
        self.short = sum(&serde_json::to_vec(&left).map_err(error)?);
        // The whole list first: without it the author's words would be lost.
        profiles::write_json(&dir.join(WHOLE), &self)?;
        profiles::write_json(&dir.join(".minecraft").join(LIST), &left)
    }

    /// Keeps what has come. The menus that ask for the files are off while the player goes on
    /// without some of them: they stand in place of the buttons that open a world.
    fn hush(mut self, dir: &Path) -> Result<()> {
        let off = !self.without.is_empty();
        let menus = std::mem::take(&mut self.menus);
        let before = std::mem::replace(&mut self.quiet, if off { menus.clone() } else { Vec::new() });
        if !off && before.is_empty() && self.came.is_empty() {
            return Ok(());
        }
        profiles::write_json(&dir.join(WHOLE), &self)?;
        for name in if off { menus } else { before } {
            turn(&safe_join(&dir.join(".minecraft").join(MENUS), &name)?, !off)?;
        }
        Ok(())
    }

    /// What the player still has to fetch.
    fn asked(&self, dir: &Path) -> Vec<Named> {
        self.absent(dir).into_iter().filter(|file| !self.without.contains(&file.name)).collect()
    }

    /// What the list names and the game does not have.
    fn absent(&self, dir: &Path) -> Vec<Named> {
        let game = dir.join(".minecraft");
        let told = if self.guards.is_empty() { HashMap::new() } else { told_by(&game.join("mods")) };
        let there = |id: &String| told.values().any(|about| about.ids.contains(id));
        // A pack that asks no more was filled by the player before the launcher could help.
        if !self.guards.is_empty() && self.came.is_empty() && self.without.is_empty() && self.guards.iter().all(there) {
            return Vec::new();
        }
        let mut folders: HashMap<String, Vec<String>> = HashMap::new();
        let named = self.list.iter().take(MOST).cloned().filter_map(Named::read);
        named
            .filter(|file| {
                // A place outside the game is no business of a pack.
                let Ok(folder) = safe_join(&game, &file.folder) else {
                    return false;
                };
                let names = folders.entry(file.folder.clone()).or_insert_with(|| {
                    let entries = fs::read_dir(folder).into_iter().flatten().flatten();
                    entries.filter(|e| e.path().is_file()).map(|e| switched(&e.file_name().to_string_lossy()).to_owned()).collect()
                });
                if !file.unnamed {
                    return !names.iter().any(|name| file.is(name));
                }
                let silent = About::default();
                let known = self.came.get(&file.name).is_some_and(|came| names.contains(came));
                !known && !names.iter().any(|name| file.called(name, told.get(name).map_or(&silent, |about| about)))
            })
            .collect()
    }
}

/// The mod of the pack reads its list as the game starts: it finds there only what is absent.
pub fn settle(dir: &Path) {
    let whole = Whole::read(dir);
    if !whole.list.is_empty() {
        // An old list left there does no more harm than the pack without the launcher.
        let _ = whole.settle(dir);
    }
}

/// The files the player has to fetch before this profile can start.
pub fn missing(root: &Path, profile: &str) -> Vec<Wanted> {
    let dir = profiles::profile_dir(root, profile);
    dir.map_or_else(|_| Vec::new(), |dir| Whole::read(&dir).asked(&dir).iter().map(Named::shown).collect())
}

/// Puts a file where the pack wants it, under the name its mod looks for.
fn place(dir: &Path, file: &Named, name: &str, from: &Path, take: bool) -> Result<()> {
    if !crate::install::sound(from) {
        return Err(Stop::new(Kind::Unavailable, format!("Файл {name} скачался не целиком, скачайте его ещё раз")));
    }
    let folder = safe_join(&dir.join(".minecraft"), &file.folder)?;
    let to = safe_join(&folder, &safe_file_name(name)?)?;
    fs::create_dir_all(&folder)?;
    if take && fs::rename(from, &to).is_ok() {
        return Ok(());
    }
    // From another disk it comes as a copy, and one that is cut short must not pass for the file.
    let part = to.with_file_name(format!("{name}.part"));
    unheld(|| fs::copy(from, &part))?;
    unheld(|| fs::rename(&part, &to))?;
    if take {
        let _ = fs::remove_file(from);
    }
    Ok(())
}

/// Which of the pages without a name a new file has come from: the words of a page are looked for
/// in the name of the file and in what the mod says of itself. A file with other words, but of the
/// right kind, belongs to a page that is waited for.
fn whose(wanted: &[Named], path: &Path, name: &str, waits: &[String]) -> Option<usize> {
    let jar = name.to_lowercase().ends_with(".jar");
    let fits = |file: &&Named| file.unnamed && (file.folder == "mods") == jar;
    if !archive(name) || !wanted.iter().any(|file| fits(&file)) {
        return None;
    }
    let about = if jar { install::about(path) } else { About::default() };
    let close = wanted.iter().enumerate().filter(|(_, file)| fits(file)).map(|(i, file)| (i, file.close(name, &about)));
    let best = close.max_by(|a, b| a.1.total_cmp(&b.1).then(b.0.cmp(&a.0))).filter(|best| best.1 >= LIKE);
    let kind = || if jar { !about.ids.is_empty() } else { install::holds(path, "pack.mcmeta") };
    best.map(|(i, _)| i).or_else(|| wanted.iter().position(|file| fits(&file) && waits.contains(&file.name)).filter(|_| kind()))
}

/// Takes what has arrived in the folder of downloads: a file that came after `since` was fetched
/// for the pack and moves there, an older one is the player's own and is copied. Says which of the
/// files have come damaged. `waits` are the pages the player has just opened.
fn collect(dir: &Path, downloads: &Path, since: SystemTime, waits: &[String]) -> Vec<String> {
    let mut whole = Whole::read(dir);
    let mut wanted = whole.absent(dir);
    if wanted.is_empty() {
        return Vec::new();
    }
    let mut saved: Vec<(SystemTime, PathBuf, String)> = fs::read_dir(downloads)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let (path, name) = (e.path(), e.file_name().to_string_lossy().into_owned());
            let half = path.extension().is_some_and(|x| HALF.iter().any(|h| x.eq_ignore_ascii_case(h)));
            let about = e.metadata().ok().filter(|m| m.is_file() && m.len() > 0 && !half)?;
            let came = [about.created().ok(), about.modified().ok()].into_iter().flatten().max()?;
            Some((came, path, name))
        })
        .collect();
    // The newest of several downloads of one file.
    saved.sort_by(|a, b| b.0.cmp(&a.0));
    let mut damaged = Vec::new();
    for (came, path, name) in saved {
        let known = wanted.iter().enumerate().find_map(|(i, file)| file.stands_as(&name).map(|n| (i, n)));
        // Of a file that only looks like the one, an older copy may be of another version.
        let alike = || whose(&wanted, &path, &name, waits).filter(|_| came >= since).map(|i| (i, unnumbered(&name)));
        let Some((i, stands)) = known.or_else(alike) else {
            continue;
        };
        match place(dir, &wanted[i], &stands, &path, came >= since) {
            Ok(()) => {
                let file = wanted.remove(i);
                if file.unnamed {
                    whole.came.insert(file.name, stands);
                    // Without this mark the file would only be asked for once more.
                    let _ = profiles::write_json(&dir.join(WHOLE), &whole);
                }
            }
            // A browser that writes under the final name is not done yet: a file is called damaged
            // when nobody has touched it for a while.
            Err(_) if came.elapsed().is_ok_and(|t| t > Duration::from_secs(20)) => damaged.push(wanted[i].file().to_owned()),
            Err(_) => {}
        }
    }
    damaged.retain(|name| wanted.iter().any(|file| file.file() == name));
    damaged
}

/// The game starts without what is still absent.
fn go_without(dir: &Path) -> Result<()> {
    let mut whole = Whole::read(dir);
    whole.without = whole.absent(dir).into_iter().map(|file| file.name).collect();
    whole.settle(dir)
}

/// A checked pack is whole again, with every file its author named.
pub fn ask_again(root: &Path, profile: &str) {
    let Ok(dir) = profiles::profile_dir(root, profile) else {
        return;
    };
    let mut whole = Whole::read(&dir);
    if !whole.without.is_empty() {
        whole.without.clear();
        let _ = whole.settle(&dir);
    }
}

#[derive(Deserialize)]
struct Found {
    filename: String,
    url: String,
    sha512: String,
    size: u64,
}

/// Brings what the catalogue has under the very names of the list. Whatever does not come stays
/// for the player: nothing here stops an install or a start.
pub async fn fetch(progress: &net::Progress, client: &Client, root: &Path, profile: &Profile, token: Option<&str>) {
    let Ok(dir) = profiles::profile_dir(root, &profile.id) else {
        return;
    };
    let mut files = Whole::read(&dir).asked(&dir);
    files.retain(|file| !file.unnamed);
    let (all, dir) = (files.len(), &dir);
    let tell = |done: usize| progress(net::Report::from(format!("Файлы, которых нет в сборке: {} из {all}", (done + 1).min(all))));
    if all > 0 {
        tell(0);
    }
    // A pack may leave a hundred files, and each is a question to the forum.
    let asked: Vec<_> = files.iter().map(|file| bring(progress, client, root, dir, profile, file, token)).collect();
    let mut done = stream::iter(asked).buffer_unordered(4).enumerate();
    while let Some((i, came)) = done.next().await {
        // The forum does not answer: the rest would wait as long.
        if came.is_err_and(|stop| stop.passes()) {
            return;
        }
        tell(i + 1);
    }
}

async fn bring(progress: &net::Progress, client: &Client, root: &Path, dir: &Path, profile: &Profile, file: &Named, token: Option<&str>) -> Result<()> {
    if !archive(file.file()) {
        return Err(Stop::new(Kind::Unavailable, "Имя файла неизвестно".to_owned()));
    }
    let mut ask = net::site_url("/api/launcher/named")?;
    ask.query_pairs_mut()
        .append_pair("file", file.file())
        .append_pair("title", &file.title)
        .append_pair("page", file.page.as_ref().map_or("", |u| u.path()))
        .append_pair("game", &profile.game)
        .append_pair("loader", &profile.loader);
    let found: Found = net::patient(progress, client, &[ask], token).await?;
    let sound = found.sha512.len() == 128 && found.sha512.bytes().all(|c| c.is_ascii_hexdigit());
    let name = storable_name(&found.filename);
    if !sound || !file.is(&name) {
        return Err(Stop::new(Kind::Unavailable, "Другой файл".to_owned()));
    }
    let cdn = Url::parse(&found.url).map_err(error)?;
    let relay = net::upstream(&cdn).ok_or("Неверный адрес файла")?;
    let folder = safe_join(&dir.join(".minecraft"), &file.folder)?;
    let to = safe_join(&folder, &safe_file_name(&name)?)?;
    fs::create_dir_all(&folder)?;
    let artifact = net::Artifact { size: found.size, sha512: &found.sha512, sha256: "" };
    net::download(client, &[relay, cdn], &to, artifact, None, &root.join("cache"), None).await
}

fn folder(app: &AppHandle, profile: &str) -> Result<PathBuf> {
    Ok(profiles::profile_dir(&crate::root(app)?, profile)?)
}

/// What a pack still asks the player to fetch, without what the player has chosen to do without.
#[tauri::command]
pub async fn wanted_files(app: AppHandle, profile: String) -> std::result::Result<Vec<Wanted>, Failure> {
    let root = crate::root(&app)?;
    Ok(tauri::async_runtime::spawn_blocking(move || missing(&root, &profile)).await.map_err(error)?)
}

/// Asks the catalogue for the files once more.
#[tauri::command]
pub async fn wanted_fetch(app: AppHandle, state: State<'_, AppState>, profile: String) -> std::result::Result<Vec<Wanted>, Failure> {
    let _job = state.work_on(&profile)?;
    let root = crate::root(&app)?;
    let about = profiles::read(&root, &profile)?;
    let events = app.clone();
    let progress = move |report: net::Report| {
        let _ = events.emit("progress", report);
    };
    let token = crate::install_session(&app);
    fetch(&progress, &state.http, &root, &about, token.as_deref()).await;
    Ok(missing(&root, &profile))
}

/// Opens the authors' pages of these files in the browser: addresses come from the list alone.
#[tauri::command]
pub async fn wanted_open(app: AppHandle, profile: String, files: Vec<String>) -> std::result::Result<(), Failure> {
    let dir = folder(&app, &profile)?;
    let named = Whole::read(&dir).absent(&dir);
    let pages: Vec<Url> = named.into_iter().filter(|f| files.iter().any(|x| x == f.file())).filter_map(|f| f.page).take(PAGES).collect();
    for page in pages {
        app.opener().open_url(page.as_str(), None::<&str>).map_err(error)?;
        // A browser that is only starting loses pages asked for at the same moment.
        tokio::time::sleep(Duration::from_millis(400)).await;
    }
    Ok(())
}

/// The folder a browser saves to. A Linux without the list of the user's folders names none, and
/// browsers take «Downloads» at home then.
fn downloads(told: Option<PathBuf>, home: Option<PathBuf>) -> Option<PathBuf> {
    told.filter(|dir| dir.is_dir()).or_else(|| ["Downloads", "Загрузки"].iter().map(|name| home.as_ref().map(|h| h.join(name))).find_map(|dir| dir.filter(|d| d.is_dir())))
}

/// What has come and what is left: the files, and the names of those that came damaged.
#[tauri::command]
pub async fn wanted_collect(app: AppHandle, profile: String, since: u64, waits: Vec<String>) -> std::result::Result<Value, Failure> {
    let (root, dir) = (crate::root(&app)?, folder(&app, &profile)?);
    // On a phone another app's downloads are not to be read: the player shows the files.
    let downloads = if cfg!(desktop) { downloads(app.path().download_dir().ok(), app.path().home_dir().ok()) } else { None };
    let done = tauri::async_runtime::spawn_blocking(move || {
        let damaged = downloads.map_or_else(Vec::new, |d| collect(&dir, &d, SystemTime::UNIX_EPOCH + Duration::from_millis(since), &waits));
        json!({ "left": missing(&root, &profile), "damaged": damaged })
    });
    Ok(done.await.map_err(error)?)
}

/// A file the player has shown, in parts: a window hands over no more than text.
#[tauri::command]
pub async fn wanted_give(app: AppHandle, profile: String, name: String, data: String, first: bool, last: bool, waits: Vec<String>) -> std::result::Result<bool, Failure> {
    let dir = folder(&app, &profile)?;
    let bytes = STANDARD.decode(data).map_err(error)?;
    let given = tauri::async_runtime::spawn_blocking(move || give(&dir, &name, &bytes, (first, last), &waits));
    Ok(given.await.map_err(error)??)
}

/// Whether the file is one of the list; it is in its place once the last part has come.
fn give(dir: &Path, name: &str, bytes: &[u8], (first, last): (bool, bool), waits: &[String]) -> Result<bool> {
    let mut whole = Whole::read(dir);
    let mut wanted = whole.absent(dir);
    let known = wanted.iter().enumerate().find_map(|(i, file)| file.stands_as(name).map(|n| (i, n)));
    // What a page without a name has brought is seen only from the whole file.
    if known.is_none() && !(archive(name) && wanted.iter().any(|file| file.unnamed)) {
        return Ok(false);
    }
    let part = dir.join("given.part");
    let mut out = fs::OpenOptions::new().create(true).write(true).append(!first).truncate(first).open(&part)?;
    out.write_all(bytes)?;
    drop(out);
    if !last {
        return Ok(true);
    }
    let found = known.or_else(|| whose(&wanted, &part, name, waits).map(|i| (i, unnumbered(name))));
    let Some((i, stands)) = found else {
        let _ = fs::remove_file(&part);
        return Ok(false);
    };
    let file = wanted.remove(i);
    let placed = place(dir, &file, &stands, &part, true);
    let _ = fs::remove_file(&part);
    placed?;
    if file.unnamed {
        whole.came.insert(file.name, stands);
        profiles::write_json(&dir.join(WHOLE), &whole)?;
    }
    Ok(true)
}

/// The player goes on without the files that are still absent.
#[tauri::command]
pub async fn wanted_skip(app: AppHandle, profile: String) -> std::result::Result<(), Failure> {
    Ok(go_without(&folder(&app, &profile)?)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    const AUTHOR: &str = r#"[
        {"displayName":"FTB Quests (Fabric)","pattern":"ftb-quests-fabric-2001.4.17.jar","url":"https://www.curseforge.com/minecraft/mc-mods/ftb-quests-fabric/download/7260735","destination":"mods"},
        {"displayName":"Fabrication","pattern":"fabrication-3.6.5+1.20.jar","url":"https://www.curseforge.com/minecraft/mc-mods/fabrication/download/7051719","destination":null},
        {"displayName":"FTB Library","pattern":"ftb-library-fabric-.*\\.jar","url":"http://example.com/a","destination":""},
        {"displayName":"Dark Mode","pattern":"Mandala's GUI - Dark Mode Compat 0.3.2.zip","url":"https://www.curseforge.com/minecraft/texture-packs/x/download/7063749","destination":"resourcepacks"},
        {"displayName":"Outside","pattern":"evil.jar","url":"https://example.com/evil","destination":"../../.."},
        {"displayName":"Nameless","url":"https://example.com/x"}
    ]"#;

    fn profile() -> (tempfile::TempDir, PathBuf, PathBuf) {
        let root = tempfile::tempdir().unwrap();
        let dir = root.path().join("profiles").join("a".repeat(32));
        let game = dir.join(".minecraft");
        fs::create_dir_all(game.join("config")).unwrap();
        fs::write(game.join(LIST), AUTHOR).unwrap();
        (root, dir, game)
    }

    fn jar(path: &Path) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
        zip.start_file::<_, ()>("fabric.mod.json", Default::default()).unwrap();
        zip.write_all(b"{}").unwrap();
        zip.finish().unwrap();
    }

    /// How many files the mod of the pack would ask for.
    fn read(game: &Path) -> usize {
        serde_json::from_slice::<Vec<Value>>(&fs::read(game.join(LIST)).unwrap()).unwrap().len()
    }

    fn names(files: &[Wanted]) -> Vec<&str> {
        files.iter().map(|f| f.title.as_str()).collect()
    }

    #[test]
    fn reads_what_a_pack_only_names() {
        let (root, _, game) = profile();
        let id = "a".repeat(32);
        let left = missing(root.path(), &id);
        assert_eq!(names(&left), ["FTB Quests (Fabric)", "Fabrication", "FTB Library", "Dark Mode"]);
        assert_eq!((left[0].folder.as_str(), left[0].site.as_str()), ("mods", "curseforge.com"));
        // A page that is not safe to open is no page, and a file is asked for all the same.
        assert_eq!(left[2].site, "");
        // The names are read as the mod of the pack reads them.
        jar(&game.join("mods/FTB-Quests-fabric-2001.4.17.JAR"));
        jar(&game.join("mods/ftb-library-fabric-2001.2.12.jar"));
        fs::create_dir_all(game.join("mods/fabrication-3.6.5+1.20.jar")).unwrap();
        assert_eq!(names(&missing(root.path(), &id)), ["Fabrication", "Dark Mode"]);
        // A pack without a list, and one whose list is no list, asks for nothing.
        for bad in ["", "{}", "[1, null, []]"] {
            fs::write(game.join(LIST), bad).unwrap();
            assert!(missing(root.path(), &id).is_empty(), "{bad}");
        }
        fs::remove_file(game.join(LIST)).unwrap();
        assert!(missing(root.path(), &id).is_empty());
    }

    #[test]
    fn takes_what_the_browser_has_saved() {
        let (root, dir, game) = profile();
        let id = "a".repeat(32);
        let downloads = root.path().join("Downloads");
        let old = SystemTime::now() + Duration::from_secs(3600);
        jar(&downloads.join("ftb-quests-fabric-2001.4.17 (1).jar"));
        jar(&downloads.join("Mandala's+GUI+-+Dark+Mode+Compat+0.3.2.zip"));
        jar(&downloads.join("my own.jar"));
        fs::write(downloads.join("fabrication-3.6.5+1.20.jar.crdownload"), b"PK").unwrap();
        fs::write(downloads.join("ftb-library-fabric-1.jar"), b"cut short").unwrap();
        // Older than the asking: these are the player's own, and they stay where they were.
        assert!(collect(&dir, &downloads, old, &[]).is_empty());
        assert_eq!(names(&missing(root.path(), &id)), ["Fabrication", "FTB Library"]);
        assert!(downloads.join("ftb-quests-fabric-2001.4.17 (1).jar").exists());
        assert!(game.join("mods/ftb-quests-fabric-2001.4.17.jar").is_file());
        assert!(game.join("resourcepacks/Mandala's GUI - Dark Mode Compat 0.3.2.zip").is_file());
        // Fetched for the pack: it moves there.
        jar(&downloads.join("fabrication-3.6.5+1.20.jar"));
        assert!(collect(&dir, &downloads, SystemTime::UNIX_EPOCH, &[]).is_empty());
        assert_eq!(names(&missing(root.path(), &id)), ["FTB Library"]);
        assert!(!downloads.join("fabrication-3.6.5+1.20.jar").exists());
        assert!(downloads.join("my own.jar").exists() && downloads.join("ftb-library-fabric-1.jar").exists());
        assert!(!game.join("mods/ftb-library-fabric-1.jar").exists());
    }

    #[test]
    fn the_browser_saves_to_downloads_at_home_when_nothing_else_is_said() {
        let home = tempfile::tempdir().unwrap();
        let (home, told) = (home.path().to_path_buf(), home.path().join("elsewhere"));
        assert_eq!(downloads(Some(told.clone()), Some(home.clone())), None);
        fs::create_dir(home.join("Загрузки")).unwrap();
        assert_eq!(downloads(None, Some(home.clone())), Some(home.join("Загрузки")));
        fs::create_dir(home.join("Downloads")).unwrap();
        assert_eq!(downloads(Some(told.clone()), Some(home.clone())), Some(home.join("Downloads")));
        fs::create_dir(&told).unwrap();
        assert_eq!(downloads(Some(told.clone()), Some(home)), Some(told));
        assert_eq!(downloads(None, None), None);
    }

    #[test]
    fn a_file_the_player_shows_comes_in_parts() {
        let (root, dir, game) = profile();
        let whole = root.path().join("x.jar");
        jar(&whole);
        let bytes = fs::read(&whole).unwrap();
        let (a, b) = bytes.split_at(20);
        assert!(!give(&dir, "another.jar", a, (true, false), &[]).unwrap());
        assert!(give(&dir, "fabrication-3.6.5+1.20.jar", a, (true, false), &[]).unwrap());
        assert!(give(&dir, "fabrication-3.6.5+1.20.jar", b, (false, true), &[]).unwrap());
        assert_eq!(fs::read(game.join("mods/fabrication-3.6.5+1.20.jar")).unwrap(), bytes);
        // One that is not whole does not get into the pack.
        assert!(give(&dir, "ftb-library-fabric-2.jar", a, (true, true), &[]).is_err());
        assert!(!game.join("mods/ftb-library-fabric-2.jar").exists() && !dir.join("given.part").exists());
    }

    #[test]
    fn the_player_goes_on_without_some() {
        let (root, dir, game) = profile();
        let id = "a".repeat(32);
        jar(&game.join("mods/ftb-quests-fabric-2001.4.17.jar"));
        go_without(&dir).unwrap();
        // The mod of the pack has nothing to ask for and opens no window of its own.
        assert_eq!(read(&game), 0);
        assert!(missing(root.path(), &id).is_empty());
        // What comes later is still taken, and a file that got lost is asked for again.
        assert_eq!(Whole::read(&dir).absent(&dir).len(), 3);
        fs::remove_file(game.join("mods/ftb-quests-fabric-2001.4.17.jar")).unwrap();
        assert_eq!(names(&missing(root.path(), &id)), ["FTB Quests (Fabric)"]);
        settle(&dir);
        assert_eq!(read(&game), 1);
        // A checked pack asks for all of them.
        ask_again(root.path(), &id);
        assert_eq!((missing(root.path(), &id).len(), read(&game)), (4, 4));
        // A newer pack brings its own list, and the kept one means nothing.
        go_without(&dir).unwrap();
        fs::write(game.join(LIST), AUTHOR.replace("Fabrication", "Another")).unwrap();
        assert_eq!(names(&missing(root.path(), &id)), ["FTB Quests (Fabric)", "Another", "FTB Library", "Dark Mode"]);
    }

    #[test]
    fn a_list_its_own_mod_cannot_read() {
        // As one pack gives it: names with a plus, which a pattern reads in another way, the
        // beginning of a name, and addresses of the files themselves.
        let (root, dir, game) = profile();
        let id = "a".repeat(32);
        let list = r#"[
            {"pattern":"alltheleaks-1.1.1+1.20.1-forge.jar","displayName":"AllTheLeaks","url":"https://edge.forgecdn.net/files/7235/989/alltheleaks-1.1.1+1.20.1-forge.jar"},
            {"pattern":"tonsofenchants.*","displayName":"Tons of Enchants","url":"https://edge.forgecdn.net/files/4721/71/TonsOfEnchants-1.20.1-1.0.jar"},
            {"pattern":"neutrontools","displayName":"Neutron Tools","url":"https://edge.forgecdn.net/files/7266/363/neutrontools-1.5.1.jar"},
            {"pattern":"creditsbegone","displayName":"Credits","url":"https://www.curseforge.com/minecraft/mc-mods/credits-be-gone/download/5202465"}
        ]"#;
        fs::write(game.join(LIST), list).unwrap();
        let left = missing(root.path(), &id);
        let files: Vec<&str> = left.iter().map(|f| f.file.as_str()).collect();
        assert_eq!(files, ["alltheleaks-1.1.1+1.20.1-forge.jar", "TonsOfEnchants-1.20.1-1.0.jar", "neutrontools-1.5.1.jar", "creditsbegone"]);
        jar(&game.join("mods/alltheleaks-1.1.1+1.20.1-forge.jar"));
        jar(&game.join("mods/neutrontools-1.5.1.jar"));
        jar(&game.join("mods/creditsbegoneforever-1.jar"));
        assert_eq!(names(&missing(root.path(), &id)), ["Tons of Enchants", "Credits"]);
        settle(&dir);
        assert_eq!(read(&game), 2);
        jar(&game.join("mods/TonsOfEnchants-1.20.1-1.0.jar"));
        jar(&game.join("mods/creditsbegone-1.0.0.jar"));
        settle(&dir);
        assert_eq!(read(&game), 0);
        // The words of the author are kept: a file that got lost is asked for again.
        fs::remove_file(game.join("mods/neutrontools-1.5.1.jar")).unwrap();
        assert_eq!(names(&missing(root.path(), &id)), ["Neutron Tools"]);
    }

    const MENU: &str = r#"type = fancymenu_layout

layout-meta {
  identifier = title_screen
  is_enabled = true
  [loading_requirement_container_meta:cf91-17] = [groups:][instances:cf40-17;]
  [loading_requirement:fancymenu_loading_requirement_is_mod_loaded][requirement_mode:if_not][req_id:cf40-17] = ftblibrary
}

element {
  [executable_action_instance:27-17][action_type:openlink] = https://www.youtube.com/watch?v=dk8gOdsSiIg
  label = Video Tutorial
}

element {
  [executable_action_instance:1-17][action_type:openlink] = https://www.curseforge.com/minecraft/mc-mods/ftb-library-forge/download/5874882
  [executable_action_instance:2-17][action_type:openlink] = hhttps://www.curseforge.com/minecraft/mc-mods/when-dungeons-arise/download/4983862
  [executable_action_instance:3-17][action_type:openlink] = https://www.curseforge.com/minecraft/mc-mods/deuf-duplicate-entity-uuid-fix/download/4598640
  [executable_action_instance:4-17][action_type:openlink] = https://www.curseforge.com/minecraft/mc-mods/when-dungeons-arise/download/4983862
  label = Open Mod Links
}

element {
  [executable_action_instance:5-17][action_type:openlink] = https://www.curseforge.com/minecraft/texture-packs/stay-true/download/5493450
  [executable_action_instance:6-17][action_type:openlink] = https://www.curseforge.com/minecraft/texture-packs/eclectic-trove-legendary-tooltips/download/4933724
  label = Open Resource Packs Links
}

element {
  [executable_action_instance:7-17][action_type:openlink] = https://www.curseforge.com/api/v1/mods/889915/files/6402485/download
  label = FTB XMod 2.1.3
}
"#;

    /// A mod as a page of its author gives it: with the words that tell whose it is.
    fn told_jar(path: &Path, about: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
        zip.start_file::<_, ()>("META-INF/mods.toml", Default::default()).unwrap();
        zip.write_all(format!("[[mods]]\n{about}\n").as_bytes()).unwrap();
        zip.finish().unwrap();
    }

    fn asking_menu() -> (tempfile::TempDir, PathBuf, PathBuf) {
        let (root, dir, game) = profile();
        fs::remove_file(game.join(LIST)).unwrap();
        fs::create_dir_all(game.join(MENUS)).unwrap();
        fs::write(game.join(MENUS).join("noftbquests.txt"), MENU).unwrap();
        // A menu that waits for no mod only tells of more of them.
        fs::write(game.join(MENUS).join("extra_mod.txt"), MENU.replace("is_mod_loaded", "is_gui_scale").replace("stay-true", "another")).unwrap();
        (root, dir, game)
    }

    #[test]
    fn a_menu_of_the_game_asks_for_files() {
        let (root, dir, game) = asking_menu();
        let id = "a".repeat(32);
        let left = missing(root.path(), &id);
        assert_eq!(names(&left), ["FTB Library", "When Dungeons Arise", "DEUF Duplicate Entity UUID Fix", "Stay True", "Eclectic Trove Legendary Tooltips", "FTB XMod 2.1.3"]);
        assert_eq!((left[3].folder.as_str(), left[3].site.as_str(), left[3].loose), ("resourcepacks", "curseforge.com", true));
        // The pages open where the author has sent the player, a slip of the pen or not.
        let pages: Vec<String> = Whole::read(&dir).absent(&dir).into_iter().filter_map(|f| f.page).map(String::from).collect();
        assert_eq!(pages[1], "https://www.curseforge.com/minecraft/mc-mods/when-dungeons-arise/download/4983862");
        assert_eq!(pages[5], "https://www.curseforge.com/api/v1/mods/889915/files/6402485/download");
        settle(&dir);
        assert!(!dir.join(WHOLE).exists() && fs::read_to_string(game.join(MENUS).join("noftbquests.txt")).unwrap() == MENU);
        // The files are where they belong without the launcher: the pack asks no more, and neither does it.
        told_jar(&game.join("mods/x.jar"), "modId=\"ftblibrary\"");
        assert!(missing(root.path(), &id).is_empty());
    }

    #[test]
    fn a_file_is_known_by_the_words_of_its_page() {
        let (root, dir, game) = asking_menu();
        let id = "a".repeat(32);
        let downloads = root.path().join("Downloads");
        let zip = |name: &str, inside: &str| {
            let mut zip = zip::ZipWriter::new(fs::File::create(downloads.join(name)).unwrap());
            zip.start_file::<_, ()>(inside, Default::default()).unwrap();
            zip.finish().unwrap();
        };
        // One page is told by the name of its file, one by the name of the mod, one by the address in it.
        told_jar(&downloads.join("ftb-library-forge-2001.2.6 (1).jar"), "modId=\"ftblibrary\"");
        told_jar(&downloads.join("DungeonsArise-1.20.x-2.1.58-release.jar"), "modId=\"dungeons_arise\"\ndisplayName=\"When Dungeons Arise\"");
        told_jar(&downloads.join("uuid.jar"), "modId=\"u\"\ndisplayURL='https://www.curseforge.com/minecraft/mc-mods/deuf-duplicate-entity-uuid-fix'");
        zip("Stay_True_1.20.zip", "pack.mcmeta");
        // Another mod and a file that is no pack stay where they are.
        told_jar(&downloads.join("sodium-0.6.jar"), "modId=\"sodium\"\ndisplayName=\"Sodium\"");
        zip("essay.zip", "essay.txt");
        assert!(collect(&dir, &downloads, SystemTime::UNIX_EPOCH, &[]).is_empty());
        assert_eq!(names(&missing(root.path(), &id)), ["Eclectic Trove Legendary Tooltips", "FTB XMod 2.1.3"]);
        assert!(game.join("mods/ftb-library-forge-2001.2.6.jar").is_file() && game.join("mods/uuid.jar").is_file());
        assert!(downloads.join("sodium-0.6.jar").exists() && downloads.join("essay.zip").exists());
        // A name that tells nothing belongs to the page that is waited for.
        let waits = ["eclectic-trove-legendary-tooltips".to_owned()];
        zip("ETLT.zip", "pack.mcmeta");
        // An older file of the player may be of another version.
        collect(&dir, &downloads, SystemTime::now() + Duration::from_secs(3600), &waits);
        assert_eq!(missing(root.path(), &id).len(), 2);
        collect(&dir, &downloads, SystemTime::UNIX_EPOCH, &waits);
        assert_eq!(names(&missing(root.path(), &id)), ["FTB XMod 2.1.3"]);
        assert!(game.join("resourcepacks/ETLT.zip").is_file() && downloads.join("essay.zip").exists());
        // The player shows the last one; a mod switched off is not asked for again.
        told_jar(&root.path().join("x.jar"), "modId=\"ftbxmodcompat\"\ndisplayName=\"FTB XMod Compat\"");
        let bytes = fs::read(root.path().join("x.jar")).unwrap();
        assert!(give(&dir, "ftb-xmod-compat-forge-2.1.3.jar", &bytes, (true, true), &[]).unwrap());
        fs::rename(game.join("mods/DungeonsArise-1.20.x-2.1.58-release.jar"), game.join("mods/DungeonsArise-1.20.x-2.1.58-release.jar.disabled")).unwrap();
        assert!(missing(root.path(), &id).is_empty());
        assert!(!give(&dir, "sodium-0.6.jar", &bytes, (true, true), &[]).unwrap());
        fs::remove_file(game.join("resourcepacks/ETLT.zip")).unwrap();
        assert_eq!(names(&missing(root.path(), &id)), ["Eclectic Trove Legendary Tooltips"]);
    }

    #[test]
    fn a_menu_that_asks_steps_aside() {
        let (root, dir, game) = asking_menu();
        let id = "a".repeat(32);
        let menu = game.join(MENUS).join("noftbquests.txt");
        go_without(&dir).unwrap();
        // The buttons that open a world are back, and nothing else in the menu has changed.
        assert_eq!(fs::read_to_string(&menu).unwrap(), MENU.replace("is_enabled = true", "is_enabled = false"));
        assert!(missing(root.path(), &id).is_empty());
        settle(&dir);
        assert!(missing(root.path(), &id).is_empty());
        // A checked pack asks for its files again, and so does its menu.
        ask_again(root.path(), &id);
        assert_eq!((missing(root.path(), &id).len(), fs::read_to_string(&menu).unwrap()), (6, MENU.to_owned()));
        // A menu that the author keeps switched off asks for nothing.
        fs::write(&menu, MENU.replace("is_enabled = true", "is_enabled = false")).unwrap();
        assert!(missing(root.path(), &id).is_empty());
    }

    #[test]
    fn a_name_downloaded_twice() {
        for (saved, name) in [("a (1).jar", "a.jar"), ("a (12).jar", "a.jar"), ("a (1.20).jar", "a (1.20).jar"), ("a.jar", "a.jar"), ("(1).jar", "(1).jar"), ("a (1)", "a (1)"), ("climate [1.20.1] (2).zip", "climate [1.20.1].zip")] {
            assert_eq!(unnumbered(saved), name);
        }
    }
}
