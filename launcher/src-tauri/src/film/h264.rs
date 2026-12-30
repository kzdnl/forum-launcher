//! The little that has to be known of H.264: an encoder gives a stream with marks between its
//! pieces, an MP4 wants the length before each piece and the settings of the stream apart.

/// The kinds of pieces we care for.
const IDR: u8 = 5;
const SPS: u8 = 7;
const PPS: u8 = 8;
const LIMIT: u8 = 9;
const FILLER: u8 = 12;

/// The pieces between the marks 00 00 01, without the marks.
pub fn pieces(stream: &[u8]) -> Vec<&[u8]> {
    let (mut out, mut from, mut i) = (Vec::new(), None, 0);
    while i + 3 <= stream.len() {
        if stream[i..i + 3] == [0, 0, 1] {
            if let Some(from) = from {
                out.push(&stream[from..i]);
            }
            i += 3;
            from = Some(i);
        } else {
            i += 1;
        }
    }
    if let Some(from) = from {
        out.push(&stream[from..]);
    }
    // A mark may have a zero more before it, and a piece never ends with one.
    out.into_iter().map(|p| &p[..p.iter().rposition(|b| *b != 0).map_or(0, |i| i + 1)]).filter(|p| !p.is_empty()).collect()
}

fn kind(piece: &[u8]) -> u8 {
    piece[0] & 31
}

/// A picture as an MP4 keeps it, and whether it can be shown without those before it. None
/// when there is no picture in the stream.
pub fn packed(stream: &[u8]) -> Option<(Vec<u8>, bool)> {
    let (mut out, mut key, mut any) = (Vec::with_capacity(stream.len() + 8), false, false);
    for piece in pieces(stream) {
        match kind(piece) {
            SPS | PPS | LIMIT | FILLER => continue,
            k => {
                key |= k == IDR;
                any |= (1..=IDR).contains(&k);
            }
        }
        out.extend_from_slice(&(piece.len() as u32).to_be_bytes());
        out.extend_from_slice(piece);
    }
    any.then_some((out, key))
}

/// What a decoder has to know before the first picture.
#[derive(Clone, Debug, PartialEq)]
pub struct Settings {
    sps: Vec<u8>,
    pps: Vec<u8>,
}

impl Settings {
    pub fn find(stream: &[u8]) -> Option<Self> {
        let all = pieces(stream);
        let one = |k: u8| all.iter().find(|p| kind(p) == k).map(|p| p.to_vec());
        Some(Self { sps: one(SPS).filter(|s| s.len() > 4)?, pps: one(PPS)? })
    }

    /// The box avcC of an MP4.
    pub fn config(&self) -> Vec<u8> {
        let mut out = vec![1, self.sps[1], self.sps[2], self.sps[3], 0xff, 0xe1];
        out.extend_from_slice(&(self.sps.len() as u16).to_be_bytes());
        out.extend_from_slice(&self.sps);
        out.push(1);
        out.extend_from_slice(&(self.pps.len() as u16).to_be_bytes());
        out.extend_from_slice(&self.pps);
        if high(self.sps[1]) {
            // Four parts of brightness to one of colour, eight bits each.
            out.extend_from_slice(&[0xfd, 0xf8, 0xf8, 0]);
        }
        out
    }

    /// The size of the pictures the stream holds.
    #[cfg(test)]
    pub fn size(&self) -> Option<(u32, u32)> {
        let mut b = Bits::new(&self.sps[4..]);
        b.ue()?;
        if high(self.sps[1]) {
            if b.ue()? == 3 {
                b.bits(1)?;
            }
            b.ue()?;
            b.ue()?;
            b.bits(1)?;
            if b.bits(1)? == 1 {
                // Tables of its own; no encoder of ours writes them.
                return None;
            }
        }
        b.ue()?;
        match b.ue()? {
            0 => {
                b.ue()?;
            }
            1 => {
                b.bits(1)?;
                b.ue()?;
                b.ue()?;
                for _ in 0..b.ue()? {
                    b.ue()?;
                }
            }
            _ => {}
        }
        b.ue()?;
        b.bits(1)?;
        let (w, h) = (b.ue()? + 1, b.ue()? + 1);
        let whole = b.bits(1)?;
        if whole == 0 {
            b.bits(1)?;
        }
        b.bits(1)?;
        let mut cut = [0; 4];
        if b.bits(1)? == 1 {
            for c in &mut cut {
                *c = b.ue()?;
            }
        }
        let up = 2 - whole;
        Some(((w * 16).checked_sub((cut[0] + cut[1]) * 2)?, (h * 16 * up).checked_sub((cut[2] + cut[3]) * 2 * up)?))
    }
}

fn high(profile: u8) -> bool {
    matches!(profile, 100 | 110 | 122 | 144)
}

/// Reads bit by bit and leaves out the bytes 3 that only keep the marks from appearing.
#[cfg(test)]
struct Bits {
    data: Vec<u8>,
    at: usize,
}

#[cfg(test)]
impl Bits {
    fn new(from: &[u8]) -> Self {
        let mut data = Vec::with_capacity(from.len());
        for (i, b) in from.iter().enumerate() {
            if *b == 3 && i >= 2 && from[i - 2..i] == [0, 0] {
                continue;
            }
            data.push(*b);
        }
        Self { data, at: 0 }
    }

    fn bits(&mut self, n: u32) -> Option<u32> {
        let mut v = 0;
        for _ in 0..n {
            let byte = self.data.get(self.at / 8)?;
            v = v << 1 | (byte >> (7 - self.at % 8) & 1) as u32;
            self.at += 1;
        }
        Some(v)
    }

    /// A number that is the shorter the smaller it is.
    fn ue(&mut self) -> Option<u32> {
        let mut zeros = 0;
        while self.bits(1)? == 0 {
            zeros += 1;
            if zeros > 31 {
                return None;
            }
        }
        Some((1u32 << zeros) - 1 + self.bits(zeros)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The settings of a real stream: 1920 by 1080, profile High, written by x264.
    const FULL: [u8; 25] = [0x67, 0x64, 0x00, 0x28, 0xac, 0xd9, 0x40, 0x78, 0x02, 0x27, 0xe5, 0xc0, 0x44, 0x00, 0x00, 0x03, 0x00, 0x04, 0x00, 0x00, 0x03, 0x00, 0xf0, 0x3c, 0x60];

    #[test]
    fn a_stream_is_cut_into_its_pieces() {
        let stream = [0, 0, 0, 1, 9, 0xf0, 0, 0, 0, 1, 0x67, 1, 2, 3, 4, 0, 0, 1, 0x68, 5, 0, 0, 0, 1, 0x65, 6, 7, 0, 0, 1, 0x65, 8];
        assert_eq!(pieces(&stream), [&[9u8, 0xf0][..], &[0x67, 1, 2, 3, 4], &[0x68, 5], &[0x65, 6, 7], &[0x65, 8]]);
        assert_eq!(packed(&stream), Some((vec![0, 0, 0, 3, 0x65, 6, 7, 0, 0, 0, 2, 0x65, 8], true)));
        assert_eq!(packed(&[0, 0, 1, 0x41, 9]), Some((vec![0, 0, 0, 2, 0x41, 9], false)));
        assert_eq!(packed(&[0, 0, 1, 0x67, 9]), None);
        assert_eq!(packed(&[]), None);
        let settings = Settings::find(&stream).unwrap();
        assert_eq!(settings.config(), [1, 1, 2, 3, 0xff, 0xe1, 0, 5, 0x67, 1, 2, 3, 4, 1, 0, 2, 0x68, 5]);
    }

    #[test]
    fn the_size_is_read_from_the_settings() {
        let settings = Settings { sps: FULL.to_vec(), pps: vec![0x68, 1] };
        assert_eq!(settings.size(), Some((1920, 1080)));
        assert!(settings.config().ends_with(&[0xfd, 0xf8, 0xf8, 0]));
        // Whatever comes, it is no reason to stop.
        for n in 5..FULL.len() {
            Settings { sps: FULL[..n].to_vec(), pps: vec![0x68] }.size();
        }
    }
}
