//! A game that runs on macOS or Linux, as front.rs has it for Windows. Its window is not to be
//! seen from here, so a game is asked to leave through its process: Minecraft then saves the world.

pub use crate::work::Work;

/// What can be seen of the game's own window: nothing.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Window {
    #[allow(dead_code)]
    Answers,
    None,
}

pub fn window(_: u32) -> Window {
    Window::None
}

/// The box about the video driver is a habit of Windows alone.
pub fn past_driver(_: u32) {}

/// Brings the game before the launcher; false when there is nothing to bring yet.
#[cfg(target_os = "macos")]
pub fn show(process: u32) -> bool {
    use objc2_app_kit::{NSApplicationActivationOptions, NSRunningApplication};
    NSRunningApplication::runningApplicationWithProcessIdentifier(process as i32)
        .is_some_and(|game| game.activateWithOptions(NSApplicationActivationOptions::ActivateAllWindows))
}
/// The game goes through X11, also on a desktop of Wayland, and is found by the number of its process
/// among the windows of the desktop; the desktop then does as for its own taskbar. A game that
/// speaks to Wayland itself is not to be reached.
#[cfg(target_os = "linux")]
pub fn show(process: u32) -> bool {
    use std::{ffi::c_long, ptr::null_mut};
    use x11_dl::xlib::{self, Xlib};
    let Ok(x) = Xlib::open() else { return false };
    // SAFETY: the connection is opened, used and closed here; every list that X gives is given back.
    unsafe {
        let screen = (x.XOpenDisplay)(std::ptr::null());
        if screen.is_null() {
            return false;
        }
        let before = (x.XSetErrorHandler)(Some(quiet));
        let atom = |name: &std::ffi::CStr| (x.XInternAtom)(screen, name.as_ptr(), xlib::False);
        let list = |window: xlib::Window, what: xlib::Atom, kind: xlib::Atom| {
            let (mut is, mut size, mut count, mut left, mut data) = (0, 0, 0, 0, null_mut());
            let rc = (x.XGetWindowProperty)(screen, window, what, 0, 1024, xlib::False, kind, &mut is, &mut size, &mut count, &mut left, &mut data);
            let mut all = Vec::new();
            if rc == 0 && !data.is_null() {
                if size == 32 {
                    all.extend((0..count as usize).map(|n| *data.cast::<std::ffi::c_ulong>().add(n)));
                }
                (x.XFree)(data.cast());
            }
            all
        };
        let root = (x.XDefaultRootWindow)(screen);
        let of = atom(c"_NET_WM_PID");
        let found = list(root, atom(c"_NET_CLIENT_LIST"), xlib::XA_WINDOW).into_iter().find(|window| list(*window, of, xlib::XA_CARDINAL).first() == Some(&process.into()));
        if let Some(window) = found {
            let mut event: xlib::XEvent = std::mem::zeroed();
            event.client_message = xlib::XClientMessageEvent {
                type_: xlib::ClientMessage,
                serial: 0,
                send_event: xlib::True,
                display: screen,
                window,
                message_type: atom(c"_NET_ACTIVE_WINDOW"),
                format: 32,
                // Two is what asks for the player and not for a program of its own accord.
                data: xlib::ClientMessageData::from([2 as c_long, 0, 0, 0, 0]),
            };
            (x.XSendEvent)(screen, root, xlib::False, xlib::SubstructureRedirectMask | xlib::SubstructureNotifyMask, &mut event);
            (x.XFlush)(screen);
        }
        // What went wrong is heard by now, and the window of the launcher has its own ear for that.
        (x.XCloseDisplay)(screen);
        (x.XSetErrorHandler)(before);
        found.is_some()
    }
}
/// A window may be gone by the moment it is asked: X would end the launcher for that.
#[cfg(target_os = "linux")]
unsafe extern "C" fn quiet(_: *mut x11_dl::xlib::Display, _: *mut x11_dl::xlib::XErrorEvent) -> i32 {
    0
}

fn signal(process: u32, signal: i32) {
    // SAFETY: the call takes two numbers; a process that is gone makes it fail and nothing more.
    unsafe { libc::kill(process as libc::pid_t, signal) };
}

/// Asks the game to end. Java runs its last tasks then, and one of them is the shutdown of the
/// world, which writes it down as the button «Save and Quit» does.
pub fn leave(process: u32) {
    signal(process, libc::SIGTERM);
}

/// Ends a game with everything it has started: an older Quilt shows its window in a process of its own.
pub fn end(process: u32) {
    let _ = std::process::Command::new("pkill").args(["-KILL", "-P", &process.to_string()]).status();
    signal(process, libc::SIGKILL);
}

/// Processor time in steps of 100 nanoseconds and bytes written by a process.
#[cfg(target_os = "linux")]
pub(crate) fn done(process: u32) -> Option<(u64, u64)> {
    let read = |name: &str| std::fs::read_to_string(format!("/proc/{process}/{name}")).ok();
    let stat = read("stat")?;
    // The name of the program stands in brackets and may hold anything; the numbers follow it.
    let mut after = stat.rsplit_once(')')?.1.split_whitespace().skip(11);
    let ticks = after.next()?.parse::<u64>().ok()? + after.next()?.parse::<u64>().ok()?;
    // SAFETY: a question of one number.
    let each = u64::try_from(unsafe { libc::sysconf(libc::_SC_CLK_TCK) }).ok().filter(|n| *n > 0)?;
    let written = read("io").and_then(|io| io.lines().find_map(|line| line.strip_prefix("wchar: ")?.trim().parse().ok()));
    Some((ticks * 10_000_000 / each, written.unwrap_or(0)))
}
#[cfg(target_os = "macos")]
pub(crate) fn done(process: u32) -> Option<(u64, u64)> {
    #[repr(C)]
    #[derive(Default)]
    struct Base {
        numer: u32,
        denom: u32,
    }
    extern "C" {
        fn mach_timebase_info(info: *mut Base) -> i32;
    }
    // SAFETY: the system fills the zeroed struct of the kind it is asked for, and the two numbers of the clock.
    unsafe {
        let mut used: libc::rusage_info_v4 = std::mem::zeroed();
        if libc::proc_pid_rusage(process as libc::c_int, libc::RUSAGE_INFO_V4, (&raw mut used).cast()) != 0 {
            return None;
        }
        let mut base = Base::default();
        if mach_timebase_info(&mut base) != 0 || base.denom == 0 {
            return None;
        }
        let nanos = (u128::from(used.ri_user_time) + u128::from(used.ri_system_time)) * u128::from(base.numer) / u128::from(base.denom);
        Some(((nanos / 100) as u64, used.ri_diskio_byteswritten))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_process_ends_when_it_is_asked_to() {
        use std::os::unix::process::ExitStatusExt;
        let mut game = std::process::Command::new("sleep").arg("60").spawn().unwrap();
        assert!(done(game.id()).is_some());
        leave(game.id());
        assert_eq!(game.wait().unwrap().signal(), Some(libc::SIGTERM));
        assert_eq!(window(std::process::id()), Window::None);
    }
}
