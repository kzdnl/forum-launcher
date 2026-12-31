// Made of ../film-draw.js by "go run ./cmd/words launcher": change that file, not this one.
// What a film has besides pictures of the game: words, banners with a nick and a code to scan,
// and stickers. Each is drawn on a canvas of its own as large as the film shows it, so letters
// stay sharp, and is drawn again only when something about it has changed. Everything is measured
// in dots of the finished film: a small picture of it on the page has the same lines and places.
(() => {
  'use strict';
  const FONTS = { pixel: ['"Forum Pixel"', 400], sans: ['Manrope', 800] };
  // Looks of words. All of it can be changed in a part; a look only fills it in at once.
  const STYLES = {
    game: ['As in the game', { font: 'pixel', colour: '#ffffff', shade: 1, shadeColour: '#3f3f3f' }],
    outline: ['Outlined', { font: 'sans', colour: '#ffffff', edge: 0.16, edgeColour: '#000000', shade: 0.5, shadeColour: '#000000' }],
    gold: ['Gold', { font: 'pixel', colour: '#fff3a1', low: '#f0a51c', second: '#ffffff', edge: 0.12, edgeColour: '#4a2a05', shade: 1, shadeColour: '#241402' }],
    diamond: ['Diamond', { font: 'pixel', colour: '#d9fffb', low: '#2cc7c4', edge: 0.12, edgeColour: '#073b46', shade: 1, shadeColour: '#03212a' }],
    plate: ['On a plate', { font: 'sans', colour: '#0b0e15', second: '#d6410c', plate: 1, plateColour: '#ffffff' }],
    dark: ['On a dark one', { font: 'sans', colour: '#ffffff', plate: 0.72, plateColour: '#0b0e15' }],
    splash: ['Yellow caption', { font: 'pixel', colour: '#ffff00', second: '#ffffff', shade: 1, shadeColour: '#3f3f00' }],
    danger: ['Danger', { font: 'pixel', colour: '#ff5555', low: '#c01818', edge: 0.12, edgeColour: '#1d0303', shade: 1, shadeColour: '#000000' }],
    neon: ['Neon', { font: 'sans', colour: '#f2fbff', glow: 1, glowColour: '#29b6ff' }],
    subtitle: ['Subtitles', { font: 'sans', colour: '#ffffff', edge: 0.08, edgeColour: '#000000', big: 0.62 }],
  };
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
  const rgba = (hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
  // Words between two stars get the second colour: «Я *победил*».
  const plain = text => text.replace(/\*([^*\n]+)\*/g, '$1');

  // Breaks a text into lines no wider than asked. A word that is too long alone is broken as well.
  function lines(g, text, most) {
    const out = [];
    let marked = false;
    for (const line of text.split('\n')) {
      let now = [], width = 0;
      const flush = () => {
        while (now.length && !now.at(-1).text.trim()) now.pop();
        out.push(now);
        now = [];
        width = 0;
      };
      for (const word of line.split(/(\s+|\*)/)) {
        if (!word) continue;
        if (word === '*') { marked = !marked; continue; }
        let rest = word;
        while (rest) {
          let take = rest, w = g.measureText(take).width;
          if (width + w > most && width && take.trim()) { flush(); continue; }
          while (w > most && take.length > 1) w = g.measureText(take = take.slice(0, -1)).width;
          if (now.length || take.trim()) {
            now.push({ text: take, w, marked });
            width += w;
          }
          rest = rest.slice(take.length);
        }
      }
      flush();
    }
    return out;
  }

  const letters = text => plain(text).replace(/\s/g, '').length;
  /**
   * Draws words. `size` is how large they are, `zoom` how many dots of the canvas one dot of the film takes, `shown`
   * how much of them is typed. A line is `wrap` widths of the film long at the size of 1 and grows with the letters:
   * words that are made larger keep their lines.
   */
  function text(part, film, size = 1, zoom = 1, shown = 1) {
    const s = part.style || STYLES.game[1], [font, weight] = FONTS[s.font] || FONTS.sans, pixel = s.font === 'pixel', one = Math.min(film.w, film.h) / 11 * (s.big || 1);
    // Letters of the game stand on whole dots of its grid of eight.
    let em = pixel ? Math.max(8, Math.round(one * size / 8) * 8) : one * size;
    const words = s.caps ? part.text.toLocaleUpperCase('ru') : part.text, most = film.w * (part.wrap ?? 0.88) * em / one;
    const g0 = text.g ||= canvasOf(1, 1).getContext('2d'), named = () => `${weight} ${em}px ${font}, Manrope, sans-serif`;
    g0.font = named();
    // A word wider than its line makes the letters smaller; only an endless one is broken.
    const longest = Math.max(0, ...plain(words).split(/\s+/).map(w => g0.measureText(w).width));
    if (longest > most) {
      em *= Math.max(0.4, most / longest);
      if (pixel) em = Math.max(8, Math.floor(em / 8) * 8);
      g0.font = named();
    }
    const face = named(), rows = lines(g0, words, most), widths = rows.map(r => r.reduce((n, p) => n + p.w, 0));
    const high = em * (s.gap ?? (pixel ? 1.25 : 1.18)), padX = s.plate ? em * 0.32 : 0, padY = s.plate ? em * 0.14 : 0;
    const edge = (s.edge || 0) * em, drop = s.shade ? em / 8 * s.shade : 0, glow = (s.glow || 0) * em * 0.45, out = Math.ceil(edge + glow * 1.6 + drop + 2);
    const wide = Math.max(1, ...widths), w = wide + padX * 2 + out * 2, h = rows.length * high + padY * 2 + out * 2;
    const canvas = canvasOf(w * zoom, h * zoom), g = canvas.getContext('2d');
    g.scale(zoom, zoom);
    g.font = face;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const align = { left: 0, right: 1 }[s.align] ?? 0.5, start = i => out + padX + (wide - widths[i]) * align;
    if (s.plate) {
      g.fillStyle = rgba(s.plateColour || '#000000', s.plate);
      const r = pixel ? 0 : em * 0.22;
      g.beginPath();
      // One plate behind all lines, as wide as each of them.
      rows.forEach((row, i) => row.length && g.roundRect(start(i) - padX, out + i * high, widths[i] + padX * 2, high + padY * 2, r));
      g.fill();
    }
    const total = letters(words), typed = Math.ceil(total * shown);
    // Edge, shade and letters are three walks over the same words, so no letter lies on the edge of the one before it.
    const walk = draw => {
      let seen = 0;
      rows.forEach((row, i) => {
        let x = start(i);
        const y = out + padY + (i + 0.5) * high + (pixel ? em / 16 : em * 0.03);
        for (const p of row) {
          let t = p.text;
          const n = t.replace(/\s/g, '').length;
          if (seen + n > typed) t = [...t].slice(0, Math.max(0, typed - seen)).join('');
          seen += n;
          if (t.trim()) draw(t, pixel ? Math.round(x) : x, pixel ? Math.round(y) : y, p.marked);
          x += p.w;
        }
      });
    };
    if (glow) {
      g.shadowColor = s.glowColour || s.colour;
      g.fillStyle = s.glowColour || s.colour;
      for (const far of [1.6, 0.8]) {
        g.shadowBlur = glow * far * zoom;
        walk((t, x, y) => g.fillText(t, x, y));
      }
      g.shadowBlur = 0;
      g.shadowColor = 'transparent';
    }
    if (drop) {
      g.fillStyle = g.strokeStyle = s.shadeColour || '#000000';
      g.lineWidth = edge * 2;
      walk((t, x, y) => {
        if (edge) g.strokeText(t, x + drop, y + drop);
        g.fillText(t, x + drop, y + drop);
      });
    }
    if (edge) {
      g.strokeStyle = s.edgeColour || '#000000';
      g.lineWidth = edge * 2;
      walk((t, x, y) => g.strokeText(t, x, y));
    }
    walk((t, x, y, marked) => {
      const top = marked ? s.second || '#ffd84a' : s.colour || '#ffffff', low = marked ? null : s.low;
      if (low) {
        const paint = g.createLinearGradient(0, y - em * 0.4, 0, y + em * 0.45);
        paint.addColorStop(0, top);
        paint.addColorStop(0.45, top);
        paint.addColorStop(pixel ? 0.5 : 1, low);
        paint.addColorStop(1, low);
        g.fillStyle = paint;
      } else g.fillStyle = top;
      g.fillText(t, x, y);
    });
    return canvas;
  }

  // ---- A code to scan ------------------------------------------------------------------------------
  //
  // ISO/IEC 18004: bytes, correction level M, versions 1 to 10, which is up to 213 bytes: any address
  // fits. Nothing is asked from anybody for it, so it works without the network.

  const BLOCKS = [0, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1]];
  const CROSSES = [0, [], [18], [22], [26], [30], [34], [22, 38], [24, 42], [26, 46], [28, 50]];
  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x = x << 1 ^ (x > 127 ? 0x11d : 0);
  }
  const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
  function correction(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) gen = [...gen, 0].map((g, j) => g ^ times(gen[j - 1] || 0, EXP[i]));
    const rest = [...data, ...Array(n).fill(0)];
    for (let i = 0; i < data.length; i++) {
      const head = rest[i];
      if (head) gen.forEach((g, j) => { rest[i + j] ^= times(g, head); });
    }
    return rest.slice(data.length);
  }
  // The remainder that guards the small fields of the code.
  function guard(value, poly, bits) {
    let rest = value << bits;
    for (let i = 31 - Math.clz32(rest); i >= bits; i = 31 - Math.clz32(rest)) rest ^= poly << (i - bits);
    return value << bits | rest;
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  // How hard a code is to read: long runs, squares, shapes like its corners, too much of one colour.
  function hard(m) {
    const n = m.length, at = (x, y) => m[y][x];
    let sum = 0, black = 0;
    for (const get of [at, (x, y) => at(y, x)]) {
      for (let y = 0; y < n; y++) {
        let run = 1, line = '';
        for (let x = 0; x < n; x++) {
          line += get(x, y);
          if (x && get(x, y) === get(x - 1, y)) run++;
          else run = 1;
          if (run === 5) sum += 3;
          else if (run > 5) sum++;
        }
        for (const shape of ['10111010000', '00001011101']) for (let i = line.indexOf(shape); i >= 0; i = line.indexOf(shape, i + 1)) sum += 40;
      }
    }
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        black += at(x, y);
        if (x && y && at(x, y) === at(x - 1, y) && at(x, y) === at(x, y - 1) && at(x, y) === at(x - 1, y - 1)) sum += 3;
      }
    }
    return sum + Math.floor(Math.abs(black * 20 - n * n * 10) / (n * n)) * 10;
  }
  /** The code of a text: rows of ones and zeros, or null when it is too long. */
  function code(text) {
    const bytes = [...new TextEncoder().encode(text)];
    const version = BLOCKS.findIndex((b, v) => v && bytes.length + (v > 9 ? 3 : 2) <= b[1] * b[2] + (b[3] || 0) * (b[2] + 1));
    if (version < 1) return null;
    const [ec, few, long, more = 0] = BLOCKS[version], room = few * long + more * (long + 1);
    let bits = `0100${bytes.length.toString(2).padStart(version > 9 ? 16 : 8, '0')}${bytes.map(b => b.toString(2).padStart(8, '0')).join('')}`;
    bits = `${bits}0000`.slice(0, room * 8);
    bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
    const data = bits.match(/.{8}/g).map(b => parseInt(b, 2));
    for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
    const blocks = [];
    for (let i = 0, at = 0; i < few + more; i++) blocks.push(data.slice(at, at += i < few ? long : long + 1));
    const checks = blocks.map(b => correction(b, ec)), stream = [];
    for (let i = 0; i <= long; i++) for (const b of blocks) if (i < b.length) stream.push(b[i]);
    for (let i = 0; i < ec; i++) for (const c of checks) stream.push(c[i]);

    const n = 17 + version * 4, base = Array.from({ length: n }, () => Array(n).fill(null));
    const put = (x, y, v) => { if (base[y]?.[x] !== undefined) base[y][x] = v; };
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        put(cx + x, cy + y, d === 4 || d === 2 ? 0 : 1);
      }
    }
    const crosses = version > 1 ? [6, ...CROSSES[version]] : [];
    for (const cy of crosses) for (const cx of crosses) {
      if (base[cy][cx] !== null) continue;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) put(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) === 1 ? 0 : 1);
    }
    for (let i = 8; i < n - 8; i++) base[6][i] = base[i][6] = 1 - i % 2;
    const small = (mask, m) => {
      const f = guard(mask, 0x537, 10) ^ 0x5412;
      for (let i = 0; i < 15; i++) {
        const bit = f >> i & 1;
        m[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = bit;
        m[8][i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i] = bit;
      }
      m[n - 8][8] = 1;
    };
    small(0, base);
    if (version > 6) {
      const v = guard(version, 0x1f25, 12);
      for (let i = 0; i < 18; i++) base[Math.floor(i / 3)][n - 11 + i % 3] = base[n - 11 + i % 3][Math.floor(i / 3)] = v >> i & 1;
    }
    const free = [];
    for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right--;
      for (let i = 0; i < n; i++) for (const x of [right, right - 1]) {
        const y = up ? n - 1 - i : i;
        if (base[y][x] === null) free.push([x, y]);
      }
    }
    let best = null, least = Infinity;
    MASKS.forEach((mask, k) => {
      const m = base.map(r => [...r]);
      free.forEach(([x, y], i) => { m[y][x] = ((stream[i >> 3] ?? 0) >> (7 - i % 8) & 1) ^ (mask(x, y) === 0 ? 1 : 0); });
      small(k, m);
      const score = hard(m);
      if (score < least) [best, least] = [m, score];
    });
    return best;
  }

  // ---- Banners -------------------------------------------------------------------------------------

  const CARDS = {
    invite: ['Play with me', { title: 'Play with me', text: '', face: true, tone: '#46abff' }],
    server: ['Server', { title: 'Our server', text: '', tone: '#ffc933' }],
    channel: ['Subscription', { title: 'Subscribe', text: '', face: true, tone: '#ff5a6e' }],
    line: ['Stripe', { title: '', text: '', shape: 'line', tone: '#46abff' }],
    mcdev: ['mcDev', { title: '', text: 'mcdev.su', logo: true, tone: '#0068ff' }],
  };
  // The word of the logo in a field of 600 by 126, as the site has it: the letters and the bar of the d.
  const LOGO = [
    'M79.1 42.4C87.3 34.2 95.1 29.2 107.3 29.2C115.4 29.2 124.1 32.6 129.7 38.5C134.6 43.6 139.5 54.5 139.5 60.8V125.9H108.1V64.9C108.1 60.3 103.8 55.7 97.8 55.7C94.2 55.7 91.4 56.5 88.9 59.3C87.2 61.2 85.1 66.9 85.1 68.2V125.9H54.7V67.3C54.7 61.2 50.6 55.7 44.3 55.7C36.3 55.7 31.3 63 31.3 68.9V125.9H0V31.9H22.1L26.3 41.6C34.3 34 41.9 29.2 53.2 29.2C64.1 29.2 72.6 34.1 79.1 42.4zM255.3 69.3H224.4C220.5 61.7 215.8 57.1 206.6 57.1C194.9 57.1 187.8 66.3 187.8 77.6C187.8 88.8 195.3 97.9 206.8 97.9C215.9 97.9 221.3 92.4 224.6 84.7H255.6C252.2 98 249.4 106 238.3 115.3C229.7 122.3 217.6 125.9 206.5 125.9C178 125.9 156.5 106 156.5 76.9C156.5 48.2 178.7 29.1 206.7 29.1C217.9 29.1 229.6 32.4 238.3 39.5C249.2 48.2 251.9 56.6 255.3 69.3zM493.8 84.9H426C428.9 94.5 433.1 100.8 444.4 100.8C452.3 100.8 456.7 98 461.2 92.1H492.5C484.1 113.6 468.2 125.9 444.6 125.9C416.8 125.9 395.2 105.3 395.2 77.2C395.2 48.7 416.8 29 445.1 29C473 29 494.1 48.6 494.1 77.1C494.1 79.9 493.9 82.2 493.8 84.9zM426.2 67.5H463.5C459.3 58.3 455.5 53.7 444.5 53.7C433.6 53.7 430.3 58.9 426.2 67.5zM498.1 31.9H532.5L549.6 85.8L566.6 31.9H600L563.4 125.9H535.2L498.1 31.9zM321.6 125.9A50.4 50.4 0 1 1 367.3 54.2z',
    'M373.4 0H406.1L356.4 125.9H321.2z',
  ];
  const shade = (hex, k) => `#${[1, 3, 5].map(i => Math.round(Math.min(255, Math.max(0, parseInt(hex.slice(i, i + 2), 16) * (k < 1 ? k : 1) + (k > 1 ? (255 - parseInt(hex.slice(i, i + 2), 16)) * (k - 1) : 0)))).toString(16).padStart(2, '0')).join('')}`;
  /** Draws a banner: a plate of the game with a face, two lines and a code to scan. `pics` are the pictures it may need. */
  function card(part, film, size = 1, zoom = 1, pics = {}) {
    const line = part.shape === 'line', u = Math.max(1, Math.round(Math.min(film.w, film.h) / 270 * size * (line ? 0.8 : 1))), tone = part.tone || '#46abff';
    const qr = !line && part.link ? code(part.link) : null, g0 = text.g ||= canvasOf(1, 1).getContext('2d');
    const big = 16 * u, little = 8 * u * (line ? 1 : 1.25), most = Math.min(film.w * 0.9, 250 * u), face = part.face && !line ? 32 * u : 0;
    // Dots of the code are whole and no smaller than a phone can read from a screen.
    const dot = qr ? Math.max(2, Math.round((qr.length > 33 ? 58 : 52) * u / (qr.length + 4))) : 0, square = qr ? dot * (qr.length + 4) : 0;
    const pad = 7 * u, gap = 6 * u, room = most - pad * 2 - (face && face + gap) - (square && square + gap);
    const fitted = (words, usual, weight = 'pixel') => {
      for (let em = usual; ; em -= Math.max(1, usual / 12)) {
        g0.font = `${FONTS[weight][1]} ${em}px ${FONTS[weight][0]}, Manrope, sans-serif`;
        const w = g0.measureText(words).width;
        if (w <= room || em < usual / 2) return { words, font: g0.font, w: Math.min(w, room), em };
      }
    };
    const logo = em => ({ logo: true, w: Math.min(em * 600 / 126, room), em: Math.min(em, room * 126 / 600) });
    const title = part.logo ? logo(line ? little : big) : part.title ? fitted(part.title, line ? little * 1.25 : big) : null, under = part.text ? fitted(part.text, line ? little * 1.25 : little * 1.2) : null;
    const words = line ? (title?.w || 0) + (under ? under.w + (title ? gap : 0) : 0) : Math.max(title?.w || 0, under?.w || 0);
    const w = Math.ceil(pad * 2 + (face && face + gap) + words + (square && square + gap)), h = Math.ceil(line ? little * 1.25 + pad * 1.2 : Math.max(face, square, (title ? big : 0) + (under ? little * 1.2 + gap * 0.6 : 0)) + pad * 2);
    const canvas = canvasOf((w + 2 * u) * zoom, (h + 2 * u) * zoom), g = canvas.getContext('2d');
    g.scale(zoom, zoom);
    // The plate: corners cut by one step, light from above and a stripe of the chosen colour.
    const box = (x, y, bw, bh, c) => { g.fillStyle = c; g.fillRect(x, y, bw, bh); };
    const cut = (x, y, bw, bh, c) => { box(x + u, y, bw - 2 * u, bh, c); box(x, y + u, bw, bh - 2 * u, c); };
    cut(2 * u, 2 * u, w, h, 'rgba(0,0,0,.45)');
    cut(0, 0, w, h, '#05070b');
    box(u, u, w - 2 * u, h - 2 * u, '#161c29');
    box(u, u, w - 2 * u, u, '#3a4459');
    box(u, u, u, h - 2 * u, '#2a3346');
    box(u, h - 2 * u, w - 2 * u, u, '#0c1018');
    box(2 * u, h - 3 * u, w - 4 * u, u, tone);
    let x = pad;
    g.imageSmoothingEnabled = false;
    if (face) {
      const y = Math.round((h - face) / 2);
      box(x - u, y - u, face + 2 * u, face + 2 * u, '#05070b');
      if (pics.face) g.drawImage(pics.face, x, y, face, face);
      else {
        // Nobody's head: a plain one of ours.
        box(x, y, face, face, '#c58f66');
        box(x, y, face, face / 4, '#4a3020');
        for (const [white, blue] of [[1, 2], [6, 5]]) { box(x + face / 8 * white, y + face / 2, face / 8, face / 8, '#fff'); box(x + face / 8 * blue, y + face / 2, face / 8, face / 8, '#3c5fc0'); }
        box(x + face / 8 * 3, y + face / 8 * 6, face / 4, face / 8, '#8a5a3c');
      }
      x += face + gap;
    }
    g.textBaseline = 'middle';
    const write = (t, tx, ty, c) => {
      if (t.logo) {
        const k = t.em / 126;
        for (const [off, colours] of [[t.em / 10, ['rgba(0,0,0,.6)', 'rgba(0,0,0,.6)']], [0, ['#ffffff', '#0068ff']]]) {
          LOGO.forEach((d, i) => {
            g.save();
            g.translate(tx + off, ty - t.em / 2 + off);
            g.scale(k, k);
            g.fillStyle = colours[i];
            g.fill(new Path2D(d));
            g.restore();
          });
        }
        return;
      }
      g.font = t.font;
      g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillText(t.words, tx + t.em / 8, ty + t.em / 8, room);
      g.fillStyle = c;
      g.fillText(t.words, tx, ty, room);
    };
    if (line) {
      if (title) write(title, x, h / 2 - u / 2, shade(tone, 1.35));
      if (under) write(under, x + (title ? title.w + gap : 0), h / 2 - u / 2, '#ffffff');
    } else if (title && under) {
      const all = title.em + under.em + gap * 0.6, top = (h - all) / 2 - u;
      write(title, x, top + title.em / 2, '#ffffff');
      write(under, x, top + title.em + gap * 0.6 + under.em / 2, shade(tone, 1.35));
    } else if (title || under) write(title || under, x, h / 2 - u, title ? '#ffffff' : shade(tone, 1.35));
    if (qr) {
      const left = w - pad - square, top = Math.round((h - square) / 2);
      box(left, top, square, square, '#ffffff');
      g.fillStyle = '#0a0c11';
      qr.forEach((row, y) => row.forEach((on, i) => on && g.fillRect(left + (i + 2) * dot, top + (y + 2) * dot, dot, dot)));
    }
    return canvas;
  }

  // Pictures of a film that lie in the launcher itself.
  const STICKERS = {
    mcdev: 'mcDev',
    diamond_sword: 'Diamond Sword', netherite_sword: 'Netherite Sword', mace: 'Mace', trident: 'Trident', bow: 'Bow', totem_of_undying: 'Totem', enchanted_golden_apple: 'Enchanted Golden Apple', golden_apple: 'Golden Apple',
    ender_pearl: 'Ender Pearl', ender_eye: 'Eye of Ender', wind_charge: 'Wind Charge', tnt: 'TNT', firework_rocket: 'Firework Rocket', netherite_helmet: 'Netherite Helmet', golden_helmet: 'Golden Helmet', elytra: 'Elytra',
    diamond: 'Diamond', emerald: 'Emerald', nether_star: 'Nether Star', heart_of_the_sea: 'Heart of the Sea', amethyst_shard: 'Amethyst Shard', dragon_egg: 'Dragon Egg', creeper_head: 'Creeper Head', skeleton_skull: 'Skull',
    player_head: 'Player Head', cake: 'Cake', chest: 'Chest', enchanted_book: 'Enchanted Book', goat_horn: 'Goat Horn', clock: 'Clock', compass: 'Compass', anvil: 'Anvil', grass_block: 'Grass Block', blaze_powder: 'Blaze Powder',
  };

  window.filmDraw = { FONTS, STYLES, CARDS, STICKERS, text, card, code, letters, plain, canvasOf };
})();
