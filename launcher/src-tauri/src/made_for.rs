//! Which game and loader the mods of a bundle were made for, by what the jars say of themselves.
//! An archive without a manifest names neither, and a profile the player picked by guess does not
//! start them.

use crate::install::{about, About};
use regex::Regex;
use std::{collections::HashMap, fs, path::Path, sync::OnceLock};

/// How many jars are read: the first hundreds say enough.
const MOST: usize = 512;

/// The numbers of a version, three at least: «1.21» and «1.21.0» are one.
pub fn numbers(version: &str) -> Vec<u64> {
    let plain = version.trim().split(|c: char| !c.is_ascii_digit() && c != '.').next().unwrap_or_default();
    let mut all: Vec<u64> = plain.split('.').filter_map(|n| n.parse().ok()).collect();
    all.resize(all.len().max(3), 0);
    all
}

/// Whether a game lies within what a mod asks for, in the words of Maven («[1.20.1,1.21)») or of
/// Fabric («>=1.20.1 <1.21», «~1.20.1», «1.20.x»). A bare number takes its later patches along: the
/// mods of 1.12.2 call themselves mods of 1.12.
pub fn admits(range: &str, game: &str) -> bool {
    let range = range.trim();
    let own = numbers(game);
    if range.starts_with(['[', '(']) {
        // «(,1.19],[1.20,)»: one of the spans is enough.
        return range.split_inclusive([']', ')']).any(|span| {
            let span = span.trim_start_matches([',', ' ']);
            let (Some(opens), Some(closes)) = (span.chars().next(), span.chars().last()) else { return false };
            if span.len() < 3 || !matches!(opens, '[' | '(') || !matches!(closes, ']' | ')') {
                return false;
            }
            let inside = &span[1..span.len() - 1];
            let Some((low, high)) = inside.split_once(',') else { return numbers(inside) == own };
            let above = low.trim().is_empty() || own > numbers(low) || opens == '[' && own == numbers(low);
            let below = high.trim().is_empty() || own < numbers(high) || closes == ']' && own == numbers(high);
            above && below
        });
    }
    range.split("||").map(str::trim).any(|all| {
        !all.is_empty()
            && all.split_whitespace().all(|one| {
                let bare = one.trim_start_matches(['>', '<', '=', '~', '^']);
                let asked = numbers(bare);
                match &one[..one.len() - bare.len()] {
                    ">=" => own >= asked,
                    ">" => own > asked,
                    "<=" => own <= asked,
                    "<" => own < asked,
                    "~" => own >= asked && own[..2] == asked[..2],
                    "^" => own >= asked && own[0] == asked[0],
                    "=" => own == asked,
                    _ => {
                        let given: Vec<u64> = bare.split('.').map_while(|n| n.parse().ok()).collect();
                        bare.starts_with(['*', 'x', 'X']) || !given.is_empty() && own.starts_with(&given)
                    }
                }
            })
    })
}

/// The versions of the game a text names.
fn games(text: &str) -> Vec<&str> {
    static NAMED: OnceLock<Regex> = OnceLock::new();
    let named = NAMED.get_or_init(|| Regex::new(r"(?:^|[^\d.])((?:1\.(?:[7-9]|1\d|2[01])|2[6-9]\.[1-9])(?:\.\d{1,2})?)(?:[^\d.]|\.(?:\D|$)|$)").expect("a version of the game"));
    let (mut all, mut from) = (Vec::new(), 0);
    // The mark after one number is also the mark before the next.
    while let Some(found) = named.captures_at(text, from).and_then(|c| c.get(1)) {
        all.push(found.as_str());
        from = found.end();
    }
    all
}

struct Mod {
    file: String,
    about: About,
}

/// The game and the loader most of these mods were made for; None when they do not agree.
pub fn of(mods: &Path) -> Option<(String, &'static str)> {
    let jars = fs::read_dir(mods).ok()?.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|x| x == "jar")).take(MOST);
    let all: Vec<Mod> = jars
        .map(|jar| Mod { file: jar.file_name().unwrap_or_default().to_string_lossy().into_owned(), about: about(&jar) })
        .filter(|m| !m.about.loaders.is_empty())
        .collect();
    agreed(&all)
}

fn agreed(all: &[Mod]) -> Option<(String, &'static str)> {
    // With Connector the mods of Fabric run on Forge and NeoForge.
    let bridged = all.iter().any(|m| m.about.ids.contains("connector") || m.about.ids.contains("connectormod"));
    let votes = |loader: &str| all.iter().filter(|m| m.about.loaders.contains(&loader)).count();
    // A jar for several loaders speaks for each of them, and the others decide.
    let loader = ["quilt", "fabric", "neoforge", "forge"].into_iter().filter(|l| !bridged || l.ends_with("forge")).max_by_key(|l| votes(l))?;
    if votes(loader) == 0 || !bridged && votes(loader) * 2 <= all.len() {
        return None;
    }
    let asks: Vec<&str> = all.iter().flat_map(|m| &m.about.games).filter(|(of, range)| *of == loader && !games(range).is_empty()).map(|(_, range)| range.as_str()).collect();
    let mut named: HashMap<&str, usize> = HashMap::new();
    for game in asks.iter().flat_map(|range| games(range)) {
        named.entry(game).or_default();
    }
    for m in all.iter().filter(|m| m.about.loaders.contains(&loader)) {
        for game in games(&m.file) {
            *named.entry(game).or_default() += 1;
        }
    }
    // Most ranges are open to later games: among those that all accept, the names of the files decide.
    let accepted = |game: &str| asks.iter().filter(|range| admits(range, game)).count();
    let (game, files) = named.into_iter().max_by_key(|(game, files)| (accepted(game), *files, std::cmp::Reverse(numbers(game))))?;
    let sure = if asks.is_empty() { files * 2 > all.len() } else { accepted(game) * 2 > asks.len() };
    sure.then(|| (game.to_owned(), loader))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn made(file: &str, loaders: &[&'static str], range: &str) -> Mod {
        let games = loaders.iter().filter(|_| !range.is_empty()).map(|l| (*l, range.to_owned())).collect();
        Mod { file: file.into(), about: About { loaders: loaders.to_vec(), games, ..Default::default() } }
    }

    #[test]
    fn ranges_of_every_loader_are_read() {
        for (range, yes, no) in [
            ("[1.20.1,1.21)", "1.20.1", "1.21"),
            ("[1.20.1]", "1.20.1", "1.20.2"),
            ("[1.21,1.21.1]", "1.21.1", "1.21.2"),
            ("(,1.19],[1.20,)", "1.20.4", "1.19.2"),
            ("[1.20,)", "1.21.1", "1.19.4"),
            (">=1.20.1 <1.21", "1.20.4", "1.21"),
            (">=1.20.5- <1.21.2-", "1.21.1", "1.21.2"),
            ("~1.20.1", "1.20.6", "1.21"),
            ("1.20.x", "1.20.1", "1.21"),
            ("1.12", "1.12.2", "1.11.2"),
            ("1.21 || 1.21.1", "1.21.1", "1.20.1"),
            ("^26.3", "26.4", "1.21.1"),
        ] {
            assert!(admits(range, yes), "{range} takes {yes}");
            assert!(!admits(range, no), "{range} refuses {no}");
        }
        assert!(admits("*", "1.21.1") && !admits("", "1.21.1") && !admits("[", "1.21.1"));
    }

    #[test]
    fn a_game_is_told_from_the_number_of_a_mod() {
        assert_eq!(games("jei-1.20.1-forge-15.2.0.27.jar"), ["1.20.1"]);
        assert_eq!(games("Create-mc1.21.1-6.0.4.jar"), ["1.21.1"]);
        assert_eq!(games("[1.20.1,1.21)"), ["1.20.1", "1.21"]);
        assert_eq!(games("sodium-fabric-0.8.1+mc26.3.jar"), ["26.3"]);
        assert!(games("kotlinforforge-4.11.0-all.jar").is_empty() && games("mod-11.20.3.jar").is_empty());
    }

    #[test]
    fn mods_agree_on_their_game_and_loader() {
        let pack = [
            made("jei-1.20.1-forge-15.2.0.27.jar", &["forge"], "[1.20.1, 1.20.2)"),
            made("create-1.20.1-0.5.1.f.jar", &["forge"], "[1.20.1,1.21)"),
            made("kotlinforforge-4.11.0-all.jar", &["forge"], ""),
            made("curios-forge-5.9.1+1.20.1.jar", &["forge"], "[1.20.1,)"),
            made("balm-fabric-forge-1.20.jar", &["fabric", "forge"], "[1.20,)"),
        ];
        assert_eq!(agreed(&pack), Some(("1.20.1".into(), "forge")));
        let fresh = [made("a.jar", &["neoforge"], "[1.21,1.21.1]"), made("b-1.21.1.jar", &["neoforge"], "[1.21.1,)"), made("c.jar", &["neoforge"], "[1.21,)")];
        assert_eq!(agreed(&fresh), Some(("1.21.1".into(), "neoforge")));
        let light = [made("a.jar", &["fabric"], ">=1.21.11"), made("b.jar", &["fabric"], "~1.21.11")];
        assert_eq!(agreed(&light), Some(("1.21.11".into(), "fabric")));
    }

    #[test]
    fn mods_that_do_not_agree_say_nothing() {
        assert_eq!(agreed(&[]), None);
        assert_eq!(agreed(&[made("a.jar", &["fabric"], "1.20.1"), made("b.jar", &["forge"], "[1.12.2]")]), None);
        assert_eq!(agreed(&[made("a.jar", &["forge"], "[1.12.2]"), made("b.jar", &["forge"], "[1.16.5]")]), None);
        // Connector runs the mods of Fabric on Forge.
        let mut bridge = made("Connector-1.0.0-beta.46+1.20.1.jar", &["forge"], "[1.20.1]");
        bridge.about.ids.insert("connectormod".into());
        let pack = [bridge, made("x-1.20.1.jar", &["fabric"], "1.20.1"), made("y.jar", &["fabric"], ">=1.20")];
        assert_eq!(agreed(&pack), Some(("1.20.1".into(), "forge")));
    }
}
