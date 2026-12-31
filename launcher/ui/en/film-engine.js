// Made of ../film-engine.js by "go run ./cmd/words launcher": change that file, not this one.
// The engine of the editor. It opens the files of a film, shows the film at any moment, plays it
// and makes a file of it. What is seen while editing and what goes into the file is drawn by the
// same lines, so nothing in the finished film comes as a surprise.
(() => {
  'use strict';
  const core = window.cutCore, snd = window.filmSound, draw = window.filmDraw, { Painter, look } = window.filmGL;
  const { T, clamp, value } = core, { RATE, BLOCK, TICKS } = snd;
  const kit = () => window.filmMedia;
  const PAGE = 1 << 20;
  // No picture is kept larger than this: a card of any computer takes it.
  const WIDEST = 4096;
  const byBytes = (b, text, at = 0) => [...text].every((c, i) => b[at + i] === c.charCodeAt(0));
  const isPicture = b => (b[0] === 0x89 && byBytes(b, 'PNG', 1)) || (b[0] === 0xff && b[1] === 0xd8) || byBytes(b, 'GIF8') || byBytes(b, 'BM') || (byBytes(b, 'RIFF') && byBytes(b, 'WEBP', 8)) || byBytes(b, 'ftypavif', 4);
  /** What a source of a plan is called where files are read. */
  const nameOf = m => (m.from === 'film' ? m.file : `${m.from}:${m.file}`);
  const shrunk = (w, h, most) => { const k = Math.min(1, most / Math.max(w, h)); return { resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(h * k)), resizeQuality: 'medium' }; };

  // ---- Files -----------------------------------------------------------------------------------------

  /** One file with pictures, sound or both. */
  class Film {
    constructor(name, read) { Object.assign(this, { name, read, pages: new Map(), audio: [], soft: false }); }
    async page(k) {
      let p = this.pages.get(k);
      if (p) this.pages.delete(k);
      else {
        p = this.read(this.name, k * PAGE, PAGE).then(b => new Uint8Array(b));
        p.catch(() => this.pages.delete(k));
      }
      this.pages.set(k, p);
      if (this.pages.size > 24) this.pages.delete(this.pages.keys().next().value);
      return p;
    }
    async bytes(a, b) {
      const out = new Uint8Array(b - a), all = [];
      for (let k = Math.floor(a / PAGE); k * PAGE < b; k++) all.push(this.page(k).then(p => [k * PAGE, p]));
      for (const [at, p] of await Promise.all(all)) {
        const from = Math.max(a, at), to = Math.min(b, at + p.length);
        if (to < Math.min(b, at + PAGE)) throw Error('The file has changed or is cut short');
        out.set(p.subarray(from - at, to - at), from - a);
      }
      return out;
    }
    async open(size) {
      if (!(size > 0)) throw Error('The file is empty');
      const head = await this.bytes(0, Math.min(size, 32));
      if (isPicture(head)) return this.picture(size);
      const m = kit(), formats = [m.MP4, m.QTFF, m.MATROSKA, m.WEBM, m.MP3, m.WAVE, m.OGG, m.ADTS, m.FLAC];
      const input = this.input = new m.Input({ formats, source: new m.CustomSource({ getSize: () => size, read: (a, b) => this.bytes(a, b), handleUnhandledError: err => { this.fault = err; } }) });
      if (!(await input.canRead())) throw Error('The editor cannot read a file like this');
      const video = await input.getPrimaryVideoTrack();
      for (const track of await input.getAudioTracks()) {
        // One that cannot be read says at least what it is: the player has to know why it is silent.
        this.audio.push(await track.canDecode() ? { rate: await track.getSampleRate(), sink: new m.AudioSampleSink(track), track } : { off: true, codec: await track.getCodec() || '' });
      }
      if (video) {
        if (!(await video.canDecode())) throw Error(`The launcher cannot show this video (${(await video.getCodec() || 'unknown kind').toUpperCase()}). Save it as MP4 with H.264`);
        this.video = video;
        this.packets = new m.EncodedPacketSink(video);
        this.kind = 'film';
        this.w = await video.getDisplayWidth();
        this.h = await video.getDisplayHeight();
        this.long = Math.round(await video.computeDuration() * T);
        this.fps = clamp((await video.computePacketStats(240)).averagePacketRate || 30, 1, 480);
      } else if (this.audio.some(a => !a.off)) {
        this.kind = 'sound';
        const longs = await Promise.all(this.audio.map(a => (a.off ? 0 : a.track.computeDuration())));
        this.long = Math.round(Math.max(...longs.map(Number)) * T);
      } else throw Error('This file has neither a video nor a sound that the launcher can read');
      if (!(this.long > 0)) throw Error('The file is empty');
      return this;
    }
    async picture(size) {
      if (size > 100 << 20) throw Error('The picture is too large');
      let image = await createImageBitmap(new Blob([await this.bytes(0, size)])).catch(() => { throw Error('The picture is damaged'); });
      if (Math.max(image.width, image.height) > WIDEST) {
        const small = await createImageBitmap(image, { ...shrunk(image.width, image.height, WIDEST), resizeQuality: 'high' });
        image.close();
        image = small;
      }
      return Object.assign(this, { kind: 'image', image, w: image.width, h: image.height, long: 0 });
    }
    /** Pictures from the one that is on the screen at a moment. */
    samples(from, to = null) {
      const sink = new (kit().VideoSampleSink)(this.video, this.soft ? { hardwareAcceleration: 'prefer-software' } : undefined);
      return sink.samples(Math.max(0, from / T), to === null ? undefined : to / T);
    }
    /** The last moment before this one where reading may begin. */
    async key(s) {
      const p = await this.packets.getKeyPacket(Math.max(0, s / T), { metadataOnly: true });
      return p ? Math.round(p.timestamp * T) : 0;
    }
    /** Two seconds of a track, as our samples. */
    async sound(track, k) {
      const of = this.audio[track], out = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
      if (!of || of.off) return out;
      const { rate, sink } = of, same = rate === RATE, spare = same ? 0 : Math.ceil(rate / 50), from = k * BLOCK / RATE, first = Math.round(from * rate) - spare;
      const n = same ? BLOCK : Math.ceil(BLOCK / RATE * rate) + 2 * spare, raw = same ? out : [new Float32Array(n), new Float32Array(n)];
      let side = new Float32Array(4096);
      // A decoder needs a little of what lies before to begin right.
      for await (const sample of sink.samples(Math.max(0, first / rate - 0.12), (first + n) / rate)) {
        const at = Math.round(sample.timestamp * rate) - first, many = sample.numberOfFrames, sides = sample.numberOfChannels;
        const a = Math.max(0, -at), b = Math.min(many, n - at);
        if (b > a) {
          if (side.length < many) side = new Float32Array(many);
          for (let c = 0; c < sides; c++) {
            sample.copyTo(side.subarray(0, many), { planeIndex: c, format: 'f32-planar' });
            // More than two loudspeakers: the middle one goes to both sides, those behind to their own.
            const to = sides === 1 || (sides > 2 && c === 2) ? [0, 1] : sides > 3 && c === 3 ? [] : [c % 2], k = c < 2 ? 1 : 0.7;
            for (const t of to) for (let i = a; i < b; i++) raw[t][at + i] += side[i] * k;
          }
        }
        sample.close();
      }
      if (same) return out;
      return raw.map(x => snd.resample(x, rate, from * rate - first, BLOCK));
    }
    close() {
      this.input?.dispose();
      this.image?.close();
      this.pages.clear();
    }
  }

  /** All files a film is made of. `host` reads them: { size(name), read(name, at, long), hush(numbers, sides, lead, tail), face(nick) }. */
  class Sources {
    constructor(host) { Object.assign(this, { host, films: new Map(), tracks: new Map(), stills: new Map(), faces: new Map(), items: new Map(), onSound: null }); }
    open(name) {
      let film = this.films.get(name);
      if (!film) {
        film = (async () => new Film(name, this.host.read).open(await this.host.size(name)))();
        film.then(f => { film.ready = f; }, () => this.films.delete(name));
        this.films.set(name, film);
      }
      return film;
    }
    /** The file of a source when it is open already. */
    now(name) { return this.films.get(name)?.ready || null; }
    /** What a plan has to know of a file. */
    async about(name) {
      const f = await this.open(name);
      return { kind: f.kind, long: f.long, w: f.w || 0, h: f.h || 0, fps: f.fps || 0, sounds: f.audio.map(a => (a.off ? { off: true, codec: a.codec } : {})) };
    }
    /** The sound of a track; `clean` is the same without its noise. */
    pcm(media, track = 0, clean = false) {
      const key = `${nameOf(media)}#${track}${clean ? '#' : ''}`;
      let pcm = this.tracks.get(key);
      if (!pcm) {
        const long = Math.round(media.long / TICKS);
        if (media.from === 'made') pcm = snd.made(media.file);
        else if (clean) {
          const raw = this.pcm(media, track), lead = RATE * 1.5, tail = RATE / 50;
          pcm = new snd.Pcm(async k => {
            const from = k * BLOCK - lead, sides = await raw.take(from, BLOCK + lead + tail), n = sides[0].length, both = new Float32Array(n * 2);
            both.set(sides[0]);
            both.set(sides[1], n);
            const out = new Float32Array(await this.host.hush(both, 2, lead, tail));
            return [out.subarray(0, BLOCK), out.subarray(BLOCK)];
          }, long);
        } else pcm = new snd.Pcm(async k => (await this.open(nameOf(media))).sound(track, k), long);
        this.tracks.set(key, pcm);
      }
      return pcm;
    }
    /** How loud each fiftieth of a second of a block is, or null while nobody knows: then it is read. */
    peaks(media, track, k) {
      const pcm = this.pcm(media, track), known = pcm.peaks.get(k);
      if (!known && k >= 0 && k * BLOCK < pcm.long && !pcm.fault) {
        this.wanted = [...(this.wanted || []).filter(w => w[0] !== pcm || w[1] !== k), [pcm, k]].slice(-60);
        this.listen();
      }
      return known || null;
    }
    // One after another, those asked for last come first: they are the ones on the screen.
    async listen() {
      if (this.listening) return;
      this.listening = true;
      while (this.wanted.length && !this.closed) {
        const [pcm, k] = this.wanted.pop();
        if (pcm.peaks.has(k)) continue;
        await pcm.block(k).ready;
        this.onSound?.();
      }
      this.listening = false;
    }
    /** One picture of a film that stays, no larger than asked. */
    still(name, s, most) {
      const key = `${name}@${Math.round(s)}@${most}`;
      let still = this.stills.get(key);
      if (!still) {
        still = (async () => {
          const film = await this.open(name);
          for await (const sample of film.samples(s)) {
            still.image = await bitmap(sample, most);
            return still.image;
          }
          throw Error('The frame was not found');
        })();
        still.catch(() => this.stills.delete(key));
        this.stills.set(key, still);
        if (this.stills.size > 24) this.stills.delete(this.stills.keys().next().value);
      }
      return still;
    }
    /** The head of a player, or nothing until it is there. */
    face(nick, then) {
      const key = nick.toLowerCase();
      let f = this.faces.get(key);
      if (!f) {
        this.faces.set(key, f = { image: null });
        f.ready = Promise.resolve(this.host.face?.(nick)).then(image => { f.image = image || null; }, () => {});
      }
      if (then && !f.done) f.ready.then(() => { f.done = true; then(); });
      return f;
    }
    /** A picture of an item, made of the launcher's own. */
    item(name) {
      let i = this.items.get(name);
      if (!i) {
        const image = new Image();
        this.items.set(name, i = { image: null });
        i.ready = new Promise(done => {
          image.onload = () => { i.image = image; done(); };
          image.onerror = done;
        });
        image.src = `art/items/${name.replace(/[^a-z_]/g, '')}.png`;
      }
      return i;
    }
    close() {
      this.closed = true;
      for (const f of this.films.values()) f.then(film => film.close(), () => {});
      for (const s of this.stills.values()) s.then(image => image.close(), () => {});
      this.films.clear();
      this.stills.clear();
      this.tracks.clear();
    }
  }

  // A picture of a film that may be kept as long as one likes: those of a decoder are few and are wanted back.
  async function bitmap(sample, most) {
    try {
      const image = plainly(sample);
      return await createImageBitmap(image, Math.max(image.displayWidth || image.width, image.displayHeight || image.height) > most ? shrunk(image.displayWidth || image.width, image.displayHeight || image.height, most) : {});
    } finally {
      sample.close();
    }
  }
  // As it is to be seen: a phone writes its films lying on their side with a note to turn them.
  let turned = null;
  function plainly(sample) {
    if (!sample.rotation && !sample.flip) return sample.toCanvasImageSource();
    turned ||= new OffscreenCanvas(1, 1);
    const w = sample.displayWidth, h = sample.displayHeight;
    if (turned.width !== w || turned.height !== h) Object.assign(turned, { width: w, height: h });
    sample.draw(turned.getContext('2d'), 0, 0, w, h);
    return turned;
  }

  // ---- The pictures one part needs ---------------------------------------------------------------------

  /** Reads forward, a little ahead of what is on the screen, and lets go of what is past. */
  class Reel {
    constructor(film, ahead) { Object.assign(this, { film, ahead, q: [], want: 0, from: 0, end: false, it: null, n: 0, waiting: [], closed: false, fault: null, running: false }); }
    find(s) {
      let i = -1;
      while (i + 1 < this.q.length && this.q[i + 1].at <= s) i++;
      return i;
    }
    // Before its first picture a film shows the first one.
    has(s) {
      const i = this.find(s), n = this.q.length;
      return n > 0 && s >= this.from && (i < n - 1 || this.end);
    }
    aim(s) {
      this.want = s;
      this.go();
    }
    /** Is done when the picture of a moment is there. */
    get(s) {
      this.aim(s);
      return this.has(s) || this.fault || this.closed ? null : new Promise(done => this.waiting.push(done));
    }
    /** The picture of a moment and the one after it; the nearest one while it is on its way. */
    pick(s) {
      this.aim(s);
      const i = Math.max(0, this.find(s));
      return this.q.length ? [this.q[i], this.q[i + 1] || null] : null;
    }
    async go() {
      if (this.running) return;
      this.running = true;
      try {
        while (!this.closed && await this.step()) this.tell();
      } catch (err) {
        await this.stop().catch(() => {});
        if (!this.film.soft && !this.closed) {
          // The video card has given up: the processor does it as well.
          this.film.soft = true;
          this.running = false;
          return this.go();
        }
        this.fault = err;
      }
      this.running = false;
      this.tell();
    }
    tell() {
      if (this.waiting.length && (this.has(this.want) || this.fault || this.closed)) for (const done of this.waiting.splice(0)) done();
    }
    async step() {
      const s = this.want, last = this.q.at(-1);
      let again = !this.it || s < this.from;
      // Far ahead there may be a place to begin anew that is nearer.
      if (!again && last && !this.end && s > last.at + T / 2) again = await this.film.key(s) > last.at;
      if (again) {
        await this.stop();
        this.from = s;
        this.end = false;
        this.it = this.film.samples(s);
      } else if (this.end || (this.has(s) && this.q.length - 1 - this.find(s) >= this.ahead)) return false;
      const { value: sample, done } = await this.it.next();
      if (this.closed) {
        sample?.close();
        return false;
      }
      if (done) this.end = true;
      else this.q.push({ at: Math.round(sample.timestamp * T), image: sample, n: this.n++ });
      const i = this.find(this.want);
      if (i > 0) {
        for (const p of this.q.splice(0, i)) p.image.close();
        this.from = this.q[0].at;
      }
      return true;
    }
    async stop() {
      for (const p of this.q.splice(0)) p.image.close();
      const it = this.it;
      this.it = null;
      await it?.return();
    }
    close() {
      this.closed = true;
      this.stop().catch(() => {});
      this.tell();
    }
  }

  /** Reads backwards: a piece is read forward and kept, and the one before it follows while the first is shown. */
  class Rewind {
    constructor(film, side, room, most) {
      const k = Math.min(1, side / Math.max(film.w, film.h));
      Object.assign(this, { film, side, most: clamp(Math.floor(room / (film.w * film.h * k * k * 4)), 6, most), pieces: [], want: 0, n: 0, waiting: [], closed: false, fault: null, running: false });
    }
    piece(s) { return this.pieces.find(p => s >= p.from && s < p.to); }
    aim(s) {
      this.want = s;
      this.go();
    }
    get(s) {
      this.aim(s);
      return this.piece(s) || this.fault || this.closed ? null : new Promise(done => this.waiting.push(done));
    }
    pick(s) {
      this.aim(s);
      const piece = this.piece(s) || this.pieces.reduce((best, p) => (!best || Math.abs(p.from - s) < Math.abs(best.from - s) ? p : best), null);
      if (!piece) return null;
      let i = 0;
      while (i + 1 < piece.all.length && piece.all[i + 1].at <= s) i++;
      return [piece.all[i], piece.all[i + 1] || null];
    }
    async go() {
      if (this.running) return;
      this.running = true;
      try {
        for (;;) {
          const here = this.piece(this.want);
          const next = !here ? this.want : here.from > 0 && !this.piece(here.from - 1) ? here.from - 1 : null;
          if (next === null || this.closed) break;
          await this.load(next, here);
          this.tell();
        }
      } catch (err) {
        if (!this.film.soft && !this.closed) {
          this.film.soft = true;
          this.running = false;
          return this.go();
        }
        this.fault = err;
      }
      this.running = false;
      this.tell();
    }
    tell() {
      if (this.waiting.length && (this.piece(this.want) || this.fault || this.closed)) for (const done of this.waiting.splice(0)) done();
    }
    async load(s, after) {
      const key = Math.min(s, await this.film.key(s)), all = [];
      let cut = false;
      for await (const sample of this.film.samples(key, s + 1)) {
        const at = Math.round(sample.timestamp * T);
        // Those that are too far before the wanted one come with the next piece.
        if (this.closed || at < s - this.most * 1.3 * T / this.film.fps) {
          sample.close();
          cut = true;
          if (this.closed) break;
          continue;
        }
        all.push({ at, image: await bitmap(sample, this.side), n: this.n++ });
        if (all.length > this.most) {
          all.shift().image.close();
          cut = true;
        }
      }
      if (!all.length || this.closed) {
        for (const p of all) p.image.close();
        if (!this.closed) throw Error('The frames cannot be read');
        return;
      }
      const from = cut ? all[0].at : key <= all[0].at && key > 0 ? Math.min(key, all[0].at) : 0;
      this.pieces.push({ from, to: after ? after.from : s + 1, all });
      // Two are enough: the one that is shown and the one before it.
      while (this.pieces.length > 3) {
        const far = this.pieces.reduce((a, b) => (Math.abs(b.from - this.want) > Math.abs(a.from - this.want) ? b : a));
        this.pieces.splice(this.pieces.indexOf(far), 1);
        for (const p of far.all) p.image.close();
      }
    }
    close() {
      this.closed = true;
      for (const piece of this.pieces.splice(0)) for (const p of piece.all) p.image.close();
      this.tell();
    }
  }

  // ---- How a layer comes, goes and moves ---------------------------------------------------------------

  const ENTERS = {
    fade: 'Fade in', pop: 'Jump out', up: 'Float up', down: 'Sink', left: 'Left', right: 'Right', zoom: 'From afar', drop: 'Fall', turn: 'Turn', type: 'Type itself', blocks: 'From cubes',
  };
  const LOOPS = { bob: 'Hover', swing: 'Sway', pulse: 'Pulse', shake: 'Shake', spin: 'Spin' };
  const out3 = x => 1 - (1 - x) ** 3;
  const bounce = x => {
    const n = 7.5625;
    if (x < 1 / 2.75) return n * x * x;
    if (x < 2 / 2.75) return n * (x -= 1.5 / 2.75) * x + 0.75;
    if (x < 2.5 / 2.75) return n * (x -= 2.25 / 2.75) * x + 0.9375;
    return n * (x -= 2.625 / 2.75) * x + 0.984375;
  };
  /** What its way in, its way out and its own movement add to a layer at a moment. `box` is its place without them, in dots of the film. */
  function motion(part, dt, film, box) {
    const m = { x: 0, y: 0, size: 1, turn: 0, alpha: 1, gone: 0, shown: 1, still: true };
    const go = (how, p) => {
      if (!how?.kind || p >= 1) return;
      const e = out3(p), s = Math.min(film.w, film.h);
      m.still = false;
      switch (how.kind) {
        case 'pop': m.size *= Math.max(0, core.EASES.back(p) * 0.75 + 0.25); m.alpha *= Math.min(1, p * 4); break;
        case 'up': m.y += (1 - e) * s * 0.14; m.alpha *= Math.min(1, p * 2); break;
        case 'down': m.y -= (1 - e) * s * 0.14; m.alpha *= Math.min(1, p * 2); break;
        case 'left': m.x -= (1 - e) * (box.x + box.w / 2); break;
        case 'right': m.x += (1 - e) * (film.w - box.x + box.w / 2); break;
        case 'zoom': m.size *= 1 + (1 - e) * 0.9; m.alpha *= Math.min(1, p * 1.6); break;
        case 'drop': m.y -= (1 - bounce(p)) * (box.y + box.h / 2); break;
        case 'turn': m.turn -= (1 - e) * 35; m.size *= 0.4 + 0.6 * e; m.alpha *= Math.min(1, p * 2.5); break;
        case 'type': m.shown = Math.min(m.shown, p); break;
        case 'blocks': m.gone = Math.max(m.gone, 1 - p); break;
        default: m.alpha *= p;
      }
    };
    if (part.enter) go(part.enter, dt / Math.max(1, part.enter.long));
    if (part.leave) go(part.leave, (part.long - dt) / Math.max(1, part.leave.long));
    if (part.move?.kind) {
      const t = dt / T * (part.move.pace ?? 1), k = part.move.power ?? 1, s = Math.min(film.w, film.h);
      m.still = false;
      switch (part.move.kind) {
        case 'bob': m.y += Math.sin(t * 2.6) * s * 0.014 * k; break;
        case 'swing': m.turn += Math.sin(t * 2.8) * 5 * k; break;
        case 'pulse': m.size *= 1 + (Math.sin(t * 6) * 0.5 + 0.5) * 0.07 * k; break;
        case 'shake': m.x += Math.sin(t * 51) * s * 0.004 * k; m.y += Math.cos(t * 43) * s * 0.004 * k; m.turn += Math.sin(t * 37) * 0.7 * k; break;
        case 'spin': m.turn += t * 90 * k; break;
        default:
      }
    }
    return m;
  }

  // ---- The stage ---------------------------------------------------------------------------------------

  const NONE = [0, 0, 0, 0];
  // Letters come from files of the launcher: nothing is written before they are here.
  let fonts = null;
  const lettersReady = () => (fonts ||= Promise.all(Object.values(draw.FONTS).map(([name, weight]) => document.fonts.load(`${weight} 32px ${name}`, 'Aa1'))).catch(() => {}));

  /** Draws moments of a film onto a canvas. `whole` means a film for the file: every picture at its best. */
  class Stage {
    constructor(canvas, sources, { whole = false } = {}) {
      Object.assign(this, { canvas, sources, whole, painter: new Painter(canvas), reels: new Map(), made: new Map(), boxes: new Map(), turn: 0, w: 2, h: 2, reverse: false, onChange: null });
      this.side = whole ? WIDEST : 1280;
      this.painter.onBack = () => {
        for (const id of this.reels.keys()) this.shut(id);
        this.made.clear();
        this.onChange?.();
      };
    }
    size(w, h) { Object.assign(this, { w: Math.max(2, Math.round(w)), h: Math.max(2, Math.round(h)) }); }
    // Which place of its source a part shows: the middle of a picture's time, so the times of a file, which are rounded, never fall on the wrong side.
    where(plan, part, dt) {
      const half = core.frame(plan) / 2, long = plan.media[part.media]?.long || 0;
      return clamp(part.kind === 'still' ? part.from + half : core.source(part, dt + half), 0, Math.max(0, long - 1));
    }
    reel(plan, part) {
      const name = nameOf(plan.media[part.media]), back = !!part.back !== this.reverse;
      let r = this.reels.get(part.id);
      if (r && (r.name !== name || r.back !== back)) {
        this.shut(part.id);
        r = null;
      }
      if (!r) {
        const film = this.sources.now(name);
        if (!film?.video) return null;
        r = back ? new Rewind(film, this.side, this.whole ? 130e6 : 110e6, this.reverse ? 12 : 90) : new Reel(film, this.whole ? 3 : 4);
        Object.assign(r, { name, back });
        this.reels.set(part.id, r);
      }
      r.used = this.turn;
      return r;
    }
    shut(id) {
      this.reels.get(id)?.close();
      this.reels.delete(id);
    }
    /** Is done when all that is seen at a moment is there. Throws when a source cannot be read. */
    async ready(plan, t) {
      const sc = core.scene(plan, t), parts = [sc.a, sc.b, ...sc.over].filter(Boolean);
      await Promise.all(parts.map(async ({ part, dt }) => {
        const media = plan.media[part.media];
        if (part.kind === 'text' || part.kind === 'card') await lettersReady();
        if (part.kind === 'sticker') await this.sources.item(part.item || '').ready;
        if (part.kind === 'card' && part.face && part.nick) await Promise.race([this.sources.face(part.nick).ready, new Promise(done => setTimeout(done, this.whole ? 8000 : 0))]);
        if (!media || part.kind === 'sound') return;
        await this.sources.open(nameOf(media));
        const s = this.where(plan, part, dt);
        if (part.kind === 'still') await this.sources.still(nameOf(media), s, this.side);
        else if (part.kind === 'film') {
          const r = this.reel(plan, part);
          await r?.get(s);
          if (r?.fault) throw r.fault;
        }
      }));
    }
    /** Gets ready what comes in a little while, so that no cut has to wait. */
    soon(plan, t, long) {
      const of = (part, at) => {
        const media = plan.media[part.media];
        if (!media) return;
        const name = nameOf(media), film = this.sources.now(name);
        if (!film) this.sources.open(name).catch(() => {});
        else if (part.kind === 'still') this.sources.still(name, this.where(plan, part, 0), this.side).catch(() => {});
        else if (part.kind === 'film' && !this.reels.has(part.id)) this.reel(plan, part)?.aim(this.where(plan, part, Math.min(0, t - at)));
      };
      const all = core.layout(plan);
      all.forEach(({ part, at }, i) => {
        const from = at - core.passage(all[i - 1]?.part, part) / 2;
        if (from > t && from < t + long) of(part, from);
      });
      for (const row of plan.rows) if (row.kind === 'over' && !row.off) for (const p of row.parts) if (p.at > t && p.at < t + long) of(p, p.at);
    }
    // A picture made here is kept until something about it changes.
    keep(id, key, make) {
      let m = this.made.get(id);
      if (!m || m.key !== key) this.made.set(id, m = { key, ...make() });
      m.used = this.turn;
      return m;
    }
    /** The picture of a part: a texture and how large it is, in dots of the film when `fixed`. */
    picture(plan, part, dt, size, shown) {
      const g = this.painter, z = this.w / plan.w;
      if (part.kind === 'film') {
        const r = this.reel(plan, part), s = this.where(plan, part, dt), got = r?.pick(s);
        if (!got) return null;
        const [a, b] = got, film = r.film, put = p => g.has(`${part.id}:${p.n % 2}`, p.image) ? g.texture(`${part.id}:${p.n % 2}`, null, p.image) : g.texture(`${part.id}:${p.n % 2}`, p.image.toCanvasImageSource ? plainly(p.image) : p.image, p.image);
        // Slow motion has fewer pictures than the film: they melt into each other.
        const slow = Math.abs(core.speedAt(part, dt)) * film.fps, melt = b && (part.melt ?? slow < 25) && slow < plan.fps * 0.9 && b.at > a.at ? clamp((s - core.frame(plan) / 2 * Math.abs(core.speedAt(part, dt)) - a.at) / (b.at - a.at), 0, 1) : 0;
        return { texture: put(a), next: melt > 0.01 ? put(b) : null, blend: melt, w: film.w, h: film.h };
      }
      if (part.kind === 'still') {
        const m = plan.media[part.media], still = this.sources.still(nameOf(m), this.where(plan, part, 0), this.side).image;
        return still ? { texture: g.texture(part.id, still), w: m.w, h: m.h } : null;
      }
      if (part.kind === 'image') {
        const film = this.sources.now(nameOf(plan.media[part.media]));
        return film?.image ? { texture: g.texture(part.id, film.image), w: film.w, h: film.h } : null;
      }
      if (part.kind === 'colour') {
        const c = part.colour || '#1b2333', d = part.colour2 || c, m = this.keep(part.id, `${c}${d}`, () => {
          const canvas = draw.canvasOf(4, 256), x = canvas.getContext('2d'), paint = x.createLinearGradient(0, 0, 0, 256);
          paint.addColorStop(0, c);
          paint.addColorStop(1, d);
          x.fillStyle = paint;
          x.fillRect(0, 0, 4, 256);
          return { canvas };
        });
        return { texture: g.texture(part.id, m.canvas), w: plan.w, h: plan.h };
      }
      // Words and banners are drawn as large as they are shown. While their size changes they are drawn
      // for the largest of the sizes nearby and not anew for each picture.
      const big = part.keys?.size ? 2 ** (Math.ceil(Math.log2(size) * 2) / 2) : size, at = z * big;
      if (part.kind === 'text') {
        const letters = Math.ceil(draw.letters(part.text || '') * shown), all = shown >= 1;
        const m = this.keep(part.id, JSON.stringify([part.text, part.style, part.wrap, big, z, all ? 1 : letters, plan.w, plan.h]), () => ({ canvas: draw.text({ ...part, text: part.text || '' }, plan, big, z, all ? 1 : letters / Math.max(1, draw.letters(part.text || ''))) }));
        return { texture: g.texture(part.id, m.canvas), w: m.canvas.width / at, h: m.canvas.height / at, fixed: true };
      }
      if (part.kind === 'card') {
        const face = part.face && part.nick ? this.sources.face(part.nick, () => this.onChange?.()).image : null;
        const m = this.keep(part.id, JSON.stringify([part.title, part.text, part.link, part.face, part.nick, !!face, part.shape, part.logo, part.tone, big, z, plan.w, plan.h]), () => ({ canvas: draw.card(part, plan, big, z, { face }) }));
        return { texture: g.texture(part.id, m.canvas), w: m.canvas.width / at, h: m.canvas.height / at, fixed: true };
      }
      if (part.kind === 'sticker') {
        const { image, ready } = this.sources.item(part.item || '');
        if (!image) {
          ready.then(() => this.onChange?.());
          return null;
        }
        const side = Math.min(plan.w, plan.h) * 0.22, k = Math.max(1, Math.ceil(side * at / Math.max(image.width, image.height)));
        const m = this.keep(part.id, `${part.item}${k}`, () => {
          const canvas = draw.canvasOf(image.width * k, image.height * k), x = canvas.getContext('2d');
          x.imageSmoothingEnabled = false;
          x.drawImage(image, 0, 0, canvas.width, canvas.height);
          return { canvas };
        });
        const f = side / Math.max(image.width, image.height);
        return { texture: g.texture(part.id, m.canvas), w: image.width * f, h: image.height * f, fixed: true };
      }
      return null;
    }
    layer(plan, { part, dt }, onto, main) {
      const g = this.painter, z = this.w / plan.w, v = (name, usual) => value(part, name, dt, usual), size = Math.max(0.01, v('size', 1));
      const typed = part.enter?.kind === 'type' || part.leave?.kind === 'type' ? motion(part, dt, plan, { x: 0, y: 0, w: 0, h: 0 }).shown : 1;
      const pic = this.picture(plan, part, dt, size, typed);
      if (!pic) return false;
      const c = part.crop || NONE, cw = Math.max(0.02, 1 - c[0] - c[2]), ch = Math.max(0.02, 1 - c[1] - c[3]), sw = pic.w * cw, sh = pic.h * ch, fit = part.fit || (main ? 'fill' : 'fit');
      const cover = Math.max(plan.w / sw, plan.h / sh), k = pic.fixed ? 1 : fit === 'fill' ? cover : Math.min(plan.w / sw, plan.h / sh);
      const box = { x: plan.w * (0.5 + v('x', 0)), y: plan.h * (0.5 + v('y', 0)), w: sw * k * size, h: sh * k * size }, m = motion(part, dt, plan, box);
      const of = {
        texture: pic.texture, next: pic.next, blend: pic.blend, x: (box.x + m.x) * z, y: (box.y + m.y) * z, w: box.w * m.size * z, h: box.h * m.size * z, turn: (v('turn', 0) + m.turn) * Math.PI / 180, flip: !!part.flip,
        crop: [c[0], c[1], cw, ch], alpha: clamp(v('opacity', 1), 0, 1) * m.alpha, look: part.look ? look(part) : null, key: part.key?.colour ? part.key : null, gone: m.gone, dot: [1 / pic.w, 1 / pic.h],
      };
      of.corner = (part.round || 0) * Math.min(of.w, of.h) / 2;
      // Letters that stand still stand on whole dots.
      if (pic.fixed && !of.turn && m.still) {
        of.x = Math.round(of.x - of.w / 2) + of.w / 2;
        of.y = Math.round(of.y - of.h / 2) + of.h / 2;
      }
      this.boxes.set(part.id, { x: box.x / plan.w, y: box.y / plan.h, w: box.w / plan.w, h: box.h / plan.h, turn: v('turn', 0) });
      if (fit === 'blur' && !pic.fixed) g.behind({ ...of, over: [sw * cover / plan.w, sh * cover / plan.h] }, onto);
      g.layer(of, onto);
      return true;
    }
    /** Draws a moment with what is there. False when something of it is still on its way; without the main picture the last one stays. */
    draw(plan, t, show = true) {
      const g = this.painter, sc = core.scene(plan, t);
      if (g.lost) return false;
      this.turn++;
      this.boxes.clear();
      g.size(this.w, this.h);
      g.begin(plan.back);
      let all = true;
      if (sc.a) all = this.layer(plan, sc.a, 0, true);
      if (sc.pass) {
        g.clear(1, plan.back);
        if (sc.b) all = this.layer(plan, sc.b, 1, true) && all;
      }
      if (!all) {
        g.end(false);
        return false;
      }
      if (sc.pass) g.pass(sc.pass, clamp(sc.p, 0, 1), t / T);
      if (plan.look) g.tint(look(plan));
      for (const l of sc.over) {
        const { part, dt } = l;
        if (part.kind === 'fx') {
          const edge = Math.min(part.long / 4, T * 0.15), k = part.sharp ? 1 : clamp(Math.min(1, (part.long - dt) / edge, SUDDEN.has(part.fx) ? 1 : (dt + core.frame(plan)) / edge), 0, 1);
          g.effect(part.fx, dt / T, dt / part.long, value(part, 'power', dt, 0.6) * k);
        } else all = this.layer(plan, l, undefined, false) && all;
      }
      g.end(show);
      if (this.turn % 60 === 0) this.sweep();
      return all;
    }
    // Lets go of what has not been seen for a while.
    sweep() {
      for (const [id, r] of this.reels) if (this.turn - r.used > 90) this.shut(id);
      for (const [id, m] of this.made) if (this.turn - m.used > 600) this.made.delete(id);
    }
    close() {
      for (const id of [...this.reels.keys()]) this.shut(id);
      this.painter.close();
    }
  }
  // Effects that begin with a blow.
  const SUDDEN = new Set(['punch', 'flash', 'bars', 'near']);

  // ---- Playing -----------------------------------------------------------------------------------------

  /** Shows a film on the page: stands at a moment or plays, and follows every change of the plan at once. */
  class Player {
    constructor(canvas, sources, { onTime, onState, onFault, onShow } = {}) {
      Object.assign(this, { sources, onTime, onState, onFault, onShow, stage: new Stage(canvas, sources), plan: null, at: 0, playing: false, run: 0, volume: 1, box: [0, 0] });
      this.stage.onChange = () => this.show();
      this.hidden = () => document.hidden && this.pause();
      document.addEventListener('visibilitychange', this.hidden);
    }
    /** The place it has on the page, in dots of the screen. */
    fit(w, h) {
      this.box = [w, h];
      this.scale();
      this.show();
    }
    scale() {
      if (!this.plan) return;
      const { w, h } = this.plan, k = Math.min(1, this.box[0] / w || 0.3, this.box[1] / h || 0.3, 1280 / Math.max(w, h));
      this.stage.size(w * k, h * k);
    }
    set(plan) {
      const was = this.plan;
      if (was === plan) return;
      this.plan = plan;
      if (!was || was.w !== plan.w || was.h !== plan.h) this.scale();
      this.at = Math.min(this.at, core.total(plan));
      if (!this.playing) return void this.show();
      // What is heard follows a little later: a slider that is dragged would make it stutter.
      if (JSON.stringify(heard(was)) !== JSON.stringify(heard(plan))) {
        clearTimeout(this.later);
        this.later = setTimeout(() => this.playing && this.play(), 160);
      }
    }
    seek(t) {
      if (!this.plan) return;
      const to = clamp(t, 0, core.total(this.plan)), by = to - this.at;
      // A step or two back while it stands: those pictures are kept.
      this.stage.reverse = !this.playing && by < 0 && by > -T / 2;
      this.at = to;
      this.onTime?.(to);
      if (this.playing) this.play();
      else this.show();
    }
    // The last picture stays when the film has ended.
    moment() { return clamp(Math.floor(this.at / core.frame(this.plan) + 0.01) * core.frame(this.plan), 0, Math.max(0, core.total(this.plan) - core.frame(this.plan))); }
    /** Shows the moment it stands at. Only the last one asked for is drawn. */
    async show() {
      this.stale = true;
      if (this.showing || this.playing || !this.plan || this.closed) return;
      this.showing = true;
      while (this.stale && !this.playing && !this.closed) {
        this.stale = false;
        const plan = this.plan, t = this.moment();
        try {
          await this.stage.ready(plan, t);
          this.fault(null);
        } catch (err) {
          this.fault(err);
        }
        if (!this.playing && !this.closed) {
          this.stage.draw(this.plan, this.moment());
          this.onShow?.();
        }
      }
      this.showing = false;
    }
    fault(err) {
      if (err === this.bad) return;
      this.bad = err;
      this.onFault?.(err);
    }
    state(playing) {
      if (this.playing === playing) return;
      this.playing = playing;
      this.onState?.(playing);
    }
    async play() {
      const run = ++this.run, plan = this.plan;
      if (!plan || !core.total(plan)) return;
      if (this.at >= core.total(plan) - core.frame(plan)) this.at = 0;
      this.stage.reverse = false;
      this.state(true);
      if (!this.ctx) {
        this.ctx = new AudioContext({ sampleRate: RATE });
        this.out = this.ctx.createGain();
        this.meter = this.ctx.createAnalyser();
        this.meter.fftSize = 1024;
        this.out.connect(this.meter).connect(this.ctx.destination);
        this.out.gain.value = this.volume;
      }
      const { ctx } = this, from = this.at, mix = new snd.Mix(plan, (part, track, clean) => this.sources.pcm(plan.media[part.media], track, clean), { from });
      this.hush();
      try {
        const [sound] = await Promise.all([mix.next(RATE / 5), this.stage.ready(plan, from), ctx.resume()]);
        if (run !== this.run || !this.playing) return;
        this.stage.soon(plan, from, T);
        this.clock = { from, base: ctx.currentTime + 0.05, lag: 0 };
        this.head = this.clock.base;
        this.queue(sound);
        this.fault(null);
        this.pump(run, mix);
        this.tick(run);
      } catch (err) {
        if (run !== this.run) return;
        this.fault(err);
        this.pause();
      }
    }
    queue(sound) {
      const { ctx } = this, n = sound[0].length, buffer = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }), node = ctx.createBufferSource();
      sound.forEach((side, c) => buffer.copyToChannel(side, c));
      node.buffer = buffer;
      node.connect(this.out);
      // It was late: picture and sound wait for each other.
      if (this.head < ctx.currentTime + 0.005) {
        const late = ctx.currentTime + 0.03 - this.head;
        this.clock.base += late;
        this.head += late;
      }
      node.start(this.head);
      this.head += n / RATE;
      this.nodes.add(node);
      node.onended = () => this.nodes?.delete(node);
    }
    hush() {
      for (const node of this.nodes || []) node.stop();
      this.nodes = new Set();
    }
    // Keeps the sound most of a second ahead.
    async pump(run, mix) {
      try {
        while (run === this.run && this.playing && mix.at * TICKS < core.total(this.plan) + T / 4) {
          if (this.head - this.ctx.currentTime > 0.7) {
            await new Promise(done => setTimeout(done, 60));
            continue;
          }
          const sound = await mix.next(RATE / 5);
          if (run === this.run && this.playing) this.queue(sound);
        }
      } catch (err) {
        if (run === this.run) this.fault(err);
      }
    }
    tick(run) {
      if (run !== this.run || !this.playing || this.closed) return;
      const { ctx, clock, plan } = this, one = core.frame(plan);
      // What is heard now left the program a little ago; the picture waits for it.
      const lag = clamp(ctx.outputLatency || ctx.baseLatency || 0, 0, 0.5);
      clock.lag += (lag - clock.lag) * (clock.lag ? 0.05 : 1);
      const now = clock.from + (ctx.currentTime - clock.base - clock.lag) * T;
      if (now >= core.total(plan)) {
        this.at = core.total(plan);
        this.onTime?.(this.at);
        if (this.round) {
          this.at = 0;
          return void this.play();
        }
        return void this.pause();
      }
      if (now >= clock.from && Math.floor(now / one) !== this.seen) {
        this.at = now;
        this.seen = Math.floor(now / one);
        this.stage.draw(plan, this.seen * one);
        this.onTime?.(now);
        if (this.seen % 6 === 0) this.stage.soon(plan, now, T * 0.8);
      }
      requestAnimationFrame(() => this.tick(run));
    }
    pause() {
      this.run++;
      this.hush();
      this.seen = -1;
      if (!this.playing) return;
      this.state(false);
      this.show();
    }
    loud(volume) {
      this.volume = volume;
      if (this.out) this.out.gain.value = volume;
    }
    /** How loud it is right now, from 0 to 1. */
    level() {
      if (!this.playing || !this.meter) return 0;
      const wave = this.wave ||= new Float32Array(1024);
      this.meter.getFloatTimeDomainData(wave);
      return Math.min(1, wave.reduce((top, v) => Math.max(top, Math.abs(v)), 0));
    }
    close() {
      this.pause();
      this.closed = true;
      clearTimeout(this.later);
      document.removeEventListener('visibilitychange', this.hidden);
      this.stage.close();
      this.ctx?.close();
    }
  }
  // All of a plan that has to do with its sound.
  const heard = plan => [core.sounds(plan).map(s => ({ ...s, part: [s.part.id, s.part.from, s.part.pace, s.part.back, s.part.loop, s.part.keys?.gain, s.part.sound], row: null })), plan.duck];

  // ---- Small pictures for the timeline -------------------------------------------------------------------

  /** Pictures of a film at its key moments, small: they are read one after another, those asked for last first, and never while the film plays. */
  class Thumbs {
    constructor(sources, high = 48) { Object.assign(this, { sources, high, known: new Map(), wanted: [], busy: false, rest: () => false, onNew: null }); }
    get(name, s) {
      const key = `${name}@${s}`, known = this.known.get(key);
      if (known !== undefined) return known;
      this.wanted = [...this.wanted.filter(w => w.key !== key), { key, name, s }].slice(-80);
      this.go();
      return null;
    }
    async go() {
      if (this.busy) return;
      this.busy = true;
      while (this.wanted.length && !this.closed) {
        if (this.rest()) {
          await new Promise(done => setTimeout(done, 200));
          continue;
        }
        const { key, name, s } = this.wanted.pop();
        let picture = false;
        try {
          const film = await this.sources.open(name);
          if (film.image) picture = this.small(film.image, film.w, film.h);
          else if (film.video) {
            const at = await film.key(s), near = `${name}#${at}`;
            picture = this.known.get(near);
            if (!picture) {
              for await (const sample of film.samples(at)) {
                picture = this.small(plainly(sample), film.w, film.h);
                sample.close();
                break;
              }
              this.known.set(near, picture);
            }
          }
        } catch {
          // A file that cannot be read shows itself where it is needed.
        }
        this.known.set(key, picture || false);
        while (this.known.size > 1500) this.known.delete(this.known.keys().next().value);
        this.onNew?.();
      }
      this.busy = false;
    }
    small(image, w, h) {
      const canvas = draw.canvasOf(this.high * w / h, this.high), g = canvas.getContext('2d');
      g.imageSmoothingQuality = 'medium';
      g.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    }
    close() { this.closed = true; }
  }

  // ---- The file ------------------------------------------------------------------------------------------

  const stopped = signal => { if (signal?.aborted) throw signal.reason || Error('Canceled'); };
  /** How many bits a second make a film of this size look right: more for more dots and pictures, less than twice for twice. */
  const bits = (w, h, fps, good = 1) => Math.round(12e6 * (w * h / 2073600) ** 0.85 * (fps / 30) ** 0.6 * good / 1e5) * 1e5;

  // The encoder keeps to what it is told only on the whole: a tenth is left for that, and for the table of the file.
  const rate = (w, h, fps, good, long, most) => (most ? Math.max(3e5, Math.min(bits(w, h, fps, good), Math.floor((most * 8 / long * 0.9 - 200000) / 1e4) * 1e4)) : bits(w, h, fps, good));
  /**
   * All that is heard in a film, for its file. Where the editor plays silence for a file that is gone, this
   * one stops: a finished film must not lose its music without a word. A damaged place in a file stays
   * silent, and `torn` gets the name of that file.
   */
  function strict(plan, sources, torn, how) {
    const heard = new Map(), of = (media, track, clean) => {
      const pcm = sources.pcm(media, track, clean);
      if (!heard.has(pcm)) {
        // It may have been out of reach for a moment only.
        pcm.fault = null;
        heard.set(pcm, { media, clean });
      }
      return pcm;
    };
    const mix = new snd.Mix(plan, (part, track, clean) => {
      const media = plan.media[part.media];
      // The noise is taken out of the sound as it is: where that fails, it fails first.
      if (clean) of(media, track, false);
      return of(media, track, clean);
    }, how);
    const words = err => String(err?.message || err), stop = text => { throw Object.assign(Error(text), { host: true }); };
    return {
      lines: mix.lines,
      async next(n) {
        const sides = await mix.next(n);
        for (const [pcm, { media, clean }] of heard) {
          if (!pcm.fault) continue;
          const name = media.title || media.file, why = words(pcm.fault);
          pcm.fault = null;
          if (clean) stop(`Noise was not removed from the sound “${name}”: ${why}`);
          await sources.host.size(nameOf(media)).catch(err => stop(`The sound “${name}” cannot be read: ${words(err)}`));
          torn.add(name);
        }
        return sides;
      },
    };
  }
  /** How loud a film is, in LUFS, and by how much it has to be changed to be as loud as others. */
  async function loudness(plan, sources, signal, onStep = () => {}) {
    const all = Math.round(core.total(plan) / TICKS), torn = new Set(), mix = strict(plan, sources, torn), meter = new snd.Meter();
    if (!mix.lines.length) return { loud: null, gain: 1, torn };
    for (let i = 0; i < all; i += RATE) {
      stopped(signal);
      meter.add(await mix.next(Math.min(RATE, all - i)));
      onStep(Math.min(1, (i + RATE) / all));
    }
    const loud = meter.loudness;
    return { loud, torn, gain: plan.loud === false || loud === null ? 1 : clamp(10 ** ((-14 - loud) / 20), 0.1, 6) };
  }

  /**
   * Makes a file of a film. `to` writes it: { begin(bytes), write(bytes, at), done(), drop() }.
   * `size` is how high the shorter side is; the film is made as large as its plan says without it. A file that
   * may not be larger than `most` bytes gets as many bits a second as fit into them. The sides are multiples of `grid`.
   */
  async function make(plan, sources, to, { size = 0, fps = plan.fps, good = 1, most = 0, grid = 2, signal, onStep = () => {} } = {}) {
    const m = kit(), [w, h] = core.shape(plan, size, grid);
    const film = { ...plan, fps }, one = T / fps, pictures = Math.max(1, Math.round(core.total(plan) / one)), all = Math.round(pictures * one / TICKS), bitrate = rate(w, h, fps, good, pictures / fps, most);
    const has = core.sounds(plan).length > 0;
    // The card of the computer does it faster; without one the processor does it.
    const encoders = [];
    for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) {
      if (await m.canEncodeVideo('avc', { width: w, height: h, bitrate, hardwareAcceleration, frameRate: fps }).catch(() => false)) encoders.push(hardwareAcceleration);
    }
    if (!encoders.length) throw Error('A video of this size cannot be saved here. Choose a smaller one');
    if (has && !(await m.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 192000 }).catch(() => false))) throw Error('AAC sound cannot be saved here. Update your system, or “Android System WebView” on a phone. On Linux install the gstreamer1.0-libav package');
    const { gain, loud, torn } = await loudness(film, sources, signal, p => onStep(p * 0.08, 'sound'));
    for (;;) {
      try {
        return { w, h, fps, loud, gain, ...await write(encoders[0]), torn: [...torn] };
      } catch (err) {
        // A driver that has promised too much: once more without it.
        if (signal?.aborted || encoders.length < 2 || err?.host) throw err;
        encoders.shift();
      }
    }

    async function write(hardwareAcceleration) {
      const canvas = new OffscreenCanvas(w, h), stage = new Stage(canvas, sources, { whole: true });
      stage.size(w, h);
      let output = null, bytes = 0;
      try {
        await to.begin(Math.round((bitrate + 192000) / 8 * core.total(plan) / T * 1.1));
        const put = new WritableStream({
          async write({ data, position }) {
            bytes = Math.max(bytes, position + data.length);
            try {
              await to.write(data, position);
            } catch (err) {
              throw Object.assign(err instanceof Error ? err : Error(String(err)), { host: true });
            }
          },
        });
        output = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'reserve' }), target: new m.StreamTarget(put, { chunked: true, chunkSize: 4 << 20 }) });
        const video = new m.VideoSampleSource({ codec: 'avc', quality: new m.Quality({ bitrate, bitrateMode: 'variable' }), keyFrameInterval: 2, latencyMode: 'quality', hardwareAcceleration });
        output.addVideoTrack(video, { frameRate: fps, maximumPacketCount: pictures + 8 });
        const audio = has ? new m.AudioSampleSource({ codec: 'aac', quality: new m.Quality({ bitrate: 192000 }) }) : null;
        if (audio) output.addAudioTrack(audio, { maximumPacketCount: Math.ceil(all / 1024) + 16 });
        await output.start();
        const mix = has ? strict(film, sources, torn, { gain }) : null;
        const began = performance.now(), colorSpace = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
        let heardTo = 0, given = 0;
        const add = async numbers => {
          if (!numbers) return false;
          const at = given++, frame = new VideoFrame(numbers.data, { format: 'NV12', codedWidth: w, codedHeight: h, layout: numbers.layout, colorSpace, timestamp: Math.round(at * 1e6 / fps), duration: Math.round(1e6 / fps) });
          const sample = new m.VideoSample(frame);
          await video.add(sample);
          sample.close();
          return true;
        };
        for (let i = 0; i < pictures; i++) {
          stopped(signal);
          const t = i * one;
          // The sound goes a little ahead of the pictures, so the file is read in one go.
          while (audio && heardTo < Math.min(all, (t + T / 2) / TICKS)) {
            const n = Math.min(RATE / 2, all - heardTo), sides = await mix.next(n), data = new Float32Array(n * 2);
            data.set(sides[0]);
            data.set(sides[1], n);
            const sample = new m.AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: heardTo / RATE });
            await audio.add(sample);
            sample.close();
            heardTo += n;
          }
          await stage.ready(film, t);
          if (i % 10 === 0) stage.soon(film, t, T / 2);
          if (!stage.draw(film, t, false)) {
            if (stage.painter.lost) throw Error('The graphics card has stopped');
            await stage.ready(film, t);
            stage.draw(film, t, false);
          }
          await add(stage.painter.take());
          if (i % 5 === 4 || i === pictures - 1) onStep(0.08 + 0.92 * (i + 1) / pictures, 'film', (performance.now() - began) / (i + 1) * (pictures - i - 1) / 1000);
        }
        while (await add(stage.painter.rest())) { /* the last two pictures */ }
        await output.finalize();
        output = null;
        return { name: await to.done(), bytes, pictures, hardware: hardwareAcceleration === 'prefer-hardware' };
      } catch (err) {
        await output?.cancel().catch(() => {});
        await to.drop();
        throw err;
      } finally {
        stage.close();
      }
    }
  }

  /** A moment of a film as a picture. */
  async function snapshot(plan, sources, t, w, type = 'image/jpeg', quality = 0.9) {
    const canvas = new OffscreenCanvas(2, 2), stage = new Stage(canvas, sources, { whole: true }), at = clamp(core.snap(plan, t), 0, Math.max(0, core.total(plan) - core.frame(plan)));
    try {
      stage.size(w, w * plan.h / plan.w);
      await stage.ready(plan, at);
      stage.draw(plan, at);
      return await canvas.convertToBlob({ type, quality });
    } finally {
      stage.close();
    }
  }

  window.filmEngine = { Sources, Stage, Player, Thumbs, ENTERS, LOOPS, make, strict, snapshot, loudness, bits, rate, nameOf };
})();
