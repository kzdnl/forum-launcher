//! Games before 1.16 have the address of Mojang's session service written into their auth library,
//! and there is no property that changes it. Such a game gets a copy of the library in which the
//! two questions about joining a world go to the forum: friends with offline accounts get into each
//! other's worlds there as in the new versions. Skins and licensed players stay with Mojang.

use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{Cursor, Read, Write},
    path::{Path, PathBuf},
};

const CLASS: &str = "com/mojang/authlib/yggdrasil/YggdrasilMinecraftSessionService.class";
const MOJANG: &str = "https://sessionserver.mojang.com/session/minecraft/";
/// What the game of a guest says and what the world asks.
const QUESTIONS: [&str; 2] = ["join", "hasJoined"];

/// The auth library on the game's class path.
pub fn jar(jvm: &[String]) -> Option<&str> {
    let separator = if cfg!(windows) { ';' } else { ':' };
    jvm.iter().flat_map(|arg| arg.split(separator)).find(|p| {
        Path::new(p)
            .file_name()
            .and_then(|n| n.to_str())
            .is_some_and(|n| n.starts_with("authlib-") && n.ends_with(".jar"))
    })
}

/// The same class with both addresses at the forum, or None when it is written in another way.
fn redirected(class: &[u8], session: &str) -> Option<Vec<u8>> {
    let short = |at: usize| Some(u16::from_be_bytes([*class.get(at)?, *class.get(at + 1)?]));
    if class.get(..4)? != [0xca, 0xfe, 0xba, 0xbe] {
        return None;
    }
    let count = short(8)?;
    let mut out = class[..10].to_vec();
    let (mut at, mut place, mut found) = (10, 1, 0);
    while place < count {
        let kind = *class.get(at)?;
        let size = match kind {
            1 => 3 + usize::from(short(at + 1)?),
            3 | 4 | 9..=12 | 17 | 18 => 5,
            5 | 6 => 9,
            7 | 8 | 16 | 19 | 20 => 3,
            15 => 4,
            _ => return None,
        };
        let constant = class.get(at..at + size)?;
        let asks = QUESTIONS.iter().find(|q| kind == 1 && constant[3..].strip_prefix(MOJANG.as_bytes()) == Some(q.as_bytes()));
        if let Some(question) = asks {
            let address = format!("{session}/session/minecraft/{question}");
            out.push(1);
            out.extend(u16::try_from(address.len()).ok()?.to_be_bytes());
            out.extend(address.as_bytes());
            found += 1;
        } else {
            out.extend(constant);
        }
        // A long number takes two places of the list.
        place += if matches!(kind, 5 | 6) { 2 } else { 1 };
        at += size;
    }
    out.extend(class.get(at..)?);
    (found == QUESTIONS.len()).then_some(out)
}

/// The copy of a library, made once and kept for every game that needs it.
fn copy(library: &Path, session: &str, folder: &Path) -> Option<PathBuf> {
    let bytes = fs::read(library).ok()?;
    let mut sum = Sha256::new();
    sum.update(&bytes);
    sum.update(session.as_bytes());
    let out = folder.join(format!("authlib-forum-{}.jar", &hex::encode(sum.finalize())[..16]));
    if out.is_file() {
        return Some(out);
    }
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).ok()?;
    let mut class = Vec::new();
    zip.by_name(CLASS).ok()?.take(1 << 20).read_to_end(&mut class).ok()?;
    let class = redirected(&class, session)?;
    let mut made = zip::ZipWriter::new(Cursor::new(Vec::new()));
    for i in 0..zip.len() {
        let entry = zip.by_index_raw(i).ok()?;
        let name = entry.name().to_owned();
        if name == CLASS {
            made.start_file(CLASS, zip::write::SimpleFileOptions::default()).ok()?;
            made.write_all(&class).ok()?;
        } else if !(name.starts_with("META-INF/") && [".SF", ".RSA", ".DSA", ".EC"].iter().any(|end| name.ends_with(end))) {
            made.raw_copy_file(entry).ok()?;
        }
    }
    let made = made.finish().ok()?.into_inner();
    fs::create_dir_all(folder).ok()?;
    crate::appearance::write_bytes(&out, &made).ok()?;
    Some(out)
}

/// Puts the copy on the class path in place of the library. False leaves everything as it was.
pub fn redirect(jvm: &mut [String], session: &str, folder: &Path) -> bool {
    let Some(library) = jar(jvm).map(str::to_owned) else { return false };
    let Some(ours) = copy(Path::new(&library), session, folder) else { return false };
    for arg in jvm.iter_mut().filter(|arg| arg.contains(&library)) {
        *arg = arg.replace(&library, &ours.to_string_lossy());
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    fn class(texts: &[&str]) -> Vec<u8> {
        let mut out = vec![0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 50];
        // A long number first: it takes two places.
        out.extend((texts.len() as u16 + 3).to_be_bytes());
        out.extend([5, 0, 0, 0, 0, 0, 0, 0, 9]);
        for t in texts {
            out.push(1);
            out.extend((t.len() as u16).to_be_bytes());
            out.extend(t.as_bytes());
        }
        out.extend(b"the rest of the class");
        out
    }

    #[test]
    fn an_old_game_asks_the_forum_about_joining() {
        let folder = tempfile::tempdir().unwrap();
        let texts = ["join", &format!("{MOJANG}join"), &format!("{MOJANG}profile/"), &format!("{MOJANG}hasJoined")];
        let session = "https://forum-minecraft.ru/api/yggdrasil";
        let ours = [
            "join",
            "https://forum-minecraft.ru/api/yggdrasil/session/minecraft/join",
            &format!("{MOJANG}profile/"),
            "https://forum-minecraft.ru/api/yggdrasil/session/minecraft/hasJoined",
        ];
        assert_eq!(redirected(&class(&texts), session).unwrap(), class(&ours));
        // A library that asks in another way is left alone.
        assert!(redirected(&class(&texts[..3]), session).is_none());
        assert!(redirected(&class(&texts)[..40], session).is_none());
        assert!(redirected(b"no class", session).is_none());

        let library = folder.path().join("authlib-1.5.25.jar");
        let mut zip = zip::ZipWriter::new(fs::File::create(&library).unwrap());
        for (name, bytes) in [("META-INF/MOJANG.SF", b"signed".to_vec()), (CLASS, class(&texts)), ("com/mojang/authlib/Other.class", b"other".to_vec())] {
            zip.start_file(name, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(&bytes).unwrap();
        }
        zip.finish().unwrap();
        let separator = if cfg!(windows) { ";" } else { ":" };
        let path = |jar: &Path| format!("a.jar{separator}{}{separator}b.jar", jar.display());
        let copies = folder.path().join("copies");
        let mut jvm = vec!["-cp".to_owned(), path(&library)];
        assert!(redirect(&mut jvm, session, &copies));
        let made = PathBuf::from(jvm[1].split(separator).nth(1).unwrap());
        assert!(made.starts_with(&copies) && jvm[1] == path(&made), "{jvm:?}");
        let mut zip = zip::ZipArchive::new(fs::File::open(&made).unwrap()).unwrap();
        let names: Vec<String> = zip.file_names().map(str::to_owned).collect();
        assert!(names.len() == 2 && !names.iter().any(|n| n.starts_with("META-INF")), "{names:?}");
        let mut now = Vec::new();
        zip.by_name(CLASS).unwrap().read_to_end(&mut now).unwrap();
        assert_eq!(now, class(&ours));
        // The next start takes the copy that is there.
        let before = fs::metadata(&made).unwrap().modified().unwrap();
        let mut again = vec!["-cp".to_owned(), path(&library)];
        assert!(redirect(&mut again, session, &copies) && again == jvm);
        assert_eq!(fs::metadata(&made).unwrap().modified().unwrap(), before);
        assert!(!redirect(&mut ["-cp".to_owned(), "a.jar".to_owned()], session, &copies));
    }
}
