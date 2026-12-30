//! Windows shortcut files (.lnk), written by hand from the Shell Link format
//! ([MS-SHLLINK]): a header, the shell's own id list of the target, the target's local
//! path in both encodings, and the strings the shell shows. No COM, no PowerShell: the
//! launcher writes the bytes itself, so a locked-down system that forbids scripts still
//! gets its shortcut.

/// The shell's id list of an existing file: the shell finds the target by it, as by the
/// shortcuts it makes itself. The file has to be there already.
#[cfg(windows)]
pub fn id_list(path: &str) -> Option<Vec<u8>> {
    use std::ffi::c_void;
    #[link(name = "shell32")]
    extern "system" {
        fn ILCreateFromPathW(path: *const u16) -> *mut c_void;
        fn ILGetSize(pidl: *const c_void) -> u32;
        fn ILFree(pidl: *mut c_void);
    }
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    // SAFETY: the path is a terminated UTF-16 string; the list is copied out before it
    // is freed, and its size counts its terminator.
    unsafe {
        let pidl = ILCreateFromPathW(wide.as_ptr());
        if pidl.is_null() {
            return None;
        }
        let size = ILGetSize(pidl) as usize;
        let bytes = std::slice::from_raw_parts(pidl as *const u8, size).to_vec();
        ILFree(pidl);
        Some(bytes)
    }
}

/// The bytes of a shortcut that starts `target` in its own folder, with the program's
/// own icon and `description` as its tooltip. `id_list` is the shell's list for the
/// target, from [`id_list`].
pub fn shortcut(target: &str, folder: &str, description: &str, id_list: Option<&[u8]>) -> Vec<u8> {
    const HAS_TARGET_ID_LIST: u32 = 0x01;
    const HAS_LINK_INFO: u32 = 0x02;
    const HAS_NAME: u32 = 0x04;
    const HAS_WORKING_DIR: u32 = 0x10;
    const HAS_ICON_LOCATION: u32 = 0x40;
    const IS_UNICODE: u32 = 0x80;
    const FILE_ATTRIBUTE_ARCHIVE: u32 = 0x20;
    const SW_SHOWNORMAL: u32 = 1;
    const DRIVE_FIXED: u32 = 3;

    let mut out = Vec::with_capacity(512);
    // ShellLinkHeader: 76 bytes.
    out.extend(0x4cu32.to_le_bytes());
    // The class id of shell links, 00021401-0000-0000-C000-000000000046.
    out.extend([0x01, 0x14, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0xc0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46]);
    let listed = if id_list.is_some() { HAS_TARGET_ID_LIST } else { 0 };
    out.extend((listed | HAS_LINK_INFO | HAS_NAME | HAS_WORKING_DIR | HAS_ICON_LOCATION | IS_UNICODE).to_le_bytes());
    out.extend(FILE_ATTRIBUTE_ARCHIVE.to_le_bytes());
    out.extend([0u8; 24]); // creation, access and write times: unknown
    out.extend(0u32.to_le_bytes()); // file size: unknown
    out.extend(0i32.to_le_bytes()); // icon index
    out.extend(SW_SHOWNORMAL.to_le_bytes());
    out.extend(0u16.to_le_bytes()); // no hot key
    out.extend([0u8; 10]); // reserved

    // LinkTargetIDList: its size, then the list with its terminator.
    if let Some(list) = id_list {
        out.extend((list.len() as u16).to_le_bytes());
        out.extend(list);
    }

    // LinkInfo: the target as a path on a fixed drive. The ANSI copy is for old readers;
    // the shell reads the Unicode one, so folders named in any language work.
    let ansi = |s: &str| -> Vec<u8> {
        s.chars().map(|c| if c.is_ascii() { c as u8 } else { b'?' }).chain(std::iter::once(0)).collect()
    };
    let wide = |s: &str| -> Vec<u8> { s.encode_utf16().chain(std::iter::once(0)).flat_map(u16::to_le_bytes).collect() };
    let mut volume = Vec::with_capacity(17);
    volume.extend(17u32.to_le_bytes()); // VolumeIDSize
    volume.extend(DRIVE_FIXED.to_le_bytes());
    volume.extend(0u32.to_le_bytes()); // serial number: any
    volume.extend(0x10u32.to_le_bytes()); // the label follows the four fields
    volume.push(0); // an empty label
    let base = ansi(target);
    let suffix = [0u8];
    let base_wide = wide(target);
    let suffix_wide = [0u8; 2];
    let header = 0x24u32;
    let volume_at = header;
    let base_at = volume_at + volume.len() as u32;
    let suffix_at = base_at + base.len() as u32;
    let base_wide_at = suffix_at + suffix.len() as u32;
    let suffix_wide_at = base_wide_at + base_wide.len() as u32;
    let size = suffix_wide_at + suffix_wide.len() as u32;
    out.extend(size.to_le_bytes());
    out.extend(header.to_le_bytes());
    out.extend(1u32.to_le_bytes()); // VolumeIDAndLocalBasePath
    out.extend(volume_at.to_le_bytes());
    out.extend(base_at.to_le_bytes());
    out.extend(0u32.to_le_bytes()); // not on a network share
    out.extend(suffix_at.to_le_bytes());
    out.extend(base_wide_at.to_le_bytes());
    out.extend(suffix_wide_at.to_le_bytes());
    out.extend(volume);
    out.extend(base);
    out.extend(suffix);
    out.extend(base_wide);
    out.extend(suffix_wide);

    // StringData, in the order the flags name them: the tooltip, the working folder
    // and where the icon is. Counted UTF-16 strings without a terminator.
    for s in [description, folder, target] {
        let units: Vec<u16> = s.encode_utf16().collect();
        out.extend((units.len() as u16).to_le_bytes());
        out.extend(units.iter().flat_map(|u| u.to_le_bytes()));
    }
    // ExtraData: only the terminal block.
    out.extend(0u32.to_le_bytes());
    out
}

#[cfg(test)]
mod tests {
    use super::shortcut;

    fn u32_at(b: &[u8], at: usize) -> u32 {
        u32::from_le_bytes(b[at..at + 4].try_into().unwrap())
    }

    #[test]
    fn header_and_link_info_follow_the_format() {
        let target = r"C:\Users\Иван\AppData\Local\Programs\Forum Launcher\forum-launcher.exe";
        let folder = r"C:\Users\Иван\AppData\Local\Programs\Forum Launcher";
        let b = shortcut(target, folder, "Forum Launcher", None);
        assert_eq!(u32_at(&b, 0), 0x4c);
        assert_eq!(&b[4..20], &[0x01, 0x14, 0x02, 0, 0, 0, 0, 0, 0xc0, 0, 0, 0, 0, 0, 0, 0x46]);
        assert_eq!(u32_at(&b, 20), 0x02 | 0x04 | 0x10 | 0x40 | 0x80);
        assert_eq!(u32_at(&b, 60), 1, "shown normally");

        let info = 76;
        let size = u32_at(&b, info) as usize;
        assert_eq!(u32_at(&b, info + 4), 0x24, "with the Unicode path");
        assert_eq!(u32_at(&b, info + 8), 1);
        let wide_at = info + u32_at(&b, info + 28) as usize;
        let units: Vec<u16> = b[wide_at..info + size]
            .chunks(2)
            .map(|c| u16::from_le_bytes([c[0], c[1]]))
            .take_while(|&u| u != 0)
            .collect();
        assert_eq!(String::from_utf16(&units).unwrap(), target);

        // The three strings follow, then the terminal block ends the file.
        let mut at = info + size;
        let mut strings = vec![];
        for _ in 0..3 {
            let n = u16::from_le_bytes([b[at], b[at + 1]]) as usize;
            let units: Vec<u16> = b[at + 2..at + 2 + n * 2].chunks(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
            strings.push(String::from_utf16(&units).unwrap());
            at += 2 + n * 2;
        }
        assert_eq!(strings, ["Forum Launcher", folder, target]);
        assert_eq!(&b[at..], &[0, 0, 0, 0]);
    }

    #[test]
    fn the_id_list_goes_before_the_link_info() {
        let list = [4u8, 0, 0xaa, 0xbb, 0, 0];
        let b = shortcut(r"C:\a.exe", r"C:\", "A", Some(&list));
        assert_eq!(u32_at(&b, 20) & 1, 1);
        assert_eq!(u16::from_le_bytes([b[76], b[77]]), 6);
        assert_eq!(&b[78..84], &list);
        assert_eq!(u32_at(&b, 84 + 4), 0x24, "the link info follows the list");
    }
}
