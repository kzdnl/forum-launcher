//! The library of films: what the camera has written, what the player has put together, the
//! player's own files that went into a film, and the plans of the editor.
//!
//! The pages of the launcher never say a path. A film is named by its name in the folder, and a
//! file the player has chosen by the number it got then.

use std::collections::{BTreeMap, HashMap};
use std::fs::{self, File, OpenOptions};
use std::io;
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};
#[cfg(any(windows, test))]
use std::time::SystemTime;
use std::time::{Duration, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::ipc::{InvokeBody, Request, Response};
#[cfg(desktop)]
use tauri::Emitter;
use tauri::{AppHandle, Manager, State};

use super::mp4::{self, Look};
use crate::net::{error, Result};
use crate::profiles::{random_id, root, write_json};
use crate::safepath::storable_name;
use crate::storage::free_space;

/// The folder of films among the videos of the player.
const FOLDER: &str = "mcDev";
/// The same before 2.1.0: what the player has filmed stays there and is found there.
const FORMER: &str = "Forum Minecraft";
/// A file of the player's own is named so, with its number.
const OWN: &str = "own:";
/// Words said into the microphone for a film; the launcher keeps them itself.
const VOICE: &str = "voice:";
/// Music from the site (tunes.rs).
const MUSIC: &str = "music:";
/// Files a phone has lent us are copied into this folder: Android gives them for a while only.
const LENT: &str = "lent";
/// A film that is being put together; it gets its name when it is whole.
const PART: &str = ".mcdev-part";
/// No page asks for more at once.
const MOST: u32 = 16 << 20;
/// An encoder that has brought the camera down gets another chance after so long: drivers are mended.
#[cfg(windows)]
const SULK: u64 = 14 * 86_400;

/// What the launcher keeps about films, in its own folder.
#[derive(Clone, Default, Deserialize, Serialize)]
#[serde(default)]
struct Kept {
    /// Where films go, when the player has chosen another folder.
    folder: Option<PathBuf>,
    /// The microphone, as Windows calls it.
    voice: Option<String>,
    /// Encoders that brought the camera down, and when.
    skip: BTreeMap<String, u64>,
    own: BTreeMap<String, PathBuf>,
}

/// A film as the pages see it.
#[derive(Debug, Serialize)]
struct Film {
    name: String,
    size: u64,
    /// When it was written last, in milliseconds.
    at: u64,
    seconds: f64,
    w: u32,
    h: u32,
    sounds: u32,
    note: Value,
}

#[cfg(windows)]
fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

fn held<T>(lock: &Mutex<T>) -> MutexGuard<'_, T> {
    lock.lock().unwrap_or_else(|e| e.into_inner())
}

/// Files that are read bit by bit stay open between two pieces.
static OPEN: Mutex<Vec<(PathBuf, Arc<File>)>> = Mutex::new(Vec::new());
/// Files the player has let fall onto the window, until a page asks for them.
static FALLEN: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());
/// Films that are being put together, by their numbers.
static MAKING: Mutex<BTreeMap<String, Making>> = Mutex::new(BTreeMap::new());
static KEPT: Mutex<()> = Mutex::new(());
/// What is known of a file until it changes.
type Seen = HashMap<PathBuf, (u64, u64, Option<Look>)>;
static SEEN: Mutex<Option<Seen>> = Mutex::new(None);

struct Making {
    file: Arc<File>,
    part: PathBuf,
    title: String,
    /// The end of its name: a film, a picture of it, or words for it.
    kind: &'static str,
}

pub struct Shelf {
    root: PathBuf,
    /// The folder of videos of this player.
    videos: PathBuf,
}

/// Only a name, and no way to anywhere else.
fn plain(name: &str) -> bool {
    let mut parts = Path::new(name).components();
    matches!((parts.next(), parts.next()), (Some(Component::Normal(_)), None)) && !name.contains(['/', '\\', ':'])
}

fn is_film(path: &Path) -> bool {
    path.extension().is_some_and(|e| e.eq_ignore_ascii_case("mp4"))
}

/// What the player calls a film, as the name of a file: no marks a file may not have.
fn title(text: &str) -> String {
    let clean: String = text.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c }).collect();
    let clean: String = clean.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(80).collect();
    match clean.trim_matches([' ', '.']) {
        "" => "Ролик".into(),
        clean => storable_name(clean),
    }
}

/// The first name that is free: «Ролик.mp4», «Ролик (2).mp4».
fn free_name(folder: &Path, title: &str, kind: &str) -> PathBuf {
    (1..).map(|n| folder.join(if n == 1 { format!("{title}.{kind}") } else { format!("{title} ({n}).{kind}") })).find(|p| !p.exists()).unwrap()
}

fn is_id(id: &str) -> bool {
    id.len() == 32 && id.bytes().all(|c| c.is_ascii_hexdigit())
}

fn written(meta: &fs::Metadata) -> u64 {
    meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64)
}

#[cfg(windows)]
fn read_at(file: &File, into: &mut [u8], at: u64) -> io::Result<usize> {
    std::os::windows::fs::FileExt::seek_read(file, into, at)
}
#[cfg(windows)]
fn write_at(file: &File, from: &[u8], at: u64) -> io::Result<usize> {
    std::os::windows::fs::FileExt::seek_write(file, from, at)
}
#[cfg(unix)]
use std::os::unix::fs::FileExt;
#[cfg(unix)]
fn read_at(file: &File, into: &mut [u8], at: u64) -> io::Result<usize> {
    file.read_at(into, at)
}
#[cfg(unix)]
fn write_at(file: &File, from: &[u8], at: u64) -> io::Result<usize> {
    file.write_at(from, at)
}

impl Shelf {
    pub fn of(app: &AppHandle) -> Result<Self> {
        let root = root(app)?;
        // A phone keeps films with the launcher, in the folder it may share from; from there they go to the gallery.
        let videos = if cfg!(target_os = "android") { root.join("files") } else { app.path().video_dir().unwrap_or_else(|_| root.join("films")) };
        Ok(Self { root, videos })
    }

    fn kept(&self) -> Kept {
        fs::read(self.root.join("films.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
    }

    fn change<T>(&self, with: impl FnOnce(&mut Kept) -> T) -> Result<T> {
        let _one = held(&KEPT);
        let mut kept = self.kept();
        let out = with(&mut kept);
        write_json(&self.root.join("films.json"), &kept).map_err(|e| e.message)?;
        Ok(out)
    }

    /// Where a film may lie: the folder of the player's choice, the usual one, and the launcher's
    /// own, which is taken when Windows guards the others from programs.
    fn folders(&self) -> Vec<PathBuf> {
        let former = Some(self.videos.join(FORMER)).filter(|old| old.is_dir());
        let mut all: Vec<PathBuf> = self.kept().folder.into_iter().chain([self.videos.join(FOLDER)]).chain(former).chain([self.root.join("films")]).collect();
        let mut seen = Vec::new();
        all.retain(|p| !seen.contains(p) && {
            seen.push(p.clone());
            true
        });
        all
    }

    /// The folder new films go to: the first that lets us write.
    pub fn place(&self) -> PathBuf {
        let all = self.folders();
        let writes = |p: &&PathBuf| fs::create_dir_all(p).is_ok() && tempfile::tempfile_in(p).is_ok();
        all.iter().find(writes).unwrap_or(&all[0]).clone()
    }

    pub fn find(&self, name: &str) -> Result<PathBuf> {
        let found = if let Some(id) = name.strip_prefix(OWN) {
            self.kept().own.remove(id)
        } else if let Some(id) = name.strip_prefix(VOICE) {
            is_id(id).then(|| self.voices().join(format!("{id}.wav")))
        } else if let Some(slug) = name.strip_prefix(MUSIC) {
            super::tunes::file(&self.root, slug)
        } else if plain(name) && is_film(Path::new(name)) {
            self.folders().into_iter().map(|f| f.join(name)).find(|p| p.is_file())
        } else {
            None
        };
        found.filter(|p| p.is_file()).ok_or_else(|| "Файл не найден: его перенесли, переименовали или удалили".into())
    }

    fn voices(&self) -> PathBuf {
        self.root.join("voices")
    }

    /// Words no plan speaks of any more go away, and so do copies of files a phone has lent. Those
    /// of today may belong to a plan that is open.
    fn tidy(&self) {
        let old = |p: &Path| fs::metadata(p).and_then(|m| m.modified()).is_ok_and(|t| t.elapsed().is_ok_and(|e| e > Duration::from_secs(86_400)));
        let olds: Vec<PathBuf> = [self.voices(), self.root.join(LENT)].iter().flat_map(|f| fs::read_dir(f).into_iter().flatten().flatten()).map(|f| f.path()).filter(|p| old(p)).collect();
        if olds.is_empty() {
            return;
        }
        let plans: Vec<String> = fs::read_dir(self.root.join("cuts")).into_iter().flatten().flatten().filter_map(|f| fs::read_to_string(f.path()).ok()).collect();
        let own = self.kept().own;
        let mut gone = Vec::new();
        for path in olds {
            // A copy is known by its number, words said for a film by their name.
            let lent = own.iter().find(|(_, p)| **p == path).map(|(id, _)| id.as_str());
            if !lent.or(path.file_stem().and_then(|s| s.to_str())).is_some_and(|id| plans.iter().any(|p| p.contains(id))) {
                forget(&path);
                let _ = fs::remove_file(&path);
                gone.extend(lent.map(str::to_owned));
            }
        }
        if !gone.is_empty() {
            let _ = self.change(|k| k.own.retain(|id, _| !gone.contains(id)));
        }
    }

    /// Files of the player's own get numbers, by which the pages know them.
    fn take(&self, files: Vec<PathBuf>) -> Result<Vec<Value>> {
        self.change(|k| {
            files
                .into_iter()
                .filter(|path| path.is_file())
                .map(|path| {
                    let known = k.own.iter().find(|(_, p)| **p == path).map(|(id, _)| id.clone());
                    let id = known.unwrap_or_else(|| random_id()[..12].to_owned());
                    let about = json!({ "name": format!("{OWN}{id}"), "title": path.file_name().map(|n| n.to_string_lossy()), "size": fs::metadata(&path).map_or(0, |m| m.len()) });
                    k.own.insert(id, path);
                    about
                })
                .collect()
        })
    }

    fn films(&self) -> Vec<Film> {
        let mut out: Vec<Film> = Vec::new();
        let mut there = Vec::new();
        for file in self.folders().iter().flat_map(|f| fs::read_dir(f).into_iter().flatten().flatten()) {
            let (path, Ok(meta)) = (file.path(), file.metadata()) else { continue };
            let Some(name) = path.file_name().and_then(|n| n.to_str()).filter(|_| meta.is_file()).map(str::to_owned) else { continue };
            if name.ends_with(PART) || name.ends_with(".forum-part") {
                // Left by a launcher that was closed in the middle.
                if !held(&MAKING).values().any(|m| m.part == path) && meta.modified().is_ok_and(|t| t.elapsed().is_ok_and(|e| e > Duration::from_secs(3600))) {
                    let _ = fs::remove_file(&path);
                }
                continue;
            }
            // Two folders may hold films of one name: the first is the one that is found.
            if !is_film(&path) || out.iter().any(|f| f.name == name) {
                continue;
            }
            let (size, at) = (meta.len(), written(&meta));
            let known = held(&SEEN).get_or_insert_default().get(&path).filter(|s| (s.0, s.1) == (size, at)).map(|s| s.2.clone());
            let look = known.unwrap_or_else(|| {
                let look = File::open(&path).and_then(mp4::look).ok().flatten();
                held(&SEEN).get_or_insert_default().insert(path.clone(), (size, at, look.clone()));
                look
            });
            there.push(path);
            let Some(look) = look else { continue };
            let note = look.note.and_then(|n| serde_json::from_slice(&n).ok()).unwrap_or(Value::Null);
            out.push(Film { name, size, at, seconds: look.seconds, w: look.w, h: look.h, sounds: look.sounds, note });
        }
        held(&SEEN).get_or_insert_default().retain(|p, _| there.contains(p));
        out.sort_by_key(|f| std::cmp::Reverse(f.at));
        out
    }

    fn read(&self, name: &str, at: u64, long: u32) -> Result<Vec<u8>> {
        let path = self.find(name)?;
        let known = held(&OPEN).iter().find(|(p, _)| *p == path).map(|(_, f)| f.clone());
        let file = match known {
            Some(file) => file,
            None => {
                let file = Arc::new(File::open(&path).map_err(error)?);
                let mut open = held(&OPEN);
                if open.len() >= 12 {
                    open.remove(0);
                }
                open.push((path, file.clone()));
                file
            }
        };
        let mut out = vec![0; long.min(MOST) as usize];
        let mut got = 0;
        while got < out.len() {
            match read_at(&file, &mut out[got..], at + got as u64) {
                Ok(0) => break,
                Ok(n) => got += n,
                Err(e) if e.kind() == io::ErrorKind::Interrupted => {}
                #[cfg(windows)]
                // Beyond the end of the file.
                Err(e) if e.raw_os_error() == Some(38) => break,
                Err(e) => return Err(error(e)),
            }
        }
        out.truncate(got);
        Ok(out)
    }

    fn rename(&self, name: &str, to: &str) -> Result<String> {
        let path = self.find(name)?;
        if name.starts_with(OWN) {
            return Err("Это ваш файл, лаунчер его не переименовывает".into());
        }
        if name.contains(':') {
            return Err("Этот файл нельзя переименовать".into());
        }
        let (folder, to) = (path.parent().unwrap_or(&self.root), title(to.strip_suffix(".mp4").unwrap_or(to)));
        if path.file_stem().is_some_and(|s| s == &*to) {
            return Ok(name.into());
        }
        forget(&path);
        let new = free_name(folder, &to, "mp4");
        fs::rename(&path, &new).map_err(|e| format!("Не получилось переименовать: {e}"))?;
        let new = new.file_name().unwrap_or_default().to_string_lossy().into_owned();
        self.follow(name, &new);
        Ok(new)
    }

    /// Films in the works know their recordings by name: they follow to the new one.
    fn follow(&self, was: &str, now: &str) {
        for file in fs::read_dir(self.root.join("cuts")).into_iter().flatten().flatten() {
            let path = file.path();
            let Some(mut plan) = fs::read(&path).ok().and_then(|all| serde_json::from_slice::<Value>(&all).ok()) else { continue };
            let mut found = false;
            for media in plan.get_mut("media").and_then(Value::as_object_mut).into_iter().flat_map(|all| all.values_mut()) {
                if media["from"] == "film" && media["file"] == was {
                    media["file"] = now.into();
                    found = true;
                }
            }
            if !found {
                continue;
            }
            let at = file.metadata().and_then(|m| m.modified());
            if write_json(&path, &plan).is_ok() {
                // It has not been worked on: its place in the list stays.
                if let (Ok(at), Ok(file)) = (at, OpenOptions::new().write(true).open(&path)) {
                    let _ = file.set_modified(at);
                }
            }
        }
    }

    /// Begins a film of the editor, a picture of one, or words for one.
    fn make(&self, called: &str, size: u64, kind: &str) -> Result<String> {
        let kind = ["mp4", "jpg", "png", "wav"].into_iter().find(|k| *k == kind).ok_or("Неизвестный вид файла")?;
        let folder = if kind == "wav" { self.voices() } else { self.place() };
        fs::create_dir_all(&folder).map_err(|e| format!("Не получилось создать папку: {e}"))?;
        if size > 0 && free_space(&folder).is_some_and(|free| free < size + (200 << 20)) {
            return Err("На диске не хватает места для ролика".into());
        }
        let id = random_id();
        let part = folder.join(format!("{id}{PART}"));
        let file = Arc::new(OpenOptions::new().read(true).write(true).create_new(true).open(&part).map_err(|e| format!("Не получилось создать файл: {e}"))?);
        held(&MAKING).insert(id.clone(), Making { file, part, title: title(called), kind });
        Ok(id)
    }

    /// It is whole: now it gets its name.
    fn done(&self, id: &str) -> Result<String> {
        let Making { file, part, title, kind } = held(&MAKING).remove(id).ok_or("Этот ролик уже закрыт")?;
        file.sync_all().map_err(|e| format!("Диск не принял ролик: {e}"))?;
        drop(file);
        let said = kind == "wav";
        let path = if said { self.voices().join(format!("{id}.wav")) } else { free_name(part.parent().unwrap_or(&self.root), &title, kind) };
        fs::rename(&part, &path).map_err(|e| format!("Не получилось сохранить ролик: {e}"))?;
        Ok(if said { format!("{VOICE}{id}") } else { path.file_name().unwrap_or_default().to_string_lossy().into_owned() })
    }

    // ---- The plans of the editor ----------------------------------------------------------------

    fn plan(&self, id: &str) -> Result<PathBuf> {
        if is_id(id) {
            return Ok(self.root.join("cuts").join(format!("{id}.json")));
        }
        Err("Неизвестный проект".into())
    }

    fn plans(&self) -> Vec<Value> {
        let files = fs::read_dir(self.root.join("cuts")).into_iter().flatten().flatten();
        let mut all: Vec<Value> = files
            .filter_map(|f| {
                let path = f.path();
                let id = path.file_name()?.to_str()?.strip_suffix(".json")?.to_owned();
                let plan: Value = serde_json::from_slice(&fs::read(&path).ok()?).ok()?;
                // The list shows only this much of each.
                Some(json!({ "id": id, "at": written(&f.metadata().ok()?), "title": plan["title"], "seconds": plan["seconds"], "w": plan["w"], "h": plan["h"], "cover": plan["cover"] }))
            })
            .collect();
        all.sort_by_key(|p| std::cmp::Reverse(p["at"].as_u64()));
        all
    }

    fn keep_plan(&self, id: Option<String>, plan: &Value) -> Result<String> {
        let id = id.unwrap_or_else(random_id);
        let path = self.plan(&id)?;
        fs::create_dir_all(self.root.join("cuts")).map_err(error)?;
        write_json(&path, plan).map_err(|e| e.message)?;
        Ok(id)
    }

    #[cfg(windows)]
    pub fn start(&self) -> super::door::Start {
        let kept = self.kept();
        let skip = kept.skip.into_iter().filter(|(_, at)| now() < at + SULK).map(|(name, _)| name).collect();
        super::door::Start { films: self.place(), temp: std::env::temp_dir().join("mcdev-film"), skip, voice: kept.voice }
    }

    /// This encoder has brought the camera down.
    #[cfg(windows)]
    pub fn blame(&self, name: &str) {
        let _ = self.change(|k| k.skip.insert(name.into(), now()));
    }
}

/// Lets go of a file that is to be moved or removed.
fn forget(path: &Path) {
    held(&OPEN).retain(|(p, _)| p != path);
}

fn heavy<T: Send + 'static>(work: impl FnOnce() -> Result<T> + Send + 'static) -> impl std::future::Future<Output = Result<T>> {
    let task = tauri::async_runtime::spawn_blocking(work);
    async move { task.await.map_err(error)? }
}

/// All the pages need to show: the films, where they lie and what may be chosen.
#[tauri::command]
pub async fn films(app: AppHandle) -> Result<Value> {
    let shelf = Shelf::of(&app)?;
    heavy(move || {
        let folder = shelf.place();
        shelf.tidy();
        Ok(json!({
            "films": shelf.films(),
            "folder": folder,
            "usual": shelf.kept().folder.is_none(),
            "free": free_space(&folder),
            "plans": shelf.plans(),
            // Whether the game can be recorded on this device.
            "records": cfg!(windows),
        }))
    })
    .await
}

/// The microphones of this computer and the one that is chosen.
#[tauri::command]
pub async fn film_voices(app: AppHandle) -> Result<Value> {
    let shelf = Shelf::of(&app)?;
    heavy(move || {
        #[cfg(windows)]
        let all: Vec<Value> = super::ear::voices().into_iter().map(|(id, name)| json!({ "id": id, "name": name })).collect();
        #[cfg(not(windows))]
        let all: Vec<Value> = Vec::new();
        Ok(json!({ "all": all, "chosen": shelf.kept().voice }))
    })
    .await
}

#[tauri::command]
pub async fn film_voice(app: AppHandle, id: Option<String>) -> Result<()> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.change(|k| k.voice = id.filter(|id| id.len() < 400))).await
}

/// How large a file of a film is. Music is brought from the site for it.
#[tauri::command]
pub async fn film_size(app: AppHandle, state: State<'_, crate::AppState>, name: String) -> Result<u64> {
    let shelf = Shelf::of(&app)?;
    if let Some(slug) = name.strip_prefix(MUSIC) {
        super::tunes::bring(&shelf.root, &state.http, slug).await?;
    }
    heavy(move || Ok(fs::metadata(shelf.find(&name)?).map_err(error)?.len())).await
}

#[tauri::command]
pub async fn film_read(app: AppHandle, name: String, at: u64, long: u32) -> Result<Response> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.read(&name, at, long).map(Response::new)).await
}

#[tauri::command]
pub async fn film_rename(app: AppHandle, name: String, to: String) -> Result<String> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.rename(&name, &to)).await
}

#[tauri::command]
pub async fn film_make(app: AppHandle, title: String, size: u64, kind: Option<String>) -> Result<String> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.make(&title, size, kind.as_deref().unwrap_or("mp4"))).await
}

/// Windows does not fall asleep while a film is written: each piece puts that off. The function is
/// named here, because its feature of windows-sys would build a hundred libraries anew.
#[cfg(windows)]
fn awake() {
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn SetThreadExecutionState(what: u32) -> u32;
    }
    const SYSTEM_REQUIRED: u32 = 1;
    unsafe { SetThreadExecutionState(SYSTEM_REQUIRED) };
}

/// A piece of a film that is being made. The bytes are the body of the request, so its number
/// and place come by its headers.
#[tauri::command]
pub async fn film_write(request: Request<'_>) -> Result<()> {
    let head = |name: &str| request.headers().get(name).and_then(|v| v.to_str().ok()).unwrap_or_default().to_owned();
    let (id, at) = (head("film"), head("at").parse::<u64>().map_err(error)?);
    let InvokeBody::Raw(bytes) = request.body() else { return Err("Нет данных ролика".into()) };
    let (bytes, file) = (bytes.clone(), held(&MAKING).get(&id).map(|m| m.file.clone()).ok_or("Этот ролик уже закрыт")?);
    heavy(move || {
        #[cfg(windows)]
        awake();
        let mut from = 0;
        while from < bytes.len() {
            match write_at(&file, &bytes[from..], at + from as u64) {
                Ok(n) => from += n,
                Err(e) if e.kind() == io::ErrorKind::Interrupted => {}
                Err(e) if e.kind() == io::ErrorKind::StorageFull => return Err("На диске закончилось место".into()),
                Err(e) => return Err(format!("Диск не принял ролик: {e}")),
            }
        }
        Ok(())
    })
    .await
}

#[tauri::command]
pub async fn film_done(app: AppHandle, id: String) -> Result<String> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.done(&id)).await
}

/// The player has changed their mind: nothing of the film stays.
#[tauri::command]
pub async fn film_drop(id: String) -> Result<()> {
    heavy(move || {
        if let Some(Making { file, part, .. }) = held(&MAKING).remove(&id) {
            drop(file);
            let _ = fs::remove_file(part);
        }
        Ok(())
    })
    .await
}

#[tauri::command]
pub async fn cut_read(app: AppHandle, id: String) -> Result<Value> {
    let shelf = Shelf::of(&app)?;
    heavy(move || serde_json::from_slice(&fs::read(shelf.plan(&id)?).map_err(error)?).map_err(error)).await
}

#[tauri::command]
pub async fn cut_keep(app: AppHandle, id: Option<String>, plan: Value) -> Result<String> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.keep_plan(id, &plan)).await
}

#[tauri::command]
pub async fn cut_remove(app: AppHandle, id: String) -> Result<()> {
    let shelf = Shelf::of(&app)?;
    heavy(move || fs::remove_file(shelf.plan(&id)?).map_err(error)).await
}

// ---- What only a computer has ---------------------------------------------------------------------

/// Puts a film into the recycle bin, where the player can take it back.
#[cfg(desktop)]
#[tauri::command]
pub async fn film_remove(app: AppHandle, name: String) -> Result<()> {
    let shelf = Shelf::of(&app)?;
    heavy(move || {
        let path = shelf.find(&name)?;
        if let Some(id) = name.strip_prefix(OWN) {
            // The file is the player's own: it only leaves the list.
            return shelf.change(|k| drop(k.own.remove(id)));
        }
        forget(&path);
        super::pick::bin(&path)
    })
    .await
}

#[cfg(mobile)]
#[tauri::command]
pub async fn film_remove(app: AppHandle, name: String) -> Result<()> {
    let shelf = Shelf::of(&app)?;
    heavy(move || {
        let path = shelf.find(&name)?;
        forget(&path);
        if let Some(id) = name.strip_prefix(OWN) {
            // The copy a phone has lent goes with it, the player's own file stays where it is.
            if path.starts_with(shelf.root.join(LENT)) {
                fs::remove_file(path).map_err(error)?;
            }
            return shelf.change(|k| drop(k.own.remove(id)));
        }
        fs::remove_file(path).map_err(error)
    })
    .await
}

/// A phone has no folders to look into: a film goes to the gallery, with its picture if it has
/// one, or to another app. False when the player has thought better of it.
#[tauri::command]
pub async fn film_give(app: AppHandle, name: String, cover: Option<String>, share: bool) -> Result<bool> {
    let shelf = Shelf::of(&app)?;
    heavy(move || {
        let film = shelf.find(&name)?;
        let cover = cover.filter(|c| plain(c) && c.ends_with(".jpg")).map(|c| film.with_file_name(c)).filter(|p| p.is_file());
        #[cfg(target_os = "android")]
        return Ok(crate::mobile(&app, if share { "shareFilm" } else { "filmToGallery" }, json!({ "path": film, "cover": cover }))?["given"] == true);
        #[cfg(not(target_os = "android"))]
        {
            let _ = (app, share, cover);
            Err("Это умеет только телефон".into())
        }
    })
    .await
}

/// Shows a film among the other files, or the folder of films.
#[tauri::command]
pub async fn film_show(app: AppHandle, name: Option<String>) -> Result<()> {
    use tauri_plugin_opener::OpenerExt;
    let shelf = Shelf::of(&app)?;
    match name {
        Some(name) => app.opener().reveal_item_in_dir(shelf.find(&name)?).map_err(error),
        None => app.opener().open_path(shelf.place().to_string_lossy(), None::<&str>).map_err(error),
    }
}

/// Lets the player choose the folder films go to; none given back is none chosen.
#[tauri::command]
pub async fn film_folder(app: AppHandle, usual: bool) -> Result<bool> {
    let shelf = Shelf::of(&app)?;
    if usual {
        return heavy(move || shelf.change(|k| k.folder = None).map(|()| true)).await;
    }
    #[cfg(desktop)]
    {
        let over = over(&app);
        heavy(move || {
            let Some(folder) = super::pick::folder(over, &shelf.place())? else { return Ok(false) };
            if tempfile::tempfile_in(&folder).is_err() {
                return Err(if cfg!(windows) { "В эту папку Windows не даёт записывать. Выберите другую" } else { "В эту папку система не даёт записывать. Выберите другую" }.into());
            }
            shelf.change(|k| k.folder = Some(folder))?;
            Ok(true)
        })
        .await
    }
    #[cfg(mobile)]
    Ok(false)
}

/// Lets the player choose files of their own for a film: videos, music, pictures.
#[tauri::command]
pub async fn film_pick(app: AppHandle) -> Result<Vec<Value>> {
    #[cfg(desktop)]
    {
        let (shelf, over) = (Shelf::of(&app)?, over(&app));
        heavy(move || {
            shelf.take(super::pick::files(over)?)
        })
        .await
    }
    #[cfg(target_os = "android")]
    {
        let shelf = Shelf::of(&app)?;
        heavy(move || {
            let lent = shelf.root.join(LENT);
            fs::create_dir_all(&lent).map_err(error)?;
            let given = crate::mobile(&app, "pickFilms", json!({ "path": lent }))?;
            shelf.take(given["files"].as_array().into_iter().flatten().filter_map(|f| f.as_str()).map(PathBuf::from).collect())
        })
        .await
    }
}

/// Files that were let fall onto the window: the page that wants them asks for them by film_fallen.
#[cfg(desktop)]
pub fn fell(app: &AppHandle, files: Vec<PathBuf>) {
    *held(&FALLEN) = files;
    let _ = app.emit("film-fallen", ());
}

#[tauri::command]
pub async fn film_fallen(app: AppHandle) -> Result<Vec<Value>> {
    let shelf = Shelf::of(&app)?;
    heavy(move || shelf.take(std::mem::take(&mut *held(&FALLEN)))).await
}

/// The window a question of Windows belongs to.
#[cfg(windows)]
pub(crate) fn over(app: &AppHandle) -> isize {
    app.get_webview_window("main").and_then(|w| w.hwnd().ok()).map_or(0, |h| h.0 as isize)
}
#[cfg(all(desktop, not(windows)))]
pub(crate) fn over(_: &AppHandle) -> isize {
    0
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shelf(dir: &Path) -> Shelf {
        Shelf { root: dir.join("root"), videos: dir.join("Видео") }
    }

    /// A small film of two seconds.
    fn film(path: &Path, note: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let track = mp4::Track { kind: mp4::Kind::Video { w: 640, h: 360, config: vec![1, 77, 0, 30, 0xff, 0xe1, 0, 1, 0x67, 1, 0, 1, 0x68] }, name: "Видео".into(), on: true, scale: mp4::SCALE, skip: 0, late: 0 };
        let packets = (0..4).map(|i| mp4::Packet { data: vec![i as u8; 9].into(), at: i * 45_000, long: 45_000, key: i == 0 }).collect();
        mp4::whole(File::create(path).unwrap(), &[track], &[packets], 0, note.as_bytes()).unwrap();
    }

    #[test]
    fn a_name_leads_nowhere_else() {
        for name in ["../a.mp4", "a/b.mp4", "a\\b.mp4", "C:a.mp4", "C:\\a.mp4", "a.mp4:hidden", "..", "", "/a.mp4"] {
            assert!(!plain(name), "{name}");
        }
        assert!(plain("Minecraft 2026-12-29 14-32-10.mp4") && plain("Победа! (2).mp4"));
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        fs::create_dir_all(&shelf.root).unwrap();
        fs::write(shelf.root.join("films.json"), "{}").unwrap();
        assert!(shelf.find("films.json").is_err() && shelf.find("own:1").is_err());
        assert!(shelf.plan("../../x").is_err() && shelf.plan("").is_err());
    }

    #[test]
    fn a_title_becomes_a_name_of_a_file() {
        assert_eq!(title("  Моя: победа?  в/БедВарс.  "), "Моя победа в БедВарс");
        assert_eq!(title("con"), "_con");
        assert_eq!(title("...\n"), "Ролик");
        assert_eq!(title("Комедия"), "Комедия");
        assert_eq!(title(&"я".repeat(300)).chars().count(), 80);
    }

    #[test]
    fn films_are_listed_read_and_renamed() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        fs::create_dir_all(&shelf.root).unwrap();
        let place = shelf.place();
        assert_eq!(place, dir.path().join("Видео").join(FOLDER));
        film(&place.join("Первый.mp4"), r#"{"why":"key","marks":[]}"#);
        film(&shelf.root.join("films").join("Запасной.mp4"), "{}");
        fs::write(place.join("Не фильм.mp4"), "text").unwrap();
        fs::write(place.join("Заметки.txt"), "text").unwrap();
        let all = shelf.films();
        assert_eq!(all.iter().map(|f| &*f.name).collect::<std::collections::BTreeSet<_>>(), ["Запасной.mp4", "Первый.mp4"].into());
        let first = all.iter().find(|f| f.name == "Первый.mp4").unwrap();
        assert_eq!((first.seconds, first.w, first.h, first.sounds, &first.note["why"]), (2., 640, 360, 0, &json!("key")));
        // Any piece can be read, also one that ends beyond the file.
        let whole = fs::read(place.join("Первый.mp4")).unwrap();
        assert_eq!(shelf.read("Первый.mp4", 4, 4).unwrap(), b"ftyp");
        assert_eq!(shelf.read("Первый.mp4", 10, 1 << 20).unwrap(), whole[10..]);
        assert!(shelf.read("Первый.mp4", 1 << 40, 10).unwrap().is_empty());
        // The file is open for reading, and can be renamed all the same.
        assert_eq!(shelf.rename("Первый.mp4", "Запасной").unwrap(), "Запасной.mp4");
        assert_eq!(shelf.rename("Запасной.mp4", "Запасной.mp4").unwrap(), "Запасной.mp4");
        film(&place.join("Ещё.mp4"), "{}");
        assert_eq!(shelf.rename("Ещё.mp4", "Запасной").unwrap(), "Запасной (2).mp4");
        assert!(shelf.read("Первый.mp4", 0, 1).is_err());
    }

    #[test]
    fn films_in_the_works_follow_a_recording_to_its_new_name() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        film(&shelf.place().join("Бой.mp4"), "{}");
        let plan = |file: &str| json!({ "title": "Мой", "media": { "a": { "from": "film", "file": file, "title": "Запись" }, "b": { "from": "music", "file": "Бой.mp4" }, "c": 7 } });
        let (one, other) = (shelf.keep_plan(None, &plan("Бой.mp4")).unwrap(), shelf.keep_plan(None, &plan("Чужой.mp4")).unwrap());
        fs::write(shelf.root.join("cuts").join("broken.json"), "{").unwrap();
        let long_ago = SystemTime::now() - Duration::from_secs(5000);
        File::options().write(true).open(shelf.plan(&one).unwrap()).unwrap().set_modified(long_ago).unwrap();
        assert_eq!(shelf.rename("Бой.mp4", "Победа").unwrap(), "Победа.mp4");
        let read = |id: &str| serde_json::from_slice::<Value>(&fs::read(shelf.plan(id).unwrap()).unwrap()).unwrap();
        assert_eq!(read(&one), { let mut p = plan("Победа.mp4"); p["media"]["b"]["file"] = "Бой.mp4".into(); p });
        assert_eq!(read(&other), plan("Чужой.mp4"));
        // It has only followed: the list of films shows it where it was.
        assert!(fs::metadata(shelf.plan(&one).unwrap()).unwrap().modified().unwrap() < SystemTime::now() - Duration::from_secs(4000));
    }

    #[test]
    fn a_film_of_the_editor_appears_when_it_is_whole() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        fs::create_dir_all(&shelf.root).unwrap();
        let id = shelf.make("Мой: ролик", 1, "mp4").unwrap();
        let file = held(&MAKING)[&id].file.clone();
        // The table of contents is written last, before what is there already.
        write_at(&file, b"world", 6).unwrap();
        write_at(&file, b"hello ", 0).unwrap();
        drop(file);
        assert!(shelf.films().is_empty());
        assert_eq!(shelf.done(&id).unwrap(), "Мой ролик.mp4");
        assert_eq!(fs::read(shelf.place().join("Мой ролик.mp4")).unwrap(), b"hello world");
        assert!(shelf.done(&id).is_err());
        assert!(shelf.make("Огромный", u64::MAX / 2, "mp4").is_err() && shelf.make("Чужой", 1, "exe").is_err());
        assert_eq!(fs::read_dir(shelf.place()).unwrap().count(), 1);
        // A picture of it lies beside it.
        let id = shelf.make("Мой: ролик", 1, "jpg").unwrap();
        assert_eq!(shelf.done(&id).unwrap(), "Мой ролик.jpg");
        assert_eq!(shelf.films().len(), 0);
    }

    #[test]
    fn words_stay_as_long_as_a_plan_speaks_of_them() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        let say = || shelf.done(&shelf.make("", 1, "wav").unwrap()).unwrap();
        let (kept, lost, fresh) = (say(), say(), say());
        assert!(kept.starts_with(VOICE) && shelf.find(&kept).unwrap().starts_with(shelf.voices()));
        assert!(shelf.find("voice:../films").is_err() && shelf.rename(&kept, "Другое").is_err());
        shelf.keep_plan(None, &json!({ "media": { "a": { "from": "voice", "file": kept.strip_prefix(VOICE) } } })).unwrap();
        let long_ago = SystemTime::now() - Duration::from_secs(2 * 86_400);
        for name in [&kept, &lost] {
            File::options().write(true).open(shelf.find(name).unwrap()).unwrap().set_modified(long_ago).unwrap();
        }
        shelf.tidy();
        assert!(shelf.find(&kept).is_ok() && shelf.find(&lost).is_err() && shelf.find(&fresh).is_ok());
    }

    #[test]
    fn files_of_the_player_keep_their_numbers() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        fs::create_dir_all(&shelf.root).unwrap();
        let song = dir.path().join("Песня.mp3");
        fs::write(&song, "abc").unwrap();
        let first = shelf.take(vec![song.clone(), dir.path().to_path_buf(), dir.path().join("нет.mp4")]).unwrap();
        assert_eq!((first.len(), &first[0]["title"], &first[0]["size"]), (1, &json!("Песня.mp3"), &json!(3)));
        assert_eq!(shelf.take(vec![song.clone()]).unwrap(), first);
        assert_eq!(shelf.find(first[0]["name"].as_str().unwrap()).unwrap(), song);
    }

    /// A phone lends a file for a while, so it is copied: the copy goes when no plan needs it.
    #[test]
    fn lent_files_go_with_their_plans() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        let lent = shelf.root.join(LENT);
        fs::create_dir_all(&lent).unwrap();
        let [used, left, new] = ["used.mp4", "left.mp4", "new.mp4"].map(|name| lent.join(name));
        let own = dir.path().join("own.mp4");
        for path in [&used, &left, &new, &own] {
            fs::write(path, "abc").unwrap();
        }
        let ids: Vec<String> = shelf.take(vec![used.clone(), left.clone(), new.clone(), own.clone()]).unwrap().iter().map(|f| f["name"].as_str().unwrap().to_owned()).collect();
        shelf.keep_plan(None, &json!({ "media": { "a": { "from": "own", "file": ids[0].strip_prefix(OWN).unwrap() } } })).unwrap();
        let long_ago = SystemTime::now() - Duration::from_secs(2 * 86_400);
        for path in [&used, &left, &own] {
            File::options().write(true).open(path).unwrap().set_modified(long_ago).unwrap();
        }
        shelf.tidy();
        assert!(used.is_file() && !left.exists() && new.is_file() && own.is_file());
        assert_eq!(ids.iter().map(|id| shelf.find(id).is_ok()).collect::<Vec<_>>(), [true, false, true, true]);
        assert_eq!(shelf.kept().own.len(), 3);
    }

    #[test]
    fn plans_are_kept_and_listed() {
        let dir = tempfile::tempdir().unwrap();
        let shelf = shelf(dir.path());
        let id = shelf.keep_plan(None, &json!({ "title": "Раз", "seconds": 5.5, "tracks": [1, 2] })).unwrap();
        assert_eq!(shelf.keep_plan(Some(id.clone()), &json!({ "title": "Два", "tracks": [] })).unwrap(), id);
        let all = shelf.plans();
        assert_eq!((all.len(), &all[0]["id"], &all[0]["title"], &all[0]["tracks"]), (1, &json!(id), &json!("Два"), &Value::Null));
        assert!(shelf.keep_plan(Some("../x".into()), &json!({})).is_err());
    }
}
