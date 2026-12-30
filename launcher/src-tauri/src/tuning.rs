// The client hub's own changes to a profile: game settings in options.txt, mods
// switched off without deleting them (the ".disabled" name other launchers use
// too) and the shader pack Iris loads. Nothing else in the profile is touched.
use crate::{
    appearance::write_bytes,
    net::{error, Result},
    profiles::{self, root},
    safepath::{safe_child, safe_file_name, safe_join},
    AppState, Failure,
};
use serde::Serialize;
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, State};

#[derive(Clone, Copy)]
enum Rule {
    Int(i64, i64),
    Float(f64, f64),
    Bool,
    Clouds,
    Preset,
}

// The lines of options.txt the hub may set, with the values the game accepts.
// The forum checks configs against the same list (gameOptions).
const OPTIONS: &[(&str, Rule)] = &[
    ("renderDistance", Rule::Int(2, 32)),
    ("simulationDistance", Rule::Int(5, 32)),
    ("maxFps", Rule::Int(10, 260)),
    ("enableVsync", Rule::Bool),
    ("graphicsMode", Rule::Int(0, 2)),
    ("particles", Rule::Int(0, 2)),
    ("renderClouds", Rule::Clouds),
    ("entityShadows", Rule::Bool),
    ("entityDistanceScaling", Rule::Float(0.5, 5.0)),
    ("biomeBlendRadius", Rule::Int(0, 7)),
    ("fov", Rule::Float(-1.0, 1.0)),
    ("gamma", Rule::Float(0.0, 1.0)),
    ("fovEffectScale", Rule::Float(0.0, 1.0)),
    ("screenEffectScale", Rule::Float(0.0, 1.0)),
    ("damageTiltStrength", Rule::Float(0.0, 1.0)),
    ("menuBackgroundBlurriness", Rule::Int(0, 10)),
    ("bobView", Rule::Bool),
    ("hideLightningFlashes", Rule::Bool),
    ("mipmapLevels", Rule::Int(0, 4)),
    ("cutoutLeaves", Rule::Bool),
    ("weatherRadius", Rule::Int(3, 10)),
    ("vignette", Rule::Bool),
    ("improvedTransparency", Rule::Bool),
    (PRESET, Rule::Preset),
];
/// From this version of its data (1.21.11) the game keeps «Графика» as several settings and no longer
/// reads the one of before. These are the values its own conversion gives them for fast, fancy and
/// fabulous; an older file is converted by the game itself.
const SPLIT: u32 = 4651;
const GRAPHICS: &str = "graphicsMode";
const PARTS: [(&str, [&str; 3]); 4] = [
    ("cutoutLeaves", ["false", "true", "true"]),
    ("weatherRadius", ["5", "10", "10"]),
    ("vignette", ["false", "true", "true"]),
    ("improvedTransparency", ["false", "false", "true"]),
];
/// The set of settings chosen as a whole, and what belongs to it besides the parts of the graphics:
/// one of them set apart makes the choice the player's own.
const PRESET: &str = "graphicsPreset";
const OF_PRESET: [&str; 10] = [GRAPHICS, "renderDistance", "simulationDistance", "particles", "renderClouds", "entityShadows", "entityDistanceScaling", "biomeBlendRadius", "menuBackgroundBlurriness", "mipmapLevels"];
// Older games stored the menu blur as a fraction; a file without a version line
// would have it converted as one, so it is only set in files the game wrote.
const NEEDS_VERSION: &str = "menuBackgroundBlurriness";
const LIMIT: u64 = 1024 * 1024;

fn rule(key: &str) -> Option<Rule> {
    OPTIONS.iter().find(|(k, _)| *k == key).map(|(_, r)| *r)
}

// The value as options.txt holds it, or None when the game would not take it.
fn file_value(key: &str, value: &str) -> Option<String> {
    if value.is_empty() || value.len() > 8 {
        return None;
    }
    match rule(key)? {
        Rule::Bool => matches!(value, "true" | "false").then(|| value.to_string()),
        Rule::Clouds => matches!(value, "true" | "fast" | "false").then(|| format!("\"{value}\"")),
        Rule::Preset => matches!(value, "fast" | "fancy" | "fabulous" | "custom").then(|| format!("\"{value}\"")),
        Rule::Int(lo, hi) => value
            .parse::<i64>()
            .ok()
            .filter(|n| (lo..=hi).contains(n))
            .map(|n| n.to_string()),
        Rule::Float(lo, hi) => value
            .parse::<f64>()
            .ok()
            .filter(|f| f.is_finite() && *f >= lo && *f <= hi)
            .map(|f| format!("{f:?}")),
    }
}

fn is_split(text: &str) -> bool {
    text.lines().find_map(|l| l.strip_prefix("version:")?.trim().parse::<u32>().ok()).is_some_and(|version| version >= SPLIT)
}

// The interface sees plain values: the clouds lose the quotes the file keeps, and the graphics are
// one setting whatever the version of the game.
fn read_options(text: &str) -> BTreeMap<String, String> {
    let mut out = BTreeMap::new();
    for line in text.lines() {
        let Some((key, raw)) = line.split_once(':') else {
            continue;
        };
        let value = match rule(key) {
            Some(Rule::Clouds | Rule::Preset) => raw.trim().trim_matches('"'),
            Some(_) => raw.trim(),
            None => continue,
        };
        if file_value(key, value).is_some() {
            out.insert(key.to_string(), value.to_string());
        }
    }
    if is_split(text) {
        let is = |key: &str, value: &str| out.get(key).is_some_and(|v| v == value);
        let mode = if is("improvedTransparency", "true") { "2" } else if is("cutoutLeaves", "false") { "0" } else { "1" };
        out.insert(GRAPHICS.to_owned(), mode.to_owned());
    }
    out
}

// Sets the given lines and keeps every other line as the game wrote it.
fn set_options(text: &str, values: &BTreeMap<String, String>) -> Result<String> {
    let versioned = text.lines().any(|l| l.starts_with("version:"));
    let mut values = values.clone();
    if is_split(text) {
        if values.keys().any(|key| OF_PRESET.contains(&key.as_str()) || PARTS.iter().any(|(part, _)| part == key)) {
            values.entry(PRESET.to_owned()).or_insert_with(|| "custom".to_owned());
        }
        if let Some(mode) = values.remove(GRAPHICS) {
            let mode = mode.parse::<usize>().ok().filter(|n| *n < 3).ok_or_else(|| format!("Недопустимая настройка игры: {GRAPHICS}"))?;
            for (part, of) in PARTS {
                values.entry(part.to_owned()).or_insert_with(|| of[mode].to_owned());
            }
        }
    }
    let mut wanted = BTreeMap::new();
    for (key, value) in &values {
        let line = file_value(key, value)
            .ok_or_else(|| format!("Недопустимая настройка игры: {key}"))?;
        if key != NEEDS_VERSION || versioned {
            wanted.insert(key.as_str(), line);
        }
    }
    let mut seen = BTreeSet::new();
    let mut lines = Vec::new();
    for line in text.lines() {
        match line.split_once(':').and_then(|(k, _)| wanted.get_key_value(k)) {
            Some((key, value)) => {
                seen.insert(*key);
                lines.push(format!("{key}:{value}"));
            }
            None => lines.push(line.to_string()),
        }
    }
    for (key, value) in &wanted {
        if !seen.contains(key) {
            lines.push(format!("{key}:{value}"));
        }
    }
    Ok(lines.join("\n") + "\n")
}

fn read_small(path: &Path) -> Result<String> {
    match fs::metadata(path) {
        Ok(meta) if meta.len() > LIMIT => Err("Слишком большой файл настроек игры".into()),
        Ok(_) => Ok(String::from_utf8_lossy(&fs::read(path).map_err(error)?).into_owned()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(e) => Err(error(e)),
    }
}

fn game_dir(app: &AppHandle, profile: &str) -> Result<PathBuf> {
    let root = root(app)?;
    let selected = profiles::read(&root, profile)?;
    Ok(profiles::profile_dir(&root, &selected.id)?.join(".minecraft"))
}

// Without values it reads the settings; with values it writes them and answers
// with what the file now holds, so the interface sees what was skipped.
#[tauri::command]
pub fn game_options(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    values: Option<BTreeMap<String, String>>,
) -> Result<BTreeMap<String, String>> {
    let path = safe_join(&game_dir(&app, &profile)?, "options.txt")?;
    let Some(values) = values else {
        return Ok(read_options(&read_small(&path)?));
    };
    if values.len() > OPTIONS.len() {
        return Err("Слишком много настроек".into());
    }
    let _job = state.work_on(&profile)?;
    let text = set_options(&read_small(&path)?, &values)?;
    write_bytes(&path, text.as_bytes())?;
    Ok(read_options(&text))
}

#[derive(Serialize, Debug, PartialEq)]
pub struct GameFile {
    folder: &'static str,
    file: String,
    enabled: bool,
    size: u64,
    /// For a resource pack: whether the game loads it, by its own list in options.txt.
    #[serde(skip_serializing_if = "Option::is_none")]
    selected: Option<bool>,
    /// Why the launcher has switched the mod off, when it was the launcher.
    #[serde(skip_serializing_if = "Option::is_none")]
    why: Option<String>,
    #[serde(flatten, skip_serializing_if = "Option::is_none")]
    origin: Option<profiles::Origin>,
}

// The resource packs from the profile's folder the game loads, as options.txt names them.
fn selected_packs(game: &Path) -> BTreeSet<String> {
    let text = safe_join(game, "options.txt").ok().and_then(|p| read_small(&p).ok()).unwrap_or_default();
    text.lines()
        .find_map(|l| l.strip_prefix("resourcePacks:"))
        .and_then(|list| serde_json::from_str::<Vec<String>>(list).ok())
        .unwrap_or_default()
        .into_iter()
        .filter_map(|p| p.strip_prefix("file/").map(str::to_owned))
        .collect()
}

fn list_files(game: &Path) -> Result<Vec<GameFile>> {
    let mut out = Vec::new();
    let selected = selected_packs(game);
    for (folder, ext) in [("mods", ".jar"), ("shaderpacks", ".zip"), ("resourcepacks", ".zip")] {
        let entries = match fs::read_dir(game.join(folder)) {
            Ok(entries) => entries,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => continue,
            Err(e) => return Err(error(e)),
        };
        for entry in entries.take(4000) {
            let entry = entry.map_err(error)?;
            if !entry.file_type().map_err(error)?.is_file() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            let (file, enabled) = match name.strip_suffix(".disabled") {
                Some(base) => (base.to_string(), false),
                None => (name, true),
            };
            if file.to_ascii_lowercase().ends_with(ext) {
                let size = entry.metadata().map_or(0, |m| m.len());
                let chosen = (folder == "resourcepacks").then(|| enabled && selected.contains(&file));
                out.push(GameFile { folder, file, enabled, size, selected: chosen, why: None, origin: None });
            }
        }
    }
    out.sort_by(|a, b| (a.folder, &a.file, a.enabled).cmp(&(b.folder, &b.file, b.enabled)));
    Ok(out)
}

// The mods and shader packs in a profile, switched on or off.
#[tauri::command]
pub fn profile_files(app: AppHandle, profile: String) -> Result<Vec<GameFile>> {
    let game = game_dir(&app, &profile)?;
    let mut files = list_files(&game)?;
    let origins = game.parent().map(profiles::origins).unwrap_or_default();
    let reasons = game.parent().map(crate::remedy::reasons).unwrap_or_default();
    for f in &mut files {
        if f.folder == "mods" && !f.enabled {
            f.why = reasons.iter().rev().find(|off| off.file == f.file).map(|off| off.why.clone());
        }
        f.origin = origins.get(&format!("{}/{}", f.folder, f.file)).cloned();
    }
    Ok(files)
}

fn switch_mod(game: &Path, file: &str, enabled: bool) -> Result<()> {
    let name = safe_file_name(file)?;
    if !name.to_ascii_lowercase().ends_with(".jar") {
        return Err("Переключать можно только моды".into());
    }
    let mods = game.join("mods");
    let on = safe_child(&mods, &name)?;
    let off = safe_child(&mods, &format!("{name}.disabled"))?;
    let (from, to) = if enabled { (off, on) } else { (on, off) };
    if !from.is_file() {
        return if to.is_file() {
            Ok(())
        } else {
            Err("Мода нет в профиле".into())
        };
    }
    if to.exists() {
        return Err("В профиле уже есть файл с таким именем".into());
    }
    fs::rename(from, to).map_err(error)
}

// Turns a mod off by renaming it to .disabled, which the game skips, and back on.
#[tauri::command]
pub fn toggle_mod(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    file: String,
    enabled: bool,
) -> Result<(), Failure> {
    let game = game_dir(&app, &profile)?;
    let _job = state.work_on(&profile)?;
    Ok(switch_mod(&game, &file, enabled)?)
}

// Java properties files are Latin-1: anything else travels as \u escapes.
fn property_value(value: &str) -> String {
    let mut out = String::new();
    for c in value.chars() {
        match c {
            '\\' => out.push_str("\\\\"),
            ' '..='~' => out.push(c),
            _ => {
                let mut units = [0u16; 2];
                for unit in c.encode_utf16(&mut units) {
                    out.push_str(&format!("\\u{unit:04x}"));
                }
            }
        }
    }
    out
}

fn set_properties(text: &str, values: &[(&str, String)]) -> String {
    let mut seen = BTreeSet::new();
    let mut lines = Vec::new();
    for line in text.lines() {
        let key = line.split(['=', ':']).next().unwrap_or_default().trim();
        match values.iter().find(|(k, _)| *k == key) {
            Some((k, v)) => {
                seen.insert(*k);
                lines.push(format!("{k}={v}"));
            }
            None => lines.push(line.to_string()),
        }
    }
    for (k, v) in values {
        if !seen.contains(k) {
            lines.push(format!("{k}={v}"));
        }
    }
    lines.join("\n") + "\n"
}

fn choose_shader(game: &Path, pack: &str) -> Result<()> {
    let values = if pack.is_empty() {
        vec![("enableShaders", "false".to_string())]
    } else {
        let name = safe_file_name(pack)?;
        if !name.to_ascii_lowercase().ends_with(".zip")
            || !safe_child(&game.join("shaderpacks"), &name)?.is_file()
        {
            return Err("Шейдер-пака нет в профиле".into());
        }
        vec![
            ("shaderPack", property_value(&name)),
            ("enableShaders", "true".to_string()),
        ]
    };
    let path = safe_join(game, "config/iris.properties")?;
    let text = set_properties(&read_small(&path)?, &values);
    write_bytes(&path, text.as_bytes())
}

// Turns a resource pack of the profile on or off in the game's own list; the file
// stays in the profile either way.
#[tauri::command]
pub fn use_pack(app: AppHandle, state: State<'_, AppState>, profile: String, file: String, on: bool) -> Result<(), Failure> {
    let game = game_dir(&app, &profile)?;
    let _job = state.work_on(&profile)?;
    Ok(choose_pack(&game, &file, on)?)
}

fn choose_pack(game: &Path, file: &str, on: bool) -> Result<()> {
    let name = safe_file_name(file)?;
    if !name.to_ascii_lowercase().ends_with(".zip") {
        return Err("Включать можно только ресурспаки .zip".into());
    }
    if on && !safe_child(&game.join("resourcepacks"), &name)?.is_file() {
        return Err("Ресурспака нет в профиле".into());
    }
    crate::visuals::list_pack(game, &name, on)
}

// Iris loads the pack named in config/iris.properties; an empty name turns
// shaders off and keeps the pack in the profile.
#[tauri::command]
pub fn use_shader(
    app: AppHandle,
    state: State<'_, AppState>,
    profile: String,
    pack: String,
) -> Result<(), Failure> {
    let game = game_dir(&app, &profile)?;
    let _job = state.work_on(&profile)?;
    Ok(choose_shader(&game, &pack)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn values(pairs: &[(&str, &str)]) -> BTreeMap<String, String> {
        pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    /// The lines are those a 1.21.11 has written.
    #[test]
    fn the_graphics_are_one_setting_in_every_version() {
        let new = "version:4671\nao:true\ncutoutLeaves:true\ngraphicsPreset:\"fancy\"\nimprovedTransparency:false\nrenderDistance:12\nweatherRadius:10\nvignette:true\n";
        assert_eq!(read_options(new)["graphicsMode"], "1");
        let fast = set_options(new, &values(&[("graphicsMode", "0")])).unwrap();
        assert_eq!(fast, "version:4671\nao:true\ncutoutLeaves:false\ngraphicsPreset:\"custom\"\nimprovedTransparency:false\nrenderDistance:12\nweatherRadius:5\nvignette:false\n");
        assert_eq!(read_options(&fast)["graphicsMode"], "0");
        assert_eq!(read_options(&set_options(new, &values(&[("graphicsMode", "2")])).unwrap())["graphicsMode"], "2");
        // Given back part by part, the file is what it was.
        let was = values(&[("graphicsMode", "1"), ("cutoutLeaves", "true"), ("weatherRadius", "10"), ("vignette", "true"), ("improvedTransparency", "false"), ("graphicsPreset", "fancy")]);
        assert_eq!(set_options(&fast, &was).unwrap(), new);
        // What the set of the game holds is no longer that set when it is changed apart.
        assert!(set_options(new, &values(&[("renderDistance", "6")])).unwrap().contains("graphicsPreset:\"custom\"\n"));
        assert!(set_options(new, &values(&[("fov", "0.5")])).unwrap().contains("graphicsPreset:\"fancy\"\n"));
        // An older file and one the game has not written yet go to the game with the setting of before.
        for old in ["version:3955\ngraphicsMode:1\n", "", "version:4650\n"] {
            let text = set_options(old, &values(&[("graphicsMode", "0")])).unwrap();
            assert!(text.contains("graphicsMode:0\n") && !text.contains("cutoutLeaves"), "{text}");
            assert_eq!(read_options(&text)["graphicsMode"], "0");
        }
        assert!(set_options(new, &values(&[("graphicsMode", "3")])).is_err() && set_options(new, &values(&[("graphicsPreset", "best")])).is_err());
    }

    #[test]
    fn options_keep_the_players_other_lines() {
        let game = "version:3955\r\nrenderDistance:12\r\nrenderClouds:\"true\"\r\nlang:ru_ru\r\nkey_key.attack:key.mouse.left\r\nmenuBackgroundBlurriness:5\r\n";
        let out = set_options(
            game,
            &values(&[
                ("renderDistance", "6"),
                ("renderClouds", "fast"),
                ("fov", "0.25"),
                ("gamma", "1"),
                ("menuBackgroundBlurriness", "0"),
            ]),
        )
        .unwrap();
        assert_eq!(
            out,
            "version:3955\nrenderDistance:6\nrenderClouds:\"fast\"\nlang:ru_ru\nkey_key.attack:key.mouse.left\nmenuBackgroundBlurriness:0\nfov:0.25\ngamma:1.0\n"
        );
        assert_eq!(
            read_options(&out),
            values(&[
                ("renderDistance", "6"),
                ("renderClouds", "fast"),
                ("menuBackgroundBlurriness", "0"),
                ("fov", "0.25"),
                ("gamma", "1.0"),
            ])
        );
    }

    #[test]
    fn options_refuse_values_the_game_would_reset() {
        for (k, v) in [
            ("renderDistance", "64"),
            ("renderDistance", "8.5"),
            ("gamma", "2"),
            ("gamma", "NaN"),
            ("fov", "inf"),
            ("renderClouds", "\"fast\""),
            ("enableVsync", "1"),
            ("lang", "en_us"),
            ("resourcePacks", "[]"),
            ("maxFps", ""),
        ] {
            assert!(set_options("", &values(&[(k, v)])).is_err(), "{k}={v}");
        }
        // Lines the game wrote with a bad value are not reported as settings.
        assert_eq!(
            read_options("renderDistance:99\ngamma:x\nfov:0.5\n"),
            values(&[("fov", "0.5")])
        );
    }

    #[test]
    fn new_options_file_leaves_out_the_menu_blur() {
        let out = set_options(
            "",
            &values(&[("menuBackgroundBlurriness", "3"), ("particles", "2")]),
        )
        .unwrap();
        assert_eq!(out, "particles:2\n");
    }

    #[test]
    fn mods_switch_off_and_back_without_losing_the_file() {
        let tmp = tempfile::tempdir().unwrap();
        let game = tmp.path();
        fs::create_dir_all(game.join("mods")).unwrap();
        fs::create_dir_all(game.join("shaderpacks")).unwrap();
        fs::write(game.join("mods/sodium.jar"), b"jar").unwrap();
        fs::write(game.join("mods/readme.txt"), b"txt").unwrap();
        fs::write(game.join("shaderpacks/Complementary.zip"), b"zip").unwrap();
        switch_mod(game, "sodium.jar", false).unwrap();
        assert!(game.join("mods/sodium.jar.disabled").is_file());
        assert!(!game.join("mods/sodium.jar").exists());
        switch_mod(game, "sodium.jar", false).unwrap();
        assert_eq!(
            list_files(game).unwrap(),
            vec![
                GameFile {
                    folder: "mods",
                    file: "sodium.jar".into(),
                    enabled: false,
                    size: 3,
                    selected: None,
                    why: None,
                    origin: None,
                },
                GameFile {
                    folder: "shaderpacks",
                    file: "Complementary.zip".into(),
                    enabled: true,
                    size: 3,
                    selected: None,
                    why: None,
                    origin: None,
                },
            ]
        );
        switch_mod(game, "sodium.jar", true).unwrap();
        assert_eq!(fs::read(game.join("mods/sodium.jar")).unwrap(), b"jar");
        for bad in ["../sodium.jar", "readme.txt", "missing.jar", "mods/sodium.jar"] {
            assert!(switch_mod(game, bad, false).is_err(), "{bad}");
        }
        // Both names present: the switch refuses rather than overwrite either file.
        fs::write(game.join("mods/sodium.jar.disabled"), b"old").unwrap();
        assert!(switch_mod(game, "sodium.jar", false).is_err());
        assert_eq!(fs::read(game.join("mods/sodium.jar.disabled")).unwrap(), b"old");
    }

    #[test]
    fn packs_turn_on_in_the_games_list() {
        let tmp = tempfile::tempdir().unwrap();
        let game = tmp.path();
        fs::create_dir_all(game.join("resourcepacks")).unwrap();
        fs::write(game.join("resourcepacks/Vanilla 8x.zip"), b"zip").unwrap();
        fs::write(game.join("resourcepacks/Faithful.zip"), b"zip").unwrap();
        fs::write(game.join("options.txt"), "version:3955\nresourcePacks:[\"vanilla\",\"file/Faithful.zip\"]\nmipmapLevels:4\n").unwrap();
        let chosen = |game: &Path| list_files(game).unwrap().into_iter().map(|f| (f.file, f.selected)).collect::<Vec<_>>();
        assert_eq!(chosen(game), vec![("Faithful.zip".into(), Some(true)), ("Vanilla 8x.zip".into(), Some(false))]);
        choose_pack(game, "Vanilla 8x.zip", true).unwrap();
        assert_eq!(chosen(game), vec![("Faithful.zip".into(), Some(true)), ("Vanilla 8x.zip".into(), Some(true))]);
        assert_eq!(
            fs::read_to_string(game.join("options.txt")).unwrap(),
            "version:3955\nresourcePacks:[\"vanilla\",\"file/Faithful.zip\",\"file/Vanilla 8x.zip\"]\nmipmapLevels:4\n"
        );
        choose_pack(game, "Vanilla 8x.zip", false).unwrap();
        assert_eq!(chosen(game)[1], ("Vanilla 8x.zip".into(), Some(false)));
        assert!(game.join("resourcepacks/Vanilla 8x.zip").is_file());
        for bad in ["../Faithful.zip", "missing.zip", "options.txt"] {
            assert!(choose_pack(game, bad, true).is_err(), "{bad}");
        }
        // The textures' mip levels are a setting the hub may change.
        let out = set_options(&fs::read_to_string(game.join("options.txt")).unwrap(), &values(&[("mipmapLevels", "0")])).unwrap();
        assert!(out.contains("mipmapLevels:0\n"), "{out}");
        assert!(set_options("", &values(&[("mipmapLevels", "5")])).is_err());
    }

    #[test]
    fn shader_choice_keeps_irises_other_settings() {
        let tmp = tempfile::tempdir().unwrap();
        let game = tmp.path();
        fs::create_dir_all(game.join("shaderpacks")).unwrap();
        fs::create_dir_all(game.join("config")).unwrap();
        fs::write(
            game.join("shaderpacks/Complementary Reimagined r5.zip"),
            b"zip",
        )
        .unwrap();
        fs::write(
            game.join("config/iris.properties"),
            "#Iris\nmaxShadowRenderDistance=32\nenableShaders=false\n",
        )
        .unwrap();
        choose_shader(game, "Complementary Reimagined r5.zip").unwrap();
        assert_eq!(
            fs::read_to_string(game.join("config/iris.properties")).unwrap(),
            "#Iris\nmaxShadowRenderDistance=32\nenableShaders=true\nshaderPack=Complementary Reimagined r5.zip\n"
        );
        choose_shader(game, "").unwrap();
        let props = fs::read_to_string(game.join("config/iris.properties")).unwrap();
        assert!(props.contains("enableShaders=false\nshaderPack=Complementary"));
        assert!(choose_shader(game, "missing.zip").is_err());
        assert!(choose_shader(game, "../config/iris.properties").is_err());
        assert_eq!(
            property_value("Звёзды\\x.zip"),
            "\\u0417\\u0432\\u0451\\u0437\\u0434\\u044b\\\\x.zip"
        );
    }
}
