//! A private mark of this device for the partner program. The site pays a partner once
//! per computer or phone, so the launcher sends a hash of the system's own machine id,
//! never the id itself, and the site keeps only a keyed hash of that.

use sha2::{Digest, Sha256};

/// mark turns the system's machine id into the hex SHA-256 the site expects, under the
/// launcher's own prefix so the value means nothing anywhere else.
pub fn mark(id: Option<String>) -> Option<String> {
    let id = id?.trim().to_ascii_lowercase();
    if id.len() < 8 || id.bytes().all(|c| c == b'0' || c == b'-') {
        return None;
    }
    Some(hex::encode(Sha256::digest(
        // Never another word: with it every device would be a new one for the site.
        format!("forum-launcher-device:{id}").as_bytes(),
    )))
}

/// The installation id Windows keeps for this system.
#[cfg(windows)]
pub fn machine_id() -> Option<String> {
    registry("SOFTWARE\\Microsoft\\Cryptography", "MachineGuid")
}

/// Whether the processor is an ARM one: the launcher itself runs there as a program for x64.
#[cfg(windows)]
pub fn arm() -> bool {
    use windows_sys::Win32::System::Threading::{GetCurrentProcess, IsWow64Process2};
    let (mut own, mut machine) = (0, 0);
    // SAFETY: the handle is the process itself, and both numbers live across the call.
    let known = unsafe { IsWow64Process2(GetCurrentProcess(), &mut own, &mut machine) };
    known != 0 && machine == 0xAA64
}

/// A word Windows keeps about itself, the same for programs of 32 and 64 bits.
#[cfg(windows)]
pub fn registry(key: &str, name: &str) -> Option<String> {
    use windows_sys::Win32::System::Registry::{
        RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ, RRF_SUBKEY_WOW6464KEY,
    };
    let key: Vec<u16> = key.encode_utf16().chain(Some(0)).collect();
    let name: Vec<u16> = name.encode_utf16().chain(Some(0)).collect();
    let mut buf = [0u16; 128];
    let mut size = std::mem::size_of_val(&buf) as u32;
    // SAFETY: both names end with a zero, and size is the buffer's length in bytes.
    let rc = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            key.as_ptr(),
            name.as_ptr(),
            RRF_RT_REG_SZ | RRF_SUBKEY_WOW6464KEY,
            std::ptr::null_mut(),
            buf.as_mut_ptr().cast(),
            &mut size,
        )
    };
    if rc != 0 {
        return None;
    }
    let len = (size as usize / 2).min(buf.len());
    let text = String::from_utf16_lossy(&buf[..len]);
    Some(text.trim_end_matches('\0').to_owned())
}

/// The machine id systemd and D-Bus keep for this system. Some systems leave
/// /etc/machine-id empty and keep the id only in the D-Bus copy.
#[cfg(target_os = "linux")]
pub fn machine_id() -> Option<String> {
    ["/etc/machine-id", "/var/lib/dbus/machine-id"]
        .iter()
        .find_map(|p| {
            let id = std::fs::read_to_string(p).ok()?;
            let id = id.trim();
            (!id.is_empty()).then(|| id.to_owned())
        })
}

/// The platform UUID of this Mac.
#[cfg(target_os = "macos")]
pub fn machine_id() -> Option<String> {
    let out = std::process::Command::new("/usr/sbin/ioreg")
        .args(["-rd1", "-c", "IOPlatformExpertDevice"])
        .output()
        .ok()?;
    platform_uuid(&String::from_utf8_lossy(&out.stdout))
}

#[cfg(any(target_os = "macos", test))]
fn platform_uuid(ioreg: &str) -> Option<String> {
    let line = ioreg.lines().find(|l| l.contains("\"IOPlatformUUID\""))?;
    // `"IOPlatformUUID" = "0A1B2C3D-…"`: the value is the last quoted part.
    let value = line.rsplit('"').nth(1)?;
    (!value.is_empty()).then(|| value.to_owned())
}

/// Whether every megabyte costs the player something: a phone's network or a line that Windows
/// knows as a limited one. Without an answer it counts as one.
#[cfg(windows)]
pub fn metered(_: &tauri::AppHandle) -> bool {
    use windows::Networking::Connectivity::{NetworkCostType, NetworkInformation};
    let free = || -> windows::core::Result<bool> {
        let cost = NetworkInformation::GetInternetConnectionProfile()?.GetConnectionCost()?;
        Ok(cost.NetworkCostType()? == NetworkCostType::Unrestricted && !cost.Roaming()?)
    };
    !free().unwrap_or(false)
}
#[cfg(target_os = "android")]
pub fn metered(app: &tauri::AppHandle) -> bool {
    crate::mobile(app, "metered", serde_json::json!({})).map_or(true, |v| v["metered"].as_bool().unwrap_or(true))
}

/// NetworkManager knows of a line that is paid for by the megabyte.
#[cfg(target_os = "linux")]
pub fn metered(_: &tauri::AppHandle) -> bool {
    let said = std::process::Command::new("nmcli").args(["-g", "GENERAL.METERED", "device", "show"]).output();
    !said.is_ok_and(|said| {
        let said = String::from_utf8_lossy(&said.stdout);
        said.lines().any(|line| line.starts_with("no")) && !said.lines().any(|line| line.starts_with("yes"))
    })
}
/// macOS tells no program without a certificate what a line costs, but a phone that shares its own
/// gives addresses of its own: 172.20.10.x an iPhone and 192.168.43.x an Android.
#[cfg(target_os = "macos")]
pub fn metered(_: &tauri::AppHandle) -> bool {
    if_addrs::get_if_addrs().map_or(true, |all| {
        all.iter().any(|one| matches!(one.ip(), std::net::IpAddr::V4(ip) if matches!(ip.octets(), [172, 20, 10, _] | [192, 168, 43, _])))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marks_are_hashes_of_real_ids() {
        let a = mark(Some("3F2504E0-4F89-11D3-9A0C-0305E82C3301".into())).unwrap();
        assert_eq!(a.len(), 64);
        assert!(a.bytes().all(|c| c.is_ascii_hexdigit()));
        // Case and spaces around the id do not change the mark.
        assert_eq!(
            mark(Some(" 3f2504e0-4f89-11d3-9a0c-0305e82c3301\n".into())),
            Some(a)
        );
        assert_eq!(mark(None), None);
        assert_eq!(mark(Some("short".into())), None);
        assert_eq!(
            mark(Some("00000000-0000-0000-0000-000000000000".into())),
            None
        );
    }

    #[test]
    fn the_id_of_a_mac_is_read_from_its_registry() {
        let said = "  | {\n  |   \"IOPlatformSerialNumber\" = \"X\"\n  |   \"IOPlatformUUID\" = \"0A1B2C3D-0000-1111-2222-333344445555\"\n";
        assert_eq!(platform_uuid(said).as_deref(), Some("0A1B2C3D-0000-1111-2222-333344445555"));
        assert_eq!(platform_uuid("nothing"), None);
    }

    #[cfg(any(windows, target_os = "macos"))]
    #[test]
    fn this_system_has_an_id() {
        assert!(mark(machine_id()).is_some());
    }
}
