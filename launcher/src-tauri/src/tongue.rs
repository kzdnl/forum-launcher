//! The language that the player has chosen in the launcher. Its pages are translated beforehand
//! and choose for themselves; here it is kept for what the pages do not reach: the forum answers
//! in it, the windows of Windows speak it, and the game opens in it. Everything that the program
//! says is Russian in its source, the page or `say` finds the translation of it.

use crate::net::{error, Result};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::RwLock,
};

/// A computer alone shows windows that are not pages.
#[cfg(desktop)]
mod words;
#[cfg(desktop)]
pub use words::say;

/// A language besides Russian: its code, what the game calls it, and the phrases of the program.
struct Tongue {
    code: &'static str,
    game: &'static str,
    #[cfg(desktop)]
    book: &'static str,
}
const RUSSIAN: &str = "ru";
/// What the game calls Russian.
const HOME: &str = "ru_ru";
/// The languages of `internal/lingo/languages.json` that the launcher speaks.
const TONGUES: [Tongue; 1] = [Tongue {
    code: "en",
    game: "en_us",
    #[cfg(desktop)]
    book: include_str!("../../ui/en/said.js"),
}];

/// None until a player has chosen.
static NOW: RwLock<Option<&'static str>> = RwLock::new(None);

fn known(code: &str) -> Option<&'static str> {
    if code == RUSSIAN {
        return Some(RUSSIAN);
    }
    TONGUES.iter().map(|t| t.code).find(|c| *c == code)
}
fn now() -> Option<&'static str> {
    *NOW.read().unwrap_or_else(|e| e.into_inner())
}
/// Reads the choice that an earlier start has left in the folder of the launcher.
pub fn load(dir: &Path) {
    let code = fs::read_to_string(dir.join("language")).ok().and_then(|text| known(text.trim()));
    *NOW.write().unwrap_or_else(|e| e.into_inner()) = code;
}
/// The language of the game for somebody who has chosen one in the launcher.
pub fn game() -> Option<&'static str> {
    let code = now()?;
    Some(TONGUES.iter().find(|t| t.code == code).map_or(HOME, |t| t.game))
}
/// Tells the forum which language to answer in. Without a word it answers in Russian.
pub fn asked(request: reqwest::RequestBuilder) -> reqwest::RequestBuilder {
    match now().filter(|c| *c != RUSSIAN) {
        Some(code) => request.header("X-Forum-Language", code),
        None => request,
    }
}

/// The choice as the program has it, for a page that has lost its own.
#[tauri::command]
pub fn spoken() -> Option<&'static str> {
    now()
}

/// Keeps the choice and opens the player's games in it.
#[tauri::command]
pub async fn speak(app: tauri::AppHandle, code: String) -> Result<()> {
    use tauri::Manager;
    let code = known(&code).ok_or("Неизвестный язык")?;
    let dir = app.path().app_local_data_dir().map_err(error)?;
    fs::create_dir_all(&dir).map_err(error)?;
    fs::write(dir.join("language"), code).map_err(error)?;
    *NOW.write().unwrap_or_else(|e| e.into_inner()) = Some(code);
    let root = crate::profiles::root(&app)?;
    if let Some(lang) = game() {
        tauri::async_runtime::spawn_blocking(move || games(&root, lang)).await.map_err(error)?;
    }
    Ok(())
}
fn games(root: &Path, lang: &str) {
    for entry in fs::read_dir(root.join("profiles")).into_iter().flatten().flatten() {
        settle(&entry.path().join(".minecraft"), lang);
    }
}
/// A language that is none of ours was chosen in the game itself and stays. Games of before 1.11
/// write «ru_RU».
fn settle(game: &Path, lang: &str) {
    let ours = |now: &str| now.eq_ignore_ascii_case(HOME) || TONGUES.iter().any(|t| t.game.eq_ignore_ascii_case(now));
    let options = game.join("options.txt");
    if options.is_file() {
        let _ = crate::crash::set_option(&options, "lang", |now| now.is_some_and(|l| ours(l) && !l.eq_ignore_ascii_case(lang)).then(|| lang.to_owned()));
    }
}
/// A game that is open writes the settings it has when it closes, over a choice made meanwhile:
/// what this gives puts the choice there once more when the game is over.
pub fn during(game: &Path) -> During {
    During { game: game.to_owned(), before: self::game() }
}
pub struct During {
    game: PathBuf,
    before: Option<&'static str>,
}
impl Drop for During {
    fn drop(&mut self) {
        if let Some(lang) = game().filter(|now| Some(*now) != self.before) {
            settle(&self.game, lang);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn games_open_in_the_chosen_language() {
        let root = tempfile::tempdir().unwrap();
        let file = |id: &str| root.path().join("profiles").join(id).join(".minecraft").join("options.txt");
        for (id, text) in [("a", "version:1\nlang:ru_ru\nfov:0.5\n"), ("b", "lang:de_de\n"), ("c", "fov:0.5\n"), ("d", "lang:en_us\r\nfov:1\r\n"), ("e", "lang:ru_RU\n")] {
            fs::create_dir_all(file(id).parent().unwrap()).unwrap();
            fs::write(file(id), text).unwrap();
        }
        let all = |of: &[&str]| of.iter().map(|id| fs::read_to_string(file(id)).unwrap()).collect::<Vec<_>>();
        games(root.path(), "en_us");
        assert_eq!(all(&["a", "b", "c", "d", "e"]), ["version:1\nlang:en_us\nfov:0.5\n", "lang:de_de\n", "fov:0.5\n", "lang:en_us\r\nfov:1\r\n", "lang:en_us\n"]);
        games(root.path(), HOME);
        assert_eq!(all(&["a", "b", "d"]), ["version:1\nlang:ru_ru\nfov:0.5\n", "lang:de_de\n", "lang:ru_ru\r\nfov:1\r\n"]);
    }
}
