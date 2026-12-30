//! The games that are open, each in a window of its own. The launcher goes on with other work
//! meanwhile; only the files of an open profile are left to its game.

use crate::{
    game::Prepared,
    net::{Kind, Stop},
    AppState,
};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Clone, Serialize)]
pub struct Open {
    pub profile: String,
    pub nick: String,
    /// Another game was there before it: the account, the statuses and the friends live in that one.
    pub beside: bool,
    /// The process on a computer.
    #[serde(skip)]
    pub process: u32,
    /// One more window of the same profile starts with what this one was started with.
    #[serde(skip)]
    pub start: Arc<Prepared>,
    #[serde(skip)]
    #[cfg_attr(target_os = "android", allow(dead_code))]
    pub log: PathBuf,
    #[serde(skip)]
    #[cfg_attr(target_os = "android", allow(dead_code))]
    pub since: Instant,
    /// The player gives its place to another game: however it ends now, it has not fallen.
    #[serde(skip)]
    pub leaves: bool,
}

/// Longer than this the next window of a profile does not wait for the menu of the first.
#[cfg(any(desktop, test))]
const LOADS: Duration = Duration::from_secs(300);

#[derive(Default)]
pub struct Games(Mutex<Vec<Open>>);

impl Games {
    fn all(&self) -> MutexGuard<'_, Vec<Open>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
    pub fn list(&self) -> Vec<Open> {
        self.all().clone()
    }
    pub fn any(&self) -> bool {
        !self.all().is_empty()
    }
    /// Whether the game that carries the player's account is open.
    pub fn first_is_open(&self) -> bool {
        self.all().iter().any(|g| !g.beside)
    }
    pub fn holds(&self, profile: &str) -> bool {
        self.all().iter().any(|g| g.profile == profile)
    }
    /// Windows takes file names without their case, and the files of two players must not meet.
    pub fn plays(&self, profile: &str, nick: &str) -> bool {
        self.all().iter().any(|g| g.profile == profile && g.nick.eq_ignore_ascii_case(nick))
    }
    pub fn start_of(&self, profile: &str) -> Option<Arc<Prepared>> {
        self.all().iter().find(|g| g.profile == profile).map(|g| g.start.clone())
    }
    /// Whether a game of the profile is still on its way to the menu.
    #[cfg(any(desktop, test))]
    fn loads(&self, profile: &str) -> bool {
        self.list().iter().any(|g| g.profile == profile && g.since.elapsed() < LOADS && !crate::gamelog::story(&g.log).menu)
    }
    /// Two games of one profile that load at once write the same files and spoil them for each
    /// other: Fabric makes the game's jar anew, the skin mod unpacks itself, mods save their settings.
    #[cfg(desktop)]
    pub async fn loaded(&self, app: &AppHandle, profile: &str) {
        while self.loads(profile) {
            let _ = app.emit("progress", "Ждём, пока загрузится первое окно Minecraft");
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    }
    /// Takes note that a game is asked to leave, and names it.
    fn ask(&self, profile: &str, nick: &str) -> Option<Open> {
        let mut all = self.all();
        let game = all.iter_mut().find(|g| g.profile == profile && g.nick == nick)?;
        game.leaves = true;
        Some(game.clone())
    }
    #[cfg(windows)]
    fn keep(&self, process: u32) {
        self.all().iter_mut().filter(|g| g.process == process).for_each(|g| g.leaves = false);
    }
    #[cfg(desktop)]
    fn runs(&self, process: u32) -> bool {
        self.all().iter().any(|g| g.process == process)
    }
    /// Whether the player has asked this game to leave.
    pub fn leaves(&self, process: u32, nick: &str) -> bool {
        self.all().iter().any(|g| g.process == process && g.nick == nick && g.leaves)
    }
    /// For what changes the files of a profile.
    pub fn free(&self, profile: &str) -> Result<(), Stop> {
        if self.holds(profile) {
            return Err(Stop::new(Kind::Playing, "Эта сборка сейчас открыта. Закройте Minecraft и повторите"));
        }
        Ok(())
    }
    /// For what every game reads: the shared files and the launcher itself.
    pub fn none_open(&self) -> Result<(), Stop> {
        if self.any() {
            return Err(Stop::new(Kind::Playing, "Сначала закройте Minecraft"));
        }
        Ok(())
    }
}

/// The place of a game in the list, for as long as its window lives.
pub struct Seat {
    app: AppHandle,
    process: u32,
    nick: String,
}

impl Seat {
    pub fn take(app: &AppHandle, game: Open) -> Seat {
        let seat = Seat {
            app: app.clone(),
            process: game.process,
            nick: game.nick.clone(),
        };
        app.state::<AppState>().games.all().push(game);
        tell(app);
        seat
    }
}

impl Drop for Seat {
    fn drop(&mut self) {
        let games = &self.app.state::<AppState>().games;
        games.all().retain(|g| g.process != self.process || g.nick != self.nick);
        tell(&self.app);
    }
}

fn tell(app: &AppHandle) {
    let _ = app.emit("games", app.state::<AppState>().games.list());
}

/// Closes a game to make room for another one. Minecraft leaves as by the player's own hand and
/// saves the world; the command comes back once the game is gone.
#[tauri::command]
pub async fn game_close(app: AppHandle, profile: String, nick: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || close(&app, &profile, &nick)).await.map_err(crate::net::error)?
}

#[cfg(windows)]
fn close(app: &AppHandle, profile: &str, nick: &str) -> Result<(), String> {
    use crate::front::{self, Window};
    // A world of a heavy pack takes its time; a question of a mod waits for the player.
    const PATIENT: Duration = Duration::from_secs(90);
    let games = &app.state::<AppState>().games;
    let Some(game) = games.ask(profile, nick) else { return Ok(()) };
    let process = game.process;
    let stopping = || crate::crash::tail(&game.log).lines().any(crate::gamelog::stopping);
    let (mut work, mut seen, mut pressed, mut ended) = (front::Work::of(process), Instant::now(), None, 0);
    while games.runs(process) {
        let window = front::window(process);
        // Without a window, and with no word of stopping, it has not come to a world yet.
        let early = window == Window::None && seen.elapsed() > Duration::from_secs(3) && !stopping();
        if window == Window::Answers {
            (work, seen) = (front::Work::of(process), Instant::now());
            let since = *pressed.get_or_insert_with(|| {
                front::leave(process);
                Instant::now()
            });
            if since.elapsed() > PATIENT {
                games.keep(process);
                front::show(process);
                return Err("Minecraft не закрылся: возможно, он о чём-то спрашивает. Закройте его сами и запустите игру ещё раз".into());
            }
        } else if early || work.over() {
            ended += 1;
            if ended > 5 {
                return Err("Minecraft не закрылся. Закройте его через диспетчер задач или перезагрузите компьютер".into());
            }
            front::end(process);
        }
        std::thread::sleep(Duration::from_millis(300));
    }
    Ok(())
}

/// Asks the game to end and waits for it: what it still writes is its world. One that has nothing
/// more to do, and stays, is ended.
#[cfg(all(desktop, not(windows)))]
fn close(app: &AppHandle, profile: &str, nick: &str) -> Result<(), String> {
    use crate::front;
    let games = &app.state::<AppState>().games;
    let Some(game) = games.ask(profile, nick) else { return Ok(()) };
    let (mut work, mut ended) = (front::Work::of(game.process), 0);
    front::leave(game.process);
    while games.runs(game.process) {
        if work.over() {
            ended += 1;
            if ended > 5 {
                return Err("Minecraft не закрылся. Закройте его через диспетчер задач или перезагрузите компьютер".into());
            }
            front::end(game.process);
        }
        std::thread::sleep(Duration::from_millis(300));
    }
    Ok(())
}

#[cfg(target_os = "android")]
fn close(app: &AppHandle, profile: &str, nick: &str) -> Result<(), String> {
    let games = &app.state::<AppState>().games;
    if games.ask(profile, nick).is_none() {
        return Ok(());
    }
    crate::mobile(app, "gameClose", serde_json::json!({}))?;
    // The start of the game hears of it by itself and gives the place back a moment later.
    let since = Instant::now();
    while games.any() && since.elapsed() < Duration::from_secs(10) {
        std::thread::sleep(Duration::from_millis(100));
    }
    Ok(())
}

/// The games that are open now, for a window of the launcher that was opened after them.
#[tauri::command]
pub fn open_games(state: tauri::State<'_, AppState>) -> Vec<Open> {
    state.games.list()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game(profile: &str, nick: &str, beside: bool) -> Open {
        Open {
            profile: profile.into(),
            nick: nick.into(),
            beside,
            process: 0,
            start: Arc::new(Prepared::default()),
            log: PathBuf::new(),
            since: Instant::now(),
            leaves: false,
        }
    }

    #[test]
    fn the_next_window_waits_for_the_menu_of_the_first() {
        let dir = tempfile::tempdir().unwrap();
        let log = dir.path().join("game-latest.log");
        std::fs::write(&log, "[main/INFO]: Fabric is preparing JARs on first launch, this may take a few seconds...").unwrap();
        let games = Games::default();
        assert!(!games.loads("a"));
        games.all().push(Open { log: log.clone(), ..game("a", "Steve", false) });
        assert!(games.loads("a") && !games.loads("b"));
        std::fs::write(&log, "[Render thread/INFO]: OpenAL initialized on device Speakers").unwrap();
        assert!(!games.loads("a"));
        // A game that says nothing of its menu is not waited for without an end.
        std::fs::write(&log, "a log of another kind").unwrap();
        assert!(games.loads("a"));
        games.all()[0].since = Instant::now().checked_sub(LOADS).unwrap();
        assert!(!games.loads("a"));
    }

    #[test]
    fn an_open_profile_is_left_to_its_game_and_the_rest_is_free() {
        let games = Games::default();
        assert!(games.free("a").is_ok() && games.none_open().is_ok() && !games.first_is_open());
        games.all().push(game("a", "Steve", false));
        games.all().push(game("a", "Alex", true));
        assert!(games.free("a").is_err() && games.free("b").is_ok() && games.none_open().is_err());
        assert!(games.start_of("a").is_some() && games.start_of("b").is_none());
        assert!(games.plays("a", "steve") && !games.plays("a", "Notch") && !games.plays("b", "Steve"));
        // One of them is asked to make room: its end is no fall, the other's would be one.
        assert!(games.ask("b", "Steve").is_none() && games.ask("a", "Steve").is_some());
        assert!(games.leaves(0, "Steve") && !games.leaves(0, "Alex") && !games.leaves(7, "Steve"));
        // The first game has closed, the one beside it plays on: the next is the first again.
        games.all().retain(|g| g.beside);
        assert!(!games.first_is_open() && games.holds("a"));
    }
}
