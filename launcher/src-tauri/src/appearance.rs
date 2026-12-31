use crate::{
    net::{self, error, Result},
    session, AppState,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::Client;
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, State};
use url::Url;

fn allowed_texture(url: &Url) -> bool {
    if url.scheme() != "https"
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return false;
    }
    match url.host_str() {
        Some("textures.minecraft.net") => url.path().strip_prefix("/texture/").is_some_and(|id| {
            (32..=64).contains(&id.len()) && id.bytes().all(|c| c.is_ascii_hexdigit())
        }),
        _ => url.origin().ascii_serialization() == net::SITE && url.path().starts_with("/skins/assets/") && !url.path().contains('%'),
    }
}
async fn texture(client: &Client, mut url: Url) -> Result<String> {
    for _ in 0..4 {
        if !allowed_texture(&url) {
            return Err("Неизвестный адрес текстуры".into());
        }
        let mut res = client
            .get(url.clone())
            .timeout(std::time::Duration::from_secs(8))
            .send()
            .await
            .map_err(|e| error(e.without_url()))?;
        if res.status().is_redirection() {
            url = url
                .join(&net::todays(
                    res.headers()
                        .get("location")
                        .and_then(|v| v.to_str().ok())
                        .ok_or("Нет адреса текстуры")?,
                ))
                .map_err(error)?;
            continue;
        }
        if !res.status().is_success() {
            return Err("Скин недоступен".into());
        }
        let mut data = Vec::new();
        while let Some(chunk) = res.chunk().await.map_err(|e| error(e.without_url()))? {
            if data.len() + chunk.len() > 1024 * 1024 {
                return Err("Текстура слишком велика".into());
            }
            data.extend_from_slice(&chunk);
        }
        if data.get(..8) != Some(b"\x89PNG\r\n\x1a\n") || data.len() < 24 {
            return Err("Нужна текстура PNG".into());
        }
        let width = u32::from_be_bytes(data[16..20].try_into().unwrap());
        let height = u32::from_be_bytes(data[20..24].try_into().unwrap());
        if !(64..=512).contains(&width)
            || !width.is_power_of_two()
            || (height != width && height != width / 2)
        {
            return Err("Некорректные размеры скина".into());
        }
        return Ok(format!("data:image/png;base64,{}", STANDARD.encode(data)));
    }
    Err("Слишком много перенаправлений текстуры".into())
}

#[tauri::command]
pub async fn player_skin(
    state: State<'_, AppState>,
    nick: String,
    skin: String,
    model: String,
) -> Result<Value> {
    let client = &state.http;
    if !skin.is_empty() {
        if !skin.starts_with("/skins/assets/") {
            return Err("Недопустимый скин mcDev".into());
        }
        return Ok(json!({"texture":texture(client,net::site_url(&skin)?).await?, "model":model}));
    }
    if !(3..=16).contains(&nick.len())
        || !nick.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_')
    {
        return Err("Неверный игровой ник".into());
    }
    let lookup: Value = net::json(
        client
            .get(format!(
                "https://api.minecraftservices.com/minecraft/profile/lookup/name/{nick}"
            ))
            .timeout(std::time::Duration::from_secs(5))
            .send()
            .await
            .map_err(error)?,
    )
    .await?;
    let uuid = lookup["id"]
        .as_str()
        .filter(|s| s.len() == 32 && s.bytes().all(|c| c.is_ascii_hexdigit()))
        .ok_or("Нет игрового UUID")?;
    let profile: Value = net::json(
        client
            .get(format!(
                "https://sessionserver.mojang.com/session/minecraft/profile/{uuid}"
            ))
            .timeout(std::time::Duration::from_secs(5))
            .send()
            .await
            .map_err(error)?,
    )
    .await?;
    let encoded = profile["properties"]
        .as_array()
        .and_then(|a| a.iter().find(|p| p["name"] == "textures"))
        .and_then(|p| p["value"].as_str())
        .ok_or("Нет игрового скина")?;
    let t: Value =
        serde_json::from_slice(&STANDARD.decode(encoded).map_err(error)?).map_err(error)?;
    let skin = &t["textures"]["SKIN"];
    let mut url =
        Url::parse(skin["url"].as_str().ok_or("Личный скин не установлен")?).map_err(error)?;
    if url.host_str() != Some("textures.minecraft.net") {
        return Err("Неизвестный сервер скинов".into());
    }
    url.set_scheme("https")
        .map_err(|_| "Неверный адрес текстуры")?;
    Ok(
        json!({"texture":texture(client,url).await?, "model":if skin["metadata"]["model"]=="slim" {"slim"} else {"classic"},"uuid":uuid}),
    )
}
#[derive(Deserialize)]
pub struct Choice {
    pub source: String,
    pub nick: String,
    #[serde(default)]
    pub skin: String,
    #[serde(default)]
    pub png: String,
    #[serde(default)]
    pub model: String,
}
#[tauri::command]
pub async fn save_appearance(
    app: AppHandle,
    state: State<'_, AppState>,
    choice: Choice,
) -> Result<Value> {
    let token = session(&app)?.ok_or("Подключите аккаунт mcDev")?;
    net::json(
        super::post(
            &state,
            "/api/launcher/appearance",
            &[
                ("source", &choice.source),
                ("nick", &choice.nick),
                ("skin", &choice.skin),
                ("png", &choice.png),
                ("model", &choice.model),
            ],
            Some(&token),
        )
        .await?,
    )
    .await
}

#[derive(Deserialize)]
pub struct GameLook {
    pub texture: String,
    pub model: String,
    /// A cape sheet from the wardrobe, drawn by the interface as a PNG data URL.
    #[serde(default)]
    pub cape: Option<String>,
}
// Decode a PNG data URL and check the dimensions the game accepts for a sheet:
// square skins or 2:1 legacy skins and capes, 64 to 512 pixels wide.
fn png_sheet(data_url: &str, square: bool) -> Result<Vec<u8>> {
    let raw = data_url
        .strip_prefix("data:image/png;base64,")
        .filter(|s| s.len() <= 1400000)
        .ok_or("Некорректная текстура")?;
    let data = STANDARD.decode(raw).map_err(error)?;
    if data.get(..8) != Some(b"\x89PNG\r\n\x1a\n") || data.len() < 24 {
        return Err("Нужна текстура PNG".into());
    }
    let width = u32::from_be_bytes(data[16..20].try_into().unwrap());
    let height = u32::from_be_bytes(data[20..24].try_into().unwrap());
    if !(64..=512).contains(&width)
        || !width.is_power_of_two()
        || !(height == width / 2 || square && height == width)
    {
        return Err("Некорректные размеры текстуры".into());
    }
    Ok(data)
}
const CSL: &[u8] = include_bytes!("../resources/CustomSkinLoader-15.1.jar");
/// The mark of a profile whose game did not start with the bundled mod; it holds the sum of
/// that file, so another version of the mod is tried again.
const SKINS_OFF: &str = "skin-loader.off";

/// The game did not start because of the bundled mod: the profile goes on without it. False
/// when the copy in the profile is not the launcher's.
pub fn step_aside(profile: &std::path::Path) -> bool {
    use std::fs;
    let mods = profile.join(".minecraft").join("mods");
    let bundled: Vec<_> = fs::read_dir(mods)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_name().to_string_lossy().to_ascii_lowercase().ends_with(".jar"))
        .filter(|e| e.metadata().is_ok_and(|m| m.len() == CSL.len() as u64))
        .map(|e| e.path())
        .filter(|f| fs::read(f).is_ok_and(|b| b == CSL))
        .collect();
    !bundled.is_empty()
        && write_bytes(&profile.join(SKINS_OFF), hex::encode(Sha256::digest(CSL)).as_bytes()).is_ok()
        && bundled.iter().all(|f| net::unheld(|| fs::remove_file(f)).is_ok())
}

/// Whether the bundled mod can live in this version: before 1.8 the parts of Forge it speaks to had
/// other names, and the game stopped before its first window.
fn suits(game: &str) -> bool {
    let mut parts = game.split('.').map(str::parse::<u32>);
    !matches!((parts.next(), parts.next()), (Some(Ok(1)), Some(Ok(minor))) if minor < 8)
}

/// Whether the bundled mod has never come to life in this profile: it unpacks itself into its folder
/// as the first thing. A game that stops before that without a word may have stopped because of it.
pub fn never_ran(profile: &std::path::Path) -> bool {
    !profile.join(".minecraft/CustomSkinLoader/Core").exists()
}

/// The mod was not to blame: it comes back with the next start.
pub fn come_back(profile: &std::path::Path) {
    let _ = std::fs::remove_file(profile.join(SKINS_OFF));
}
pub(crate) fn write_bytes(path: &std::path::Path, data: &[u8]) -> Result<()> {
    use std::{fs, io::Write};
    let parent = path.parent().ok_or("Некорректный путь гардероба")?;
    fs::create_dir_all(parent).map_err(error)?;
    let mut tmp = tempfile::NamedTempFile::new_in(parent).map_err(error)?;
    tmp.write_all(data).map_err(error)?;
    tmp.as_file().sync_all().map_err(error)?;
    tmp.persist(path).map_err(error)?;
    Ok(())
}

/// The skin of one more player for a game that is open: its mods and settings are in use, and
/// their pictures are read by nickname.
pub fn wear(root: &std::path::Path, p: &crate::profiles::Profile, nick: &str, look: Option<&GameLook>) -> Result<()> {
    let skins = crate::profiles::profile_dir(root, &p.id)?.join(".minecraft/CustomSkinLoader");
    let Some(look) = look.filter(|_| skins.join("CustomSkinLoader.json").is_file()) else {
        return Ok(());
    };
    write_bytes(&skins.join(format!("ForumSkin/{nick}.png")), &skin_sheet(look)?)?;
    if let Some(cape) = &look.cape {
        write_bytes(&skins.join(format!("ForumCape/{nick}.png")), &png_sheet(cape, false)?)?;
    }
    Ok(())
}

/// The launcher's own line in the settings of CustomSkinLoader.
const SOURCE: &str = "mcDev";

fn skin_sheet(look: &GameLook) -> Result<Vec<u8>> {
    let data = if look.texture == "art/guest.png" {
        include_bytes!("../../ui/art/guest.png").to_vec()
    } else {
        let raw = look
            .texture
            .strip_prefix("data:image/png;base64,")
            .filter(|s| s.len() <= 1400000)
            .ok_or("Некорректная текстура игрока")?;
        STANDARD.decode(raw).map_err(error)?
    };
    if data.get(..8) != Some(b"\x89PNG\r\n\x1a\n") || data.len() < 24 || !matches!(look.model.as_str(), "classic" | "slim") {
        return Err("Неверная текстура скина".into());
    }
    Ok(data)
}

// The supported mod reads PNGs by nickname from its local Legacy source. Keep
// its GameProfile source ahead of ours so signed server profiles and heads win.
// The folders keep the names of the first launchers: the skins of the players are there.
pub fn equip(
    root: &std::path::Path,
    p: &crate::profiles::Profile,
    nick: &str,
    look: Option<&GameLook>,
) -> Result<()> {
    use crate::{profiles, safepath::safe_join};
    use std::fs;
    if p.loader == "vanilla" {
        return Ok(());
    }
    if !(3..=16).contains(&nick.len())
        || !nick.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_')
    {
        return Err("Некорректный ник для скина".into());
    }
    let home = profiles::profile_dir(root, &p.id)?;
    let game = home.join(".minecraft");
    // Update only the unmodified copy shipped by the previous launcher. Keeping its
    // path lets the atomic replacement survive interrupted launches without duplicate mods.
    let previous = safe_join(&game, "mods/CustomSkinLoader-15.0.1.jar")?;
    if previous
        .metadata()
        .is_ok_and(|m| m.is_file() && m.len() == 218_215)
        && hex::encode(Sha256::digest(fs::read(&previous).map_err(error)?))
            == "026d8b38ea93edccd647f60568193e79801a377b7bd4e916dcfc0d5482b767fc"
    {
        write_bytes(&previous, CSL)?;
    }
    // Launchers up to 1.1.0 put the mod into every version.
    let suits = suits(&p.game);
    if !suits {
        step_aside(&home);
    }
    let skin = safe_join(&game, &format!("CustomSkinLoader/ForumSkin/{nick}.png"))?;
    let cape_file = safe_join(&game, &format!("CustomSkinLoader/ForumCape/{nick}.png"))?;
    let Some(look) = look else {
        for file in [&skin, &cape_file] {
            if file.is_file() {
                fs::remove_file(file).map_err(error)?;
            }
        }
        return Ok(());
    };
    let cape = look.cape.as_deref().map(|c| png_sheet(c, false)).transpose()?;
    let data = skin_sheet(look)?;
    let mods = safe_join(&game, "mods")?;
    fs::create_dir_all(&mods).map_err(error)?;
    let mut has_csl = false;
    for item in fs::read_dir(&mods).map_err(error)? {
        let n = item
            .map_err(error)?
            .file_name()
            .to_string_lossy()
            .to_ascii_lowercase()
            .replace([' ', '-', '_'], "");
        if n.starts_with("customskinloader") && n.ends_with(".jar.disabled") {
            return Ok(());
        }
        if !n.ends_with(".jar") {
            continue;
        }
        if n.starts_with("customskinloader") {
            has_csl = true;
        } else if [
            "hdskins",
            "offlineskins",
            "skinrestorer",
            "fabrictailor",
            "tlskincape",
        ]
        .iter()
        .any(|prefix| n.starts_with(prefix))
        {
            return Ok(());
        }
    }
    // The game of this profile has not started with the mod.
    if !has_csl && (!suits || fs::read_to_string(home.join(SKINS_OFF)).is_ok_and(|sum| sum.trim() == hex::encode(Sha256::digest(CSL)))) {
        return Ok(());
    }
    let config = safe_join(&game, "CustomSkinLoader/CustomSkinLoader.json")?;
    let mut value: Value = if config.is_file() {
        if fs::metadata(&config).map_err(error)?.len() > 1024 * 1024 {
            return Err("Слишком большой файл настроек CustomSkinLoader".into());
        }
        serde_json::from_slice(&fs::read(&config).map_err(error)?).map_err(error)?
    } else {
        json!({"loadlist":[{"name":"GameProfile","type":"GameProfile"}],"enableCape":true,"enableDynamicSkull":true,"cacheExpiry":30})
    };
    let list = value["loadlist"]
        .as_array_mut()
        .ok_or("Неверная конфигурация CustomSkinLoader")?;
    // The source had the name of the site, and so it has today.
    list.retain(|v| v["name"] != SOURCE && v["name"] != "forum-minecraft.ru");
    let position = list
        .iter()
        .position(|v| v["type"] == "GameProfile")
        .map_or(0, |i| i + 1);
    let mut source = json!({"name":SOURCE,"type":"Legacy","checkPNG":false,"skin":"ForumSkin/{USERNAME}.png","model":if look.model=="slim" {"slim"} else {"default"}});
    if cape.is_some() {
        source["cape"] = json!("ForumCape/{USERNAME}.png");
    }
    list.insert(position, source);
    write_bytes(&skin, &data)?;
    match &cape {
        Some(sheet) => write_bytes(&cape_file, sheet)?,
        None if cape_file.is_file() => fs::remove_file(&cape_file).map_err(error)?,
        None => {}
    }
    profiles::write_json(&config, &value)?;
    if !has_csl {
        write_bytes(&safe_join(&mods, "CustomSkinLoader-15.1.jar")?, CSL)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use sha2::{Digest, Sha256};
    #[test]
    fn local_skin_integrity_and_game_config() {
        assert_eq!(
            hex::encode(Sha256::digest(CSL)),
            "c8769a38b3cc1da2a7b2f5827d1a53a24cd1ef6d0784b1eb545569f5882a2ffb"
        );
        let root = tempfile::tempdir().unwrap();
        std::fs::create_dir(root.path().join("profiles")).unwrap();
        let p = crate::profiles::new_profile("Skin QA", "1.21.1", "fabric", "0.16.0").unwrap();
        crate::profiles::commit(root.path(), tempfile::tempdir_in(root.path()).unwrap(), &p)
            .unwrap();
        let png = include_bytes!("../../ui/art/guest.png");
        let look = GameLook {
            texture: format!("data:image/png;base64,{}", STANDARD.encode(png)),
            model: "slim".into(),
            // The header of a square 64 × 64 sheet: png_sheet reads nothing past it.
            cape: Some(format!(
                "data:image/png;base64,{}",
                STANDARD.encode(b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR\0\0\0\x40\0\0\0\x40")
            )),
        };
        assert!(equip(root.path(), &p, "ForumQA", Some(&look)).is_err(), "a 64 × 64 sheet is not a cape");
        let look = GameLook { cape: None, ..look };
        equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
        let game = crate::profiles::profile_dir(root.path(), &p.id)
            .unwrap()
            .join(".minecraft");
        assert_eq!(
            std::fs::read(game.join("CustomSkinLoader/ForumSkin/ForumQA.png")).unwrap(),
            png
        );
        assert!(game.join("mods/CustomSkinLoader-15.1.jar").is_file());
        // The source of a launcher before 2.1.0 gives its place to the one of today, and the player's own stay.
        let config = game.join("CustomSkinLoader/CustomSkinLoader.json");
        let old = json!({"loadlist":[{"name":"GameProfile","type":"GameProfile"},{"name":"forum-minecraft.ru","type":"Legacy","skin":"ForumSkin/{USERNAME}.png"},{"name":"Own","type":"Legacy"}]});
        std::fs::write(&config, old.to_string()).unwrap();
        for _ in 0..2 {
            equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
            let now: Value = serde_json::from_slice(&std::fs::read(&config).unwrap()).unwrap();
            let names: Vec<&str> = now["loadlist"].as_array().unwrap().iter().filter_map(|v| v["name"].as_str()).collect();
            assert_eq!(names, ["GameProfile", "mcDev", "Own"]);
        }
        equip(root.path(), &p, "ForumQA", None).unwrap();
        assert!(!game.join("CustomSkinLoader/ForumSkin/ForumQA.png").exists());

        // A game that fell over the mod goes on without it, until the mod is another one.
        let bundled = game.join("mods/CustomSkinLoader-15.1.jar");
        let home = game.parent().unwrap();
        assert!(step_aside(home) && !bundled.exists() && !step_aside(home));
        equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
        assert!(!bundled.exists());
        come_back(home);
        equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
        assert!(bundled.exists());
        let previous = game.join("mods/CustomSkinLoader-15.0.1.jar");
        std::fs::remove_file(&bundled).unwrap();
        let customized = vec![b'x'; 218_215];
        std::fs::write(&previous, &customized).unwrap();
        equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
        assert_eq!(std::fs::read(previous).unwrap(), customized);
        assert!(!bundled.exists());
    }

    #[test]
    fn versions_before_1_8_go_without_the_bundled_mod() {
        for (game, fits) in [("1.7.10", false), ("1.7.2", false), ("1.8", true), ("1.8.9", true), ("1.12.2", true), ("1.21.11", true), ("26.4.1", true), ("24w14a", true)] {
            assert_eq!(suits(game), fits, "{game}");
        }
        let root = tempfile::tempdir().unwrap();
        std::fs::create_dir(root.path().join("profiles")).unwrap();
        let p = crate::profiles::new_profile("Old QA", "1.7.10", "forge", "10.13.4.1614-1.7.10").unwrap();
        crate::profiles::commit(root.path(), tempfile::tempdir_in(root.path()).unwrap(), &p).unwrap();
        let home = crate::profiles::profile_dir(root.path(), &p.id).unwrap();
        let mods = home.join(".minecraft/mods");
        // The copy an earlier launcher has left there goes away, and the player's own mod stays.
        write_bytes(&mods.join("CustomSkinLoader-15.1.jar"), CSL).unwrap();
        let png = STANDARD.encode(include_bytes!("../../ui/art/guest.png"));
        let look = GameLook { texture: format!("data:image/png;base64,{png}"), model: "classic".into(), cape: None };
        equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
        assert_eq!(std::fs::read_dir(&mods).unwrap().count(), 0);
        assert!(!home.join(".minecraft/CustomSkinLoader").exists());
        std::fs::write(mods.join("CustomSkinLoader_1.7.10-14.6a.jar"), b"own").unwrap();
        equip(root.path(), &p, "ForumQA", Some(&look)).unwrap();
        assert_eq!(std::fs::read_dir(&mods).unwrap().count(), 1);
        assert!(home.join(".minecraft/CustomSkinLoader/ForumSkin/ForumQA.png").is_file());
        assert!(never_ran(&home));
        std::fs::create_dir(home.join(".minecraft/CustomSkinLoader/Core")).unwrap();
        assert!(!never_ran(&home));
    }
}
