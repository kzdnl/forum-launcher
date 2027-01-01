// The servers of mcDev in the game's own list, for a build that mcDev Client does not come to: another
// loader, another version of the game, or a mod that is switched off. With the mod they stand in a block
// below the list (Servers.java) and never get into the player's file. Without it the launcher puts them at
// the end of that file before the game starts and takes them out once the game has closed. What the player
// keeps there is carried over byte for byte, and a server the player has deleted does not come back.
use crate::{
    appearance::write_bytes,
    client,
    net::{self, error, Result},
    profiles::{self, Profile},
    safepath::safe_join,
    worlds::{to_java, Tags},
};
use serde::{Deserialize, Serialize};
use std::{fs, io::ErrorKind, ops::Range, path::Path, time::Duration};

/// What the launcher has put into the list of a build. It lies next to the description of the build.
const NOTE: &str = "servers.json";
/// The last list of the site, for a start it does not answer to.
const KEPT: &str = "autoadd.json";
/// A list older than this names servers whose places have ended.
const KEEPS: Duration = Duration::from_secs(2 * 24 * 3600);
/// The game does not wait for the list longer than this.
const PATIENCE: Duration = Duration::from_secs(4);
const MOST: usize = 24;
const NAME: usize = 40;
/// A player's file of servers is a few kilobytes, with their icons some hundreds.
const LIMIT: u64 = 16 * 1024 * 1024;
/// A file with no server in it: a table with an empty list.
const EMPTY: &[u8] = b"\x0a\x00\x00\x09\x00\x07servers\x0a\x00\x00\x00\x00\x00";

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
struct Place {
    #[serde(default)]
    name: String,
    #[serde(default)]
    address: String,
}

#[derive(Default, Deserialize, Serialize)]
struct Answer {
    #[serde(default)]
    servers: Vec<Place>,
}

#[derive(Default, Deserialize, Serialize)]
struct Note {
    /// Servers in the list now, as they are written there.
    #[serde(default)]
    put: Vec<Place>,
    /// Addresses the player has deleted.
    #[serde(default)]
    gone: Vec<String>,
}

/// A server of the player's file: where it stands there and what it is called.
struct Server {
    at: Range<usize>,
    name: String,
    address: String,
}

fn plain(address: &str) -> String {
    let address = address.trim().to_ascii_lowercase();
    address.strip_suffix(":25565").unwrap_or(&address).to_owned()
}

/// The list as it may be shown: an address the game understands, and a name without colours and breaks
/// that says what it is.
fn tidy(answer: Answer) -> Vec<Place> {
    let fits = |address: &str| {
        let (host, port) = address.split_once(':').unwrap_or((address, "25565"));
        (1..=253).contains(&host.len()) && host.bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b)) && port.parse::<u16>().is_ok_and(|p| p > 0)
    };
    let mark = if matches!(crate::tongue::spoken(), None | Some("ru")) { "реклама" } else { "ad" };
    answer
        .servers
        .into_iter()
        .filter(|p| fits(&p.address))
        .filter_map(|p| {
            let name: String = p.name.chars().filter(|c| !c.is_control() && *c != '§').take(NAME).collect();
            (!name.trim().is_empty()).then(|| Place { name: format!("{} §8· {mark}", name.trim()), address: p.address })
        })
        .take(MOST)
        .collect()
}

/// The servers of the site now, or those of the last start when it does not answer.
async fn places(http: &reqwest::Client, root: &Path) -> Vec<Place> {
    let file = root.join(KEPT);
    let asked = async {
        let res = http.get(net::site_url("/api/launcher/autoadd")?).send().await.map_err(|e| error(e.without_url()))?;
        net::json::<Answer>(res).await
    };
    if let Ok(Ok(answer)) = tokio::time::timeout(PATIENCE, asked).await {
        if let Ok(body) = serde_json::to_vec(&answer) {
            let _ = write_bytes(&file, &body);
        }
        return tidy(answer);
    }
    let young = fs::metadata(&file).and_then(|m| m.modified()).is_ok_and(|at| at.elapsed().is_ok_and(|age| age < KEEPS));
    let kept = young.then(|| fs::read(&file).ok()).flatten();
    kept.and_then(|body| serde_json::from_slice(&body).ok()).map(tidy).unwrap_or_default()
}

/// Where the list of servers stands in the file, and the servers of it.
fn read(bytes: &[u8]) -> Option<(Range<usize>, Vec<Server>)> {
    let mut tags = Tags::of(bytes);
    let (10, _) = tags.next()?? else { return None };
    let mut found = None;
    tags.table(&mut |tags, kind, name| {
        if (kind, name) != (9, "servers") {
            return Some(false);
        }
        let from = tags.at;
        let inside = tags.take(1)?[0];
        let long = tags.length()?;
        if long > 0 && inside != 10 {
            return None;
        }
        let mut servers = Vec::new();
        for _ in 0..long {
            let begins = tags.at;
            let (mut name, mut address) = (String::new(), String::new());
            tags.table(&mut |tags, kind, key| {
                match (kind, key) {
                    (8, "name") => name = tags.text()?,
                    (8, "ip") => address = tags.text()?,
                    _ => return Some(false),
                }
                Some(true)
            })?;
            servers.push(Server { at: begins..tags.at, name, address });
        }
        found = Some((from..tags.at, servers));
        Some(true)
    })?;
    found
}

/// The file with other servers in its list; everything around the list stays.
fn with(bytes: &[u8], list: &Range<usize>, servers: &[&[u8]]) -> Vec<u8> {
    let mut out = bytes[..list.start].to_vec();
    out.push(10);
    out.extend((servers.len() as u32).to_be_bytes());
    servers.iter().for_each(|s| out.extend_from_slice(s));
    out.extend_from_slice(&bytes[list.end..]);
    out
}

fn written(p: &Place) -> Vec<u8> {
    let mut out = Vec::new();
    for (key, value) in [("name", &p.name), ("ip", &p.address)] {
        out.push(8);
        for text in [key, value.as_str()] {
            let text = to_java(text);
            out.extend((text.len() as u16).to_be_bytes());
            out.extend(text);
        }
    }
    out.push(0);
    out
}

fn note(profile: &Path) -> Note {
    fs::read(profile.join(NOTE)).ok().and_then(|f| serde_json::from_slice(&f).ok()).unwrap_or_default()
}
fn keep(profile: &Path, note: &Note) -> Result<()> {
    write_bytes(&profile.join(NOTE), &serde_json::to_vec(note).map_err(error)?)
}

fn list_file(profile: &Path) -> Result<std::path::PathBuf> {
    safe_join(&profile.join(".minecraft"), "servers.dat")
}

fn put(profile: &Path, places: &[Place]) -> Result<()> {
    // A launcher that was closed before the game has left them there.
    take(profile)?;
    let file = list_file(profile)?;
    let bytes = match fs::metadata(&file) {
        Ok(about) if about.len() > LIMIT => return Ok(()),
        Ok(about) if about.len() > 0 => fs::read(&file).map_err(error)?,
        Ok(_) => EMPTY.to_vec(),
        Err(e) if e.kind() == ErrorKind::NotFound => EMPTY.to_vec(),
        Err(e) => return Err(error(e)),
    };
    // A file that cannot be read is the player's all the same.
    let Some((at, own)) = read(&bytes) else {
        return Ok(());
    };
    let mut note = note(profile);
    let held = |address: &str| note.gone.contains(&plain(address)) || own.iter().any(|s| plain(&s.address) == plain(address));
    let new: Vec<Place> = places.iter().filter(|p| !held(&p.address)).cloned().collect();
    if new.is_empty() {
        return Ok(());
    }
    let added: Vec<Vec<u8>> = new.iter().map(written).collect();
    let all: Vec<&[u8]> = own.iter().map(|s| &bytes[s.at.clone()]).chain(added.iter().map(Vec::as_slice)).collect();
    // The note goes first: whatever happens in between, the launcher knows its own servers.
    note.put = new;
    keep(profile, &note)?;
    write_bytes(&file, &with(&bytes, &at, &all))
}

/// The game has closed: its list is the player's own again.
pub fn take(profile: &Path) -> Result<()> {
    let mut note = note(profile);
    if note.put.is_empty() {
        return Ok(());
    }
    let put = std::mem::take(&mut note.put);
    let file = list_file(profile)?;
    let bytes = fs::read(&file).unwrap_or_default();
    if let Some((at, all)) = read(&bytes) {
        // One the player has given a name of their own is theirs.
        let ours = |s: &Server| put.iter().any(|p| p.name == s.name && plain(&p.address) == plain(&s.address));
        let left: Vec<&[u8]> = all.iter().filter(|s| !ours(s)).map(|s| &bytes[s.at.clone()]).collect();
        if left.len() < all.len() {
            write_bytes(&file, &with(&bytes, &at, &left))?;
        }
        // Several of them gone at once are the work of a mod that writes the whole list anew.
        let missing: Vec<String> = put.iter().map(|p| plain(&p.address)).filter(|a| !all.iter().any(|s| plain(&s.address) == *a)).collect();
        if missing.len() == 1 || missing.len() < put.len() {
            note.gone.extend(missing);
        }
    }
    keep(profile, &note)
}

/// Before a start: the servers stand in the list of a game that has no block for them. Nothing here
/// stops the game.
pub async fn offer(http: &reqwest::Client, root: &Path, p: &Profile, wanted: bool) {
    let Ok(dir) = profiles::profile_dir(root, &p.id) else {
        return;
    };
    let _ = if wanted && !client::shows_servers(&dir) { put(&dir, &places(http, root).await) } else { take(&dir) };
}

#[cfg(test)]
mod tests {
    use super::*;

    fn place(name: &str, address: &str) -> Place {
        Place { name: name.into(), address: address.into() }
    }
    fn names(dir: &Path) -> Vec<String> {
        let bytes = fs::read(list_file(dir).unwrap()).unwrap();
        read(&bytes).unwrap().1.into_iter().map(|s| s.name).collect()
    }
    /// A list as the game writes it: with marks the launcher does not know and a tag behind the list.
    fn game_file(servers: &[(&str, &str)]) -> Vec<u8> {
        let mut out = b"\x0a\x00\x00\x09\x00\x07servers\x0a".to_vec();
        out.extend((servers.len() as u32).to_be_bytes());
        for (name, address) in servers {
            out.extend(b"\x01\x00\x06hidden\x00");
            out.extend(written(&place(name, address)));
        }
        out.extend(b"\x03\x00\x03end\x00\x00\x00\x07\x00");
        out
    }

    #[test]
    fn the_players_list_is_the_same_after_the_game() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        let file = list_file(dir).unwrap();
        let before = game_file(&[("Дом 🏠", "home.example.org"), ("Shop", "shop.example.org:25570")]);
        write_bytes(&file, &before).unwrap();
        let ours = [place("mcDev §8· реклама", "mc.example.su"), place("Second", "second.example.su"), place("Mine", "HOME.example.org:25565")];
        put(dir, &ours).unwrap();
        // The player's servers stay on top, and one they have is not added again.
        assert_eq!(names(dir), ["Дом 🏠", "Shop", "mcDev §8· реклама", "Second"]);
        // The launcher was closed before the game: the next start begins with a clean list.
        put(dir, &ours[..1]).unwrap();
        assert_eq!(names(dir), ["Дом 🏠", "Shop", "mcDev §8· реклама"]);
        take(dir).unwrap();
        assert_eq!(fs::read(&file).unwrap(), before);
        take(dir).unwrap();
        assert_eq!(fs::read(&file).unwrap(), before);
    }

    #[test]
    fn a_deleted_server_does_not_come_back() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        let file = list_file(dir).unwrap();
        let ours = [place("First", "first.example.su"), place("Second", "second.example.su")];
        put(dir, &ours).unwrap();
        assert_eq!(names(dir), ["First", "Second"]);
        // In the game the player deletes one, renames the other and adds their own.
        write_bytes(&file, &game_file(&[("Мой", "second.example.su"), ("Own", "own.example.org")])).unwrap();
        take(dir).unwrap();
        assert_eq!(names(dir), ["Мой", "Own"]);
        put(dir, &ours).unwrap();
        assert_eq!(names(dir), ["Мой", "Own"]);
        // A mod that writes the whole list anew has deleted nothing.
        let other = [place("Third", "third.example.su"), place("Fourth", "fourth.example.su")];
        put(dir, &other).unwrap();
        write_bytes(&file, &game_file(&[("Pack", "pack.example.org")])).unwrap();
        take(dir).unwrap();
        put(dir, &other).unwrap();
        assert_eq!(names(dir), ["Pack", "Third", "Fourth"]);
    }

    #[test]
    fn a_file_it_cannot_read_is_left_alone() {
        let home = tempfile::tempdir().unwrap();
        let dir = home.path();
        let file = list_file(dir).unwrap();
        let ours = [place("First", "first.example.su")];
        for odd in [b"\x1f\x8b\x08 gzip".to_vec(), b"\x0a\x00\x00\x00".to_vec(), game_file(&[("A", "a.example.org")])[..30].to_vec()] {
            write_bytes(&file, &odd).unwrap();
            put(dir, &ours).unwrap();
            take(dir).unwrap();
            assert_eq!(fs::read(&file).unwrap(), odd);
        }
        // An empty list of an old game has no kind inside.
        write_bytes(&file, b"\x0a\x00\x00\x09\x00\x07servers\x00\x00\x00\x00\x00\x00").unwrap();
        put(dir, &ours).unwrap();
        assert_eq!(names(dir), ["First"]);
    }

    #[test]
    fn only_what_the_game_can_join_is_shown() {
        let answer: Answer = serde_json::from_str(
            r#"{"block":"x","servers":[{"id":1,"name":"§4Крас\nный","address":"mc.example.su"},{"name":"Port","address":"mc.example.su:25570"},
                {"name":"Bad","address":"bad host"},{"name":"Zero","address":"mc.example.su:0"},{"name":" ","address":"mc.example.su"}]}"#,
        )
        .unwrap();
        let list = tidy(answer);
        assert_eq!(list.iter().map(|p| p.address.as_str()).collect::<Vec<_>>(), ["mc.example.su", "mc.example.su:25570"]);
        assert!(list[0].name.starts_with("4Красный §8· "));
    }
}
