//! The windows of Windows where a player chooses files and folders, and its recycle bin.

use std::path::{Path, PathBuf};

use windows::core::{w, Result, HSTRING, PCWSTR};
use windows::Win32::Foundation::{ERROR_CANCELLED, HWND};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED};
use windows::Win32::UI::Shell::Common::COMDLG_FILTERSPEC;
use windows::Win32::UI::Shell::{
    FileOpenDialog, IFileOpenDialog, IShellItem, SHCreateItemFromParsingName, SHFileOperationW, FOF_ALLOWUNDO, FOF_NOCONFIRMATION, FOF_NOERRORUI, FOF_SILENT, FOS_ALLOWMULTISELECT, FOS_FILEMUSTEXIST,
    FOS_FORCEFILESYSTEM, FOS_PICKFOLDERS, FO_DELETE, SHFILEOPSTRUCTW, SIGDN_FILESYSPATH,
};

/// Asks on a thread of its own: such a window wants one that belongs to nobody else.
fn ask<T: Send + 'static>(with: impl FnOnce(&IFileOpenDialog) -> Result<T> + Send + 'static) -> crate::net::Result<Option<T>> {
    let asked = std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let out = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).and_then(|dialog: IFileOpenDialog| with(&dialog));
        CoUninitialize();
        out
    });
    match asked.join() {
        Ok(Ok(out)) => Ok(Some(out)),
        // The player has closed the window.
        Ok(Err(e)) if e.code() == ERROR_CANCELLED.to_hresult() => Ok(None),
        Ok(Err(e)) => Err(format!("Windows не открыла окно выбора: {e}")),
        Err(_) => Err("Windows не открыла окно выбора".into()),
    }
}

unsafe fn path(item: &IShellItem) -> Result<PathBuf> {
    let text = item.GetDisplayName(SIGDN_FILESYSPATH)?;
    let path = text.to_string().unwrap_or_default().into();
    CoTaskMemFree(Some(text.0 as _));
    Ok(path)
}

/// The words of a window in the language of the player.
fn said(text: &str) -> HSTRING {
    HSTRING::from(crate::tongue::say(text))
}

/// Files for a film: videos, music, pictures.
pub fn files(over: isize) -> crate::net::Result<Vec<PathBuf>> {
    let chosen = ask(move |dialog| unsafe {
        let (films, any) = (said("Видео, звук и картинки"), said("Все файлы"));
        let kinds = [
            COMDLG_FILTERSPEC { pszName: PCWSTR(films.as_ptr()), pszSpec: w!("*.mp4;*.mov;*.m4v;*.webm;*.mkv;*.mp3;*.m4a;*.wav;*.ogg;*.opus;*.flac;*.png;*.jpg;*.jpeg;*.webp;*.gif") },
            COMDLG_FILTERSPEC { pszName: PCWSTR(any.as_ptr()), pszSpec: w!("*.*") },
        ];
        dialog.SetFileTypes(&kinds)?;
        dialog.SetOptions(dialog.GetOptions()? | FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST | FOS_ALLOWMULTISELECT)?;
        dialog.SetTitle(&said("Что добавить в ролик"))?;
        dialog.Show(Some(HWND(over as _)))?;
        let all = dialog.GetResults()?;
        (0..all.GetCount()?).map(|i| path(&all.GetItemAt(i)?)).collect()
    });
    chosen.map(Option::unwrap_or_default)
}

/// An archive with a world.
pub fn archive(over: isize) -> crate::net::Result<Option<PathBuf>> {
    ask(move |dialog| unsafe {
        let archives = said("Архив с миром");
        dialog.SetFileTypes(&[COMDLG_FILTERSPEC { pszName: PCWSTR(archives.as_ptr()), pszSpec: w!("*.zip") }])?;
        dialog.SetOptions(dialog.GetOptions()? | FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST)?;
        dialog.SetTitle(&said("Мир из архива"))?;
        dialog.Show(Some(HWND(over as _)))?;
        path(&dialog.GetResult()?)
    })
}

/// The folder films go to.
pub fn folder(over: isize, now: &Path) -> crate::net::Result<Option<PathBuf>> {
    let now = HSTRING::from(now);
    ask(move |dialog| unsafe {
        dialog.SetOptions(dialog.GetOptions()? | FOS_FORCEFILESYSTEM | FOS_PICKFOLDERS)?;
        dialog.SetTitle(&said("Куда складывать записи"))?;
        if let Ok(item) = SHCreateItemFromParsingName::<_, _, IShellItem>(&now, None) {
            let _ = dialog.SetFolder(&item);
        }
        dialog.Show(Some(HWND(over as _)))?;
        path(&dialog.GetResult()?)
    })
}

/// Puts a file into the recycle bin.
pub fn bin(file: &Path) -> crate::net::Result<()> {
    // The list of files ends with an empty one.
    let mut from: Vec<u16> = HSTRING::from(file).to_vec();
    from.extend([0, 0]);
    let mut what = SHFILEOPSTRUCTW { wFunc: FO_DELETE, pFrom: PCWSTR(from.as_ptr()), fFlags: (FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT | FOF_NOERRORUI).0 as u16, ..Default::default() };
    let code = unsafe { SHFileOperationW(&mut what) };
    if code != 0 || what.fAnyOperationsAborted.as_bool() || file.exists() {
        return Err("Файл не удалился: возможно, он открыт в другой программе".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_film_goes_to_the_bin() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("Ненужный ролик (проверка лаунчера).txt");
        std::fs::write(&file, "test").unwrap();
        super::bin(&file).unwrap();
        assert!(!file.exists());
        assert!(super::bin(&file).is_err());
    }
}
