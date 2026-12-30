//! Our own writer of MP4. While the camera runs, the file is a chain of fragments of about a
//! second each, so a film stays whole up to its last second even if the computer loses its
//! power. At the end a complete table of contents is added and the whole chain is declared the
//! data of an ordinary MP4: nothing is copied, and every player and site opens it. OBS does
//! the same and calls it a hybrid MP4.
//!
//! What we know of a film (its marks, the game it was made in) lies in a box of our own at the
//! end. Others pass it by, and it goes along when the file is moved or renamed.

use std::io::{self, Read, Seek, SeekFrom, Write};
use std::sync::Arc;

/// The clock of the film itself; the frames of 24, 25, 30, 50, 60 and 120 a second fall on it exactly.
pub const SCALE: u32 = 90_000;
/// How our own box is told from those of others.
const OURS: [u8; 16] = [0x66, 0x6d, 0x72, 0x75, 0x1d, 0x0c, 0x4b, 0x5e, 0x9a, 0x71, 0x66, 0x69, 0x6c, 0x6d, 0x00, 0x01];
/// From the year 1904, where MP4 begins to count, to 1970.
const EPOCH: u64 = 2_082_844_800;

#[derive(Clone, Debug, PartialEq)]
pub enum Kind {
    /// H.264; config is what stands in the box avcC.
    Video { w: u16, h: u16, config: Vec<u8> },
    /// AAC; config is its AudioSpecificConfig.
    Sound { rate: u32, channels: u16, bits: u32, config: Vec<u8> },
}

#[derive(Clone, Debug, PartialEq)]
pub struct Track {
    pub kind: Kind,
    /// Editors and players show it beside the track.
    pub name: String,
    /// Players take the sound that is on; the others wait for an editor.
    pub on: bool,
    /// Ticks in a second of this track.
    pub scale: u32,
    /// What the film shows of the track begins so many ticks after its first packet: AAC needs
    /// a run-up.
    pub skip: u32,
    /// The track begins so long after the film, in ticks of [`SCALE`].
    pub late: u64,
}

/// One frame of video or 1024 points of sound, compressed. Films and the memory of the last
/// seconds share the bytes.
#[derive(Clone, Debug)]
pub struct Packet {
    pub data: Arc<[u8]>,
    /// When it begins, in ticks of its track.
    pub at: u64,
    pub long: u32,
    /// Everything can be shown from here on without what was before.
    pub key: bool,
}

#[derive(Default)]
struct Boxes(Vec<u8>);

impl Boxes {
    fn put(&mut self, kind: &[u8; 4], fill: impl FnOnce(&mut Self)) {
        let at = self.0.len();
        self.u32(0);
        self.0.extend_from_slice(kind);
        fill(self);
        let size = (self.0.len() - at) as u32;
        self.0[at..at + 4].copy_from_slice(&size.to_be_bytes());
    }

    fn full(&mut self, kind: &[u8; 4], version: u8, flags: u32, fill: impl FnOnce(&mut Self)) {
        self.put(kind, |b| {
            b.u32((version as u32) << 24 | flags);
            fill(b);
        });
    }

    fn u8(&mut self, v: u8) {
        self.0.push(v);
    }

    fn u16(&mut self, v: u16) {
        self.0.extend_from_slice(&v.to_be_bytes());
    }

    fn u32(&mut self, v: u32) {
        self.0.extend_from_slice(&v.to_be_bytes());
    }

    fn u64(&mut self, v: u64) {
        self.0.extend_from_slice(&v.to_be_bytes());
    }

    /// Four bytes in the old version of a box and eight in the new one.
    fn wide(&mut self, version: u8, v: u64) {
        if version == 0 {
            self.u32(v as u32);
        } else {
            self.u64(v);
        }
    }

    fn bytes(&mut self, v: &[u8]) {
        self.0.extend_from_slice(v);
    }

    fn zeros(&mut self, n: usize) {
        self.0.resize(self.0.len() + n, 0);
    }

    fn matrix(&mut self) {
        for v in [0x10000u32, 0, 0, 0, 0x10000, 0, 0, 0, 0x4000_0000] {
            self.u32(v);
        }
    }
}

/// Where the packets of a track lie in the file.
#[derive(Default)]
struct Table {
    /// Size, length and whether it is a key.
    packets: Vec<(u32, u32, bool)>,
    /// The places where packets stand one after another, and how many.
    chunks: Vec<(u64, u32)>,
}

impl Table {
    fn long(&self) -> u64 {
        self.packets.iter().map(|p| p.1 as u64).sum()
    }
}

/// Equal neighbours become one line with their number.
fn runs(all: impl Iterator<Item = u32>) -> Vec<(u32, u32)> {
    let mut out: Vec<(u32, u32)> = Vec::new();
    for v in all {
        match out.last_mut() {
            Some(last) if last.1 == v => last.0 += 1,
            _ => out.push((1, v)),
        }
    }
    out
}

/// Ticks of a track as ticks of the film.
fn film(ticks: u64, scale: u32) -> u64 {
    (ticks as u128 * SCALE as u128 / scale as u128) as u64
}

/// How long the film shows a track.
fn shown(track: &Track, table: &Table) -> u64 {
    film(table.long().saturating_sub(track.skip as u64), track.scale)
}

/// The table of contents. Without tables it is the beginning of a chain of fragments.
fn contents(tracks: &[Track], tables: Option<&[Table]>, made: u64) -> Vec<u8> {
    let made = made + EPOCH;
    let whole = tables.map_or(0, |all| tracks.iter().zip(all).map(|(t, table)| t.late + shown(t, table)).max().unwrap_or(0));
    let version = |v: u64| (v > u32::MAX as u64 || made > u32::MAX as u64) as u8;
    let mut b = Boxes::default();
    b.put(b"moov", |b| {
        let v = version(whole);
        b.full(b"mvhd", v, 0, |b| {
            b.wide(v, made);
            b.wide(v, made);
            b.u32(SCALE);
            b.wide(v, whole);
            b.u32(0x10000);
            b.u16(0x100);
            b.zeros(10);
            b.matrix();
            b.zeros(24);
            b.u32(tracks.len() as u32 + 1);
        });
        for (i, track) in tracks.iter().enumerate() {
            let table = tables.map(|t| &t[i]);
            let long = table.map_or(0, |t| shown(track, t));
            b.put(b"trak", |b| trak(b, i as u32 + 1, track, table, long, made, version(track.late + long)));
        }
        if tables.is_none() {
            b.put(b"mvex", |b| {
                for (i, track) in tracks.iter().enumerate() {
                    b.full(b"trex", 0, 0, |b| {
                        b.u32(i as u32 + 1);
                        b.u32(1);
                        b.u32(0);
                        b.u32(0);
                        b.u32(if matches!(track.kind, Kind::Sound { .. }) { KEY } else { NOT_KEY });
                    });
                }
            });
        }
    });
    b.0
}

fn trak(b: &mut Boxes, id: u32, track: &Track, table: Option<&Table>, long: u64, made: u64, v: u8) {
    let sound = matches!(track.kind, Kind::Sound { .. });
    b.full(b"tkhd", v, if track.on { 7 } else { 2 }, |b| {
        b.wide(v, made);
        b.wide(v, made);
        b.u32(id);
        b.u32(0);
        b.wide(v, track.late + long);
        b.zeros(8);
        b.u16(0);
        b.u16(sound as u16);
        b.u16(if sound { 0x100 } else { 0 });
        b.u16(0);
        b.matrix();
        let (w, h) = if let Kind::Video { w, h, .. } = track.kind { (w, h) } else { (0, 0) };
        b.u32((w as u32) << 16);
        b.u32((h as u32) << 16);
    });
    if track.skip > 0 || track.late > 0 {
        b.put(b"edts", |b| {
            b.full(b"elst", 1, 0, |b| {
                b.u32(1 + (track.late > 0) as u32);
                if track.late > 0 {
                    b.u64(track.late);
                    b.u64(u64::MAX);
                    b.u32(0x10000);
                }
                b.u64(long);
                b.u64(track.skip as u64);
                b.u32(0x10000);
            });
        });
    }
    b.put(b"mdia", |b| {
        let long = table.map_or(0, Table::long);
        let v = v.max((long > u32::MAX as u64) as u8);
        b.full(b"mdhd", v, 0, |b| {
            b.wide(v, made);
            b.wide(v, made);
            b.u32(track.scale);
            b.wide(v, long);
            // The language is not told: «und».
            b.u16(0x55c4);
            b.u16(0);
        });
        b.full(b"hdlr", 0, 0, |b| {
            b.u32(0);
            b.bytes(if sound { b"soun" } else { b"vide" });
            b.zeros(12);
            b.bytes(track.name.as_bytes());
            b.u8(0);
        });
        b.put(b"minf", |b| {
            if sound {
                b.full(b"smhd", 0, 0, |b| b.u32(0));
            } else {
                b.full(b"vmhd", 0, 1, |b| b.zeros(8));
            }
            b.put(b"dinf", |b| {
                b.full(b"dref", 0, 0, |b| {
                    b.u32(1);
                    b.full(b"url ", 0, 1, |_| {});
                });
            });
            b.put(b"stbl", |b| stbl(b, track, table.unwrap_or(&Table::default())));
        });
    });
}

fn stbl(b: &mut Boxes, track: &Track, table: &Table) {
    b.full(b"stsd", 0, 0, |b| {
        b.u32(1);
        match &track.kind {
            Kind::Video { w, h, config } => b.put(b"avc1", |b| {
                b.zeros(6);
                b.u16(1);
                b.zeros(16);
                b.u16(*w);
                b.u16(*h);
                b.u32(0x48_0000);
                b.u32(0x48_0000);
                b.u32(0);
                b.u16(1);
                b.zeros(32);
                b.u16(24);
                b.u16(0xffff);
                b.put(b"avcC", |b| b.bytes(config));
                // The colours of HD television, dark and light within its narrow bounds.
                b.put(b"colr", |b| {
                    b.bytes(b"nclx");
                    b.u16(1);
                    b.u16(1);
                    b.u16(1);
                    b.u8(0);
                });
                b.put(b"pasp", |b| {
                    b.u32(1);
                    b.u32(1);
                });
            }),
            Kind::Sound { rate, channels, bits, config } => b.put(b"mp4a", |b| {
                b.zeros(6);
                b.u16(1);
                b.zeros(8);
                b.u16(*channels);
                b.u16(16);
                b.u32(0);
                b.u32(rate << 16);
                b.full(b"esds", 0, 0, |b| {
                    let n = config.len() as u8;
                    b.bytes(&[3, 23 + n, 0, 0, 0]);
                    b.bytes(&[4, 15 + n, 0x40, 0x15, 0, 0, 0]);
                    b.u32(*bits);
                    b.u32(*bits);
                    b.bytes(&[5, n]);
                    b.bytes(config);
                    b.bytes(&[6, 1, 2]);
                });
            }),
        }
    });
    b.full(b"stts", 0, 0, |b| {
        let all = runs(table.packets.iter().map(|p| p.1));
        b.u32(all.len() as u32);
        for (n, long) in all {
            b.u32(n);
            b.u32(long);
        }
    });
    if table.packets.iter().any(|p| !p.2) {
        b.full(b"stss", 0, 0, |b| {
            let keys: Vec<u32> = (1..).zip(&table.packets).filter(|(_, p)| p.2).map(|(i, _)| i).collect();
            b.u32(keys.len() as u32);
            keys.into_iter().for_each(|k| b.u32(k));
        });
    }
    b.full(b"stsc", 0, 0, |b| {
        let mut first = 1;
        let all = runs(table.chunks.iter().map(|c| c.1));
        b.u32(all.len() as u32);
        for (n, packets) in all {
            b.u32(first);
            b.u32(packets);
            b.u32(1);
            first += n;
        }
    });
    b.full(b"stsz", 0, 0, |b| {
        b.u32(0);
        b.u32(table.packets.len() as u32);
        table.packets.iter().for_each(|p| b.u32(p.0));
    });
    let far = table.chunks.iter().any(|c| c.0 > u32::MAX as u64);
    b.full(if far { b"co64" } else { b"stco" }, 0, 0, |b| {
        b.u32(table.chunks.len() as u32);
        table.chunks.iter().for_each(|c| if far { b.u64(c.0) } else { b.u32(c.0 as u32) });
    });
}

fn head() -> Vec<u8> {
    let mut b = Boxes::default();
    b.put(b"ftyp", |b| {
        b.bytes(b"isom");
        b.u32(0x200);
        b.bytes(b"isomiso5iso6avc1mp41");
    });
    b.0
}

/// Our own box with what we know of the film.
fn note(text: &[u8]) -> Vec<u8> {
    let mut b = Boxes::default();
    b.put(b"uuid", |b| {
        b.bytes(&OURS);
        b.bytes(text);
    });
    b.0
}

const KEY: u32 = 0x0200_0000;
const NOT_KEY: u32 = 0x0101_0000;

/// A film that is being recorded.
pub struct Writer<W: Write + Seek> {
    out: W,
    /// The bytes written so far, and where the room for the last word is.
    at: u64,
    room: u64,
    tracks: Vec<Track>,
    tables: Vec<Table>,
    made: u64,
    turn: u32,
}

impl<W: Write + Seek> Writer<W> {
    /// Made is the time of the beginning in seconds from 1970.
    pub fn begin(mut out: W, tracks: Vec<Track>, made: u64) -> io::Result<Self> {
        let mut b = Boxes(head());
        let room = b.0.len() as u64;
        b.put(b"free", |b| b.zeros(8));
        b.bytes(&contents(&tracks, None, made));
        out.write_all(&b.0)?;
        let tables = tracks.iter().map(|_| Table::default()).collect();
        Ok(Self { out, at: b.0.len() as u64, room, tracks, tables, made, turn: 0 })
    }

    /// Adds about a second: the packets of every track in their order, which go on where those
    /// of the last fragment ended.
    pub fn fragment(&mut self, all: &[Vec<Packet>]) -> io::Result<()> {
        if all.iter().all(Vec::is_empty) {
            return Ok(());
        }
        self.turn += 1;
        let mut b = Boxes::default();
        let mut offsets = Vec::new();
        b.put(b"moof", |b| {
            b.full(b"mfhd", 0, 0, |b| b.u32(self.turn));
            for (i, packets) in all.iter().enumerate().filter(|(_, p)| !p.is_empty()) {
                let video = matches!(self.tracks[i].kind, Kind::Video { .. });
                b.put(b"traf", |b| {
                    b.full(b"tfhd", 0, 0x2_0000, |b| b.u32(i as u32 + 1));
                    b.full(b"tfdt", 1, 0, |b| b.u64(self.tables[i].long()));
                    b.full(b"trun", 0, if video { 0x701 } else { 0x301 }, |b| {
                        b.u32(packets.len() as u32);
                        offsets.push((b.0.len(), packets.iter().map(|p| p.data.len()).sum::<usize>()));
                        b.u32(0);
                        for p in packets {
                            b.u32(p.long);
                            b.u32(p.data.len() as u32);
                            if video {
                                b.u32(if p.key { KEY } else { NOT_KEY });
                            }
                        }
                    });
                });
            }
        });
        let mut from = b.0.len() + 8;
        for (place, bytes) in &offsets {
            b.0[*place..*place + 4].copy_from_slice(&(from as u32).to_be_bytes());
            from += bytes;
        }
        b.u32((from - b.0.len()) as u32);
        b.bytes(b"mdat");
        self.out.write_all(&b.0)?;
        self.at += b.0.len() as u64;
        for (packets, table) in all.iter().zip(&mut self.tables).filter(|(p, _)| !p.is_empty()) {
            table.chunks.push((self.at, packets.len() as u32));
            for p in packets {
                self.out.write_all(&p.data)?;
                self.at += p.data.len() as u64;
                table.packets.push((p.data.len() as u32, p.long, p.key));
            }
        }
        self.out.flush()
    }

    /// Puts down what is known by now; it is read again if the film is never closed.
    pub fn note(&mut self, text: &[u8]) -> io::Result<()> {
        let b = note(text);
        self.out.write_all(&b)?;
        self.at += b.len() as u64;
        Ok(())
    }

    /// Closes the film. The last word is written last: until then the file is still the chain.
    pub fn finish(mut self, text: &[u8]) -> io::Result<W> {
        let end = self.at;
        self.out.write_all(&contents(&self.tracks, Some(&self.tables), self.made))?;
        self.out.write_all(&note(text))?;
        self.out.flush()?;
        self.out.seek(SeekFrom::Start(self.room))?;
        let mut b = Boxes::default();
        b.u32(1);
        b.bytes(b"mdat");
        b.u64(end - self.room);
        self.out.write_all(&b.0)?;
        self.out.flush()?;
        Ok(self.out)
    }
}

/// Writes a film whose packets are all here, with its table of contents first.
pub fn whole(mut out: impl Write, tracks: &[Track], all: &[Vec<Packet>], made: u64, text: &[u8]) -> io::Result<()> {
    let bytes: u64 = all.iter().flatten().map(|p| p.data.len() as u64).sum();
    // The memory of the last seconds never holds so much; longer films are written as they come.
    if bytes > 0xf000_0000 {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    // Every track by turns, half a second each: a player never has to look far.
    let mut parts: Vec<(usize, std::ops::Range<usize>)> = Vec::new();
    let mut next = vec![0; all.len()];
    let mut until = SCALE as u64 / 2;
    while next.iter().zip(all).any(|(n, p)| *n < p.len()) {
        for (i, packets) in all.iter().enumerate() {
            let first = packets.first().map_or(0, |p| p.at);
            let from = next[i];
            while next[i] < packets.len() && film(packets[next[i]].at - first, tracks[i].scale) < until {
                next[i] += 1;
            }
            if next[i] > from {
                parts.push((i, from..next[i]));
            }
        }
        until += SCALE as u64 / 2;
    }
    let mut tables: Vec<Table> = all.iter().map(|packets| Table { packets: packets.iter().map(|p| (p.data.len() as u32, p.long, p.key)).collect(), chunks: Vec::new() }).collect();
    let place = |tables: &mut Vec<Table>, mut at: u64| {
        tables.iter_mut().for_each(|t| t.chunks.clear());
        for (i, range) in &parts {
            tables[*i].chunks.push((at, range.len() as u32));
            at += all[*i][range.clone()].iter().map(|p| p.data.len() as u64).sum::<u64>();
        }
    };
    let (head, note) = (head(), note(text));
    // The size of the table does not depend on the places that stand in it.
    place(&mut tables, 0);
    let front = head.len() + contents(tracks, Some(&tables), made).len() + note.len() + 8;
    place(&mut tables, front as u64);
    let mut b = Boxes(head);
    b.bytes(&contents(tracks, Some(&tables), made));
    b.bytes(&note);
    b.u32(bytes as u32 + 8);
    b.bytes(b"mdat");
    out.write_all(&b.0)?;
    for (i, range) in parts {
        for p in &all[i][range] {
            out.write_all(&p.data)?;
        }
    }
    out.flush()
}

/// What a file says of itself, ours or not.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Look {
    pub seconds: f64,
    pub w: u32,
    pub h: u32,
    /// How many tracks of sound there are.
    pub sounds: u32,
    /// Seconds from 1970, or 0.
    pub made: u64,
    /// What we wrote down about it.
    pub note: Option<Vec<u8>>,
}

fn number(b: &[u8], at: usize, n: usize) -> u64 {
    b.get(at..at + n).map_or(0, |b| b.iter().fold(0, |v, x| v << 8 | *x as u64))
}

/// The boxes that stand in a piece of a file one after another: their names and what is in them.
fn inside(b: &[u8]) -> impl Iterator<Item = (&[u8], &[u8])> {
    let mut at = 0;
    std::iter::from_fn(move || {
        let size = number(b, at, 4) as usize;
        let all = b.get(at..at + size.max(8))?;
        at += size.max(8);
        Some((&all[4..8], &all[8..]))
    })
}

/// Reads what stands beside the pictures and the sound; the file may be of any size. None when it is no MP4.
pub fn look(mut file: impl Read + Seek) -> io::Result<Option<Look>> {
    /// A table of contents of some hours is far below it.
    const MOST: u64 = 96 << 20;
    let end = file.seek(SeekFrom::End(0))?;
    let (mut at, mut look, mut known, mut chain) = (0, Look::default(), false, 0u64);
    while at + 8 <= end {
        file.seek(SeekFrom::Start(at))?;
        let mut b = [0; 16];
        let got = (end - at).min(16) as usize;
        file.read_exact(&mut b[..got])?;
        let kind: [u8; 4] = b[4..8].try_into().unwrap_or_default();
        let (size, front) = match number(&b, 0, 4) {
            0 => (end - at, 8),
            1 => (number(&b, 8, 8), 16),
            n => (n, 8),
        };
        if at == 0 && &kind != b"ftyp" {
            return Ok(None);
        }
        if size < front || size > end - at && &kind != b"mdat" {
            break;
        }
        if matches!(&kind, b"moov" | b"moof" | b"uuid") && size - front <= MOST {
            file.seek(SeekFrom::Start(at + front))?;
            let mut b = vec![0; (size - front) as usize];
            file.read_exact(&mut b)?;
            match &kind {
                b"moov" => {
                    known = true;
                    contents_of(&b, &mut look);
                }
                b"moof" => chain = chain.max(fragment_of(&b)),
                _ if b.starts_with(&OURS) => look.note = Some(b[16..].to_vec()),
                _ => {}
            }
        }
        at = at.saturating_add(size);
    }
    // A film that was never closed: the fragments of its picture tell how long it is.
    if look.seconds == 0. {
        look.seconds = chain as f64 / SCALE as f64;
    }
    Ok(known.then_some(look))
}

fn contents_of(b: &[u8], look: &mut Look) {
    look.sounds = 0;
    for (kind, b) in inside(b) {
        match kind {
            b"mvhd" => {
                let wide = b.first() == Some(&1);
                let (made, scale, long) = if wide { (number(b, 4, 8), number(b, 20, 4), number(b, 24, 8)) } else { (number(b, 4, 4), number(b, 12, 4), number(b, 16, 4)) };
                look.made = made.saturating_sub(EPOCH);
                look.seconds = if scale > 0 { long as f64 / scale as f64 } else { 0. };
            }
            b"trak" => {
                let (mut size, mut sound) = ((0, 0), false);
                for (kind, b) in inside(b) {
                    match kind {
                        b"tkhd" => {
                            let at = if b.first() == Some(&1) { 88 } else { 76 };
                            size = (number(b, at, 2) as u32, number(b, at + 4, 2) as u32);
                            // A telephone that was held upright writes its pictures lying and says how to turn them.
                            if number(b, at - 36, 4) == 0 && number(b, at - 32, 4) != 0 {
                                size = (size.1, size.0);
                            }
                        }
                        b"mdia" => sound = inside(b).any(|(kind, b)| kind == b"hdlr" && b.get(8..12) == Some(b"soun")),
                        _ => {}
                    }
                }
                if sound {
                    look.sounds += 1;
                } else if size.0 > 0 && look.w == 0 {
                    (look.w, look.h) = size;
                }
            }
            _ => {}
        }
    }
}

/// Where the first track of a fragment ends.
fn fragment_of(b: &[u8]) -> u64 {
    let Some((_, b)) = inside(b).find(|(kind, _)| *kind == b"traf") else { return 0 };
    let (mut at, mut long) = (0, 0);
    for (kind, b) in inside(b) {
        match kind {
            b"tfdt" => at = if b.first() == Some(&1) { number(b, 4, 8) } else { number(b, 4, 4) },
            b"trun" if number(b, 1, 3) == 0x701 => long = (0..number(b, 4, 4) as usize).map(|i| number(b, 12 + i * 12, 4)).sum(),
            _ => {}
        }
    }
    at + long
}

#[cfg(test)]
fn into(b: &[u8], way: &[&[u8]]) -> Vec<u8> {
    way.iter().fold(b.to_vec(), |b, name| inside(&b).find(|(kind, _)| kind == name).unwrap().1.to_vec())
}

/// The table of contents of each track of a closed film.
#[cfg(test)]
fn tables(file: &[u8]) -> Vec<Vec<u8>> {
    // The boxes of the file itself: the data may be longer than four bytes can tell.
    let (mut at, mut moov) = (0, &[][..]);
    while at < file.len() {
        let size = if number(file, at, 4) == 1 { number(file, at + 8, 8) } else { number(file, at, 4) } as usize;
        if &file[at + 4..at + 8] == b"moov" {
            moov = &file[at + 8..at + size];
        }
        at += size;
    }
    inside(moov).filter(|(kind, _)| *kind == b"trak").map(|(_, b)| into(b, &[b"mdia", b"minf", b"stbl"])).collect()
}

/// How long each packet of each track is, in ticks of the track.
#[cfg(test)]
pub fn lengths(file: &[u8]) -> Vec<Vec<u64>> {
    let one = |stbl: &Vec<u8>| {
        let stts = into(stbl, &[b"stts"]);
        (0..number(&stts, 4, 4) as usize).flat_map(|i| std::iter::repeat_n(number(&stts, 12 + i * 8, 4), number(&stts, 8 + i * 8, 4) as usize)).collect()
    };
    tables(file).iter().map(one).collect()
}

/// Finds every packet of a closed film by its table of contents.
#[cfg(test)]
pub fn packets(file: &[u8]) -> Vec<Vec<Vec<u8>>> {
    tables(file)
        .iter()
        .map(|stbl| {
            let (stsc, stsz, stco) = (into(stbl, &[b"stsc"]), into(stbl, &[b"stsz"]), into(stbl, &[b"stco"]));
            let steps: Vec<(u64, u64)> = (0..number(&stsc, 4, 4) as usize).map(|i| (number(&stsc, 8 + i * 12, 4), number(&stsc, 12 + i * 12, 4))).collect();
            let mut out = Vec::new();
            for chunk in 0..number(&stco, 4, 4) as usize {
                let mut at = number(&stco, 8 + chunk * 4, 4) as usize;
                for _ in 0..steps.iter().rev().find(|s| s.0 <= chunk as u64 + 1).unwrap().1 {
                    let size = number(&stsz, 12 + out.len() * 4, 4) as usize;
                    out.push(file[at..at + size].to_vec());
                    at += size;
                }
            }
            assert_eq!(out.len() as u64, number(&stsz, 8, 4));
            out
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    fn tracks() -> Vec<Track> {
        vec![
            Track { kind: Kind::Video { w: 1280, h: 720, config: vec![1, 77, 0, 42, 0xff, 0xe1, 0, 2, 0x67, 1, 1, 0, 1, 0x68] }, name: "Видео".into(), on: true, scale: SCALE, skip: 0, late: 0 },
            Track { kind: Kind::Sound { rate: 48_000, channels: 2, bits: 160_000, config: vec![0x11, 0x90] }, name: "Игра".into(), on: true, scale: 48_000, skip: 1024, late: 0 },
        ]
    }

    /// So many seconds of thirty pictures each, a key every second, and the sound beside them.
    fn made(from: u64, seconds: u64) -> Vec<Vec<Packet>> {
        let video = (from * 30..(from + seconds) * 30).map(|i| Packet { data: vec![i as u8; 100 + i as usize % 7].into(), at: i * 3000, long: 3000, key: i % 30 == 0 }).collect();
        let sound = (from * 48_000 / 1024..(from + seconds) * 48_000 / 1024).map(|i| Packet { data: vec![i as u8; 40].into(), at: i * 1024, long: 1024, key: true }).collect();
        vec![video, sound]
    }

    fn data(all: &[Vec<Packet>]) -> Vec<Vec<Vec<u8>>> {
        all.iter().map(|t| t.iter().map(|p| p.data.to_vec()).collect()).collect()
    }

    #[test]
    fn a_film_is_whole_at_any_moment() {
        let mut film = Writer::begin(Cursor::new(Vec::new()), tracks(), 1_800_000_000).unwrap();
        for second in 0..4 {
            film.fragment(&made(second, 1)).unwrap();
        }
        film.note(br#"{"marks":1}"#).unwrap();
        // The computer goes out here: the chain alone tells its length and what was noted.
        let broken = film.out.get_ref().clone();
        let look = look(Cursor::new(&broken)).unwrap().unwrap();
        assert_eq!((look.seconds, look.w, look.h, look.sounds, look.made), (4., 1280, 720, 1, 1_800_000_000));
        assert_eq!(look.note.as_deref(), Some(&br#"{"marks":1}"#[..]));

        let whole = film.finish(br#"{"marks":2}"#).unwrap().into_inner();
        let look = super::look(Cursor::new(&whole)).unwrap().unwrap();
        assert!((look.seconds - 4.).abs() < 0.03, "{}", look.seconds);
        assert_eq!((look.w, look.h, look.sounds, look.made), (1280, 720, 1, 1_800_000_000));
        assert_eq!(look.note.as_deref(), Some(&br#"{"marks":2}"#[..]));
        // Of the chain only one box of data is left.
        let kinds: Vec<String> = {
            let (mut at, mut out) = (0, Vec::new());
            while at < whole.len() {
                let size = if number(&whole, at, 4) == 1 { number(&whole, at + 8, 8) } else { number(&whole, at, 4) };
                out.push(String::from_utf8_lossy(&whole[at + 4..at + 8]).into());
                at += size as usize;
            }
            out
        };
        assert_eq!(kinds, ["ftyp", "mdat", "moov", "uuid"]);
        let mut all = made(0, 0);
        for second in 0..4 {
            made(second, 1).into_iter().zip(&mut all).for_each(|(p, all)| all.extend(p));
        }
        assert_eq!(packets(&whole), data(&all));
    }

    #[test]
    fn a_moment_is_written_at_once() {
        let all = made(3, 5);
        let mut out = Vec::new();
        whole(&mut out, &tracks(), &all, 1_800_000_000, b"{}").unwrap();
        let kinds: Vec<&[u8]> = inside(&out).map(|(kind, _)| kind).collect();
        assert_eq!(kinds, [&b"ftyp"[..], b"moov", b"uuid", b"mdat"]);
        assert_eq!(packets(&out), data(&all));
        let look = look(Cursor::new(&out)).unwrap().unwrap();
        assert!((look.seconds - 5.).abs() < 0.03, "{}", look.seconds);
    }

    #[test]
    fn a_track_may_begin_late() {
        let mut tracks = tracks();
        tracks[1].late = SCALE as u64 * 2;
        let all = vec![made(0, 5).remove(0), made(0, 3).remove(1)];
        let mut out = Vec::new();
        whole(&mut out, &tracks, &all, 0, b"").unwrap();
        let look = look(Cursor::new(&out)).unwrap().unwrap();
        assert!((look.seconds - 5.).abs() < 0.03, "{}", look.seconds);
        assert_eq!(look.note.as_deref(), Some(&b""[..]));
    }

    #[test]
    fn other_files_are_passed_by() {
        assert_eq!(look(Cursor::new(b"")).unwrap(), None);
        assert_eq!(look(Cursor::new(b"GIF89a, a picture and no film at all")).unwrap(), None);
        let mut out = Vec::new();
        whole(&mut out, &tracks(), &made(0, 1), 0, b"").unwrap();
        // A file that is cut off anywhere is no reason to stop.
        for n in (0..out.len()).step_by(7) {
            let _ = look(Cursor::new(&out[..n]));
        }
    }
}
