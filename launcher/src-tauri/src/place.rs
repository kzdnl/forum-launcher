//! Where the game lives when Java cannot read the usual place. On Windows Java takes the path to
//! itself, the class path and the names of native libraries in the alphabet of the system: under
//! C:\Users\Игрок of an English Windows it does not even find its own files («could not find
//! java.dll»), so no version of the game starts. Such a player gets a folder with a plain name
//! next to the shared data of other programs, open to them alone; what the launcher has already
//! put into the usual place moves there.

use sha2::{Digest, Sha256};
use std::{
    env, fs,
    os::windows::ffi::OsStrExt,
    path::{Path, PathBuf},
    ptr::null_mut,
    sync::OnceLock,
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, LocalFree},
    Globalization::{WideCharToMultiByte, CP_ACP, WC_NO_BEST_FIT_CHARS},
    Security::{
        Authorization::{GetNamedSecurityInfoW, SetNamedSecurityInfoW, SE_FILE_OBJECT},
        EqualSid, GetTokenInformation, IsWellKnownSid, TokenUser, WinBuiltinAdministratorsSid, DACL_SECURITY_INFORMATION,
        OWNER_SECURITY_INFORMATION, PROTECTED_DACL_SECURITY_INFORMATION, TOKEN_QUERY, TOKEN_USER,
    },
    System::Threading::{GetCurrentProcess, OpenProcessToken},
};

/// The launcher's data folder: the usual one as long as Java can read its name.
pub fn data(usual: PathBuf) -> PathBuf {
    static PLACE: OnceLock<PathBuf> = OnceLock::new();
    PLACE
        .get_or_init(|| {
            let shared = env::var_os("ProgramData").map(PathBuf::from);
            let place = match shared {
                Some(shared) if !readable(&usual) => plain(&usual, &shared).unwrap_or(usual),
                _ => usual,
            };
            // The installer of Forge and the native libraries of the game are unpacked there.
            if !readable(&env::temp_dir()) {
                let temp = place.join("temp");
                if readable(&temp) && fs::create_dir_all(&temp).is_ok() {
                    env::set_var("TEMP", &temp);
                    env::set_var("TMP", &temp);
                }
            }
            place
        })
        .clone()
}

/// Whether the alphabet of the system has every letter of this path.
pub fn readable(path: &Path) -> bool {
    let Some(name) = path.to_str() else {
        return false;
    };
    if name.is_ascii() {
        return true;
    }
    let name: Vec<u16> = name.encode_utf16().collect();
    let mut bytes = vec![0u8; name.len() * 4];
    let mut lost = 0;
    // SAFETY: both buffers live across the call and go with their true lengths.
    let written = unsafe {
        WideCharToMultiByte(CP_ACP, WC_NO_BEST_FIT_CHARS, name.as_ptr(), name.len() as i32, bytes.as_mut_ptr(), bytes.len() as i32, std::ptr::null(), &mut lost)
    };
    // A system told to write everything in UTF-8 refuses the question; old Java does not know it.
    written > 0 && lost == 0
}

fn plain(usual: &Path, shared: &Path) -> Option<PathBuf> {
    let name = hex::encode(Sha256::digest(usual.to_string_lossy().to_lowercase().as_bytes()));
    // The name of the first launchers: the builds and the worlds of such players lie there.
    let dir = shared.join(format!("ForumLauncher-{}", &name[..12]));
    if !shared.is_absolute() || !readable(&dir) {
        return None;
    }
    fs::create_dir_all(usual).ok()?;
    if fs::create_dir(&dir).is_ok() {
        if !for_one(usual, &dir) {
            let _ = fs::remove_dir(&dir);
            return None;
        }
    } else if !ours(&dir) {
        return None;
    }
    // The builds with their worlds go first: while an open game holds them, all stays as it was.
    let (from, to) = (usual.join("profiles"), dir.join("profiles"));
    if from.is_dir() && !to.exists() {
        fs::rename(&from, &to).ok()?;
    }
    bring(usual, &dir);
    Some(dir)
}

/// Moves what the new folder does not have yet; what another program holds waits for the next start.
fn bring(from: &Path, to: &Path) {
    for entry in fs::read_dir(from).into_iter().flatten().flatten() {
        let name = entry.file_name();
        let new = to.join(&name);
        // The launcher's own window keeps its data there and holds it open.
        if name == "EBWebView" {
            continue;
        }
        if !new.exists() {
            let _ = fs::rename(entry.path(), new);
        } else if name == "profiles" {
            bring(&entry.path(), &new);
        }
    }
}

fn wide(path: &Path) -> Vec<u16> {
    path.as_os_str().encode_wide().chain(Some(0)).collect()
}

/// Gives the new folder the rights of the usual one, which lies among the player's own files.
fn for_one(usual: &Path, dir: &Path) -> bool {
    let (usual, dir) = (wide(usual), wide(dir));
    let (mut rights, mut all) = (null_mut(), null_mut());
    // SAFETY: the names end with a zero and outlive the calls; `rights` points into `all`,
    // which is freed after its last use.
    unsafe {
        if GetNamedSecurityInfoW(usual.as_ptr(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, null_mut(), null_mut(), &mut rights, null_mut(), &mut all) != 0 {
            return false;
        }
        // Without a list everyone may do everything.
        let done = !rights.is_null()
            && SetNamedSecurityInfoW(dir.as_ptr(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION | PROTECTED_DACL_SECURITY_INFORMATION, null_mut(), null_mut(), rights, null_mut()) == 0;
        LocalFree(all);
        done
    }
}

/// Whether this account has made the folder, or an administrator: any other account of the
/// computer could leave one here with files of its own for the game to run.
fn ours(dir: &Path) -> bool {
    // A link is no folder: it may lead anywhere tomorrow.
    if !fs::symlink_metadata(dir).is_ok_and(|m| m.is_dir()) {
        return false;
    }
    let dir = wide(dir);
    let (mut owner, mut all, mut token) = (null_mut(), null_mut(), null_mut());
    // The account's number follows the structure that points to it; eight-byte units align both.
    let mut user = [0u64; 32];
    let mut size = 0;
    // SAFETY: the name ends with a zero and outlives the call; `owner` points into `all`, which
    // is freed after its last use; `user` goes with its true length and is read only when filled.
    unsafe {
        if GetNamedSecurityInfoW(dir.as_ptr(), SE_FILE_OBJECT, OWNER_SECURITY_INFORMATION, &mut owner, null_mut(), null_mut(), null_mut(), &mut all) != 0 {
            return false;
        }
        let mut ours = IsWellKnownSid(owner, WinBuiltinAdministratorsSid) != 0;
        if !ours && OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) != 0 {
            ours = GetTokenInformation(token, TokenUser, user.as_mut_ptr().cast(), size_of_val(&user) as u32, &mut size) != 0
                && EqualSid(owner, (*user.as_ptr().cast::<TOKEN_USER>()).User.Sid) != 0;
            CloseHandle(token);
        }
        LocalFree(all);
        ours
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn data_with_a_name_java_cannot_read_moves_to_a_plain_folder() {
        let tmp = tempfile::tempdir().unwrap();
        // No alphabet of Windows has all of these letters.
        let usual = tmp.path().join("Игрок 玩家 é").join("ru.forumminecraft.launcher");
        let shared = tmp.path().join("shared");
        assert!(readable(&shared) && !readable(&usual));
        let put = |file: &str, text: &str| {
            let file = usual.join(file);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, text).unwrap();
        };
        put("profiles/a/profile.json", "first");
        put("runtime/java.txt", "java");
        put("EBWebView/window.txt", "window");
        put("connected", "");
        assert!(plain(&usual, &shared).is_none(), "without a shared folder all stays");
        assert!(usual.join("profiles/a/profile.json").is_file());

        fs::create_dir(&shared).unwrap();
        let dir = plain(&usual, &shared).unwrap();
        assert!(readable(&dir) && ours(&dir));
        assert_eq!(fs::read_to_string(dir.join("profiles/a/profile.json")).unwrap(), "first");
        assert!(dir.join("runtime/java.txt").is_file() && dir.join("connected").is_file());
        assert!(usual.join("EBWebView/window.txt").is_file() && !dir.join("EBWebView").exists());

        // An older launcher started once more: its new build comes too, the moved one stays as it is.
        put("profiles/a/profile.json", "older");
        put("profiles/b/profile.json", "second");
        assert_eq!(plain(&usual, &shared).unwrap(), dir);
        assert_eq!(fs::read_to_string(dir.join("profiles/a/profile.json")).unwrap(), "first");
        assert_eq!(fs::read_to_string(dir.join("profiles/b/profile.json")).unwrap(), "second");
    }
}
