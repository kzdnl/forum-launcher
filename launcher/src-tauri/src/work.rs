//! Whether a process that should have ended still does something.

use crate::front::done;
use std::time::{Duration, Instant};

/// What a game that has closed its window, or no longer answers, still does: it may be saving the
/// world, and some never end after that and keep their memory and the files of the pack.
pub struct Work {
    process: u32,
    done: (u64, u64),
    looked: Instant,
    began: Instant,
    /// Since when it has done nothing at all, and since when it has written nothing.
    idle: Instant,
    silent: Instant,
}

impl Work {
    const IDLE: Duration = Duration::from_secs(15);
    const SILENT: Duration = Duration::from_secs(45);
    const LONGEST: Duration = Duration::from_secs(180);

    pub fn of(process: u32) -> Work {
        let now = Instant::now();
        Work { process, done: done(process).unwrap_or_default(), looked: now, began: now, idle: now, silent: now }
    }

    fn look(&mut self) {
        let now = Instant::now();
        let (cpu, written) = done(self.process).unwrap_or(self.done);
        if written != self.done.1 {
            (self.idle, self.silent) = (now, now);
        }
        // Threads that only wake up to look around take less than a twentieth of one core.
        if u128::from(cpu.saturating_sub(self.done.0)) * 100 * 20 > (now - self.looked).as_nanos() {
            self.idle = now;
        }
        (self.done, self.looked) = ((cpu, written), now);
    }

    /// Whether nothing more is to be expected of it.
    pub fn over(&mut self) -> bool {
        self.look();
        self.idle.elapsed() > Self::IDLE || self.silent.elapsed() > Self::SILENT || self.began.elapsed() > Self::LONGEST
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::front::end;

    #[test]
    fn a_process_that_works_is_told_from_one_that_waits() {
        let run = |line: &str| {
            let mut shell = std::process::Command::new(if cfg!(windows) { "cmd" } else { "sh" });
            #[cfg(windows)]
            std::os::windows::process::CommandExt::creation_flags(&mut shell, 0x0800_0000);
            shell.args([if cfg!(windows) { "/C" } else { "-c" }, line]).stdout(std::process::Stdio::null()).spawn().unwrap()
        };
        let (mut busy, mut idle) = if cfg!(windows) {
            (run("for /L %i in (1,1,100000000) do @rem"), run("ping -n 60 127.0.0.1"))
        } else {
            (run("while :; do :; done"), run("sleep 60"))
        };
        std::thread::sleep(Duration::from_millis(1500));
        let mut works = [Work::of(busy.id()), Work::of(idle.id())];
        let since = Instant::now();
        while since.elapsed().as_secs() < 3 {
            std::thread::sleep(Duration::from_millis(300));
            works.iter_mut().for_each(|w| assert!(!w.over()));
        }
        let quiet = works.map(|w| w.idle.elapsed().as_millis());
        end(busy.id());
        end(idle.id());
        assert!(quiet[0] < 1500 && quiet[1] > 2000, "{quiet:?}");
        assert!(!busy.wait().unwrap().success() && !idle.wait().unwrap().success());
        assert_eq!(done(u32::MAX - 7), None);
    }
}
