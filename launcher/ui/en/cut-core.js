// Made of ../cut-core.js by "go run ./cmd/words launcher": change that file, not this one.
// The plan of a film: what stands where in it and how that may be changed. Nothing here
// touches a picture or a page. A plan is plain data that goes into a file as it is, and every
// change gives a new plan, so any step can be taken back and nothing is ever lost: a part
// only says which piece of a recording it shows and how.
//
// A film has one main row, where parts stand side by side without holes, and as many rows as
// wanted over it (pictures, words, banners, effects) and under it (sound). What lies over a
// part of the main row goes with it when the parts before it change.
//
// All times are whole ticks: every usual rhythm of pictures, from 24 to 120 a second, fits
// into them without a rest.
(() => {
  'use strict';
  const T = 120000;
  const SLOWEST = 0.1, FASTEST = 10;
  const MOST_PARTS = 2000, MOST_ROWS = 40;
  const SIZES = {
    tall: { w: 1080, h: 1920, name: '9:16', of: 'MTock, TikTok, Shorts' },
    wide: { w: 1920, h: 1080, name: '16:9', of: 'YouTube' },
    square: { w: 1080, h: 1080, name: '1:1', of: 'Feed' },
    post: { w: 1080, h: 1350, name: '4:5', of: 'Record' },
  };
  // What may stand in which row, and what of it has a source of its own.
  const KINDS = {
    film: { main: true, over: true, source: true },
    still: { main: true, over: true, source: true },
    image: { main: true, over: true, source: true },
    colour: { main: true, over: true },
    text: { over: true },
    card: { over: true },
    sticker: { over: true },
    fx: { over: true },
    sound: { sound: true, source: true },
  };

  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  const num = (x, usual, low = -Infinity, high = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? clamp(x, low, high) : usual);
  let count = 0;
  const newId = () => `p${Date.now().toString(36)}${(count++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  const ticks = seconds => Math.round(seconds * T);
  const seconds = t => t / T;
  const frame = plan => T / plan.fps;
  // To the nearest picture of the film.
  const snap = (plan, t) => Math.round(t / frame(plan)) * frame(plan);

  // ---- How fast a part goes through its source -----------------------------------------------------
  //
  // Speed is a number, or a line drawn over the source: [[where, speed], …]. The line belongs to the
  // source and not to the part, so it stays where it was when the part is cut.

  const lines = new WeakMap();
  // Pieces of the source from the part's beginning on, on each of which speed changes evenly.
  function pieces(part) {
    let out = lines.get(part);
    if (out) return out;
    const from = part.from || 0, pace = part.pace ?? 1;
    if (!Array.isArray(pace)) out = [{ s: from, t: 0, v: pace, k: 0 }];
    else {
      out = [];
      let t = 0;
      const speed = s => {
        const i = pace.findIndex(p => p[0] > s);
        if (i === 0) return pace[0][1];
        if (i < 0) return pace.at(-1)[1];
        const [a, u] = pace[i - 1], [b, v] = pace[i];
        return u + (v - u) * (s - a) / (b - a);
      };
      const ends = [from, ...pace.map(p => p[0]).filter(s => s > from)];
      ends.forEach((s, i) => {
        const v = speed(s), next = ends[i + 1];
        // The last piece goes on as it is.
        const k = next === undefined ? 0 : (speed(next) - v) / (next - s);
        out.push({ s, t, v, k });
        if (next !== undefined) t += Math.abs(k) < 1e-12 ? (next - s) / v : Math.log(speed(next) / v) / k;
      });
    }
    lines.set(part, out);
    return out;
  }
  // Which place of the source is reached after so long, looking only forward.
  function ahead(part, dt) {
    const all = pieces(part);
    let p = all[0];
    for (const q of all) if (q.t <= dt) p = q;
    const d = dt - p.t;
    // Before the beginning the part goes on backwards with the speed it began with.
    return d < 0 || Math.abs(p.k) < 1e-12 ? p.s + d * p.v : p.s + p.v * (Math.exp(p.k * d) - 1) / p.k;
  }
  // How long the part takes to get to a place of the source.
  function reach(part, s) {
    const all = pieces(part);
    let p = all[0];
    for (const q of all) if (q.s <= s) p = q;
    const d = s - p.s;
    return p.t + (d < 0 || Math.abs(p.k) < 1e-12 ? d / p.v : Math.log(1 + p.k * d / p.v) / p.k);
  }
  /** The place of the source a part shows so long after its beginning. A part played backwards begins with its end. */
  const source = (part, dt) => (part.kind === 'still' ? part.from : ahead(part, part.back ? part.long - dt : dt));
  /** How much of the source a part goes through. */
  const span = part => ahead(part, part.long) - (part.from || 0);
  const speedAt = (part, dt) => {
    const at = part.back ? part.long - dt : dt, d = T / 100;
    return (ahead(part, at + d) - ahead(part, at - d)) / (2 * d);
  };

  // The most a part can show of its source, in whole pictures of the film. A hundredth of a picture is
  // let go: places in the source are whole ticks, and cutting again and again rounds them.
  const pictures = (plan, t) => Math.floor(t / frame(plan) + 0.01) * frame(plan);
  // Music may go round: then its source has no end.
  const runs = part => part.kind === 'film' || part.kind === 'sound';
  const fit = (plan, part, to = plan.media[part.media].long) => (part.loop ? Infinity : Math.max(frame(plan), pictures(plan, reach(part, to))));
  const round = (plan, part) => {
    const long = plan.media[part.media]?.long;
    if (part.loop && long) part.from = ((part.from % long) + long) % long;
    return part;
  };

  // ---- Values that change with time ----------------------------------------------------------------

  const EASES = {
    line: x => x,
    in: x => x * x * x,
    out: x => 1 - (1 - x) ** 3,
    both: x => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2),
    hold: () => 0,
    back: x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,
    spring: x => (x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(12 * x)),
  };
  /** A value of a part at a moment of it: the one that is set, or what its keys say. Keys may lie outside of a part that was cut: they still lead to those inside. */
  function value(part, name, dt, usual = 0) {
    const keys = part.keys?.[name];
    if (!keys?.length) return part[name] ?? usual;
    const i = keys.findIndex(k => k[0] > dt);
    if (i === 0) return keys[0][1];
    if (i < 0) return keys.at(-1)[1];
    const [a, u, ease] = keys[i - 1], [b, v] = keys[i];
    return u + (v - u) * (EASES[ease] || EASES.both)((dt - a) / (b - a));
  }
  const moved = (keys, by) => keys && Object.fromEntries(Object.entries(keys).map(([name, list]) => [name, list.map(k => [k[0] + by, ...k.slice(1)])]));

  // ---- Where everything stands ---------------------------------------------------------------------

  const layouts = new WeakMap();
  /** The main row with the moment each part begins and ends. */
  function layout(plan) {
    let out = layouts.get(plan.main);
    if (!out) {
      let at = 0;
      out = plan.main.map(part => ({ part, at, end: at += part.long }));
      layouts.set(plan.main, out);
    }
    return out;
  }
  const rowEnd = plan => plan.rows.reduce((end, r) => r.parts.reduce((e, p) => Math.max(e, p.at + p.long), end), 0);
  /** How long the film is: it ends with its main row; what is longer over and under it is cut off. */
  /**
   * How large the pictures of a film are when its shorter side is `size` (0 for the size of its plan). Both
   * sides are multiples of `grid`; where that is coarse, the longer one follows the shorter, so nothing is stretched.
   */
  const shape = (plan, size = 0, grid = 2) => {
    const few = Math.min(plan.w, plan.h), short = size || few;
    if (grid < 4) return [plan.w, plan.h].map(x => Math.round(x * short / few / 2) * 2);
    const side = Math.max(grid, Math.floor(short / grid) * grid);
    return [plan.w, plan.h].map(x => (x === few ? side : Math.round(x / few * side / grid) * grid));
  };
  const total = plan => (plan.main.length ? layout(plan).at(-1).end : rowEnd(plan));
  /** Where a part is: { part, at, end, i } in the main row, { part, at, end, i, row } in another one. */
  function find(plan, id) {
    const i = plan.main.findIndex(p => p.id === id);
    if (i >= 0) return { ...layout(plan)[i], i, row: null };
    for (const row of plan.rows) {
      const n = row.parts.findIndex(p => p.id === id);
      if (n >= 0) return { part: row.parts[n], at: row.parts[n].at, end: row.parts[n].at + row.parts[n].long, i: n, row };
    }
    return null;
  }
  /** The part of the main row at a moment; the last one at the very end. */
  function under(plan, t) {
    const all = layout(plan), i = all.findIndex(p => t < p.end);
    return all.length ? { ...all[i < 0 ? all.length - 1 : i], i: i < 0 ? all.length - 1 : i } : null;
  }
  // A passage may take no more than there is of both its parts.
  const passage = (a, b) => (a?.next && b ? Math.min(a.next.long, a.long, b.long) : 0);

  /**
   * What is to be drawn at a moment. A passage from one part to the next stands over the place where they
   * meet and moves nothing: both parts go on a little beyond their edges, as far as their source has more.
   */
  function scene(plan, t) {
    const all = layout(plan), here = under(plan, t), out = { a: null, b: null, pass: null, p: 0, over: [] };
    const layer = (part, at, row = null) => ({ part, row, dt: t - at, src: KINDS[part.kind].source ? inside(plan, part, source(part, t - at)) : 0 });
    if (here && t < all.at(-1).end) {
      const { i } = here, before = all[i - 1], after = all[i + 1];
      const lead = passage(before?.part, here.part), tail = passage(here.part, after?.part);
      if (lead && t < here.at + lead / 2) {
        Object.assign(out, { a: layer(before.part, before.at), b: layer(here.part, here.at), pass: before.part.next, p: (t - here.at) / lead + 0.5 });
      } else if (tail && t >= here.end - tail / 2) {
        Object.assign(out, { a: layer(here.part, here.at), b: layer(after.part, after.at), pass: here.part.next, p: (t - here.end) / tail + 0.5 });
      } else out.a = layer(here.part, here.at);
    }
    // The first row is the uppermost one.
    for (const row of [...plan.rows].reverse()) {
      if (row.kind !== 'over' || row.off) continue;
      const part = row.parts.find(p => t >= p.at && t < p.at + p.long);
      if (part) out.over.push(layer(part, part.at, row));
    }
    return out;
  }
  // The source has a beginning and an end: beyond them its first and last pictures stay.
  const inside = (plan, part, s) => clamp(s, 0, Math.max(0, (plan.media[part.media]?.long ?? 0) - 1));

  /**
   * All that is heard: which track of which source, from when to when, and how loud. A piece may go on over
   * its edge while a passage lasts; fades say how long it comes and goes.
   */
  function sounds(plan) {
    const all = layout(plan), out = [], end = total(plan);
    const alone = plan.rows.some(r => r.kind === 'sound' && r.solo);
    const add = (part, at, gain, row, lead = 0, tail = 0) => {
      const s = part.sound || {};
      if (s.off || gain <= 0) return;
      const media = plan.media[part.media];
      for (const [track, own] of tracks(media, s)) {
        if (own <= 0) continue;
        const from = Math.max(0, at - lead / 2), to = Math.min(end, at + part.long + tail / 2);
        if (to <= from) continue;
        out.push({
          part, row, track, at, from, to, gain: gain * own * (s.gain ?? 1), voice: isVoice(plan, part, track),
          fadeIn: lead || num(s.in, 0), fadeOut: tail || num(s.out, 0),
          // What goes on beyond the end of the film is let out softly.
          cut: to === end && at + part.long > end + T / 20 ? Math.min(ticks(1.5), (to - from) / 3) : 0,
        });
      }
    };
    if (!plan.quiet && !alone) {
      all.forEach(({ part, at }, i) => {
        if (part.kind === 'film' && hears(plan.media[part.media])) add(part, at, plan.gain ?? 1, null, passage(all[i - 1]?.part, part), passage(part, all[i + 1]?.part));
      });
    }
    for (const row of plan.rows) {
      if (row.off || row.quiet || (alone && !(row.kind === 'sound' && row.solo))) continue;
      for (const part of row.parts) {
        if (part.kind === 'sound' || (part.kind === 'film' && hears(plan.media[part.media]))) add(part, part.at, row.gain ?? 1, row);
      }
    }
    return out;
  }
  // A recording of ours has the whole sound first, for players, and then the game and the voice apart: the
  // editor takes those that are apart. Of a file with several tracks by somebody else the first is heard
  // that this computer can read.
  function tracks(media, s = {}) {
    const all = media?.sounds || [], first = all.findIndex(x => !x.off);
    const usual = i => (media?.apart ? (i ? 1 : 0) : i === first ? 1 : 0);
    if (Number.isInteger(s.track)) return all[s.track] && !all[s.track].off ? [[s.track, 1]] : [];
    return all.flatMap((x, i) => (x.off ? [] : [[i, num(s.of?.[i], usual(i), 0, 4)]]));
  }
  /** Whether there is a sound in a source that can be heard here. */
  const hears = media => !!media?.sounds?.some(x => !x.off);
  const CODECS = { ac3: 'AC-3', eac3: 'E-AC-3' };
  /** What to say of a source nothing is heard of, and what helps. */
  const deafWords = media => {
    const codec = media.sounds.find(x => x.codec)?.codec;
    return `The launcher cannot read the sound of the file “${media.title || media.file}”${codec ? ` (${CODECS[codec] || codec.toUpperCase()})` : ''}, the clip will be without it. Save the file as MP4 with AAC sound and replace it`;
  };
  /** The sources whose sound the player waits for in vain: this computer cannot read it. */
  function deaf(plan) {
    const out = new Set(), of = part => {
      const media = plan.media[part.media];
      if ((part.kind === 'film' || part.kind === 'sound') && media?.sounds?.length && !part.sound?.off && !tracks(media, part.sound).length) out.add(media);
    };
    if (!plan.quiet) plan.main.forEach(of);
    for (const row of plan.rows) if (!row.off && !row.quiet) row.parts.forEach(of);
    return [...out];
  }
  const isVoice = (plan, part, track) => !!(part.sound?.voice ?? plan.media[part.media]?.sounds?.[track]?.voice);

  // ---- Changes -------------------------------------------------------------------------------------
  //
  // Each takes a plan and gives a new one, or the same when nothing changes.

  // What lies over and under the main row goes with the part it begins over.
  function follow(plan, next) {
    if (plan.main === next.main) return next;
    const was = layout(plan), now = new Map(layout(next).map(p => [p.part.id, p.at]));
    const end = layout(next).at(-1)?.end ?? 0;
    const moves = part => {
      if (part.free) return 0;
      let i = was.findIndex(p => part.at < p.end);
      // Beyond the end it keeps its distance to it.
      if (i < 0) return was.length ? end - was.at(-1).end : 0;
      if (now.has(was[i].part.id)) return now.get(was[i].part.id) - was[i].at;
      // Its part is gone: it waits where that began.
      while (i < was.length && !now.has(was[i].part.id)) i++;
      const to = i < was.length ? now.get(was[i].part.id) : end;
      return to - part.at;
    };
    let some = false;
    const rows = next.rows.map(row => {
      const parts = row.parts.map(part => {
        const by = moves(part);
        return by ? { ...part, at: Math.max(0, part.at + by) } : part;
      });
      const other = parts.some((p, i) => p !== row.parts[i]);
      some ||= other;
      return other ? { ...row, parts: parts.sort((a, b) => a.at - b.at) } : row;
    });
    return some ? untangle({ ...next, rows }) : next;
  }
  // Two parts of a row never lie over each other: the later one gets a row of its own.
  function untangle(plan) {
    let out = plan;
    for (const row of plan.rows) {
      let end = -1;
      for (const part of row.parts) {
        if (part.at < end) {
          out = { ...out, rows: out.rows.map(r => (r.id === row.id ? { ...r, parts: r.parts.filter(p => p !== part) } : r)) };
          out = seat(out, part, row);
        } else end = part.at + part.long;
      }
    }
    return out;
  }
  const rowKind = part => (KINDS[part.kind].sound ? 'sound' : 'over');
  const free = (row, at, long, but) => row.parts.every(p => p.id === but || at >= p.at + p.long || at + long <= p.at);
  // Puts a part into the wanted row, or the nearest one of its kind with room, or a new one beside it.
  function seat(plan, part, near = null) {
    const kind = rowKind(part), rows = plan.rows;
    const from = near ? rows.findIndex(r => r.id === near.id) : -1;
    const order = rows.map((r, i) => i).filter(i => rows[i].kind === kind && !rows[i].lock).sort((a, b) => Math.abs(a - from) - Math.abs(b - from) || a - b);
    const i = order.find(n => free(rows[n], part.at, part.long, part.id));
    if (i !== undefined) return { ...plan, rows: rows.map((r, n) => (n === i ? { ...r, parts: [...r.parts, part].sort((a, b) => a.at - b.at) } : r)) };
    const fresh = { id: newId(), kind, parts: [part] };
    // A new row of pictures lies over the others, one of sound under them.
    const at = from >= 0 ? (kind === 'over' ? from : from + 1) : kind === 'over' ? 0 : rows.length;
    return { ...plan, rows: [...rows.slice(0, at), fresh, ...rows.slice(at)] };
  }
  const withMain = (plan, main) => follow(plan, { ...plan, main });
  const withPart = (plan, at, part) =>
    at.row ? { ...plan, rows: plan.rows.map(r => (r === at.row ? { ...r, parts: r.parts.map(p => (p === at.part ? part : p)).sort((a, b) => a.at - b.at) } : r)) }
      : withMain(plan, plan.main.map(p => (p === at.part ? part : p)));
  // Rows that hold nothing any more go away, but for those the player has named.
  const tidy = plan => (plan.rows.some(r => !r.parts.length && !r.name) ? { ...plan, rows: plan.rows.filter(r => r.parts.length || r.name) } : plan);
  const locked = at => !at || at.row?.lock || at.part.lock;

  function create(size = 'tall', fps = 60, title = '') {
    const { w, h } = SIZES[size] || SIZES.tall;
    return { v: 1, title, w, h, fps, back: '#000000', media: {}, main: [], rows: [] };
  }
  function addMedia(plan, media) {
    const known = Object.entries(plan.media).find(([, m]) => m.from === media.from && m.file === media.file);
    if (known) return [plan, known[0]];
    const id = newId();
    return [{ ...plan, media: { ...plan.media, [id]: media } }, id];
  }
  /** A part that shows a source from its beginning, or from one place to another. */
  function partOf(plan, id, from = 0, to = null) {
    const m = plan.media[id], kind = m.kind === 'image' ? 'image' : m.kind === 'sound' ? 'sound' : 'film';
    const part = { id: newId(), kind, media: id, from };
    part.long = kind === 'image' ? ticks(4) : fit(plan, part, to ?? m.long);
    return part;
  }
  // A part from outside gets a name and a length of whole pictures that its source has.
  function own(plan, part) {
    const long = Math.max(frame(plan), snap(plan, part.long)), out = { ...part, id: part.id || newId(), long };
    if (runs(part)) out.long = Math.min(long, fit(plan, part));
    // Words that are large from the beginning have to stand in the picture; made larger later, they keep their lines.
    if (part.kind === 'text') out.wrap ??= (plan.h > plan.w && (part.y || 0) > -0.26 ? 0.68 : 0.88) / Math.max(1, part.size || 1);
    return out;
  }
  /**
   * Where words and banners stand when nobody has moved them. МТок, TikTok and Shorts lay their buttons over the right
   * side of a tall film, from a quarter of its height down, and the caption over its lower third: nothing is read there.
   */
  function spot(plan, what) {
    const tall = plan.h > plan.w;
    if (what === 'card') return tall ? { x: -0.065, y: 0.05, size: 0.86 } : { y: 0.3, size: 0.9 };
    return { y: tall ? 0.1 : 0.37 };
  }
  /** Puts parts into the main row before the one that stands there; at its end without a place. */
  function insert(plan, parts, i = plan.main.length) {
    const fresh = parts.map(p => own(plan, p));
    fresh.forEach(p => delete p.at);
    return fresh.length ? withMain(plan, [...plan.main.slice(0, i), ...fresh, ...plan.main.slice(i)]) : plan;
  }
  /** Lays a part over or under the main row at a moment. */
  const lay = (plan, part, at, near = null) => seat(plan, { ...own(plan, part), at: Math.max(0, snap(plan, at)) }, near);

  /** Cuts a part in two at a moment. Both still know all of their source. */
  function split(plan, id, t) {
    const at = find(plan, id);
    const d = at && snap(plan, t) - at.at;
    if (locked(at) || d <= 0 || d >= at.part.long) return plan;
    const { part } = at, left = { ...part, long: d }, right = { ...part, id: newId(), long: part.long - d, keys: moved(part.keys, -d) };
    if (!right.keys) delete right.keys;
    if (runs(part)) {
      // Backwards the first half shows the end of the piece.
      if (part.back) round(plan, left).from = Math.round(ahead(part, part.long - d));
      else right.from = Math.round(ahead(part, d));
      round(plan, right);
      round(plan, left);
    }
    delete left.next;
    // The sound comes and goes only where it did.
    if (part.sound?.out) left.sound = { ...part.sound, out: 0 };
    if (part.sound?.in) right.sound = { ...part.sound, in: 0 };
    delete right.enter;
    delete left.leave;
    if (!at.row) return withMain(plan, plan.main.flatMap(p => (p === part ? [left, right] : [p])));
    return { ...plan, rows: plan.rows.map(r => (r === at.row ? { ...r, parts: r.parts.flatMap(p => (p === part ? [left, { ...right, at: part.at + d }] : [p])) } : r)) };
  }
  /** Cuts everything that is there at a moment, or only what is chosen. */
  function splitAt(plan, t, ids = null) {
    const here = [...plan.main, ...plan.rows.flatMap(r => r.parts)].filter(p => !ids || ids.includes(p.id));
    return here.reduce((out, p) => split(out, p.id, t), plan);
  }

  /** Moves the left or the right edge of a part to a moment, as far as its source and its neighbours let it. */
  function trim(plan, id, side, t) {
    const at = find(plan, id);
    if (locked(at)) return plan;
    const { part, row } = at, one = frame(plan), media = plan.media[part.media];
    const bound = runs(part) && !part.loop ? media?.long ?? Infinity : Infinity;
    // How much longer the part can get at this side: what its source still has there. The speed before its
    // beginning is that of the source, so it is asked of a part that begins with it.
    const first = (side === 'left') !== !!part.back, whole = { ...part, from: 0 }, before = reach(whole, part.from || 0);
    const more = part.loop ? Infinity : first ? before : Math.max(0, reach(part, bound) - part.long);
    let by = side === 'left' ? at.at - snap(plan, t) : snap(plan, t) - at.end;
    const room = KINDS[part.kind].source && part.kind !== 'image' && part.kind !== 'still' ? pictures(plan, more) : Infinity;
    by = clamp(by, one - part.long, room);
    if (row) {
      const others = row.parts.filter(p => p !== part);
      const wall = side === 'left' ? Math.max(0, ...others.filter(p => p.at < part.at).map(p => p.at + p.long)) : Math.min(Infinity, ...others.filter(p => p.at > part.at).map(p => p.at));
      by = Math.min(by, side === 'left' ? part.at - wall : wall - at.end);
    }
    if (!by) return plan;
    const next = { ...part, long: part.long + by };
    if (first && runs(part)) next.from = part.loop ? Math.round(ahead(whole, before - by)) : Math.max(0, Math.round(ahead(whole, before - by)));
    round(plan, next);
    if (side === 'left') {
      if (part.keys) next.keys = moved(part.keys, by);
      if (row) next.at = part.at - by;
    }
    if (row) return withPart(plan, at, next);
    // What lies over a part keeps its place in the picture and not its distance to an edge that has moved.
    const out = withMain(plan, plan.main.map(p => (p === part ? next : p)));
    const over = side === 'left' && plan.rows.flatMap(r => r.parts).filter(p => !p.free && p.at >= at.at && p.at < at.end).map(p => p.id);
    if (!over?.length) return out;
    const stay = p => (over.includes(p.id) ? { ...p, at: Math.max(at.at, p.at + by) } : p);
    return untangle({ ...out, rows: out.rows.map(r => ({ ...r, parts: r.parts.map(stay).sort((a, b) => a.at - b.at) })) });
  }

  /** Takes parts away; the main row closes the hole. What lay over such a part and nowhere else goes with it. */
  function remove(plan, ids) {
    const gone = layout(plan).filter(p => ids.includes(p.part.id) && !p.part.lock);
    const with_ = plan.rows.filter(r => !r.lock).flatMap(r => r.parts).filter(p => !p.free && !p.lock && gone.some(g => p.at >= g.at && p.at + p.long <= g.end));
    return drop(plan, [...ids, ...with_.map(p => p.id)]);
  }
  function drop(plan, ids) {
    const gone = p => ids.includes(p.id) && !p.lock;
    const rows = plan.rows.map(r => (r.lock || !r.parts.some(gone) ? r : { ...r, parts: r.parts.filter(p => !gone(p)) }));
    const main = plan.main.filter(p => !gone(p));
    const next = { ...plan, rows };
    return tidy(main.length === plan.main.length ? (rows.some((r, i) => r !== plan.rows[i]) ? next : plan) : withMain(next, main));
  }
  /** Takes away a stretch of the main row, from one moment to another. */
  function removeBetween(plan, a, b) {
    const [from, to] = [snap(plan, Math.min(a, b)), snap(plan, Math.max(a, b))];
    if (to <= from) return plan;
    let out = plan;
    for (const t of [from, to]) {
      const p = layout(out).find(x => t > x.at && t < x.end);
      if (p) out = split(out, p.part.id, t);
    }
    return remove(out, layout(out).filter(p => p.at >= from && p.end <= to).map(p => p.part.id));
  }
  function duplicate(plan, id) {
    const at = find(plan, id);
    if (!at) return [plan, null];
    const copy = { ...at.part, id: newId() };
    if (at.row) return [seat(plan, { ...copy, at: at.end }, at.row), copy.id];
    delete copy.next;
    return [withMain(plan, [...plan.main.slice(0, at.i + 1), copy, ...plan.main.slice(at.i + 1)]), copy.id];
  }
  /** Moves a part of the main row to another place in the order. */
  function reorder(plan, id, to) {
    const i = plan.main.findIndex(p => p.id === id);
    if (i < 0 || plan.main[i].lock) return plan;
    const rest = plan.main.filter((_, n) => n !== i), n = clamp(to > i ? to - 1 : to, 0, rest.length);
    return n === i ? plan : withMain(plan, [...rest.slice(0, n), plan.main[i], ...rest.slice(n)]);
  }
  /** Moves a part of another row to a moment, into the wanted row when it has room there. */
  function shift(plan, id, t, to = null) {
    const at = find(plan, id);
    if (locked(at) || !at.row) return plan;
    const part = { ...at.part, at: Math.max(0, snap(plan, t)) }, row = plan.rows.find(r => r.id === to) || at.row;
    if (part.at === at.at && row === at.row) return plan;
    const out = { ...plan, rows: plan.rows.map(r => (r === at.row ? { ...r, parts: r.parts.filter(p => p !== at.part) } : r)) };
    return tidy(seat(out, part, row.kind === rowKind(part) ? row : at.row));
  }
  /** Takes a part out of the main row to lie over it, or puts one from above into it. */
  function lift(plan, id) {
    const at = find(plan, id);
    if (locked(at)) return plan;
    const { at: _, next: __, ...part } = at.part;
    if (!at.row) return seat(drop(plan, [id]), { ...part, at: at.at });
    if (!KINDS[part.kind].main) return plan;
    const here = under(plan, at.at), out = drop(plan, [id]);
    return insert(out, [part], here ? (at.at - here.at > here.part.long / 2 ? here.i + 1 : here.i) : 0);
  }

  /** Changes what is written in a part: fields that are null go away. Length and place have their own ways. */
  function set(plan, id, change) {
    const at = find(plan, id);
    if (!at) return plan;
    const next = { ...at.part };
    for (const [name, v] of Object.entries(change)) {
      if (v === null) delete next[name];
      else next[name] = v && typeof v === 'object' && !Array.isArray(v) && name !== 'next' ? { ...next[name], ...v } : v;
    }
    return withPart(plan, at, next);
  }
  const setPlan = (plan, change) => ({ ...plan, ...change });
  const setRow = (plan, id, change) => ({ ...plan, rows: plan.rows.map(r => (r.id === id ? { ...r, ...change } : r)) });

  /** Another speed, or a line of speeds: the part still shows the same piece of its source and gets longer or shorter. Keys stay on their pictures. */
  function pace(plan, id, speed) {
    const at = find(plan, id);
    if (locked(at) || !runs(at.part)) return plan;
    const { part } = at, to = ahead(part, part.long);
    const line = Array.isArray(speed) ? speed.map(([s, v]) => [Math.round(s), clamp(v, SLOWEST, FASTEST)]).sort((a, b) => a[0] - b[0]) : clamp(speed, SLOWEST, FASTEST);
    const next = { ...part, pace: line };
    if (line === 1) delete next.pace;
    next.long = Math.min(fit(plan, next), Math.max(frame(plan), snap(plan, reach(next, to))));
    if (at.row) {
      // There may be no room for a longer one.
      const wall = Math.min(Infinity, ...at.row.parts.filter(p => p.at > part.at).map(p => p.at));
      if (part.at + next.long > wall) {
        const out = { ...plan, rows: plan.rows.map(r => (r === at.row ? { ...r, parts: r.parts.filter(p => p !== part) } : r)) };
        return seat(out, rekey(part, next), at.row);
      }
    }
    return withPart(plan, at, rekey(part, next));
  }
  function rekey(part, next) {
    if (!part.keys) return next;
    const turn = d => {
      const s = source(part, d), t = reach(next, s);
      return Math.round(next.back ? next.long - t : t);
    };
    return { ...next, keys: Object.fromEntries(Object.entries(part.keys).map(([name, list]) => [name, list.map(k => [turn(k[0]), ...k.slice(1)])])) };
  }
  /** Slow or fast around one moment, with soft edges: the well-known look of a decisive blow. */
  function ramp(part, s, slow, before, after, soft = ticks(0.12)) {
    const usual = typeof part.pace === 'number' ? part.pace : 1;
    return [[s - before - soft, usual], [s - before, slow], [s + after, slow], [s + after + soft, usual]].map(p => [Math.round(p[0]), p[1]]).filter(p => p[0] >= 0);
  }

  /** The picture of a moment stands still for a while: it comes between the two halves of its part. */
  function freeze(plan, t, long = ticks(1)) {
    const here = under(plan, t);
    if (!here || here.part.kind !== 'film' || here.part.lock) return [plan, null];
    const at = snap(plan, t), still = { ...here.part, kind: 'still', id: newId(), from: Math.round(inside(plan, here.part, source(here.part, at - here.at))), long: Math.max(frame(plan), snap(plan, long)) };
    for (const name of ['pace', 'back', 'sound', 'next', 'keys']) delete still[name];
    const out = split(plan, here.part.id, at), i = at <= here.at ? here.i : here.i + 1;
    return [withMain(out, [...out.main.slice(0, i), still, ...out.main.slice(i)]), still.id];
  }
  /** The sound of a part becomes parts of their own, one for each track, and the picture falls silent. */
  function detach(plan, id) {
    const at = find(plan, id), media = at && plan.media[at.part.media];
    if (locked(at) || at.part.kind !== 'film' || at.part.sound?.off) return [plan, []];
    const { part } = at, ids = [];
    let out = set(plan, id, { sound: { off: true } });
    for (const [track, gain] of tracks(media, part.sound)) {
      if (gain <= 0) continue;
      const sound = { ...part.sound, track, gain: (part.sound?.gain ?? 1) * gain };
      delete sound.of;
      const own = { id: newId(), kind: 'sound', media: part.media, from: part.from, long: part.long, at: at.at, sound };
      for (const name of ['pace', 'back']) if (part[name] !== undefined) own[name] = part[name];
      if (part.keys?.gain) own.keys = { gain: part.keys.gain };
      ids.push(own.id);
      out = seat(out, own);
    }
    return [out, ids];
  }
  /** Another source for the same part: all that was done to it stays. */
  function swap(plan, id, media, from = 0) {
    const at = find(plan, id), m = plan.media[media];
    if (locked(at) || !m) return plan;
    const next = { ...at.part, media, from: Math.round(from) }, had = at.part.kind;
    if (m.kind === 'image') next.kind = 'image';
    else if (had === 'image' || had === 'still') next.kind = 'film';
    if (Array.isArray(next.pace)) delete next.pace;
    if (runs(next)) next.long = Math.min(next.long, fit(plan, next));
    return withPart(plan, at, next);
  }

  /** A passage between a part of the main row and the one after it; null takes it away. */
  function passTo(plan, id, next) {
    const i = plan.main.findIndex(p => p.id === id);
    if (i < 0 || i === plan.main.length - 1) return plan;
    const part = { ...plan.main[i] }, most = Math.min(part.long, plan.main[i + 1].long);
    if (next) part.next = { ...next, long: Math.max(2 * frame(plan), snap(plan, Math.min(next.long, most))) };
    else delete part.next;
    return { ...plan, main: plan.main.map((p, n) => (n === i ? part : p)) };
  }

  /** A key of a value at a moment of a part: a new one, or another value for the one that is there. */
  function setKey(plan, id, name, dt, v, ease) {
    const at = find(plan, id);
    if (!at) return plan;
    const list = at.part.keys?.[name] || [], near = frame(plan) / 2, old = list.find(k => Math.abs(k[0] - dt) < near);
    const key = [old ? old[0] : Math.round(dt), v, ease || old?.[2] || 'both'];
    return withPart(plan, at, { ...at.part, keys: { ...at.part.keys, [name]: [...list.filter(k => k !== old), key].sort((a, b) => a[0] - b[0]) } });
  }
  /** Sets values of a part at a moment: into the key that stands there, where it has keys, else for all of it. */
  function put(plan, id, dt, values) {
    return Object.entries(values).reduce((out, [name, v]) => (find(out, id)?.part.keys?.[name] ? setKey(out, id, name, dt, v) : set(out, id, { [name]: v })), plan);
  }
  /**
   * Cuts off some of a picture at one side: 0 left, 1 top, 2 right, 3 bottom. `to` is how much of the source is gone
   * there. What is left keeps its size and its place on the screen, though a smaller picture would be fitted anew.
   */
  function crop(plan, id, dt, side, to, main = false) {
    const at = find(plan, id), m = plan.media[at?.part.media];
    if (!at || !m?.w) return plan;
    const was = at.part.crop || [0, 0, 0, 0], next = was.map((x, i) => (i === side ? clamp(to, 0, 0.95 - was[(side + 2) % 4]) : x));
    const how = at.part.fit || (main ? 'fill' : 'fit'), pick = how === 'fill' ? Math.max : Math.min;
    const k = c => pick(plan.w / (m.w * (1 - c[0] - c[2])), plan.h / (m.h * (1 - c[1] - c[3])));
    const v = name => value(at.part, name, dt, name === 'size' ? 1 : 0), size = v('size') * k(was) / k(next), turn = v('turn') * Math.PI / 180;
    // The middle of what is left lies elsewhere in the picture.
    const flip = at.part.flip ? -1 : 1, dx = ((next[0] - next[2]) - (was[0] - was[2])) / 2 * m.w * k(was) * v('size') * flip, dy = ((next[1] - next[3]) - (was[1] - was[3])) / 2 * m.h * k(was) * v('size');
    const out = set(plan, id, { crop: next.some(x => x > 0.0005) ? next : null });
    return put(out, id, dt, { size, x: v('x') + (dx * Math.cos(turn) - dy * Math.sin(turn)) / plan.w, y: v('y') + (dx * Math.sin(turn) + dy * Math.cos(turn)) / plan.h });
  }
  function dropKey(plan, id, name, dt) {
    const at = find(plan, id), list = at?.part.keys?.[name];
    if (!list) return plan;
    const rest = list.filter(k => Math.abs(k[0] - dt) >= frame(plan) / 2), keys = { ...at.part.keys, [name]: rest };
    if (rest.length === list.length) return plan;
    const part = { ...at.part, keys };
    // The last key leaves its value behind.
    if (!rest.length) {
      part[name] = list[0][1];
      delete keys[name];
    }
    if (!Object.keys(keys).length) delete part.keys;
    return withPart(plan, at, part);
  }

  /** Moments a dragged edge likes to stop at: edges of parts, marks of the recordings, beats. */
  function stops(plan, { without = [], also = [] } = {}) {
    const out = new Set([0, ...also]);
    for (const p of layout(plan)) if (!without.includes(p.part.id)) out.add(p.at).add(p.end);
    for (const r of plan.rows) for (const p of r.parts) if (!without.includes(p.id)) out.add(p.at).add(p.at + p.long);
    for (const m of marks(plan)) out.add(m.at);
    for (const b of beats(plan)) out.add(snap(plan, b.at));
    return [...out].sort((a, b) => a - b);
  }
  /** The beats of the music, where they are in the film; `strong` begins a bar. Only music whose rhythm is known has them. */
  function beats(plan) {
    const out = [];
    for (const row of plan.rows) {
      if (row.kind !== 'sound' || row.quiet) continue;
      for (const part of row.parts) {
        const m = plan.media[part.media];
        if (!(m?.bpm > 0) || part.back || Array.isArray(part.pace)) continue;
        const pace = part.pace || 1, one = 60 / m.bpm * T / pace, first = ((m.first || 0) * T - part.from) / pace, n0 = Math.ceil(-first / one);
        for (let n = n0; first + n * one < part.long && out.length < 4000; n++) out.push({ at: Math.round(part.at + first + n * one), part: part.id, strong: ((n % 4) + 4) % 4 === 0 });
      }
    }
    return out.sort((a, b) => a.at - b.at);
  }
  const nearest = (list, t, within) => list.reduce((best, s) => (Math.abs(s - t) < Math.abs(best - t) ? s : best), Infinity) - t;
  /** The stop next to a moment, when it is near enough; otherwise the moment itself. */
  const pull = (list, t, within) => (Math.abs(nearest(list, t)) <= within ? t + nearest(list, t) : t);
  /** The marks of the recordings, where they are in the film. */
  function marks(plan) {
    const out = [];
    const of = (part, at) => {
      for (const m of plan.media[part.media]?.marks || []) {
        const d = reach(part, m.at), dt = part.back ? part.long - d : d;
        if (dt >= 0 && dt <= part.long) out.push({ kind: m.kind, at: Math.round(at + dt), part: part.id, src: m.at });
      }
    };
    for (const p of layout(plan)) if (p.part.kind === 'film') of(p.part, p.at);
    for (const r of plan.rows) for (const p of r.parts) if (p.kind === 'film') of(p, p.at);
    return out.sort((a, b) => a.at - b.at);
  }

  // ---- A plan from a file --------------------------------------------------------------------------

  /** Makes a plan of what was read: it may have been written by an older launcher or damaged. Null when it is no plan of ours. */
  function fix(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.main) || !Array.isArray(raw.rows)) return null;
    const fps = [24, 25, 30, 50, 60].includes(raw.fps) ? raw.fps : 60, one = T / fps;
    const whole = x => Math.max(0, Math.round(num(x, 0) / one) * one);
    const plan = { ...raw, fps, w: Math.round(num(raw.w, 1080, 64, 4096) / 2) * 2, h: Math.round(num(raw.h, 1920, 64, 4096) / 2) * 2, media: {} };
    if (!/^#[0-9a-f]{6}$/i.test(plan.back)) plan.back = '#000000';
    for (const [id, m] of Object.entries(raw.media || {})) {
      if (!m || typeof m !== 'object' || typeof m.file !== 'string') continue;
      plan.media[id] = { ...m, long: Math.max(0, Math.round(num(m.long, 0))), sounds: Array.isArray(m.sounds) ? m.sounds : [], marks: (Array.isArray(m.marks) ? m.marks : []).filter(k => k && Number.isFinite(k.at)) };
    }
    const seen = new Set();
    const part = (p, where) => {
      const kind = KINDS[p?.kind];
      if (!kind?.[where] || (kind.source && !plan.media[p.media])) return null;
      const out = { ...p, id: typeof p.id === 'string' && !seen.has(p.id) ? p.id : newId(), long: Math.max(one, whole(p.long)) };
      seen.add(out.id);
      if (kind.source) out.from = Math.max(0, Math.round(num(p.from, 0)));
      if (where === 'main') delete out.at;
      else out.at = whole(p.at);
      if (Array.isArray(p.pace)) {
        out.pace = p.pace.filter(x => Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1])).map(([s, v]) => [Math.round(s), clamp(v, SLOWEST, FASTEST)]).sort((a, b) => a[0] - b[0]).filter((x, i, all) => !i || x[0] > all[i - 1][0]);
        if (!out.pace.length) delete out.pace;
      } else if (p.pace !== undefined) out.pace = num(p.pace, 1, SLOWEST, FASTEST);
      if (runs(out)) out.long = Math.min(out.long, fit(plan, out));
      if (p.next && !(p.next.long > 0 && typeof p.next.kind === 'string')) delete out.next;
      if (p.keys) {
        const keys = Object.entries(p.keys).map(([name, list]) => [name, (Array.isArray(list) ? list : []).filter(k => Array.isArray(k) && Number.isFinite(k[0]) && Number.isFinite(k[1])).sort((a, b) => a[0] - b[0])]).filter(([, list]) => list.length);
        if (keys.length) out.keys = Object.fromEntries(keys);
        else delete out.keys;
      }
      return out;
    };
    plan.main = raw.main.slice(0, MOST_PARTS).map(p => part(p, 'main')).filter(Boolean);
    plan.rows = raw.rows.slice(0, MOST_ROWS).filter(r => r && Array.isArray(r.parts) && (r.kind === 'over' || r.kind === 'sound')).map(r => ({
      ...r, id: typeof r.id === 'string' && !seen.has(r.id) ? r.id : newId(), parts: r.parts.slice(0, MOST_PARTS).map(p => part(p, r.kind)).filter(Boolean).sort((a, b) => a.at - b.at),
    }));
    return untangle(plan);
  }
  /** The files a plan needs. */
  const used = plan => new Set([...plan.main, ...plan.rows.flatMap(r => r.parts)].map(p => p.media).filter(Boolean));
  /** The sources a finished film cannot do without: what is switched off is neither seen nor heard. */
  const needs = plan => [...new Set([...plan.main, ...plan.rows.filter(r => !r.off && !(r.kind === 'sound' && r.quiet)).flatMap(r => r.parts)].map(p => plan.media[p.media]).filter(Boolean))];
  /** The parts that show or sound a source. */
  const partsOf = (plan, media) => [...plan.main, ...plan.rows.flatMap(r => r.parts)].filter(p => p.media && plan.media[p.media] === media);
  /** Without the sources no part uses any more. */
  const lean = plan => ({ ...plan, media: Object.fromEntries(Object.entries(plan.media).filter(([id]) => used(plan).has(id))) });
  // What is said of a film and does not show in it.
  const WORDS = ['title', 'post', 'script', 'shot', 'cover', 'seconds', 'sent', 'ready'];
  /** A film as it is seen and heard, in a few signs: plans with the same mark make the same file, whatever is written about them. */
  function mark(plan) {
    const text = JSON.stringify(Object.entries(lean(fix(plan))).filter(([name]) => !WORDS.includes(name)));
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13);
    }
    return [a, b, text.length].map(n => (n >>> 0).toString(36)).join('.');
  }

  // ---- Steps back and forth ------------------------------------------------------------------------

  /** Remembers the steps of the player. A change that goes on, as when a slider is dragged, stays one step: say the same join for it. */
  function history(plan, most = 300) {
    let past = [], future = [], now = { plan, name: '', join: null };
    return {
      get plan() { return now.plan; },
      get undoName() { return past.length ? now.name : ''; },
      get redoName() { return future.at(-1)?.name || ''; },
      do(name, next, join = null) {
        if (next === now.plan) return false;
        if (!join || join !== now.join) {
          past.push(now);
          if (past.length > most) past.shift();
        }
        now = { plan: next, name, join };
        future = [];
        return true;
      },
      // The next change begins a step of its own.
      rest() { now.join = null; },
      undo() {
        if (!past.length) return false;
        future.push(now);
        now = past.pop();
        now.join = null;
        return true;
      },
      redo() {
        if (!future.length) return false;
        past.push(now);
        now = future.pop();
        now.join = null;
        return true;
      },
    };
  }

  const core = {
    T, SIZES, KINDS, shape, EASES, clamp, newId, ticks, seconds, frame, snap, source, span, reach, speedAt, value, layout, total, find, under, passage, scene, sounds, tracks, hears, deaf, deafWords,
    create, addMedia, partOf, spot, insert, lay, split, splitAt, trim, remove, removeBetween, duplicate, reorder, shift, lift, set, setPlan, setRow, pace, ramp, freeze, detach, swap,
    passTo, setKey, dropKey, stops, beats, pull, marks, crop, put, fix, used, needs, partsOf, lean, mark, history,
  };
  if (typeof module === 'object') module.exports = core;
  else window.cutCore = core;
})();
