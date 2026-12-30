//! The windows of macOS and Linux where a player chooses files and folders, and their recycle bins:
//! the same as pick.rs has for Windows.

use crate::net::{error, Result};
use crate::tongue::say;
use std::path::{Path, PathBuf};

fn ask(title: &str) -> rfd::FileDialog {
    rfd::FileDialog::new().set_title(say(title))
}

/// Files for a film: videos, music, pictures.
pub fn files(_: isize) -> Result<Vec<PathBuf>> {
    let kinds = ["mp4", "mov", "m4v", "webm", "mkv", "mp3", "m4a", "wav", "ogg", "opus", "flac", "png", "jpg", "jpeg", "webp", "gif"];
    let dialog = ask("Что добавить в ролик").add_filter(say("Видео, звук и картинки"), &kinds).add_filter(say("Все файлы"), &["*"]);
    Ok(dialog.pick_files().unwrap_or_default())
}

/// An archive with a world.
pub fn archive(_: isize) -> Result<Option<PathBuf>> {
    Ok(ask("Мир из архива").add_filter(say("Архив с миром"), &["zip"]).pick_file())
}

/// The folder films go to.
pub fn folder(_: isize, now: &Path) -> Result<Option<PathBuf>> {
    Ok(ask("Куда складывать записи").set_directory(now).pick_folder())
}

/// Puts a file or a folder into the recycle bin.
#[cfg(target_os = "macos")]
pub fn bin(file: &Path) -> Result<()> {
    use objc2_foundation::{NSFileManager, NSString, NSURL};
    let url = NSURL::fileURLWithPath(&NSString::from_str(&file.to_string_lossy()));
    NSFileManager::defaultManager().trashItemAtURL_resultingItemURL_error(&url, None).map_err(|e| error(e.localizedDescription()))
}
/// Puts a file or a folder into the recycle bin: the desktop knows the one of every disk, and
/// without its help the one in the player's home is taken (specifications.freedesktop.org/trash-spec).
#[cfg(target_os = "linux")]
pub fn bin(file: &Path) -> Result<()> {
    let helped = std::process::Command::new("gio").args(["trash", "--"]).arg(file).stderr(std::process::Stdio::null()).status();
    if helped.is_ok_and(|status| status.success()) && !file.exists() {
        return Ok(());
    }
    let home = std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).filter(|p| p.is_absolute());
    let home = home.or_else(|| Some(PathBuf::from(std::env::var_os("HOME")?).join(".local/share"))).ok_or("Корзина не найдена")?;
    home_bin(file, &home.join("Trash"))
}

#[cfg(target_os = "linux")]
fn home_bin(file: &Path, bin: &Path) -> Result<()> {
    use std::{fs, io::Write};
    let (files, notes) = (bin.join("files"), bin.join("info"));
    fs::create_dir_all(&files).and_then(|()| fs::create_dir_all(&notes)).map_err(error)?;
    let file = fs::canonicalize(file).map_err(error)?;
    let name = file.file_name().unwrap_or_default().to_string_lossy().into_owned();
    // SAFETY: the clock fills the zeroed struct it is given.
    let time = unsafe {
        let (now, mut day): (_, libc::tm) = (libc::time(std::ptr::null_mut()), std::mem::zeroed());
        libc::localtime_r(&now, &mut day);
        format!("{:04}-{:02}-{:02}T{:02}:{:02}:{:02}", day.tm_year + 1900, day.tm_mon + 1, day.tm_mday, day.tm_hour, day.tm_min, day.tm_sec)
    };
    for turn in 1..1000 {
        let own = if turn == 1 { name.clone() } else { format!("{name}.{turn}") };
        let note = notes.join(format!("{own}.trashinfo"));
        // The note is written first and only where there is none: it keeps the name.
        let Ok(mut out) = fs::OpenOptions::new().write(true).create_new(true).open(&note) else { continue };
        let path = percent_encoding::percent_encode(file.as_os_str().as_encoded_bytes(), PATH);
        let kept = write!(out, "[Trash Info]\nPath={path}\nDeletionDate={time}\n").and_then(|()| fs::rename(&file, files.join(own)));
        return kept.map_err(|e| {
            let _ = fs::remove_file(note);
            format!("Файл не ушёл в корзину: {e}")
        });
    }
    Err("В корзине слишком много файлов с этим именем".into())
}
#[cfg(target_os = "linux")]
const PATH: &percent_encoding::AsciiSet = &percent_encoding::NON_ALPHANUMERIC.remove(b'/').remove(b'-').remove(b'_').remove(b'.').remove(b'~');

#[cfg(test)]
mod tests {
    #[cfg(target_os = "linux")]
    #[test]
    fn a_world_goes_to_the_bin_with_a_note_of_where_it_was() {
        let dir = tempfile::tempdir().unwrap();
        let bin = dir.path().join("Trash");
        for turn in ["one", "two"] {
            let world = dir.path().join("Мой мир");
            std::fs::create_dir(&world).unwrap();
            std::fs::write(world.join("level.dat"), turn).unwrap();
            super::home_bin(&world, &bin).unwrap();
            assert!(!world.exists());
        }
        assert_eq!(std::fs::read_to_string(bin.join("files/Мой мир/level.dat")).unwrap(), "one");
        assert_eq!(std::fs::read_to_string(bin.join("files/Мой мир.2/level.dat")).unwrap(), "two");
        let note = std::fs::read_to_string(bin.join("info/Мой мир.trashinfo")).unwrap();
        assert!(note.starts_with("[Trash Info]\nPath=/") && note.contains("%D0%9C%D0%BE%D0%B9%20%D0%BC%D0%B8%D1%80\nDeletionDate=20"), "{note}");
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn a_film_goes_to_the_bin() {
        let dir = tempfile::tempdir_in(std::env::var_os("HOME").unwrap()).unwrap();
        let file = dir.path().join("Ненужный ролик (проверка лаунчера).txt");
        std::fs::write(&file, "test").unwrap();
        super::bin(&file).unwrap();
        assert!(!file.exists());
        assert!(super::bin(&file).is_err());
    }
}
