// Made of ../cut-panel.js by "go run ./cmd/words launcher": change that file, not this one.
// Beside the picture of the editor: what can be added to a film, and all that can be changed about what
// is chosen in it. A field reads its value from the film and gives a changed film back, so it shows the
// truth after any step, and one field may stand for many chosen parts at once.
(() => {
  'use strict';
  const core = window.cutCore, eng = window.filmEngine, gl = window.filmGL, draw = window.filmDraw, snd = window.filmSound, { T, clamp, ticks } = core, { clock, SIGNS } = window.cutLine;
  const node = html => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  let uid = 0;
  const phone = () => s.os === 'android';
  const comma = (v, digits) => v.toFixed(digits).replace('.', ',').replace(/^-(0(,0+)?)$/, '$1');
  const SWATCHES = { '#ffffff': 'White', '#0b0e15': 'Black', '#ff5a6e': 'Red', '#ff9a3c': 'Orange', '#ffc933': 'Yellow', '#7ddc5a': 'Green', '#2cc7c4': 'Turquoise', '#46abff': 'Light Blue', '#9a72f0': 'Purple', '#ff7ad0': 'Pink' };
  const SHELVES = [
    ['ready', 'wand', 'Ready-made'], ['film', 'film', 'Videos'], ['text', 'type', 'Text'], ['sound', 'sound', 'Sound'],
    ['fx', 'sparkles', 'Effects'], ['sticker', 'sticker', 'Stickers'], ['card', 'card', 'Plates'], ['whole', 'sliders', 'Video'],
  ];
  const TABS = {
    film: [['place', 'crop', 'Frame'], ['pace', 'timer', 'Speed'], ['look', 'contrast', 'Color'], ['sound', 'volume', 'Sound'], ['move', 'move', 'Motion'], ['key', 'pipette', 'Background']],
    still: [['place', 'crop', 'Frame'], ['look', 'contrast', 'Color'], ['move', 'move', 'Motion'], ['key', 'pipette', 'Background']],
    image: [['place', 'crop', 'Frame'], ['look', 'contrast', 'Color'], ['move', 'move', 'Motion'], ['key', 'pipette', 'Background']],
    colour: [['colour', 'palette', 'Color'], ['place', 'crop', 'Frame'], ['move', 'move', 'Motion']],
    text: [['words', 'type', 'Text'], ['style', 'brush', 'Kind'], ['place', 'crop', 'Place'], ['move', 'move', 'Motion']],
    card: [['card', 'card', 'Plate'], ['place', 'crop', 'Place'], ['move', 'move', 'Motion']],
    sticker: [['item', 'sticker', 'Sticker'], ['place', 'crop', 'Place'], ['move', 'move', 'Motion']],
    fx: [['fx', 'sparkles', 'Effect']],
    sound: [['sound', 'volume', 'Sound'], ['pace', 'timer', 'Speed']],
  };
  const KIND = {
    film: ['Videos', 'videos'], still: ['Freeze frame', 'freeze frames'], image: ['Picture', 'pictures'], colour: ['Background', 'background'], text: ['Caption', 'captions'],
    card: ['Plate', 'plates'], sticker: ['Sticker', 'stickers'], fx: ['Effect', 'effects'], sound: ['Sound', 'sounds'],
  };
  const EASES = { both: 'Smooth', line: 'Evenly', in: 'Speed up', out: 'Slow down', back: 'With a jerk', spring: 'Spring', hold: 'At once' };
  const DIRS = [['left', 'To the left', 'back'], ['right', 'To the right', 'next'], ['up', 'Up', 'arrow-up'], ['down', 'Down', 'down']];
  // Who made the music that is not said to be of somebody else.
  const OURS = 'mcDev';
  const MOODS = { epic: 'Powerful', drive: 'Fast', fun: 'Cheerful', adventure: 'Adventure', calm: 'Calm', dark: 'Dark' };
  // Words that are ready to be put into a film.
  const TEXTS = [
    ['Heading', 'outline', { text: 'Heading', size: 1.5, y: -0.2, enter: ['pop', 0.35] }],
    ['Caption at the bottom', 'subtitle', { text: 'Caption at the bottom', y: 0.36, enter: ['fade', 0.15] }],
    ['Typed out', 'dark', { text: 'Types itself…', y: 0.2, enter: ['type', 1.2] }],
    ['Falls', 'gold', { text: 'BOOM', size: 2, enter: ['drop', 0.6] }],
    ['Countdown 3-2-1', 'danger', { count: ['3', '2', '1'], size: 2.6, enter: ['zoom', 0.25] }],
  ];
  const LONG = { punch: 0.6, flash: 0.5, shake: 0.7, glitch: 0.6, rgb: 0.7, invert: 0.4 };
  const calm = () => window.forumLooks.calm;

  // ---- Small pictures of filters, effects and passages, made of the film itself -------------------------------

  class Samples {
    constructor(cut) { Object.assign(this, { cut, canvas: new OffscreenCanvas(2, 2), pics: null, of: '' }); }
    async image(part, dt) {
      const { cut } = this, media = cut.plan.media[part?.media];
      if (!media || media.kind === 'sound') return null;
      try {
        if (media.kind === 'image') return (await cut.sources.open(eng.nameOf(media))).image;
        return await cut.sources.still(eng.nameOf(media), clamp(part.kind === 'still' ? part.from : core.source(part, dt), 0, Math.max(0, media.long - 1)), 240);
      } catch {
        return null;
      }
    }
    /** What they are made of: the part that is changed, and the one after it. True when that has changed. */
    async base(id = null) {
      const { cut } = this, { plan } = cut, own = id && core.find(plan, id), last = plan.main[plan.main.length - 1];
      // An effect has no picture of its own: it is shown over what lies under it.
      const at = own && plan.media[own.part.media] ? own : core.under(plan, cut.now) || (last && core.find(plan, last.id)), next = at && !at.row ? plan.main[at.i + 1] : null;
      const dt = at ? clamp(cut.now - at.at, 0, at.part.long) : 0, of = `${at?.part.id}@${Math.round(dt / T * 2)}@${next?.id}`;
      if (of === this.of && this.pics) return false;
      const [a, b] = await Promise.all([this.image(at?.part, cut.joint ? at.part.long - T / 5 : dt), this.image(next, T / 5)]);
      this.of = of;
      this.pics = [a || this.plain('#2f5d9a', '#0b1a33'), b || this.plain('#b2660f', '#33170b')];
      return true;
    }
    plain(from, to) {
      const canvas = draw.canvasOf(64, 48), g = canvas.getContext('2d'), paint = g.createLinearGradient(0, 0, 64, 48);
      paint.addColorStop(0, from);
      paint.addColorStop(1, to);
      g.fillStyle = paint;
      g.fillRect(0, 0, 64, 48);
      return canvas;
    }
    paint(to, { look, pass, fx, more, p = 0.45, t = 1, k = 0.8 }) {
      const g = this.painter ||= new gl.Painter(this.canvas), [a, b] = this.pics, w = to.width, h = to.height;
      if (g.lost) return;
      g.size(w, h);
      g.begin('#000000');
      const put = (image, key, onto) => {
        const s = Math.max(w / image.width, h / image.height);
        g.layer({ texture: g.texture(key, image), x: w / 2, y: h / 2, w: image.width * s, h: image.height * s, look: look ? gl.look({ look }) : null, dot: [1 / image.width, 1 / image.height] }, onto);
      };
      put(a, 'a', 0);
      if (pass) {
        g.clear(1, '#000000');
        put(b, 'b', 1);
        g.pass({ kind: pass, ...more }, p, t);
      }
      if (fx) g.effect(fx, t, p, k);
      g.end(true);
      to.getContext('2d').drawImage(this.canvas, 0, 0, w, h);
    }
    close() { this.painter?.close(); }
  }

  // ---- Listening to a sound of a list ----------------------------------------------------------------------------

  class Taste {
    constructor(cut) { Object.assign(this, { cut, on: null }); }
    /** Plays a source from its beginning, or falls silent when it plays already. */
    async play(id, open, b) {
      const again = this.on?.id === id;
      this.stop();
      if (again) return;
      this.cut.player.pause();
      const on = this.on = { id, b, nodes: new Set() };
      b?.setAttribute('aria-pressed', 'true');
      if (b) b.innerHTML = icon('pause');
      try {
        this.ctx ||= new AudioContext({ sampleRate: snd.RATE });
        await this.ctx.resume();
        const pcm = await open();
        let head = this.ctx.currentTime + 0.05;
        const n = Math.min(pcm.long, snd.RATE * 45);
        for (let at = 0; at < n && this.on === on; at += snd.RATE) {
          const sides = await pcm.take(at, Math.min(snd.RATE, n - at)), buffer = new AudioBuffer({ length: sides[0].length, numberOfChannels: 2, sampleRate: snd.RATE }), source = this.ctx.createBufferSource();
          if (this.on !== on) return;
          sides.forEach((side, c) => buffer.copyToChannel(side, c));
          source.buffer = buffer;
          source.connect(this.ctx.destination);
          head = Math.max(head, this.ctx.currentTime + 0.02);
          source.start(head);
          on.nodes.add(source);
          head += buffer.duration;
          while (this.on === on && head - this.ctx.currentTime > 1.5) await new Promise(done => setTimeout(done, 120));
        }
        while (this.on === on && this.ctx.currentTime < head) await new Promise(done => setTimeout(done, 80));
      } catch (err) {
        if (this.on === on) toast(String(err?.message || err), true);
      }
      if (this.on === on) this.stop();
    }
    stop() {
      const { on } = this;
      this.on = null;
      if (!on) return;
      for (const n of on.nodes) n.stop();
      if (on.b) {
        on.b.setAttribute('aria-pressed', 'false');
        on.b.innerHTML = icon('play');
      }
    }
    close() {
      this.stop();
      this.ctx?.close();
    }
  }

  class Panel {
    constructor(cut, root, shelf) {
      Object.assign(this, { cut, root, shelf, tabs: {}, fields: [], open: new Set(), key: null, pick: '', adding: true, over: false, sounds: 'made', samples: new Samples(cut), taste: new Taste(cut), many: 12, ready: null });
      root.innerHTML = `<nav class="cut-shelves" aria-label="What to add"><button type="button" data-shelf="part" hidden>${icon('settings')}<span>Set up</span></button>${SHELVES.map(([id, sign, words]) => `<button type="button" data-shelf="${id}">${icon(sign)}<span>${words}</span></button>`).join('')}</nav>
        <div class="cut-side"><header class="cut-head"></header><div class="cut-body" tabindex="-1"></div></div>`;
      this.head = root.querySelector('.cut-head');
      this.body = root.querySelector('.cut-body');
      root.addEventListener('click', ev => {
        const b = ev.target.closest('[data-shelf]');
        if (ev.target.closest('.cut-shut')) return void root.classList.add('is-shut');
        if (!b) return;
        // On a phone the same button closes the sheet.
        const { shelf } = b.dataset, part = shelf === 'part', same = part ? !this.adding : this.adding && this.shelf === shelf;
        root.classList.toggle('is-shut', same && !root.classList.contains('is-shut'));
        this.adding = !part;
        if (!part) this.shelf = shelf;
        this.refresh();
      });
      this.small = window.matchMedia('(max-width: 759px), (max-height: 520px)');
      cut.lib.onChange = () => this.redraw();
    }
    close() {
      this.voices?.close();
      this.taste.close();
      this.samples.close();
      this.cut.lib.onChange = null;
    }

    // ---- What stands here ----------------------------------------------------------------------------------------

    /** Follows the film: another choice brings other fields, another value only changes what they show. */
    refresh() {
      const { cut } = this, pick = `${cut.joint || ''}|${cut.row || ''}|${[...cut.chosen].join()}`;
      if (pick !== this.pick) {
        this.pick = pick;
        this.adding = pick === '||';
        this.root.querySelector('[data-shelf="part"]').hidden = this.adding;
        // A sheet would cover the rows on a phone, where the part has just been taken: a button there opens it.
        if (!this.adding && !this.small.matches) this.root.classList.remove('is-shut');
      }
      const { picks } = cut, kinds = new Set(picks.map(p => p.part.kind));
      this.mode = this.adding ? 'shelf' : cut.joint ? 'joint' : cut.row ? 'row' : 'part';
      this.kind = picks[0]?.part.kind;
      // The fields are for those of the kind that was chosen first.
      this.ids = picks.filter(p => p.part.kind === this.kind).map(p => p.part.id);
      const key = this.mode === 'shelf' ? `shelf ${this.shelf} ${this.shelf === 'film' ? Object.keys(cut.plan.media).join() : ''}${this.shelf === 'sound' ? this.sounds : ''}${this.shelf === 'ready' ? cut.plan.ready : ''}`
        : this.mode === 'part' ? `part ${this.ids.join()} ${this.tab} ${[...kinds].join()} ${cut.plan.media[picks[0].part.media]?.file}` : `${this.mode} ${pick}`;
      if (key === this.key) return this.update();
      this.redraw(key);
    }
    get tab() {
      const list = TABS[this.kind] || [], own = this.tabs[this.kind];
      return list.some(t => t[0] === own) ? own : list[0]?.[0];
    }
    redraw(key = this.key) {
      const same = key === this.key, top = this.body.scrollTop, focus = this.root.contains(document.activeElement) ? document.activeElement : null, spot = focus?.dataset.shelf ? `[data-shelf="${focus.dataset.shelf}"]` : focus?.dataset.tab ? `[data-tab="${focus.dataset.tab}"]` : null;
      if (key?.startsWith('shelf sound') === false && !this.voices?.step) this.voices?.close();
      this.key = key;
      this.fields = [];
      this.body.replaceChildren();
      for (const b of this.root.querySelectorAll('[data-shelf]')) b.setAttribute('aria-pressed', String(this.mode === 'shelf' ? b.dataset.shelf === this.shelf : b.dataset.shelf === 'part'));
      const parts = this.mode === 'shelf' ? this[`shelf_${this.shelf}`]() : this.mode === 'joint' ? this.joint() : this.mode === 'row' ? this.row() : this.part();
      this.body.append(...parts.filter(Boolean));
      this.root.dataset.mode = this.mode;
      this.body.scrollTop = same ? top : 0;
      this.update();
      if (spot) this.root.querySelector(spot)?.focus({ preventScroll: true });
    }
    update() {
      const { plan } = this.cut;
      if (this.mode === 'part' && !this.ids.every(id => core.find(plan, id))) return;
      for (const f of this.fields) {
        const off = !!f.when && !f.when(plan);
        if (f.hidden !== off) f.hidden = off;
        if (!off) f.renew?.(plan);
      }
    }
    /** The film stands at another moment: values with keys are other ones there. */
    moment() {
      if (this.mode === 'part' || this.mode === 'joint') this.update();
      this.paintSamples();
    }
    title(sign, words, more = '') { this.head.innerHTML = `${icon(sign)}<h2>${e(words)}</h2>${more}<button type="button" class="icon-btn small cut-shut" aria-label="To the tracks" title="To the tracks">${icon('down')}</button>`; }

    // ---- Fields ----------------------------------------------------------------------------------------------------

    put(name, plan, join = null) { this.cut.do(name, plan, join); }
    keep(el, o = {}) {
      el.when = o.when;
      this.fields.push(el);
      return el;
    }
    /** A number with a slider: { name, get, set, low, high, usual, unit, k, digits, log, key, least, most }. */
    slide(o) {
      const { cut } = this, id = `cf${++uid}`, { low, high, usual = 0, k = 100, unit = '%', digits = 0, log = false, least = low, most = high } = o, join = `${id}`;
      const to = v => (log ? Math.log(clamp(v, low, high) / low) / Math.log(high / low) : v), from = x => (log ? low * (high / low) ** x : x);
      const el = node(`<div class="cut-field cut-slide"><label for="${id}">${e(o.name)}</label><span class="cut-tail">${o.key ? `<button type="button" class="cut-keyb" aria-pressed="false">${icon('key')}</button>` : ''}<button type="button" class="cut-back" aria-label="Back to the usual: ${e(o.name)}" title="Back to the usual">${icon('undo')}</button><input class="cut-num" type="text" inputmode="decimal" autocomplete="off" aria-label="${e(o.name)}, ${unit || 'a number'}"><i>${unit}</i></span><input type="range" id="${id}" min="${log ? 0 : low}" max="${log ? 1 : high}" step="${log ? 0.002 : o.step || (high - low) / 400}"></div>`);
      const range = el.querySelector('[type=range]'), num = el.querySelector('.cut-num'), back = el.querySelector('.cut-back'), keyb = el.querySelector('.cut-keyb');
      const give = (v, how = join) => this.put(o.name, o.set(cut.plan, v), how);
      range.addEventListener('input', () => {
        const x = +range.value, near = Math.abs(x - to(usual)) < (range.max - range.min) * 0.012;
        give(near ? usual : from(x));
      });
      range.addEventListener('change', () => cut.rest());
      num.addEventListener('focus', () => num.select());
      num.addEventListener('keydown', ev => {
        const by = { ArrowUp: 1, ArrowDown: -1 }[ev.key];
        if (ev.key === 'Enter') num.blur();
        if (!by) return;
        ev.preventDefault();
        give(clamp(o.get(cut.plan) + by * (ev.shiftKey ? 10 : 1) * 10 ** -digits / k, least, most));
        num.value = comma(o.get(cut.plan) * k, digits);
      });
      num.addEventListener('change', () => {
        const v = parseFloat(num.value.replace(/\s/g, '').replace(',', '.')) / k;
        if (Number.isFinite(v)) give(clamp(v, least, most), null);
        num.value = comma(o.get(cut.plan) * k, digits);
        cut.rest();
      });
      back.addEventListener('click', () => {
        give(usual, null);
        range.focus({ preventScroll: true });
      });
      keyb?.addEventListener('click', () => this.turnKey([o.key], o.name, o.value));
      el.renew = plan => {
        const v = o.get(plan);
        range.value = to(v);
        range.style.setProperty('--fill', `${clamp((to(v) - range.min) / (range.max - range.min), 0, 1) * 100}%`);
        range.setAttribute('aria-valuetext', `${comma(v * k, digits)} ${unit}`);
        if (document.activeElement !== num) num.value = comma(v * k, digits);
        back.classList.toggle('is-off', Math.abs(v - usual) < 0.5 * 10 ** -digits / k);
        if (!keyb) return;
        const { here, some } = this.keyAt([o.key]);
        keyb.setAttribute('aria-pressed', String(here));
        keyb.classList.toggle('has-keys', some);
        keyb.title = here ? 'Remove the key: the value will stop changing here' : some ? 'Set a key: the value will be this by this moment' : 'Set a key: the value will be able to change over time';
        keyb.setAttribute('aria-label', `${o.name}: ${keyb.title}`);
      };
      return this.keep(el, o);
    }
    /** One of several: { name, options: [[value, words, sign]], get, set }. */
    pickOne(o) {
      const el = node(`<div class="cut-field cut-pick" role="group" aria-label="${e(o.name)}"><span class="cut-label">${e(o.name)}</span><span class="cut-seg">${o.options.map(([v, words, sign]) => `<button type="button" data-v="${e(String(v))}" title="${e(words)}"${sign ? ` aria-label="${e(words)}"` : ''}>${sign ? icon(sign) : ''}${sign && o.signs ? '' : `<span>${e(words)}</span>`}</button>`).join('')}</span></div>`);
      el.addEventListener('click', ev => {
        const b = ev.target.closest('[data-v]');
        if (b) this.put(o.name, o.set(this.cut.plan, o.options.find(x => String(x[0]) === b.dataset.v)[0]));
        if (b) o.after?.();
      });
      el.renew = plan => {
        const v = String(o.get(plan));
        for (const b of el.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
      };
      return this.keep(el, o);
    }
    flag(o) {
      const el = node(`<label class="check cut-field cut-flag"><input type="checkbox"><span>${e(o.name)}${o.about ? `<small>${e(o.about)}</small>` : ''}</span></label>`), box = el.firstElementChild;
      box.addEventListener('change', () => this.put(o.name, o.set(this.cut.plan, box.checked)));
      el.renew = plan => { box.checked = !!o.get(plan); };
      return this.keep(el, o);
    }
    paint(o) {
      const el = node(`<div class="cut-field cut-paint" role="group" aria-label="${e(o.name)}"><span class="cut-label">${e(o.name)}</span><span class="cut-swatches">${o.none ? `<button type="button" data-c="" title="${e(o.none)}" aria-label="${e(o.none)}">${icon('close')}</button>` : ''}${Object.entries(SWATCHES).map(([c, name]) => `<button type="button" data-c="${c}" data-css="--c:${c}" title="${name}" aria-label="${name}"></button>`).join('')}<label class="cut-own" title="Any color"><input type="color" aria-label="${e(o.name)}: any color">${icon('palette')}</label></span></div>`), own = el.querySelector('[type=color]'), join = `c${++uid}`;
      el.addEventListener('click', ev => {
        const b = ev.target.closest('[data-c]');
        if (b) this.put(o.name, o.set(this.cut.plan, b.dataset.c || null));
      });
      own.addEventListener('input', () => this.put(o.name, o.set(this.cut.plan, own.value), join));
      own.addEventListener('change', () => this.cut.rest());
      el.renew = plan => {
        const v = o.get(plan) || '';
        for (const b of el.querySelectorAll('[data-c]')) b.setAttribute('aria-pressed', String(b.dataset.c === v));
        own.parentElement.classList.toggle('is-on', !!v && !SWATCHES[v]);
        if (v) own.value = v;
      };
      return this.keep(el, o);
    }
    words(o) {
      const id = `cf${++uid}`, el = node(`<div class="cut-field cut-words"><label for="${id}">${e(o.name)}</label>${o.rows ? `<textarea id="${id}" rows="${o.rows}" maxlength="${o.most || 600}" placeholder="${e(o.holder || '')}"></textarea>` : `<input id="${id}" maxlength="${o.most || 80}" placeholder="${e(o.holder || '')}" autocomplete="off">`}${o.about ? `<small>${e(o.about)}</small>` : ''}</div>`), field = el.querySelector('textarea, input');
      field.addEventListener('input', () => this.put(o.name, o.set(this.cut.plan, field.value), id));
      field.addEventListener('change', () => this.cut.rest());
      el.renew = plan => {
        const v = o.get(plan) || '';
        if (field.value !== v && document.activeElement !== field) field.value = v;
      };
      return this.keep(el, o);
    }
    /** Pictures to choose from: { items: [{ id, name, html, sample, hold }], get, press, wide }. */
    tiles(o) {
      const el = node(`<div class="cut-tiles${o.wide ? ' is-wide' : ''}${o.cls ? ` ${o.cls}` : ''}" role="group" aria-label="${e(o.name)}">${o.items.map((x, i) => `<button type="button" class="cut-tile" data-i="${i}" title="${e(x.title || x.name)}">${x.html || '<canvas width="132" height="92" aria-hidden="true"></canvas>'}<span>${e(x.name)}</span>${x.more || ''}</button>`).join('')}</div>`);
      el.addEventListener('click', ev => {
        const b = ev.target.closest('[data-i]');
        if (b) o.press(o.items[b.dataset.i], b);
      });
      el.items = o.items;
      const live = b => {
        const x = o.items[b.dataset.i];
        if (!x.sample?.long || calm()) return;
        const began = performance.now(), canvas = b.querySelector('canvas');
        const step = () => {
          if (this.lively !== b || !b.isConnected || !this.samples.pics) return;
          const t = (performance.now() - began) / 1000, p = t % x.sample.long / x.sample.long;
          this.samples.paint(canvas, { ...x.sample, t: x.sample.pass ? t : t % x.sample.long, p });
          requestAnimationFrame(step);
        };
        this.lively = b;
        step();
      };
      const rest = b => {
        if (this.lively !== b) return;
        this.lively = null;
        const x = o.items[b.dataset.i];
        if (x.sample && this.samples.pics) this.samples.paint(b.querySelector('canvas'), x.sample);
      };
      for (const b of el.querySelectorAll('[data-i]')) {
        b.addEventListener('pointerenter', () => live(b));
        b.addEventListener('pointerleave', () => rest(b));
        b.addEventListener('focus', () => b.matches(':focus-visible') && live(b));
        b.addEventListener('blur', () => rest(b));
        o.items[b.dataset.i].draw?.(b.querySelector('canvas'));
      }
      el.renew = plan => {
        const v = o.get?.(plan);
        for (const b of el.querySelectorAll('[data-i]')) if (o.get) b.setAttribute('aria-pressed', String(o.items[b.dataset.i].id === v));
      };
      if (o.items.some(x => x.sample)) this.paintSamples(el);
      return this.keep(el, o);
    }
    // Pictures made of the film come when it can give them, and again when it stands somewhere else.
    async paintSamples(only = null) {
      const all = only ? [only] : this.fields.filter(f => f.items?.some(x => x.sample) && f.isConnected);
      if (!all.length || this.cut.player.playing) return;
      const id = this.mode === 'joint' ? this.cut.joint : this.mode === 'part' ? this.ids[0] : null, fresh = await this.samples.base(id);
      if (!fresh && !only) return;
      for (const f of all) {
        for (const b of f.querySelectorAll('[data-i]')) {
          const x = f.items[b.dataset.i];
          if (x.sample && this.samples.pics) this.samples.paint(b.querySelector('canvas'), x.sample);
        }
      }
    }
    fold(name, els, o = {}) {
      const el = node(`<details class="cut-fold"${this.open.has(name) ? ' open' : ''}><summary>${e(name)}</summary></details>`);
      el.addEventListener('toggle', () => this.open[el.open ? 'add' : 'delete'](name));
      el.append(...els.filter(Boolean));
      return o.when ? this.keep(el, o) : el;
    }
    buttons(list, o = {}) {
      const el = node(`<div class="cut-buttons">${list.map(([sign, words, , cls = ''], i) => `<button type="button" class="btn small ${cls}" data-b="${i}">${sign ? icon(sign) : ''}<span>${e(words)}</span></button>`).join('')}</div>`);
      el.addEventListener('click', ev => {
        const b = ev.target.closest('[data-b]');
        if (b) list[b.dataset.b][2](b);
      });
      return o.when ? this.keep(el, o) : el;
    }
    note(text, o = {}) {
      const el = node(`<p class="cut-note">${text}</p>`);
      return o.when ? this.keep(el, o) : el;
    }
    group(name, ...els) {
      const el = node(`<section class="cut-group"><h3>${e(name)}</h3></section>`);
      el.append(...els.filter(Boolean));
      return el;
    }

    // ---- Values of the chosen parts --------------------------------------------------------------------------------

    at(plan = this.cut.plan, id = this.ids[0]) { return core.find(plan, id); }
    dt(at) { return clamp(this.cut.now - at.at, 0, at.part.long); }
    /** Changes every chosen part of this kind. */
    each(plan, fn) { return this.ids.reduce((out, id) => fn(out, id, core.find(out, id)), plan); }
    // A value that may have keys.
    moving(name, usual = 0) {
      return {
        key: name, usual, value: at => core.value(at.part, name, this.dt(at), usual),
        get: plan => { const at = this.at(plan); return core.value(at.part, name, this.dt(at), usual); },
        set: (plan, v) => this.each(plan, (out, id, at) => core.put(out, id, this.dt(at), { [name]: v })),
      };
    }
    plain(name, usual = null) {
      return { usual, get: plan => this.at(plan).part[name] ?? usual, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { [name]: v === usual ? null : v })) };
    }
    inner(group, name, usual = 0) {
      return { usual, get: plan => this.at(plan).part[group]?.[name] ?? usual, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { [group]: { [name]: v === null || v === usual ? undefined : v } })) };
    }
    // A whole group of values anew: nothing of the old one stays.
    fresh(plan, name, v) { return this.each(plan, (out, id) => core.set(core.set(out, id, { [name]: null }), id, v ? { [name]: { ...v } } : {})); }

    /** Whether the first chosen part has keys for these values, and whether one stands at this moment. */
    keyAt(names) {
      const at = this.at();
      if (!at) return { here: false, some: false };
      const dt = this.dt(at), near = core.frame(this.cut.plan) / 2, lists = names.map(n => at.part.keys?.[n] || []);
      return { here: lists.some(l => l.some(k => Math.abs(k[0] - dt) < near)), some: lists.some(l => l.length), lists, dt, at };
    }
    turnKey(names, words, value = null) {
      const { here } = this.keyAt(names);
      this.put(here ? `Remove the key: ${words}` : `Key: ${words}`, this.each(this.cut.plan, (plan, id, at) => names.reduce((out, name) => {
        const dt = this.dt(at);
        if (here) return core.dropKey(out, id, name, dt);
        return core.setKey(out, id, name, dt, value ? value(at) : core.value(at.part, name, dt, name === 'size' || name === 'opacity' ? 1 : 0));
      }, plan)));
      this.cut.line.lay();
    }
    // Keys for all of the place at once, and how it goes from one to the next.
    keyRow() {
      const names = ['x', 'y', 'size', 'turn', 'opacity'], el = node(`<div class="cut-field cut-keyrow"><button type="button" class="icon-btn small" data-k="back" aria-label="To the previous key" title="To the previous key">${icon('back')}</button><button type="button" class="btn small" data-k="turn">${icon('key')}<span></span></button><button type="button" class="icon-btn small" data-k="next" aria-label="To the next key" title="To the next key">${icon('next')}</button><select aria-label="How it changes from this key to the next">${Object.entries(EASES).map(([k, w]) => `<option value="${k}">${w}</option>`).join('')}</select></div>`);
      const select = el.querySelector('select'), moments = () => { const at = this.at(); return [...new Set(names.flatMap(n => (at.part.keys?.[n] || []).map(k => k[0])))].filter(d => d >= 0 && d <= at.part.long).sort((a, b) => a - b); };
      el.addEventListener('click', ev => {
        const what = ev.target.closest('[data-k]')?.dataset.k;
        if (!what) return;
        const at = this.at(), dt = this.dt(at), near = core.frame(this.cut.plan) / 2;
        if (what === 'turn') return this.turnKey(names, 'place and size');
        const to = what === 'next' ? moments().find(d => d > dt + near) : moments().filter(d => d < dt - near).at(-1);
        if (to !== undefined) this.cut.seek(Math.min(at.at + to, at.end - core.frame(this.cut.plan)));
      });
      select.addEventListener('change', () => this.put('Movement between keys', this.each(this.cut.plan, (plan, id, at) => {
        const dt = this.dt(at), near = core.frame(plan) / 2, keys = { ...at.part.keys };
        for (const n of Object.keys(keys)) {
          const i = keys[n].findLastIndex(k => k[0] <= dt + near);
          if (i >= 0) keys[n] = keys[n].map((k, m) => (m === i ? [k[0], k[1], select.value] : k));
        }
        return core.set(core.set(plan, id, { keys: null }), id, { keys });
      })));
      el.renew = () => {
        const { here, some, lists, dt } = this.keyAt(names), near = core.frame(this.cut.plan) / 2;
        const turn = el.querySelector('[data-k="turn"]');
        turn.querySelector('span').textContent = here ? 'Remove the key' : 'Set a key';
        turn.setAttribute('aria-pressed', String(here));
        const now = (lists || []).map(l => l.findLast(k => k[0] <= dt + near)).find(Boolean);
        select.hidden = !now;
        if (now) select.value = now[2] || 'both';
        for (const b of el.querySelectorAll('[data-k="back"], [data-k="next"]')) b.disabled = !some;
      };
      return this.keep(el);
    }

    // ---- The chosen part ---------------------------------------------------------------------------------------------

    part() {
      const { cut } = this, { picks } = cut, one = picks[0], n = this.ids.length, others = picks.length - n;
      this.title(SIGNS[this.kind], n > 1 ? `${KIND[this.kind][0]}: ${n}` : cut.line.nameOf(one.part), `<button type="button" class="icon-btn small" data-cut="leaveChoice" aria-label="Clear the selection" title="Clear the selection (Esc)">${icon('close')}</button>`);
      const out = [], tabs = TABS[this.kind];
      if (others) out.push(this.note(`${others} more selected. The fields below change only ${KIND[this.kind][1]}.`));
      const lost = one.part.media && cut.lost.has(eng.nameOf(cut.plan.media[one.part.media]));
      if (lost) out.push(this.note('The file is no longer in its place. Choose another one: all that you set up will stay.'), this.buttons([['refresh', 'Replace the file', () => this.swap(), 'primary']]));
      out.push(this.times());
      if (tabs.length > 1) {
        const el = node(`<div class="cut-tabs" role="group" aria-label="What to set up">${tabs.map(([id, sign, words]) => `<button type="button" data-tab="${id}" aria-pressed="${id === this.tab}">${icon(sign)}<span>${words}</span></button>`).join('')}</div>`);
        el.addEventListener('click', ev => {
          const b = ev.target.closest('[data-tab]');
          if (!b || b.dataset.tab === this.tab) return;
          this.tabs[this.kind] = b.dataset.tab;
          this.refresh();
        });
        out.push(el);
      }
      return [...out, ...this[`tab_${this.tab}`]()];
    }
    // When it begins and how long it is, to a picture.
    times() {
      const row = !!this.at().row, el = node(`<div class="cut-field cut-when">${row ? '<label>Getting started<input class="cut-num" data-w="at" inputmode="decimal" autocomplete="off"></label>' : ''}<label>Length<input class="cut-num" data-w="long" inputmode="decimal" autocomplete="off"></label><span class="cut-label">seconds</span></div>`);
      const read = input => {
        const m = /^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/.exec(input.value.trim());
        return m ? ticks((+m[1] || 0) * 60 + parseFloat(m[2].replace(',', '.'))) : null;
      };
      el.addEventListener('change', ev => {
        const t = read(ev.target), { plan } = this.cut;
        if (t !== null) {
          if (ev.target.dataset.w === 'at') {
            const by = core.snap(plan, t) - this.at().at;
            this.put('Getting started', this.ids.map(id => core.find(plan, id)).sort((a, b) => (by > 0 ? b.at - a.at : a.at - b.at)).reduce((out, p) => core.shift(out, p.part.id, Math.max(0, p.at + by)), plan));
          } else this.put('Length', this.each(plan, (out, id, at) => core.trim(out, id, 'right', at.at + Math.max(core.frame(plan), t))));
        }
        el.renew(this.cut.plan);
      });
      el.addEventListener('focusin', ev => ev.target.select?.());
      el.addEventListener('keydown', ev => ev.key === 'Enter' && ev.target.blur());
      el.renew = plan => {
        const at = this.at(plan);
        for (const input of el.querySelectorAll('[data-w]')) if (document.activeElement !== input) input.value = comma((input.dataset.w === 'at' ? at.at : at.end - at.at) / T, 2);
      };
      return this.keep(el);
    }
    tab_place() {
      const { kind } = this, film = ['film', 'still', 'image'].includes(kind), main = !this.at().row;
      const spots = node(`<div class="cut-field cut-spots" role="group" aria-label="Place on the picture">${[-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => `<button type="button" data-x="${x}" data-y="${y}" aria-label="${['From above', 'Middle', 'From below'][y + 1]} ${['left', 'center', 'right'][x + 1]}"><i></i></button>`)).join('')}</div>`);
      spots.addEventListener('click', ev => {
        const b = ev.target.closest('[data-x]');
        if (!b) return;
        this.put('Place', this.each(this.cut.plan, (plan, id, at) => {
          // Beside an edge there stays a little air; of a tall film the lowest part is left to the buttons of МТок.
          const box = this.cut.player.stage.boxes.get(id) || { w: 0.4, h: 0.2 }, air = 0.035, x = +b.dataset.x * Math.max(0, 0.5 - box.w / 2 - air), y = +b.dataset.y * Math.max(0, 0.5 - box.h / 2 - (plan.h > plan.w ? (b.dataset.y > 0 ? 0.17 : 0.06) : air));
          return core.put(out(plan), id, this.dt(at), { x, y });
          function out(p) { return p; }
        }));
      });
      return [
        film && this.pickOne({ name: 'How it fits the frame', options: [['fill', 'Fills it'], ['fit', 'Whole'], ['blur', 'With a blurred background']], get: plan => this.at(plan).part.fit || (main ? 'fill' : 'fit'), set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { fit: v === (main ? 'fill' : 'fit') ? null : v })) }),
        !main && spots,
        this.slide({ name: 'Size', low: 0.1, high: 4, least: 0.05, most: 10, log: true, ...this.moving('size', 1) }),
        this.slide({ name: 'Right and left', low: -0.75, high: 0.75, least: -3, most: 3, ...this.moving('x') }),
        this.slide({ name: 'Down and up', low: -0.75, high: 0.75, least: -3, most: 3, ...this.moving('y') }),
        this.slide({ name: 'Rotation', low: -180, high: 180, least: -3600, most: 3600, k: 1, unit: '°', digits: 0, ...this.moving('turn') }),
        this.slide({ name: 'Visibility', low: 0, high: 1, ...this.moving('opacity', 1) }),
        this.keyRow(),
        this.note('A key remembers the place, size and turn at this moment. Set a second key further on, move the piece, and it will travel between them by itself.', { when: () => !this.keyAt(['x', 'y', 'size', 'turn', 'opacity']).some }),
        film && this.fold('Crop the edges', ['Left', 'From above', 'Right', 'From below'].map((name, side) => this.slide({
          name, low: 0, high: 0.9, digits: 1, get: plan => this.at(plan).part.crop?.[side] || 0, set: (plan, v) => this.each(plan, (out, id, at) => core.crop(out, id, this.dt(at), side, v, !at.row)),
        }))),
        kind !== 'text' && kind !== 'card' && this.slide({ name: 'Round the corners', low: 0, high: 1, ...this.plain('round', 0) }),
        this.flag({ name: 'Flip', ...this.plain('flip', false) }),
        film && this.buttons([['refresh', 'Replace the file', () => this.swap()]]),
      ];
    }
    tab_pace() {
      const number = plan => { const p = this.at(plan).part.pace; return typeof p === 'number' ? p : 1; }, curved = plan => Array.isArray(this.at(plan).part.pace), set = (plan, v) => this.each(plan, (out, id) => core.pace(out, id, v));
      const film = this.kind === 'film';
      return [
        this.pickOne({ name: 'Speed', options: [[0.25, '¼'], [0.5, '½'], [1, '1×'], [1.5, '1,5×'], [2, '2×'], [4, '4×']], get: plan => (curved(plan) ? '' : number(plan)), set }),
        this.slide({ name: 'Finer', low: 0.1, high: 10, log: true, k: 1, unit: '×', digits: 2, usual: 1, get: number, set, when: plan => !curved(plan) }),
        film && this.group('Slow down a moment',
          this.note('The speed drops where the playhead stands and comes back: this is how a decisive hit is shown.', { when: plan => !curved(plan) }),
          this.buttons([['timer', 'Slow down here', () => this.slow(0.35)], ['', 'Stronger', () => this.slow(0.2)], ['zoom-in', 'Fast, then slow', () => this.slow(0.4, 1.9)]]),
          this.buttons([['undo', 'Even speed', () => this.put('Even speed', set(this.cut.plan, 1))]], { when: curved })),
        this.flag({ name: 'Backwards', ...this.plain('back', false) }),
        film && this.flag({ name: 'Smooth slow motion', about: 'Neighboring frames flow into one another', get: plan => this.at(plan).part.melt ?? true, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { melt: v ? null : false })) }),
        this.flag({ name: 'Pitch changes with the speed', about: 'As on a record: slow is low, fast is high', ...this.inner('sound', 'pitch', false) }),
      ];
    }
    slow(how, rush = null) {
      const { cut } = this, at = this.at(), dt = cut.now - at.at;
      if (dt < 0 || dt >= at.part.long) return toast('Put the playhead on the moment of this piece that you need');
      const src = core.source(at.part, dt), usual = typeof at.part.pace === 'number' ? at.part.pace : 1;
      const line = rush ? [[src - ticks(1.4), rush], [src - ticks(0.4), rush], [src - ticks(0.15), how], [src + ticks(0.35), how], [src + ticks(0.5), usual]].filter(p => p[0] >= 0) : core.ramp({ ...at.part, pace: usual }, src, how, ticks(0.18), ticks(0.4));
      // A second place in the same part keeps the first one.
      const old = Array.isArray(at.part.pace) ? at.part.pace.filter(p => p[0] < line[0][0] || p[0] > line.at(-1)[0]) : [];
      this.put('Slow down a moment', core.pace(cut.plan, at.part.id, [...old, ...line]));
      const now = this.at();
      cut.seek(now.at + core.reach(now.part, src));
      cut.demo(this.at().at + Math.max(0, core.reach(now.part, src - ticks(0.8))), now.at + core.reach(now.part, src + ticks(0.9)));
    }
    looks(of) {
      const filters = [{ id: '', name: 'No filter', sample: { look: null } }, ...Object.entries(gl.FILTERS).map(([id, [name]]) => ({ id, name, sample: { look: { filter: id } } }))];
      return [
        this.tiles({ name: 'Filter', items: filters, get: plan => of.get(plan)?.filter || '', press: x => this.put(x.id ? `Filter: ${x.name}` : 'No filter', of.set(this.cut.plan, { filter: x.id || undefined })) }),
        this.slide({ name: 'Strength of the filter', low: 0, high: 1.5, usual: 1, get: plan => of.get(plan)?.power ?? 1, set: (plan, v) => of.set(plan, { power: v }), when: plan => !!of.get(plan)?.filter }),
        ...[['light', 'Brightness'], ['contrast', 'Contrast'], ['colour', 'Saturation'], ['warm', 'Warmer'], ['tint', 'More magenta']].map(([k, name]) => this.slide({ name, low: -1, high: 1, get: plan => of.get(plan)?.[k] || 0, set: (plan, v) => of.set(plan, { [k]: v || undefined }) })),
        ...[['sharp', 'Sharper'], ['vignette', 'Dark edges'], ['fade', 'Faded']].map(([k, name]) => this.slide({ name, low: 0, high: 1, get: plan => of.get(plan)?.[k] || 0, set: (plan, v) => of.set(plan, { [k]: v || undefined }) })),
      ];
    }
    tab_look() {
      const of = { get: plan => this.at(plan).part.look, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { look: v })) };
      return [...this.looks(of), this.buttons([
        ['layers', 'The same for all videos', () => {
          const { look } = this.at().part, all = [...this.cut.plan.main, ...this.cut.plan.rows.flatMap(r => r.parts)].filter(p => ['film', 'still', 'image'].includes(p.kind));
          this.put('Color of all videos', all.reduce((plan, p) => core.set(core.set(plan, p.id, { look: null }), p.id, look ? { look } : {}), this.cut.plan));
          toast('One color for all pieces');
        }],
        ['undo', 'Reset', () => this.put('Reset the color', this.each(this.cut.plan, (plan, id) => core.set(plan, id, { look: null })))],
      ])];
    }
    tab_sound() {
      const { plan } = this.cut, { part } = this.at(), media = plan.media[part.media], n = media.sounds.length, film = this.kind === 'film', on = p => !this.at(p).part.sound?.off;
      if (!n) return [this.note('This file has no sound. Music and sounds can be added on the “Sound” shelf.')];
      const voice = p => { const x = this.at(p), m = p.media[x.part.media]; return core.tracks(m, x.part.sound).some(([track, gain]) => gain > 0 && (x.part.sound?.voice ?? m.sounds[track]?.voice)); };
      const track = i => ({
        low: 0, high: 2, usual: 1, when: on, get: p => core.tracks(p.media[this.at(p).part.media], this.at(p).part.sound).find(([t]) => t === i)?.[1] ?? 0,
        set: (p, v) => this.each(p, (out, id, at) => {
          const of = core.tracks(out.media[at.part.media], { of: at.part.sound?.of }).map(([, g]) => g);
          of[i] = v;
          return core.set(out, id, { sound: { of, track: undefined } });
        }),
      });
      // The volume lies in the part; its keys are shares of it.
      const gain = {
        name: 'Volume', low: 0, high: 2, most: 4, usual: 1, key: 'gain', value: at => core.value(at.part, 'gain', this.dt(at), 1), when: on,
        get: p => { const at = this.at(p); return (at.part.sound?.gain ?? 1) * core.value(at.part, 'gain', this.dt(at), 1); },
        set: (p, v) => this.each(p, (out, id, at) => (at.part.keys?.gain ? core.setKey(out, id, 'gain', this.dt(at), v / (at.part.sound?.gain || 1)) : core.set(out, id, { sound: { gain: v } }))),
      };
      return [
        film && this.flag({ name: 'Sound of this piece', get: on, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { off: v ? undefined : true } })) }),
        this.slide(gain),
        n > 1 && (media.apart ? this.group('Separately', this.slide({ name: 'Game', ...track(1) }), n > 2 && this.slide({ name: 'Your voice', ...track(2) }))
          : this.pickOne({ name: 'Which track is heard', when: on, options: media.sounds.map((_, i) => [i, String(i + 1)]), get: p => this.at(p).part.sound?.track ?? 0, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { track: v, of: undefined } })) })),
        this.slide({ name: 'Fades in', low: 0, high: 5, k: 1, unit: 'N', digits: 1, usual: 0, when: on, get: p => (this.at(p).part.sound?.in || 0) / T, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { in: ticks(v) || undefined } })) }),
        this.slide({ name: 'Fades out', low: 0, high: 5, k: 1, unit: 'N', digits: 1, usual: 0, when: on, get: p => (this.at(p).part.sound?.out || 0) / T, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { out: ticks(v) || undefined } })) }),
        !film && this.flag({ name: 'Repeat in a loop', about: 'Then you can drag the length as far as you like', ...this.plain('loop', false) }),
        !film && this.slide({ name: 'Quieter under a voice', low: 0, high: 1, usual: plan.duck ?? 0.6, when: p => on(p) && !voice(p), get: p => this.at(p).part.sound?.duck ?? p.duck ?? 0.6, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { duck: v } })) }),
        this.group('Voice',
          !media.apart && this.flag({ name: 'Somebody speaks here', about: 'Music will give way to this sound', when: on, get: voice, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { voice: v } })) }),
          this.slide({ name: 'Remove noise', low: 0, high: 1, usual: 0.8, when: p => on(p) && voice(p), get: p => this.at(p).part.sound?.hush ?? 0.8, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { hush: v } })) }),
          this.flag({ name: 'Even volume of the voice', when: p => on(p) && voice(p), get: p => this.at(p).part.sound?.level !== false, set: (p, v) => this.each(p, (out, id) => core.set(out, id, { sound: { level: v ? undefined : false } })) })),
        this.buttons([film && ['unlink', 'Detach the sound', () => this.cut.press('detach')], ['refresh', 'Replace the file', () => this.swap()]].filter(Boolean)),
      ];
    }
    tab_move() {
      const ways = [['', 'At once'], ...Object.entries(eng.ENTERS).filter(([k]) => k !== 'type' || this.kind === 'text')], long = { type: 1.2, drop: 0.6, fade: 0.4 };
      const side = (name, words, usual) => [
        this.pickOne({
          name: words, options: ways, get: plan => this.at(plan).part[name]?.kind || '', set: (plan, v) => this.fresh(plan, name, v ? { kind: v, long: this.at(plan).part[name]?.long || ticks(long[v] || 0.35) } : null),
          after: () => { const at = this.at(), own = at.part[name]?.long; if (own) this.cut.demo(...(name === 'enter' ? [at.at, at.at + own + T * 0.6] : [at.end - own - T * 0.5, at.end])); },
        }),
        this.slide({ name: `${usual}, seconds`, low: 0.1, high: 3, k: 1, unit: 'N', digits: 2, usual: 0.35, when: plan => !!this.at(plan).part[name], get: plan => (this.at(plan).part[name]?.long || 0) / T, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { [name]: { long: ticks(v) } })) }),
      ];
      return [
        ...side('enter', 'Appears', 'Appears'), ...side('leave', 'Disappears', 'Disappears'),
        this.pickOne({ name: 'While it is seen', options: [['', 'Stands'], ...Object.entries(eng.LOOPS)], get: plan => this.at(plan).part.move?.kind || '', set: (plan, v) => this.fresh(plan, 'move', v ? { ...this.at(plan).part.move, kind: v } : null), after: () => { const at = this.at(); if (at.part.move) this.cut.demo(at.at + (at.part.enter?.long || 0), at.at + (at.part.enter?.long || 0) + T * 2); } }),
        this.slide({ name: 'Sweep', low: 0.1, high: 3, usual: 1, when: plan => !!this.at(plan).part.move, ...this.inner('move', 'power', 1) }),
        this.slide({ name: 'Pace', low: 0.2, high: 3, usual: 1, when: plan => !!this.at(plan).part.move, ...this.inner('move', 'pace', 1) }),
      ];
    }
    tab_key() {
      const on = plan => !!this.at(plan).part.key?.colour, set = (plan, v) => this.each(plan, (out, id) => core.set(out, id, { key: v }));
      return [
        this.note('One color becomes transparent: this is how the green screen behind a person is removed. Put such a video on top of the clip.'),
        this.buttons([['', 'Green', () => this.put('Remove green', set(this.cut.plan, { colour: '#00d43a' }))], ['', 'Blue', () => this.put('Remove blue', set(this.cut.plan, { colour: '#1b4dff' }))], ...(window.EyeDropper ? [['pipette', 'Pick from the picture', () => this.sip(c => this.put('Remove the color', set(this.cut.plan, { colour: c })))]] : [])]),
        this.paint({ name: 'Transparent color', none: 'Remove nothing', get: plan => this.at(plan).part.key?.colour, set: (plan, v) => (v ? set(plan, { colour: v }) : this.each(plan, (out, id) => core.set(out, id, { key: null }))) }),
        this.slide({ name: 'How much to remove', low: 0.02, high: 0.6, digits: 0, when: on, ...this.inner('key', 'near', 0.18) }),
        this.slide({ name: 'Soft edge', low: 0.01, high: 0.5, when: on, ...this.inner('key', 'soft', 0.12) }),
      ];
    }
    async sip(then) {
      try {
        then((await new window.EyeDropper().open()).sRGBHex.toLowerCase());
      } catch {
        // The player has changed their mind.
      }
    }
    tab_colour() {
      return [
        this.paint({ name: 'Color', get: plan => this.at(plan).part.colour || '#1b2333', set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { colour: v })) }),
        this.paint({ name: 'Turns into', none: 'One color', get: plan => this.at(plan).part.colour2, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { colour2: v })) }),
      ];
    }
    styleTiles(press, get) {
      const items = Object.entries(draw.STYLES).map(([id, [name, style]]) => ({ id, name, style, draw: canvas => this.letters(canvas, style) }));
      return this.tiles({ name: 'Style of the caption', items, press, get });
    }
    async letters(canvas, style) {
      await Promise.all(Object.values(draw.FONTS).map(([name, weight]) => document.fonts.load(`${weight} 32px ${name}`, 'Aa1'))).catch(() => {});
      const g = canvas.getContext('2d'), made = draw.text({ text: 'Like *this*', style, wrap: 5 }, { w: 400, h: 400 }, 1, 1), k = Math.min((canvas.width - 14) / made.width, (canvas.height - 26) / made.height, 1.3);
      g.fillStyle = '#2b3a55';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#223049';
      for (let i = 0; i < 40; i++) if ((i + (i >> 3)) % 2) g.fillRect(i % 8 * 17, (i >> 3) * 19, 17, 19);
      g.drawImage(made, (canvas.width - made.width * k) / 2, (canvas.height - made.height * k) / 2, made.width * k, made.height * k);
    }
    tab_words() {
      return [
        this.words({ name: 'Words', rows: 3, holder: 'What to write', about: 'A word between *asterisks* gets another color', get: plan => this.at(plan).part.text, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { text: v })) }),
        this.group('Kind', this.styleTiles(x => this.put(`Style: ${x.name}`, this.fresh(this.cut.plan, 'style', x.style)), plan => { const own = JSON.stringify(this.at(plan).part.style); return Object.entries(draw.STYLES).find(([, [, s]]) => JSON.stringify(s) === own)?.[0]; })),
        this.slide({ name: 'Size', low: 0.3, high: 4, least: 0.1, most: 10, log: true, ...this.moving('size', 1) }),
      ];
    }
    tab_style() {
      const v = (name, usual) => this.inner('style', name, usual), st = plan => this.at(plan).part.style || draw.STYLES.game[1];
      const colour = (name, field, o = {}) => this.paint({ name, get: plan => st(plan)[field], set: (plan, c) => this.each(plan, (out, id) => core.set(out, id, { style: { [field]: c || undefined } })), ...o });
      return [
        this.pickOne({ name: 'Font', options: [['pixel', 'As in the game'], ['sans', 'Normal']], ...v('font', null) }),
        this.pickOne({ name: 'To the edge', signs: true, options: [['left', 'Left', 'text-left'], ['', 'Middle', 'text-middle'], ['right', 'Right', 'text-right']], get: plan => st(plan).align || '', set: (plan, a) => this.each(plan, (out, id) => core.set(out, id, { style: { align: a || undefined } })) }),
        this.flag({ name: 'All capitals', ...v('caps', false) }),
        colour('Color', 'colour'), colour('Another at the bottom', 'low', { none: 'One color' }), colour('Words in *asterisks*', 'second', { none: 'Like the rest' }),
        this.slide({ name: 'Outline', low: 0, high: 0.4, ...v('edge', 0) }), colour('Color of the outline', 'edgeColour', { when: plan => st(plan).edge > 0 }),
        this.slide({ name: 'Shadow', low: 0, high: 2, ...v('shade', 0) }), colour('Color of the shadow', 'shadeColour', { when: plan => st(plan).shade > 0 }),
        this.slide({ name: 'Plate', low: 0, high: 1, ...v('plate', 0) }), colour('Color of the plate', 'plateColour', { when: plan => st(plan).plate > 0 }),
        this.slide({ name: 'Glowing', low: 0, high: 2, ...v('glow', 0) }), colour('Color of the glow', 'glowColour', { when: plan => st(plan).glow > 0 }),
        this.slide({ name: 'Between lines', low: 0.8, high: 2, usual: 1.2, get: plan => st(plan).gap ?? (st(plan).font === 'pixel' ? 1.25 : 1.18), set: v('gap', null).set }),
        this.slide({ name: 'Width of a line', low: 0.2, high: 1.5, usual: 0.88, get: plan => { const { part } = this.at(plan); return (part.wrap ?? 0.88) * (part.size || 1); }, set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { wrap: (v ?? 0.88) / (core.find(out, id).part.size || 1) })) }),
        this.buttons([['layers', 'The same for all captions', () => {
          const { style } = this.at().part, all = this.cut.plan.rows.flatMap(r => r.parts).filter(p => p.kind === 'text');
          this.put('Style of all captions', all.reduce((plan, p) => core.set(core.set(plan, p.id, { style: null }), p.id, style ? { style } : {}), this.cut.plan));
        }]]),
      ];
    }
    tab_card() {
      const set = name => ({ get: plan => this.at(plan).part[name], set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { [name]: v })) });
      const line = plan => this.at(plan).part.shape === 'line';
      return [
        this.words({ name: 'Heading', most: 40, when: plan => !this.at(plan).part.logo, ...set('title') }), this.words({ name: 'Caption', most: 60, ...set('text') }),
        this.flag({ name: 'The mcDev logo instead of a title', ...this.plain('logo', false) }),
        this.words({ name: 'Link for the code', most: 300, holder: 'https://…', about: 'A phone will read it from the screen', when: plan => !line(plan), ...set('link') }),
        this.buttons([['link', 'Take the link', b => this.linkPick(b)]]),
        this.pickOne({ name: 'Kind', options: [['', 'Plate'], ['line', 'Stripe']], get: plan => this.at(plan).part.shape || '', set: (plan, v) => this.each(plan, (out, id) => core.set(out, id, { shape: v || null })) }),
        this.flag({ name: 'Player Head', when: plan => !line(plan), ...this.plain('face', false) }),
        this.words({ name: 'Whose head: player name', most: 16, when: plan => !line(plan) && !!this.at(plan).part.face, ...set('nick') }),
        this.paint({ name: 'Color', ...set('tone') }),
      ];
    }
    tab_item() {
      return [this.itemTiles(x => this.put('Sticker', this.each(this.cut.plan, (plan, id) => core.set(plan, id, { item: x.id }))), plan => this.at(plan).part.item)];
    }
    itemTiles(press, get) {
      return this.tiles({ name: 'Stickers', cls: 'is-items', items: Object.entries(draw.STICKERS).map(([id, name]) => ({ id, name: '', title: name, html: `<img src="art/items/${id}.png" alt="${name}" width="48" height="48" draggable="false">` })), press, get });
    }
    fxTiles(press, get) {
      const sudden = ['punch', 'flash', 'bars'], items = Object.entries(gl.EFFECTS).map(([id, [name]]) => ({ id, name, sample: { fx: id, t: sudden.includes(id) ? 0.06 : 1.3, p: id === 'near' ? 0.9 : 0.5, k: 0.85, long: LONG[id] ? 1.2 : 2.4 } }));
      return this.tiles({ name: 'Effects', items, press, get });
    }
    tab_fx() {
      return [
        this.fxTiles(x => {
          this.put(`Effect: ${x.name}`, this.each(this.cut.plan, (plan, id) => core.set(plan, id, { fx: x.id })));
          this.demoFx();
        }, plan => this.at(plan).part.fx),
        this.slide({ name: 'Strength', low: 0, high: 1, ...this.moving('power', 0.6) }),
        this.flag({ name: 'Starts and ends sharply', ...this.plain('sharp', false) }),
      ];
    }
    demoFx() {
      const at = this.at();
      if (at) this.cut.demo(Math.max(0, at.at - T * 0.3), Math.min(at.end + T * 0.3, at.at + T * 2.5));
    }

    // ---- A passage and a row -----------------------------------------------------------------------------------------

    passTiles(press, get) {
      const items = [{ id: '', name: 'No transition', html: `<span class="cut-none">${icon('close')}</span>` }, ...Object.entries(gl.PASSAGES).map(([id, [name]]) => ({ id, name, sample: { pass: id, p: 0.42, t: 0.4, long: 1.3 } }))];
      return this.tiles({ name: 'Clicks', items, press, get });
    }
    joint() {
      const { cut } = this, id = cut.joint, next = plan => plan.main.find(p => p.id === id)?.next, usual = plan => gl.PASSAGES[next(plan)?.kind]?.[2] || {};
      const set = (plan, v) => core.passTo(plan, id, { ...next(plan), ...v }), demo = () => { const at = core.find(cut.plan, id), long = next(cut.plan)?.long; if (at && long) cut.demo(at.end - long / 2 - T * 0.4, at.end + long / 2 + T * 0.4); };
      this.title('blend', 'Gradient', `<button type="button" class="icon-btn small" data-cut="leaveChoice" aria-label="Close" title="Close (Esc)">${icon('close')}</button>`);
      return [
        this.passTiles(x => {
          this.put(x.id ? `Transition: ${x.name}` : 'No transition', x.id ? core.passTo(cut.plan, id, { kind: x.id, long: next(cut.plan)?.long || ticks(0.5) }) : core.passTo(cut.plan, id, null));
          demo();
        }, plan => next(plan)?.kind || ''),
        this.slide({ name: 'How long it lasts', low: 0.1, high: 3, k: 1, unit: 'N', digits: 2, usual: 0.5, when: plan => !!next(plan), get: plan => (next(plan)?.long || 0) / T, set: (plan, v) => set(plan, { long: ticks(v) }) }),
        this.pickOne({ name: 'Where to', signs: true, options: DIRS, when: plan => !!next(plan) && !!usual(plan).dir, get: plan => next(plan)?.dir || usual(plan).dir, set: (plan, v) => set(plan, { dir: v }), after: demo }),
        this.paint({ name: 'Color', when: plan => !!next(plan) && !!usual(plan).tint, get: plan => next(plan)?.tint || usual(plan).tint, set: (plan, v) => set(plan, { tint: v }) }),
        this.buttons([
          ['layers', 'On all joints', () => { const of = next(cut.plan); this.put('Transition on all joints', cut.plan.main.slice(0, -1).reduce((plan, p) => core.passTo(plan, p.id, of ? { ...of } : null), cut.plan)); }],
          ['shuffle', 'All different', () => this.mixed()],
        ]),
      ];
    }
    mixed() {
      const kinds = Object.keys(gl.PASSAGES), start = Math.floor(Math.random() * kinds.length);
      this.put('Different transitions', this.cut.plan.main.slice(0, -1).reduce((plan, p, i) => core.passTo(plan, p.id, { kind: kinds[(start + i * 5) % kinds.length], long: ticks(0.4) }), this.cut.plan));
    }
    row() {
      const { cut } = this, id = cut.row, main = id === 'main', get = plan => (main ? plan : plan.rows.find(r => r.id === id)) || {}, set = (plan, v) => (main ? core.setPlan(plan, v) : core.setRow(plan, id, v)), kind = main ? 'main' : get(cut.plan).kind;
      this.title(kind === 'sound' ? 'sound' : 'layers', main ? 'Main row' : 'Track', `<button type="button" class="icon-btn small" data-cut="leaveChoice" aria-label="Close" title="Close (Esc)">${icon('close')}</button>`);
      return [
        !main && this.words({ name: 'Title', most: 40, get: plan => get(plan).name, set: (plan, v) => set(plan, { name: v || undefined }) }),
        this.slide({ name: 'Volume', low: 0, high: 2, usual: 1, get: plan => get(plan).gain ?? 1, set: (plan, v) => set(plan, { gain: v === 1 ? undefined : v }) }),
        this.flag({ name: 'Muted speaker', get: plan => get(plan).quiet, set: (plan, v) => set(plan, { quiet: v || undefined }) }),
        kind === 'sound' && this.flag({ name: 'Only this one is heard', get: plan => get(plan).solo, set: (plan, v) => set(plan, { solo: v || undefined }) }),
        kind === 'over' && this.flag({ name: 'Seen', get: plan => !get(plan).off, set: (plan, v) => set(plan, { off: v ? undefined : true }) }),
        !main && this.flag({ name: 'Pinned', about: 'Its pieces will not move by accident', get: plan => get(plan).lock, set: (plan, v) => set(plan, { lock: v || undefined }) }),
        this.buttons([['layers', 'Select everything on it', () => cut.choose((main ? cut.plan.main : get(cut.plan).parts).map(p => p.id))]]),
      ];
    }

    // ---- What can be added -------------------------------------------------------------------------------------------

    shelf_ready() {
      this.title('wand', 'Finished clip');
      const { cut } = this, ready = window.cutReady, films = this.material();
      if (!films.length) return [this.note('Add a recording of the game first: the launcher will make a clip of it by itself.'), this.buttons([['film', 'Choose a video', () => this.go('film'), 'primary']])];
      const o = this.ready ||= { words: { nick: s.nick || '' }, seconds: null, music: undefined };
      const say = (name, field, holder, most, { get = () => o.words[field], set = v => { o.words[field] = v; } } = {}) => {
        const el = node(`<label class="cut-field cut-words">${e(name)}<input maxlength="${most}" placeholder="${e(holder)}" autocomplete="off"></label>`), input = el.querySelector('input');
        input.value = get() ?? '';
        input.addEventListener('change', () => {
          set(input.value.trim());
          if (o.kind) this.makeReady(o.kind);
        });
        return el;
      };
      // The page of a server is known when it is one of the player's: the code on the banner leads there.
      const place = { get: () => o.words.server?.address, set: v => { o.words.server = v ? cut.lib.servers().find(x => x.address.toLowerCase() === v.toLowerCase()) || { address: v } : null; } };
      const kind = ready.KINDS[o.kind || cut.plan.ready], ask = kind?.ask || [];
      const lengths = kind?.seconds ? node(`<div class="cut-field cut-pick" role="group" aria-label="Length"><span class="cut-label">Length</span><span class="cut-seg">${[15, 30, 60].map(n => `<button type="button" data-n="${n}" aria-pressed="${n === (o.seconds || kind.seconds)}"><span>${n} s</span></button>`).join('')}</span></div>`) : null;
      lengths?.addEventListener('click', ev => {
        const b = ev.target.closest('[data-n]');
        if (!b) return;
        o.seconds = +b.dataset.n;
        this.makeReady(o.kind || cut.plan.ready);
      });
      const lines = ask.includes('lines') ? node(`<label class="cut-field cut-words">What is good about the server: each point on a line of its own<textarea rows="3" maxlength="200"></textarea></label>`) : null;
      if (lines) {
        const field = lines.querySelector('textarea');
        field.value = (o.words.lines || kind.lines).join('\n');
        field.addEventListener('change', () => {
          o.words.lines = field.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 6);
          this.makeReady(o.kind || cut.plan.ready);
        });
      }
      return [
        this.note('Choose what it will be like. Every piece, word and sound can be changed later.'),
        this.tiles({ name: 'Ready-made clips', cls: 'is-ready', items: Object.entries(ready.KINDS).map(([id, x]) => ({ id, name: x.name, html: art(x.art), more: `<small>${e(x.about)}</small>` })), get: plan => plan.ready, press: x => this.makeReady(x.id) }),
        kind && this.group(`For the clip “${kind.name}”`, ask.includes('title') && say('Large caption', 'title', kind.title || 'May be left empty', 40), ask.includes('nick') && say('Name at the end', 'nick', 'No name', 16), ask.includes('server') && say('Server Address', 'server', 'play.example.ru', 80, place), ask.includes('server') && this.serverPick(x => { o.words.server = x; o.words.title ||= x.name.toUpperCase().slice(0, 40); this.makeReady(o.kind || cut.plan.ready); }), lines, lengths,
          this.tuneButton(o), this.buttons([['refresh', 'Make it anew', () => this.makeReady(o.kind || cut.plan.ready)]])),
      ];
    }
    // The recordings a ready film can be made of: those that are in the film already.
    material() {
      const { plan } = this.cut, used = core.used(plan), all = Object.entries(plan.media).filter(([, m]) => m.kind === 'film');
      const list = all.filter(([id]) => used.has(id));
      return (list.length ? list : all).map(([, m]) => m);
    }
    tuneButton(o) {
      const el = node(`<div class="cut-field cut-pick"><span class="cut-label">Music</span><button type="button" class="btn small">${icon('music')}<span>${e(o.music === null ? 'No music' : o.music?.title || 'Find a look')}</span></button></div>`);
      el.querySelector('button').addEventListener('click', async ev => {
        const b = ev.target.closest('button'), r = b.getBoundingClientRect(), all = await this.tunes();
        this.cut.menu(r.left, r.bottom + 4, [['close', 'No music', '', () => set(null)], ['wand', 'Find a look', '', () => set(undefined)], null, ...all.map(x => ['music', `${x.title} · ${MOODS[x.mood] || ''}`, '', () => set(x)])], b);
      });
      const set = tune => {
        o.music = tune;
        this.makeReady(o.kind || this.cut.plan.ready);
      };
      return el;
    }
    /** Puts a finished film together. It is one step: the film that was there comes back with one press. */
    async makeReady(kind) {
      const { cut } = this, films = this.material(), o = this.ready ||= { words: { nick: s.nick || '' } }, of = window.cutReady.KINDS[kind];
      if (!films.length || !of || this.makes) return;
      this.makes = true;
      this.taste.stop();
      cut.player.pause();
      cut.el.classList.add('is-making');
      try {
        const all = await this.tunes().catch(() => []), tune = o.music === undefined ? all.filter(x => x.mood === of.mood)[0] || all[0] : o.music;
        const loud = await Promise.all(films.map(media => (media.marks.length ? [] : this.loud(media))));
        const music = tune ? await cut.lib.tune(cut.sources, tune).catch(() => null) : null;
        await cut.linked;
        const title = o.words.title ?? of.title, plan = window.cutReady.make(kind, {
          films: films.map((media, i) => ({ media, loud: loud[i] })), seconds: o.seconds || of.seconds, music, title: cut.plan.title || kind === 'server' && o.words.server?.name || of.name,
          // What the player has brought stays at hand; sounds of the last ready film go with it.
          media: Object.fromEntries(Object.entries(cut.plan.media).filter(([, m]) => m.from !== 'made' && m.from !== 'music')),
          words: { nick: o.words.nick, title, link: cut.lib.link, server: o.words.server, ...(o.words.lines ? { lines: o.words.lines } : {}) },
          // The form of the film stays when the player has chosen it.
          size: o.kind || cut.plan.shaped ? Object.keys(core.SIZES).find(k => core.SIZES[k].w === cut.plan.w && core.SIZES[k].h === cut.plan.h) : of.size,
        });
        if (cut.closed) return;
        o.kind = kind;
        cut.do(`Ready-made clip: ${of.name}`, { ...plan, ...(cut.plan.shaped ? { shaped: true } : {}) });
        cut.choose([]);
        this.adding = true;
        this.redraw();
        cut.line.fit();
        cut.seek(0);
        if (!calm()) cut.player.play();
      } catch (err) {
        toast(String(err?.message || err), true);
      } finally {
        this.makes = false;
        cut.el.classList.remove('is-making');
      }
    }
    // Where a recording without marks is loudest. A long one is listened to only at its end.
    async loud(media) {
      if (!media.sounds.length || media.long > 600 * T) return [];
      const pcm = this.cut.sources.pcm(media, media.apart ? 1 : 0), out = [];
      for (let k = 0; k * snd.BLOCK < pcm.long; k++) {
        await pcm.block(k).ready;
        for (const x of pcm.peaks.get(k) || []) out.push((x / 255) ** 2);
      }
      return window.cutReady.loudest(out.slice(0, Math.round(media.long / T * 50)));
    }
    tunes() { return this.cut.lib.music(); }
    go(shelf) {
      this.adding = true;
      this.shelf = shelf;
      this.root.classList.remove('is-shut');
      this.refresh();
    }

    shelf_film() {
      this.title('film', 'Videos and pictures');
      const { cut } = this, { lib, plan } = cut, own = Object.entries(plan.media).filter(([, m]) => m.kind !== 'sound').map(([id, m]) => ({ id, media: m }));
      const over = node(`<label class="check cut-flag"><input type="checkbox"${this.over ? ' checked' : ''}><span>Put on top of the clip<small>As a picture in the corner, above the main row</small></span></label>`);
      over.firstElementChild.addEventListener('change', ev => { this.over = ev.target.checked; });
      const films = lib.films || [], shown = films.slice(0, this.many);
      return [
        this.buttons([['folder', phone() ? 'Video or picture from the phone' : 'File from the computer', async () => cut.add(await lib.pick(), { over: this.over }), 'primary'], ['square', 'Colored background', () => this.colour()]]),
        over,
        this.group(phone() ? 'Ready-made clips' : 'Recordings of the game', films.length ? this.filmTiles(shown.map(f => ({ id: f.name, name: lib.when(f), title: f.name, film: f, at: lib.moment(f), foot: clock(f.seconds * T) })), x => cut.add([x.film], { over: this.over })) : this.note(phone() ? 'Your finished clips will be here. Take videos and pictures with the button above.' : 'Recordings of the game will appear here. Press F8 in the game and the last seconds are saved.'),
          films.length > shown.length && this.buttons([['down', 'Show more', () => { this.many += 24; this.redraw(); }]])),
        own.length && this.group('Already in the clip', this.filmTiles(own.map(({ id, media }) => ({ id, name: media.title || media.file, media, at: Math.min(media.long / 3, T * 3), foot: media.kind === 'image' ? '' : clock(media.long) })), x => this.again(x.id))),
        phone() ? null : this.note('You can simply drag files into the window.'),
      ];
    }
    filmTiles(items, press) {
      const el = this.tiles({ name: 'Videos', cls: 'is-films', items: items.map(x => ({ ...x, more: x.foot ? `<em>${x.foot}</em>` : '' })), press });
      const paint = () => {
        let all = true;
        for (const b of el.querySelectorAll('[data-i]')) {
          const x = items[b.dataset.i], canvas = b.querySelector('canvas');
          if (canvas.dataset.has) continue;
          const pic = this.cut.thumbs.get(x.media ? eng.nameOf(x.media) : x.film.name, Math.round(x.at));
          if (!pic) {
            all &&= pic === false;
            continue;
          }
          canvas.dataset.has = '1';
          const k = Math.max(canvas.width / pic.width, canvas.height / pic.height);
          canvas.getContext('2d').drawImage(pic, (canvas.width - pic.width * k) / 2, (canvas.height - pic.height * k) / 2, pic.width * k, pic.height * k);
        }
        return all;
      };
      el.pictures = paint;
      paint();
      return el;
    }
    /** New small pictures have come. */
    pictures() { for (const f of this.fields) f.pictures?.(); }
    // The same source once more.
    again(id) {
      const { cut } = this, part = core.partOf(cut.plan, id), here = core.under(cut.plan, cut.now);
      if (this.over) return void cut.lay('On top of the clip', { ...part, size: 0.45, x: 0.22, y: -0.28, round: 0.06 }, { long: part.long });
      cut.do('Add once more', core.insert(cut.plan, [part], here ? here.i + (cut.now - here.at > here.part.long / 2 ? 1 : 0) : 0));
      cut.choose([part.id]);
    }
    colour() {
      const { cut } = this, part = { id: core.newId(), kind: 'colour', long: 3 * T, colour: '#1b2f55', colour2: '#070b13' }, here = core.under(cut.plan, cut.now);
      cut.do('Colored background', core.insert(cut.plan, [part], here ? here.i + (cut.now - here.at > here.part.long / 2 ? 1 : 0) : 0));
      cut.choose([part.id]);
      cut.seek(core.find(cut.plan, part.id).at);
    }

    shelf_text() {
      this.title('type', 'Text');
      const { cut } = this, add = (words, style, more = {}) => {
        const { enter, count, text, ...rest } = more, part = { kind: 'text', text: text || words, style: { ...draw.STYLES[style][1] }, enter: { kind: enter?.[0] || 'pop', long: ticks(enter?.[1] || 0.35) }, ...rest, y: Math.min(rest.y || 0, core.spot(cut.plan, 'low').y) };
        if (!count) return cut.lay('Caption', part);
        // A count: one number after another.
        let { plan } = cut;
        const from = cut.now, ids = [];
        count.forEach((n, i) => {
          const id = core.newId();
          ids.push(id);
          plan = core.lay(plan, { ...part, id, text: n, long: T }, from + i * T);
        });
        cut.do('Countdown', plan);
        cut.choose(ids);
        cut.demo(from, from + count.length * T);
      };
      const lines = node('<div class="cut-field cut-words"><textarea rows="4" maxlength="4000" aria-label="Text of the subtitles" placeholder="Every line becomes a subtitle of its own"></textarea></div>');
      return [
        this.styleTiles(x => { add('Your text', x.id); this.edit(); }),
        this.group('Put in place at once', this.buttons(TEXTS.map(([name, style, more]) => ['', name, () => add(name, style, more)]))),
        this.fold('Subtitles from a text', [this.note('Paste what is said: the lines will follow one another from the playhead, each for as long as it takes to read.'), lines, this.buttons([['captions', 'Lay out over the clip', () => this.captions(lines.querySelector('textarea').value)]])]),
      ];
    }
    captions(text) {
      const { cut } = this, lines = text.split('\n').map(x => x.trim()).filter(Boolean);
      if (!lines.length) return toast('Paste a text first');
      let { plan } = cut, t = core.snap(plan, cut.now);
      const ids = [], end = core.total(plan);
      for (const line of lines) {
        const long = core.snap(plan, ticks(Math.max(1.3, 0.5 + draw.letters(line) / 15)));
        if (plan.main.length && t + T / 2 > end) break;
        const id = core.newId();
        ids.push(id);
        plan = core.lay(plan, { id, kind: 'text', text: line, style: { ...draw.STYLES.subtitle[1] }, ...core.spot(plan, 'low'), long: Math.min(long, plan.main.length ? end - t : long) }, t);
        t += long;
      }
      if (!ids.length) return toast('The clip already ends here. Put the playhead earlier');
      cut.do('Subtitles', plan);
      cut.choose(ids);
      if (ids.length < lines.length) toast(`Lines that fit: ${ids.length} of ${lines.length}, the clip ends after that`);
    }

    shelf_sound() {
      this.title('sound', 'Sound');
      const { cut } = this, tabs = node(`<div class="cut-tabs" role="group" aria-label="What kind of sound">${[['music', 'music', 'Music'], ['made', 'sparkles', 'Sounds'], ['voice', 'mic', 'Voice-over'], ['own', 'folder', 'Your own file']].map(([id, sign, words]) => `<button type="button" data-tab="${id}" aria-pressed="${id === this.sounds}">${icon(sign)}<span>${words}</span></button>`).join('')}</div>`);
      tabs.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-tab]');
        if (!b) return;
        if (b.dataset.tab === 'own') return void cut.add(await cut.lib.pick());
        this.sounds = b.dataset.tab;
        this.refresh();
      });
      const row = (id, sign, name, about, open, add) => {
        const el = node(`<div class="cut-tune"><button type="button" class="icon-btn small" aria-pressed="false" aria-label="Listen: ${e(name)}">${icon('play')}</button><span><b>${e(name)}</b><small>${about}</small></span><button type="button" class="btn small" aria-label="Add: ${e(name)}">${icon('plus')}<span>Into the clip</span></button></div>`), [play, plus] = el.querySelectorAll('button');
        play.addEventListener('click', () => this.taste.play(id, open, play));
        plus.addEventListener('click', add);
        return el;
      };
      const list = (rows, look = '') => {
        const el = node(`<div class="cut-tunes ${look}"></div>`);
        el.append(...rows);
        return el;
      };
      if (this.sounds === 'voice') {
        this.voices ||= new window.cutVoice.Voice(cut);
        return [tabs, this.voices.open(() => { this.voices = null; })];
      }
      if (this.sounds === 'made') {
        return [tabs, this.note('The sound will go where the playhead stands.'), list(Object.entries(snd.MADE).map(([id, [name, long]]) => row(id, 'sound', name, `${comma(long, 1)} s`, async () => snd.made(id), () => {
          const [plan, media] = core.addMedia(cut.plan, snd.mediaOf(id));
          cut.lay(`Sound: ${name}`, { ...core.partOf(plan, media) }, { plan });
        })))];
      }
      const box = node('<div class="stack"></div>');
      box.append(node(`<p class="cut-note">${icon('refresh')} Loading the list…</p>`));
      this.tunes().then(all => {
        const about = x => [MOODS[x.mood], x.by !== OURS && x.by, clock((x.seconds || 0) * T)].filter(Boolean).map(e).join(' · ');
        box.replaceChildren(...(all.length ? [list(all.map(x => {
          const el = row(`music:${x.slug}`, 'music', x.title, about(x), async () => cut.sources.pcm(await cut.lib.tune(cut.sources, x)), () => this.addTune(x));
          if (x.bpm) el.title = `${x.bpm} beats per minute`;
          return el;
        }), 'is-wide')] : [this.note('No music yet. You can add a file of your own.')]));
        if (all.length) box.append(this.note('All the music may be used in any clips, on YouTube and on TikTok too: it is given to everyone (CC0).'));
      }, err => box.replaceChildren(this.note(`The list of music did not load: ${e(String(err?.message || err))}`), this.buttons([['refresh', 'Again', () => this.redraw()]])));
      return [tabs, box];
    }
    async addTune(tune) {
      const { cut } = this;
      try {
        const [plan, media] = core.addMedia(cut.plan, await cut.lib.tune(cut.sources, tune)), end = core.total(plan) || plan.media[media].long, music = plan.rows.flatMap(r => r.parts).find(p => plan.media[p.media]?.from === 'music');
        // One piece of music is enough: another one takes the place of the first.
        if (music) return void cut.do('Other music', core.swap(plan, music.id, media));
        cut.lay('Music', { kind: 'sound', media, from: 0, loop: true, free: true, sound: { gain: 0.6, out: Math.min(ticks(1.5), end / 4) } }, { plan, at: 0, long: end });
      } catch (err) {
        toast(String(err?.message || err), true);
      }
    }
    /** Opens the place where one speaks over the film. */
    voice() {
      this.sounds = 'voice';
      this.go('sound');
    }

    shelf_fx() {
      this.title('sparkles', 'Effects');
      const { cut } = this;
      return [
        this.group('For a moment or for a while', this.fxTiles(x => { cut.lay(`Effect: ${x.name}`, { kind: 'fx', fx: x.id, power: 0.7 }, { long: ticks(LONG[x.id] || 2) }); this.demoFx(); })),
        cut.plan.main.length > 1 && this.group('Between pieces', this.passTiles(x => {
          // The joint next to the moment that is shown.
          const all = core.layout(cut.plan).slice(0, -1), near = all.reduce((best, p) => (Math.abs(p.end - cut.now) < Math.abs(best.end - cut.now) ? p : best));
          this.put(x.id ? `Transition: ${x.name}` : 'No transition', core.passTo(cut.plan, near.part.id, x.id ? { kind: x.id, long: ticks(0.5) } : null));
          if (x.id) cut.demo(near.end - T * 0.65, near.end + T * 0.65);
        }), this.buttons([['shuffle', 'Different ones on all joints', () => this.mixed()]])),
      ];
    }
    shelf_sticker() {
      this.title('sticker', 'Stickers');
      return [
        this.itemTiles(x => this.cut.lay('Sticker', { kind: 'sticker', item: x.id, enter: { kind: 'pop', long: ticks(0.35) }, move: { kind: 'bob' } })),
        this.buttons([['image', 'Your own picture', async () => this.cut.add(await this.cut.lib.pick(), { over: true })]]),
      ];
    }
    shelf_card() {
      this.title('card', 'Plates');
      const { cut } = this, nick = s.nick || '', items = Object.entries(draw.CARDS).map(([id, [name, part]]) => ({ id, name, part: { ...part, ...(id === 'line' ? { title: nick || 'Name', text: 'mcdev.su' } : {}), ...(part.face ? { nick, text: id === 'invite' ? nick : '' } : {}), ...(id === 'server' ? { text: cut.lib.servers()[0]?.address || 'play.example.ru', link: cut.lib.servers()[0]?.link || '' } : {}), ...(['invite', 'channel', 'mcdev'].includes(id) ? { link: cut.lib.link || '' } : {}) } }));
      for (const x of items) {
        x.draw = canvas => {
          // A banner is long and low, and so is its picture.
          canvas.width = 480;
          canvas.height = 150;
          const g = canvas.getContext('2d'), made = draw.card(x.part, { w: 1080, h: 1080 }, 1, 1), k = Math.min((canvas.width - 24) / made.width, (canvas.height - 24) / made.height);
          g.fillStyle = '#2b3a55';
          g.fillRect(0, 0, canvas.width, canvas.height);
          g.imageSmoothingQuality = 'high';
          g.drawImage(made, (canvas.width - made.width * k) / 2, (canvas.height - made.height * k) / 2, made.width * k, made.height * k);
        };
      }
      return [
        this.note('Who plays and where to join. The camera of a phone reads the code on the plate.'),
        this.tiles({ name: 'Plates', cls: 'is-cards', items, press: x => { cut.lay(`Plate: ${x.name}`, { kind: 'card', ...x.part, ...(x.id === 'line' ? { y: cut.plan.h > cut.plan.w ? -0.4 : 0.42 } : core.spot(cut.plan, 'card')), enter: { kind: x.id === 'line' ? 'left' : 'up', long: ticks(0.4) }, leave: { kind: 'fade', long: ticks(0.3) } }, { long: 4 * T }); } }),
      ];
    }
    /** Where the code on a banner may lead: to the launcher by the player's link, to the player as a friend, to a server. */
    async linkPick(b) {
      const { cut } = this, put = (name, more) => this.put(name, this.each(cut.plan, (plan, id) => core.set(plan, id, more))), all = cut.lib.servers();
      b.disabled = true;
      const own = await cut.lib.links().catch(() => ({ open: cut.lib.link, friend: '' }));
      b.disabled = false;
      if (!b.isConnected) return;
      const r = b.getBoundingClientRect();
      cut.menu(r.left, r.bottom + 4, [
        ['download', s.user ? 'My link to the launcher: newcomers bring a reward' : 'Launcher page', '', () => put('Link to the launcher', { link: own.open })],
        own.friend && ['users', 'Friend invitation', '', () => {
          put('Friend invitation', { link: own.friend });
          toast('Whoever points a camera at this code becomes your friend at once. For a clip that everyone will see, a link to the launcher is better');
        }],
        ...(all.length ? [null, ...all.map(x => ['server', x.name, '', () => put('Server on the plate', { text: x.address, link: x.link || '' })])] : []),
      ].filter(x => x !== '' && x !== undefined), b);
    }
    /** Servers of the player, to take an address and a link from. */
    serverPick(then) {
      const all = this.cut.lib.servers();
      if (!all.length) return null;
      return this.buttons([['server', 'Take one of my servers', b => {
        const r = b.getBoundingClientRect();
        this.cut.menu(r.left, r.bottom + 4, all.map(x => ['server', x.name, '', () => then(x)]), b);
      }]]);
    }
    shelf_whole() {
      this.title('sliders', 'The whole clip');
      const { cut } = this, of = { get: plan => plan.look, set: (plan, v) => { const look = { ...plan.look, ...v }; return core.setPlan(plan, { look: Object.values(look).some(x => x !== undefined) ? look : undefined }); } };
      return [
        this.tiles({ name: 'Shape', cls: 'is-shapes', items: Object.entries(core.SIZES).map(([id, x]) => ({ id, name: x.name, html: `<i class="cut-form" data-css="--w:${x.w / 1920};--h:${x.h / 1920}"></i>`, more: `<small>${x.of}</small>` })), get: plan => Object.keys(core.SIZES).find(k => core.SIZES[k].w === plan.w && core.SIZES[k].h === plan.h), press: x => cut.shape(x.id) }),
        this.pickOne({ name: 'Frames per second', options: [[30, '30'], [60, '60']], get: plan => plan.fps, set: (plan, v) => core.fix({ ...plan, fps: v }) || plan }),
        this.paint({ name: 'Color of empty places', get: plan => plan.back, set: (plan, v) => core.setPlan(plan, { back: v || '#000000' }) }),
        this.group('Sound of the whole clip',
          this.slide({ name: 'Music is quieter under a voice', low: 0, high: 1, usual: 0.6, get: plan => plan.duck ?? 0.6, set: (plan, v) => core.setPlan(plan, { duck: v }) }),
          this.flag({ name: 'Volume like everyone’s', about: 'The clip will be neither quieter nor louder than others on the site', get: plan => plan.loud !== false, set: (plan, v) => core.setPlan(plan, { loud: v ? undefined : false }) })),
        this.fold('Color of the whole clip', this.looks(of)),
        this.fold('Look of the tracks', [this.buttons([['settings', 'Main row', () => cut.chooseRow('main')], ...cut.plan.rows.map((r, i) => [r.kind === 'sound' ? 'sound' : 'layers', r.name || `${r.kind === 'sound' ? 'Sound' : 'On top'} ${cut.plan.rows.slice(0, i + 1).filter(x => x.kind === r.kind).length}`, () => cut.chooseRow(r.id)])])]),
      ];
    }

    // ---- From elsewhere ----------------------------------------------------------------------------------------------

    /** Brings the player to the words of what is chosen. */
    edit() {
      if (this.mode !== 'part') return;
      const tab = { text: 'words', card: 'card' }[this.kind];
      this.root.classList.remove('is-shut');
      if (tab && this.tab !== tab) {
        this.tabs[this.kind] = tab;
        this.refresh();
      }
      const field = tab && this.body.querySelector('textarea, .cut-words input');
      if (!field) return this.body.focus({ preventScroll: true });
      field.focus({ preventScroll: true });
      field.select();
    }
    async swap() {
      const { one } = this.cut, file = one && await this.cut.lib.ask('What to replace it with');
      if (file) await this.cut.swap(one.part.id, file);
      this.redraw();
    }
  }

  window.cutPanel = { Panel, node, MOODS };
})();
