//! Hears the game and the microphone.
//!
//! Since the year 2020 Windows gives the sound of one program alone (process loopback), so a
//! film has the game and nothing of what else plays: no music, no calls. An older Windows can
//! only give all that sounds, and that is done only if the player asks for it.
//!
//! The times are those of the performance counter in tenths of a microsecond: the pictures
//! come by the same clock.

use std::ffi::c_void;
use std::mem::ManuallyDrop;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use windows::core::{implement, s, w, Interface, Ref, Result, GUID, HRESULT, HSTRING, PCWSTR};
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Foundation::{CloseHandle, E_ACCESSDENIED, E_NOTIMPL, HANDLE, WAIT_OBJECT_0};
use windows::Win32::Media::Audio::*;
use windows::Win32::System::Com::StructuredStorage::{PropVariantToStringAlloc, PROPVARIANT, PROPVARIANT_0, PROPVARIANT_0_0, PROPVARIANT_0_0_0};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, BLOB, CLSCTX_ALL, COINIT_MULTITHREADED, STGM_READ};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};
use windows::Win32::System::Threading::{CreateEventW, GetCurrentThread, SetEvent, SetThreadPriority, WaitForSingleObject, THREAD_PRIORITY_TIME_CRITICAL};
use windows::Win32::System::Variant::VT_BLOB;

use super::mf::RATE;

#[derive(Clone, Debug, PartialEq)]
pub enum Of {
    /// A program and those it has started.
    Program(u32),
    /// All that sounds on the computer.
    Everything,
    /// The microphone with this name of Windows, or the one that is set for talks.
    Voice(Option<String>),
}

/// Why nothing is heard.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Why {
    /// This Windows cannot give the sound of one program.
    Old,
    /// The settings of Windows keep programs from the microphone.
    Denied,
    /// There is no device.
    Missing,
    /// The device went away or does not answer; it is looked for again.
    Lost,
}

pub enum Heard<'a> {
    /// Left and right by turns, and when the first of them sounded.
    Points { at: u64, points: &'a [i16] },
    Open,
    Deaf(Why),
}

/// Listens on a thread of its own until it is dropped.
pub struct Ear(Arc<AtomicBool>);

impl Ear {
    pub fn open(of: Of, mut hear: impl FnMut(Heard) + Send + 'static) -> Self {
        let off = Arc::new(AtomicBool::new(false));
        let ear = Self(off.clone());
        let _ = std::thread::Builder::new().name("ear".into()).spawn(move || unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            // The rest of this program gives way to the game; sound that is not fetched in time is lost.
            let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL);
            let mut told = None;
            while !off.load(Ordering::Relaxed) {
                let why = match client(&of).and_then(|client| {
                    told = None;
                    listen(&client, &of, &off, &mut hear)
                }) {
                    Ok(()) => return,
                    Err(e) if e.code() == E_ACCESSDENIED => Why::Denied,
                    Err(e) if e.code() == E_NOTIMPL => Why::Old,
                    Err(e) if e.code() == NOT_FOUND => Why::Missing,
                    Err(_) => Why::Lost,
                };
                if told != Some(why) {
                    told = Some(why);
                    hear(Heard::Deaf(why));
                }
                if why == Why::Old {
                    return;
                }
                for _ in 0..20 {
                    if off.load(Ordering::Relaxed) {
                        return;
                    }
                    std::thread::sleep(Duration::from_millis(100));
                }
            }
        });
        ear
    }
}

impl Drop for Ear {
    fn drop(&mut self) {
        self.0.store(true, Ordering::Relaxed);
    }
}

/// There is no such device: ERROR_NOT_FOUND.
const NOT_FOUND: HRESULT = HRESULT(0x8007_0490_u32 as i32);

/// An event of Windows that is closed with its owner.
struct Bell(HANDLE);

impl Bell {
    fn new() -> Result<Self> {
        Ok(Self(unsafe { CreateEventW(None, false, false, None)? }))
    }
}

impl Drop for Bell {
    fn drop(&mut self) {
        unsafe {
            let _ = CloseHandle(self.0);
        }
    }
}

unsafe fn listen(client: &IAudioClient, of: &Of, off: &AtomicBool, hear: &mut dyn FnMut(Heard)) -> Result<()> {
    let form = WAVEFORMATEX { wFormatTag: WAVE_FORMAT_PCM as u16, nChannels: 2, nSamplesPerSec: RATE, wBitsPerSample: 16, nBlockAlign: 4, nAvgBytesPerSec: RATE * 4, cbSize: 0 };
    let back = if matches!(of, Of::Voice(_)) { 0 } else { AUDCLNT_STREAMFLAGS_LOOPBACK };
    let flags = back | AUDCLNT_STREAMFLAGS_EVENTCALLBACK | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;
    // A fifth of a second waits in Windows if the computer has no time for us.
    client.Initialize(AUDCLNT_SHAREMODE_SHARED, flags, 2_000_000, 0, &form, None)?;
    let bell = Bell::new()?;
    client.SetEventHandle(bell.0)?;
    let from: IAudioCaptureClient = client.GetService()?;
    client.Start()?;
    hear(Heard::Open);
    let quiet = vec![0i16; RATE as usize * 2];
    while !off.load(Ordering::Relaxed) {
        WaitForSingleObject(bell.0, 100);
        while from.GetNextPacketSize()? > 0 {
            let (mut p, mut n, mut flags, mut at) = (std::ptr::null_mut(), 0, 0, 0);
            from.GetBuffer(&mut p, &mut n, &mut flags, None, Some(&mut at))?;
            let n = n as usize * 2;
            let silent = p.is_null() || flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 != 0;
            if flags & AUDCLNT_BUFFERFLAGS_TIMESTAMP_ERROR.0 as u32 == 0 {
                hear(Heard::Points { at, points: if silent { &quiet[..n.min(quiet.len())] } else { std::slice::from_raw_parts(p as *const i16, n) } });
            }
            from.ReleaseBuffer(n as u32 / 2)?;
        }
    }
    client.Stop()
}

unsafe fn client(of: &Of) -> Result<IAudioClient> {
    if let Of::Program(id) = of {
        return of_program(*id);
    }
    let all: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
    let device = match of {
        Of::Voice(Some(id)) => all.GetDevice(&HSTRING::from(id)).or_else(|_| all.GetDefaultAudioEndpoint(eCapture, eCommunications))?,
        Of::Voice(None) => all.GetDefaultAudioEndpoint(eCapture, eCommunications)?,
        _ => all.GetDefaultAudioEndpoint(eRender, eConsole)?,
    };
    device.Activate(CLSCTX_ALL, None)
}

#[implement(IActivateAudioInterfaceCompletionHandler)]
struct Done(HANDLE);

impl IActivateAudioInterfaceCompletionHandler_Impl for Done_Impl {
    fn ActivateCompleted(&self, _: Ref<IActivateAudioInterfaceAsyncOperation>) -> Result<()> {
        unsafe { SetEvent(self.0) }
    }
}

type Activate = unsafe extern "system" fn(PCWSTR, *const GUID, *const PROPVARIANT, *mut c_void, *mut *mut c_void) -> HRESULT;

unsafe fn of_program(id: u32) -> Result<IAudioClient> {
    let dll = LoadLibraryExW(w!("mmdevapi.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32)?;
    let activate: Activate = std::mem::transmute(GetProcAddress(dll, s!("ActivateAudioInterfaceAsync")).ok_or(E_NOTIMPL)?);
    let mut want = AUDIOCLIENT_ACTIVATION_PARAMS { ActivationType: AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK, ..Default::default() };
    want.Anonymous.ProcessLoopbackParams = AUDIOCLIENT_PROCESS_LOOPBACK_PARAMS { TargetProcessId: id, ProcessLoopbackMode: PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE };
    // The parameters are ours and must not be freed with the variant.
    let with = ManuallyDrop::new(PROPVARIANT {
        Anonymous: PROPVARIANT_0 {
            Anonymous: ManuallyDrop::new(PROPVARIANT_0_0 {
                vt: VT_BLOB,
                wReserved1: 0,
                wReserved2: 0,
                wReserved3: 0,
                Anonymous: PROPVARIANT_0_0_0 { blob: BLOB { cbSize: size_of_val(&want) as u32, pBlobData: &mut want as *mut _ as *mut u8 } },
            }),
        },
    });
    let bell = Bell::new()?;
    let done: IActivateAudioInterfaceCompletionHandler = Done(bell.0).into();
    let mut asked = std::ptr::null_mut();
    // An old Windows does not know this device.
    activate(VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK, &IAudioClient::IID, &*with, done.as_raw(), &mut asked).ok().map_err(|_| E_NOTIMPL)?;
    let asked = IActivateAudioInterfaceAsyncOperation::from_raw(asked);
    if WaitForSingleObject(bell.0, 5000) != WAIT_OBJECT_0 {
        // It may still answer: the bell has to outlive it.
        std::mem::forget(bell);
        return Err(HRESULT(-1).into());
    }
    let (mut state, mut got) = (HRESULT(0), None);
    asked.GetActivateResult(&mut state, &mut got)?;
    state.ok().map_err(|_| E_NOTIMPL)?;
    got.ok_or(E_NOTIMPL)?.cast()
}

/// The microphones of this computer: what Windows calls them and what they are called for people.
pub fn voices() -> Vec<(String, String)> {
    let take = |p: windows::core::PWSTR| unsafe {
        let text = p.to_string().unwrap_or_default();
        CoTaskMemFree(Some(p.0 as _));
        text
    };
    let all = || -> Result<Vec<(String, String)>> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let all: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let all = all.EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE)?;
            (0..all.GetCount()?)
                .map(|i| {
                    let device = all.Item(i)?;
                    let name = device.OpenPropertyStore(STGM_READ)?.GetValue(&PKEY_Device_FriendlyName)?;
                    Ok((take(device.GetId()?), take(PropVariantToStringAlloc(&name)?)))
                })
                .collect()
        }
    };
    all().unwrap_or_default()
}
