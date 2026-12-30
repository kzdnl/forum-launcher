//! What the player trades for frames, with switches in the launcher's FPS section.
//! On Windows the game runs above programs in the background, a laptop renders it on its
//! more powerful graphics card, and its memory is swept without pauses. On Android the player chooses the size of the picture
//! and whether the screen may draw above 60 frames; there the game's own activity acts on
//! them. All of it touches only the game the launcher starts.

use serde::Deserialize;
#[cfg(any(windows, target_os = "linux"))]
use std::path::Path;

#[derive(Clone, Copy, Debug, Default, PartialEq, Deserialize)]
pub struct Speed {
    /// The game gets the processor before programs in the background.
    #[serde(default)]
    pub priority: bool,
    /// A computer with two graphics cards renders the game on the stronger one.
    #[serde(default)]
    pub gpu: bool,
    /// Java sweeps the game's memory while it runs instead of stopping it for a moment.
    #[serde(default)]
    pub smooth: bool,
    /// The picture in percent of the phone's screen; 0 leaves its size to the game's activity.
    #[serde(default)]
    pub picture: u8,
    /// The phone's screen runs at its full rate, and its processor without the sparing mode.
    #[serde(default)]
    pub full: bool,
}

/// Windows: the creation flag that starts the game above normal priority. "High" would
/// starve the sound and the launcher's own voice chat, so it stays one step up.
#[cfg(windows)]
pub fn priority_flag(speed: Speed) -> u32 {
    const ABOVE_NORMAL_PRIORITY_CLASS: u32 = 0x0000_8000;
    if speed.priority {
        ABOVE_NORMAL_PRIORITY_CLASS
    } else {
        0
    }
}

/// Windows keeps the graphics card per program, as Settings → System → Display →
/// Graphics does. While the switch is on, the game's Java is marked «High performance»;
/// once it is off, the launcher takes back only the marks it set itself, listed in
/// `gpu-preference.json`, and never a choice the player made in Settings.
#[cfg(windows)]
pub fn prefer_gpu(root: &Path, java: &Path, on: bool) {
    use std::collections::BTreeSet;
    use windows_sys::Win32::System::Registry::{RegDeleteKeyValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ};
    let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let marks = root.join("gpu-preference.json");
    let mut set: BTreeSet<String> = std::fs::read(&marks).ok().and_then(|d| serde_json::from_slice(&d).ok()).unwrap_or_default();
    // java.exe starts the game; javaw.exe beside it is the same program without a console.
    let mut exes = vec![java.to_path_buf()];
    if let Some(dir) = java.parent() {
        for name in ["java.exe", "javaw.exe"] {
            let exe = dir.join(name);
            if exe.is_file() && !exes.contains(&exe) {
                exes.push(exe);
            }
        }
    }
    let key = wide(r"Software\Microsoft\DirectX\UserGpuPreferences");
    let data = wide("GpuPreference=2;");
    let before = set.clone();
    for exe in exes {
        let path = exe.to_string_lossy().into_owned();
        let name = wide(&path);
        if on {
            // SAFETY: the key, name and data are NUL-terminated UTF-16 strings that live
            // across the call; the size counts the data's bytes with its terminator.
            let done = unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), REG_SZ, data.as_ptr().cast(), (data.len() * 2) as u32) };
            if done == 0 {
                set.insert(path);
            }
        } else if set.remove(&path) {
            // SAFETY: as above; a value already gone is fine.
            unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr()) };
        }
    }
    if set != before {
        let _ = std::fs::write(&marks, serde_json::to_vec(&set).unwrap_or_default());
    }
}

/// Takes back every mark the launcher has set, as it is being removed from the computer.
#[cfg(windows)]
pub fn forget_gpu(roots: &[std::path::PathBuf]) {
    use windows_sys::Win32::System::Registry::{RegDeleteKeyValueW, HKEY_CURRENT_USER};
    let key = crate::webview::wide(r"Software\Microsoft\DirectX\UserGpuPreferences");
    for root in roots {
        let marks: Option<Vec<String>> = std::fs::read(root.join("gpu-preference.json")).ok().and_then(|d| serde_json::from_slice(&d).ok());
        for path in marks.unwrap_or_default() {
            let name = crate::webview::wide(&path);
            // SAFETY: both names end with a zero; a value already gone is fine.
            unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr()) };
        }
    }
}

/// Linux: what PRIME offload reads on a computer with two graphics cards, as `prime-run`
/// sets it for the NVIDIA driver and `DRI_PRIME` for Mesa. One card gets nothing.
#[cfg(target_os = "linux")]
pub fn gpu_env(speed: Speed) -> Vec<(&'static str, &'static str)> {
    gpu_env_in(speed, Path::new("/sys/class/drm"), Path::new("/proc/driver/nvidia/version"))
}

#[cfg(target_os = "linux")]
fn gpu_env_in(speed: Speed, drm: &Path, nvidia: &Path) -> Vec<(&'static str, &'static str)> {
    if !speed.gpu {
        return vec![];
    }
    // Render nodes, not cards: a display adapter without rendering has no renderD node.
    let renderers = std::fs::read_dir(drm)
        .map(|d| d.filter_map(|e| e.ok()).filter(|e| e.file_name().to_string_lossy().starts_with("renderD")).count())
        .unwrap_or(0);
    if renderers < 2 {
        return vec![];
    }
    if nvidia.exists() {
        vec![("__NV_PRIME_RENDER_OFFLOAD", "1"), ("__GLX_VENDOR_LIBRARY_NAME", "nvidia"), ("__VK_LAYER_NV_optimus", "NVIDIA_only")]
    } else {
        vec![("DRI_PRIME", "1")]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn switches_come_from_the_window() {
        let s: Speed = serde_json::from_str(r#"{"priority":true}"#).unwrap();
        assert_eq!(s, Speed { priority: true, ..Speed::default() });
        assert_eq!(serde_json::from_str::<Speed>(r#"{"picture":75,"full":true}"#).unwrap(), Speed { picture: 75, full: true, ..Speed::default() });
        assert_eq!(serde_json::from_str::<Speed>("{}").unwrap(), Speed::default());
        #[cfg(windows)]
        assert_eq!((priority_flag(s), priority_flag(Speed::default())), (0x8000, 0));
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn prime_needs_two_renderers() {
        let drm = tempfile::tempdir().unwrap();
        let on = Speed { gpu: true, ..Default::default() };
        let none = drm.path().join("no-nvidia");
        std::fs::create_dir(drm.path().join("renderD128")).unwrap();
        std::fs::create_dir(drm.path().join("card0")).unwrap();
        std::fs::create_dir(drm.path().join("card1")).unwrap();
        assert!(gpu_env_in(on, drm.path(), &none).is_empty());
        std::fs::create_dir(drm.path().join("renderD129")).unwrap();
        assert_eq!(gpu_env_in(on, drm.path(), &none), vec![("DRI_PRIME", "1")]);
        let nvidia = drm.path().join("version");
        std::fs::write(&nvidia, "NVRM").unwrap();
        assert_eq!(gpu_env_in(on, drm.path(), &nvidia)[0], ("__NV_PRIME_RENDER_OFFLOAD", "1"));
        assert!(gpu_env_in(Speed::default(), drm.path(), &nvidia).is_empty());
    }

    // Writes to the real registry of the current user: run by hand on Windows.
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn marks_and_unmarks_only_its_own_java() {
        let root = tempfile::tempdir().unwrap();
        let java = root.path().join("bin").join("java.exe");
        std::fs::create_dir_all(java.parent().unwrap()).unwrap();
        std::fs::write(&java, b"").unwrap();
        prefer_gpu(root.path(), &java, true);
        let marks = std::fs::read_to_string(root.path().join("gpu-preference.json")).unwrap();
        assert!(marks.contains("java.exe"), "{marks}");
        prefer_gpu(root.path(), &java, false);
        assert_eq!(std::fs::read_to_string(root.path().join("gpu-preference.json")).unwrap(), "[]");
    }
}
