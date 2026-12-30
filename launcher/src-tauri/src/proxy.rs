//! The proxy that the system tells programs to use. VPN programs switch it on and do not always
//! switch it off: a proxy that no longer answers would stop every download, so it is asked first
//! whether it is there. It is looked up for each connection, so a VPN that opens or closes later
//! needs no new start of the launcher.

use std::{
    collections::HashMap,
    net::{TcpStream, ToSocketAddrs},
    sync::Mutex,
    time::{Duration, Instant},
};
use url::Url;
#[cfg(windows)]
use windows_sys::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD, RRF_RT_REG_SZ};

#[cfg(windows)]
const SETTINGS: &str = r"Software\Microsoft\Windows\CurrentVersion\Internet Settings";
/// How long an answer about a host is believed.
const KEPT: Duration = Duration::from_secs(30);

/// For the hosts of the game: many of them open only through the player's VPN.
pub fn of(url: &Url) -> Option<Url> {
    let server = system(url)?;
    answers(server.host_str()?, server.port_or_known_default()?).then_some(server)
}

/// For the forum: straight, which is faster, and through the proxy only where there is no other
/// way out, as in a school or an office.
pub fn last(url: &Url) -> Option<Url> {
    let server = system(url)?;
    if answers(url.host_str()?, url.port_or_known_default()?) {
        return None;
    }
    answers(server.host_str()?, server.port_or_known_default()?).then_some(server)
}

fn system(url: &Url) -> Option<Url> {
    if let Some(named) = ["HTTPS_PROXY", "ALL_PROXY"].iter().filter_map(|name| std::env::var(name).ok()).find(|v| !v.trim().is_empty()) {
        return chosen(&named, &std::env::var("NO_PROXY").unwrap_or_default().replace(',', ";"), url);
    }
    let (servers, past) = settings()?;
    chosen(&servers, &past, url)
}

/// The addresses and what goes past them, as Windows writes both.
#[cfg(windows)]
fn settings() -> Option<(String, String)> {
    let mut on = 0u32;
    read("ProxyEnable", RRF_RT_REG_DWORD, (&raw mut on).cast(), 4)?;
    if on == 0 {
        return None;
    }
    Some((text("ProxyServer")?, text("ProxyOverride").unwrap_or_default()))
}

/// The same from the settings of macOS or of GNOME, which are asked for by a program and therefore
/// not for every connection.
#[cfg(not(windows))]
fn settings() -> Option<(String, String)> {
    static KNOWN: Mutex<Option<(Instant, Option<(String, String)>)>> = Mutex::new(None);
    let mut known = KNOWN.lock().unwrap_or_else(|e| e.into_inner());
    if let Some((_, said)) = known.as_ref().filter(|(at, _)| at.elapsed() < KEPT) {
        return said.clone();
    }
    let hear = |program: &str, args: &[&str]| {
        let said = std::process::Command::new(program).args(args).stderr(std::process::Stdio::null()).output().ok()?;
        said.status.success().then(|| String::from_utf8_lossy(&said.stdout).into_owned())
    };
    let said = if cfg!(target_os = "macos") {
        hear("/usr/sbin/scutil", &["--proxy"]).and_then(|said| of_mac(&said))
    } else {
        hear("gsettings", &["list-recursively", "org.gnome.system.proxy"]).and_then(|said| of_gnome(&said))
    };
    *known = Some((Instant::now(), said.clone()));
    said
}

/// `scutil --proxy` prints a table: `  HTTPSProxy : 127.0.0.1`, with a list of what goes past it.
#[cfg(any(not(windows), test))]
fn of_mac(said: &str) -> Option<(String, String)> {
    let value = |name: &str| said.lines().filter_map(|l| l.trim().split_once(" : ")).find(|(k, _)| *k == name).map(|(_, v)| v.trim());
    let servers: Vec<String> = [("HTTPS", "https"), ("HTTP", "http"), ("SOCKS", "socks")]
        .iter()
        .filter(|(kind, _)| value(&format!("{kind}Enable")) == Some("1"))
        .filter_map(|(kind, ours)| Some(format!("{ours}={}:{}", value(&format!("{kind}Proxy"))?, value(&format!("{kind}Port"))?)))
        .collect();
    let past: Vec<&str> = said.lines().filter_map(|l| l.trim().split_once(" : ")).filter(|(k, _)| k.bytes().all(|b| b.is_ascii_digit())).map(|(_, v)| v.trim()).collect();
    (!servers.is_empty()).then(|| (servers.join(";"), past.join(";")))
}

/// `gsettings` prints a line for each setting: `org.gnome.system.proxy.https host '127.0.0.1'`.
#[cfg(any(not(windows), test))]
fn of_gnome(said: &str) -> Option<(String, String)> {
    let value = |part: &str, name: &str| {
        let line = format!("org.gnome.system.proxy{part} {name} ");
        said.lines().find_map(|l| l.strip_prefix(&line)).map(|v| v.trim().trim_matches('\''))
    };
    if value("", "mode") != Some("manual") {
        return None;
    }
    let servers: Vec<String> = ["https", "http", "socks"]
        .iter()
        .filter_map(|kind| {
            let (host, port) = (value(&format!(".{kind}"), "host")?, value(&format!(".{kind}"), "port")?);
            (!host.is_empty() && port != "0").then(|| format!("{kind}={host}:{port}"))
        })
        .collect();
    let past = value("", "ignore-hosts").unwrap_or_default().trim_matches(['[', ']']).replace(", ", ";").replace('\'', "");
    (!servers.is_empty()).then_some((servers.join(";"), past))
}

/// `ProxyServer` names one address for everything or one for each kind of link:
/// `http=127.0.0.1:10809;https=127.0.0.1:10809;socks=127.0.0.1:10808`.
fn chosen(servers: &str, past: &str, url: &Url) -> Option<Url> {
    let host = url.host_str()?;
    let straight = past.split(';').map(str::trim).filter(|p| !p.is_empty()).any(|p| match p.split_once('*') {
        None => p.eq_ignore_ascii_case(host),
        Some((from, to)) => host.len() >= from.len() + to.len() && host.starts_with(from) && host.ends_with(to),
    });
    if straight || matches!(host, "localhost" | "127.0.0.1") {
        return None;
    }
    let kind = |name: &str| servers.split(';').filter_map(|s| s.trim().split_once('=')).find(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, a)| a);
    let (scheme, address) = match (servers.contains('='), kind(url.scheme()), kind("socks")) {
        (false, ..) => ("http", servers.trim()),
        (_, Some(address), _) => ("http", address),
        (_, None, Some(address)) => ("socks5h", address),
        _ => return None,
    };
    let whole = if address.contains("://") { address.to_owned() } else { format!("{scheme}://{address}") };
    Url::parse(&whole).ok().filter(|u| u.host_str().is_some())
}

fn answers(host: &str, port: u16) -> bool {
    static KNOWN: Mutex<Option<HashMap<(String, u16), (Instant, bool)>>> = Mutex::new(None);
    fn ask(to: &(String, u16)) -> bool {
        (to.0.as_str(), to.1).to_socket_addrs().is_ok_and(|mut all| all.any(|a| TcpStream::connect_timeout(&a, Duration::from_millis(1500)).is_ok()))
    }
    let to = (host.to_owned(), port);
    let known = || KNOWN.lock().unwrap_or_else(|e| e.into_inner());
    // The first question is waited for, by everyone who asks it at once. Later ones are asked
    // aside, and the downloads go on by the last answer.
    let mut all = known();
    let all = all.get_or_insert_default();
    if let Some((at, open)) = all.get_mut(&to) {
        let open = *open;
        if at.elapsed() >= KEPT {
            *at = Instant::now();
            std::thread::spawn(move || {
                let open = ask(&to);
                known().get_or_insert_default().insert(to, (Instant::now(), open));
            });
        }
        return open;
    }
    let open = ask(&to);
    all.insert(to, (Instant::now(), open));
    open
}

#[cfg(windows)]
fn text(name: &str) -> Option<String> {
    let mut buf = [0u16; 2048];
    let size = read(name, RRF_RT_REG_SZ, buf.as_mut_ptr().cast(), std::mem::size_of_val(&buf) as u32)?;
    Some(String::from_utf16_lossy(&buf[..(size as usize / 2).min(buf.len())]).trim_end_matches('\0').to_owned())
}

#[cfg(windows)]
fn read(name: &str, kind: u32, into: *mut std::ffi::c_void, mut size: u32) -> Option<u32> {
    let (key, name) = (crate::webview::wide(SETTINGS), crate::webview::wide(name));
    // SAFETY: both names end with a zero, and size is the length of the place behind `into`.
    let rc = unsafe { RegGetValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), kind, std::ptr::null_mut(), into, &mut size) };
    (rc == 0).then_some(size)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_proxy_is_read_as_windows_writes_it() {
        let url = Url::parse("https://libraries.minecraft.net/a.jar").unwrap();
        let of = |servers: &str, past: &str| chosen(servers, past, &url).map(|u| u.to_string());
        assert_eq!(of("127.0.0.1:10809", "").as_deref(), Some("http://127.0.0.1:10809/"));
        assert_eq!(of("http=1.1.1.1:80;https=127.0.0.1:2080;socks=127.0.0.1:1080", "").as_deref(), Some("http://127.0.0.1:2080/"));
        assert_eq!(of("socks=127.0.0.1:1080", "").as_deref(), Some("socks5h://127.0.0.1:1080"));
        assert_eq!(of("ftp=127.0.0.1:21", ""), None);
        assert_eq!(of("", ""), None);
        assert_eq!(of("127.0.0.1:10809", "<local>;10.*;*.minecraft.net"), None);
        assert!(of("127.0.0.1:10809", "<local>;*.mojang.com; ").is_some());
        assert_eq!(chosen("127.0.0.1:10809", "", &Url::parse("http://127.0.0.1:8090/x").unwrap()), None);
    }

    #[test]
    fn a_proxy_is_read_as_a_mac_and_gnome_tell_it() {
        let mac = "<dictionary> {\n  ExceptionsList : <array> {\n    0 : *.local\n    1 : 169.254/16\n  }\n  ExcludeSimpleHostnames : 0\n  HTTPSEnable : 1\n  HTTPSPort : 2080\n  HTTPSProxy : 127.0.0.1\n  HTTPEnable : 0\n  SOCKSEnable : 1\n  SOCKSPort : 1080\n  SOCKSProxy : 127.0.0.1\n}\n";
        assert_eq!(of_mac(mac), Some(("https=127.0.0.1:2080;socks=127.0.0.1:1080".into(), "*.local;169.254/16".into())));
        assert_eq!(of_mac("<dictionary> {\n  HTTPEnable : 0\n}\n"), None);
        let gnome = "org.gnome.system.proxy mode 'manual'\norg.gnome.system.proxy ignore-hosts ['localhost', '127.0.0.0/8']\norg.gnome.system.proxy.https host '127.0.0.1'\norg.gnome.system.proxy.https port 2080\norg.gnome.system.proxy.socks host ''\norg.gnome.system.proxy.socks port 0\n";
        assert_eq!(of_gnome(gnome), Some(("https=127.0.0.1:2080".into(), "localhost;127.0.0.0/8".into())));
        assert_eq!(of_gnome(&gnome.replace("manual", "none")), None);
    }

    #[test]
    fn a_proxy_that_is_gone_does_not_answer() {
        let there = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = there.local_addr().unwrap().port();
        assert!(answers("127.0.0.1", port));
        drop(there);
        // What was heard a moment ago is believed; a new question hears the truth.
        assert!(answers("127.0.0.1", port));
        assert!(!answers("localhost", port));
    }
}
