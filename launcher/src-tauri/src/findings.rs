//! What the loaders say of the mods they refuse, and which mod's code a game fell in.
//!
//! The rules and their tests are taken from Millida Launcher (https://github.com/millida/launcher,
//! GPL-3.0, tree f50416e6403844c3570b358972b780d1ba3e8a26: engine/game/crashcause.rs), whose authors have checked them against the crashes of their players.
//! Changed for mcLauncher: only what a repair needs is kept, and the mods of this launcher
//! stand in place of theirs.
/// A line of the log sets the level for itself and for what goes on after it (a stack, «Caused by»):
/// `Some(true)` for a warning or a note the game lived through, `Some(false)` for an error or a crash
/// report, `None` when it changes nothing.
fn sets_benign(line: &str) -> Option<bool> {
    let t = line.trim_start();
    let low = t.to_lowercase();
    if low.starts_with("---- ")
        || low.starts_with("-- ")
        || low.starts_with("description:")
        || low.starts_with("exception in thread")
        || low.starts_with("# a fatal error")
    {
        return Some(false);
    }
    if is_thread_dump_entry(t) {
        return Some(true);
    }
    if !t.starts_with('[') {
        return None;
    }
    let head: String = low.chars().take(160).collect();
    const BENIGN: [&str; 7] = ["/warn]", "/info]", "/debug]", "/trace]", "[warn]", "[info]", "[debug]"];
    const FATAL: [&str; 6] = ["/error]", "/fatal]", "[error]", "[fatal]", "[severe]", "/severe]"];
    if BENIGN.iter().any(|m| head.contains(m)) {
        return Some(true);
    }
    if FATAL.iter().any(|m| head.contains(m)) {
        return Some(is_handled(&low));
    }
    None
}
/// Written under ERROR by code that caught the failure and went on: one broken file of a pack or of a
/// mod is skipped, the rest loads. Every line here was checked against 757 crash logs (25.12.2026):
/// the games lived on for minutes after it.
const HANDLED_FAILURES: [&str; 10] = [
    "]: parsing error loading recipe ",
    "]: failed to load model ",
    "]: failed to load function ",
    "]: couldn't parse element ",
    "]: couldn't parse data file ",
    "]: couldn't read tag list ",
    "]: unable to parse animation: ",
    "]: unable to apply palette to ",
    "]: using missing texture, unable to load ",
    "]: error starting soundsystem. turning off sounds",
];
/// «Couldn't load pack metadata», «Couldn't load file/Glowing Ores.zip pack metadata: Pack declares
/// support for version newer than 64»: the game skips the pack, or takes it as made for another version.
const PACK_METADATA: [&str; 2] = [" pack metadata", " overlays metadata"];
fn is_handled(low: &str) -> bool {
    HANDLED_FAILURES.iter().any(|m| low.contains(m))
        || (low.contains("]: couldn't load ") && PACK_METADATA.iter().any(|m| low.contains(m)))
}
/// The game reached its menu: the sound is up and the textures are put together.
fn startup_finished(low: &str) -> bool {
    low.contains("sound engine started") || low.contains("-atlas") || low.contains("[chat]")
}
const DAY_SECS: u32 = 24 * 60 * 60;
/// An error the game went on this long after is not what ended it.
const OUTLIVED_SECS: u32 = 60;
/// The time of day a log line starts with: «[12:00:00]», «[25сент.2026 13:29:03.409]».
fn clock_of(line: &str) -> Option<u32> {
    let head = line.trim_start().strip_prefix('[')?.split(']').next()?;
    let mut parts = head.rsplit(' ').next()?.split(':');
    let mut next = |max: u32| parts.next().and_then(|p| p.get(..2)).and_then(|p| p.parse::<u32>().ok()).filter(|n| *n < max);
    Some(next(24)? * 3600 + next(60)? * 60 + next(61)?)
}
/// Which errors of a log the game outlived. The launch that ended before the menu has none: a loader
/// that could not load the mods keeps its error screen open for as long as the player looks at it.
struct Outlived<'a> {
    lines: &'a [&'a str],
    end: Option<u32>,
}
impl<'a> Outlived<'a> {
    fn of(lines: &'a [&'a str], text: &str) -> Self {
        let end = startup_finished(&text.to_lowercase()).then(|| lines.iter().rev().find_map(|l| clock_of(l))).flatten();
        Self { lines, end }
    }

    fn has(&self, at: usize) -> bool {
        let Some(end) = self.end else { return false };
        let Some(head) = (0..=at).rev().find(|i| self.lines[*i].trim_start().starts_with('[')) else { return false };
        // What the launcher captured of the game may carry no time; the game's own log repeats the line with it.
        let same = |l: &&&str| l.ends_with(self.lines[head].trim());
        let when = clock_of(self.lines[head]).or_else(|| self.lines[head + 1..].iter().filter(same).find_map(|l| clock_of(l)));
        when.is_some_and(|w| (end + DAY_SECS - w) % DAY_SECS > OUTLIVED_SECS)
    }
}
/// The head of one thread in a watchdog "Thread Dump" (`ThreadInfo.toString`): the dump lists every
/// living thread, so a frame under it is a bystander, not the code that failed.
fn is_thread_dump_entry(line: &str) -> bool {
    let t = line.strip_prefix("Threads: ").unwrap_or(line);
    let Some(rest) = t.strip_prefix('"') else {
        return false;
    };
    rest.contains("\" ") && (rest.contains(" Id=") || rest.contains(" prio="))
}
/// The lines, each with whether it is only a warning.
fn with_levels(text: &str) -> Vec<(&str, bool)> {
    let mut benign = false;
    text.lines()
        .map(|l| {
            if let Some(b) = sets_benign(l) {
                benign = b;
            }
            (l, benign)
        })
        .collect()
}
/// What a game without a session of Mojang or without a network writes as an error at every start and plays on.
pub fn is_offline_noise(low: &str) -> bool {
    // The network's noise as well: without it a game writes this at each start.
    const NOISE: [&str; 11] = [
        "realms authentication error",
        "realmsserviceexception",
        "could not retrieve profile key pair",
        "invalidcredentialsexception",
        "failed to parse into signedjwt",
        "couldn't connect to realms",
        "failed to fetch realms feature flags",
        "minecraftclienthttpexception",
        "stopmodreposts.org",
        "java.net.socketexception",
        "java.net.unknownhostexception",
    ];
    NOISE.iter().any(|m| low.contains(m))
}
/// For each line, whether it is such noise or its stack: up to the next line with a head of its own.
fn offline_noise_mask(lines: &[&str]) -> Vec<bool> {
    let mut on = false;
    lines
        .iter()
        .map(|l| {
            let t = l.trim_start();
            let low = t.to_lowercase();
            if t.starts_with('[') {
                on = is_offline_noise(&low);
            } else if is_offline_noise(&low) {
                on = true;
            }
            on
        })
        .collect()
}
/// «at pkg.Class.method(File.java:1)» without the module Forge («TRANSFORMER/minecraft@1.20.1/…») and
/// Fabric («knot//…») put before it.
fn frame_method(line: &str) -> Option<String> {
    let rest = line.trim_start().strip_prefix("at ")?;
    let call = rest.split('(').next().unwrap_or(rest).trim();
    let path = call.rsplit('/').next().unwrap_or(call);
    (!path.is_empty()).then(|| path.to_string())
}
/// Packages that prove nothing: the game, the loaders, Java. Every fall goes through them, and the first
/// frame past them answers for it.
const FRAMEWORK: [&str; 21] = [
    "java.", "javax.", "jdk.", "sun.", "com.sun.", "net.minecraft.", "com.mojang.", "org.lwjgl.",
    "net.fabricmc.", "org.quiltmc.", "net.minecraftforge.", "net.neoforged.", "cpw.mods.",
    "org.spongepowered.", "com.google.", "it.unimi.", "io.netty.", "org.apache.", "com.llamalad7.",
    "oshi.", "org.slf4j.",
];
/// Whether a class («net/minecraft/world/Level») is the game's, a loader's or Java's own.
pub fn is_platform_class(class: &str) -> bool {
    let name = class.replace('/', ".");
    FRAMEWORK.iter().any(|p| name.starts_with(p))
}

/// The mod whose mixin stands in a method of the game: «handler$zza000$sodium$render».
fn mixin_owner(method: &str) -> Option<String> {
    let name = method.rsplit('.').next()?;
    let parts: Vec<&str> = name.split('$').collect();
    if parts.len() < 4 || parts[0].is_empty() || !parts[0].chars().all(|c| c.is_ascii_alphabetic()) {
        return None;
    }
    let tag = parts[1];
    let digits = tag.chars().rev().take(3).filter(|c| c.is_ascii_digit()).count();
    if !(4..=8).contains(&tag.len()) || digits != 3 || parts[2].is_empty() {
        return None;
    }
    Some(parts[2].to_lowercase())
}
const MIXIN_FAILURES: [&str; 7] = [
    "mixin apply failed",
    "mixinapplyerror",
    "mixintransformererror",
    "mixinprepareerror",
    "invalidinjectionexception",
    "injectionerror",
    "critical injection failure",
];
/// Whether the line names an exception of Java: «java.lang.IllegalStateException: …», «Caused by: net.foo.BarError».
fn is_exception_line(line: &str) -> bool {
    let t = line.trim();
    if t.starts_with("at ") || t.is_empty() {
        return false;
    }
    t.split(|c: char| c.is_whitespace() || c == ':' || c == '(' || c == '[')
        .any(|tok| {
            let tok = tok.trim_matches(|c: char| !c.is_alphanumeric() && c != '.' && c != '$' && c != '_');
            tok.contains('.')
                && !tok.starts_with('.')
                && (tok.ends_with("Exception") || tok.ends_with("Error") || tok.ends_with("Throwable"))
        })
}
/// Fabric lists optional mods it would like as "recommends …, which is missing!"
/// under a WARN and starts anyway: such a line is never why the game stopped.
fn is_recommendation(low: &str) -> bool {
    low.contains(" recommends ")
}
/// The first exception that may have ended the game: not a warning, not offline noise and not one
/// the game went on after. The first error of the log used to be
/// taken whatever came next: half of the games it was said to have ended ran on for five minutes and more
/// (25.12.2026).
fn first_unhandled(lines: &[&str], levels: &[(&str, bool)], text: &str) -> Option<usize> {
    let noise = offline_noise_mask(lines);
    let outlived = Outlived::of(lines, text);
    let mut candidates = levels
        .iter()
        .enumerate()
        .filter(|(i, (l, benign))| !benign && !noise.get(*i).copied().unwrap_or(false) && is_exception_line(l))
        .map(|(i, _)| i);
    candidates.find(|i| !outlived.has(*i))
}
/// A mod as a loader names it: `name` is what it quoted (a title on Fabric and
/// Quilt, the id on Forge and NeoForge), `id` the mod id.
#[derive(Debug, Clone, PartialEq)]
pub struct ModRef {
    pub name: String,
    pub id: String,
}
impl ModRef {
    fn same(name: &str) -> Self {
        Self { name: name.to_string(), id: name.to_lowercase() }
    }
}
/// What a loader said stopped it, one line at a time. `range` is always in the
/// predicate syntax of the site's replacement (`>=1.2 <2`, `*`), whatever notation
/// the loader printed.
#[derive(Debug, Clone, PartialEq)]
pub enum LoaderFinding {
    MissingMinecraft,
    /// `by` needs `dep` in `range`; `present` is the version found, `None`
    /// when it is not installed at all.
    Requires { by: ModRef, dep: ModRef, range: String, present: Option<String> },
    /// `by` refuses to run next to `other`. `instead` is the range of the other's versions it would
    /// take: `None` when it takes none at all, an empty text when the loader does not tell.
    Incompatible { by: ModRef, other: ModRef, instead: Option<String> },
    /// The mixins of `by` did not apply.
    MixinFailed { by: ModRef },
    /// A jar in mods/ built for another loader.
    WrongLoader { file: String, loader: String },
    /// A jar in mods/ built for another version of the game: Forge names the
    /// newer language provider the jar asks for, not the game version.
    WrongGame { file: String },
    /// One mod id in several files.
    Duplicate { id: String, files: Vec<String> },
    /// The loader says this mod did not start: Fabric names the mod whose entrypoint threw, Forge
    /// and NeoForge the one whose loading did.
    FailedToLoad { by: ModRef },
    /// Two files bring the same package and Java refuses both: «Modules a and b export package p to
    /// module c». 1 054 starts in the week to 24.12.2026 ended on it as "unknown".
    PackageClash { a: String, b: String, package: String },
    /// «Suspected Mods» of a crash report: the game's guess from the stack.
    Suspected { by: ModRef },
}
/// Requirements that are about the game or the loader rather than a mod: the
/// jar is built for another version, and no download of a mod satisfies them.
pub fn is_platform_id(id: &str) -> bool {
    matches!(
        id,
        "minecraft" | "java" | "fabricloader" | "fabric-loader" | "quilt_loader" | "quilt-loader" | "forge" | "neoforge" | "javafml" | "fml"
    )
}
/// Every `'…'` in the text with what follows it: `(id)` right after the quote
/// makes it a title with an id, as Fabric and Quilt print mods.
fn quoted_ref(s: &str) -> Option<(ModRef, &str)> {
    let start = s.find('\'')? + 1;
    // «Xaero's Minimap»: a quote inside a word ends nothing. «Create: Steam 'n' Rails» has more of
    // them: the name goes on to the quote its id stands after.
    let ends = |i: usize| !s[i + 1..].starts_with(char::is_alphanumeric);
    let quotes = || s[start..].match_indices('\'').map(|(i, _)| start + i).filter(|i| ends(*i));
    let titled = |i: &usize| s[i + 1..].strip_prefix(" (").and_then(|id| id.split_once(')')).is_some_and(|(id, _)| !id.is_empty() && !id.contains([' ', '\'']));
    let end = quotes().find(titled).or_else(|| quotes().next())?;
    let name = s[start..end].trim();
    if name.is_empty() || name.len() > 80 {
        return None;
    }
    let rest = &s[end + 1..];
    let trimmed = rest.trim_start();
    if let Some(inner) = trimmed.strip_prefix('(') {
        if let Some(close) = inner.find(')') {
            let id = inner[..close].trim();
            if !id.is_empty() && id.len() <= 64 && !id.contains(' ') {
                let consumed = rest.len() - trimmed.len() + close + 2;
                return Some((ModRef { name: name.to_string(), id: id.to_lowercase() }, &rest[consumed..]));
            }
        }
    }
    Some((ModRef::same(name), rest))
}
/// The mod after « of »: `mod 'Sodium' (sodium)`, `'Sodium' (sodium)` or a bare
/// id as Fabric prints a mod that is not installed (`fabric-api, which…`).
fn target_ref(s: &str) -> Option<(ModRef, &str)> {
    let t = s.trim_start();
    let t = t.strip_prefix("mod ").unwrap_or(t);
    if t.starts_with('\'') {
        return quoted_ref(t);
    }
    let end = t.find([',', '!', ' ', ';']).unwrap_or(t.len());
    let id = t[..end].trim();
    let ok = !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'));
    ok.then(|| (ModRef::same(id), &t[end..]))
}
fn bump(v: &str) -> String {
    v.parse::<u64>().map(|n| (n + 1).to_string()).unwrap_or_else(|_| v.to_string())
}
/// A Maven range as Forge and NeoForge print it (`[5.8.1,)`, `[1.20,1.21)`,
/// `[1.0]`, a bare `1.0`) in the predicate syntax. A bare version is Maven's
/// «recommended» — any version passes it, the named one is only preferred.
fn maven_range(spec: &str) -> String {
    let s = spec.trim();
    let first = match s.find("],").or_else(|| s.find("),")) {
        Some(i) => &s[..=i],
        None => s,
    };
    let (open, close) = (first.chars().next(), first.chars().last());
    if !matches!(open, Some('[') | Some('(')) || !matches!(close, Some(']') | Some(')')) {
        return if first.is_empty() { "*".into() } else { format!(">={}", first) };
    }
    let inner = &first[1..first.len() - 1];
    let Some((lo, hi)) = inner.split_once(',') else {
        return format!("={}", inner.trim());
    };
    let mut parts: Vec<String> = vec![];
    if !lo.trim().is_empty() {
        parts.push(format!("{}{}", if open == Some('[') { ">=" } else { ">" }, lo.trim()));
    }
    if !hi.trim().is_empty() {
        parts.push(format!("{}{}", if close == Some(']') { "<=" } else { "<" }, hi.trim()));
    }
    if parts.is_empty() { "*".into() } else { parts.join(" ") }
}
/// The version phrase of a Fabric or Quilt requirement in predicate syntax.
fn phrase_range(phrase: &str) -> String {
    let p = phrase.trim().trim_end_matches(',');
    let tok = |s: &str| s.split_whitespace().next().unwrap_or("").to_string();
    if p.is_empty() || p == "any version" {
        return "*".into();
    }
    if let Some(rest) = p.strip_prefix("any version between ") {
        let (a, b) = rest.split_once(" and ").unwrap_or((rest, ""));
        let lo = if a.contains("(exclusive)") { ">" } else { ">=" };
        let hi = if b.contains("(exclusive)") { "<" } else { "<=" };
        return format!("{}{} {}{}", lo, tok(a), hi, tok(b));
    }
    for (prefix, op) in [
        ("any version after ", ">"),
        ("any version above ", ">"),
        ("any version before ", "<"),
        ("any version below ", "<"),
        ("at least version ", ">="),
        ("a version in the range ", ""),
    ] {
        if let Some(rest) = p.strip_prefix(prefix) {
            return if op.is_empty() { maven_range(rest) } else { format!("{}{}", op, tok(rest)) };
        }
    }
    if let Some(rest) = p.strip_prefix("any ").and_then(|r| r.strip_suffix(" version")) {
        let nums: Vec<&str> = rest.trim_end_matches(".x").split('.').collect();
        return match nums.as_slice() {
            [major] => format!(">={} <{}", major, bump(major)),
            [major, minor] => format!(">={}.{} <{}.{}", major, minor, major, bump(minor)),
            _ => "*".into(),
        };
    }
    if let Some(rest) = p.strip_prefix("version ") {
        let v = tok(rest);
        if rest.contains("or later") || rest.contains("or any newer") {
            return format!(">={}", v);
        }
        if rest.contains("or earlier") || rest.contains("or any earlier") {
            return format!("<={}", v);
        }
        if v.starts_with(['>', '<', '=', '~', '^']) {
            return v;
        }
        return format!("={}", v);
    }
    "*".into()
}
/// The versions outside of a refused range.
fn outside(range: &str) -> Option<String> {
    if range == ">=0" {
        return None;
    }
    let turn = |clause: &str| {
        let turned = [(">=", "<"), ("<=", ">"), (">", "<="), ("<", ">=")].iter().find_map(|(sign, other)| clause.strip_prefix(sign).map(|v| format!("{other}{v}")));
        turned.or_else(|| clause.strip_prefix('=').map(|v| format!("<{v} || >{v}")))
    };
    let all: Option<Vec<String>> = range.split_whitespace().map(turn).collect();
    Some(all.unwrap_or_default().join(" || "))
}
/// The same by the words of Fabric or Quilt.
fn outside_of(phrase: &str) -> Option<String> {
    let phrase = phrase.trim().replace("all versions", "any version");
    if phrase == "any version" { None } else { outside(&phrase_range(&phrase)) }
}
/// Fabric/Quilt: «Mod 'Iris' (iris) 1.7.0 requires version 0.5.8 or later of
/// mod 'Sodium' (sodium), but only the wrong version is present: 0.5.3!».
fn fabric_requirement(line: &str) -> Option<LoaderFinding> {
    let low = line.to_lowercase();
    if is_recommendation(&low) {
        return None;
    }
    let (verb, is_break) = [(" is incompatible with ", true), (" breaks with ", true), (" requires ", false)]
        .into_iter()
        .find(|(v, _)| line.contains(v))?;
    let at = line.find(verb)?;
    let (by, _) = quoted_ref(&line[..at])?;
    let rest = &line[at + verb.len()..];
    let of = rest.find(" of ");
    let (dep, tail) = target_ref(of.map(|i| &rest[i + 4..]).unwrap_or(rest))?;
    if is_break {
        return Some(LoaderFinding::Incompatible { by, other: dep, instead: outside_of(of.map_or("any version", |i| &rest[..i])) });
    }
    let of = of?;
    let phrase = rest[..of].trim_start_matches("transitively ").trim();
    let present = tail.find("present: ").map(|i| {
        tail[i + "present: ".len()..].trim().trim_end_matches('!').split(',').next().unwrap_or("").trim().to_string()
    });
    Some(LoaderFinding::Requires { by, dep, range: phrase_range(phrase), present })
}
/// Quilt names the mods by their titles and without quotes: «Farmer's Delight requires at
/// least version 2.0 or any newer version of Fabric API, but only a different version is
/// present: 1.9». One it does not have at all is named by its id.
fn quilt_requirement(line: &str) -> Option<LoaderFinding> {
    let (head, tail) = [", which is missing!", ", but only a different version is present:", ", but only different versions are present!", ", but an incompatible version is present:", ", but only incompatible versions are present!"]
        .into_iter()
        .find_map(|t| line.trim().split_once(t))?;
    let (by, rest, is_break) = [(" transitively requires ", false), (" requires ", false), (" breaks with ", true), (" breaks ", true)]
        .into_iter()
        .find_map(|(verb, is_break)| head.split_once(verb).map(|(by, rest)| (by.trim(), rest, is_break)))?;
    let (phrase, dep) = rest.split_once(" of ")?;
    let title = |name: &str| (!name.is_empty() && name.len() <= 80).then(|| ModRef { name: name.to_owned(), id: name.to_lowercase().replace(' ', "_") });
    let (by, dep) = (title(by)?, title(dep.trim())?);
    if is_break {
        return Some(LoaderFinding::Incompatible { by, other: dep, instead: outside_of(phrase) });
    }
    let range = match phrase.strip_prefix("version ").unwrap_or(phrase) {
        // An open end of a range is a question mark: [2.0, ?).
        list if list.starts_with(['[', '(']) => maven_range(&list.replace('?', "")),
        list if list.contains(',') => "*".into(),
        _ => phrase_range(&phrase.replace('?', "")),
    };
    let present = Some(tail.trim().to_owned()).filter(|v| !v.is_empty());
    // Several are there and none of them fits: the version is not told, yet the mod is not missing.
    let present = present.or_else(|| line.contains("versions are present!").then(|| "?".to_owned()));
    Some(LoaderFinding::Requires { by, dep, range, present })
}
/// Forge 1.13+ and NeoForge: «Mod ID: 'craftedcore', Requested by: 'walkers',
/// Expected range: '[5.8.1,)', Actual version: '[MISSING]'».
fn forge_requirement(line: &str) -> Option<LoaderFinding> {
    let field = |key: &str| -> Option<String> {
        let rest = &line[line.find(key)? + key.len()..];
        let start = rest.find('\'')? + 1;
        let end = rest[start..].find('\'')? + start;
        Some(rest[start..end].trim().to_string())
    };
    let dep = field("Mod ID:")?;
    let by = field("Requested by:")?;
    let range = field("Expected range:").map(|r| maven_range(&r)).unwrap_or_else(|| "*".into());
    let actual = field("Actual version:");
    if dep == "minecraft" && actual.as_deref().is_some_and(|v| v.eq_ignore_ascii_case("[missing]")) {
        return Some(LoaderFinding::MissingMinecraft);
    }
    let present = actual.filter(|v| !v.eq_ignore_ascii_case("[missing]") && !v.eq_ignore_ascii_case("null"));
    Some(LoaderFinding::Requires { by: ModRef::same(&by), dep: ModRef::same(&dep), range, present })
}
/// Forge 1.12: «Mod jeresources (Just Enough Resources) requires [jei@[4.15,)]».
fn legacy_forge_requirements(line: &str, out: &mut Vec<LoaderFinding>) {
    let Some(at) = line.find(" requires ") else { return };
    let Some(open) = line[at..].find('[').map(|i| at + i) else { return };
    let head = &line[..at];
    let Some(mod_at) = head.rfind("mod ").max(head.rfind("Mod ")) else { return };
    let by = line[mod_at + 4..at].split_whitespace().next().unwrap_or("");
    if by.is_empty() || by.contains('\'') {
        return;
    }
    let Some(close) = line.rfind(']') else { return };
    if close <= open {
        return;
    }
    let list = &line[open + 1..close];
    let mut depth = 0i32;
    let mut item = String::new();
    let mut items: Vec<String> = vec![];
    for c in list.chars() {
        match c {
            '[' | '(' => depth += 1,
            ']' | ')' => depth -= 1,
            ',' if depth == 0 => {
                items.push(std::mem::take(&mut item));
                continue;
            }
            _ => {}
        }
        item.push(c);
    }
    items.push(item);
    for it in items {
        let it = it.trim();
        let Some((id, range)) = it.split_once('@') else { continue };
        let id = id.trim();
        if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.')) {
            continue;
        }
        out.push(LoaderFinding::Requires { by: ModRef::same(by), dep: ModRef::same(id), range: maven_range(range), present: None });
    }
}
/// NeoForge: «Mod 'iris' is incompatible with 'embeddium', versions: '[0,)'».
fn forge_incompatibility(line: &str) -> Option<LoaderFinding> {
    let t = line.trim_start().trim_start_matches(['-', '\t', ' ']);
    let rest = t.strip_prefix("Mod '")?;
    let (by, after) = rest.split_once('\'')?;
    let after = after.trim_start();
    let (other, rest) = after.strip_prefix("is incompatible with '")?.split_once('\'')?;
    let instead = rest.split_once("versions: '").and_then(|(_, r)| r.split_once('\'')).map_or(Some(String::new()), |(range, _)| outside(&maven_range(range)));
    (!by.is_empty() && !other.is_empty()).then(|| LoaderFinding::Incompatible { by: ModRef::same(by), other: ModRef::same(other), instead })
}
/// «Mixin apply for mod sodium failed sodium.mixins.json:…», «Mixin apply
/// failed iris.mixins.json:…», NeoForge «Mixin application of X from Name (id)
/// has failed» and the «from mod id» Mixin adds to injection errors.
fn mixin_owner_of(line: &str) -> Option<ModRef> {
    let low = line.to_lowercase();
    if !MIXIN_FAILURES.iter().any(|m| low.contains(m)) && !low.contains("mixin application of") && !low.contains("mixin apply for mod ") {
        return None;
    }
    let word_after = |key: &str| -> Option<String> {
        let rest = &low[low.find(key)? + key.len()..];
        let id: String = rest.chars().take_while(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.')).collect();
        (!id.is_empty()).then_some(id)
    };
    if let Some(id) = word_after("mixin apply for mod ").or_else(|| word_after(" from mod ")) {
        return Some(ModRef::same(&id));
    }
    if low.contains("mixin application of") {
        if let Some(open) = low.rfind(" (") {
            let id: String = low[open + 2..].chars().take_while(|c| *c != ')').collect();
            if !id.is_empty() && !id.contains(' ') {
                return Some(ModRef::same(&id));
            }
        }
    }
    let cfg_at = low.find(".mixins.json").or_else(|| low.find(".mixin.json"))?;
    let head = &low[..cfg_at];
    let start = head.rfind(|c: char| !(c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'))).map(|i| i + 1).unwrap_or(0);
    let cfg = &head[start..];
    let id = cfg.split(['.', '-']).next().unwrap_or("");
    (!id.is_empty()).then(|| ModRef::same(id))
}
/// «File mods/x.jar is a Fabric mod and cannot be loaded» (NeoForge, Forge).
fn wrong_loader_of(line: &str) -> Option<LoaderFinding> {
    let at = line.find("File ")?;
    let rest = &line[at + 5..];
    let (marker, loader) = [
        (" is a Fabric mod and cannot be loaded", "fabric"),
        (" is a Quilt mod and cannot be loaded", "quilt"),
        (" is for Minecraft Forge", "forge"),
        (" is for an old version of Minecraft Forge", "forge"),
        (" is a LiteLoader mod", "liteloader"),
    ]
    .into_iter()
    .find(|(m, _)| rest.contains(m))?;
    let path = rest[..rest.find(marker)?].trim().trim_matches(['\'', '"']);
    let file = path.rsplit(['/', '\\']).next().unwrap_or(path).to_string();
    (!file.is_empty()).then(|| LoaderFinding::WrongLoader { file, loader: loader.into() })
}
/// «Missing language javafml version [66,) wanted by x.jar, found 47» and «Mod
/// File x.jar needs language provider javafml:66 or above to load» (Forge,
/// NeoForge). The provider's major version follows the game version, so the
/// jar is built for a newer game than the build runs.
fn wrong_game_of(line: &str) -> Option<LoaderFinding> {
    let low = line.to_lowercase();
    let file = if let Some(at) = low.find(" wanted by ") {
        if !low.contains("missing language") {
            return None;
        }
        let rest = &line[at + 11..];
        rest.split(',').next().unwrap_or("").trim()
    } else if low.contains("needs language provider") {
        let at = line.find("Mod File ")?;
        let rest = &line[at + 9..];
        rest.split(" needs language provider").next().unwrap_or("").trim()
    } else {
        return None;
    };
    let file = file.trim_matches(['\'', '"']);
    let file = file.rsplit(['/', '\\']).next().unwrap_or(file);
    file.to_lowercase().ends_with(".jar").then(|| LoaderFinding::WrongGame { file: file.to_string() })
}
/// Forge «Mod ID: 'jei' from mod files: a.jar, b.jar», NeoForge «Mod jei is
/// present in multiple files: a.jar, b.jar», Quilt «Duplicate mod: jei».
fn duplicate_of(line: &str) -> Option<LoaderFinding> {
    let files = |list: &str| -> Vec<String> {
        list.split(',')
            .map(|f| f.trim().trim_matches(['\'', '"', '.']).rsplit(['/', '\\']).next().unwrap_or("").to_string())
            .filter(|f| !f.is_empty())
            .collect()
    };
    if let Some(i) = line.find(" from mod files: ") {
        let id = line[..i].rsplit('\'').nth(1).unwrap_or("").to_lowercase();
        return (!id.is_empty()).then(|| LoaderFinding::Duplicate { id, files: files(&line[i + 17..]) });
    }
    if let Some(i) = line.find(" is present in multiple files: ") {
        let id = line[..i].rsplit(' ').next().unwrap_or("").to_lowercase();
        return (!id.is_empty()).then(|| LoaderFinding::Duplicate { id, files: files(&line[i + 31..]) });
    }
    let low = line.to_lowercase();
    if let Some(i) = low.find("found a duplicate mod ").filter(|_| low.len() == line.len()) {
        let rest = line.get(i + 22..).unwrap_or("");
        if let Some((id, list)) = rest.split_once(" at [") {
            let id = id.trim().to_lowercase();
            let list = list.split(']').next().unwrap_or("");
            if !id.is_empty() && is_mod_token(&id) {
                return Some(LoaderFinding::Duplicate { id, files: files(list) });
            }
        }
    }
    for key in ["duplicate mod: ", "found a duplicate mod: "] {
        if let Some(i) = low.find(key) {
            let id: String = low[i + key.len()..].chars().take_while(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.')).collect();
            return (!id.is_empty()).then(|| LoaderFinding::Duplicate { id, files: vec![] });
        }
    }
    None
}
fn is_mod_token(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && s.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'))
}
/// The header of a list of duplicate mods: Fabric «Remove one of the following
/// duplicate mods:», Forge «Found duplicate mods:», Forge 1.12 «Duplicate Mods:».
fn is_duplicate_header(low: &str) -> bool {
    low.contains("duplicate mod") && low.trim_end().ends_with(':')
}
/// One entry under a duplicate header: Fabric «Sodium (sodium) 0.5.3», Forge
/// 1.12 «jei : C:\…\mods\jei-4.15.jar». The id, and the file when it is named.
fn duplicate_entry(line: &str) -> Option<(String, Option<String>)> {
    let t = line.trim().trim_start_matches(['-', ' ', '\t']).trim();
    let jar = |s: &str| -> Option<String> {
        let path = s.trim().trim_matches(['\'', '"', ',', '.']);
        let file = path.rsplit(['/', '\\']).next().unwrap_or(path);
        file.to_lowercase().ends_with(".jar").then(|| file.to_string())
    };
    if let Some((id, path)) = t.split_once(" : ") {
        let id = id.trim().to_lowercase();
        return is_mod_token(&id).then(|| (id, jar(path)));
    }
    let open = t.find(" (")?;
    let close = open + 2 + t[open + 2..].find(')')?;
    let id = t[open + 2..close].trim().to_lowercase();
    if !is_mod_token(&id) || is_platform_id(&id) {
        return None;
    }
    let file = t[close + 1..].split_whitespace().find_map(jar);
    Some((id, file))
}
/// The jar names an entry list gathered per id, as duplicates.
fn flush_duplicates(found: &mut Vec<(String, Vec<String>)>, out: &mut Vec<LoaderFinding>) {
    for (id, files) in found.drain(..) {
        push(LoaderFinding::Duplicate { id, files }, out);
    }
}
fn foreign_namespace_mod_of(line: &str, namespace_mismatch: bool) -> Option<LoaderFinding> {
    if !namespace_mismatch {
        return None;
    }
    let low = line.to_lowercase();
    let at = ["failed to read classtweaker file from mod ", "failed to read accesswidener file from mod "]
        .iter()
        .find_map(|m| low.find(m).map(|i| i + m.len()))?;
    let id = low[at..].split_whitespace().next().unwrap_or("").trim_matches(['\'', '"', '.', ':']);
    (is_mod_token(id) && !is_platform_id(id)).then(|| LoaderFinding::Requires {
        by: ModRef::same(id),
        dep: ModRef::same("minecraft"),
        range: "*".into(),
        present: None,
    })
}
/// «Failure message: Create (create) has failed to load correctly» (Forge,
/// NeoForge crash report) and «Mod create has failed to load».
fn failed_to_load_of(line: &str) -> Option<ModRef> {
    let at = line.find(" has failed to load")?;
    let head = line[..at].trim();
    let head = head.rsplit_once("Failure message:").map(|(_, h)| h.trim()).unwrap_or(head);
    if let Some(inner) = head.strip_suffix(')') {
        let open = inner.rfind('(')?;
        let id = inner[open + 1..].trim().to_lowercase();
        let name = inner[..open].trim().trim_matches('\'');
        if !is_mod_token(&id) || is_platform_id(&id) {
            return None;
        }
        let name = if name.is_empty() { id.clone() } else { name.to_string() };
        return Some(ModRef { name, id });
    }
    let id = head.rsplit(' ').next().unwrap_or("").trim_matches('\'').to_lowercase();
    (is_mod_token(&id) && !is_platform_id(&id)).then(|| ModRef::same(&id))
}
/// Fabric «Could not execute entrypoint stage 'client' due to errors, provided
/// by 'sodium' at '…'!»: the mod whose entrypoint threw.
fn entrypoint_owner_of(line: &str) -> Option<ModRef> {
    let low = line.to_lowercase();
    if !low.contains("entrypoint") {
        return None;
    }
    let rest = &low[low.find("provided by '")? + 13..];
    let id = rest.split('\'').next().unwrap_or("");
    (is_mod_token(id) && !is_platform_id(id)).then(|| ModRef::same(id))
}
/// «Modules sodium and sodium_service export package net.caffeinemc.x to module y».
fn package_clash_of(line: &str) -> Option<LoaderFinding> {
    let rest = &line[line.find("Modules ")? + 8..];
    let (pair, tail) = rest.split_once(" export package ")?;
    let (a, b) = pair.split_once(" and ")?;
    let package = tail.split_whitespace().next()?;
    let plain = |s: &str| !s.is_empty() && !s.contains(char::is_whitespace);
    (plain(a) && plain(b) && package.contains('.')).then(|| LoaderFinding::PackageClash { a: a.into(), b: b.into(), package: package.into() })
}
/// A module of the loader, the game or Java: in a clash with it the other side is the one to go.
pub fn is_platform_module(name: &str) -> bool {
    let low = name.to_ascii_lowercase();
    is_platform_id(&low)
        || ["fmlcore", "fmlloader", "javafmllanguage", "lowcodelanguage", "mclanguage", "fml_loader", "loader"].contains(&low.as_str())
        || ["java.", "jdk.", "org.", "com.google.", "cpw.mods.", "net.neoforged.", "net.minecraftforge."].iter().any(|p| low.starts_with(p))
}
/// Zoomify 2.17 for every loader at once does not say that it needs Fabric Language Kotlin, and
/// Fabric only finds out here: «Could not find adapter 'kotlin' (mod zoomify!)».
fn kotlin_adapter_of(line: &str) -> Option<LoaderFinding> {
    let rest = &line[line.find("Could not find adapter 'kotlin' (mod ")? + 37..];
    let id = rest.split(['!', ')', ' ']).next().unwrap_or("").to_lowercase();
    is_mod_token(&id).then(|| LoaderFinding::Requires {
        by: ModRef::same(&id),
        dep: ModRef { name: "Fabric Language Kotlin".into(), id: "fabric-language-kotlin".into() },
        range: "*".into(),
        present: None,
    })
}
/// A version restriction as NeoForge words it in its loading screen and crash
/// report («4.4.4 or above», «between 1.0 and 2.0 (exclusive)»), in predicate syntax.
fn neoforge_range(phrase: &str) -> String {
    let p = phrase.trim().trim_end_matches(['.', ',']).trim();
    let tok = |s: &str| s.split_whitespace().next().unwrap_or("").trim_end_matches(',').to_string();
    if p.is_empty() || p == "any" || p == "any version" {
        return "*".into();
    }
    if let Some(rest) = p.strip_prefix("between ") {
        let (a, b) = rest.split_once(" and ").unwrap_or((rest, ""));
        return if b.contains("(exclusive)") {
            format!(">{} <{}", tok(a), tok(b))
        } else {
            format!(">={} <={}", tok(a), tok(b))
        };
    }
    if let Some((lo, hi)) = p.split_once(", and ") {
        let lo = if let Some(v) = lo.strip_prefix("above ") { format!(">{}", tok(v)) } else { format!(">={}", tok(lo)) };
        let hi = if let Some(v) = hi.strip_prefix("below ") { format!("<{}", tok(v)) } else { format!("<={}", tok(hi)) };
        return format!("{} {}", lo, hi);
    }
    if let Some(v) = p.strip_prefix("above ") {
        return format!(">{}", tok(v));
    }
    if let Some(v) = p.strip_prefix("below ") {
        return format!("<{}", tok(v));
    }
    if let Some(v) = p.strip_suffix(" or above") {
        return format!(">={}", tok(v));
    }
    if let Some(v) = p.strip_suffix(" or below") {
        return format!("<={}", tok(v));
    }
    maven_range(&tok(p))
}
/// NeoForge 20.4+: «Mod mowziesmobs requires geckolib 4.4.4 or above», the
/// line its loading screen and crash report print instead of the Forge listing.
fn neoforge_requirement(line: &str) -> Option<LoaderFinding> {
    if line.contains('\'') || line.contains('@') {
        return None;
    }
    let t = line.rsplit_once("Failure message:").map(|(_, r)| r).unwrap_or(line);
    let t = t.trim().trim_start_matches(['-', ' ', '\t']);
    let rest = t.strip_prefix("Mod ")?;
    let (by, after) = rest.split_once(" requires ")?;
    let by = by.trim();
    if by.is_empty() || by.len() > 80 {
        return None;
    }
    let after = after.split("Currently,").next().unwrap_or(after).trim();
    let (dep, phrase) = after.split_once(' ').unwrap_or((after, ""));
    let dep = dep.trim_end_matches(['.', ',']).to_lowercase();
    if !is_mod_token(&dep) {
        return None;
    }
    let present = currently_of(line).filter(|(id, _)| *id == dep).and_then(|(_, v)| v);
    Some(LoaderFinding::Requires { by: ModRef::same(by), dep: ModRef::same(&dep), range: neoforge_range(phrase), present })
}
/// «Currently, geckolib is not installed» / «Currently, curios is 8.0.1»: the
/// id and the version the build has, `None` when it has none.
fn currently_of(line: &str) -> Option<(String, Option<String>)> {
    let rest = &line[line.find("Currently, ")? + 11..];
    let (id, state) = rest.split_once(" is ")?;
    let id = id.trim().to_lowercase();
    if !is_mod_token(&id) {
        return None;
    }
    let state = state.trim().trim_end_matches(['.', '!']);
    let version = (!state.starts_with("not installed")).then(|| state.split_whitespace().next().unwrap_or("").to_string()).filter(|v| !v.is_empty());
    Some((id, version))
}
/// «Sodium (sodium), Version: 0.5.8» — one entry of a Suspected Mods list.
fn suspect_entry(s: &str) -> Option<ModRef> {
    let s = s.trim();
    let open = s.find(" (")?;
    let close = open + 2 + s[open + 2..].find(')')?;
    let id = s[open + 2..close].trim().to_lowercase();
    let name = s[..open].trim();
    if id.is_empty() || id.contains(' ') || name.is_empty() || is_platform_id(&id) {
        return None;
    }
    Some(ModRef { name: name.to_string(), id })
}
/// «-- Mod loading issue for: create --».
fn loading_issue_of(line: &str) -> Option<ModRef> {
    let low = line.to_lowercase();
    let at = low.find("mod loading issue for:")?;
    let id: String = low[at + 22..].trim().chars().take_while(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.')).collect();
    (!id.is_empty() && !is_platform_id(&id)).then(|| ModRef::same(&id))
}
fn push(f: LoaderFinding, out: &mut Vec<LoaderFinding>) {
    if !out.contains(&f) {
        out.push(f);
    }
}
/// NeoForge colours its messages with Minecraft formatting codes («§e»).
fn strip_formatting(line: &str) -> String {
    let mut out = String::with_capacity(line.len());
    let mut chars = line.chars();
    while let Some(c) = chars.next() {
        if c == '§' {
            chars.next();
        } else {
            out.push(c);
        }
    }
    out
}
/// Every refusal a loader printed, in the order it printed them, without
/// repeats. A line under WARN/INFO is something the game lived through, so it
/// never becomes a finding — except the Fabric/Forge requirement listings,
/// which follow their ERROR header without a level of their own.
pub fn loader_findings(text: &str) -> Vec<LoaderFinding> {
    let mut out: Vec<LoaderFinding> = vec![];
    let mut optional_block = false;
    let mut suspects = false;
    let mut dup_indent: Option<usize> = None;
    let mut dup_found: Vec<(String, Vec<String>)> = vec![];
    let mut begun: Option<LoaderFinding> = None;
    let namespace_mismatch = text.to_lowercase().contains("does not match current runtime namespace");
    for (raw, benign) in with_levels(text) {
        let clean = strip_formatting(raw);
        let line = clean.as_str();
        if begun.is_some() && !["at ", "Caused by:", "Suppressed:", "... "].iter().any(|w| line.trim_start().starts_with(w)) {
            begun = None;
        }
        if suspects {
            let indented = line.starts_with([' ', '\t']);
            if indented && !line.contains("Issue tracker") {
                if let Some(by) = suspect_entry(line) {
                    push(LoaderFinding::Suspected { by }, &mut out);
                }
                continue;
            }
            suspects = indented;
            if suspects {
                continue;
            }
        }
        if let Some(at) = line.find("Suspected Mod") {
            let rest = line[at..].split_once(':').map(|(_, r)| r).unwrap_or("");
            for entry in rest.split(',').filter(|e| !e.trim_start().starts_with("Version")) {
                if let Some(by) = suspect_entry(entry) {
                    push(LoaderFinding::Suspected { by }, &mut out);
                }
            }
            suspects = rest.trim().is_empty();
            continue;
        }
        if let Some(by) = loading_issue_of(line) {
            push(LoaderFinding::FailedToLoad { by }, &mut out);
            continue;
        }
        if line.contains("optional dependencies:") {
            optional_block = true;
        } else if line.contains("mandatory dependencies:") || line.trim_start().starts_with('[') {
            optional_block = false;
        }
        if line.contains("Requested by:") {
            if optional_block {
                continue;
            }
            if let Some(f) = forge_requirement(line) {
                if f == LoaderFinding::MissingMinecraft {
                    return vec![f];
                }
                push(f, &mut out);
            }
            continue;
        }
        let low = line.to_lowercase();
        if benign && line.trim_start().starts_with('[') {
            continue;
        }
        let indent = line.len() - line.trim_start_matches([' ', '\t']).len();
        if let Some(head) = dup_indent {
            let entry = !line.trim().is_empty() && (indent > head || (head == 0 && line.starts_with('-')));
            if !entry {
                dup_indent = None;
                flush_duplicates(&mut dup_found, &mut out);
            } else if duplicate_of(line).is_none() {
                if let Some((id, file)) = duplicate_entry(line) {
                    match dup_found.iter_mut().find(|(known, _)| *known == id) {
                        Some((_, files)) => files.extend(file),
                        None => dup_found.push((id, file.into_iter().collect())),
                    }
                    continue;
                }
            }
        }
        if is_duplicate_header(&low) {
            flush_duplicates(&mut dup_found, &mut out);
            dup_indent = Some(indent);
            continue;
        }
        if let Some(f) = package_clash_of(line).or_else(|| kotlin_adapter_of(line)) {
            push(f, &mut out);
            continue;
        }
        if let Some(by) = failed_to_load_of(line).or_else(|| entrypoint_owner_of(line)) {
            let found = LoaderFinding::FailedToLoad { by };
            begun = (!out.contains(&found)).then(|| found.clone());
            push(found, &mut out);
            continue;
        }
        if let Some((id, Some(version))) = currently_of(line) {
            let waiting = out.iter_mut().rev().find_map(|f| match f {
                LoaderFinding::Requires { dep, present, .. } if dep.id == id && present.is_none() => Some(present),
                _ => None,
            });
            if let Some(present) = waiting {
                *present = Some(version);
            }
            continue;
        }
        if let Some(f) = duplicate_of(line) {
            push(f, &mut out);
            continue;
        }
        if let Some(f) = wrong_game_of(line).or_else(|| foreign_namespace_mod_of(line, namespace_mismatch)) {
            push(f, &mut out);
            continue;
        }
        if let Some(f) = wrong_loader_of(line) {
            push(f, &mut out);
            continue;
        }
        if let Some(f) = forge_incompatibility(line) {
            push(f, &mut out);
            continue;
        }
        if low.contains(" requires ") && low.contains('@') && low.contains('[') && !low.contains("mod '") {
            let mut legacy = vec![];
            legacy_forge_requirements(line, &mut legacy);
            for f in legacy {
                push(f, &mut out);
            }
            continue;
        }
        if (low.contains(" requires ") || low.contains(" is incompatible with ") || low.contains(" breaks with ")) && low.contains('\'') {
            if let Some(f) = fabric_requirement(line) {
                push(f, &mut out);
                continue;
            }
        }
        if let Some(f) = quilt_requirement(line) {
            push(f, &mut out);
            continue;
        }
        if low.contains(" requires ") {
            if let Some(f) = neoforge_requirement(line) {
                push(f, &mut out);
                continue;
            }
        }
        if let Some(by) = mixin_owner_of(line) {
            // A class of the game broken by a mod falls in the hands of whoever asks for it first:
            // the mod whose start came upon it is not at fault.
            if let Some(found) = begun.take_if(|f| !matches!(f, LoaderFinding::FailedToLoad { by: owner } if owner.id == by.id)) {
                out.retain(|f| *f != found);
            }
            push(LoaderFinding::MixinFailed { by }, &mut out);
        }
    }
    flush_duplicates(&mut dup_found, &mut out);
    out
}
const CRASH_REPORT_END: [&str; 2] = ["a detailed walkthrough of the error", "-- head --"];
/// Code a crash went through on its way from a mod: a mixin handler names its
/// mod, any other frame names its class.
#[derive(Debug, Clone, PartialEq)]
pub enum FrameCulprit {
    Mixin(String),
    /// Class path with slashes, without `.class`: `com/simibubi/create/Create`.
    Class(String),
}
/// Libraries that mods shade or depend on: a frame there is the messenger, the
/// caller below it is the mod.
const LIBRARIES: [&str; 8] = ["kotlin.", "kotlinx.", "org.jetbrains.", "scala.", "org.objectweb.", "com.electronwill.", "org.joml.", "com.github.benmanes."];
enum FrameRole {
    /// The game, a loader, the JDK or a library: the search goes on below it.
    Platform,
    /// Mods the launcher puts in itself: they have their own quarantine, and a
    /// mod that merely called into them is not the one that failed.
    Builtin,
    Mod(FrameCulprit),
}
fn frame_role(method: &str) -> FrameRole {
    let low = method.to_lowercase();
    if let Some(owner) = mixin_owner(&low) {
        return if matches!(owner.as_str(), "mcdevclient" | "forumclient" | "customskinloader") { FrameRole::Builtin } else { FrameRole::Mod(FrameCulprit::Mixin(owner)) };
    }
    if ["su.mcdev.", "ru.forumminecraft.", "customskinloader."].iter().any(|p| low.starts_with(p)) {
        return FrameRole::Builtin;
    }
    if FRAMEWORK.iter().chain(LIBRARIES.iter()).any(|p| low.starts_with(p)) {
        return FrameRole::Platform;
    }
    let Some((class, _)) = method.rsplit_once('.') else { return FrameRole::Platform };
    if class.contains('.') && class.chars().all(|c| c.is_alphanumeric() || matches!(c, '.' | '$' | '_')) {
        FrameRole::Mod(FrameCulprit::Class(class.replace('.', "/")))
    } else {
        FrameRole::Platform
    }
}
/// Where the fatal exception starts: the newest crash report, an exception
/// that escaped a thread, or the first exception not logged under WARN/INFO.
fn fatal_start(lines: &[&str], levels: &[(&str, bool)], text: &str) -> Option<usize> {
    // Mods add sections of their own to the report, and some of them hold a «Description:» as well.
    let said = |l: &&str| l.trim_start().starts_with("Description:");
    let report = lines.iter().rposition(|l| l.contains("---- Minecraft Crash Report ----"));
    if let Some(d) = report.and_then(|at| lines[at..].iter().take(12).position(said).map(|d| at + d)).or_else(|| lines.iter().rposition(said)) {
        return Some(d);
    }
    if let Some(at) = lines.iter().position(|l| l.trim_start().starts_with("Exception in thread")) {
        return Some(at);
    }
    first_unhandled(lines, levels, text)
}
/// The lines of the exception that ended the game, with its causes.
fn fatal_lines(text: &str) -> Vec<&str> {
    let lines: Vec<&str> = text.lines().collect();
    let Some(start) = fatal_start(&lines, &with_levels(text), text) else { return vec![] };
    let over = |line: &str| {
        let low = line.trim_start().to_lowercase();
        low.starts_with('[') || CRASH_REPORT_END.iter().any(|m| low.starts_with(m))
    };
    let end = lines[start + 1..].iter().position(|l| over(l)).map_or(lines.len(), |n| start + 1 + n);
    lines[start..end].to_vec()
}
/// What the code that ended the game has looked for in vain: «net/minecraft/client/KeyMapping» of a
/// class that is not there, «net/minecraft/class_1657» of one without the method it was asked for.
pub fn lost_links(text: &str) -> Vec<String> {
    const LINKS: [&str; 5] = ["NoClassDefFoundError: ", "NoSuchMethodError: ", "NoSuchFieldError: ", "AbstractMethodError: ", "IncompatibleClassChangeError: "];
    let mut found: Vec<String> = Vec::new();
    for line in fatal_lines(text) {
        let Some(said) = LINKS.iter().find_map(|l| line.split_once(l).map(|(_, said)| said)) else { continue };
        // 'void com.foo.Bar.run(int)'   com.foo.Bar.run(I)V   com/foo/Bar
        let head = said.trim_start_matches(['\'', '"']);
        let head = head.split(['(', '\'', '"']).next().unwrap_or(head).trim();
        let word = head.split_whitespace().last().unwrap_or_default();
        let class = if said.contains('(') { word.rsplit_once('.').map_or(word, |(class, _)| class) } else { word };
        let class = class.trim_end_matches(';').replace('.', "/");
        if class.contains('/') && !found.contains(&class) {
            found.push(class);
        }
    }
    found
}
/// The mods the fatal exception went through, the most likely first: the root
/// «Caused by» decides before the wrapper exceptions above it. In every link of
/// the chain only the first frame past the game, the loaders and the JDK counts.
pub fn frame_culprits(text: &str) -> Vec<FrameCulprit> {
    let mut links: Vec<Option<FrameCulprit>> = vec![];
    let mut decided = true;
    for line in fatal_lines(text) {
        let t = line.trim_start();
        if let Some(method) = frame_method(line) {
            if !decided {
                match frame_role(&method) {
                    FrameRole::Platform => {}
                    FrameRole::Builtin => decided = true,
                    FrameRole::Mod(c) => {
                        if let Some(last) = links.last_mut() {
                            *last = Some(c);
                        }
                        decided = true;
                    }
                }
            }
            continue;
        }
        if t.starts_with("Caused by:") || is_exception_line(line) {
            links.push(None);
            decided = false;
        }
    }
    let mut out: Vec<FrameCulprit> = vec![];
    for c in links.into_iter().rev().flatten() {
        if !out.contains(&c) {
            out.push(c);
        }
    }
    out
}
#[cfg(test)]
mod tests {
    use super::*;
    fn r(name: &str, id: &str) -> ModRef {
        ModRef { name: name.into(), id: id.into() }
    }
    fn req(by: ModRef, dep: ModRef, range: &str, present: Option<&str>) -> LoaderFinding {
        LoaderFinding::Requires { by, dep, range: range.into(), present: present.map(String::from) }
    }
    /// log fragment -> findings. The strings are the loaders' own templates
    /// (Fabric Messages.properties, Quilt quilt_loader.properties, Forge and
    /// NeoForge ModSorter), each as it lands in latest.log. A line the parser
    /// misses leaves the launcher with nothing to mend.
    #[test]
    fn loader_refusals_become_findings() {
        let cases: Vec<(&str, &str, Vec<LoaderFinding>)> = vec![
            (
                "Fabric: нет зависимости",
                "[main/ERROR]: Incompatible mods found!\nnet.fabricmc.loader.impl.FormattedException: Some of your mods are incompatible with the game or each other!\nMore details:\n\t - Mod 'Mod Menu' (modmenu) 7.2.2 requires any version of fabric-api, which is missing!",
                vec![req(r("Mod Menu", "modmenu"), r("fabric-api", "fabric-api"), "*", None)],
            ),
            (
                "Fabric: зависимость не той версии",
                "\t - Mod 'Iris' (iris) 1.7.0+mc1.20.1 requires version 0.5.8 or later of mod 'Sodium' (sodium), but only the wrong version is present: 0.5.3!",
                vec![req(r("Iris", "iris"), r("Sodium", "sodium"), ">=0.5.8", Some("0.5.3"))],
            ),
            (
                "Fabric: апостроф в названии не кончает его",
                "\t - Mod 'Xaero's World Map' (xaeroworldmap) 1.47.0 is incompatible with any version before 26.4.0 of mod 'Xaero's Minimap' (xaerominimap), but a matching version is present: 25.3.2!",
                vec![LoaderFinding::Incompatible { by: r("Xaero's World Map", "xaeroworldmap"), other: r("Xaero's Minimap", "xaerominimap"), instead: Some(">=26.4.0".into()) }],
            ),
            (
                "Fabric: слово в кавычках внутри названия не кончает его",
                "\t - Mod 'Create: Steam 'n' Rails' (railways) 1.6.1+fabric-mc26.4.1 requires any version between 6.0.10-3 (inclusive) and 6.0.11-0 (exclusive) of create, which is missing!\n\t - Mod 'Rails' (rails) 1.0 requires any version of mod 'Create: Steam 'n' Rails' (railways), which is missing!",
                vec![
                    req(r("Create: Steam 'n' Rails", "railways"), r("create", "create"), ">=6.0.10-3 <6.0.11-0", None),
                    req(r("Rails", "rails"), r("Create: Steam 'n' Rails", "railways"), "*", None),
                ],
            ),
            (
                "Fabric: мод под другую версию игры",
                "\t - Mod 'Sodium' (sodium) 0.6.0 requires version 1.21.4 of minecraft, but only the wrong version is present: 1.21.1!",
                vec![req(r("Sodium", "sodium"), r("minecraft", "minecraft"), "=1.21.4", Some("1.21.1"))],
            ),
            (
                "Fabric: диапазон мажорной версии",
                "\t - Mod 'Archers' (archers) 1.0.6 requires any 0.12.x version of spell_engine, which is missing!",
                vec![req(r("Archers", "archers"), r("spell_engine", "spell_engine"), ">=0.12 <0.13", None)],
            ),
            (
                "Fabric: несовместимые моды",
                "\t - Mod 'Iris' (iris) 1.7.0 is incompatible with any version of mod 'OptiFabric' (optifabric), yet a conflicting version is present: 1.13.0!",
                vec![LoaderFinding::Incompatible { by: r("Iris", "iris"), other: r("OptiFabric", "optifabric"), instead: None }],
            ),
            (
                "Fabric: мод не берёт часть версий другого",
                "\t - Mod 'Physics Mod' (physicsmod) 3.1.41 is incompatible with any version before 0.8.7 of mod 'Sodium' (sodium), but a matching version is present: 0.8.4+mc1.21.11!\n\t - Mod 'Voxy' (voxy) 0.2.21-beta is incompatible with version 1.12- or later of mod 'Iris' (iris), yet a conflicting version is present: 1.12.3+mc26.3!",
                vec![
                    LoaderFinding::Incompatible { by: r("Physics Mod", "physicsmod"), other: r("Sodium", "sodium"), instead: Some(">=0.8.7".into()) },
                    LoaderFinding::Incompatible { by: r("Voxy", "voxy"), other: r("Iris", "iris"), instead: Some("<1.12-".into()) },
                ],
            ),
            (
                "Fabric: рекомендация не мешает запуску",
                "[main/WARN]: Warnings were found!\n - Mod 'Debugify' (debugify) 1.20.1+2.0 recommends any 3.x version of yet-another-config-lib, which is missing!",
                vec![],
            ),
            (
                "Fabric: миксин мода не встал",
                "[main/ERROR]: Mixin apply for mod entityculling failed entityculling.mixins.json:WorldRendererMixin from mod entityculling -> net.minecraft.class_761: org.spongepowered.asm.mixin.injection.throwables.InvalidInjectionException",
                vec![LoaderFinding::MixinFailed { by: r("entityculling", "entityculling") }],
            ),
            (
                "Quilt: требование по шаблону quilt_loader",
                "[main/ERROR]: 'Iris' (iris) requires any version between 0.5.0 (inclusive) and 0.6.0 (exclusive) of 'Sodium' (sodium)",
                vec![req(r("Iris", "iris"), r("Sodium", "sodium"), ">=0.5.0 <0.6.0", None)],
            ),
            (
                "Quilt: нужной версии нет, моды названы по заголовкам",
                "-- Error 1 --\nFarmer's Delight requires at least version 2.0 or any newer version of Fabric API, but only a different version is present: 1.9",
                vec![req(r("Farmer's Delight", "farmer's_delight"), r("Fabric API", "fabric_api"), ">=2.0", Some("1.9"))],
            ),
            (
                "Quilt: мода нет, диапазон без верхней границы",
                "Mod Menu requires version [2.0, ?) of cloth-config, which is missing!",
                vec![req(r("Mod Menu", "mod_menu"), r("cloth-config", "cloth-config"), ">=2.0", None)],
            ),
            (
                "Quilt: моды не уживаются",
                "Iris breaks with all versions below 1.0 of Sodium, but an incompatible version is present: 0.9",
                vec![LoaderFinding::Incompatible { by: r("Iris", "iris"), other: r("Sodium", "sodium"), instead: Some(">=1.0".into()) }],
            ),
            (
                "Quilt: дубль мода",
                "[main/ERROR]: Duplicate mod: sodium",
                vec![LoaderFinding::Duplicate { id: "sodium".into(), files: vec![] }],
            ),
            (
                "Forge: нет обязательной зависимости и не та версия игры",
                "[25сент.2026 13:29:03.409] [main/ERROR] [net.minecraftforge.fml.loading.ModSorter/LOADING]: Missing or unsupported mandatory dependencies:\n\tMod ID: 'minecraft', Requested by: 'walkers', Expected range: '[1.20.4,)', Actual version: '1.20.1'\n\tMod ID: 'craftedcore', Requested by: 'walkers', Expected range: '[5.8.1,)', Actual version: '[MISSING]'",
                vec![
                    req(r("walkers", "walkers"), r("minecraft", "minecraft"), ">=1.20.4", Some("1.20.1")),
                    req(r("walkers", "walkers"), r("craftedcore", "craftedcore"), ">=5.8.1", None),
                ],
            ),
            (
                "Forge: необязательные зависимости не чинятся",
                "[main/ERROR] [net.minecraftforge.fml.loading.ModSorter/LOADING]: Unsupported installed optional dependencies:\n\tMod ID: 'jei', Requested by: 'appleskin', Expected range: '[15.0,)', Actual version: '11.6.0'",
                vec![],
            ),
            (
                "Forge: дубли",
                "[main/ERROR] [net.minecraftforge.fml.loading.UniqueModListBuilder/LOADING]: Found duplicate mods:\n\tMod ID: 'jei' from mod files: jei-1.20.1-forge-15.2.0.27.jar, jei-1.20.1-forge-15.3.0.4.jar",
                vec![LoaderFinding::Duplicate {
                    id: "jei".into(),
                    files: vec!["jei-1.20.1-forge-15.2.0.27.jar".into(), "jei-1.20.1-forge-15.3.0.4.jar".into()],
                }],
            ),
            (
                "Forge 1.12: список требований",
                "[Client thread/ERROR] [FML]: The mod jeresources (Just Enough Resources) requires mods [jei@[4.15.0,)] to be available",
                vec![req(r("jeresources", "jeresources"), r("jei", "jei"), ">=4.15.0", None)],
            ),
            (
                "NeoForge: зависимость не той версии",
                "[main/ERROR] [net.neoforged.fml.loading.ModSorter/LOADING]: Missing or unsupported mandatory dependencies:\n\tMod ID: 'curios', Requested by: 'artifacts', Expected range: '[9.0.5,10)', Actual version: '8.0.1'",
                vec![req(r("artifacts", "artifacts"), r("curios", "curios"), ">=9.0.5 <10", Some("8.0.1"))],
            ),
            (
                "NeoForge: несовместимость",
                "[main/ERROR] [net.neoforged.fml.loading.ModSorter/LOADING]: Incompatibilities between mods:\n\tMod 'iris' is incompatible with 'embeddium', versions: '[0,)'; Version found: '0.3.31'",
                vec![LoaderFinding::Incompatible { by: r("iris", "iris"), other: r("embeddium", "embeddium"), instead: None }],
            ),
            (
                "NeoForge: мод другого загрузчика",
                "[main/ERROR]: File mods/sodium-fabric-0.5.11+mc1.21.jar is a Fabric mod and cannot be loaded",
                vec![LoaderFinding::WrongLoader { file: "sodium-fabric-0.5.11+mc1.21.jar".into(), loader: "fabric".into() }],
            ),
            (
                "NeoForge: дубль с кодами цвета",
                "Mod §ejei§r is present in multiple files: jei-a.jar, jei-b.jar",
                vec![LoaderFinding::Duplicate { id: "jei".into(), files: vec!["jei-a.jar".into(), "jei-b.jar".into()] }],
            ),
            (
                "NeoForge: миксин по шаблону FML",
                "[main/ERROR]: Mixin application of create.mixins.json from Create (create) has failed",
                vec![LoaderFinding::MixinFailed { by: r("create", "create") }],
            ),
            (
                "INFO-строка Angelica не отказ загрузчика",
                "[main/INFO]: Mod 'angelica' may be incompatible with other incompatible mods (if present)",
                vec![],
            ),
        ];
        for (why, log, want) in cases {
            assert_eq!(loader_findings(log), want, "{}: разбор отказа загрузчика неверен\n{}", why, log);
        }
    }
    /// loader notation -> predicate. Ranges are compared by the catalogue pick,
    /// so a wrong bound installs a version the loader refuses again.
    #[test]
    fn loader_ranges_read_as_predicates() {
        let cases: [(&str, &str, &str); 10] = [
            ("[5.8.1,)", ">=5.8.1", "Forge: от версии"),
            ("[1.20,1.21)", ">=1.20 <1.21", "Forge: полуинтервал"),
            ("(,2.0]", "<=2.0", "Forge: до версии"),
            ("[1.0]", "=1.0", "Forge: ровно"),
            ("1.0", ">=1.0", "Maven: рекомендованная версия"),
            ("[1,2),[3,4)", ">=1 <2", "объединение: берётся первый интервал"),
            ("", "*", "пусто — любая"),
            ("[9.0.5,10)", ">=9.0.5 <10", "NeoForge"),
            ("(1.0,2.0)", ">1.0 <2.0", "строгие границы"),
            ("[,)", "*", "без границ"),
        ];
        for (spec, want, why) in cases {
            assert_eq!(maven_range(spec), want, "{}: {}", spec, why);
        }
        let phrases: [(&str, &str, &str); 9] = [
            ("any version", "*", "Fabric: любая"),
            ("version 0.5.8 or later", ">=0.5.8", "Fabric: от"),
            ("version 2.0 or earlier", "<=2.0", "Fabric: до"),
            ("any version after 1.2", ">1.2", "Fabric: строго после"),
            ("any version before 3", "<3", "Fabric: строго до"),
            ("any 3.x version", ">=3 <4", "Fabric: мажорная"),
            ("version 1.21.4", "=1.21.4", "Fabric: ровно"),
            ("at least version 1.0 or any newer version", ">=1.0", "Quilt: от"),
            ("a version in the range [1.0,2.0)", ">=1.0 <2.0", "Quilt: интервал Maven"),
        ];
        for (phrase, want, why) in phrases {
            assert_eq!(phrase_range(phrase), want, "{}: {}", phrase, why);
        }
    }
    /// log fragment -> findings, for wordings the loaders print besides their
    /// listings: the NeoForge loading screen in the crash report, the Forge
    /// «Failure message», a Fabric entrypoint, duplicate lists one mod per line.
    #[test]
    fn crash_report_wordings_become_findings() {
        let cases: Vec<(&str, &str, Vec<LoaderFinding>)> = vec![
            (
                "NeoForge 20.4+: зависимости нет — в отчёте о вылете своя формулировка",
                "-- Mod loading issue --\nDetails:\n\tMod file: /mods/mowziesmobs-1.7.0.jar\n\tFailure message: Mod §emowziesmobs§r requires §6geckolib§r §o4.4.4§r or above\n\t\t§7Currently, §6geckolib§r§7 is §onot installed",
                vec![req(r("mowziesmobs", "mowziesmobs"), r("geckolib", "geckolib"), ">=4.4.4", None)],
            ),
            (
                "NeoForge 20.4+: зависимость не той версии — версия берётся из строки Currently",
                "\tFailure message: Mod §eartifacts§r requires §6curios§r §o9.0.5 or above, and below 10§r\n\t\t§7Currently, §6curios§r§7 is §o8.0.1",
                vec![req(r("artifacts", "artifacts"), r("curios", "curios"), ">=9.0.5 <10", Some("8.0.1"))],
            ),
            (
                "NeoForge 20.4+: моду нужен загрузчик новее — это потом станет «Обновить загрузчик»",
                "\tFailure message: Mod §esodium§r requires §6neoforge§r §o21.1.50§r or above\n\t\t§7Currently, §6neoforge§r§7 is §o21.1.20",
                vec![req(r("sodium", "sodium"), r("neoforge", "neoforge"), ">=21.1.50", Some("21.1.20"))],
            ),
            (
                "Forge: мод упал при загрузке",
                "\tMod File: /mods/create-1.20.1-0.5.1.f.jar\n\tFailure message: Create (create) has failed to load correctly\n\t\tjava.lang.NoSuchMethodError: 'void net.minecraft.world.level.Level.m_46672_()'",
                vec![LoaderFinding::FailedToLoad { by: r("Create", "create") }],
            ),
            (
                "Fabric: точка входа мода бросила исключение",
                "[main/ERROR]: Could not execute entrypoint stage 'client' due to errors, provided by 'sodium' at 'net.caffeinemc.mods.sodium.fabric.SodiumFabricMod'!",
                vec![LoaderFinding::FailedToLoad { by: r("sodium", "sodium") }],
            ),
            (
                "Fabric: класс игры сломал другой мод, а старт этого первым его коснулся",
                "java.lang.RuntimeException: Could not execute entrypoint stage 'client' due to errors, provided by 'forumclient' at 'ru.forumminecraft.client.ForumClient'!\n\
                 \tat net.fabricmc.loader.impl.FabricLoaderImpl.invokeEntrypoints(FabricLoaderImpl.java:416)\n\
                 Caused by: java.lang.RuntimeException: Mixin transformation of net.minecraft.class_922 failed\n\
                 \t... 15 more\n\
                 Caused by: org.spongepowered.asm.mixin.throwables.MixinApplyError: Mixin [hitcolor.mixins.json:LivingEntityRendererMixin from mod hitcolor] from phase [DEFAULT] in config [hitcolor.mixins.json] FAILED during APPLY\n\
                 \t... 22 more",
                vec![LoaderFinding::MixinFailed { by: r("hitcolor", "hitcolor") }],
            ),
            (
                "Fabric: старт одного мода и отдельно от него миксин другого",
                "java.lang.RuntimeException: Could not execute entrypoint stage 'client' due to errors, provided by 'sodium' at 'a.B'!\n\
                 \tat a.B.c(B.java:1)\n\
                 [12:00:00] [main/ERROR]: something else\n\
                 [12:00:01] [main/FATAL]: Mixin apply for mod hard failed hard.mixins.json:B from mod hard -> c",
                vec![LoaderFinding::FailedToLoad { by: r("sodium", "sodium") }, LoaderFinding::MixinFailed { by: r("hard", "hard") }],
            ),
            (
                "Forge: два мода с одним пакетом",
                "Exception in thread \"main\" java.lang.module.ResolutionException: Modules forgeconfigapiport and fmlcore export package net.minecraftforge.fml.config to module gundb",
                vec![LoaderFinding::PackageClash { a: "forgeconfigapiport".into(), b: "fmlcore".into(), package: "net.minecraftforge.fml.config".into() }],
            ),
            (
                "Fabric: мод на Kotlin без Fabric Language Kotlin",
                "java.lang.RuntimeException: Failed to setup mod Zoomify (C:\\mc\\mods\\zoomify.jar)\nCaused by: java.lang.Exception: Could not find adapter 'kotlin' (mod zoomify!)",
                vec![req(r("zoomify", "zoomify"), r("Fabric Language Kotlin", "fabric-language-kotlin"), "*", None)],
            ),
            (
                "Fabric: список дублей по одному на строку, без файлов",
                "net.fabricmc.loader.impl.FormattedException: Mod resolution encountered an incompatible mod set!\nA potential solution has been determined:\n\t - Remove one of the following duplicate mods:\n\t\t - Sodium (sodium) 0.5.3+mc1.20.1\n\t\t - Sodium (sodium) 0.5.8+mc1.20.1\n\t - Replace mod 'Iris' (iris) 1.6.4 with version 1.7.0",
                vec![LoaderFinding::Duplicate { id: "sodium".into(), files: vec![] }],
            ),
            (
                "Forge 1.12: дубль в логе",
                "[Client thread/ERROR] [FML]: Found a duplicate mod jei at [C:\\mc\\mods\\jei_1.12.2-4.15.0.268.jar, C:\\mc\\mods\\jei_1.12.2-4.16.1.302.jar]",
                vec![LoaderFinding::Duplicate {
                    id: "jei".into(),
                    files: vec!["jei_1.12.2-4.15.0.268.jar".into(), "jei_1.12.2-4.16.1.302.jar".into()],
                }],
            ),
            (
                "Forge 1.12: DuplicateModsFoundException в отчёте о вылете",
                "Duplicate Mods:\n\tjei : C:\\mc\\mods\\jei_a.jar\n\tjei : C:\\mc\\mods\\jei_b.jar\n\nnet.minecraftforge.fml.common.DuplicateModsFoundException",
                vec![LoaderFinding::Duplicate { id: "jei".into(), files: vec!["jei_a.jar".into(), "jei_b.jar".into()] }],
            ),
            (
                "дубли под WARN — игра их пережила",
                "[main/WARN]: Found duplicate mods:\n[main/INFO]: Loading 120 mods",
                vec![],
            ),
            (
                "Fabric на 26.x: classTweaker мода в чужом пространстве имён — мод под другую версию игры",
                "Exception in thread \"main\" java.lang.RuntimeException: Failed to read classTweaker file from mod sodium\n\tat net.fabricmc.loader.impl.FabricLoaderImpl.loadClassTweakers(FabricLoaderImpl.java:612)\nCaused by: net.fabricmc.classtweaker.api.ClassTweakerFormatException: line 1: Namespace (intermediary) does not match current runtime namespace (official)",
                vec![req(r("sodium", "sodium"), r("minecraft", "minecraft"), "*", None)],
            ),
            (
                "classTweaker не прочитался по другой причине — версию игры не винить",
                "java.lang.RuntimeException: Failed to read classTweaker file from mod sodium\nCaused by: java.nio.file.NoSuchFileException: sodium.classtweaker",
                vec![],
            ),
        ];
        for (why, log, want) in cases {
            assert_eq!(loader_findings(log), want, "{}: разбор отказа загрузчика неверен\n{}", why, log);
        }
    }
    /// NeoForge restriction wording -> predicate the catalogue pick reads.
    #[test]
    fn neoforge_restrictions_read_as_predicates() {
        let cases: [(&str, &str, &str); 8] = [
            ("4.4.4 or above", ">=4.4.4", "обычное «не ниже»"),
            ("above 1.0", ">1.0", "строго выше"),
            ("2.0 or below", "<=2.0", "не выше"),
            ("below 2.0", "<2.0", "строго ниже"),
            ("9.0.5 or above, and below 10", ">=9.0.5 <10", "полуинтервал [9.0.5,10)"),
            ("between 1.0 and 2.0 (exclusive)", ">1.0 <2.0", "открытый интервал"),
            ("any", "*", "любая версия"),
            ("1.2.3", ">=1.2.3", "голая версия у Maven — рекомендуемая, не точная"),
        ];
        for (phrase, want, why) in cases {
            assert_eq!(neoforge_range(phrase), want, "{phrase}: {why}");
        }
    }
    /// crash log -> the mods its fatal exception came out of, most likely first.
    /// Without this a crash inside a foreign mod with no «Suspected Mods» left
    /// the dialog with nothing to switch off.
    #[test]
    fn the_first_mod_frame_of_the_root_cause_is_the_culprit() {
        let class = |c: &str| FrameCulprit::Class(c.to_string());
        let cases: Vec<(&str, &str, Vec<FrameCulprit>)> = vec![
            (
                "отчёт о вылете: корень цепочки решает раньше обёртки, кадры после отчёта не считаются",
                "---- Minecraft Crash Report ----\nDescription: Ticking entity\n\njava.lang.RuntimeException: Ticking entity\n\tat net.minecraft.server.MinecraftServer.tick(MinecraftServer.java:900)\n\tat com.example.wrapper.Wrap.run(Wrap.java:10)\nCaused by: java.lang.NullPointerException: Cannot read field \"level\"\n\tat java.util.Objects.requireNonNull(Objects.java:233)\n\tat TRANSFORMER/alexsmobs@1.22.9/com.github.alexthe666.alexsmobs.entity.EntityCrow.tick(EntityCrow.java:301)\n\tat TRANSFORMER/minecraft@1.20.1/net.minecraft.world.entity.Entity.tick(Entity.java:100)\n\nA detailed walkthrough of the error, its code path and all known details is as follows:\n\tat com.other.Late.run(Late.java:1)",
                vec![class("com/github/alexthe666/alexsmobs/entity/EntityCrow"), class("com/example/wrapper/Wrap")],
            ),
            (
                "лог Fabric: миксин мода в методе игры называет мод",
                "[12:00:01] [Render thread/ERROR]: Unhandled exception\njava.lang.IllegalStateException: boom\n\tat net.minecraft.class_310.method_1523(class_310.java:5)\n\tat knot//net.minecraft.class_310.handler$zza000$sodium$render(class_310.java:9)\n[12:00:02] [Render thread/INFO]: Stopping!",
                vec![FrameCulprit::Mixin("sodium".into())],
            ),
            (
                "раздел другого мода со своим «Description:» отчёт не начинает",
                "---- Minecraft Crash Report ----\n// You're mean.\n\nTime: 2026-12-30 14:21:03\nDescription: Unexpected error\n\njava.lang.NoSuchMethodError: 'net.minecraft.class_1937 net.minecraft.class_1657.method_37908()'\n\tat knot//net.minecraft.class_1747.handler$zzn001$cheats$useOn(class_1747.java:522)\n\tat knot//net.minecraft.class_1747.method_7884(class_1747.java)\n\nA detailed walkthrough of the error, its code path and all known details is as follows:\n-- Dynamic Lighting --\nDetails:\n\tDescription: This section contains information related to dynamic lighting, this may not be related to your crash.\n\tat com.other.Late.run(Late.java:1)",
                vec![FrameCulprit::Mixin("cheats".into())],
            ),
            (
                "только игра и JDK — винить некого",
                "Exception in thread \"main\" java.lang.OutOfMemoryError: Java heap space\n\tat java.util.Arrays.copyOf(Arrays.java:3512)\n\tat net.minecraft.client.main.Main.main(Main.java:1)",
                vec![],
            ),
            (
                "наш мод наверху стека — его разбирает карантин, а не мод, который его вызвал",
                "Exception in thread \"Render thread\" java.lang.NullPointerException\n\tat ru.forumminecraft.client.Hud.render(Hud.java:3)\n\tat com.terraformersmc.modmenu.ModMenu.draw(ModMenu.java:2)",
                vec![],
            ),
            (
                "библиотека Kotlin — посредник, виноват мод под ней",
                "Exception in thread \"Server thread\" java.lang.IllegalArgumentException: bad\n\tat kotlin.jvm.internal.Intrinsics.checkNotNull(Intrinsics.java:1)\n\tat dev.mod.thing.Machine.tick(Machine.kt:42)",
                vec![class("dev/mod/thing/Machine")],
            ),
            (
                "пойманная мод-ом ошибка под WARN — не вылет",
                "[main/WARN]: Failed to fetch\njava.io.IOException: offline\n\tat com.example.net.Fetch.run(Fetch.java:1)",
                vec![],
            ),
        ];
        for (why, log, want) in cases {
            assert_eq!(frame_culprits(log), want, "{why}");
        }
        let fall = |said: &str| lost_links(&format!("---- Minecraft Crash Report ----\nDescription: x\n\n{said}\n\tat a.B.c(B.java:1)\n"));
        assert_eq!(fall("java.lang.NoSuchMethodError: 'net.minecraft.class_1937 net.minecraft.class_1657.method_37908()'"), ["net/minecraft/class_1657"]);
        assert_eq!(fall("java.lang.RuntimeException: x\nCaused by: java.lang.NoClassDefFoundError: net/minecraft/client/KeyMapping"), ["net/minecraft/client/KeyMapping"]);
        assert_eq!(fall("java.lang.NoSuchMethodError: com.foo.Bar.run(I)V"), ["com/foo/Bar"]);
        assert!(fall("java.lang.IllegalStateException: no").is_empty() && lost_links("[main/WARN]: java.lang.NoClassDefFoundError: a/B").is_empty());
    }
}
