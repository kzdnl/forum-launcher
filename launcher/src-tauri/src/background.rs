//! Downloads keep going while the launcher is in the background. On Android a foreground
//! service shows their progress in a notification and holds a partial wake lock, so a
//! modpack keeps loading with the screen off or another app open, until the guard is
//! dropped. Other systems keep running processes anyway, so there it does nothing.

use crate::{
    faults::{Note, Open},
    net::Report,
};
use tauri::AppHandle;

/// Guards alive now: the service starts with the first and stops with the last, so a
/// world carried for friends outlives the download that came before the game.
#[cfg(target_os = "android")]
static HELD: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

pub struct Busy {
    /// The work in the journal of faults, while it goes on.
    open: Option<Open>,
    #[cfg(target_os = "android")]
    app: AppHandle,
    #[cfg(target_os = "android")]
    shown: std::sync::Mutex<Option<std::time::Instant>>,
}

impl Busy {
    /// Starts the service while the launcher is on screen: Android lets an app start a
    /// foreground service only then, and the progress updates only change its notification.
    pub fn start(app: &AppHandle, title: &str) -> Busy {
        #[cfg(target_os = "android")]
        {
            if HELD.fetch_add(1, std::sync::atomic::Ordering::SeqCst) == 0 {
                if let Err(e) = crate::mobile(app, "stayAwake", serde_json::json!({ "title": title })) {
                    eprintln!("Фоновая загрузка недоступна: {e}");
                }
            }
            Busy {
                open: None,
                app: app.clone(),
                shown: Default::default(),
            }
        }
        #[cfg(not(target_os = "android"))]
        {
            let _ = (app, title);
            Busy { open: None }
        }
    }

    /// Work the player waits for: a launcher that is closed in the middle of it tells the forum
    /// at its next start how far it got.
    pub fn waited(mut self, app: &AppHandle, note: Note) -> Busy {
        self.open = Open::start(app, note);
        self
    }

    /// Shows a report in the notification, at most once a second.
    pub fn report(&self, report: &Report) {
        if let Some(open) = &self.open {
            open.going(report);
        }
        #[cfg(target_os = "android")]
        {
            let now = std::time::Instant::now();
            {
                let mut shown = self.shown.lock().unwrap_or_else(|e| e.into_inner());
                if shown.is_some_and(|t| now.duration_since(t) < std::time::Duration::from_secs(1)) {
                    return;
                }
                *shown = Some(now);
            }
            let _ = crate::mobile(
                &self.app,
                "awakeProgress",
                serde_json::json!({ "text": report.text, "done": report.done, "total": report.total }),
            );
        }
        #[cfg(not(target_os = "android"))]
        let _ = report;
    }
}

impl Drop for Busy {
    fn drop(&mut self) {
        #[cfg(target_os = "android")]
        if HELD.fetch_sub(1, std::sync::atomic::Ordering::SeqCst) == 1 {
            let _ = crate::mobile(&self.app, "letSleep", serde_json::json!({}));
        }
    }
}
