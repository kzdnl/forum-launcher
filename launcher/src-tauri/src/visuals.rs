// mcDev Visuals: the resource pack the site draws for the player's choice of
// skies, title-screen background and crosshair. The launcher stores it in the
// profile and lists it above the other packs in options.txt.
use crate::{
    appearance::write_bytes,
    net::{self, error, Result},
    profiles::{self, root},
    safepath::safe_join,
    session, AppState,
};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{fs, path::Path};
use tauri::{AppHandle, State};

const PACK: &str = "mcdev-visuals.zip";
/// The name of the pack before 2.1.0.
const FORMER: &str = "forum-visuals.zip";
const LIMIT: u64 = 48 * 1024 * 1024;

#[derive(Deserialize)]
struct Pack {
    url: String,
    sha256: String,
    size: u64,
}

// The interface sends the query it built: theme names and a crosshair code.
fn valid_choice(choice: &str) -> bool {
    !choice.is_empty()
        && choice.len() <= 200
        && choice
            .bytes()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'=' || c == b'&')
}

async fn fetch(state: &AppState, token: Option<&str>, path: &str) -> Result<reqwest::Response> {
    let mut req = state.http.get(net::site_url(path)?);
    if let Some(token) = token {
        req = req.bearer_auth(token);
    }
    let res = req
        .send()
        .await
        .map_err(|e| error(e.without_url()))?;
    let status = res.status();
    if status == 401 {
        return Err("Сессия mcDev истекла. Подключите аккаунт заново.".into());
    }
    if !status.is_success() {
        // The site explains a refusal, such as a Premium theme, in one line.
        let text = res.text().await.unwrap_or_default();
        let text = text.trim();
        if status.as_u16() < 500
            && !text.is_empty()
            && text.chars().count() <= 200
            && !text.starts_with('<')
        {
            return Err(text.to_string());
        }
        return Err(format!("mcDev не отдал визуалы ({})", status.as_u16()));
    }
    Ok(res)
}

// Lists the pack last in options.txt, which puts it above the other packs, or
// takes it off the list. Other lines stay as the game wrote them.
pub(crate) fn list_pack(game: &Path, pack: &str, on: bool) -> Result<()> {
    let path = safe_join(game, "options.txt")?;
    let text = match fs::read(&path) {
        Ok(data) if data.len() > 1024 * 1024 => {
            return Err("Слишком большой файл настроек игры".into())
        }
        Ok(data) => String::from_utf8_lossy(&data).into_owned(),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound && !on => return Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => String::new(),
        Err(e) => return Err(error(e)),
    };
    let entry = format!("file/{pack}");
    let mut lines = Vec::new();
    let mut listed = false;
    for line in text.lines() {
        match line.strip_prefix("resourcePacks:") {
            Some(list) if !listed => {
                listed = true;
                let mut packs: Vec<String> =
                    serde_json::from_str(list).unwrap_or_else(|_| vec!["vanilla".into()]);
                packs.retain(|p| on || p != &entry);
                if on && !packs.contains(&entry) {
                    packs.push(entry.clone());
                }
                lines.push(format!(
                    "resourcePacks:{}",
                    serde_json::to_string(&packs).map_err(error)?
                ));
            }
            _ => lines.push(line.to_string()),
        }
    }
    if !listed && on {
        lines.push(format!(
            "resourcePacks:{}",
            serde_json::to_string(&["vanilla", entry.as_str()]).map_err(error)?
        ));
    }
    write_bytes(&path, (lines.join("\n") + "\n").as_bytes())
}

/// The pack that an earlier launcher has put into the game takes the name of today and stays in its
/// place among the others.
pub fn settle(game: &Path) -> Result<()> {
    let old = safe_join(game, &format!("resourcepacks/{FORMER}"))?;
    if !old.is_file() {
        return Ok(());
    }
    let options = safe_join(game, "options.txt")?;
    if let Ok(text) = fs::read_to_string(&options) {
        write_bytes(&options, text.replace(&format!("\"file/{FORMER}\""), &format!("\"file/{PACK}\"")).as_bytes())?;
    }
    fs::rename(&old, old.with_file_name(PACK)).map_err(error)
}

// An empty choice takes the pack out of the profile.
#[tauri::command]
pub async fn apply_visuals(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    choice: String,
) -> Result<String> {
    if !choice.is_empty() && !valid_choice(&choice) {
        return Err("Неверный выбор визуалов".into());
    }
    let _job = state.work_on(&profile)?;
    let root = root(&app)?;
    let selected = profiles::read(&root, &profile)?;
    let game = profiles::profile_dir(&root, &selected.id)?.join(".minecraft");
    let file = safe_join(&game, &format!("resourcepacks/{PACK}"))?;
    settle(&game)?;
    if choice.is_empty() {
        tauri::async_runtime::spawn_blocking(move || {
            if file.is_file() {
                fs::remove_file(&file).map_err(error)?;
            }
            list_pack(&game, PACK, false)
        })
        .await
        .map_err(error)??;
        return Ok(selected.name);
    }
    // Guests get the free themes; the session unlocks Premium ones.
    let token = session(&app)?;
    let res = fetch(
        &state,
        token.as_deref(),
        &format!("/api/launcher/visuals/pack?{choice}"),
    )
    .await?;
    let pack: Pack = net::json(res).await?;
    if !pack.url.starts_with("/api/launcher/visuals/archive?")
        || pack.size == 0
        || pack.size > LIMIT
        || pack.sha256.len() != 64
    {
        return Err("mcDev описал пакет визуалов с ошибкой".into());
    }
    let mut res = fetch(&state, token.as_deref(), &pack.url).await?;
    let mut data = Vec::with_capacity(pack.size as usize);
    while let Some(chunk) = res.chunk().await.map_err(|e| error(e.without_url()))? {
        if (data.len() + chunk.len()) as u64 > pack.size {
            return Err("Пакет визуалов больше, чем обещал mcDev".into());
        }
        data.extend_from_slice(&chunk);
    }
    if data.len() as u64 != pack.size || hex::encode(Sha256::digest(&data)) != pack.sha256 {
        return Err("Пакет визуалов повредился при загрузке. Попробуйте ещё раз.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        write_bytes(&file, &data)?;
        list_pack(&game, PACK, true)
    })
    .await
    .map_err(error)??;
    Ok(selected.name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn choice_is_a_plain_query() {
        assert!(valid_choice("day=pastel&night=aurora&cross=00ff"));
        assert!(!valid_choice(""));
        assert!(!valid_choice("day=pastel&x=../../"));
        assert!(!valid_choice("day=Pastel"));
        assert!(!valid_choice(&"a".repeat(201)));
    }

    #[test]
    fn pack_goes_last_and_comes_off_again() {
        let dir = tempfile::tempdir().unwrap();
        let game = dir.path();
        list_pack(game, PACK, true).unwrap();
        assert_eq!(
            fs::read_to_string(game.join("options.txt")).unwrap(),
            "resourcePacks:[\"vanilla\",\"file/mcdev-visuals.zip\"]\n"
        );
        fs::write(
            game.join("options.txt"),
            "version:3955\r\nresourcePacks:[\"vanilla\",\"file/Faithful.zip\"]\r\nlang:ru_ru\r\n",
        )
        .unwrap();
        list_pack(game, PACK, true).unwrap();
        list_pack(game, PACK, true).unwrap();
        assert_eq!(
            fs::read_to_string(game.join("options.txt")).unwrap(),
            "version:3955\nresourcePacks:[\"vanilla\",\"file/Faithful.zip\",\"file/mcdev-visuals.zip\"]\nlang:ru_ru\n"
        );
        list_pack(game, PACK, false).unwrap();
        assert_eq!(
            fs::read_to_string(game.join("options.txt")).unwrap(),
            "version:3955\nresourcePacks:[\"vanilla\",\"file/Faithful.zip\"]\nlang:ru_ru\n"
        );
        let empty = tempfile::tempdir().unwrap();
        list_pack(empty.path(), PACK, false).unwrap();
        settle(empty.path()).unwrap();
        assert!(!empty.path().join("options.txt").exists());
    }

    #[test]
    fn a_pack_of_the_former_name_keeps_its_place() {
        let dir = tempfile::tempdir().unwrap();
        let (game, packs) = (dir.path(), dir.path().join("resourcepacks"));
        fs::create_dir(&packs).unwrap();
        fs::write(packs.join(FORMER), "pack").unwrap();
        fs::write(game.join("options.txt"), "resourcePacks:[\"vanilla\",\"file/forum-visuals.zip\",\"file/Faithful.zip\"]\nlang:ru_ru\n").unwrap();
        for _ in 0..2 {
            settle(game).unwrap();
            assert_eq!(fs::read_to_string(game.join("options.txt")).unwrap(), "resourcePacks:[\"vanilla\",\"file/mcdev-visuals.zip\",\"file/Faithful.zip\"]\nlang:ru_ru\n");
            assert!(!packs.join(FORMER).exists() && fs::read_to_string(packs.join(PACK)).unwrap() == "pack");
        }
    }
}
