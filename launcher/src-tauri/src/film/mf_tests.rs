//! The encoders of the computer the tests run on, and a pretended graphics card: it works by
//! events as the real ones do, and it can be as bad as a driver may be.

use std::sync::atomic::AtomicBool;
use std::sync::Mutex;

use windows::core::{implement, Ref};
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::IStream;
use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;

use super::*;

const SMALL: Shape = Shape { w: 640, h: 368, fps: 30, bits: 4_000_000, peak: 8_000_000 };

#[derive(Clone, Copy, PartialEq)]
enum How {
    Well,
    /// Green pictures, as from a card that reads the lines at another length.
    Wrong,
    /// It takes pictures and gives nothing.
    Silent,
    /// It breaks after some pictures.
    Breaks,
    /// It does not listen to what is asked and gives its pictures in an order of its own.
    Shuffles,
}

/// A card that is really the processor.
#[implement(IMFTransform, IMFMediaEventGenerator, IMFShutdown, ICodecAPI)]
struct Card {
    inner: IMFTransform,
    api: &'static Api,
    how: How,
    own: IMFAttributes,
    events: IMFMediaEventQueue,
    ready: Mutex<VecDeque<IMFSample>>,
    taken: AtomicUsize,
    off: AtomicBool,
}

fn queue() -> IMFMediaEventQueue {
    unsafe {
        let dll = LoadLibraryExW(w!("mfplat.dll"), None, LOAD_LIBRARY_SEARCH_SYSTEM32).unwrap();
        let make: Made = std::mem::transmute(GetProcAddress(dll, s!("MFCreateEventQueue")).unwrap());
        Api::made(make).unwrap()
    }
}

/// The encoder of the processor; every Windows that has media has it.
fn own() -> Option<(&'static Api, IMFTransform)> {
    let api = api()?;
    let maker = makers(api).into_iter().find(|m| !m.hard)?;
    Some((api, unsafe { maker.from.ActivateObject().unwrap() }))
}

fn card(how: How) -> Option<(&'static Api, IMFTransform)> {
    let (api, inner) = own()?;
    let own: IMFMediaType = Api::made(api.kind).unwrap();
    unsafe { own.SetUINT32(&MF_TRANSFORM_ASYNC, 1).unwrap() };
    let card = Card { inner, api, how, own: own.into(), events: queue(), ready: Mutex::default(), taken: AtomicUsize::new(0), off: AtomicBool::new(false) };
    Some((api, card.into()))
}

impl Card_Impl {
    fn tell(&self, event: MF_EVENT_TYPE) -> Result<()> {
        unsafe { self.events.QueueEventParamVar(event.0 as u32, &GUID::zeroed(), HRESULT(0), std::ptr::null()) }
    }

    fn collect(&self) -> Result<()> {
        let size = unsafe { self.inner.GetOutputStreamInfo(0)? }.cbSize;
        while let Some(sample) = unsafe { output(self.api, &self.inner, Some(size))? } {
            if self.how != How::Silent {
                self.ready.lock().unwrap().push_back(sample);
                self.tell(METransformHaveOutput)?;
            }
        }
        Ok(())
    }
}

impl IMFTransform_Impl for Card_Impl {
    fn GetStreamLimits(&self, a: *mut u32, b: *mut u32, c: *mut u32, d: *mut u32) -> Result<()> {
        unsafe { self.inner.GetStreamLimits(a, b, c, d) }
    }
    fn GetStreamCount(&self, a: *mut u32, b: *mut u32) -> Result<()> {
        unsafe { self.inner.GetStreamCount(a, b) }
    }
    fn GetStreamIDs(&self, _: u32, _: *mut u32, _: u32, _: *mut u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn GetInputStreamInfo(&self, _: u32, _: *mut MFT_INPUT_STREAM_INFO) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn GetOutputStreamInfo(&self, _: u32) -> Result<MFT_OUTPUT_STREAM_INFO> {
        Ok(MFT_OUTPUT_STREAM_INFO { dwFlags: MFT_OUTPUT_STREAM_PROVIDES_SAMPLES.0 as u32, cbSize: 0, cbAlignment: 0 })
    }
    fn GetAttributes(&self) -> Result<IMFAttributes> {
        Ok(self.own.clone())
    }
    fn GetInputStreamAttributes(&self, _: u32) -> Result<IMFAttributes> {
        Err(E_NOTIMPL.into())
    }
    fn GetOutputStreamAttributes(&self, _: u32) -> Result<IMFAttributes> {
        Err(E_NOTIMPL.into())
    }
    fn DeleteInputStream(&self, _: u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn AddInputStreams(&self, _: u32, _: *const u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn GetInputAvailableType(&self, a: u32, b: u32) -> Result<IMFMediaType> {
        unsafe { self.inner.GetInputAvailableType(a, b) }
    }
    fn GetOutputAvailableType(&self, a: u32, b: u32) -> Result<IMFMediaType> {
        unsafe { self.inner.GetOutputAvailableType(a, b) }
    }
    fn SetInputType(&self, id: u32, kind: Ref<IMFMediaType>, flags: u32) -> Result<()> {
        unsafe { self.inner.SetInputType(id, kind.as_ref(), flags) }
    }
    fn SetOutputType(&self, id: u32, kind: Ref<IMFMediaType>, flags: u32) -> Result<()> {
        // A locked card does nothing: whoever does not know events must not use it.
        if unsafe { self.own.GetUINT32(&MF_TRANSFORM_ASYNC_UNLOCK) } != Ok(1) {
            return Err(MF_E_TRANSFORM_ASYNC_LOCKED.into());
        }
        unsafe { self.inner.SetOutputType(id, kind.as_ref(), flags) }
    }
    fn GetInputCurrentType(&self, id: u32) -> Result<IMFMediaType> {
        unsafe { self.inner.GetInputCurrentType(id) }
    }
    fn GetOutputCurrentType(&self, id: u32) -> Result<IMFMediaType> {
        unsafe { self.inner.GetOutputCurrentType(id) }
    }
    fn GetInputStatus(&self, id: u32) -> Result<u32> {
        unsafe { self.inner.GetInputStatus(id) }
    }
    fn GetOutputStatus(&self) -> Result<u32> {
        unsafe { self.inner.GetOutputStatus() }
    }
    fn SetOutputBounds(&self, _: i64, _: i64) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn ProcessEvent(&self, _: u32, _: Ref<IMFMediaEvent>) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn ProcessMessage(&self, message: MFT_MESSAGE_TYPE, with: usize) -> Result<()> {
        unsafe { self.inner.ProcessMessage(message, with)? };
        match message {
            // A card takes some pictures at once.
            MFT_MESSAGE_NOTIFY_START_OF_STREAM => (0..3).try_for_each(|_| self.tell(METransformNeedInput)),
            MFT_MESSAGE_COMMAND_DRAIN => {
                self.collect()?;
                if self.how == How::Silent {
                    return Ok(());
                }
                self.tell(METransformDrainComplete)
            }
            _ => Ok(()),
        }
    }
    fn ProcessInput(&self, id: u32, sample: Ref<IMFSample>, flags: u32) -> Result<()> {
        let sample = sample.ok()?;
        let n = self.taken.fetch_add(1, Ordering::SeqCst);
        if self.how == How::Breaks && n > 5 {
            return self.tell(MEError);
        }
        if self.how == How::Wrong {
            unsafe {
                let buffer = sample.GetBufferByIndex(0)?;
                let mut p = std::ptr::null_mut();
                buffer.Lock(&mut p, None, None)?;
                std::slice::from_raw_parts_mut(p, SMALL.bytes())[(SMALL.w * SMALL.h) as usize..].fill(20);
                buffer.Unlock()?;
            }
        }
        unsafe { self.inner.ProcessInput(id, sample, flags)? };
        self.collect()?;
        self.tell(METransformNeedInput)
    }
    fn ProcessOutput(&self, _: u32, _: u32, to: *mut MFT_OUTPUT_DATA_BUFFER, _: *mut u32) -> Result<()> {
        // Asked without an event a card is offended.
        let sample = self.ready.lock().unwrap().pop_front().ok_or(windows::Win32::Foundation::E_UNEXPECTED)?;
        unsafe { (*to).pSample = ManuallyDrop::new(Some(sample)) };
        Ok(())
    }
}

impl IMFMediaEventGenerator_Impl for Card_Impl {
    fn GetEvent(&self, flags: MEDIA_EVENT_GENERATOR_GET_EVENT_FLAGS) -> Result<IMFMediaEvent> {
        unsafe { self.events.GetEvent(flags.0) }
    }
    fn BeginGetEvent(&self, _: Ref<IMFAsyncCallback>, _: Ref<IUnknown>) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn EndGetEvent(&self, _: Ref<IMFAsyncResult>) -> Result<IMFMediaEvent> {
        Err(E_NOTIMPL.into())
    }
    fn QueueEvent(&self, _: u32, _: *const GUID, _: HRESULT, _: *const PROPVARIANT) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
}

impl ICodecAPI_Impl for Card_Impl {
    fn IsSupported(&self, _: *const GUID) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn IsModifiable(&self, _: *const GUID) -> HRESULT {
        E_NOTIMPL
    }
    fn GetParameterRange(&self, _: *const GUID, _: *mut VARIANT, _: *mut VARIANT, _: *mut VARIANT) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn GetParameterValues(&self, _: *const GUID, _: *mut *mut VARIANT, _: *mut u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn GetDefaultValue(&self, _: *const GUID) -> Result<VARIANT> {
        Err(E_NOTIMPL.into())
    }
    fn GetValue(&self, _: *const GUID) -> Result<VARIANT> {
        Err(E_NOTIMPL.into())
    }
    fn SetValue(&self, key: *const GUID, value: *const VARIANT) -> Result<()> {
        if self.how == How::Shuffles {
            return Err(E_NOTIMPL.into());
        }
        unsafe { self.inner.cast::<ICodecAPI>()?.SetValue(key, value) }
    }
    fn RegisterForEvent(&self, _: *const GUID, _: isize) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn UnregisterForEvent(&self, _: *const GUID) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn SetAllDefaults(&self) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn SetValueWithNotify(&self, _: *const GUID, _: *const VARIANT, _: *mut *mut GUID, _: *mut u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn SetAllDefaultsWithNotify(&self, _: *mut *mut GUID, _: *mut u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn GetAllSettings(&self, _: Ref<IStream>) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn SetAllSettings(&self, _: Ref<IStream>) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
    fn SetAllSettingsWithNotify(&self, _: Ref<IStream>, _: *mut *mut GUID, _: *mut u32) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
}

impl IMFShutdown_Impl for Card_Impl {
    fn Shutdown(&self) -> Result<()> {
        self.off.store(true, Ordering::SeqCst);
        unsafe { self.events.Shutdown() }
    }
    fn GetShutdownStatus(&self) -> Result<MFSHUTDOWN_STATUS> {
        Err(E_NOTIMPL.into())
    }
}

const LONG: Duration = Duration::from_secs(20);

#[test]
fn the_encoder_of_the_processor_passes_its_trial() {
    let Some((api, transform)) = own() else { return };
    let trial = trial_of(api, transform, false, SMALL, LONG).unwrap();
    assert!(trial.keys && trial.each < Duration::from_millis(500), "{trial:?}");
    // A size that does not divide by sixteen is cut to the right one.
    let (api, transform) = own().unwrap();
    trial_of(api, transform, false, Shape { w: 1280, h: 716, fps: 60, ..SMALL }, LONG).unwrap();
}

#[test]
fn an_encoder_may_be_started_again() {
    let Some(api) = api() else { return };
    for maker in makers(api).iter().filter(|m| !m.hard) {
        trial(maker, SMALL).unwrap();
        trial(maker, SMALL).unwrap();
        let (tell, told) = std::sync::mpsc::channel();
        let mut coder = Coder::start(maker, SMALL, move |t| {
            let _ = tell.send(matches!(t, Told::Picture(_)));
        })
        .unwrap();
        assert!(coder.put(&bricks(SMALL, 0), 0, true).unwrap());
        drop(coder);
        assert_eq!(told.into_iter().filter(|picture| *picture).count(), 1);
    }
}

#[test]
fn a_card_that_works_by_events_passes_too() {
    let Some((api, transform)) = card(How::Well) else { return };
    assert!(trial_of(api, transform, true, SMALL, LONG).unwrap().keys);
}

#[test]
fn a_bad_card_is_not_trusted() {
    let Some((api, wrong)) = card(How::Wrong) else { return };
    let why = trial_of(api, wrong, true, SMALL, LONG).unwrap_err();
    assert!(why.contains("came back different"), "{why}");
    let why = trial_of(api, card(How::Breaks).unwrap().1, true, SMALL, LONG).unwrap_err();
    assert!(why.contains("it told of an error"), "{why}");
    let why = trial_of(api, card(How::Shuffles).unwrap().1, true, SMALL, LONG).unwrap_err();
    assert!(why.contains("out of their order"), "{why}");
    let start = Instant::now();
    let why = trial_of(api, card(How::Silent).unwrap().1, true, SMALL, Duration::from_secs(2)).unwrap_err();
    assert!(why.contains("does not finish"), "{why}");
    assert!(start.elapsed() < Duration::from_secs(8));
}

#[test]
fn pictures_come_out_with_the_time_they_were_put_in() {
    let Some((api, transform)) = own() else { return };
    let (tell, told) = std::sync::mpsc::channel();
    let mut coder = Coder::with(api, transform, false, SMALL, move |t| drop(tell.send(t))).unwrap();
    let step = SMALL.step();
    let picture = bricks(SMALL, 0);
    // The game stood still between the third picture and the fourth.
    let times = [0, 1, 2, 40, 41, 43].map(|i| i * step);
    for at in times {
        while !coder.put(&picture, at, at == 40 * step).unwrap() {
            std::thread::sleep(Duration::from_millis(1));
        }
    }
    drop(coder);
    let mut got = Vec::new();
    for told in told {
        match told {
            Told::Settings(config) => {
                assert!(got.is_empty());
                let n = u16::from_be_bytes([config[6], config[7]]) as usize;
                let stream = [&[0, 0, 1][..], &config[8..8 + n], &[0, 0, 1, 0x68, 1]].concat();
                assert_eq!(Settings::find(&stream).unwrap().size(), Some((640, 368)));
            }
            Told::Picture(p) => got.push((p.at, p.key)),
            Told::Failed(e) => panic!("{e}"),
            Told::Done => break,
        }
    }
    assert_eq!(got.iter().map(|p| p.0).collect::<Vec<_>>(), times);
    assert_eq!(got.iter().filter(|p| p.1).map(|p| p.0).collect::<Vec<_>>(), [0, 40 * step]);
}

/// Where a click is heard after sound was compressed and read again.
#[test]
fn sound_keeps_its_place() {
    let Ok(mut aac) = Aac::new() else { return };
    const CLICK: usize = 1024 * 7 + 300;
    let mut packets = Vec::new();
    for n in 0..20 {
        let mut points = vec![0i16; POINTS * 2];
        for (i, p) in points.iter_mut().enumerate() {
            let at = n * POINTS + i / 2;
            if (CLICK..CLICK + 64).contains(&at) {
                *p = if (at - CLICK) / 8 % 2 == 0 { 20_000 } else { -20_000 };
            }
        }
        packets.extend(aac.put(&points).unwrap());
    }
    assert!(packets.len() >= 18, "{}", packets.len());
    let api = api().unwrap();
    let all = api.list(MFT_CATEGORY_AUDIO_DECODER, MFT_ENUM_FLAG_SYNCMFT, Some((MFMediaType_Audio, MFAudioFormat_AAC)), None);
    let heard = unsafe {
        let transform: IMFTransform = all.first().unwrap().ActivateObject().unwrap();
        let kind = api.kind(&MFMediaType_Audio, &MFAudioFormat_AAC).unwrap();
        kind.SetUINT32(&MF_MT_AUDIO_SAMPLES_PER_SECOND, RATE).unwrap();
        kind.SetUINT32(&MF_MT_AUDIO_NUM_CHANNELS, 2).unwrap();
        kind.SetBlob(&MF_MT_USER_DATA, &[&[0u8; 12][..], &AAC].concat()).unwrap();
        transform.SetInputType(0, &kind, 0).unwrap();
        for i in 0.. {
            let kind = transform.GetOutputAvailableType(0, i).unwrap();
            if kind.GetGUID(&MF_MT_SUBTYPE).unwrap() == MFAudioFormat_PCM {
                transform.SetOutputType(0, &kind, 0).unwrap();
                break;
            }
        }
        let mut heard = Vec::new();
        for data in &packets {
            let (sample, buffer) = (api.sample().unwrap(), api.buffer(data.len()).unwrap());
            let mut to = std::ptr::null_mut();
            buffer.Lock(&mut to, None, None).unwrap();
            std::ptr::copy_nonoverlapping(data.as_ptr(), to, data.len());
            buffer.Unlock().unwrap();
            buffer.SetCurrentLength(data.len() as u32).unwrap();
            sample.AddBuffer(&buffer).unwrap();
            transform.ProcessInput(0, &sample, 0).unwrap();
            while let Some(out) = output(api, &transform, Some(1 << 16)).unwrap() {
                heard.extend(bytes(&out).unwrap().chunks_exact(4).map(|p| i16::from_le_bytes([p[0], p[1]])));
            }
        }
        heard
    };
    let real = heard.iter().position(|v| v.unsigned_abs() > 6_000).unwrap();
    assert!(real.abs_diff(CLICK) < 40, "the click of {CLICK} is heard at {real}");
}
