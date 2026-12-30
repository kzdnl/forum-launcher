//! A way round a video driver that falls as the game opens its window. Linux has it in the system:
//! Mesa draws on the processor when it is asked to, so nothing has to be brought. macOS has one
//! OpenGL for every Mac and nothing beside it. For Windows see video.rs.

use crate::{
    crash::Crash,
    net::{Progress, Stop},
};
use serde::{Deserialize, Serialize};
use std::{fs, path::Path};

/// Drawing on the processor.
const SOFT: &str = "llvmpipe";

#[derive(Serialize, Deserialize)]
struct Kept {
    way: String,
    driver: String,
}

fn note(root: &Path) -> std::path::PathBuf {
    root.join("runtime").join("video.json")
}

/// DirectX is a part of Windows.
pub fn stand_in_fell(_: Option<&str>, _: Option<i32>, _: &Crash) -> bool {
    false
}
pub fn cardless(_: Option<&str>, _: &str) -> bool {
    false
}

pub fn way(root: &Path) -> Option<&'static str> {
    chosen(root, &crate::faults::hardware())
}
/// The choice holds until the card or its driver is another one.
fn chosen(root: &Path, driver: &str) -> Option<&'static str> {
    let kept: Kept = serde_json::from_slice(&fs::read(note(root)).ok()?).ok()?;
    (cfg!(target_os = "linux") && kept.way == SOFT && kept.driver == driver).then_some(SOFT)
}
pub fn next(way: Option<&str>) -> Option<&'static str> {
    (cfg!(target_os = "linux") && way.is_none()).then_some(SOFT)
}
/// A mark in the line of Java that the game draws so; the rest is said by `env`.
pub fn agent(_: &Path, _: &Path, way: &str) -> Option<String> {
    Some(format!("-Dforum.video={way}"))
}
/// What tells Mesa to draw on the processor, also where the driver of NVIDIA stands before it.
#[cfg(target_os = "linux")]
pub fn env(_: &str) -> Vec<(&'static str, &'static str)> {
    vec![("LIBGL_ALWAYS_SOFTWARE", "1"), ("GALLIUM_DRIVER", SOFT), ("__GLX_VENDOR_LIBRARY_NAME", "mesa")]
}
pub fn told(_: &str) -> &'static str {
    "Видеодрайвер не справился с игрой — её рисует процессор, это медленнее. Обновите драйвер видеокарты с сайта её производителя"
}
/// Whether the video driver is what stopped the game, and drawing without it may help.
pub fn fell(crash: &Crash) -> bool {
    match crash {
        Crash::NoOpenGl => true,
        Crash::Native(library) => crate::crash::draws(library) && !library.to_ascii_lowercase().contains("vulkan"),
        _ => false,
    }
}
/// Remembers the way for the next starts, or forgets it when none of them helped.
pub fn keep(root: &Path, way: Option<&str>) {
    let file = note(root);
    let _ = match way {
        Some(way) => fs::write(&file, serde_json::to_vec(&Kept { way: way.to_owned(), driver: crate::faults::hardware() }).unwrap_or_default()),
        None => fs::remove_file(&file),
    };
}
pub async fn bring(_: &Progress, _: &reqwest::Client, _: &Path, _: &Path) -> Result<bool, Stop> {
    Ok(cfg!(target_os = "linux"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_driver_that_falls_is_left_until_it_is_another_one() {
        let home = tempfile::tempdir().unwrap();
        fs::create_dir(home.path().join("runtime")).unwrap();
        assert_eq!(way(home.path()), None);
        let linux = cfg!(target_os = "linux").then_some(SOFT);
        assert_eq!((next(None), next(Some(SOFT))), (linux, None));
        keep(home.path(), Some(SOFT));
        assert_eq!((way(home.path()), chosen(home.path(), "another card")), (linux, None));
        keep(home.path(), None);
        assert_eq!(way(home.path()), None);
        for library in ["libGLX_nvidia.so.0", "libgallium-24.2.8.so", "iris_dri.so", "libGL.so.1", "AppleMetalOpenGLRenderer", "AppleIntelICLGraphicsGLDriver"] {
            assert!(fell(&Crash::Native(library.into())), "{library}");
        }
        assert!(!fell(&Crash::Native("libjvm.so".into())) && !fell(&Crash::Native("libvulkan_intel.so".into())) && !fell(&Crash::Unknown));
    }
}
