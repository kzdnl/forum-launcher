//! A way round a video driver that falls as the game opens its window, or that has no OpenGL at
//! all: the game draws through Mesa, which speaks to the card in DirectX 12, or draws on the
//! processor when that fails too. Mesa comes with HMCL's loader for it (see NOTICE) once, when the
//! computer needs it, and the choice holds until the driver is another one.

use crate::{
    crash::Crash,
    net::{self, Artifact, Meter, Progress, Stop},
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};

/// The better way first.
const WAYS: [&str; 2] = ["d3d12", "llvmpipe"];

/// The loader for each kind of Java, by the mark of the processor in its program: size and SHA-256.
const LOADERS: [(&str, u16, u64, &str); 3] = [
    ("x64", 0x8664, 51_984_314, "172e0dc0dd165960ac264c614844042028d7d3e326a620c0c1f8b000e5c10139"),
    ("arm64", 0xaa64, 46_595_501, "4f8578ec46c2070aa3bcdc409c9e67dffe22b70a056026755b7ff79b704d8f40"),
    ("x86", 0x014c, 43_052_015, "9d05436b3c9f507eb8e012ba153d0c59c77845a746b71ddeda683f5781a0fbde"),
];
const SOURCE: &str = "https://repo1.maven.org/maven2/org/glavo/mesa-loader-windows/26.2.6/mesa-loader-windows-26.2.6";

#[derive(Serialize, Deserialize)]
struct Kept {
    way: String,
    driver: String,
}

fn note(root: &Path) -> PathBuf {
    root.join("runtime").join("video.json")
}

/// The video cards of the computer with their drivers, in a line.
pub fn cards() -> String {
    let class = "SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}";
    let mut all: Vec<String> = (0..8)
        .filter_map(|n| {
            let about = |name: &str| crate::device::registry(&format!("{class}\\{n:04}"), name);
            Some(format!("{} {}", about("DriverDesc")?, about("DriverVersion").unwrap_or_default()).trim().to_owned())
        })
        .collect();
    all.dedup();
    all.join(", ")
}

/// The driver the choice was made for. Over a remote desktop the same card has no OpenGL, and the
/// choice made there says nothing of the computer's own screen.
pub fn driver() -> String {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_REMOTESESSION};
    // SAFETY: the call takes a number and gives one back.
    let far = unsafe { GetSystemMetrics(SM_REMOTESESSION) } != 0;
    format!("{}{}", cards(), if far { ", remote" } else { "" })
}

/// How the game draws on this computer, when not through the driver's own OpenGL.
pub fn way(root: &Path) -> Option<&'static str> {
    chosen(root, &driver())
}
fn chosen(root: &Path, driver: &str) -> Option<&'static str> {
    let kept: Kept = serde_json::from_slice(&fs::read(note(root)).ok()?).ok()?;
    WAYS.into_iter().find(|way| *way == kept.way && kept.driver == driver)
}

/// Whether the video driver is what stopped the game, and drawing without it may help.
pub fn fell(crash: &Crash) -> bool {
    match crash {
        Crash::NoOpenGl => true,
        Crash::Native(library) => crate::crash::draws(library) && !library.to_ascii_lowercase().contains("vulkan") && !library.to_ascii_lowercase().starts_with("amdvlk"),
        _ => false,
    }
}

/// Whether the stand-in for the driver fell itself: DirectX closes the game with its own number, and
/// neither a report of Java nor a library names it.
pub fn stand_in_fell(way: Option<&str>, code: Option<i32>, crash: &Crash) -> bool {
    let of_directx = |code: u32| matches!(code >> 16, 0x8007 | 0x887a) || code == 0x8000_4005;
    way == Some("d3d12") && matches!(crash, Crash::Unknown | Crash::Cut { .. } | Crash::Unloaded(_)) && code.is_some_and(|c| of_directx(c as u32))
}

/// Whether DirectX has found no card and draws on the processor: the other way does the same work
/// more surely.
pub fn cardless(way: Option<&str>, log: &str) -> bool {
    way == Some("d3d12") && log.contains("D3D12 (Microsoft Basic Render Driver)")
}

/// What to try after this way.
pub fn next(way: Option<&str>) -> Option<&'static str> {
    match way {
        None => WAYS.first().copied(),
        Some(way) => WAYS.iter().skip_while(|w| **w != way).nth(1).copied(),
    }
}

/// What the player reads as the game starts this way.
pub fn told(way: &str) -> &'static str {
    match way {
        "d3d12" => "Видеодрайвер не справился с OpenGL — игра запускается через DirectX 12. Обновите драйвер видеокарты, и она вернётся к обычному способу",
        _ => "Видеодрайвер не справился с игрой — её рисует процессор, это медленнее. Обновите драйвер видеокарты с сайта её производителя",
    }
}

/// The processor a program is made for. Mojang's Java does not tell it in its own notes.
fn processor(program: &Path) -> Option<u16> {
    use std::io::Read;
    let mut head = Vec::new();
    fs::File::open(program).ok()?.take(4096).read_to_end(&mut head).ok()?;
    let at = u32::from_le_bytes(head.get(0x3c..0x40)?.try_into().ok()?) as usize;
    let mark = head.get(at..)?.strip_prefix(b"PE\0\0")?;
    Some(u16::from_le_bytes([*mark.first()?, *mark.get(1)?]))
}

fn loader(root: &Path, java: &Path) -> Option<(PathBuf, String, Artifact<'static>)> {
    use os_info::Version::Semantic;
    if !matches!(os_info::get().version(), Semantic(major, ..) if *major >= 10) {
        return None;
    }
    let kind = processor(java)?;
    let (name, _, size, sha256) = LOADERS.into_iter().find(|(_, mark, ..)| *mark == kind)?;
    let jar = cache(root).join(&sha256[..2]).join(sha256);
    Some((jar, format!("{SOURCE}-{name}.jar"), Artifact { size, sha512: "", sha256 }))
}
fn cache(root: &Path) -> PathBuf {
    root.join("runtime").join("mesa")
}

/// What makes Java draw this way; None when the loader for it is not here.
pub fn agent(root: &Path, java: &Path, way: &str) -> Option<String> {
    let (jar, _, artifact) = loader(root, java)?;
    let here = fs::metadata(&jar).is_ok_and(|m| m.len() == artifact.size) && crate::place::readable(&jar);
    here.then(|| format!("-javaagent:{}={way}", jar.display()))
}

/// Brings the loader; false when there is none for this computer.
pub async fn bring(progress: &Progress, client: &reqwest::Client, root: &Path, java: &Path) -> Result<bool, Stop> {
    let Some((jar, url, artifact)) = loader(root, java) else { return Ok(false) };
    if !crate::place::readable(&jar) {
        return Ok(false);
    }
    let meter = Meter::new(progress, "Загрузка замены видеодрайвера", artifact.size, 1);
    net::library(client, &url, &jar, artifact, &cache(root), Some(&meter)).await?;
    Ok(true)
}

/// Remembers the way for the next starts, or forgets it when none of them helped.
pub fn keep(root: &Path, way: Option<&str>) {
    let file = note(root);
    let _ = match way {
        Some(way) => fs::write(&file, serde_json::to_vec(&Kept { way: way.to_owned(), driver: driver() }).unwrap_or_default()),
        None => fs::remove_file(&file),
    };
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_driver_that_falls_is_left_for_mesa_until_it_is_another_one() {
        let home = tempfile::tempdir().unwrap();
        fs::create_dir_all(home.path().join("runtime")).unwrap();
        assert_eq!(way(home.path()), None);
        assert!(fell(&Crash::NoOpenGl) && fell(&Crash::Native("atio6axx.dll".into())) && fell(&Crash::Native("nvoglv64.dll".into())));
        // Mesa speaks OpenGL alone, and a mod's own library has nothing to do with the card.
        assert!(!fell(&Crash::Native("amdvlk64.dll".into())) && !fell(&Crash::Native("vulkan-1.dll".into())));
        assert!(!fell(&Crash::Native("ntdll.dll".into())) && !fell(&Crash::Unknown));
        assert_eq!((next(None), next(Some("d3d12")), next(Some("llvmpipe"))), (Some("d3d12"), Some("llvmpipe"), None));
        // The numbers of DirectX tell of the stand-in only while it draws.
        for (way, code, fell) in [(Some("d3d12"), -2147024809, true), (Some("d3d12"), 0x887a0005u32 as i32, true), (None, -2147024809, false), (Some("llvmpipe"), -2147024809, false), (Some("d3d12"), 1, false), (Some("d3d12"), -1073741819, false)] {
            assert_eq!(stand_in_fell(way, Some(code), &Crash::Unknown), fell, "{way:?} {code}");
        }
        assert!(!stand_in_fell(Some("d3d12"), Some(-2147024809), &Crash::OutOfMemory) && !stand_in_fell(Some("d3d12"), None, &Crash::Unknown));
        let log = "[Render thread/INFO]: OpenGL Renderer: D3D12 (Microsoft Basic Render Driver)";
        assert!(cardless(Some("d3d12"), log) && !cardless(None, log) && !cardless(Some("d3d12"), "OpenGL Renderer: D3D12 (Radeon RX 580 Series)"));
        keep(home.path(), next(None));
        assert_eq!(way(home.path()), Some("d3d12"));
        assert_eq!(chosen(home.path(), "a newer driver"), None);
        keep(home.path(), None);
        assert_eq!(way(home.path()), None);
    }

    #[test]
    fn every_java_has_its_own_loader() {
        let home = tempfile::tempdir().unwrap();
        let java = home.path().join("java.exe");
        let named = |kind: u16| {
            let mut program = vec![0u8; 0x100];
            program[0x3c] = 0xf0;
            program[0xf0..0xf6].copy_from_slice(&[b'P', b'E', 0, 0, kind as u8, (kind >> 8) as u8]);
            fs::write(&java, program).unwrap();
            loader(home.path(), &java).map(|(_, url, _)| url.rsplit('-').next().unwrap().to_owned())
        };
        assert_eq!(named(0xaa64).as_deref(), Some("arm64.jar"));
        assert_eq!(named(0x014c).as_deref(), Some("x86.jar"));
        assert_eq!(named(0x01c4), None);
        assert_eq!(named(0x8664).as_deref(), Some("x64.jar"));
        // This test is a program itself; a cut one says nothing.
        assert!(LOADERS.iter().any(|(_, mark, ..)| Some(*mark) == processor(&std::env::current_exe().unwrap())));
        fs::write(home.path().join("cut.exe"), b"MZ").unwrap();
        assert_eq!(processor(&home.path().join("cut.exe")), None);
        // Until the loader has come, the game starts as it always did.
        assert_eq!(agent(home.path(), &java, "d3d12"), None);
        assert!(LOADERS.iter().all(|(_, _, _, sum)| sum.len() == 64) && net::game_mirror(SOURCE).is_some());
    }
}
