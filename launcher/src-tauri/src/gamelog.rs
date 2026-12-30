//! The game's log as plain lines. Mojang's own logging settings, which also guard the older
//! versions against Log4Shell, make the game write XML: every line of its log is an event there.
//! What Java, the loaders and a crash print by themselves stands between the events as it is.

/// Turns the log into plain lines piece by piece, as the game writes it.
#[derive(Default)]
pub struct Lines {
    /// The beginning of a line whose end has not come yet.
    rest: Vec<u8>,
    /// "[thread/LEVEL]: " of the event that is being read.
    head: String,
    /// Whether the text of an event is open, and whether its first line is still to come.
    open: bool,
    first: bool,
}

/// A line longer than this is no line of a log.
const LONGEST: usize = 256 << 10;
const ESCAPED: &str = "]]>]]&gt;<![CDATA[";

/// What follows a tag at the beginning of a text; the older versions write the tags in small letters.
fn after_tag<'a>(text: &'a str, tag: &str) -> Option<&'a str> {
    let begins = text.get(..tag.len())?.eq_ignore_ascii_case(tag);
    begins.then(|| &text[tag.len()..])
}

/// What a program printed under Forge of before 1.17: «[java.lang.Throwable:printStackTrace:643]: », the
/// place that printed it, stands before every line.
fn printed(text: &str) -> Option<&str> {
    let (place, said) = text.strip_prefix('[')?.split_once("]: ")?;
    let mut parts = place.rsplit(':');
    let line = parts.next()?;
    let (method, class) = (parts.next()?, parts.next()?);
    let whole = parts.next().is_none() && !method.is_empty() && class.contains('.') && !place.contains(char::is_whitespace);
    (whole && !line.is_empty() && line.bytes().all(|b| b.is_ascii_digit())).then_some(said)
}

fn attribute<'a>(tag: &'a str, name: &str) -> &'a str {
    let Some(at) = tag.find(&format!("{name}=\"")) else {
        return "";
    };
    let value = &tag[at + name.len() + 2..];
    value.split('"').next().unwrap_or_default()
}

impl Lines {
    /// The whole lines that a new piece of the log has brought.
    pub fn feed(&mut self, piece: &[u8]) -> Vec<String> {
        let mut out = Vec::new();
        self.rest.extend_from_slice(piece);
        let mut from = 0;
        while let Some(end) = self.rest[from..].iter().position(|&b| b == b'\n') {
            let line = String::from_utf8_lossy(&self.rest[from..from + end]).into_owned();
            self.take(line.trim_end_matches('\r'), &mut out);
            from += end + 1;
        }
        self.rest.drain(..from);
        if self.rest.len() > LONGEST {
            self.rest.clear();
        }
        out
    }

    /// What is left when the log has ended without a line break.
    pub fn end(&mut self) -> Vec<String> {
        let mut out = Vec::new();
        let line = String::from_utf8_lossy(&std::mem::take(&mut self.rest)).into_owned();
        if !line.is_empty() {
            self.take(&line, &mut out);
        }
        out
    }

    fn say(&mut self, text: &str, out: &mut Vec<String>) {
        let text = text.replace(ESCAPED, "]]>");
        let head = if std::mem::take(&mut self.first) { self.head.as_str() } else { "" };
        // A stack printed line by line is one stack.
        match printed(&text).filter(|_| !head.is_empty()) {
            Some(said) if text.starts_with("[java.lang.Throw") || text.starts_with("[java.lang.ThreadGroup:") => out.push(said.to_owned()),
            Some(said) => out.push(format!("{head}{said}")),
            None => out.push(format!("{head}{text}")),
        }
    }

    fn take(&mut self, line: &str, out: &mut Vec<String>) {
        let mut rest = line;
        loop {
            if self.open {
                let Some(end) = rest.find("]]></") else {
                    return self.say(rest, out);
                };
                // A stack ends with a line that holds nothing but the end.
                if end > 0 || self.first {
                    self.say(&rest[..end], out);
                }
                self.open = false;
                rest = rest[end..].split_once('/').and_then(|(_, tag)| tag.split_once('>')).map_or("", |(_, more)| more);
                continue;
            }
            let text = rest.trim_start();
            if let Some(event) = after_tag(text, "<log4j:event ") {
                let (tag, more) = event.split_once('>').unwrap_or((event, ""));
                self.head = format!("[{}/{}]: ", attribute(tag, "thread"), attribute(tag, "level"));
                rest = more;
            } else if let Some(more) = after_tag(text, "<log4j:message><![cdata[") {
                (self.open, self.first) = (true, true);
                rest = more;
            } else if let Some(more) = after_tag(text, "<log4j:throwable><![cdata[") {
                (self.open, self.first) = (true, false);
                rest = more;
            } else if after_tag(text, "<log4j:").is_some() || after_tag(text, "</log4j:").is_some() {
                rest = text.split_once('>').map_or("", |(_, more)| more);
            } else if let Some(at) = rest.to_ascii_lowercase().find("<log4j:event ").filter(|_| rest.starts_with("Exception in thread ")) {
                // Java names the thread itself, and its stack comes as events.
                out.push(rest[..at].trim_end().to_owned());
                rest = &rest[at..];
            } else {
                // The end of an event whose beginning was cut off is no part of its text.
                let plain = rest.split("]]></log4j:").next().unwrap_or(rest);
                if !plain.is_empty() || rest.is_empty() && line.is_empty() {
                    out.push(plain.to_owned());
                }
                return;
            }
        }
    }
}

/// The line with which Minecraft of every version begins to close: what follows is the world being saved.
#[cfg(desktop)]
pub fn stopping(line: &str) -> bool {
    line.trim_end().ends_with("]: Stopping!")
}

/// Whether the player has closed the game and it has kept their world: a library of the sound or of the
/// video that falls while everything is put away after that takes nothing from them.
#[cfg(desktop)]
pub fn left_well(log: &str) -> bool {
    let lines: Vec<&str> = log.lines().collect();
    let Some(at) = lines.iter().rposition(|line| stopping(line)) else { return false };
    let after = &lines[at..];
    let told = |words: &str| after.iter().any(|line| line.contains(words));
    !told("---- Minecraft Crash Report ----") && !told("/FATAL]") && (!told("]: Stopping server") || told("All dimensions are saved"))
}

/// A whole log, or its end, as plain text.
pub fn plain(log: &[u8]) -> String {
    let mut lines = Lines::default();
    let mut out = lines.feed(log);
    out.extend(lines.end());
    out.join("\n")
}

/// How far a game has come, by its whole log.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct Story {
    /// The game has shown its menu.
    pub menu: bool,
    /// So many seconds passed from its first line to the menu.
    pub loaded: u64,
    /// For so many seconds it went on after that.
    pub played: u64,
    /// The player has opened a world or joined a server.
    pub world: bool,
}

impl Story {
    /// The game ran for so long: a quiet menu writes no lines, and its log alone tells too little.
    pub fn over(mut self, ran: std::time::Duration) -> Self {
        if self.menu {
            self.played = self.played.max(ran.as_secs().saturating_sub(self.loaded));
        }
        self
    }
}

pub fn story(log: &std::path::Path) -> Story {
    use std::io::{BufRead, BufReader};
    let mut told = Story::default();
    let Ok(file) = std::fs::File::open(log) else { return told };
    let (mut now, mut menu, mut first) = (0u64, 0u64, 0u64);
    let mut raw = Vec::new();
    let mut lines = BufReader::with_capacity(1 << 16, file);
    while lines.read_until(b'\n', &mut raw).is_ok_and(|n| n > 0) {
        let line = String::from_utf8_lossy(&raw);
        if let Some((_, rest)) = line.split_once("timestamp=\"") {
            now = rest.split('"').next().and_then(|t| t.parse().ok()).unwrap_or(now);
            if first == 0 {
                first = now;
            }
        }
        // The sound comes up, or fails to, when everything is loaded, a moment before the menu.
        if !told.menu && ["Sound engine started", "SoundSystem...", "Sound Library Loader", "Error starting SoundSystem", "OpenAL initialized"].iter().any(|w| line.contains(w)) {
            (told.menu, menu) = (true, now);
        }
        told.world |= ["Starting integrated minecraft server", "Connecting to ", "logged in with entity id"].iter().any(|w| line.contains(w));
        raw.clear();
    }
    told.played = now.saturating_sub(menu) / 1000 * u64::from(told.menu);
    told.loaded = menu.saturating_sub(first) / 1000;
    told
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_log_tells_how_far_the_game_has_come() {
        let home = tempfile::tempdir().unwrap();
        let log = home.path().join("game-latest.log");
        assert_eq!(story(&log), Story::default());
        let event = |time: u64, text: &str| format!("<log4j:Event logger=\"x\" timestamp=\"{time}\" level=\"INFO\" thread=\"main\">\r\n<log4j:Message><![CDATA[{text}]]></log4j:Message>\r\n</log4j:Event>\r\n");
        std::fs::write(&log, event(1_000_000, "Loading 200 mods") + &event(1_300_000, "x")).unwrap();
        assert_eq!(story(&log), Story::default(), "a big pack may load for long");
        std::fs::write(&log, event(1_000_000, "Sound engine started") + &event(1_090_500, "x")).unwrap();
        assert_eq!(story(&log), Story { menu: true, loaded: 0, played: 90, world: false });
        std::fs::write(&log, event(1_000_000, "Loading") + &event(1_042_000, "OpenAL initialized")).unwrap();
        assert_eq!(story(&log).loaded, 42);
        std::fs::write(&log, event(1_000, "Starting up SoundSystem...") + &event(5_000, "Starting integrated minecraft server version 1.12.2")).unwrap();
        assert_eq!(story(&log), Story { menu: true, loaded: 0, played: 4, world: true });
        // A player who only stands in the menu.
        let ran = std::time::Duration::from_secs(300);
        assert_eq!(story(&log).over(ran).played, 300);
        assert_eq!(Story { menu: true, loaded: 40, ..Default::default() }.over(ran).played, 260);
        assert_eq!(Story::default().over(ran), Story::default());
    }

    /// The words are those of a 1.16.5 with Forge 36.2.34.
    #[test]
    fn a_stack_printed_line_by_line_is_a_stack() {
        let event = |text: &str| format!("<log4j:Event logger=\"STDERR\" timestamp=\"1\" level=\"INFO\" thread=\"main\">\n<log4j:Message><![CDATA[{text}]]></log4j:Message>\n</log4j:Event>\n");
        let log = format!(
            "Exception in thread \"Render thread\"   {}{}{}{}{}",
            event("[java.lang.ThreadGroup:uncaughtException:1052]: java.lang.RuntimeException: x"),
            event("[java.lang.Throwable:printStackTrace:643]: Caused by: java.lang.NoClassDefFoundError: customskinloader/fake/itf/IFakeIResourceManager$V1"),
            event("[java.lang.Throwable:printStackTrace:643]: \tat java.lang.ClassLoader.defineClass1(Native Method)"),
            event("[net.minecraft.util.registry.Bootstrap:func_179870_a:123]: ---- Minecraft Crash Report ----"),
            event("[voicechat] Loading: 5]: x"),
        );
        let lines = plain(log.as_bytes());
        assert_eq!(lines.lines().filter(|l| !l.is_empty()).collect::<Vec<_>>(), [
            "Exception in thread \"Render thread\"",
            "java.lang.RuntimeException: x",
            "Caused by: java.lang.NoClassDefFoundError: customskinloader/fake/itf/IFakeIResourceManager$V1",
            "\tat java.lang.ClassLoader.defineClass1(Native Method)",
            "[main/INFO]: ---- Minecraft Crash Report ----",
            "[main/INFO]: [voicechat] Loading: 5]: x",
        ]);
        let fall = lines.split("[main/INFO]").next().unwrap();
        assert_eq!(crate::crash::ours(fall), Some(crate::crash::Ours::Skins));
    }

    #[cfg(desktop)]
    #[test]
    fn a_game_that_was_left_has_not_fallen() {
        let left = "[Render thread/INFO]: Connecting to x\n[Render thread/INFO]: Stopping!\n";
        assert!(left_well(left) && !left_well("[Render thread/INFO]: Connecting to x\n"));
        let world = format!("{left}[Server thread/INFO]: Stopping server\n[Server thread/INFO]: Saving worlds\n");
        assert!(!left_well(&world), "the world may not have been kept");
        assert!(left_well(&format!("{world}[Server thread/INFO]: ThreadedAnvilChunkStorage: All dimensions are saved\n")));
        assert!(!left_well(&format!("{left}---- Minecraft Crash Report ----\n")));
    }

    const XML: &str = concat!(
        "  <log4j:Event logger=\"net.minecraft.client.gui.screens.ConnectScreen\" timestamp=\"1798132039212\" level=\"INFO\" thread=\"Render thread\">\r\n",
        "    <log4j:Message><![CDATA[Connecting to mc.example.org, 25565]]></log4j:Message>\r\n",
        "  </log4j:Event>\r\n",
        "[LWJGL] printed by itself\r\n",
        "  <log4j:Event logger=\"Mixin\" timestamp=\"1798132039213\" level=\"ERROR\" thread=\"main\">\n",
        "    <log4j:Message><![CDATA[Mixin apply for mod somemod failed\nsecond line ]]>]]&gt;<![CDATA[ kept]]></log4j:Message>\n",
        "    <log4j:Throwable><![CDATA[java.lang.IllegalStateException: no\n\tat a.B.c(B.java:1)\n\nCaused by: d\n]]></log4j:Throwable>\n",
        "  </log4j:Event>\n",
    );

    #[test]
    fn events_become_lines() {
        let want = [
            "[Render thread/INFO]: Connecting to mc.example.org, 25565",
            "[LWJGL] printed by itself",
            "[main/ERROR]: Mixin apply for mod somemod failed",
            "second line ]]> kept",
            "java.lang.IllegalStateException: no",
            "\tat a.B.c(B.java:1)",
            "",
            "Caused by: d",
        ];
        assert_eq!(plain(XML.as_bytes()), want.join("\n"));
        // The same in pieces of any size, as the watcher reads them.
        for size in [1, 7, 64] {
            let mut lines = Lines::default();
            let mut got = Vec::new();
            for piece in XML.as_bytes().chunks(size) {
                got.extend(lines.feed(piece));
            }
            got.extend(lines.end());
            assert_eq!(got, want);
        }
    }

    #[test]
    fn older_and_plain_logs_are_read_too() {
        let old = "<log4j:event logger=\"bcy\" timestamp=\"1\" level=\"INFO\" thread=\"Server thread\"><log4j:message><![CDATA[Started on 39999]]></log4j:message></log4j:event>\nplain [12:00:01] [Server thread/INFO]: Stopping server\n";
        assert_eq!(plain(old.as_bytes()), "[Server thread/INFO]: Started on 39999\nplain [12:00:01] [Server thread/INFO]: Stopping server");
        // The end of a long log may begin in the middle of an event.
        assert_eq!(plain(b"\tat x.Y.z(Y.java:2)\n]]></log4j:Throwable>\n  </log4j:Event>\nlast"), "\tat x.Y.z(Y.java:2)\nlast");
    }
}
