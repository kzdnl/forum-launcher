//! Where macOS and Linux keep the player's key to the forum: a file that only their own account can
//! open. The store of passwords of macOS asks for the password of the computer anew after every
//! update of a program without a paid certificate, and many a Linux has no such store at all.

use std::{
    fs,
    io::{self, Write},
    os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt},
    path::{Path, PathBuf},
};

fn file(root: &Path, key: &str) -> PathBuf {
    root.join("keys").join(key)
}

pub fn read(root: &Path, key: &str) -> io::Result<Option<String>> {
    match fs::read_to_string(file(root, key)) {
        Ok(value) => Ok(Some(value)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

pub fn write(root: &Path, key: &str, value: Option<&str>) -> io::Result<()> {
    let file = file(root, key);
    let Some(value) = value else {
        return match fs::remove_file(file) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
            _ => Ok(()),
        };
    };
    let dir = root.join("keys");
    match fs::DirBuilder::new().mode(0o700).create(&dir) {
        Err(e) if e.kind() == io::ErrorKind::AlreadyExists => fs::set_permissions(&dir, fs::Permissions::from_mode(0o700))?,
        made => made?,
    }
    let part = file.with_extension("part");
    let _ = fs::remove_file(&part);
    let mut out = fs::OpenOptions::new().write(true).create_new(true).mode(0o600).open(&part)?;
    out.write_all(value.as_bytes())?;
    out.sync_all()?;
    fs::rename(part, file)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_key_is_kept_from_others_and_forgotten_when_asked() {
        let root = tempfile::tempdir().unwrap();
        assert_eq!(read(root.path(), "session").unwrap(), None);
        write(root.path(), "session", None).unwrap();
        write(root.path(), "session", Some("one")).unwrap();
        write(root.path(), "session", Some("two")).unwrap();
        assert_eq!(read(root.path(), "session").unwrap().as_deref(), Some("two"));
        let mode = |path: &Path| fs::metadata(path).unwrap().permissions().mode() & 0o777;
        assert_eq!((mode(&root.path().join("keys")), mode(&file(root.path(), "session"))), (0o700, 0o600));
        write(root.path(), "session", None).unwrap();
        assert_eq!(read(root.path(), "session").unwrap(), None);
    }
}
