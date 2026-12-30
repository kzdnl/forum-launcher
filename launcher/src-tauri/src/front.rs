//! The windows of a game that runs: the launcher brings the game back from behind itself, closes
//! the box by which it says that the video driver does not open it, and closes the game when the
//! player wants its place for another one.

use std::ptr::null_mut;
use windows_sys::core::BOOL;
use windows_sys::Win32::Foundation::{CloseHandle, FILETIME, HWND, LPARAM};
use windows_sys::Win32::System::Threading::{
    GetProcessIoCounters, GetProcessTimes, OpenProcess, IO_COUNTERS, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, EnumWindows, GetClassNameW, GetWindow, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
    IsHungAppWindow, IsIconic, IsWindowVisible, PostMessageW, SetForegroundWindow, ShowWindow, GW_OWNER, SW_RESTORE, WM_CLOSE,
};

pub use crate::work::Work;

struct Search {
    process: u32,
    window: HWND,
}

unsafe extern "system" fn look(window: HWND, search: LPARAM) -> BOOL {
    let search = unsafe { &mut *(search as *mut Search) };
    let mut process = 0;
    let main = unsafe {
        GetWindowThreadProcessId(window, &mut process);
        process == search.process
            && IsWindowVisible(window) != 0
            && GetWindow(window, GW_OWNER).is_null()
            && GetWindowTextLengthW(window) > 0
    };
    if main {
        search.window = window;
    }
    BOOL::from(!main)
}

/// Whether a box of the game speaks of the video driver: Minecraft ends all of them with the same address.
fn of_driver(text: &str) -> bool {
    text.contains("aka.ms/mcdriver") || text.starts_with("GLFW error ")
}

unsafe extern "system" fn read(part: HWND, found: LPARAM) -> BOOL {
    let mut text = [0u16; 512];
    let long = unsafe { GetWindowTextW(part, text.as_mut_ptr(), text.len() as i32) }.max(0) as usize;
    let told = of_driver(&String::from_utf16_lossy(&text[..long]));
    if told {
        unsafe { *(found as *mut bool) = true };
    }
    BOOL::from(!told)
}

unsafe extern "system" fn close(window: HWND, process: LPARAM) -> BOOL {
    let (mut owner, mut class) = (0, [0u16; 16]);
    unsafe {
        GetWindowThreadProcessId(window, &mut owner);
        if owner != process as u32 || IsWindowVisible(window) == 0 {
            return 1;
        }
        let long = GetClassNameW(window, class.as_mut_ptr(), class.len() as i32).max(0) as usize;
        // The class of every message box of Windows.
        if String::from_utf16_lossy(&class[..long]) == "#32770" {
            let mut found = false;
            EnumChildWindows(window, Some(read), &raw mut found as LPARAM);
            if found {
                PostMessageW(window, WM_CLOSE, 0, 0);
            }
        }
    }
    1
}

/// Presses away the box with which the game says that the driver does not open its window. The
/// game writes the same into its log only after that, and the launcher then helps it.
pub fn past_driver(process: u32) {
    unsafe { EnumWindows(Some(close), process as LPARAM) };
}

fn main_window(process: u32) -> HWND {
    let mut search = Search {
        process,
        window: null_mut(),
    };
    unsafe { EnumWindows(Some(look), &raw mut search as LPARAM) };
    search.window
}

/// Whether the game has a window yet; Windows then lets the launcher in front hand it the screen.
pub fn show(process: u32) -> bool {
    let window = main_window(process);
    if window.is_null() {
        return false;
    }
    unsafe {
        if IsIconic(window) != 0 {
            ShowWindow(window, SW_RESTORE);
        }
        SetForegroundWindow(window);
    }
    true
}

/// What can be seen of the game's own window.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Window {
    Answers,
    Hangs,
    None,
}

pub fn window(process: u32) -> Window {
    let window = main_window(process);
    if window.is_null() {
        Window::None
    } else if unsafe { IsHungAppWindow(window) } != 0 {
        Window::Hangs
    } else {
        Window::Answers
    }
}

/// Presses the cross of the game's window: Minecraft saves the world and ends by itself.
pub fn leave(process: u32) {
    let window = main_window(process);
    if !window.is_null() {
        unsafe { PostMessageW(window, WM_CLOSE, 0, 0) };
    }
}

/// Ends a game with everything it has started.
pub fn end(process: u32) {
    use std::os::windows::process::CommandExt;
    let mut whole = std::process::Command::new("taskkill");
    let _ = whole.args(["/T", "/F", "/PID", &process.to_string()]).creation_flags(0x0800_0000).status();
}

/// Processor time in steps of 100 nanoseconds and bytes written by a process.
pub(crate) fn done(process: u32) -> Option<(u64, u64)> {
    let whole = |t: FILETIME| (u64::from(t.dwHighDateTime) << 32) | u64::from(t.dwLowDateTime);
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, process);
        if handle.is_null() {
            return None;
        }
        let none = FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 };
        let (mut born, mut died, mut kernel, mut user) = (none, none, none, none);
        let mut io: IO_COUNTERS = std::mem::zeroed();
        let told = GetProcessTimes(handle, &mut born, &mut died, &mut kernel, &mut user) != 0 && GetProcessIoCounters(handle, &mut io) != 0;
        CloseHandle(handle);
        told.then(|| (whole(kernel) + whole(user), io.WriteTransferCount))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_box_about_the_driver_is_told_from_others() {
        assert!(of_driver("GLFW error 65542: WGL: The driver does not appear to support OpenGL.\n\nPlease make sure you have up-to-date drivers (see aka.ms/mcdriver for instructions)."));
        assert!(of_driver("No supported graphics backend was found.\n\nPlease make sure you have up-to-date drivers (see aka.ms/mcdriver for instructions)."));
        assert!(!of_driver("Mod loading has failed") && !of_driver(""));
    }

    #[test]
    fn a_box_about_the_driver_is_pressed_away() {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_OK};
        let wide = |s: &str| std::ffi::OsStr::new(s).encode_wide().chain([0]).collect::<Vec<u16>>();
        let show = move |text: &'static str| std::thread::spawn(move || unsafe { MessageBoxW(null_mut(), wide(text).as_ptr(), wide("Minecraft").as_ptr(), MB_OK) });
        let driver = show("GLFW error 65542: WGL: The driver does not appear to support OpenGL.");
        let since = std::time::Instant::now();
        while !driver.is_finished() && since.elapsed().as_secs() < 20 {
            past_driver(std::process::id());
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        // A computer that runs tests without a desktop shows no box, and the call comes back at once.
        assert!(driver.is_finished());
        // Any other window is asked to close, as by its cross.
        let me = std::process::id();
        assert_eq!(window(me), Window::None);
        let other = show("Сохранить мир?");
        let since = std::time::Instant::now();
        while !other.is_finished() && since.elapsed().as_secs() < 20 {
            past_driver(me);
            if window(me) == Window::Answers {
                leave(me);
            }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        assert!(other.is_finished());
        assert_eq!(window(me), Window::None);
    }
}
