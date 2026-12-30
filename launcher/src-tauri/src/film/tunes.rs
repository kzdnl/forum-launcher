//! Music for films. It lies on the forum with a list that says who has made each piece and where
//! it is from; all of it is given to everybody by its makers (CC0). A piece comes to the computer
//! when it is wanted for the first time and stays.

use std::fs;
use std::path::{Path, PathBuf};

use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use tauri::{AppHandle, State};

use crate::net::{self, Result};
use crate::profiles::{root, write_json};
use crate::AppState;

#[derive(Clone, Deserialize, Serialize)]
struct Tune {
    slug: String,
    size: u64,
    sha256: String,
    /// What the pages show of it: its name, maker, mood, pace and source.
    #[serde(flatten)]
    about: Map<String, Value>,
}

fn folder(root: &Path) -> PathBuf {
    root.join("music")
}

/// The list as it was when the forum was asked last.
fn known(root: &Path) -> Vec<Tune> {
    fs::read(folder(root).join("list.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}

fn sound(tune: &Tune) -> bool {
    !tune.slug.is_empty() && tune.slug.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-') && tune.sha256.len() == 64 && tune.sha256.bytes().all(|c| c.is_ascii_hexdigit())
}

fn place(root: &Path, tune: &Tune) -> PathBuf {
    let hash = tune.sha256.to_lowercase();
    folder(root).join(&hash[..2]).join(hash)
}

/// The file of a piece that is here already.
pub fn file(root: &Path, slug: &str) -> Option<PathBuf> {
    known(root).iter().find(|t| t.slug == slug && sound(t)).map(|t| place(root, t)).filter(|p| p.is_file())
}

async fn list(root: &Path, http: &Client) -> Result<Vec<Tune>> {
    match net::get::<Vec<Tune>>(http, net::site_url("/static/music/list.json")?, None).await {
        Ok(mut list) => {
            list.retain(sound);
            fs::create_dir_all(folder(root)).map_err(net::error)?;
            write_json(&folder(root).join("list.json"), &list).map_err(|e| e.message)?;
            Ok(list)
        }
        // Without a line there is still what was brought before.
        Err(why) => Some(known(root)).filter(|l| !l.is_empty()).ok_or(why),
    }
}

/// Brings a piece from the forum when it is not here yet.
pub async fn bring(root: &Path, http: &Client, slug: &str) -> Result<()> {
    if file(root, slug).is_some() {
        return Ok(());
    }
    let list = list(root, http).await?;
    let tune = list.iter().find(|t| t.slug == slug).ok_or("Такой музыки на форуме больше нет. Выберите другую")?;
    let artifact = net::Artifact { size: tune.size, sha512: "", sha256: &tune.sha256 };
    net::download(http, &[net::site_url(&format!("/static/music/{slug}.ogg"))?], &place(root, tune), artifact, None, &folder(root), None).await.map_err(|e| e.message)
}

/// What music there is; `here` are the pieces that need no line.
#[tauri::command]
pub async fn film_music(app: AppHandle, state: State<'_, AppState>) -> Result<Vec<Value>> {
    let root = root(&app)?;
    Ok(list(&root, &state.http)
        .await?
        .iter()
        .map(|tune| {
            let mut about = Value::from(tune.about.clone());
            about["slug"] = tune.slug.clone().into();
            about["here"] = place(&root, tune).is_file().into();
            about
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_piece_is_found_by_its_name_and_nothing_else_is() {
        let dir = tempfile::tempdir().unwrap();
        let hash = "ab".repeat(32);
        let list = json!([{ "slug": "calm-cave", "size": 3, "sha256": hash, "title": "Пещера", "by": "Имя" }, { "slug": "../x", "size": 1, "sha256": hash }, { "slug": "no-hash", "size": 1, "sha256": "../../x" }]);
        fs::create_dir_all(folder(dir.path()).join("ab")).unwrap();
        fs::write(folder(dir.path()).join("list.json"), list.to_string()).unwrap();
        assert!(file(dir.path(), "calm-cave").is_none());
        fs::write(folder(dir.path()).join("ab").join(&hash), "ogg").unwrap();
        assert_eq!(fs::read(file(dir.path(), "calm-cave").unwrap()).unwrap(), b"ogg");
        assert!(file(dir.path(), "../x").is_none() && file(dir.path(), "no-hash").is_none() && file(dir.path(), "other").is_none());
        assert_eq!(known(dir.path())[0].about["title"], "Пещера");
        // It needs no line when it is here.
        tauri::async_runtime::block_on(bring(dir.path(), &net::client().unwrap(), "calm-cave")).unwrap();
    }
}
