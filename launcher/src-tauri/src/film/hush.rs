//! Takes the noise out of a voice with RNNoise, a small network that has learned what voices are
//! like: fans, keys and streets go, words stay. It runs here, so no voice leaves the computer.
use nnnoiseless::DenoiseState;
use tauri::ipc::{InvokeBody, Request, Response};

use crate::net::{error, Result};

const FRAME: usize = DenoiseState::FRAME_SIZE;

/// One side of a sound, 48 000 numbers a second. The network has to hear a little before it knows
/// the voice, so the page gives more than it asks for: `lead` before and `tail` after.
fn clean(side: &[f32], lead: usize, tail: usize) -> Vec<f32> {
    let mut state = DenoiseState::new();
    let mut out = Vec::with_capacity(side.len() + 2 * FRAME);
    let (mut from, mut to) = ([0f32; FRAME], [0f32; FRAME]);
    // Each frame comes back when the next one is given: one more, empty, brings the last.
    for piece in side.chunks(FRAME).chain([&[][..]]) {
        from.fill(0.);
        from.iter_mut().zip(piece).for_each(|(a, b)| *a = b * 32_768.);
        state.process_frame(&mut to, &from);
        out.extend(to.iter().map(|v| v / 32_768.));
    }
    out.drain(FRAME + side.len() - tail..);
    out.drain(..FRAME + lead);
    out
}

/// The body are the sides of a sound one after another, as numbers of four bytes.
fn answer(body: &[u8], sides: usize, lead: usize, tail: usize) -> Result<Vec<u8>> {
    let all: Vec<f32> = body.chunks_exact(4).map(|b| f32::from_le_bytes(b.try_into().unwrap())).map(|v| if v.is_finite() { v } else { 0. }).collect();
    if !(1..=2).contains(&sides) || all.is_empty() || all.len() % sides != 0 || lead + tail >= all.len() / sides || all.len() > 60 * 48_000 {
        return Err("Непонятный звук".into());
    }
    let halves: Vec<&[f32]> = all.chunks(all.len() / sides).collect();
    let mut out: Vec<Vec<f32>> = vec![clean(halves[0], lead, tail)];
    if sides == 2 {
        // A microphone is most often the same on both sides.
        out.push(if halves[0] == halves[1] { out[0].clone() } else { clean(halves[1], lead, tail) });
    }
    Ok(out.iter().flatten().flat_map(|v| v.to_le_bytes()).collect())
}

#[tauri::command]
pub async fn film_hush(request: Request<'_>) -> Result<Response> {
    let head = |name: &str| request.headers().get(name).and_then(|v| v.to_str().ok()).and_then(|v| v.parse::<usize>().ok()).unwrap_or(0);
    let (sides, lead, tail) = (head("sides"), head("lead"), head("tail"));
    let InvokeBody::Raw(bytes) = request.body() else { return Err("Нет звука".into()) };
    let bytes = bytes.clone();
    tauri::async_runtime::spawn_blocking(move || answer(&bytes, sides, lead, tail).map(Response::new)).await.map_err(error)?
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: usize = 48_000;

    fn loud(x: &[f32]) -> f32 {
        (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt()
    }

    fn noise(n: usize) -> impl Iterator<Item = f32> {
        let mut s = 1u64;
        (0..n).map(move |_| {
            s = s * 16_807 % 2_147_483_647;
            (s as f32 / 1_073_741_824. - 1.) * 0.03
        })
    }

    /// Something like a voice: a buzz of 120 to 150 Hz through the shapes of «а» and «и» in turns.
    fn voice(n: usize) -> Vec<f32> {
        let mut out = vec![0f32; n];
        let mut phase = 0f32;
        let mut shapes = [[0f32; 2]; 3];
        for (i, o) in out.iter_mut().enumerate() {
            let t = i as f32 / RATE as f32;
            phase += (135. + 15. * (t * 5.).sin()) / RATE as f32;
            let buzz = if phase >= 1. { phase -= 1.; 1. } else { 0. };
            let hz = if (t * 2.5) as usize % 2 == 0 { [730., 1_090., 2_440.] } else { [270., 2_290., 3_010.] };
            for (s, hz) in shapes.iter_mut().zip(hz) {
                let r = (-std::f32::consts::PI * 90. / RATE as f32).exp();
                let y = buzz + 2. * r * (std::f32::consts::TAU * hz / RATE as f32).cos() * s[0] - r * r * s[1];
                *s = [y, s[0]];
                *o += y * 0.05;
            }
            *o *= (0.55 + 0.45 * (t * 9.).sin()).max(0.);
        }
        out
    }

    #[test]
    fn noise_goes_and_a_voice_stays_in_its_place() {
        let n = 4 * RATE;
        let (pure, hiss): (Vec<f32>, Vec<f32>) = (voice(n), noise(n).collect());
        let only = clean(&hiss, RATE, 0);
        assert_eq!(only.len(), n - RATE);
        assert!(loud(&only) < loud(&hiss) * 0.12, "{} of {}", loud(&only), loud(&hiss));
        let both: Vec<f32> = pure.iter().zip(&hiss).map(|(a, b)| a + b).collect();
        let (lead, tail) = (RATE, RATE / 10);
        let out = clean(&both, lead, tail);
        let want = &pure[lead..n - tail];
        assert_eq!(out.len(), want.len());
        assert!(loud(&out) > loud(want) * 0.5, "{} of {}", loud(&out), loud(want));
        // It is where it was: any other shift fits worse.
        let fit = |shift: isize| -> f32 { (2_000..out.len() - 2_000).step_by(3).map(|i| out[i] * want[(i as isize + shift) as usize]).sum() };
        let best = (-600..=600).step_by(4).max_by(|a, b| fit(*a).total_cmp(&fit(*b))).unwrap();
        assert!(best.abs() <= 8, "moved by {best}");
    }

    #[test]
    fn a_page_gets_back_as_much_as_it_asked_for() {
        let sound: Vec<u8> = noise(3_000).chain(noise(3_000)).flat_map(f32::to_le_bytes).collect();
        let out = answer(&sound, 2, 500, 700).unwrap();
        assert_eq!(out.len(), 2 * 1_800 * 4);
        assert_eq!(out[..1_800 * 4], out[1_800 * 4..]);
        assert!(answer(&sound, 2, 2_000, 1_000).is_err());
        assert!(answer(&sound, 0, 0, 0).is_err());
        assert!(answer(&[], 1, 0, 0).is_err());
    }
}
