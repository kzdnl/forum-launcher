//! What is left of the last game that fell. The window about it opens again whenever the player
//! wants it, also after the launcher was closed, until the same profile has run well. A letter to
//! the support goes by itself once that window is closed, so that a player who passes it by is
//! heard too; who does not want that switches it off in the window.

use crate::{faults, net, profiles};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Mutex};
use tauri::AppHandle;

/// Letters on their way; without a network the oldest give way to new ones.
const LETTERS: usize = 5;
/// A fall nobody has come back to for so long is forgotten.
const OLD: u64 = 14 * 86400;

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
struct Letter {
    key: String,
    fault: faults::Note,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
struct Fallen {
    profile: String,
    message: String,
    /// Where the log of the game lies.
    journal: String,
    /// Whose memory was too little (net::Stop).
    memory: String,
    at: u64,
    /// The letter about it, unless there is nothing to tell the support about.
    letter: Option<Letter>,
    /// The letter goes by itself once the window is closed.
    goes: bool,
    /// The number of the appeal the forum has made of it.
    sent: u64,
}

#[derive(Serialize, Deserialize, Debug, Default, PartialEq)]
#[serde(default)]
struct Left {
    fallen: Option<Fallen>,
    letters: Vec<Letter>,
}

impl Left {
    /// Puts the letter on its way; true when there was one to put.
    fn post(&mut self) -> bool {
        let Some(fallen) = self.fallen.as_mut().filter(|f| f.goes && f.sent == 0) else { return false };
        fallen.goes = false;
        let Some(letter) = fallen.letter.clone() else { return false };
        self.letters.push(letter);
        let spare = self.letters.len().saturating_sub(LETTERS);
        self.letters.drain(..spare);
        true
    }
    /// The forum has the letter: under this number, or not at all when it cannot be read there.
    fn posted(&mut self, key: &str, number: u64) {
        self.letters.retain(|l| l.key != key);
        if let Some(fallen) = self.fallen.as_mut().filter(|f| f.letter.as_ref().is_some_and(|l| l.key == key)) {
            (fallen.goes, fallen.sent) = (false, number);
        }
    }
    /// The letter about this fault: of the last fall, or of one before it that is still on its way.
    fn about(&self, fault: &faults::Note) -> Option<String> {
        let own = self.fallen.iter().filter_map(|f| f.letter.as_ref()).chain(&self.letters);
        own.filter(|l| l.fault.at == fault.at && l.fault.message == fault.message).map(|l| l.key.clone()).next()
    }
    /// What the page shows.
    fn shown(&self) -> Option<Value> {
        let fallen = self.fallen.as_ref()?;
        let waits = fallen.letter.as_ref().is_some_and(|own| self.letters.iter().any(|l| l.key == own.key));
        Some(json!({
            "profile": fallen.profile, "message": fallen.message, "journal": fallen.journal, "memory": fallen.memory, "at": fallen.at,
            "letter": fallen.letter.as_ref().map(|_| fallen.goes), "waits": waits, "sent": fallen.sent,
        }))
    }
}

fn change<T>(root: &Path, with: impl FnOnce(&mut Left) -> T) -> T {
    static ONE: Mutex<()> = Mutex::new(());
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    let file = root.join("fallen.json");
    let read = fs::read(&file).ok();
    let mut left: Left = read.as_deref().and_then(|text| serde_json::from_slice(text).ok()).unwrap_or_default();
    if left.fallen.as_ref().is_some_and(|f| f.at + OLD < faults::now()) {
        left.fallen = None;
    }
    let out = with(&mut left);
    if left == Left::default() {
        if read.is_some() {
            let _ = fs::remove_file(&file);
        }
    } else if serde_json::to_vec(&left).ok() != read {
        let _ = profiles::write_json(&file, &left);
    }
    out
}

/// A game has fallen for good, and the player reads why in a window of the page. A phone that has
/// put the game away to save its charge is nothing for the support.
pub fn keep(root: &Path, profile: &str, stop: &net::Stop) {
    if stop.journal.is_empty() {
        return;
    }
    let at = faults::now();
    let fault = faults::last(root, at).filter(|note| note.at + 60 > at && !stop.message.starts_with(crate::crash::PUT_AWAY));
    let letter = fault.map(|fault| Letter { key: hex::encode(rand::random::<[u8; 32]>()), fault });
    let goes = letter.is_some() && faults::wanted(root);
    change(root, |left| {
        // Nobody has closed the window about the fall before this one.
        left.post();
        let (message, journal, memory) = (stop.message.clone(), stop.journal.clone(), stop.memory.to_owned());
        left.fallen = Some(Fallen { profile: profile.to_owned(), message, journal, memory, at, letter, goes, sent: 0 });
    });
}

/// A profile has run well: there is nothing to mend in it any more.
pub fn well(root: &Path, profile: &str) {
    change(root, |left| {
        if left.fallen.as_ref().is_some_and(|f| f.profile == profile) {
            left.post();
            left.fallen = None;
        }
    });
}

/// The launcher was closed or killed under the window: the letter goes all the same.
pub fn settle(root: &Path) {
    change(root, Left::post);
}

/// The player has switched the reports off: what waits stays here.
pub fn quiet(root: &Path) {
    change(root, |left| {
        left.letters.clear();
        if let Some(fallen) = &mut left.fallen {
            fallen.goes = false;
        }
    });
}

/// The fault the window is about.
pub fn fault(root: &Path) -> Option<faults::Note> {
    change(root, |left| left.fallen.as_ref()?.letter.as_ref().map(|l| l.fault.clone()))
}

/// The letters about faults the player writes of at this moment.
static WRITTEN: Mutex<Vec<String>> = Mutex::new(Vec::new());

/// The player's own letter is on its way. One appeal about a fault is enough: however soon the
/// window is closed, the letter of the launcher waits, and goes only when theirs did not get there.
pub struct Written(Option<String>);

pub fn written(root: &Path, fault: &faults::Note) -> Written {
    let own = change(root, |left| left.about(fault));
    WRITTEN.lock().unwrap_or_else(|e| e.into_inner()).extend(own.clone());
    Written(own)
}

impl Drop for Written {
    fn drop(&mut self) {
        let mut all = WRITTEN.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(at) = self.0.as_ref().and_then(|own| all.iter().position(|key| key == own)) {
            all.swap_remove(at);
        }
    }
}

/// The player has written about this fault: the launcher does not write about it as well.
pub fn told(root: &Path, fault: &faults::Note, number: u64) {
    change(root, |left| {
        if let Some(key) = left.about(fault) {
            left.posted(&key, number);
        }
    });
}

/// The letter that goes next.
fn next(root: &Path) -> Option<Letter> {
    let written = WRITTEN.lock().unwrap_or_else(|e| e.into_inner()).clone();
    change(root, |left| left.letters.iter().find(|l| !written.contains(&l.key)).cloned())
}

/// Brings the letters on their way to the forum, and gives its answer to the last of them.
pub async fn send(app: &AppHandle) -> Option<Value> {
    static ONE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _one = ONE.lock().await;
    let root = crate::root(app).ok()?;
    let mut said = None;
    while let Some(letter) = next(&root) {
        let body = json!({ "key": letter.key, "words": "", "fault": letter.fault, "alone": true });
        let Ok(res) = faults::post_letter(app, &body).await else { break };
        let status = res.status();
        // A letter the forum cannot read it will not read later either; everything else waits.
        let answer = match status.as_u16() {
            400 | 413 | 422 => None,
            _ if !status.is_success() => break,
            _ => match net::json::<Value>(res).await {
                Ok(answer) => Some(answer),
                Err(_) => break,
            },
        };
        let number = answer.as_ref().and_then(|a| a["id"].as_u64()).unwrap_or_default();
        change(&root, |left| left.posted(&letter.key, number));
        said = answer.or(said);
    }
    said
}

/// The last game that fell, for its window and the card that opens it again.
#[tauri::command]
pub fn fallen(app: AppHandle) -> Result<Option<Value>, String> {
    Ok(change(&crate::root(&app)?, |left| left.shown()))
}

/// The switch of the window, and of a letter written from it.
#[tauri::command]
pub fn fallen_letter(app: AppHandle, on: bool) -> Result<(), String> {
    change(&crate::root(&app)?, |left| {
        if let Some(fallen) = &mut left.fallen {
            fallen.goes = on && fallen.letter.is_some() && fallen.sent == 0;
        }
    });
    Ok(())
}

/// The window is closed: the letter goes, and the forum's answer comes back. Nothing comes when
/// there was no letter, or no network: then it goes later.
#[tauri::command]
pub async fn fallen_closed(app: AppHandle) -> Result<Option<Value>, String> {
    let goes = change(&crate::root(&app)?, Left::post);
    Ok(if goes { send(&app).await } else { None })
}

/// The player needs its window no more.
#[tauri::command]
pub fn fallen_over(app: AppHandle) -> Result<(), String> {
    change(&crate::root(&app)?, |left| {
        left.post();
        left.fallen = None;
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn home(name: &str) -> std::path::PathBuf {
        let root = std::env::temp_dir().join(format!("forum-fallen-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        root
    }
    /// A game falls the way game.rs tells it: the note first, then the window.
    fn fall(root: &Path, profile: &str, said: &str) {
        let log = format!("java.lang.IllegalStateException: {said}");
        faults::keep(root, faults::Note::new("game", "Unknown", said).with(&log, ""), faults::now());
        keep(root, profile, &net::Stop::from(format!("{said}.")).fallen(Path::new("C:\\game-latest.log")));
    }
    fn ways(root: &Path) -> Vec<String> {
        change(root, |left| left.letters.iter().map(|l| l.fault.message.clone()).collect())
    }
    fn shown(root: &Path) -> Value {
        change(root, |left| left.shown()).unwrap_or_default()
    }

    #[test]
    fn the_window_opens_again_until_the_profile_has_run_well() {
        let root = home("again");
        assert_eq!(shown(&root), Value::Null);
        fall(&root, "one", "no biome");
        let window = shown(&root);
        assert_eq!((window["profile"].as_str(), window["letter"].as_bool(), window["sent"].as_u64()), (Some("one"), Some(true), Some(0)));
        assert_eq!((window["message"].as_str(), window["journal"].as_str()), (Some("no biome."), Some("C:\\game-latest.log")));
        // Another profile that runs well says nothing about this one.
        well(&root, "two");
        assert_eq!(shown(&root)["profile"], "one");
        // A closed window opens again, with its letter on the way.
        assert!(change(&root, Left::post));
        assert_eq!((shown(&root)["letter"].as_bool(), shown(&root)["waits"].as_bool()), (Some(false), Some(true)));
        assert!(!change(&root, Left::post), "one fall makes one letter");
        well(&root, "one");
        assert_eq!(shown(&root), Value::Null);
        assert_eq!(ways(&root), ["no biome"], "the letter does not need the window");
        // Two weeks later nobody remembers it.
        fall(&root, "one", "no light");
        change(&root, |left| left.fallen.as_mut().unwrap().at -= OLD + 1);
        assert_eq!(shown(&root), Value::Null);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_fall_passed_by_is_told_all_the_same() {
        let root = home("alone");
        // The launcher was closed under the window.
        fall(&root, "one", "no biome");
        assert!(ways(&root).is_empty(), "the window is open: the player may still switch it off");
        settle(&root);
        assert_eq!(ways(&root), ["no biome"]);
        settle(&root);
        assert_eq!(ways(&root).len(), 1);
        // One more fall before the window about the last one was closed.
        fall(&root, "one", "no light");
        fall(&root, "one", "no sound");
        assert_eq!(ways(&root), ["no biome", "no light"]);
        // The forum has taken the letters.
        let keys: Vec<String> = change(&root, |left| left.letters.iter().map(|l| l.key.clone()).collect());
        assert!(keys.iter().all(|k| k.len() == 64));
        for key in &keys {
            change(&root, |left| left.posted(key, 7));
        }
        assert!(ways(&root).is_empty());
        assert_eq!((shown(&root)["letter"].as_bool(), shown(&root)["sent"].as_u64()), (Some(true), Some(0)), "that was about falls before this one");
        // Without a network not more wait than a few.
        for n in 0..9 {
            fall(&root, "one", &format!("no {n}"));
        }
        assert_eq!(ways(&root).len(), LETTERS);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn who_does_not_want_it_sends_nothing() {
        let root = home("off");
        // Switched off in the window.
        fall(&root, "one", "no biome");
        change(&root, |left| left.fallen.as_mut().unwrap().goes = false);
        settle(&root);
        assert!(ways(&root).is_empty());
        // Reports switched off in the settings: the window has the switch, and it is off.
        fs::write(root.join("faults/off"), b"").unwrap();
        fall(&root, "one", "no light");
        assert_eq!(shown(&root)["letter"].as_bool(), Some(false));
        settle(&root);
        assert!(ways(&root).is_empty());
        fs::remove_file(root.join("faults/off")).unwrap();
        fall(&root, "one", "no sound");
        settle(&root);
        quiet(&root);
        assert!(ways(&root).is_empty());
        // What is no fault of the game is no letter: the window comes without the switch.
        keep(&root, "two", &net::Stop::from("Телефон закрыл игру сам.").fallen(Path::new("/game-latest.log")));
        assert_eq!((shown(&root)["profile"].as_str(), &shown(&root)["letter"]), (Some("two"), &Value::Null));
        assert!(!change(&root, Left::post));
        // A start that did not come to the game has no window.
        keep(&root, "one", &net::Stop::from("Нет сети"));
        assert_eq!(shown(&root)["profile"], "two");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_letter_of_the_player_is_enough() {
        let root = home("written");
        fall(&root, "one", "no biome");
        let own = fault(&root).unwrap();
        assert_eq!(own.message, "no biome");
        // Something else went wrong meanwhile: the window still speaks of its own fault.
        faults::keep(&root, faults::Note::new("install", "network", "no way"), faults::now() + 1);
        assert_eq!(fault(&root).unwrap().message, "no biome");
        let mut other = own.clone();
        other.at += 1;
        told(&root, &other, 11);
        assert_eq!(shown(&root)["sent"], 0, "a letter about something else");
        told(&root, &own, 12);
        assert_eq!((shown(&root)["sent"].as_u64(), shown(&root)["letter"].as_bool()), (Some(12), Some(false)));
        settle(&root);
        assert!(ways(&root).is_empty());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_window_closed_under_the_players_letter_makes_no_second_one() {
        let root = home("own");
        fall(&root, "one", "no biome");
        let own = fault(&root).unwrap();
        let writes = written(&root, &own);
        assert!(change(&root, Left::post), "the window was closed before the forum has answered");
        assert_eq!(next(&root), None);
        told(&root, &own, 12);
        drop(writes);
        assert_eq!((next(&root), shown(&root)["sent"].as_u64()), (None, Some(12)));
        // Theirs did not get there: that of the launcher is not lost.
        fall(&root, "one", "no light");
        let writes = written(&root, &fault(&root).unwrap());
        assert!(change(&root, Left::post));
        assert_eq!(next(&root), None);
        drop(writes);
        assert_eq!(next(&root).unwrap().fault.message, "no light");
        // Another game has fallen meanwhile, and the window is about that one.
        let writes = written(&root, &fault(&root).unwrap());
        let own = fault(&root).unwrap();
        fall(&root, "two", "no sound");
        settle(&root);
        assert_eq!(next(&root).unwrap().fault.message, "no sound", "a letter about something else does not wait");
        told(&root, &own, 13);
        drop(writes);
        assert_eq!(ways(&root), ["no sound"]);
        fs::remove_dir_all(root).unwrap();
    }
}
