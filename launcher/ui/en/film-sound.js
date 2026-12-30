// Made of ../film-sound.js by "go run ./cmd/words launcher": change that file, not this one.
// The sound of a film: every track of every part at its place, with its own loudness, speed and
// fades, put together into one. The editor plays what it makes and the finished file gets the
// very same samples. All of it is plain arithmetic on 48 000 numbers a second and side.
(() => {
  'use strict';
  const core = (typeof window === 'object' && window.cutCore) || module.require('./cut-core.js');
  const RATE = 48000, BLOCK = 96000, TICKS = core.T / RATE;
  // A stretch of silence nobody has to keep.
  const SILENCE = [new Float32Array(BLOCK), new Float32Array(BLOCK)];

  // ---- One track of a file -------------------------------------------------------------------------

  /** Any rate becomes ours: each new sample is made of the 32 around it. `at` is where the first one lies among the old ones. */
  function resample(from, rate, at, n) {
    const out = new Float32Array(n), step = rate / RATE, cut = Math.min(1, 1 / step) * 0.95, half = Math.ceil(16 / Math.min(1, 1 / step));
    for (let i = 0; i < n; i++) {
      const place = at + i * step, mid = Math.floor(place);
      let sum = 0, all = 0;
      for (let j = Math.max(0, mid - half + 1), end = Math.min(from.length - 1, mid + half); j <= end; j++) {
        const x = place - j, a = Math.PI * x * cut, w = 0.5 + 0.5 * Math.cos(Math.PI * x / half), h = (Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a) * w;
        sum += from[j] * h;
        all += h;
      }
      out[i] = all > 0.1 ? sum / all : 0;
    }
    return out;
  }

  /** The samples of a track, two seconds at a time: those last asked for stay at hand. */
  class Pcm {
    // `read` gives both sides of the k-th block; `long` is how many samples there are in all.
    constructor(read, long) {
      Object.assign(this, { read, long, blocks: new Map(), peaks: new Map() });
    }
    block(k) {
      if (k < 0 || k * BLOCK >= this.long) return { data: SILENCE };
      let b = this.blocks.get(k);
      if (b) {
        // The one used last is thrown out last.
        this.blocks.delete(k);
        this.blocks.set(k, b);
        return b;
      }
      b = { data: null };
      b.ready = this.read(k).then(data => {
        b.data = data;
        if (!this.peaks.has(k)) this.peaks.set(k, tops(data));
      }).catch(err => {
        // It may be asked for again, but it does not hold the film up.
        this.blocks.delete(k);
        b.data = SILENCE;
        this.fault = err;
      });
      this.blocks.set(k, b);
      if (this.blocks.size > 24) this.blocks.delete(this.blocks.keys().next().value);
      return b;
    }
    /** Copies n samples from the a-th on; those beyond the edges are silent. In a sound that goes round there are no edges. */
    async take(a, n, round = false) {
      const out = [new Float32Array(n), new Float32Array(n)], jobs = [];
      for (let i = 0; i < n;) {
        const at = round ? ((a + i) % this.long + this.long) % this.long : a + i;
        const k = Math.floor(at / BLOCK), off = at - k * BLOCK, many = Math.min(n - i, BLOCK - off, round ? this.long - at : Infinity), to = i;
        if (at >= -BLOCK && at < this.long) {
          const b = this.block(k), copy = () => b.data.forEach((side, c) => out[c].set(side.subarray(off, off + many), to));
          if (b.data) copy();
          else jobs.push(b.ready.then(copy));
        }
        i += many;
      }
      if (jobs.length) await Promise.all(jobs);
      return out;
    }
  }
  const PEAK = 960;
  // How loud each fiftieth of a second is at most, from 0 to 255.
  function tops([l, r]) {
    const out = new Uint8Array(BLOCK / PEAK);
    for (let i = 0; i < out.length; i++) {
      let top = 0;
      for (let j = i * PEAK, end = j + PEAK; j < end; j++) top = Math.max(top, Math.abs(l[j]), Math.abs(r[j]));
      out[i] = Math.min(255, Math.round(Math.sqrt(top) * 255));
    }
    return out;
  }

  // ---- A sound at another speed ---------------------------------------------------------------------

  const GRAIN = 1920, HOP = GRAIN / 2, SEEK = 480;
  const HANN = Float32Array.from({ length: GRAIN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / GRAIN));
  /**
   * Plays faster or slower without another pitch: short pieces are laid over each other, each where it
   * fits best to what the one before it would have gone on with (WSOLA).
   */
  class Stretch {
    constructor(pcm, where, round) {
      Object.assign(this, { pcm, where, round, tail: [new Float32Array(HOP), new Float32Array(HOP)], left: null, last: null });
    }
    // The next HOP samples; `at` is their place in the part, in samples.
    async hop(at) {
      const want = Math.round(this.where(at)), near = this.last === null ? 0 : SEEK;
      const wide = await this.pcm.take(want - near, GRAIN + 2 * near, this.round);
      let shift = near;
      if (near) {
        // What would have come next, against each place around the wanted one: roughly first, then exactly.
        const next = await this.pcm.take(this.last + HOP, HOP, this.round), mono = (s, i) => s[0][i] + s[1][i];
        let best = -Infinity;
        const look = (from, to, step, by) => {
          for (let s = from; s <= to; s += step) {
            let sum = 0, power = 1e-6;
            for (let i = 0; i < HOP; i += by) {
              const v = mono(wide, s + i);
              sum += v * mono(next, i);
              power += v * v;
            }
            const score = sum / Math.sqrt(power);
            if (score > best) [best, shift] = [score, s];
          }
        };
        look(0, 2 * near, 12, 12);
        const mid = shift;
        best = -Infinity;
        look(Math.max(0, mid - 12), Math.min(2 * near, mid + 12), 1, 6);
      }
      this.last = want - near + shift;
      return this.tail.map((tail, c) => {
        const out = new Float32Array(HOP), side = wide[c];
        for (let i = 0; i < HOP; i++) {
          out[i] = tail[i] + side[shift + i] * HANN[i];
          tail[i] = side[shift + HOP + i] * HANN[HOP + i];
        }
        return out;
      });
    }
    async take(at, n) {
      const out = [new Float32Array(n), new Float32Array(n)];
      if (this.at !== at) {
        // Another place: the first half of its first piece comes from what lies right before it.
        this.last = null;
        const from = Math.round(this.where(at));
        const lead = await this.pcm.take(from, HOP, this.round);
        this.tail = lead.map(side => side.map((v, i) => v * HANN[HOP + i]));
        this.left = null;
        this.made = at;
      }
      for (let i = 0; i < n;) {
        if (!this.left?.[0].length) {
          this.left = await this.hop(this.made);
          this.made += HOP;
        }
        const many = Math.min(n - i, this.left[0].length);
        this.left.forEach((side, c) => out[c].set(side.subarray(0, many), i));
        this.left = this.left.map(side => side.subarray(many));
        i += many;
      }
      this.at = at + n;
      return out;
    }
  }

  // ---- All of them together -------------------------------------------------------------------------

  const sine = x => Math.sin(Math.min(1, Math.max(0, x)) * Math.PI / 2);
  const STEP = 64, AHEAD = 240, TOP = 0.89;

  /** Everything that is heard in a film, from some moment on. `pcm(part, track, clean)` gives a track. */
  class Mix {
    constructor(plan, pcm, { from = 0, gain = 1 } = {}) {
      this.pcm = pcm;
      this.gain = gain;
      this.at = Math.round(from / TICKS);
      this.lines = core.sounds(plan).map(item => this.line(item, plan));
      this.duck = 0;
      // What the limiter has seen already, and how far it holds the sound down.
      this.next_ = null;
      this.hold = null;
      this.low = 1;
    }
    line(item, plan) {
      const { part, track } = item, s = part.sound || {}, clean = item.voice && (s.hush ?? 0.8) > 0 ? s.hush ?? 0.8 : 0;
      const usual = !part.pace || part.pace === 1, begin = item.at / TICKS;
      const where = at => core.source(part, (at - begin) * TICKS) / TICKS, round = !!part.loop;
      const line = {
        item, begin, from: Math.round(item.from / TICKS), to: Math.round(item.to / TICKS), level: item.voice && s.level !== false ? { env: 0, gain: 1 } : null,
        // Music and the game step back while somebody speaks.
        duck: item.voice ? 0 : s.duck ?? (plan.duck ?? 0.6) * (part.kind === 'sound' ? 1 : 0.6),
      };
      const make = pcm => {
        if (usual && !part.back) return (at, n) => pcm.take(Math.round(where(at)), n, round);
        if (part.back || s.pitch) return (at, n) => this.slide(pcm, where, at, n, round);
        const stretch = new Stretch(pcm, where, round);
        return (at, n) => stretch.take(at, n);
      };
      const raw = clean < 1 ? make(this.pcm(part, track, false)) : null, quiet = clean > 0 ? make(this.pcm(part, track, true)) : null;
      line.take = async (at, n) => {
        const [a, b] = await Promise.all([raw?.(at, n), quiet?.(at, n)]);
        if (a && b) a.forEach((side, c) => side.forEach((v, i) => { side[i] = v * (1 - clean) + b[c][i] * clean; }));
        return a || b;
      };
      return line;
    }
    // Sound that is simply played at another speed, as a record is: its pitch goes with it.
    async slide(pcm, where, at, n, round) {
      const marks = [];
      for (let i = 0; i <= n + STEP; i += STEP) marks.push(where(at + i));
      const low = Math.floor(Math.min(...marks)) - 2, high = Math.ceil(Math.max(...marks)) + 3, src = await pcm.take(low, high - low, round);
      return src.map(side => {
        const out = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const k = Math.floor(i / STEP), p = marks[k] + (marks[k + 1] - marks[k]) * (i % STEP) / STEP - low, j = Math.floor(p), f = p - j;
          const a = side[j - 1] || 0, b = side[j] || 0, c = side[j + 1] || 0, d = side[j + 2] || 0;
          out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
        }
        return out;
      });
    }
    // How loud a line is at a place, without what comes of the others.
    loud(line, at) {
      const { item } = line, i = item, t = at * TICKS;
      let g = i.gain * core.value(i.part, 'gain', t - i.at, 1);
      if (i.fadeIn) g *= sine((t - i.from) / i.fadeIn);
      if (i.fadeOut) g *= sine((i.to - t) / i.fadeOut);
      if (i.cut) g *= sine((i.to - t) / i.cut);
      return g;
    }
    async mix(at, n) {
      const out = [new Float32Array(n), new Float32Array(n)], here = this.lines.filter(l => l.from < at + n && l.to > at);
      const taken = await Promise.all(here.map(async l => {
        const a = Math.max(at, l.from), b = Math.min(at + n, l.to);
        return { l, off: a - at, sound: await l.take(a, b - a), n: b - a };
      }));
      const steps = Math.ceil(n / STEP), held = new Float32Array(steps + 1);
      // Voices first: how loud they are says how far the rest steps back.
      const add = ({ l, off, sound, n: many }) => {
        let g = this.loud(l, at + off) * (l.duck ? 1 - l.duck * held[Math.floor(off / STEP)] : 1);
        for (let i = 0; i < many;) {
          const end = Math.min(many, i + STEP), k = Math.min(steps, Math.ceil((off + end) / STEP));
          let to = this.loud(l, at + off + end) * (l.duck ? 1 - l.duck * held[k] : 1), level = 1, was = 1;
          if (l.level) {
            let sum = 0;
            for (let j = i; j < end; j++) sum += sound[0][j] ** 2 + sound[1][j] ** 2;
            const rms = Math.sqrt(sum / (end - i) / 2);
            l.level.env += (rms - l.level.env) * (rms > l.level.env ? 0.35 : 0.012);
            // Words are brought to one loudness; a silence stays one.
            const wish = l.level.env > 0.004 ? Math.min(5, Math.max(0.35, 0.13 / l.level.env)) : 1;
            was = l.level.gain;
            l.level.gain += (wish - l.level.gain) * (wish < l.level.gain ? 0.08 : 0.004);
            level = l.level.gain;
          }
          for (let j = i; j < end; j++) {
            const f = (j - i) / (end - i), v = (g + (to - g) * f) * (was + (level - was) * f);
            out[0][off + j] += sound[0][j] * v;
            out[1][off + j] += sound[1][j] * v;
          }
          g = to;
          i = end;
        }
      };
      taken.filter(t => t.l.item.voice).forEach(add);
      held[0] = this.duck;
      for (let k = 0; k < steps; k++) {
        let top = 0;
        for (let i = k * STEP, end = Math.min(n, i + STEP); i < end; i++) top = Math.max(top, Math.abs(out[0][i]), Math.abs(out[1][i]));
        const speaks = top > 0.02 ? 1 : 0;
        this.duck += (speaks - this.duck) * (speaks ? 0.02 : 0.0022);
        held[k + 1] = this.duck;
      }
      taken.filter(t => !t.l.item.voice).forEach(add);
      return out;
    }
    /** The next n samples of the finished sound. It never gets louder than a file may be: a peak is seen coming and the sound goes down before it. */
    async next(n) {
      const start = this.at + (this.next_ ? AHEAD : 0), fresh = await this.mix(start, n + (this.next_ ? 0 : AHEAD));
      const all = this.next_ ? this.next_.map((side, c) => { const x = new Float32Array(n + AHEAD); x.set(side); x.set(fresh[c], AHEAD); return x; }) : fresh;
      this.next_ = all.map(side => side.slice(n));
      this.at += n;
      const [l, r] = all, want = new Float32Array(n + AHEAD);
      for (let i = 0; i < n + AHEAD; i++) want[i] = Math.min(1, TOP / Math.max(TOP, Math.abs(l[i]) * this.gain, Math.abs(r[i]) * this.gain));
      // The least that is wanted within the next five milliseconds, found from behind in one walk.
      const least = new Float32Array(n), queue = [];
      for (let i = n + AHEAD - 1; i >= 0; i--) {
        while (queue.length && want[queue.at(-1)] >= want[i]) queue.pop();
        queue.push(i);
        while (queue[0] > i + AHEAD) queue.shift();
        if (i < n) least[i] = want[queue[0]];
      }
      // A film may begin loud: then the sound is held down from its first sample on.
      if (!this.hold) this.hold = new Float32Array(AHEAD).fill(this.low = least[0]);
      let sum = 0;
      for (const v of this.hold) sum += v;
      const hold = new Float32Array(AHEAD + n);
      hold.set(this.hold);
      const out = [new Float32Array(n), new Float32Array(n)];
      for (let i = 0; i < n; i++) {
        this.low = Math.min(least[i], this.low + (1 - this.low) * 0.0002);
        hold[AHEAD + i] = this.low;
        sum += this.low - hold[i];
        const g = Math.min(this.gain, this.gain * sum / AHEAD);
        out[0][i] = Math.min(1, Math.max(-1, l[i] * g));
        out[1][i] = Math.min(1, Math.max(-1, r[i] * g));
      }
      this.hold = hold.slice(n);
      return out;
    }
  }

  // ---- How loud it is ------------------------------------------------------------------------------

  /** Loudness as platforms measure it: ITU-R BS.1770, with both of its gates. */
  class Meter {
    constructor() {
      this.state = [0, 1].map(() => new Float64Array(4));
      this.parts = [];
      this.sum = 0;
      this.n = 0;
      this.peak = 0;
    }
    add(sound) {
      const n = sound[0].length;
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 2; c++) {
          const s = this.state[c], x = sound[c][i];
          if (x > this.peak) this.peak = x;
          else if (-x > this.peak) this.peak = -x;
          const a = x + 1.69065929318241 * s[0] - 0.73248077421585 * s[1], y = 1.53512485958697 * a - 2.69169618940638 * s[0] + 1.19839281085285 * s[1];
          s[1] = s[0];
          s[0] = a;
          const b = y + 1.99004745483398 * s[2] - 0.99007225036621 * s[3], z = b - 2 * s[2] + s[3];
          s[3] = s[2];
          s[2] = b;
          this.sum += z * z;
        }
        if (++this.n === 4800) {
          this.parts.push(this.sum / 4800);
          this.sum = this.n = 0;
        }
      }
    }
    /** In LUFS; null when there is nothing to hear. */
    get loudness() {
      const all = [];
      for (let i = 3; i < this.parts.length; i++) all.push((this.parts[i] + this.parts[i - 1] + this.parts[i - 2] + this.parts[i - 3]) / 4);
      const mean = list => list.reduce((a, b) => a + b, 0) / list.length, db = p => -0.691 + 10 * Math.log10(p);
      const heard = all.filter(p => p > 0 && db(p) > -70);
      if (!heard.length) return null;
      const gate = db(mean(heard)) - 10;
      return db(mean(heard.filter(p => db(p) > gate)));
    }
  }

  // ---- Sounds made here ----------------------------------------------------------------------------
  //
  // Short ones for passages and stickers. They are ours, so any film may have them, and they take no
  // place in the launcher: each is a rule and is made when it is first asked for.

  function noises(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 1073741824 - 1;
  }
  // Lets through what is around a pitch; q says how narrow.
  function band() {
    let l = 0, b = 0;
    return (x, hz, q) => {
      const f = 2 * Math.sin(Math.PI * Math.min(hz, RATE / 7) / RATE);
      l += f * b;
      const h = x - l - q * b;
      b += f * h;
      return b;
    };
  }
  const TAU = Math.PI * 2, fall = (t, k) => Math.exp(-t * k);
  const tone = () => { let p = 0; return hz => Math.sin(p += TAU * hz / RATE); };
  const MADE = {
    whoosh: ['Whistle', 0.5, () => { const n = noises(11), f = band(); return t => f(n(), 300 + 3800 * Math.sin(Math.PI * t / 0.5) ** 2, 0.5) * Math.sin(Math.PI * t / 0.5) ** 2 * 0.5; }],
    boom: ['Strike', 1.6, () => { const a = tone(), n = noises(5), f = band(); return t => (a(38 + 90 * fall(t, 16)) * fall(t, 2.6) + f(n(), 500 * fall(t, 6) + 60, 0.9) * fall(t, 9) * 0.6) * Math.min(1, t * 800) * 0.95; }],
    hit: ['Clap', 0.35, () => { const a = tone(), n = noises(23), f = band(); return t => (f(n(), 1800, 0.8) * fall(t, 26) * 0.75 + a(170 + 240 * fall(t, 60)) * fall(t, 20) * 0.6) * Math.min(1, t * 2000); }],
    pop: ['Pop', 0.16, () => { const a = tone(); return t => a(420 + 900 * Math.min(1, t * 12)) * fall(t, 28) * Math.min(1, t * 900) * 0.7; }],
    ding: ['Ring', 1.5, () => { const a = [1, 2.76, 5.4, 8.9].map(() => tone()); return t => a.reduce((s, w, i) => s + w(1175 * [1, 2.76, 5.4, 8.9][i]) * fall(t, 3 + i * 3.5) / (i * 1.6 + 1), 0) * Math.min(1, t * 1500) * 0.32; }],
    level: ['Reward', 1.3, () => { const a = [523, 659, 784, 1047, 1319].map(hz => [tone(), tone(), hz]); return t => a.reduce((s, [w, v, hz], i) => { const d = t - i * 0.075; return d < 0 ? s : s + (w(hz) + 0.35 * v(hz * 2)) * fall(d, 4.5) * Math.min(1, d * 600); }, 0) * 0.2; }],
    coin: ['Coin', 0.6, () => { const a = tone(), b = tone(); return t => (t < 0.07 ? Math.sign(a(988)) : Math.sign(b(1319)) * fall(t - 0.07, 7)) * 0.17; }],
    click: ['Click', 0.06, () => { const n = noises(3), f = band(); return t => f(n(), 2600, 0.6) * fall(t, 120) * 1.1; }],
    riser: ['Rise', 2, () => { const n = noises(17), f = band(), a = tone(); return t => (f(n(), 200 + 5200 * (t / 2) ** 2, 0.4) * 0.45 + a(110 * 2 ** (t * 1.5)) * 0.12) * (t / 2) ** 2 * Math.min(1, (2 - t) * 60); }],
    drop: ['Drop', 1.2, () => { const a = tone(), b = tone(); return t => (a(620 * fall(t, 3.4) + 36) + 0.3 * b(1240 * fall(t, 3.4) + 72)) * Math.min(1, t * 200) * fall(t, 1.6) * 0.6; }],
    glitch: ['Glitch', 0.45, () => { const n = noises(41); let v = 0, k = 0, hz = 400; const a = tone(); return t => { if (k-- <= 0) { k = 900 + Math.abs(n()) * 2600; hz = 120 + Math.abs(n()) * 2400; v = n(); } return (v > 0 ? Math.sign(a(hz)) : n()) * 0.2 * Math.min(1, (0.45 - t) * 50); }; }],
    heart: ['Heart', 1, () => { const a = tone(); return t => a(52) * (fall(t, 11) * Math.min(1, t * 90) + (t > 0.26 ? fall(t - 0.26, 9) * Math.min(1, (t - 0.26) * 90) * 0.8 : 0)) * 0.95; }],
    portal: ['Portal', 2, () => { const a = tone(), b = tone(), n = noises(9), f = band(); return t => { const e = Math.sin(Math.PI * t / 2); return (a(96 + 22 * Math.sin(t * 9)) * 0.35 + b(143 + 30 * Math.sin(t * 7 + 1)) * 0.25 + f(n(), 500 + 300 * Math.sin(t * 5), 0.15) * 0.25) * e * e; }; }],
    tick: ['Ticking', 1, () => { const n = noises(29), f = band(); return t => { const d = t % 0.5; return f(n(), t < 0.5 ? 3400 : 2700, 0.12) * fall(d, 110) * 0.9; }; }],
  };
  /** The samples of a sound made here. */
  function made(name) {
    const of = MADE[name];
    if (!of) throw Error('There is no such sound');
    const n = Math.round(of[1] * RATE), wave = of[2](), one = new Float32Array(n);
    let top = 0;
    for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(one[i] = wave(i / RATE) * Math.min(1, (n - i) / 480)));
    // All of them are as loud as each other at their loudest.
    for (let i = 0; i < n; i++) one[i] *= 0.8 / top;
    return new Pcm(async k => {
      const side = new Float32Array(BLOCK);
      side.set(one.subarray(k * BLOCK, (k + 1) * BLOCK));
      return [side, side];
    }, n);
  }

  /** A sound made here as a source of a plan. */
  const mediaOf = name => ({ from: 'made', file: name, kind: 'sound', title: MADE[name][0], long: core.ticks(MADE[name][1]), w: 0, h: 0, fps: 0, sounds: [{}], marks: [] });

  const sound = { RATE, BLOCK, TICKS, PEAK, SILENCE, Pcm, Stretch, Mix, Meter, MADE, made, mediaOf, resample, tops };
  if (typeof module === 'object') module.exports = sound;
  else window.filmSound = sound;
})();
