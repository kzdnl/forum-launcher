//! The encoders of Windows: H.264 on the graphics card, or on the processor when no card does
//! it, and AAC. They all speak one language, Media Foundation.
//!
//! Its library is looked for when the camera is opened and not when the launcher starts: some
//! editions of Windows (those with an N) come without it, and the launcher has to run there too.
//!
//! An encoder of a graphics card is a part of its driver, and drivers differ. So each is tried
//! before it is trusted: it gets a few pictures, and what it made of them is decoded and
//! compared with them.

use std::collections::VecDeque;
use std::ffi::c_void;
use std::mem::ManuallyDrop;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::{Receiver, Sender};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant};

use windows::core::{s, w, Error, IUnknown, Interface, Result, GUID, HRESULT, PCSTR, PWSTR};
use windows::Win32::Foundation::{E_FAIL, E_NOTIMPL};
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::{CoInitializeEx, CoTaskMemFree, COINIT_MULTITHREADED};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};
use windows::Win32::System::Variant::VARIANT;

use super::h264::{self, Settings};
use super::mp4::SCALE;

/// Windows counts the time of media in tenths of a microsecond.
const HNS: u64 = 10_000_000;
/// So many points of sound are one packet of AAC.
pub const POINTS: usize = 1024;
pub const RATE: u32 = 48_000;

type Made = unsafe extern "system" fn(*mut *mut c_void) -> HRESULT;

/// What is used of mfplat.dll.
pub struct Api {
    sample: Made,
    kind: Made,
    buffer: unsafe extern "system" fn(u32, u32, *mut *mut c_void) -> HRESULT,
    list: unsafe extern "system" fn(GUID, u32, *const MFT_REGISTER_TYPE_INFO, *const MFT_REGISTER_TYPE_INFO, *mut *mut Option<IMFActivate>, *mut u32) -> HRESULT,
}

/// None on an edition of Windows without media.
pub fn api() -> Option<&'static Api> {
    static API: OnceLock<Option<Api>> = OnceLock::new();
    API.get_or_init(|| unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let dll = LoadLibraryExW(w!("mfplat.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32).ok()?;
        let find = |name: PCSTR| GetProcAddress(dll, name).map(|f| f as *const c_void);
        let start: unsafe extern "system" fn(u32, u32) -> HRESULT = std::mem::transmute(find(s!("MFStartup"))?);
        let api = Api {
            sample: std::mem::transmute::<*const c_void, Made>(find(s!("MFCreateSample"))?),
            kind: std::mem::transmute::<*const c_void, Made>(find(s!("MFCreateMediaType"))?),
            buffer: std::mem::transmute(find(s!("MFCreateAlignedMemoryBuffer"))?),
            list: std::mem::transmute(find(s!("MFTEnumEx"))?),
        };
        start(MF_VERSION, MFSTARTUP_FULL).is_ok().then_some(api)
    })
    .as_ref()
}

impl Api {
    fn made<T: Interface>(f: Made) -> Result<T> {
        let mut p = std::ptr::null_mut();
        unsafe {
            f(&mut p).ok()?;
            Ok(T::from_raw(p))
        }
    }

    fn sample(&self) -> Result<IMFSample> {
        Self::made(self.sample)
    }

    fn kind(&self, major: &GUID, sub: &GUID) -> Result<IMFMediaType> {
        let kind: IMFMediaType = Self::made(self.kind)?;
        unsafe {
            kind.SetGUID(&MF_MT_MAJOR_TYPE, major)?;
            kind.SetGUID(&MF_MT_SUBTYPE, sub)?;
        }
        Ok(kind)
    }

    fn buffer(&self, size: usize) -> Result<IMFMediaBuffer> {
        let mut p = std::ptr::null_mut();
        unsafe {
            (self.buffer)(size as u32, 63, &mut p).ok()?;
            Ok(IMFMediaBuffer::from_raw(p))
        }
    }

    fn list(&self, category: GUID, flags: MFT_ENUM_FLAG, taken: Option<(GUID, GUID)>, given: Option<(GUID, GUID)>) -> Vec<IMFActivate> {
        let info = |t: Option<(GUID, GUID)>| t.map(|(major, sub)| MFT_REGISTER_TYPE_INFO { guidMajorType: major, guidSubtype: sub });
        let (taken, given) = (info(taken), info(given));
        let at = |t: &Option<MFT_REGISTER_TYPE_INFO>| t.as_ref().map_or(std::ptr::null(), |t| t as *const _);
        let (mut all, mut n) = (std::ptr::null_mut(), 0);
        unsafe {
            if (self.list)(category, (flags.0 | MFT_ENUM_FLAG_SORTANDFILTER.0) as u32, at(&taken), at(&given), &mut all, &mut n).is_err() || all.is_null() {
                return Vec::new();
            }
            let out = (0..n as usize).filter_map(|i| (*all.add(i)).take()).collect();
            CoTaskMemFree(Some(all as _));
            out
        }
    }
}

fn pair(a: u32, b: u32) -> u64 {
    (a as u64) << 32 | b as u64
}

/// Media Foundation lets any thread call its objects; Rust has to be told so.
struct Free<T>(T);
unsafe impl<T> Send for Free<T> {}

// ---- Pictures ------------------------------------------------------------------------------------

/// What is asked of an encoder.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Shape {
    pub w: u32,
    pub h: u32,
    pub fps: u32,
    /// Bits a second: usually, and at most.
    pub bits: u32,
    pub peak: u32,
}

impl Shape {
    /// The bytes of one picture: the brightness of every point and a colour for each four.
    pub fn bytes(&self) -> usize {
        (self.w * self.h * 3 / 2) as usize
    }

    fn step(&self) -> u64 {
        (SCALE / self.fps) as u64
    }
}

/// An encoder this computer has.
pub struct Maker {
    pub name: String,
    /// It works on the graphics card.
    pub hard: bool,
    from: IMFActivate,
}

impl Maker {
    /// A new encoder every time: Windows would give the same one again, and it has been used.
    fn bring(&self) -> Result<IMFTransform> {
        unsafe {
            let transform = self.from.ActivateObject()?;
            let _ = self.from.DetachObject();
            Ok(transform)
        }
    }
}

/// The encoders of the graphics cards, the best first, and that of the processor last.
pub fn makers(api: &Api) -> Vec<Maker> {
    let given = Some((MFMediaType_Video, MFVideoFormat_H264));
    let taken = Some((MFMediaType_Video, MFVideoFormat_NV12));
    let named = |hard: bool| move |from: IMFActivate| Maker { name: name(&from), hard, from };
    let mut all: Vec<Maker> = api.list(MFT_CATEGORY_VIDEO_ENCODER, MFT_ENUM_FLAG_HARDWARE, taken, given).into_iter().map(named(true)).collect();
    all.extend(api.list(MFT_CATEGORY_VIDEO_ENCODER, MFT_ENUM_FLAG_SYNCMFT, taken, given).into_iter().map(named(false)));
    all
}

fn name(from: &IMFActivate) -> String {
    let (mut text, mut n) = (PWSTR::null(), 0);
    unsafe {
        if from.GetAllocatedString(&MFT_FRIENDLY_NAME_Attribute, &mut text, &mut n).is_err() {
            return "H.264".into();
        }
        let out = text.to_string().unwrap_or_default();
        CoTaskMemFree(Some(text.0 as _));
        out
    }
}

/// A compressed picture.
#[derive(Debug)]
pub struct Picture {
    pub data: Vec<u8>,
    /// Ticks of [`SCALE`].
    pub at: u64,
    pub key: bool,
}

/// What an encoder tells while it works.
pub enum Told {
    /// The box avcC; it comes once and before the first picture.
    Settings(Vec<u8>),
    Picture(Picture),
    /// It gave up; nothing more comes.
    Failed(Error),
    /// All that was put in has come out.
    Done,
}

enum Job {
    Picture(Free<IMFSample>, bool),
    Event(u32),
    End,
}

/// An encoder at work on a thread of its own.
pub struct Coder {
    shape: Shape,
    jobs: Sender<Job>,
    /// Pictures that were put in and are not taken by the encoder yet.
    waits: Arc<AtomicUsize>,
    pool: Vec<(IMFSample, IMFMediaBuffer)>,
    /// The last picture may have to be shown once more; its buffer is not given to another one.
    last: Option<IMFMediaBuffer>,
    /// So many pictures may wait.
    most: usize,
}

/// So much memory pictures may take while they wait: a busy computer stops the encoder for a
/// moment, and it catches up. When more wait it does not keep up at all.
const QUEUE: usize = 64 << 20;

impl Coder {
    /// Starts an encoder; what it makes is told to hear, by its own thread.
    pub fn start(maker: &Maker, shape: Shape, hear: impl FnMut(Told) + Send + 'static) -> Result<Self> {
        let api = api().ok_or(E_NOTIMPL)?;
        Self::with(api, maker.bring()?, maker.hard, shape, hear)
    }

    fn with(api: &'static Api, transform: IMFTransform, hard: bool, shape: Shape, mut hear: impl FnMut(Told) + Send + 'static) -> Result<Self> {
        let (jobs, todo) = std::sync::mpsc::channel();
        let waits = Arc::new(AtomicUsize::new(0));
        let work = Free(Work::new(api, transform, hard, shape, waits.clone(), jobs.clone())?);
        std::thread::Builder::new().name("encoder".into()).spawn(move || {
            let work = work;
            let mut work = work.0;
            unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            }
            let end = work.run(todo, &mut hear);
            work.stop();
            hear(match end {
                Ok(()) => Told::Done,
                Err(e) => Told::Failed(e),
            });
        })?;
        Ok(Self { shape, jobs, waits, pool: Vec::new(), last: None, most: (QUEUE / shape.bytes()).clamp(6, 20) })
    }

    /// Puts a picture in. False when the encoder does not keep up and the picture is left out.
    pub fn put(&mut self, nv12: &[u8], at: u64, key: bool) -> Result<bool> {
        if self.waits.load(Ordering::Acquire) >= self.most {
            return Ok(false);
        }
        let api = api().ok_or(E_NOTIMPL)?;
        let Some((sample, buffer)) = self.room(api)? else { return Ok(false) };
        let size = self.shape.bytes();
        unsafe {
            let mut to = std::ptr::null_mut();
            buffer.Lock(&mut to, None, None)?;
            std::ptr::copy_nonoverlapping(nv12.as_ptr(), to, size.min(nv12.len()));
            buffer.Unlock()?;
            buffer.SetCurrentLength(size as u32)?;
        }
        self.last = Some(buffer);
        self.send(sample, at, key)
    }

    /// The last picture once more: nothing has moved since.
    pub fn again(&mut self, at: u64, key: bool) -> Result<bool> {
        let Some(buffer) = self.last.clone().filter(|_| self.waits.load(Ordering::Acquire) < self.most) else { return Ok(false) };
        let sample = api().ok_or(E_NOTIMPL)?.sample()?;
        unsafe { sample.AddBuffer(&buffer)? };
        self.send(sample, at, key)
    }

    fn send(&self, sample: IMFSample, at: u64, key: bool) -> Result<bool> {
        unsafe {
            sample.SetSampleTime((at * HNS / SCALE as u64) as i64)?;
            sample.SetSampleDuration((HNS / self.shape.fps as u64) as i64)?;
        }
        self.waits.fetch_add(1, Ordering::AcqRel);
        self.jobs.send(Job::Picture(Free(sample), key)).map_err(|_| Error::from(E_FAIL))?;
        Ok(true)
    }

    /// A buffer the encoder has let go of: new ones would cost the time of clearing their memory.
    fn room(&mut self, api: &Api) -> Result<Option<(IMFSample, IMFMediaBuffer)>> {
        let count = |p: &IUnknown| unsafe {
            (p.vtable().AddRef)(p.as_raw());
            (p.vtable().Release)(p.as_raw())
        };
        for (sample, buffer) in &self.pool {
            if count(&sample.cast()?) == 2 && count(&buffer.cast()?) == 3 {
                return Ok(Some((sample.clone(), buffer.clone())));
            }
        }
        // The encoder keeps some for itself.
        if self.pool.len() >= self.most + 18 {
            return Ok(None);
        }
        let (sample, buffer) = (api.sample()?, api.buffer(self.shape.bytes())?);
        unsafe { sample.AddBuffer(&buffer)? };
        self.pool.push((sample.clone(), buffer.clone()));
        Ok(Some((sample, buffer)))
    }

    /// Lets the encoder finish what it has; then it tells that it is done.
    pub fn end(&self) {
        let _ = self.jobs.send(Job::End);
    }
}

impl Drop for Coder {
    fn drop(&mut self) {
        self.end();
    }
}

struct Work {
    api: &'static Api,
    transform: IMFTransform,
    shape: Shape,
    /// How the encoder is told to make a key picture.
    codec: Option<ICodecAPI>,
    /// An encoder of a card says itself when it wants a picture and when it has one.
    events: bool,
    wanted: usize,
    waiting: VecDeque<(IMFSample, bool)>,
    waits: Arc<AtomicUsize>,
    /// It brings its own buffers for what comes out, or wants ours of this size.
    brings: bool,
    size: u32,
    told: bool,
    last: Option<u64>,
}

impl Work {
    fn new(api: &'static Api, transform: IMFTransform, hard: bool, shape: Shape, waits: Arc<AtomicUsize>, jobs: Sender<Job>) -> Result<Self> {
        unsafe {
            let own = transform.GetAttributes().ok();
            let events = own.as_ref().is_some_and(|a| a.GetUINT32(&MF_TRANSFORM_ASYNC).unwrap_or(0) != 0);
            if let Some(own) = own.filter(|_| events) {
                own.SetUINT32(&MF_TRANSFORM_ASYNC_UNLOCK, 1)?;
            }
            let codec: Option<ICodecAPI> = transform.cast().ok();
            if let Some(codec) = &codec {
                settle(codec, hard, shape);
            }
            // High gives the best picture for its bytes; an old card may only know Main.
            let given = |profile: eAVEncH264VProfile| -> Result<()> {
                let kind = Self::kind(api, &MFVideoFormat_H264, shape)?;
                kind.SetUINT32(&MF_MT_AVG_BITRATE, shape.bits)?;
                kind.SetUINT32(&MF_MT_MPEG2_PROFILE, profile.0 as u32)?;
                transform.SetOutputType(0, &kind, 0)
            };
            given(eAVEncH264VProfile_High).or_else(|_| given(eAVEncH264VProfile_Main))?;
            transform.SetInputType(0, &Self::kind(api, &MFVideoFormat_NV12, shape)?, 0)?;
            let info = transform.GetOutputStreamInfo(0)?;
            let brings = info.dwFlags & (MFT_OUTPUT_STREAM_PROVIDES_SAMPLES.0 | MFT_OUTPUT_STREAM_CAN_PROVIDE_SAMPLES.0) as u32 != 0;
            if events {
                let from = Free(transform.cast::<IMFMediaEventGenerator>()?);
                std::thread::Builder::new().name("encoder events".into()).spawn(move || {
                    let from = from;
                    let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
                    // Ends when the encoder is shut down.
                    while let Ok(event) = from.0.GetEvent(MEDIA_EVENT_GENERATOR_GET_EVENT_FLAGS(0)) {
                        if jobs.send(Job::Event(event.GetType().unwrap_or(0))).is_err() {
                            break;
                        }
                    }
                })?;
            }
            transform.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0)?;
            transform.ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0)?;
            let size = info.cbSize.max(shape.bytes() as u32);
            Ok(Self { api, transform, shape, codec, events, wanted: 0, waiting: VecDeque::new(), waits, brings, size, told: false, last: None })
        }
    }

    fn kind(api: &Api, sub: &GUID, shape: Shape) -> Result<IMFMediaType> {
        let kind = api.kind(&MFMediaType_Video, sub)?;
        unsafe {
            kind.SetUINT64(&MF_MT_FRAME_SIZE, pair(shape.w, shape.h))?;
            kind.SetUINT64(&MF_MT_FRAME_RATE, pair(shape.fps, 1))?;
            kind.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, pair(1, 1))?;
            kind.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32)?;
            kind.SetUINT32(&MF_MT_VIDEO_PRIMARIES, MFVideoPrimaries_BT709.0 as u32)?;
            kind.SetUINT32(&MF_MT_TRANSFER_FUNCTION, MFVideoTransFunc_709.0 as u32)?;
            kind.SetUINT32(&MF_MT_YUV_MATRIX, MFVideoTransferMatrix_BT709.0 as u32)?;
            kind.SetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_16_235.0 as u32)?;
        }
        Ok(kind)
    }

    // The events have the names Windows gives them.
    #[allow(non_upper_case_globals)]
    fn run(&mut self, todo: Receiver<Job>, hear: &mut dyn FnMut(Told)) -> Result<()> {
        /// A driver that is asked to finish and does not is left behind.
        const END: Duration = Duration::from_secs(3);
        let (mut ends, mut drained): (Option<Instant>, bool) = (None, false);
        loop {
            // What waits is still taken; only then the encoder is asked to finish.
            if ends.is_some() && !drained && self.waiting.is_empty() {
                drained = true;
                unsafe {
                    self.transform.ProcessMessage(MFT_MESSAGE_NOTIFY_END_OF_STREAM, 0)?;
                    self.transform.ProcessMessage(MFT_MESSAGE_COMMAND_DRAIN, 0)?;
                }
                if !self.events {
                    while self.pull(hear)? {}
                    return Ok(());
                }
            }
            let job = match ends {
                None => todo.recv().unwrap_or(Job::End),
                Some(until) => match todo.recv_timeout(until.saturating_duration_since(Instant::now())) {
                    Ok(job) => job,
                    Err(_) => return Ok(()),
                },
            };
            match job {
                Job::Picture(sample, key) => {
                    self.waiting.push_back((sample.0, key));
                    if self.events {
                        self.feed()?;
                    } else {
                        self.wanted = 1;
                        self.feed()?;
                        while self.pull(hear)? {}
                    }
                }
                Job::Event(kind) => match MF_EVENT_TYPE(kind as i32) {
                    METransformNeedInput => {
                        self.wanted += 1;
                        self.feed()?;
                    }
                    METransformHaveOutput => {
                        self.pull(hear)?;
                    }
                    METransformDrainComplete => return Ok(()),
                    MEError => return Err(Error::new(E_FAIL, "it told of an error")),
                    _ => {}
                },
                Job::End => ends = ends.or(Some(Instant::now() + END)),
            }
        }
    }

    /// Gives the encoder what it wants of what waits.
    fn feed(&mut self) -> Result<()> {
        while self.wanted > 0 {
            let Some((sample, key)) = self.waiting.pop_front() else { return Ok(()) };
            self.waits.fetch_sub(1, Ordering::AcqRel);
            self.wanted -= 1;
            unsafe {
                if let Some(codec) = self.codec.as_ref().filter(|_| key) {
                    let _ = codec.SetValue(&CODECAPI_AVEncVideoForceKeyFrame, &VARIANT::from(1u32));
                }
                self.transform.ProcessInput(0, &sample, 0)?;
            }
        }
        Ok(())
    }

    /// Takes a compressed picture. False when there is none.
    fn pull(&mut self, hear: &mut dyn FnMut(Told)) -> Result<bool> {
        match unsafe { output(self.api, &self.transform, (!self.brings).then_some(self.size)) } {
            Ok(Some(sample)) => {
                if let Some(picture) = self.read(&sample, hear)? {
                    hear(Told::Picture(picture));
                }
                Ok(true)
            }
            Ok(None) => Ok(false),
            Err(e) if e.code() == MF_E_TRANSFORM_STREAM_CHANGE => unsafe {
                // The encoder says anew what it gives; that is what we asked for.
                let kind = self.transform.GetOutputAvailableType(0, 0)?;
                self.transform.SetOutputType(0, &kind, 0)?;
                Ok(true)
            },
            Err(e) => Err(e),
        }
    }

    fn read(&mut self, sample: &IMFSample, hear: &mut dyn FnMut(Told)) -> Result<Option<Picture>> {
        let stream = bytes(sample)?;
        if !self.told {
            // Some write the settings before each key picture, others only into the type.
            let settings = Settings::find(&stream).or_else(|| Settings::find(&unsafe { self.header() }));
            let Some(settings) = settings else { return Ok(None) };
            hear(Told::Settings(settings.config()));
            self.told = true;
        }
        let Some((data, key)) = h264::packed(&stream) else { return Ok(None) };
        let time = unsafe { sample.GetSampleTime()? }.max(0) as u64;
        // Windows rounds the time; ours lies on the frames.
        let step = self.shape.step();
        let at = (time * SCALE as u64 / HNS + step / 2) / step * step;
        if self.last.is_some_and(|last| at <= last) {
            // Nothing here is made for that.
            return Err(Error::new(E_FAIL, format!("the pictures come out of their order: {at} after {:?}", self.last)));
        }
        self.last = Some(at);
        Ok(Some(Picture { data, at, key }))
    }

    unsafe fn header(&self) -> Vec<u8> {
        let (mut p, mut n) = (std::ptr::null_mut(), 0);
        let Ok(kind) = self.transform.GetOutputCurrentType(0) else { return Vec::new() };
        if kind.GetAllocatedBlob(&MF_MT_MPEG_SEQUENCE_HEADER, &mut p, &mut n).is_err() {
            return Vec::new();
        }
        let out = std::slice::from_raw_parts(p, n as usize).to_vec();
        CoTaskMemFree(Some(p as _));
        out
    }

    fn stop(&mut self) {
        self.waiting.clear();
        unsafe {
            let _ = self.transform.ProcessMessage(MFT_MESSAGE_NOTIFY_END_STREAMING, 0);
            if let Ok(off) = self.transform.cast::<IMFShutdown>() {
                let _ = off.Shutdown();
            }
        }
    }
}

/// How an encoder is to work. What it does not know it leaves as it was.
unsafe fn settle(codec: &ICodecAPI, hard: bool, shape: Shape) {
    let set = |key: &GUID, v: VARIANT| codec.SetValue(key, &v).is_ok();
    let mode = |m: eAVEncCommonRateControlMode| set(&CODECAPI_AVEncCommonRateControlMode, VARIANT::from(m.0 as u32));
    // A still picture takes little and a fight takes more, up to the peak.
    if !mode(eAVEncCommonRateControlMode_PeakConstrainedVBR) {
        mode(eAVEncCommonRateControlMode_UnconstrainedVBR);
    }
    set(&CODECAPI_AVEncCommonMeanBitRate, VARIANT::from(shape.bits));
    set(&CODECAPI_AVEncCommonMaxBitRate, VARIANT::from(shape.peak));
    // A key each second: a moment begins close to where it should, and an editor jumps anywhere at once.
    set(&CODECAPI_AVEncMPVGOPSize, VARIANT::from(shape.fps));
    set(&CODECAPI_AVEncMPVDefaultBPictureCount, VARIANT::from(0u32));
    set(&CODECAPI_AVEncH264CABACEnable, VARIANT::from(true));
    if !hard {
        // The game needs the processor more than the picture needs the last bit of care.
        let cores = std::thread::available_parallelism().map_or(4, |n| n.get());
        set(&CODECAPI_AVEncCommonQualityVsSpeed, VARIANT::from(33u32));
        set(&CODECAPI_AVEncNumWorkerThreads, VARIANT::from((cores as u32 / 3).clamp(1, 4)));
    }
}

/// What a transform has ready. Size tells how big a buffer it wants of us.
unsafe fn output(api: &Api, transform: &IMFTransform, size: Option<u32>) -> Result<Option<IMFSample>> {
    let ours = match size {
        Some(size) => {
            let sample = api.sample()?;
            sample.AddBuffer(&api.buffer(size as usize)?)?;
            Some(sample)
        }
        None => None,
    };
    let mut out = [MFT_OUTPUT_DATA_BUFFER { dwStreamID: 0, pSample: ManuallyDrop::new(ours), dwStatus: 0, pEvents: ManuallyDrop::new(None) }];
    let mut state = 0;
    let done = transform.ProcessOutput(0, &mut out, &mut state);
    let sample = ManuallyDrop::take(&mut out[0].pSample);
    drop(ManuallyDrop::take(&mut out[0].pEvents));
    match done {
        Ok(()) => Ok(sample),
        Err(e) if e.code() == MF_E_TRANSFORM_NEED_MORE_INPUT => Ok(None),
        Err(e) => Err(e),
    }
}

fn bytes(sample: &IMFSample) -> Result<Vec<u8>> {
    unsafe {
        let buffer = sample.ConvertToContiguousBuffer()?;
        let (mut p, mut n) = (std::ptr::null_mut(), 0);
        buffer.Lock(&mut p, None, Some(&mut n))?;
        let out = std::slice::from_raw_parts(p, n as usize).to_vec();
        buffer.Unlock()?;
        Ok(out)
    }
}

// ---- The trial -----------------------------------------------------------------------------------

/// How an encoder did.
#[derive(Clone, Copy, Debug)]
pub struct Trial {
    /// How long one picture took.
    pub each: Duration,
    /// It makes a key picture when it is asked to.
    pub keys: bool,
}

/// The pictures of a trial: big bricks that move, so that each has a colour of its own that
/// no compression can lose.
fn bricks(shape: Shape, turn: usize) -> Vec<u8> {
    let (w, h) = (shape.w as usize, shape.h as usize);
    let mut out = vec![0; shape.bytes()];
    let brick = |x: usize, y: usize, seed: usize| ((x / 64 + turn) * 37 + (y / 64) * 59 + seed) % 150 + 50;
    for y in 0..h {
        for x in 0..w {
            out[y * w + x] = brick(x, y, 0) as u8;
        }
    }
    for y in 0..h / 2 {
        for x in 0..w / 2 {
            out[w * h + y * w + x * 2] = brick(x * 2, y * 2, 71) as u8;
            out[w * h + y * w + x * 2 + 1] = brick(x * 2, y * 2, 113) as u8;
        }
    }
    out
}

/// Whether two pictures are alike, brick by brick. The second may have longer lines and more of them.
fn alike(shape: Shape, a: &[u8], b: &[u8], pitch: usize, rows: usize) -> bool {
    let (w, h) = (shape.w as usize, shape.h as usize);
    if b.len() < pitch * rows + pitch * h / 2 {
        return false;
    }
    let mean = |p: &[u8], from: usize, pitch: usize, step: usize| -> i32 {
        let sum: u32 = (0..16).flat_map(|y| (0..16).map(move |x| (x, y))).map(|(x, y)| p[from + y * pitch + x * step] as u32).sum();
        (sum / 256) as i32
    };
    // The middle of each brick: its edges are where a compression errs.
    for y in (24..h.saturating_sub(40)).step_by(64) {
        for x in (24..w.saturating_sub(40)).step_by(64) {
            let light = (mean(a, y * w + x, w, 1) - mean(b, y * pitch + x, pitch, 1)).abs();
            // A brick is 32 points of colour wide: its middle sixteen.
            let (cx, cy) = (x / 2 / 32 * 32 + 8, y / 2 / 32 * 32 + 8);
            let of = |k: usize| (mean(a, w * h + cy * w + cx * 2 + k, w, 2) - mean(b, pitch * rows + cy * pitch + cx * 2 + k, pitch, 2)).abs();
            if light > 10 || of(0) > 10 || of(1) > 10 {
                return false;
            }
        }
    }
    true
}

/// Tries an encoder: a dozen pictures have to come back as they were. Err tells why it is not trusted.
pub fn trial(maker: &Maker, shape: Shape) -> std::result::Result<Trial, String> {
    let api = api().ok_or("no media")?;
    let transform = maker.bring().map_err(|e| format!("it does not come: {e}"))?;
    // The first picture waits for the card to wake up.
    trial_of(api, transform, maker.hard, shape, Duration::from_secs(5))
}

fn trial_of(api: &'static Api, transform: IMFTransform, hard: bool, shape: Shape, longest: Duration) -> std::result::Result<Trial, String> {
    const PICTURES: usize = 12;
    let (tell, told) = std::sync::mpsc::channel();
    let start = Instant::now();
    let mut coder = Coder::with(api, transform, hard, shape, move |t| drop(tell.send(t))).map_err(|e| format!("it does not start: {e}"))?;
    let sources: Vec<Vec<u8>> = (0..3).map(|i| bricks(shape, i)).collect();
    let work = Instant::now();
    // An encoder that broke refuses the next picture, and tells why only after that.
    let mut refused = None;
    'all: for i in 0..PICTURES {
        loop {
            match coder.put(&sources[i % 3], i as u64 * shape.step(), i == 0 || i == 8) {
                Ok(true) => break,
                Ok(false) if start.elapsed() > longest => return Err("it stands still".into()),
                Ok(false) => std::thread::sleep(Duration::from_millis(1)),
                Err(e) => {
                    refused = Some(e);
                    break 'all;
                }
            }
        }
    }
    coder.end();
    let (mut config, mut pictures) = (None, Vec::new());
    loop {
        match told.recv_timeout(longest.saturating_sub(start.elapsed())) {
            Ok(Told::Settings(s)) => config = Some(s),
            Ok(Told::Picture(p)) => pictures.push(p),
            Ok(Told::Failed(e)) => return Err(format!("it stopped: {e}")),
            Ok(Told::Done) => break,
            Err(_) => return Err("it does not finish".into()),
        }
    }
    if let Some(e) = refused {
        return Err(format!("it takes no picture: {e}"));
    }
    let each = work.elapsed() / PICTURES as u32;
    let config = config.ok_or("it tells no settings")?;
    if pictures.len() < PICTURES - 1 || !pictures[0].key {
        return Err(format!("{} pictures came of {PICTURES}", pictures.len()));
    }
    let shown = decoded(api, shape, &config, &pictures).map_err(|e| format!("what it made cannot be read: {e}"))?;
    if shown.is_empty() {
        return Err("what it made shows nothing".into());
    }
    for (at, pitch, rows, data) in &shown {
        let i = (at / shape.step()) as usize;
        if !alike(shape, &sources[i % 3], data, *pitch, *rows) {
            return Err(format!("picture {i} came back different"));
        }
    }
    Ok(Trial { each, keys: pictures.iter().any(|p| p.key && p.at == 8 * shape.step()) })
}

type Shown = (u64, usize, usize, Vec<u8>);

/// The pictures as a player would show them: when, how long their lines are, how many, and the points.
fn decoded(api: &Api, shape: Shape, config: &[u8], pictures: &[Picture]) -> Result<Vec<Shown>> {
    let all = api.list(MFT_CATEGORY_VIDEO_DECODER, MFT_ENUM_FLAG_SYNCMFT, Some((MFMediaType_Video, MFVideoFormat_H264)), None);
    let transform: IMFTransform = unsafe { all.first().ok_or(E_NOTIMPL)?.ActivateObject()? };
    let settings = plain(config);
    let mut out = Vec::new();
    unsafe {
        transform.SetInputType(0, &Work::kind(api, &MFVideoFormat_H264, shape)?, 0)?;
        let choose = || -> Result<(usize, usize, u32)> {
            for i in 0.. {
                let kind = transform.GetOutputAvailableType(0, i)?;
                if kind.GetGUID(&MF_MT_SUBTYPE)? == MFVideoFormat_NV12 {
                    transform.SetOutputType(0, &kind, 0)?;
                    let size = kind.GetUINT64(&MF_MT_FRAME_SIZE)?;
                    return Ok(((size >> 32) as usize, size as u32 as usize, transform.GetOutputStreamInfo(0)?.cbSize));
                }
            }
            Err(E_FAIL.into())
        };
        let mut form = choose()?;
        transform.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0)?;
        transform.ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0)?;
        let mut pull = |out: &mut Vec<Shown>| -> Result<()> {
            loop {
                match output(api, &transform, Some(form.2)) {
                    Ok(Some(sample)) => out.push((sample.GetSampleTime()? as u64 * SCALE as u64 / HNS + shape.step() / 2, form.0, form.1, bytes(&sample)?)),
                    Ok(None) => return Ok(()),
                    Err(e) if e.code() == MF_E_TRANSFORM_STREAM_CHANGE => form = choose()?,
                    Err(e) => return Err(e),
                }
            }
        };
        for picture in pictures {
            let mut stream = if picture.key { settings.clone() } else { Vec::new() };
            stream.extend(marked(&picture.data));
            let (sample, buffer) = (api.sample()?, api.buffer(stream.len())?);
            let mut to = std::ptr::null_mut();
            buffer.Lock(&mut to, None, None)?;
            std::ptr::copy_nonoverlapping(stream.as_ptr(), to, stream.len());
            buffer.Unlock()?;
            buffer.SetCurrentLength(stream.len() as u32)?;
            sample.AddBuffer(&buffer)?;
            sample.SetSampleTime((picture.at * HNS / SCALE as u64) as i64)?;
            transform.ProcessInput(0, &sample, 0)?;
            pull(&mut out)?;
        }
        transform.ProcessMessage(MFT_MESSAGE_COMMAND_DRAIN, 0)?;
        pull(&mut out)?;
    }
    Ok(out)
}

/// The lengths before the pieces become marks again, as a decoder of Windows reads them.
fn marked(data: &[u8]) -> Vec<u8> {
    let (mut out, mut at) = (Vec::with_capacity(data.len()), 0);
    while let Some(n) = data.get(at..at + 4) {
        let n = u32::from_be_bytes(n.try_into().unwrap()) as usize;
        out.extend_from_slice(&[0, 0, 0, 1]);
        out.extend_from_slice(data.get(at + 4..at + 4 + n).unwrap_or_default());
        at += 4 + n;
    }
    out
}

/// The settings of a box avcC as a stream.
fn plain(config: &[u8]) -> Vec<u8> {
    let n = u16::from_be_bytes([config[6], config[7]]) as usize;
    let m = u16::from_be_bytes([config[9 + n], config[10 + n]]) as usize;
    [&[0, 0, 0, 1][..], &config[8..8 + n], &[0, 0, 0, 1], &config[11 + n..11 + n + m]].concat()
}

// ---- Sound ---------------------------------------------------------------------------------------

/// Compresses sound: 48,000 points a second, left and right.
pub struct Aac {
    api: &'static Api,
    transform: IMFTransform,
    size: u32,
    /// Packets put in so far.
    put: u64,
}

pub const AAC: [u8; 2] = [0x11, 0x90];
pub const AAC_BITS: u32 = 192_000;

impl Aac {
    pub fn new() -> Result<Self> {
        let api = api().ok_or(E_NOTIMPL)?;
        let all = api.list(MFT_CATEGORY_AUDIO_ENCODER, MFT_ENUM_FLAG_SYNCMFT, Some((MFMediaType_Audio, MFAudioFormat_PCM)), Some((MFMediaType_Audio, MFAudioFormat_AAC)));
        unsafe {
            let transform: IMFTransform = all.first().ok_or(E_NOTIMPL)?.ActivateObject()?;
            let kind = |sub: &GUID, bytes: u32| -> Result<IMFMediaType> {
                let kind = api.kind(&MFMediaType_Audio, sub)?;
                kind.SetUINT32(&MF_MT_AUDIO_SAMPLES_PER_SECOND, RATE)?;
                kind.SetUINT32(&MF_MT_AUDIO_NUM_CHANNELS, 2)?;
                kind.SetUINT32(&MF_MT_AUDIO_BITS_PER_SAMPLE, 16)?;
                kind.SetUINT32(&MF_MT_AUDIO_AVG_BYTES_PER_SECOND, bytes)?;
                Ok(kind)
            };
            let taken = kind(&MFAudioFormat_PCM, RATE * 4)?;
            taken.SetUINT32(&MF_MT_AUDIO_BLOCK_ALIGNMENT, 4)?;
            transform.SetInputType(0, &taken, 0)?;
            transform.SetOutputType(0, &kind(&MFAudioFormat_AAC, AAC_BITS / 8)?, 0)?;
            transform.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0)?;
            transform.ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0)?;
            let size = transform.GetOutputStreamInfo(0)?.cbSize.max(8192);
            Ok(Self { api, transform, size, put: 0 })
        }
    }

    /// Takes 1024 points, left and right by turns, and gives the packets that are ready. Each is
    /// heard where its points stood: this encoder adds no silence of its own before them.
    pub fn put(&mut self, points: &[i16]) -> Result<Vec<Vec<u8>>> {
        debug_assert_eq!(points.len(), POINTS * 2);
        let mut all = Vec::new();
        unsafe {
            let (sample, buffer) = (self.api.sample()?, self.api.buffer(points.len() * 2)?);
            let mut to = std::ptr::null_mut();
            buffer.Lock(&mut to, None, None)?;
            std::ptr::copy_nonoverlapping(points.as_ptr() as *const u8, to, points.len() * 2);
            buffer.Unlock()?;
            buffer.SetCurrentLength(points.len() as u32 * 2)?;
            sample.AddBuffer(&buffer)?;
            sample.SetSampleTime((self.put * POINTS as u64 * HNS / RATE as u64) as i64)?;
            sample.SetSampleDuration((POINTS as u64 * HNS / RATE as u64) as i64)?;
            self.transform.ProcessInput(0, &sample, 0)?;
            self.put += 1;
            while let Some(sample) = output(self.api, &self.transform, Some(self.size))? {
                all.push(bytes(&sample)?);
            }
        }
        Ok(all)
    }
}

unsafe impl Send for Aac {}

#[cfg(test)]
#[path = "mf_tests.rs"]
mod tests;
