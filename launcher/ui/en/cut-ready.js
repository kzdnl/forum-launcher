// Made of ../cut-ready.js by "go run ./cmd/words launcher": change that file, not this one.
// Films that make themselves: out of one or several recordings comes a finished film with the best
// moments, slowed blows, words, music and a banner. What comes out is an ordinary plan: each piece,
// word and sound of it can be changed, moved or taken away like any other.
//
// Nothing here touches a page. The moments are those the game has marked (a win, a totem, a death, the
// player's own key), else the loudest ones, else the end: that is what one saves a moment for.
(() => {
  'use strict';
  const core = (typeof window === 'object' && window.cutCore) || module.require('./cut-core.js'), snd = (typeof window === 'object' && window.filmSound) || module.require('./film-sound.js');
  const { T, ticks, clamp } = core;

  const WORTH = { win: 5, hand: 5, totem: 4, death: 3, loud: 1, end: 0 };
  /**
   * The pieces of the films worth showing, in their order: [{ film, from, to, hits: [{ kind, at }] }], at most
   * `most` ticks of them all together. `films` are [{ long, marks, loud }], all times in ticks.
   */
  function moments(films, { before, after, most = Infinity, kinds = null, count = Infinity }) {
    const all = [];
    films.forEach((f, film) => {
      let hits = (f.marks || []).filter(m => m.at >= 0 && m.at <= f.long && (!kinds || kinds.includes(m.kind)));
      if (!hits.length && kinds) hits = (f.marks || []).filter(m => m.at >= 0 && m.at <= f.long);
      if (!hits.length) hits = (f.loud || []).map(at => ({ kind: 'loud', at }));
      if (!hits.length) hits = [{ kind: 'end', at: Math.max(0, f.long - after) }];
      const own = [];
      for (const hit of [...hits].sort((a, b) => a.at - b.at)) {
        const from = Math.max(0, hit.at - before), to = Math.min(f.long, hit.at + after), last = own.at(-1);
        // What nearly touches is one piece.
        if (last && from <= last.to + T * 0.7) {
          last.to = Math.max(last.to, to);
          last.hits.push(hit);
        } else if (to > from) own.push({ film, from, to, hits: [hit] });
      }
      all.push(...own);
    });
    const worth = p => Math.max(...p.hits.map(h => WORTH[h.kind] ?? 2)) + p.hits.length * 0.1;
    let room = most;
    const taken = new Set();
    for (const p of [...all].sort((a, b) => worth(b) - worth(a) || b.film - a.film || b.from - a.from)) {
      if (taken.size >= count) break;
      const long = p.to - p.from;
      if (long <= room) {
        taken.add(p);
        room -= long;
      } else if (!taken.size) {
        // One long fight: its end is what it was all about.
        const last = p.hits.at(-1).at;
        p.to = Math.min(p.to, last + after);
        p.from = Math.max(p.from, p.to - room);
        p.hits = p.hits.filter(h => h.at >= p.from);
        taken.add(p);
        room = 0;
      }
    }
    return all.filter(p => taken.has(p));
  }
  /** The loudest moments of a film: `peaks` are fifty numbers a second. Never two of them close to each other. */
  function loudest(peaks, { most = 6, apart = 6 } = {}) {
    const wide = 15, n = Math.floor(peaks.length / wide), blocks = Array.from({ length: n }, (_, i) => {
      let sum = 0;
      for (let k = 0; k < wide; k++) sum += peaks[i * wide + k] ** 2;
      return Math.sqrt(sum / wide);
    });
    const usual = [...blocks].sort((a, b) => a - b)[Math.floor(n * 0.6)] || 0, out = [];
    // Only what stands out from the rest counts: an even hum has no moments.
    for (const i of blocks.map((_, k) => k).sort((a, b) => blocks[b] - blocks[a])) {
      if (out.length >= most || blocks[i] < Math.max(0.04, usual * 1.6)) break;
      const at = (i + 0.5) * wide / 50;
      if (out.every(x => Math.abs(x - at) >= apart)) out.push(at);
    }
    return out.sort((a, b) => a - b).map(ticks);
  }

  // What a film is put together from.
  class Kit {
    constructor(o) {
      this.o = o;
      const fps = o.films.some(f => f.media.fps > 34) ? 60 : 30;
      this.plan = { ...core.create(o.size, fps, o.title || ''), ready: o.kind, media: { ...o.media } };
      this.ids = o.films.map(f => {
        const [plan, id] = core.addMedia(this.plan, f.media);
        this.plan = plan;
        return id;
      });
      this.words = o.words || {};
      this.tall = this.plan.h > this.plan.w;
      this.from = 0;
    }
    pieces(how) {
      const films = this.o.films.map(f => ({ long: f.media.long, marks: f.media.marks, loud: f.loud })), most = (this.o.seconds || 30) * T;
      const of = k => moments(films, { most, ...how, before: how.before * k, after: how.after * (1 + (k - 1) / 2) }), long = list => list.reduce((sum, p) => sum + p.to - p.from, 0);
      let out = of(1);
      // Few moments get more of what led to them: a film of one blow would be over before one has understood it.
      if (how.most === undefined && how.count === undefined) {
        for (const k of [1.4, 1.9, 2.6]) {
          const next = long(out) < most * 0.4 ? of(k) : out;
          if (next.length < out.length) break;
          out = next;
        }
      }
      return out;
    }
    get total() { return core.total(this.plan); }
    /** One more piece at the end of the film. */
    add(piece, more = {}) {
      const part = { ...core.partOf(this.plan, this.ids[piece.film], piece.from, piece.to), ...more };
      this.plan = core.insert(this.plan, [part]);
      return part.id;
    }
    set(id, change) { this.plan = core.set(this.plan, id, change); }
    /** When a moment of a recording is seen in the film. */
    when(id, src) {
      const at = core.find(this.plan, id);
      return clamp(at.at + core.reach(at.part, src), at.at, at.end);
    }
    /** Slow around a moment of the recording, as fast as before elsewhere. */
    slow(id, src, how = 0.35, before = 0.18, after = 0.4) {
      const { part } = core.find(this.plan, id), next = core.pace(this.plan, id, core.ramp(part, src, how, ticks(before), ticks(after)));
      this.plan = next;
    }
    over(part, at, long) {
      const from = core.snap(this.plan, clamp(at, 0, Math.max(0, this.total - T / 4))), to = Math.min(this.total, core.snap(this.plan, from + long));
      if (to - from < T / 10) return;
      this.plan = core.lay(this.plan, { ...part, long: to - from }, from);
    }
    /** One of the sounds of the editor, so that its beginning falls on a moment. */
    sound(name, at, gain = 1) {
      const [plan, media] = core.addMedia(this.plan, snd.mediaOf(name)), part = core.partOf(plan, media);
      if (at < 0 || at >= this.total - T / 20) return;
      this.plan = core.lay(plan, { ...part, sound: { gain } }, at);
    }
    text(words, at, long, { style = 'outline', ...more } = {}) {
      if (!words) return;
      const { STYLE } = Kit;
      this.over({ kind: 'text', text: words, style: { ...STYLE[style] }, enter: { kind: 'pop', long: ticks(0.35) }, leave: { kind: 'fade', long: ticks(0.25) }, ...more }, at, long);
    }
    pass(kinds, long = 0.35) {
      this.plan.main.slice(0, -1).forEach((p, i) => { this.plan = core.passTo(this.plan, p.id, { kind: kinds[i % kinds.length], long: ticks(long) }); });
    }
    /** Fits the music: the place where it breaks loose falls on the moment `on`. From then on its beats are known. */
    tune(on = null) {
      const { music } = this.o;
      let from = on !== null && music?.drop > 0 ? Math.round(music.drop * T - on) : 0;
      // It may come in a little after the film has begun. Were that too late, the moment gets at least the beginning of a bar.
      if (from < ticks(-3.5)) from = music.bpm ? Math.round(from % (240 / music.bpm * T)) : 0;
      this.from = from;
    }
    /** The music under all of it, as it was fitted. */
    music(gain = 0.55) {
      const { music } = this.o;
      if (!music) return;
      const [plan, media] = core.addMedia(this.plan, music), end = this.total, one = core.frame(plan), at = Math.ceil(Math.max(0, -this.from) / one) * one, from = (at + this.from) % Math.max(1, music.long);
      this.plan = core.lay(plan, { kind: 'sound', media, from, long: end - at, loop: true, free: true, sound: { gain, in: this.from > 0 ? ticks(0.15) : 0, out: Math.min(ticks(1.8), Math.round(end / 4)) } }, at);
    }
    /** Moves the joints of the main row to the nearest beats, as far as the pieces have more or can do with less. */
    beat(every = 1) {
      const { music } = this.o;
      if (!music?.bpm) return;
      const one = 60 / music.bpm * every * T, first = ((music.first || 0) * T - this.from) % one;
      for (const { id } of this.plan.main) {
        const at = core.find(this.plan, id), to = Math.round((at.end - first) / one) * one + first;
        if (to - at.at > at.part.long * 0.6) this.plan = core.trim(this.plan, id, 'right', to);
      }
    }
    /** The banner at the end: who plays here, or where. */
    card(kind, more, long = 2.8) {
      const all = this.total, own = Math.min(ticks(long), Math.round(all / 3));
      this.over({ kind: 'card', ...more, ...core.spot(this.plan, 'card'), enter: { kind: 'up', long: ticks(0.4) }, ...(kind === 'over' ? {} : { leave: { kind: 'fade', long: ticks(0.3) } }) }, all - own, own);
    }
    invite() {
      const { nick, server } = this.words;
      if (server?.address) this.card('over', { title: server.name || 'Come and play', text: server.address, link: server.link || '', tone: '#ffc933' });
      else if (nick) this.card('over', { title: nick, text: 'Play with me', face: true, nick, link: this.words.link || '', tone: '#46abff' });
    }
  }
  // The looks of words that films made here use, the same as in the list of the editor.
  Kit.STYLE = {
    outline: { font: 'sans', colour: '#ffffff', edge: 0.16, edgeColour: '#000000', shade: 0.5, shadeColour: '#000000' },
    gold: { font: 'pixel', colour: '#fff3a1', low: '#f0a51c', second: '#ffffff', edge: 0.12, edgeColour: '#4a2a05', shade: 1, shadeColour: '#241402' },
    danger: { font: 'pixel', colour: '#ff5555', low: '#c01818', edge: 0.12, edgeColour: '#1d0303', shade: 1, shadeColour: '#000000' },
    splash: { font: 'pixel', colour: '#ffff00', second: '#ffffff', shade: 1, shadeColour: '#3f3f00' },
    plate: { font: 'sans', colour: '#0b0e15', second: '#d6410c', plate: 1, plateColour: '#ffffff' },
    dark: { font: 'sans', colour: '#ffffff', plate: 0.72, plateColour: '#0b0e15' },
    diamond: { font: 'pixel', colour: '#d9fffb', low: '#2cc7c4', edge: 0.12, edgeColour: '#073b46', shade: 1, shadeColour: '#03212a' },
  };

  // Each: its name, what it does in words, a picture of an item, its usual form and length, the kind of music
  // and what the player may say for it: `title` is the big word, `lines` are short ones for the pieces.
  const KINDS = {
    win: {
      name: 'Victory', about: 'The decisive hits in slow motion, a large title and your name', art: 'totem_of_undying', size: 'tall', seconds: 30, mood: 'epic', title: 'VICTORY', ask: ['title', 'nick'],
      make(k) {
        const pieces = k.pieces({ before: ticks(3.2), after: ticks(1.7), kinds: ['win', 'totem', 'hand'] }), shown = pieces.map(p => k.add(p, { look: { filter: 'lush', power: 0.8 } }));
        pieces.forEach((p, i) => {
          const hit = p.hits.at(-1);
          if (hit.kind !== 'end') k.slow(shown[i], hit.at);
        });
        k.tune(pieces[0].hits[0].kind === 'end' ? null : k.when(shown[0], pieces[0].hits[0].at));
        k.beat();
        k.pass(['whip', 'flash'], 0.35);
        let last = 0;
        pieces.forEach((p, i) => p.hits.forEach(hit => {
          if (hit.kind === 'end') return;
          const at = last = k.when(shown[i], hit.at);
          k.over({ kind: 'fx', fx: 'punch', power: 0.8 }, at, ticks(0.6));
          k.sound('boom', at, 0.8);
        }));
        const title = Math.max(ticks(0.3), Math.min(last || k.total * 0.3, k.total - ticks(2.4)));
        k.text(k.words.title, title, ticks(2.1), { style: 'gold', size: 1.7, y: k.tall ? -0.3 : -0.26 });
        k.sound('level', title, 0.6);
        k.invite();
        k.music(0.5);
      },
    },
    fast: {
      name: 'Montage', about: 'Quick cuts to the beat of the music with a counter', art: 'diamond_sword', size: 'tall', seconds: 30, mood: 'drive', title: '', ask: ['title', 'nick'],
      make(k) {
        const pieces = k.pieces({ before: ticks(1.8), after: ticks(0.9) }), shown = pieces.map(p => k.add(p, { look: { filter: 'cinema', power: 0.9 } }));
        // A run-up at double speed, and the blow itself slowly.
        pieces.forEach((p, i) => {
          const hit = p.hits.at(-1).at, { part } = core.find(k.plan, shown[i]);
          if (p.hits.at(-1).kind === 'end') return;
          const line = [[p.from, 1.9], [hit - ticks(0.35), 1.9], [hit - ticks(0.12), 0.45], [hit + ticks(0.3), 0.45], [hit + ticks(0.45), 1.2]].filter(x => x[0] >= 0).filter((x, n, all) => !n || x[0] > all[n - 1][0]);
          k.plan = core.pace(k.plan, part.id, line);
        });
        k.tune(pieces[0].hits[0].kind === 'end' ? null : k.when(shown[0], pieces[0].hits[0].at));
        k.beat(2);
        k.pass(['zoom', 'whip', 'flash', 'spin'], 0.28);
        let n = 0;
        pieces.forEach((p, i) => p.hits.forEach(hit => {
          if (hit.kind === 'end') return;
          const at = k.when(shown[i], hit.at);
          n++;
          k.over({ kind: 'fx', fx: 'punch', power: 0.9 }, at, ticks(0.5));
          k.sound('hit', at, 0.9);
          if (k.o.count !== false && pieces.length > 1) k.text(String(n), at, ticks(0.9), { style: 'danger', size: 2.2, y: k.tall ? -0.3 : -0.28, x: k.tall ? 0 : -0.34 });
        }));
        k.text(k.words.title, ticks(0.15), ticks(1.8), { style: 'outline', size: 1.35, y: k.tall ? -0.12 : 0 });
        k.invite();
        k.music(0.7);
      },
    },
    fun: {
      name: 'Funny moment', about: 'A freeze frame at the most awkward moment and a replay in slow motion', art: 'cake', size: 'tall', seconds: 20, mood: 'fun', title: 'Something went wrong', ask: ['title'],
      make(k) {
        const [piece] = k.pieces({ before: ticks(5), after: ticks(1.2), kinds: ['death', 'hand', 'totem'], count: 1 }), hit = clamp(piece.hits.at(-1).at, piece.from + ticks(0.5), piece.to);
        const film = k.o.films[piece.film].media, stop = Math.min(hit + ticks(0.15), film.long - core.frame(k.plan)), first = k.add({ ...piece, to: Math.max(piece.from + ticks(1), stop) });
        const still = { id: core.newId(), kind: 'still', media: k.ids[piece.film], from: Math.round(stop), long: ticks(2.2), look: { filter: 'grey' }, keys: { size: [[0, 1, 'out'], [ticks(2.2), 1.28, 'both']] } };
        k.plan = core.insert(k.plan, [still]);
        const at = core.find(k.plan, still.id).at;
        k.sound('drop', at, 1);
        k.text(k.words.title, at + ticks(0.25), ticks(1.9), { style: 'splash', size: k.tall ? 1.1 : 1.25, y: k.tall ? 0.02 : 0.28, enter: { kind: 'type', long: ticks(0.9) }, move: { kind: 'swing', power: 0.6 } });
        // Once more from the beginning of the trouble: back in a rush, and then slowly.
        const from = Math.max(piece.from, hit - ticks(1.6)), to = Math.min(film.long, hit + ticks(0.9));
        const rush = k.add({ film: piece.film, from, to }, { back: true, sound: { off: true } });
        k.plan = core.pace(k.plan, rush, 3.2);
        const r = core.find(k.plan, rush);
        k.over({ kind: 'fx', fx: 'rewind', power: 0.9, sharp: true }, r.at, r.end - r.at);
        k.sound('whoosh', r.at, 0.9);
        const again = k.add({ film: piece.film, from, to });
        k.plan = core.pace(k.plan, again, 0.45);
        const a = core.find(k.plan, again);
        k.text('Again', a.at + ticks(0.1), ticks(1.5), { style: 'outline', size: 0.9, y: k.tall ? -0.3 : -0.36 });
        k.over({ kind: 'fx', fx: 'near', power: 0.7, sharp: true }, a.at, a.end - a.at);
        k.set(first, { look: { filter: 'clear', power: 0.6 } });
        // The music breaks loose when it all runs back.
        k.tune(r.at);
        k.music(0.45);
      },
    },
    server: {
      name: 'Server ad', about: 'The name, three points, the address and a code for phones', art: 'nether_star', size: 'tall', seconds: 18, mood: 'adventure', title: 'OUR SERVER', ask: ['title', 'server', 'lines'], lines: ['Survival with friends', 'Events every day', 'Join without buying anything'],
      make(k) {
        const { films } = k.o, lines = (k.words.lines || []).filter(Boolean), n = Math.max(3, lines.length + 1), long = ticks(clamp((k.o.seconds - 3.5) / n, 2, 6));
        // Moments from all over the recordings: the marked ones first, else evenly.
        let pieces = k.pieces({ before: long * 0.6, after: long * 0.4, most: Infinity }).filter(p => p.hits[0].kind !== 'end').map(p => ({ ...p, to: Math.min(p.to, p.from + long) })).slice(0, n);
        const all = films.reduce((sum, f) => sum + f.media.long, 0);
        for (let i = pieces.length; i < n; i++) {
          let t = all * (i + 0.5) / n, film = 0;
          while (film < films.length - 1 && t > films[film].media.long) t -= films[film++].media.long;
          const from = clamp(Math.round(t - long / 2), 0, Math.max(0, films[film].media.long - long));
          pieces.push({ film, from, to: Math.min(films[film].media.long, from + long), hits: [] });
        }
        pieces = pieces.sort((a, b) => a.film - b.film || a.from - b.from);
        const shown = pieces.map(p => k.add(p, { look: { filter: 'lush' }, sound: { gain: 0.6 } }));
        // First the name, and with the first reason the music opens.
        k.tune(core.find(k.plan, shown[1]).at);
        k.beat(2);
        const back = { id: core.newId(), kind: 'colour', long: ticks(3.6), colour: '#16294a', colour2: '#070b13' };
        k.plan = core.insert(k.plan, [back]);
        k.pass(['blocks', 'doors', 'push'], 0.45);
        k.text(k.words.title, ticks(0.25), Math.min(ticks(2.6), core.find(k.plan, shown[0]).end - ticks(0.3)), { style: 'diamond', size: 1.55, y: k.tall ? -0.16 : -0.05, enter: { kind: 'drop', long: ticks(0.6) } });
        k.sound('boom', ticks(0.45), 0.7);
        shown.slice(1).forEach((id, i) => {
          if (!lines[i]) return;
          const { at, end } = core.find(k.plan, id);
          k.text(lines[i], at + ticks(0.2), end - at - ticks(0.35), { style: 'plate', size: 0.85, y: k.tall ? 0.1 : 0.32, enter: { kind: 'left', long: ticks(0.35) } });
          k.sound('whoosh', at, 0.5);
        });
        const end = core.find(k.plan, back.id).at, { server } = k.words;
        k.text(k.words.title, end + ticks(0.2), back.long, { style: 'diamond', size: 1.25, y: -0.2 });
        k.over({ kind: 'card', title: 'Come and play', text: server?.address || 'Server Address', link: server?.link || '', tone: '#ffc933', ...core.spot(k.plan, 'card'), ...(k.tall ? {} : { y: 0.06, size: 1.1 }), enter: { kind: 'up', long: ticks(0.4) } }, end + ticks(0.35), back.long);
        k.sound('level', end + ticks(0.3), 0.6);
        k.music(0.7);
      },
    },
    guide: {
      name: 'Education', about: 'The whole recording step by step: marks become chapters, the sound is cleaner', art: 'enchanted_book', size: 'wide', seconds: 0, mood: 'calm', title: 'How to do it', ask: ['title'],
      make(k) {
        const steps = [];
        k.o.films.forEach((f, film) => {
          const id = k.add({ film, from: 0, to: f.media.long }), marks = (f.media.marks || []).filter(m => m.kind === 'hand');
          for (const m of marks) steps.push(k.when(id, m.at));
        });
        // A chapter begins with a cut: it can be moved or left out as a whole.
        for (const t of steps) k.plan = core.splitAt(k.plan, t, [core.under(k.plan, t).part.id]);
        k.text(k.words.title, ticks(0.3), ticks(3.2), { style: 'dark', size: 1.2, y: k.tall ? -0.3 : -0.28 });
        steps.forEach((t, i) => {
          k.text(`*Step ${i + 1}*`, t + ticks(0.1), ticks(2.6), { style: 'plate', size: 0.8, x: k.tall ? 0 : -0.36, y: k.tall ? -0.38 : -0.38, enter: { kind: 'left', long: ticks(0.35) } });
          k.sound('pop', t + ticks(0.1), 0.5);
        });
        k.music(0.18);
      },
    },
    calm: {
      name: 'Beautiful view', about: 'Smooth and slow: for builds, worlds and shaders', art: 'grass', size: 'wide', seconds: 30, mood: 'calm', title: '', ask: ['title', 'nick'],
      make(k) {
        const { films } = k.o, n = clamp(Math.round(k.o.seconds / 6), 2, 8), all = films.reduce((sum, f) => sum + f.media.long, 0), long = Math.min(ticks(k.o.seconds / n * 0.6), all / n);
        const shown = Array.from({ length: n }, (_, i) => {
          let t = all * (i + 0.5) / n, film = 0;
          while (film < films.length - 1 && t > films[film].media.long) t -= films[film++].media.long;
          const from = clamp(Math.round(t - long / 2), 0, Math.max(0, films[film].media.long - long)), id = k.add({ film, from, to: Math.min(films[film].media.long, from + long) }, { look: { filter: 'cinema', power: 0.7 }, sound: { gain: 0.5 } });
          k.plan = core.pace(k.plan, id, 0.6);
          return id;
        });
        // With the second view the music opens.
        k.tune(core.find(k.plan, shown[0]).end);
        k.beat(2);
        shown.forEach((id, i) => {
          const { part } = core.find(k.plan, id);
          // The picture goes nearer or further, in turn.
          k.set(id, { keys: { size: i % 2 ? [[0, 1.14, 'line'], [part.long, 1.02, 'line']] : [[0, 1.02, 'line'], [part.long, 1.14, 'line']] } });
        });
        k.pass(['fade'], 0.9);
        k.over({ kind: 'fx', fx: 'bars', power: 0.7 }, 0, k.total);
        k.text(k.words.title, ticks(0.9), ticks(3.4), { style: 'outline', size: 1.2, enter: { kind: 'fade', long: ticks(0.9) }, leave: { kind: 'fade', long: ticks(0.7) } });
        if (k.words.nick) k.text(k.words.nick, k.total - ticks(3), ticks(2.6), { style: 'dark', size: 0.6, y: k.tall ? -0.37 : 0.32, enter: { kind: 'fade', long: ticks(0.6) } });
        k.music(0.75);
      },
    },
  };

  /**
   * A finished film. `films` are [{ media, loud }], `words` say { title, nick, link, lines, server: { name, address,
   * link } }, `music` is a source with its rhythm (`bpm`, `first` beat and `drop`, in seconds) or nothing. `media`
   * are the sources the film had before: they stay in it under their numbers.
   */
  function make(kind, { films, size = null, seconds = null, words = {}, music = null, title = '', count = true, media = {} }) {
    const of = KINDS[kind];
    if (!of || !films.length) return null;
    const k = new Kit({ kind, films, size: size || of.size, seconds: seconds ?? of.seconds, words: { title: of.title, lines: of.lines, ...words }, music, title, count, media });
    of.make(k);
    return k.plan;
  }

  const ready = { KINDS, make, moments, loudest };
  if (typeof module === 'object') module.exports = ready;
  else window.cutReady = ready;
})();
