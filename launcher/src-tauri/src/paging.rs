//! The page file of Windows: the disk behind what Windows promises to programs. Java asks for
//! promises, so with the file switched off or kept small a game falls while a part of the memory is
//! still free. Windows sizes the file well by itself; where somebody has changed that, the launcher
//! offers to give it back. For this it starts itself once more as administrator, after the player's
//! yes in the window of Windows, and that copy does nothing else.

use crate::webview::wide;
use serde::Serialize;
use std::{
    mem::{size_of, size_of_val, zeroed},
    ptr::{null, null_mut},
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, GetLastError, ERROR_CANCELLED, ERROR_SUCCESS, HWND, INVALID_HANDLE_VALUE, UNICODE_STRING, WAIT_OBJECT_0},
    Security::{AdjustTokenPrivileges, LookupPrivilegeValueW, SE_CREATE_PAGEFILE_NAME, SE_PRIVILEGE_ENABLED, TOKEN_ADJUST_PRIVILEGES, TOKEN_PRIVILEGES, TOKEN_QUERY},
    Storage::FileSystem::{CreateFileW, GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING},
    System::{
        Ioctl::{PropertyStandardQuery, StorageDeviceSeekPenaltyProperty, DEVICE_SEEK_PENALTY_DESCRIPTOR, IOCTL_STORAGE_QUERY_PROPERTY, STORAGE_PROPERTY_QUERY},
        Registry::{RegGetValueW, RegSetKeyValueW, HKEY_LOCAL_MACHINE, REG_MULTI_SZ, RRF_RT_REG_MULTI_SZ, RRF_SUBKEY_WOW6464KEY},
        Threading::{GetCurrentProcess, GetExitCodeProcess, OpenProcessToken, WaitForSingleObject},
        IO::DeviceIoControl,
    },
    UI::Shell::{ShellExecuteExW, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW},
};

#[link(name = "ntdll", kind = "raw-dylib")]
extern "system" {
    /// What the settings of Windows call as well: makes a page file, or lets one grow, at once.
    fn NtCreatePagingFile(name: *const UNICODE_STRING, least: *const i64, most: *const i64, priority: u32) -> i32;
}

const ERRAND: &str = "--page-file";
const SETTINGS: &str = r"SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management";
const VALUE: &str = "PagingFiles";
/// What Windows itself writes there: the file lies on its own disk and is as large as it must be.
const BY_WINDOWS: &str = r"?:\pagefile.sys";
/// A page file on the disk is worth the change from this size on, in megabytes.
const WORTH: u64 = 2048;
/// What stays free on the disk beside the largest page file.
const SPARE: u64 = 5 * 1024;

/// How the copy with the rights ends, in the numbers Windows has for it.
const DONE: u32 = 0;
const AFTER_RESTART: u32 = 3010;
const DISK_FULL: u32 = 112;

/// Who decides about the size of the page file.
#[derive(Debug, PartialEq, Clone, Copy)]
pub enum Paging {
    /// Windows, on this disk.
    Windows(char),
    /// Somebody has set the largest size, in megabytes.
    Fixed { disk: char, most: u64 },
    /// There is none.
    Off,
}

/// A disk of the computer and its room in megabytes.
#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Disk {
    pub letter: char,
    pub total: u64,
    pub free: u64,
}

/// What the launcher would make of the page file.
#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Offer {
    disk: char,
    most: u64,
}

impl Paging {
    /// By the lines Windows keeps: «C:\pagefile.sys 4096 8192», with zeros or without numbers
    /// where Windows decides itself.
    fn of(lines: &[String], system: char) -> Self {
        let mut fixed: Option<(char, u64)> = None;
        for line in lines {
            let mut words = line.split_whitespace();
            let Some(letter) = words.next().and_then(|path| path.chars().next()) else { continue };
            let letter = if letter == '?' { system } else { letter.to_ascii_uppercase() };
            match words.filter_map(|w| w.parse::<u64>().ok()).max() {
                None | Some(0) => return Paging::Windows(letter),
                Some(most) => fixed = Some(fixed.map_or((letter, most), |(disk, sum)| (disk, sum + most))),
            }
        }
        fixed.map_or(Paging::Off, |(disk, most)| Paging::Fixed { disk, most })
    }

    /// How many megabytes the file of `now` megabytes may still grow by. Windows lets its own grow
    /// to three times the memory, but to no more than an eighth of the disk.
    fn growth(self, now: u64, ram: u64, disks: &[Disk]) -> u64 {
        match self {
            Paging::Windows(letter) => disks.iter().find(|d| d.letter == letter).map_or(0, |d| {
                (ram * 3).max(4096).min(d.total / 8).saturating_sub(now).min(d.free.saturating_sub(1024))
            }),
            Paging::Fixed { most, .. } => most.saturating_sub(now),
            Paging::Off => 0,
        }
    }

    /// What to make of it; None where Windows cares for the file already, where it is large enough
    /// and where no disk has the room.
    fn offer(self, now: u64, ram: u64, disks: &[Disk], system: char) -> Option<Offer> {
        let (first, has) = match self {
            Paging::Windows(_) => return None,
            Paging::Fixed { disk, most } => (disk, most),
            Paging::Off => (system, 0),
        };
        let want = (ram * 3 / 2).clamp(8192, 16384);
        let mut order: Vec<&Disk> = disks.iter().collect();
        order.sort_by_key(|d| (d.letter != first, d.letter != system, std::cmp::Reverse(d.free)));
        order.into_iter().find_map(|d| {
            let there = if d.letter == first { now } else { 0 };
            let most = want.min((d.free + there).saturating_sub(SPARE));
            (most >= has + WORTH).then_some(Offer { disk: d.letter, most })
        })
    }
}

impl Offer {
    /// The line for the settings: from the next start of the computer on Windows decides again.
    fn line(self, system: char) -> String {
        if self.disk == system { BY_WINDOWS.to_owned() } else { format!(r"{}:\pagefile.sys 0 0", self.disk) }
    }
}

/// What the window shows of the page file, in megabytes.
#[derive(Serialize, Debug)]
pub struct Page {
    kind: &'static str,
    disk: char,
    /// The size it has, and the one it can grow to.
    now: u64,
    most: u64,
    /// What is free on its disk: Windows cannot let the file grow past that.
    free: u64,
    /// The size the launcher offers, where a change is worth it.
    offer: Option<u64>,
}

/// The state of the page file of `now` megabytes on a computer with so much memory.
pub fn page(now: u64, ram: u64) -> Page {
    let (paging, disks, system) = (setting(), disks(), system());
    let (kind, disk) = match paging {
        Paging::Windows(disk) => ("windows", disk),
        Paging::Fixed { disk, .. } => ("fixed", disk),
        Paging::Off => ("off", system),
    };
    Page {
        kind,
        disk,
        now,
        most: now + paging.growth(now, ram, &disks),
        free: disks.iter().find(|d| d.letter == disk).map_or(0, |d| d.free),
        offer: paging.offer(now, ram, &disks, system).map(|o| o.most),
    }
}

/// How many megabytes Windows can still add to what it promises by letting the page file grow.
pub fn growth(now: u64, ram: u64) -> u64 {
    setting().growth(now, ram, &disks())
}

/// The disk Windows is on.
fn system() -> char {
    std::env::var("SystemDrive").ok().and_then(|d| d.chars().next()).map_or('C', |c| c.to_ascii_uppercase())
}

fn setting() -> Paging {
    let (key, name) = (wide(SETTINGS), wide(VALUE));
    let mut buf = [0u16; 2048];
    let mut size = size_of_val(&buf) as u32;
    // SAFETY: both names end with a zero, and size is the buffer's length in bytes.
    let failed = unsafe {
        RegGetValueW(HKEY_LOCAL_MACHINE, key.as_ptr(), name.as_ptr(), RRF_RT_REG_MULTI_SZ | RRF_SUBKEY_WOW6464KEY, null_mut(), buf.as_mut_ptr().cast(), &mut size)
    };
    // Without a word of the setting nothing is offered.
    if failed != ERROR_SUCCESS {
        return Paging::Windows(system());
    }
    let text = String::from_utf16_lossy(&buf[..(size as usize / 2).min(buf.len())]);
    let lines: Vec<String> = text.split('\0').filter(|l| !l.trim().is_empty()).map(str::to_owned).collect();
    Paging::of(&lines, system())
}

/// The disks built into the computer.
fn disks() -> Vec<Disk> {
    const FIXED: u32 = 3;
    // SAFETY: a question without arguments, and one about a name that ends with a zero.
    let there = unsafe { GetLogicalDrives() };
    (0..26u8)
        .filter(|n| there & (1 << n) != 0)
        .map(|n| char::from(b'A' + n))
        .filter(|letter| unsafe { GetDriveTypeW(wide(&format!(r"{letter}:\")).as_ptr()) } == FIXED)
        .filter_map(disk)
        .collect()
}

fn disk(letter: char) -> Option<Disk> {
    let root = wide(&format!(r"{letter}:\"));
    let (mut free, mut total) = (0u64, 0u64);
    // SAFETY: the name ends with a zero, both numbers live across the call, the third may be null.
    let known = unsafe { GetDiskFreeSpaceExW(root.as_ptr(), &mut free, &mut total, null_mut()) } != 0;
    known.then_some(Disk { letter, total: total >> 20, free: free >> 20 })
}

/// Whether a disk has turning plates: what lies there is reached many times slower than on a solid
/// one, and a game that takes its memory from it stands still again and again.
pub fn turns(letter: char) -> bool {
    let name = wide(&format!(r"\\.\{letter}:"));
    let query = STORAGE_PROPERTY_QUERY { PropertyId: StorageDeviceSeekPenaltyProperty, QueryType: PropertyStandardQuery, AdditionalParameters: [0] };
    // SAFETY: the name ends with a zero, the question and the answer go with their true sizes, and
    // the handle is closed here. No right is asked for: the question is about the device alone.
    unsafe {
        let device = CreateFileW(name.as_ptr(), 0, FILE_SHARE_READ | FILE_SHARE_WRITE, null(), OPEN_EXISTING, 0, null_mut());
        if device == INVALID_HANDLE_VALUE {
            return false;
        }
        let mut said: DEVICE_SEEK_PENALTY_DESCRIPTOR = zeroed();
        let mut got = 0;
        let known = DeviceIoControl(
            device,
            IOCTL_STORAGE_QUERY_PROPERTY,
            (&raw const query).cast(),
            size_of_val(&query) as u32,
            (&raw mut said).cast(),
            size_of::<DEVICE_SEEK_PENALTY_DESCRIPTOR>() as u32,
            &mut got,
            null_mut(),
        );
        CloseHandle(device);
        known != 0 && said.IncursSeekPenalty
    }
}

/// The one thing the copy started as administrator does; its answer is the number it ends with.
pub fn errand() -> Option<u32> {
    std::env::args_os().any(|a| a == ERRAND).then(give_back)
}

fn give_back() -> u32 {
    let ram = crate::memory::total_memory_mb().unwrap_or(8192);
    let now = crate::memory::promised_mb().map_or(0, |(_, paging)| paging);
    let system = system();
    let Some(offer) = setting().offer(now, ram, &disks(), system) else { return DISK_FULL };
    // Two zeros end a list of lines.
    let line: Vec<u16> = offer.line(system).encode_utf16().chain([0, 0]).collect();
    let (key, name) = (wide(SETTINGS), wide(VALUE));
    // SAFETY: the names end with a zero, and the line goes with its length in bytes.
    let failed = unsafe { RegSetKeyValueW(HKEY_LOCAL_MACHINE, key.as_ptr(), name.as_ptr(), REG_MULTI_SZ, line.as_ptr().cast(), size_of_val(&line[..]) as u32) };
    if failed != ERROR_SUCCESS {
        return failed;
    }
    if make(offer, now.max(WORTH)) { DONE } else { AFTER_RESTART }
}

/// Makes the file or lets it grow without a restart; false when Windows wants one.
fn make(offer: Offer, least: u64) -> bool {
    let mut path: Vec<u16> = format!(r"\??\{}:\pagefile.sys", offer.disk).encode_utf16().collect();
    let bytes = size_of_val(&path[..]) as u16;
    let name = UNICODE_STRING { Length: bytes, MaximumLength: bytes, Buffer: path.as_mut_ptr() };
    let (least, most) = ((least << 20) as i64, (offer.most << 20) as i64);
    // SAFETY: the name and both sizes live across the call; the token is that of this process.
    unsafe {
        let mut token = null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY, &mut token) == 0 {
            return false;
        }
        let mut right: TOKEN_PRIVILEGES = zeroed();
        right.PrivilegeCount = 1;
        right.Privileges[0].Attributes = SE_PRIVILEGE_ENABLED;
        let given = LookupPrivilegeValueW(null(), SE_CREATE_PAGEFILE_NAME, &mut right.Privileges[0].Luid) != 0
            && AdjustTokenPrivileges(token, 0, &right, 0, null_mut(), null_mut()) != 0
            && GetLastError() == ERROR_SUCCESS;
        CloseHandle(token);
        given && NtCreatePagingFile(&name, &least, &most, 0) >= 0
    }
}

/// Asks Windows for the rights, does the errand and tells whether it works at once (true) or after
/// the next start of the computer. It stays until the player has answered the window of Windows.
pub fn ask(parent: HWND) -> Result<bool, String> {
    const TOO_LONG: u32 = 60_000;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let (verb, exe, args) = (wide("runas"), wide(&exe.to_string_lossy()), wide(ERRAND));
    let mut code = u32::MAX;
    // SAFETY: the record carries its size, its texts live across the call, the handle is closed here.
    unsafe {
        let mut about: SHELLEXECUTEINFOW = zeroed();
        about.cbSize = size_of::<SHELLEXECUTEINFOW>() as u32;
        about.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC;
        about.hwnd = parent;
        about.lpVerb = verb.as_ptr();
        about.lpFile = exe.as_ptr();
        about.lpParameters = args.as_ptr();
        if ShellExecuteExW(&mut about) == 0 {
            return Err(match GetLastError() {
                ERROR_CANCELLED => "Windows не получила разрешения: файл подкачки остался прежним.".into(),
                code => format!("Windows не дала изменить файл подкачки (код {code})."),
            });
        }
        if about.hProcess.is_null() {
            return Ok(false);
        }
        if WaitForSingleObject(about.hProcess, TOO_LONG) == WAIT_OBJECT_0 {
            GetExitCodeProcess(about.hProcess, &mut code);
        }
        CloseHandle(about.hProcess);
    }
    match code {
        DONE => Ok(true),
        AFTER_RESTART => Ok(false),
        DISK_FULL => Err("Ни на одном диске нет места для файла подкачки. Освободите хотя бы 10 ГБ и повторите.".into()),
        code => Err(format!("Windows не дала изменить файл подкачки (код {code}).")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const C: Disk = Disk { letter: 'C', total: 240_000, free: 60_000 };
    const D: Disk = Disk { letter: 'D', total: 900_000, free: 500_000 };

    fn of(lines: &[&str]) -> Paging {
        Paging::of(&lines.iter().map(|l| l.to_string()).collect::<Vec<_>>(), 'C')
    }

    #[test]
    fn reads_who_decides_about_the_page_file() {
        assert_eq!(of(&[r"?:\pagefile.sys"]), Paging::Windows('C'));
        assert_eq!(of(&[r"D:\pagefile.sys 0 0"]), Paging::Windows('D'));
        assert_eq!(of(&[r"c:\pagefile.sys"]), Paging::Windows('C'));
        assert_eq!(of(&[r"C:\pagefile.sys 1024 2048"]), Paging::Fixed { disk: 'C', most: 2048 });
        assert_eq!(of(&[r"C:\pagefile.sys 16 16", r"D:\pagefile.sys 1024 4096"]), Paging::Fixed { disk: 'C', most: 4112 });
        assert_eq!(of(&[]), Paging::Off);
    }

    #[test]
    fn knows_how_far_the_page_file_can_grow() {
        // An eighth of the disk, three times the memory, what is free: the least of them.
        assert_eq!(Paging::Windows('C').growth(2000, 8192, &[C, D]), 22_576);
        assert_eq!(Paging::Windows('C').growth(2000, 32_768, &[C, D]), 28_000);
        assert_eq!(Paging::Windows('C').growth(2000, 8192, &[Disk { free: 3000, ..C }]), 1976);
        assert_eq!(Paging::Windows('C').growth(2000, 8192, &[]), 0);
        assert_eq!(Paging::Fixed { disk: 'C', most: 4096 }.growth(1024, 8192, &[C]), 3072);
        assert_eq!(Paging::Off.growth(0, 8192, &[C]), 0);
    }

    #[test]
    fn offers_a_page_file_only_where_it_helps() {
        assert_eq!(Paging::Windows('C').offer(1000, 8192, &[C, D], 'C'), None);
        let offer = Paging::Off.offer(0, 8192, &[D, C], 'C').unwrap();
        assert_eq!((offer, offer.line('C').as_str()), (Offer { disk: 'C', most: 12_288 }, r"?:\pagefile.sys"));
        // A file that is large enough stays as it is.
        assert_eq!(Paging::Fixed { disk: 'C', most: 12_288 }.offer(4096, 8192, &[C, D], 'C'), None);
        assert_eq!(Paging::Fixed { disk: 'D', most: 2048 }.offer(2048, 4096, &[C, D], 'C').unwrap().line('C'), r"D:\pagefile.sys 0 0");
        // Another disk where the first has no room, and nothing where none has.
        let full = Disk { free: 4000, ..C };
        assert_eq!(Paging::Off.offer(0, 8192, &[full, D], 'C').unwrap().disk, 'D');
        assert_eq!(Paging::Off.offer(0, 8192, &[full], 'C'), None);
        assert_eq!(Paging::Off.offer(0, 8192, &[Disk { free: 10_000, ..C }], 'C').unwrap().most, 4880);
    }

    #[test]
    fn this_computer_tells_of_its_page_file() {
        let page = page(1000, 8192);
        assert!(["windows", "fixed", "off"].contains(&page.kind) && page.most >= page.now, "{page:?}");
        assert!(disks().iter().any(|d| d.letter == system() && d.total > d.free));
        turns(system());
    }
}
