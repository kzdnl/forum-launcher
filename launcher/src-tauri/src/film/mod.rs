//! Films of the game: a moment the player wants to keep, from the picture on the screen to the
//! file that goes to friends.
//!
//! The mod takes the pictures. A program of its own, the camera, presses them and writes the
//! files (cam.rs and what it uses: mf.rs, ear.rs, mix.rs, reel.rs, mp4.rs). The launcher stands
//! between the two (door.rs) and holds the library of films for its pages and the editor
//! (shelf.rs), takes the noise out of voices for it (hush.rs), brings music (tunes.rs) and puts
//! what is ready on the forum (post.rs).

use std::sync::atomic::{AtomicBool, Ordering::Relaxed};

#[cfg(windows)]
pub mod cam;
#[cfg(windows)]
mod door;
#[cfg(windows)]
mod ear;
#[cfg(windows)]
mod h264;
pub mod hush;
#[cfg(windows)]
mod mf;
#[cfg(windows)]
mod mix;
#[cfg_attr(not(windows), allow(dead_code))]
mod mp4;
#[cfg(windows)]
pub(crate) mod pick;
#[cfg(all(desktop, not(windows)))]
#[path = "pick_unix.rs"]
pub(crate) mod pick;
pub mod post;
#[cfg(windows)]
mod reel;
pub mod shelf;
pub mod tunes;

/// The editor saves or sends a film now.
static BUSY: AtomicBool = AtomicBool::new(false);

/// Whether closing the window would throw away a film that is being saved or sent.
#[cfg(desktop)]
pub fn busy() -> bool {
    BUSY.load(Relaxed)
}

/// The page begins to save or send a film, or has done with it. A player who is busy with something else is called.
#[tauri::command]
pub async fn film_busy(app: tauri::AppHandle, on: bool) {
    if BUSY.swap(on, Relaxed) && !on {
        crate::call_player(&app);
    }
    #[cfg(target_os = "android")]
    let _ = tauri::async_runtime::spawn_blocking(move || awake(&app)).await;
}

/// A phone puts an app that is out of sight to sleep, and the film with it. While one is being
/// saved the launcher is held awake: its page counts as one in sight (MainActivity.kt).
#[cfg(target_os = "android")]
fn awake(app: &tauri::AppHandle) {
    static HELD: std::sync::Mutex<Option<crate::background::Busy>> = std::sync::Mutex::new(None);
    let mut held = HELD.lock().unwrap_or_else(|e| e.into_inner());
    let on = BUSY.load(Relaxed);
    if on == held.is_some() {
        return;
    }
    let _ = crate::mobile(app, "filming", serde_json::json!({ "on": on }));
    *held = on.then(|| crate::background::Busy::start(app, "Сохранение ролика"));
}

/// The door for one start of the game: it may record while this is held.
#[cfg(windows)]
pub fn open(app: &tauri::AppHandle) -> Option<door::Bridge> {
    use tauri::Emitter;
    let (with, app) = (app.clone(), app.clone());
    door::open(
        move || shelf::Shelf::of(&with).map(|shelf| shelf.start()).unwrap_or_default(),
        move |told| match told {
            door::Told::Saved { name, why } => drop(app.emit("film", serde_json::json!({ "name": name, "why": why }))),
            // A window that has to be opened for it knows by this mark where to begin.
            door::Told::Show => {
                if crate::forward(&app, "window.films = true") {
                    let _ = app.emit("films", ());
                }
            }
            door::Told::Fell { with, text } => {
                if let (Some(name), Ok(shelf)) = (&with, shelf::Shelf::of(&app)) {
                    shelf.blame(name);
                }
                let kind = if with.is_some() { "encoder" } else { "camera" };
                let mut note = crate::faults::Note::new("film", kind, "Запись видео остановилась и началась заново");
                note.detail = format!("{} {text}", with.unwrap_or_default());
                note.mended = true;
                crate::faults::tell(&app, note);
            }
        },
    )
}
