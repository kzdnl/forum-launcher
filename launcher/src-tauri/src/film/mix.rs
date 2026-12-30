//! The sound of a film. The game and the microphone come by lines of their own, each with the
//! clock of its device; here they are laid on one line of time without gaps, cut into packets
//! of 1024 points and put together. When there is a microphone, a film has the two of them
//! together, for every player, and each alone, for the editor.
//!
//! Places are points of sound from the opening of the camera, 48,000 a second.

use std::collections::VecDeque;

/// Left and right.
pub type Point = [i16; 2];

/// Points of one packet.
pub const BLOCK: usize = 1024;
/// A device's clock may be off by so much before anything is done.
const SLACK: i64 = 240;
/// More than this is no slow clock but a hole.
const HOLE: i64 = 2400;
/// Sound that has not come after so long is taken for silence.
pub const LATE: i64 = 14_400;

/// One line of sound.
#[derive(Default)]
struct Lane {
    points: VecDeque<Point>,
    /// The place of the first point that waits.
    from: i64,
}

impl Lane {
    fn end(&self) -> i64 {
        self.from + self.points.len() as i64
    }

    /// Takes points whose first was heard at this place.
    fn hear(&mut self, at: i64, points: impl ExactSizeIterator<Item = Point>) {
        let off = at - self.end();
        if off > HOLE {
            self.silence(at);
        }
        // What was heard before the line begins, or twice, is left out.
        let skip = if off < -HOLE { (-off) as usize } else { 0 };
        let mut step = 0;
        for p in points.skip(skip) {
            step += 1;
            // A clock that runs a little slow or fast is put right by a point at a time: nobody hears it.
            if step % SLACK == 0 && (SLACK..=HOLE).contains(&off.abs()) {
                if off < 0 {
                    continue;
                }
                self.points.push_back(p);
            }
            self.points.push_back(p);
        }
    }

    fn silence(&mut self, until: i64) {
        while self.end() < until {
            self.points.push_back([0; 2]);
        }
    }

    fn take(&mut self) -> Vec<Point> {
        self.from += BLOCK as i64;
        self.points.drain(..BLOCK).collect()
    }
}

/// Makes room above the loudest: two loud sounds together would crackle.
fn soft(v: i32) -> i16 {
    const KNEE: i32 = 24_000;
    let over = v.abs() - KNEE;
    if over <= 0 {
        return v as i16;
    }
    let room = (32_767 - KNEE) as i64;
    let y = KNEE + (room * over as i64 / (room + over as i64)) as i32;
    (y * v.signum()) as i16
}

#[derive(Default)]
pub struct Mixer {
    game: Lane,
    voice: Option<Lane>,
    /// How loud the voice is in the sound for all, 1 as it is.
    gain: f32,
    /// The voice is off for a while: its track goes on in silence.
    quiet: bool,
    peak: i16,
}

impl Mixer {
    pub fn new(voice: bool, gain: f32) -> Self {
        Self { voice: voice.then(Lane::default), gain, ..Self::default() }
    }

    /// The tracks a film gets: together, the game, the voice; or the game alone.
    pub fn tracks(&self) -> usize {
        if self.voice.is_some() { 3 } else { 1 }
    }

    pub fn game(&mut self, at: i64, points: &[i16]) {
        self.game.hear(at, points.chunks_exact(2).map(|p| [p[0], p[1]]));
    }

    pub fn voice(&mut self, at: i64, points: &[i16]) {
        let Some(voice) = &mut self.voice else { return };
        let quiet = self.quiet;
        self.peak = points.iter().map(|p| p.saturating_abs()).max().unwrap_or(0).max(self.peak);
        voice.hear(at, points.chunks_exact(2).map(|p| if quiet { [0; 2] } else { [p[0], p[1]] }));
    }

    pub fn quiet(&mut self, on: bool) {
        self.quiet = on;
    }

    /// How loud the voice has been since the last question, up to 1.
    pub fn peak(&mut self) -> f32 {
        std::mem::take(&mut self.peak) as f32 / 32_767.
    }

    /// The packets that are ready at this moment, for each track one.
    pub fn take(&mut self, now: i64) -> Option<Vec<Vec<Point>>> {
        let until = self.game.from + BLOCK as i64;
        let late = now - LATE >= until;
        for lane in std::iter::once(&mut self.game).chain(&mut self.voice) {
            if lane.end() < until {
                if !late {
                    return None;
                }
                lane.silence(until);
            }
        }
        let game = self.game.take();
        let Some(voice) = self.voice.as_mut().map(Lane::take) else { return Some(vec![game]) };
        let both = game.iter().zip(&voice).map(|(g, v)| [0, 1].map(|i| soft(g[i] as i32 + (v[i] as f32 * self.gain) as i32))).collect();
        Some(vec![both, game, voice])
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tone(n: usize, v: i16) -> Vec<i16> {
        vec![v; n * 2]
    }

    #[test]
    fn a_game_alone_gives_one_track() {
        let mut m = Mixer::new(false, 1.);
        assert_eq!(m.tracks(), 1);
        for i in 0..5 {
            m.game(i * 480, &tone(480, 7));
        }
        let first = m.take(2400).unwrap();
        assert_eq!((first.len(), first[0].len(), first[0][0]), (1, BLOCK, [7, 7]));
        assert!(m.take(2400).is_some());
        assert!(m.take(2400).is_none());
        // Without a voice there is nobody to be heard.
        m.voice(0, &tone(10, 9));
        assert_eq!(m.peak(), 0.);
    }

    #[test]
    fn a_hole_is_silence_of_its_length() {
        let mut m = Mixer::new(false, 1.);
        m.game(0, &tone(480, 5));
        m.game(10_000, &tone(480, 6));
        let all: Vec<Point> = std::iter::from_fn(|| m.take(10_480)).flat_map(|t| t[0].clone()).collect();
        assert_eq!(all[479], [5, 5]);
        assert!(all[480..10_000].iter().all(|p| *p == [0, 0]));
        assert!(all[10_000..].iter().all(|p| *p == [6, 6]));
        assert_eq!(m.game.end(), 10_480);
        // Nothing comes at all: the time goes on in silence, late but without a stop.
        let mut n = 0;
        while m.take(48_000).is_some() {
            n += 1;
        }
        assert!((48_000 - LATE - (all.len() + n * BLOCK) as i64).unsigned_abs() < BLOCK as u64);
    }

    #[test]
    fn what_was_heard_already_is_left_out() {
        let mut m = Mixer::new(false, 1.);
        // The device began before the camera.
        m.game(-4800, &tone(4800, 1));
        assert_eq!(m.game.end(), 0);
        m.game(0, &tone(4800, 2));
        m.game(0, &tone(4800, 3));
        assert_eq!(m.game.end(), 4800);
        assert!(m.game.points.iter().all(|p| *p == [2, 2]));
    }

    #[test]
    fn a_clock_that_runs_wrong_is_put_right() {
        for rate in [0.9995, 1.0005] {
            let mut m = Mixer::new(false, 1.);
            // Ten minutes in packets of 480 points, whose device counts a little slow or fast.
            for i in 0..60_000 {
                m.game((i as f64 * 480. * rate) as i64, &tone(480, 1));
                while m.take(i64::MIN / 2).is_some() {}
            }
            let should = (60_000. * 480. * rate) as i64;
            assert!((m.game.end() - should).abs() < 800, "{} instead of {should}", m.game.end());
            assert!(m.game.points.iter().all(|p| *p == [1, 1]));
        }
    }

    #[test]
    fn a_voice_has_a_track_of_its_own() {
        let mut m = Mixer::new(true, 2.);
        assert_eq!(m.tracks(), 3);
        m.game(0, &tone(2048, 1000));
        assert!(m.take(2048).is_none());
        m.voice(0, &tone(1024, 300));
        let t = m.take(2048).unwrap();
        assert_eq!((t[0][5], t[1][5], t[2][5]), ([1600; 2], [1000; 2], [300; 2]));
        assert!((m.peak() - 300. / 32_767.).abs() < 1e-6);
        assert_eq!(m.peak(), 0.);
        // It is switched off for a while, and the film goes on.
        m.quiet(true);
        m.voice(1024, &tone(1024, 300));
        let t = m.take(2048).unwrap();
        assert_eq!((t[0][5], t[2][5]), ([1000; 2], [0; 2]));
    }

    #[test]
    fn two_loud_sounds_do_not_crackle() {
        assert_eq!((soft(100), soft(-24_000)), (100, -24_000));
        let mut last = 0;
        for v in (0..65_000).step_by(100) {
            let s = soft(v) as i32;
            assert!(s >= last && s <= 32_767);
            assert_eq!(soft(-v) as i32, -s);
            last = s;
        }
        assert!(last > 31_000);
    }
}
