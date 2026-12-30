// Made of ../cut.js by "go run ./cmd/words launcher": change that file, not this one.
// The editor of films. The picture stands above or beside, its time lies below, and next to them is all
// that can be added to the film or changed about what is chosen. Every change goes through `do`, so every
// one can be taken back, and the film is kept by itself after each of them.
(() => {
  'use strict';
  const core = window.cutCore, eng = window.filmEngine, { T, clamp } = core, { Line, clock } = window.cutLine;
  // What is done to a part: its sign, its words and the key for it.
  const ACTS = {
    split: ['scissors', 'Cut', 'S'],
    remove: ['trash', 'Delete', 'Delete'],
    double: ['copy', 'Duplicate', 'Ctrl+D'],
    freeze: ['freeze', 'Freeze frame', 'E'],
    head: ['step-forward', 'Remove up to the playhead', 'Q'],
    tail: ['step-back', 'Remove after the playhead', 'W'],
    back: ['rewind', 'Backwards', 'R'],
    detach: ['unlink', 'Detach the sound', 'U'],
    lift: ['over', 'On top of the clip', 'O'],
    mute: ['volume-off', 'Muted speaker', ''],
    copy: ['copy', 'Copy', 'Ctrl+C'],
    paste: ['paste', 'Paste here', 'Ctrl+V'],
    lock: ['lock', 'Pin', ''],
  };
  const KEYS = [
    ['Space', 'Play and stop'], ['← →', 'A frame back and forward, a second with Shift'], ['↑ ↓', 'To the previous and the next joint'], ['Home, End', 'To the start and to the end'],
    ['S', 'Cut'], ['Q, W', 'Remove before the playhead and after it'], ['Delete', 'Delete'], ['Ctrl+Z, Ctrl+Y', 'Undo and redo'], ['Ctrl+C, Ctrl+V', 'Copy and paste'],
    ['Ctrl+D', 'Duplicate'], ['E', 'Freeze frame'], ['R', 'Backwards'], ['U', 'Detach the sound'], ['O', 'On top of the clip and back'], ['Alt and arrows', 'Move on the picture'],
    ['Ctrl+wheel', 'Tracks closer and further'], ['Wheel over the picture', 'Larger and smaller'], ['Alt while dragging', 'Without snapping'], ['F', 'Full screen'], ['Esc', 'Clear the selection'],
  ];
  // The grips of a chosen part: what each one does, the side it cuts, and where it stands from the middle.
  const GRIPS = [
    ['nw', 'size', undefined, -1, -1], ['ne', 'size', undefined, 1, -1], ['se', 'size', undefined, 1, 1], ['sw', 'size', undefined, -1, 1],
    ['w', 'crop', 0, -1, 0], ['n', 'crop', 1, 0, -1], ['e', 'crop', 2, 1, 0], ['s', 'crop', 3, 0, 1], ['turn', 'turn', undefined, 0, 1],
  ];
  /** How far one gets on the way from a point by (dx, dy) inside a picture: from 0, when it is all outside, to 1. */
  function far(x, y, dx, dy, w, h) {
    let from = 0, to = 1;
    for (const [at, by, most] of [[x, dx, w], [y, dy, h]]) {
      if (Math.abs(by) < 0.01) {
        if (at < 0 || at > most) return 0;
        continue;
      }
      const a = -at / by, b = (most - at) / by;
      from = Math.max(from, Math.min(a, b));
      to = Math.min(to, Math.max(a, b));
    }
    return to > from ? to : 0;
  }
  const typed = el => !!el?.closest?.('input:not([type=range]):not([type=checkbox]):not([type=color]), textarea, select');
  // What was copied stays for the next film too.
  let clip = null;

  class Cut {
    /** `lib` is the page of films: it reads files, knows the recordings and takes the player back. */
    constructor(root, { plan, id = null, shelf = 'film', lib }) {
      Object.assign(this, { root, id, lib, chosen: new Set(), joint: null, row: null, draft: null, off: [], fingers: new Map(), kept: plan, sent: plan.sent || null, writing: Promise.resolve(), lost: new Set(), bare: !!id && !plan.cover });
      this.history = core.history(plan);
      this.sources = new eng.Sources(lib.door);
      this.thumbs = new eng.Thumbs(this.sources, 60);
      this.build();
      this.player = new eng.Player(this.canvas, this.sources, { onTime: t => this.tick(t), onState: on => this.state(on), onFault: err => this.fault(err), onShow: () => this.shown() });
      this.thumbs.rest = () => this.player.playing;
      this.thumbs.onNew = () => {
        this.line.paintSoon(true);
        this.panel.pictures();
      };
      this.sources.onSound = () => this.line.paintSoon(true);
      this.line = new Line(this, this.$('.cut-line'));
      this.panel = new window.cutPanel.Panel(this, this.$('.cut-panel'), shelf);
      this.player.loud(clamp(saved('film-volume') ?? 1, 0, 1));
      this.listen();
      this.player.set(plan);
      this.changed();
      this.line.fit();
      this.check();
    }
    $(what) { return this.el.querySelector(what); }
    on(target, kind, fn, how) {
      target.addEventListener(kind, fn, how);
      this.off.push(() => target.removeEventListener(kind, fn, how));
    }
    /** The film as it is seen: while a hand moves something, as it would be. */
    get plan() { return this.draft || this.history.plan; }
    get now() { return this.player.at; }

    build() {
      const small = (act, sign, words, more = '') => `<button type="button" class="icon-btn small" data-cut="${act}" aria-label="${words}" title="${words}"${more}>${icon(sign)}</button>`;
      this.root.innerHTML = `<div class="cut">
        <header class="cut-bar">
          <button type="button" class="btn small" data-cut="leave" aria-label="To the clips">${icon('back')}<span>Videos</span></button>
          <input class="cut-title" maxlength="120" aria-label="Title of the clip" placeholder="Title of the clip">
          <span class="cut-kept" role="status"></span>
          <span class="cut-pair">${small('undo', 'undo', 'Cancel')}${small('redo', 'redo', 'Put back')}</span>
          <button type="button" class="btn small cut-shape" data-cut="shape" aria-haspopup="menu" title="Shape of the clip"><b></b>${icon('down')}</button>
          ${small('help', 'keyboard', 'Keys')}
          <button type="button" class="btn primary small" data-cut="out">${icon('check')}<span>Done</span></button>
        </header>
        <section class="cut-panel" aria-label="What to add and set up"></section>
        <section class="cut-view" aria-label="Picture of the clip">
          <div class="cut-stage" data-making="Making the clip…"><div class="cut-frame"><canvas class="cut-screen"></canvas><div class="cut-safe" hidden><i></i><i></i></div><div class="cut-over"><i class="cut-rule is-x" hidden></i><i class="cut-rule is-y" hidden></i>
            <div class="cut-clip" hidden><i></i></div><div class="cut-box" hidden>${GRIPS.map(([g, what, side]) => `<i class="cut-grip is-${g}" data-grip="${what}"${side === undefined ? '' : ` data-side="${side}"`}></i>`).join('')}</div></div></div>
            <div class="cut-fault" role="alert" hidden></div></div>
          <div class="cut-play">
            <span class="cut-times"><b>0:00,0</b> <span>0:00</span></span>
            <span class="cut-pair">${small('first', 'step-back', 'To the start (Home)')}<button type="button" class="icon-btn cut-go" data-cut="play" aria-label="Play" title="Play (space)">${icon('play')}</button>${small('last', 'step-forward', 'To the end (End)')}</span>
            <span class="cut-pair is-end">${small('round', 'repeat', 'In a circle', ' aria-pressed="false"')}<span class="cut-loud">${small('silent', 'volume', 'Sound of the preview')}<input type="range" min="0" max="1" step="0.02" aria-label="Volume of the preview"></span>${small('safe', 'smartphone', 'Where the buttons of MTock are', ' aria-pressed="false"')}${small('whole', 'maximize', 'Full screen (F)')}</span>
          </div>
        </section>
        <section class="cut-time" aria-label="Tracks of the clip">
          <div class="cut-tools" role="toolbar" aria-label="Editing">
            <span class="cut-acts">${['split', 'remove', 'double', 'head', 'tail', 'freeze', 'back', 'lift', 'detach'].map(a => this.act(a)).join('')}</span>
            <span class="cut-pair is-end">${small('voice', 'mic', 'Voice over')}${small('magnet', 'magnet', 'Snap to edges and marks', ' aria-pressed="true"')}${small('farther', 'zoom-out', 'Next')}<input class="cut-near" type="range" min="0" max="1" step="0.001" aria-label="How close the tracks are seen">${small('nearer', 'zoom-in', 'Closer')}${small('fit', 'scaling', 'The whole clip on the screen')}</span>
          </div>
          <div class="cut-line" tabindex="-1"></div>
        </section>
        <div class="cut-hint" hidden></div>
      </div>`;
      this.el = this.root.firstElementChild;
      this.canvas = this.$('.cut-screen');
      this.frame = this.$('.cut-frame');
      this.over = this.$('.cut-over');
      this.box = this.$('.cut-box');
      this.lines = this.$('.cut-clip');
      this.times = [this.$('.cut-times b'), this.$('.cut-times span')];
      this.$('.cut-title').value = this.history.plan.title || '';
    }
    rename(title) {
      this.$('.cut-title').value = title;
      this.do('Title', core.setPlan(this.history.plan, { title }), 'title');
    }
    act(name, cls = '') {
      const [sign, words, key] = ACTS[name];
      return `<button type="button" class="cut-act ${cls}" data-cut="${name}" title="${words}${key ? ` (${key})` : ''}">${icon(sign)}<span>${words}</span></button>`;
    }

    listen() {
      const { el } = this;
      this.on(el, 'click', ev => {
        const b = ev.target.closest('[data-cut]');
        if (!b || !el.contains(b) || b.disabled) return;
        // Else the space bar would press the same button again instead of playing.
        if (ev.detail) b.blur();
        this.press(b.dataset.cut, b);
      });
      this.on(document, 'keydown', ev => this.key(ev));
      this.on(this.over, 'pointerdown', ev => this.grab(ev));
      this.on(this.over, 'dblclick', () => this.edit());
      this.on(this.over, 'wheel', ev => this.wheel(ev), { passive: false });
      this.on(this.over, 'contextmenu', ev => {
        ev.preventDefault();
        const id = this.hit(...this.share(ev));
        if (!id) return;
        this.choose([id]);
        this.partMenu(ev.clientX, ev.clientY);
      });
      this.on(this.$('.cut-title'), 'input', ev => this.do('Title', core.setPlan(this.history.plan, { title: ev.target.value }), 'title'));
      this.on(this.$('.cut-title'), 'keydown', ev => ev.key === 'Enter' && ev.target.blur());
      const loud = this.$('.cut-loud input');
      loud.value = saved('film-volume') ?? 1;
      this.on(loud, 'input', () => {
        this.player.loud(+loud.value);
        store('film-volume', +loud.value);
        this.volume();
      });
      this.on(this.$('.cut-near'), 'input', ev => { this.line.near = +ev.target.value; });
      this.watch = new ResizeObserver(() => this.measure());
      this.watch.observe(this.$('.cut-stage'));
      this.off.push(() => this.watch.disconnect());
      this.volume();
    }
    volume() {
      const b = this.$('[data-cut="silent"]'), off = !this.player || this.player.volume === 0;
      b.innerHTML = icon(off && this.player ? 'volume-off' : 'volume');
    }

    // ---- Changes --------------------------------------------------------------------------------------

    /** Makes a step. Steps with the same `join` that follow each other are one: a slider that is dragged. */
    do(name, plan, join = null) {
      this.draft = null;
      const some = this.history.do(name, plan, join);
      this.changed();
      if (some) this.keepSoon();
      return some;
    }
    /** The next change is a step of its own. */
    rest() { this.history.rest(); }
    /** Shows a film that is not decided yet; without one, that which is. */
    trial(plan) {
      this.draft = plan && plan !== this.history.plan ? plan : null;
      this.changed(true);
    }
    settle(name) {
      const { draft } = this;
      this.draft = null;
      if (draft) this.do(name, draft);
      else this.changed();
    }
    changed(live = false) {
      const { plan } = this;
      for (const id of this.chosen) if (!core.find(plan, id)) this.chosen.delete(id);
      if (this.joint && !plan.main.slice(0, -1).some(p => p.id === this.joint)) this.joint = null;
      if (this.row && this.row !== 'main' && !plan.rows.some(r => r.id === this.row)) this.row = null;
      const size = `${plan.w}x${plan.h}`;
      this.player.set(plan);
      if (this.sized !== size) {
        this.sized = size;
        this.el.classList.toggle('is-tall', plan.h > plan.w * 1.05);
        const known = Object.values(core.SIZES).find(x => x.w === plan.w && x.h === plan.h);
        this.$('.cut-shape b').textContent = known?.name || `${plan.w}×${plan.h}`;
        this.measure();
      }
      this.line.lay();
      this.times[1].textContent = clock(core.total(plan), true);
      this.tick(this.now);
      if (live) return;
      const title = this.$('.cut-title');
      if (title.value !== (plan.title || '')) title.value = plan.title || '';
      this.outline();
      this.tools();
      this.panel.refresh();
    }
    undo() { if (this.history.undo()) this.stepped(); }
    redo() { if (this.history.redo()) this.stepped(); }
    stepped() {
      this.draft = null;
      this.changed();
      this.keepSoon();
    }
    choose(ids) {
      const next = ids.filter((id, i) => core.find(this.plan, id) && ids.indexOf(id) === i);
      this.joint = this.row = null;
      this.chosen = new Set(next);
      this.picked();
    }
    chooseJoint(id) {
      this.chosen = new Set();
      this.row = null;
      this.joint = this.joint === id ? null : id;
      const at = this.joint && core.find(this.plan, id);
      if (at) this.seek(at.end);
      this.picked();
    }
    chooseRow(id) {
      this.chosen = new Set();
      this.joint = null;
      this.row = id;
      this.picked();
    }
    picked() {
      this.line.lay();
      this.outline();
      this.tools();
      this.panel.refresh();
    }
    /** The parts that are chosen, with their places. */
    get picks() { return [...this.chosen].map(id => core.find(this.plan, id)).filter(Boolean); }
    get one() { return this.chosen.size === 1 ? this.picks[0] || null : null; }
    tools() {
      const { plan } = this, picks = this.picks, one = this.one, here = core.under(plan, this.now), t = this.now, film = one?.part.kind === 'film';
      const inside = picks.some(p => t > p.at && t < p.end) || (here && t > here.at && t < here.end) || (!plan.main.length && plan.rows.some(r => r.parts.some(p => t > p.at && t < p.at + p.long)));
      const can = {
        split: inside, remove: picks.length || this.joint, double: picks.length, head: inside, tail: inside, freeze: here?.part.kind === 'film', back: picks.some(p => p.part.kind === 'film' || p.part.kind === 'sound'),
        lift: one && core.KINDS[one.part.kind].main && (one.row || plan.main.length > 1), detach: film && core.hears(plan.media[one.part.media]) && !one.part.sound?.off,
      };
      for (const [name, on] of Object.entries(can)) {
        const b = this.$(`.cut-acts [data-cut="${name}"]`);
        if (b) b.disabled = !on;
      }
      const lift = this.$('.cut-acts [data-cut="lift"]');
      lift.querySelector('span').textContent = one?.row && core.KINDS[one.part.kind].main ? 'Into the main row' : ACTS.lift[1];
      const { undoName, redoName } = this.history;
      for (const [name, words, key] of [['undo', undoName && `Undo: ${undoName}`, 'Ctrl+Z'], ['redo', redoName && `Redo: ${redoName}`, 'Ctrl+Y']]) {
        const b = this.$(`[data-cut="${name}"]`);
        b.disabled = !words;
        b.title = words ? `${words} (${key})` : name === 'undo' ? 'Nothing to undo' : 'Nothing to redo';
      }
      this.$('[data-cut="out"]').disabled = !core.total(plan);
    }

    // ---- What the buttons and keys do -------------------------------------------------------------------

    press(name, b = null) {
      const { player } = this;
      switch (name) {
        case 'leave': return this.out?.risks ? window.cutOut.open(this) : this.lib.back();
        case 'undo': return this.undo();
        case 'redo': return this.redo();
        case 'out': return window.cutOut.open(this);
        case 'voice': return this.panel.voice();
        case 'help': return dialog('Keys of the editor', `<dl class="cut-keys">${KEYS.map(([k, w]) => `<div><dt>${e(k)}</dt><dd>${e(w)}</dd></div>`).join('')}</dl>`);
        case 'play': return player.playing ? player.pause() : player.play();
        case 'first': return this.seek(0);
        case 'last': return this.seek(core.total(this.plan));
        case 'silent': {
          const range = this.$('.cut-loud input'), was = player.volume;
          player.loud(was ? 0 : this.was || 1);
          this.was = was || this.was;
          range.value = player.volume;
          store('film-volume', player.volume);
          return this.volume();
        }
        case 'round': return b.setAttribute('aria-pressed', String((player.round = !player.round)));
        case 'safe':
          this.safe = !this.safe;
          b.setAttribute('aria-pressed', String(this.safe));
          return this.covered(false);
        case 'whole': return this.whole();
        case 'magnet': return b.setAttribute('aria-pressed', String((this.line.magnet = !this.line.magnet)));
        case 'nearer': return this.line.zoom(this.line.scale * 1.5);
        case 'farther': return this.line.zoom(this.line.scale / 1.5);
        case 'fit': return this.line.fit();
        case 'shape': return this.shapeMenu(b);
        default: return this[name]?.();
      }
    }
    key(ev) {
      if (document.querySelector('dialog[open]') || ev.defaultPrevented || ev.isComposing) return;
      if (typed(ev.target)) return void (ev.key === 'Escape' && ev.target.blur());
      if (this.shut && ev.key === 'Escape') return void this.shut();
      const mod = ev.ctrlKey || ev.metaKey, k = ev.code, slider = ev.target.type === 'range', button = ev.target.closest?.('button, [role="menu"], label.check');
      const done = fn => { ev.preventDefault(); fn(); };
      if (mod) {
        const act = { KeyZ: ev.shiftKey ? 'redo' : 'undo', KeyY: 'redo', KeyC: 'copy', KeyX: 'take', KeyV: 'paste', KeyD: 'double', KeyB: 'split', KeyA: 'all', KeyS: 'keep', Equal: 'nearer', NumpadAdd: 'nearer', Minus: 'farther', NumpadSubtract: 'farther', Digit0: 'fit' }[k];
        // A copied word of the page stays the player's own.
        if (act === 'copy' && String(getSelection())) return;
        if (act) done(() => this.press(act));
        return;
      }
      if (ev.altKey) {
        const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (by && this.one) done(() => this.nudge(by[0] * (ev.shiftKey ? 10 : 1), by[1] * (ev.shiftKey ? 10 : 1)));
        return;
      }
      if (k === 'Space') return void (button && !ev.target.closest('.cut-part') ? 0 : done(() => this.press('play')));
      if (slider && /^(Arrow|Home|End|Page)/.test(k)) return;
      const one = core.frame(this.plan), step = { ArrowLeft: -1, ArrowRight: 1 }[k];
      if (step) return done(() => { this.player.pause(); this.seek(core.snap(this.plan, this.now) + step * (ev.shiftKey ? T : one)); });
      if (k === 'ArrowUp' || k === 'ArrowDown') return done(() => this.edge(k === 'ArrowDown'));
      const act = { Home: 'first', End: 'last', KeyS: 'split', KeyK: 'play', Delete: 'remove', Backspace: 'remove', KeyQ: 'head', KeyW: 'tail', KeyE: 'freeze', KeyR: 'back', KeyU: 'detach', KeyO: 'lift', KeyF: 'whole', Escape: 'leaveChoice', Enter: button ? '' : 'edit' }[k];
      if (act) done(() => this.press(act));
    }
    /** The «Back» of a phone closes what lies over the rows; with nothing there the film itself is left, and it is kept. */
    stepBack() {
      const { panel } = this, sheet = panel.small.matches && !panel.root.classList.contains('is-shut');
      if (this.shut) this.shut();
      else if (typed(document.activeElement)) document.activeElement.blur();
      else if (this.el.classList.contains('is-voicing')) panel.voices.stop();
      else if (this.el.classList.contains('is-whole')) this.whole();
      else if (sheet) panel.root.classList.add('is-shut');
      else if (this.chosen.size) this.choose([]);
      else this.press('leave');
    }
    leaveChoice() {
      if (this.el.classList.contains('is-whole')) this.whole();
      else this.choose([]);
    }
    // To the nearest place where something begins or ends.
    edge(ahead) {
      const all = [...core.layout(this.plan).flatMap(p => [p.at, p.end]), ...this.plan.rows.flatMap(r => r.parts.flatMap(p => [p.at, p.at + p.long]))].sort((a, b) => a - b), one = core.frame(this.plan) / 2;
      const to = ahead ? all.find(t => t > this.now + one) : all.filter(t => t < this.now - one).at(-1);
      this.seek(to ?? (ahead ? core.total(this.plan) : 0));
    }
    all() { this.choose([...this.plan.main, ...this.plan.rows.flatMap(r => r.parts)].map(p => p.id)); }
    split() {
      const t = this.now, { plan } = this, ids = this.picks.filter(p => t > p.at && t < p.end).map(p => p.part.id), here = core.under(plan, t);
      const next = core.splitAt(plan, t, ids.length ? ids : here ? [here.part.id] : null);
      if (next === plan) return toast('Put the playhead inside a piece: it is cut there');
      this.do('Cut', next);
      // The half after the cut is the one that is dealt with next.
      const fresh = ids.length ? ids : here ? [here.part.id] : [];
      this.choose([...this.plan.main, ...this.plan.rows.flatMap(r => r.parts)].filter(p => !core.find(plan, p.id) || (fresh.includes(p.id) && core.find(this.plan, p.id).at >= t)).map(p => p.id));
    }
    remove() {
      if (this.joint) return this.do('Remove the transition', core.passTo(this.plan, this.joint, null));
      if (!this.chosen.size) return;
      const next = core.remove(this.plan, [...this.chosen]);
      if (next === this.plan) return toast('The piece is locked. Open the lock to delete it');
      this.do('Delete', next);
    }
    // Leaves only what comes after the moment, or only what comes before it.
    head() { this.shorten('left', 'Remove up to the playhead'); }
    tail() { this.shorten('right', 'Remove after the playhead'); }
    shorten(side, name) {
      const t = this.now, ids = this.picks.filter(p => t > p.at && t < p.end).map(p => p.part.id), here = core.under(this.plan, t);
      const list = ids.length ? ids : here && t > here.at && t < here.end ? [here.part.id] : [];
      if (!list.length) return toast('Put the playhead inside a piece');
      const at = core.find(this.plan, list[0]);
      this.do(name, list.reduce((plan, id) => core.trim(plan, id, side, t), this.plan));
      if (side === 'left' && !at.row) this.seek(at.at);
    }
    double() {
      let { plan } = this;
      const fresh = [];
      for (const { part } of this.picks) {
        const [next, id] = core.duplicate(plan, part.id);
        plan = next;
        if (id) fresh.push(id);
      }
      if (!fresh.length) return;
      this.do('Duplicate', plan);
      this.choose(fresh);
      this.seek(core.find(this.plan, fresh[0]).at);
    }
    freeze() {
      const [plan, id] = core.freeze(this.plan, this.now);
      if (!id) return toast('Put the playhead on a video: this frame will freeze');
      this.do('Freeze frame', plan);
      this.choose([id]);
    }
    back() {
      const ids = this.picks.filter(p => p.part.kind === 'film' || p.part.kind === 'sound').map(p => p.part.id);
      if (!ids.length) return;
      const on = !core.find(this.plan, ids[0]).part.back;
      this.do('Backwards', ids.reduce((plan, id) => core.set(plan, id, { back: on || null }), this.plan));
    }
    mute() {
      const ids = this.picks.filter(p => p.part.kind === 'film' || p.part.kind === 'sound').map(p => p.part.id), on = !core.find(this.plan, ids[0])?.part.sound?.off;
      if (ids.length) this.do(on ? 'Muted speaker' : 'With sound', ids.reduce((plan, id) => core.set(plan, id, { sound: { off: on } }), this.plan));
    }
    lock() {
      const on = !this.picks[0]?.part.lock;
      this.do(on ? 'Pin' : 'Unlock', [...this.chosen].reduce((plan, id) => core.set(plan, id, { lock: on || null }), this.plan));
    }
    detach() {
      const id = [...this.chosen][0], [plan, ids] = core.detach(this.plan, id);
      if (!ids.length) return;
      this.do('Detach the sound', plan);
      this.choose(ids);
    }
    lift() {
      const { one } = this;
      if (!one || !core.KINDS[one.part.kind].main) return;
      if (!one.row && this.plan.main.length < 2) return toast('This is the only piece of the main row: there is nothing to put it on top of');
      this.do(one.row ? 'Into the main row' : 'On top of the clip', core.lift(this.plan, one.part.id));
    }
    copy() {
      const picks = this.picks;
      if (!picks.length) return;
      const first = Math.min(...picks.map(p => p.at));
      clip = { media: this.plan.media, parts: picks.map(p => ({ part: p.part, by: p.at - first, main: !p.row })) };
      toast(picks.length > 1 ? `Copied: ${picks.length}` : 'Copied');
    }
    take() {
      if (!this.chosen.size) return;
      this.copy();
      this.do('Cut', core.remove(this.plan, [...this.chosen]));
    }
    paste() {
      if (!clip) return toast('Copy a piece first: Ctrl+C');
      let { plan } = this;
      const t = this.now, fresh = [], own = part => {
        const { at, ...next } = part;
        next.id = core.newId();
        if (next.media) [plan, next.media] = core.addMedia(plan, clip.media[part.media]);
        fresh.push(next.id);
        return next;
      };
      const main = clip.parts.filter(p => p.main).map(p => own(p.part));
      if (main.length) {
        const here = core.under(plan, t);
        plan = core.insert(plan, main, here ? here.i + (t - here.at > here.part.long / 2 ? 1 : 0) : 0);
      }
      for (const p of clip.parts.filter(x => !x.main)) {
        const part = own(p.part);
        plan = core.lay(plan, part, t + p.by);
      }
      this.do('Paste', plan);
      this.choose(fresh);
    }
    eye(id) {
      const row = this.plan.rows.find(r => r.id === id), name = row?.kind === 'over' ? 'off' : 'quiet', on = !(row || this.plan)[name];
      const words = name === 'off' ? (on ? 'Hide the track' : 'Show the track') : on ? 'Sound of the track off' : 'Sound of the track on';
      this.do(words, row ? core.setRow(this.plan, id, { [name]: on || undefined }) : core.setPlan(this.plan, { quiet: on || undefined }));
    }
    /** Brings the player to where a part is changed: the words of a text, a banner or whatever is chosen. */
    edit() { this.panel.edit(); }

    // ---- Adding ------------------------------------------------------------------------------------------

    /** Lays a part over or under the film at the moment that is shown, and chooses it. */
    lay(name, part, { long = 3 * T, at = null, plan = this.plan } = {}) {
      const all = core.total(plan), start = core.snap(plan, at ?? (this.now >= all - core.frame(plan) && all > long ? all - long : this.now));
      // It ends with the film, unless too little of it would be left.
      const room = plan.main.length && part.kind !== 'sound' ? all - start : Infinity;
      const own = { id: core.newId(), long: Math.min(part.long || long, room > T / 2 ? room : Infinity), ...part };
      own.long = Math.min(own.long, room > T / 2 ? room : Infinity);
      this.do(name, core.lay(plan, own, start));
      this.choose([own.id]);
      // Where it is seen whole: at its first moment it is only on its way.
      const from = core.find(this.plan, own.id), look = from.at + Math.min(own.enter?.long || 0, from.part.long / 2);
      if (part.kind !== 'sound' && (this.now < look || this.now >= from.end)) this.seek(look);
      return own.id;
    }
    /** Puts files of the player and recordings into the film: each after the other, or over it. */
    async add(files, { over = false } = {}) {
      let { plan } = this;
      const fresh = [], bad = [];
      let main = [], place = null;
      for (const file of files) {
        try {
          const media = await this.lib.media(this.sources, file);
          let id;
          [plan, id] = core.addMedia(plan, media);
          const part = core.partOf(plan, id, file.from || 0, file.to ?? null);
          if (media.kind === 'image' && !over && !plan.main.length) part.long = 4 * T;
          fresh.push(part.id);
          if (media.kind === 'sound') plan = core.lay(plan, part, place ?? this.now);
          else if (over) plan = core.lay(plan, { ...part, size: 0.45, x: 0.22, y: -0.28, round: 0.06 }, this.now);
          else main.push(part);
        } catch (err) {
          bad.push(`${file.title || file.name}: ${err?.message || err}`);
        }
      }
      if (main.length) {
        const here = core.under(plan, this.now), i = plan.main.length ? (this.now >= core.total(plan) - core.frame(plan) ? plan.main.length : here.i + (this.now - here.at > here.part.long / 2 ? 1 : 0)) : 0;
        if (!plan.main.length) plan = this.shaped(plan, plan.media[main[0].media]);
        plan = core.insert(plan, main, i);
      }
      this.silent(fresh.map(id => plan.media[[...main, ...plan.rows.flatMap(r => r.parts)].find(p => p.id === id)?.media]));
      if (bad.length) toast(bad.length > 1 ? `Did not open: ${bad.join('; ')}` : `It did not open. ${bad[0]}`, true);
      if (!fresh.length) return [];
      const first = !this.plan.main.length;
      this.do(fresh.length > 1 ? 'Add files' : 'Add a file', plan);
      this.choose(fresh);
      if (first) this.line.fit();
      if (main.length) this.seek(core.find(this.plan, main[0].id).at);
      return fresh;
    }
    // The first film of an empty plan says how fast its pictures go; its form stays as the player chose it.
    shaped(plan, media) {
      const fps = media.kind === 'film' && media.fps ? [30, 60, 24, 25, 50].find(f => Math.abs(f - media.fps) < 0.6) || (media.fps > 34 ? 60 : 30) : plan.fps;
      return plan.fps === fps || plan.rows.length ? plan : { ...plan, fps };
    }
    /** Another file for a part: all that was done to it stays. */
    async swap(id, file) {
      try {
        const media = await this.lib.media(this.sources, file);
        const [plan, to] = core.addMedia(this.plan, media);
        this.do('Replace the file', core.swap(plan, id, to));
        this.lost.delete(eng.nameOf(media));
        this.silent([media]);
      } catch (err) {
        toast(String(err?.message || err), true);
      }
    }
    /** Says at once that a file will not be heard: a slider that does nothing would not tell. */
    silent(all) {
      const deaf = new Set(all.filter(m => m?.sounds?.length && !core.hears(m)));
      for (const media of deaf) toast(core.deafWords(media), true);
    }
    /** The sources of the film whose files are not in their place now. */
    async missing() {
      const { media } = this.plan, all = [...core.used(this.plan)].map(id => media[id]).filter(m => m && m.from !== 'made');
      const gone = (await Promise.all(all.map(m => this.lib.door.size(eng.nameOf(m)).then(() => null, () => m)))).filter(Boolean);
      const lost = new Set(gone.map(eng.nameOf));
      if (!this.closed && (lost.size !== this.lost.size || [...lost].some(name => !this.lost.has(name)))) {
        this.lost = lost;
        this.picked();
      }
      return gone;
    }
    // Files may have been moved or deleted since the last time.
    async check() {
      const gone = await this.missing();
      if (!gone.length || this.closed) return;
      toast(gone.length > 1 ? `Files not found: ${gone.length}. Select a piece and press “Replace the file”` : `The file “${gone[0].title}” was not found. Select its piece and press “Replace the file”`, true);
    }

    // ---- The picture ---------------------------------------------------------------------------------------

    measure() {
      const stage = this.$('.cut-stage'), { w, h } = this.plan, k = Math.min(stage.clientWidth / w, stage.clientHeight / h);
      if (!(k > 0)) return;
      const wide = Math.max(24, Math.floor(w * k)), high = Math.max(24, Math.floor(h * k)), dpr = Math.min(2, window.devicePixelRatio || 1);
      this.frame.style.width = `${wide}px`;
      this.frame.style.height = `${high}px`;
      this.player.fit(wide * dpr, high * dpr);
    }
    seek(t, live = false) {
      this.peeks = false;
      if (live && this.player.playing) {
        this.player.pause();
        this.goes = true;
      }
      this.player.seek(clamp(live ? core.snap(this.plan, t) : t, 0, core.total(this.plan)));
      if (!live) this.line.reveal(this.now);
    }
    /** The hand has let go of the ruler: it goes on playing if it did. */
    looked(ev) {
      if (this.goes) this.player.play();
      this.goes = false;
      if (ev && !ev.target.closest?.('.cut-ruler')) this.choose([]);
    }
    /** Shows another moment for a while: the edge that is being moved. The line stays where it was. */
    peek(t) {
      this.peeks = true;
      this.player.seek(clamp(t, 0, core.total(this.plan)));
    }
    /** Plays a piece once and comes back: how a passage or a movement looks. */
    demo(from, to) {
      if (window.forumLooks.calm) return;
      const back = this.shows?.back ?? this.now;
      this.shows = { to: Math.min(to, core.total(this.plan)), back };
      this.player.at = clamp(from, 0, core.total(this.plan));
      this.player.play();
    }
    tick(t) {
      if (!this.peeks) this.line.move(this.player.playing);
      this.times[0].textContent = clock(t, true);
      if (this.shows && this.player.playing && t >= this.shows.to) {
        const { back } = this.shows;
        this.shows = null;
        this.player.pause();
        this.seek(back);
      }
      if (!this.player.playing && !this.waits) {
        this.waits = requestAnimationFrame(() => {
          this.waits = 0;
          if (this.closed) return;
          this.tools();
          this.panel.moment();
        });
      }
    }
    state(on) {
      const b = this.$('[data-cut="play"]');
      b.innerHTML = icon(on ? 'pause' : 'play');
      b.setAttribute('aria-label', on ? 'Stop' : 'Play');
      b.title = `${on ? 'Stop' : 'Play'} (space)`;
      this.el.classList.toggle('is-playing', on);
      if (!on) this.shows = null;
      this.outline();
    }
    fault(err) {
      const box = this.$('.cut-fault');
      box.hidden = !err;
      if (!err) return;
      const one = this.plan.main.length && core.under(this.plan, this.now), media = one && this.plan.media[one.part.media], text = String(err?.message || err);
      box.innerHTML = `<p>${e(media ? `«${media.title}»: ${text}` : text)}</p>`;
    }
    // The picture has been drawn: now it is known where everything stands. A small one of it is kept for the list of films.
    shown() {
      this.outline();
      this.out?.draw();
      // The moment chosen for the cover stays the picture of the film; without one it is what was seen last.
      const { shot, cover } = this.plan, chosen = shot !== undefined && Math.abs(this.now - shot) < core.frame(this.plan);
      if (!this.plan.main.length || this.draft) return;
      if (!chosen && (performance.now() - (this.took || -1e4) < 700 || (shot !== undefined && (this.small || cover)))) return;
      this.took = performance.now();
      const { w, h } = this.plan, k = 200 / Math.max(w, h), small = this.small ||= document.createElement('canvas');
      small.width = Math.round(w * k);
      small.height = Math.round(h * k);
      small.getContext('2d').drawImage(this.canvas, 0, 0, small.width, small.height);
    }
    outline() {
      const { one } = this, box = one && !this.player.playing ? this.player.stage.boxes.get(one.part.id) : null, here = one && this.now >= one.at && this.now <= one.end;
      this.box.hidden = this.lines.hidden = !box || !here || one.part.kind === 'fx';
      if (this.box.hidden) return;
      const { style } = this.lines.firstElementChild, w = this.over.clientWidth, h = this.over.clientHeight, locked = !!(one.part.lock || one.row?.lock), plain = !['film', 'still', 'image'].includes(one.part.kind);
      style.left = this.box.style.left = `${box.x * 100}%`;
      style.top = this.box.style.top = `${box.y * 100}%`;
      style.width = `${box.w * 100}%`;
      style.height = `${box.h * 100}%`;
      style.transform = `translate(-50%, -50%) rotate(${box.turn}deg)`;
      this.box.style.transform = `rotate(${box.turn}deg)`;
      this.box.classList.toggle('is-locked', locked);
      this.lines.classList.toggle('is-locked', locked);
      // A part is often larger than the film: its grips stay where the film ends, so they are always at hand.
      const a = box.turn * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), cx = box.x * w, cy = box.y * h, hw = box.w * w / 2, hh = box.h * h / 2;
      let over = false;
      GRIPS.forEach(([, what, side, sx, sy], i) => {
        const grip = this.box.children[i], turns = what === 'turn', low = h - (turns ? 26 : 0), dx = sx * hw, dy = sy * hh + (turns ? 26 : 0), reach = far(cx, cy, dx * cos - dy * sin, dx * sin + dy * cos, w, low);
        // Those at the sides cut a picture; of words they make the lines longer or shorter.
        grip.hidden = !reach || (what === 'crop' && (one.part.kind === 'text' ? side % 2 || hh < 16 : plain || (side % 2 ? hw : hh) < 24));
        if (grip.hidden) return;
        if (reach < 1 && !turns) over = true;
        // The corners of a part that stands straight are those of what is seen of it.
        grip.style.left = `${box.turn ? dx * reach : clamp(cx + dx, 0, w) - cx}px`;
        grip.style.top = `${box.turn ? dy * reach : clamp(cy + dy, 0, low) - cy}px`;
      });
      this.lines.classList.toggle('is-over', over);
    }
    // Where on the picture the pointer is, in shares of it.
    share(ev) {
      const r = this.over.getBoundingClientRect();
      return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height];
    }
    within(id, x, y) {
      const box = this.player.stage.boxes.get(id);
      if (!box) return false;
      const { w, h } = this.plan, a = -box.turn * Math.PI / 180, dx = (x - box.x) * w, dy = (y - box.y) * h;
      return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= Math.max(box.w * w, 24) / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= Math.max(box.h * h, 24) / 2;
    }
    /** The uppermost part under a point of the picture. */
    hit(x, y) {
      const sc = core.scene(this.plan, this.player.moment());
      return [...sc.over].reverse().find(l => l.part.kind !== 'fx' && this.within(l.part.id, x, y))?.part.id || sc.a?.part.id || null;
    }
    grab(ev) {
      if (ev.button) return;
      ev.preventDefault();
      this.player.pause();
      const [x, y] = this.share(ev), grip = ev.target.closest('[data-grip]');
      this.fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (this.hold) {
        // The second finger turns and scales what the first one holds.
        if (this.fingers.size === 2) this.pinch();
        return;
      }
      let id = [...this.chosen][0];
      const top = this.hit(x, y), held = !!grip || (this.chosen.size === 1 && this.within(id, x, y));
      if (!held) {
        id = top;
        this.choose(id ? [id] : []);
      }
      const at = id && core.find(this.plan, id);
      if (!at) return void this.fingers.delete(ev.pointerId);
      const dt = clamp(this.now - at.at, 0, at.part.long), v = (name, usual = 0) => core.value(at.part, name, dt, usual), box = this.player.stage.boxes.get(id);
      const hold = this.hold = { id, at, dt, top, held, grip: grip?.dataset.grip || 'move', side: +grip?.dataset.side, x: ev.clientX, y: ev.clientY, base: this.plan, box, moved: false, from: { x: v('x'), y: v('y'), size: v('size', 1), turn: v('turn') } };
      if (!box || at.part.lock || at.row?.lock) hold.grip = 'none';
      else if (hold.grip === 'crop' && at.part.kind === 'text') hold.grip = 'wrap';
      const move = e2 => {
        if (!this.fingers.has(e2.pointerId)) return;
        this.fingers.set(e2.pointerId, [e2.clientX, e2.clientY]);
        if (!hold.moved && Math.hypot(e2.clientX - hold.x, e2.clientY - hold.y) < 4 && !hold.pinch) return;
        hold.moved = true;
        this.haul(hold, e2);
      };
      const up = e2 => {
        if (!this.fingers.delete(e2.pointerId)) return;
        if (this.fingers.size) return;
        hold.off();
        this.hold = null;
        this.rule(null, null);
        this.covered(false);
        if (e2.type === 'pointercancel') this.trial(null);
        else if (hold.moved && hold.grip !== 'none') this.settle({ move: 'Move', size: 'Size', turn: 'Turn', crop: 'Crop the edges', wrap: 'Width of a line' }[hold.grip]);
        // Only a press: what lies uppermost is meant.
        else if (hold.held && !grip && hold.top) this.choose([hold.top]);
      };
      const keys = e2 => {
        if (e2.key !== 'Escape') return;
        e2.stopPropagation();
        this.fingers.clear();
        hold.off();
        this.hold = null;
        this.rule(null, null);
        this.covered(false);
        this.trial(null);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
      window.addEventListener('keydown', keys, true);
      hold.off = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        window.removeEventListener('keydown', keys, true);
      };
    }
    pinch() {
      const [a, b] = [...this.fingers.values()], { hold } = this;
      if (hold.grip === 'none') return;
      hold.pinch = { far: Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), turn: Math.atan2(b[1] - a[1], b[0] - a[0]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
    }
    // One movement of the hand over the picture.
    haul(hold, ev) {
      const r = this.over.getBoundingClientRect(), { from, box } = hold, put = values => this.trial(core.put(hold.base, hold.id, hold.dt, values));
      if (hold.grip === 'none') return;
      if (hold.pinch && this.fingers.size === 2) {
        const [a, b] = [...this.fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]), turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
        return put({
          size: clamp(from.size * far / hold.pinch.far, 0.05, 10), turn: right(from.turn + (turn - hold.pinch.turn) * 180 / Math.PI),
          x: from.x + ((a[0] + b[0]) / 2 - hold.pinch.mid[0]) / r.width, y: from.y + ((a[1] + b[1]) / 2 - hold.pinch.mid[1]) / r.height,
        });
      }
      const mx = r.left + box.x * r.width, my = r.top + box.y * r.height;
      if (hold.grip === 'size') return put({ size: clamp(from.size * Math.hypot(ev.clientX - mx, ev.clientY - my) / Math.max(8, Math.hypot(hold.x - mx, hold.y - my)), 0.05, 10) });
      if (hold.grip === 'turn') return put({ turn: right(from.turn + (Math.atan2(ev.clientY - my, ev.clientX - mx) - Math.atan2(hold.y - my, hold.x - mx)) * 180 / Math.PI, ev.altKey) });
      const a = -box.turn * Math.PI / 180, dx = ev.clientX - hold.x, dy = ev.clientY - hold.y, along = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
      // The middle stays where it is: a line gets longer to both sides.
      if (hold.grip === 'wrap') return this.trial(core.set(hold.base, hold.id, { wrap: clamp((box.w + along[0] * (hold.side ? 2 : -2) / r.width) / from.size, 0.1, 3) }));
      if (hold.grip === 'crop') {
        const was = hold.at.part.crop || [0, 0, 0, 0], flat = hold.side % 2 === 0, whole = flat ? box.w * r.width / (1 - was[0] - was[2]) : box.h * r.height / (1 - was[1] - was[3]);
        // In a mirrored picture the left side of the source is on the right.
        const side = flat && hold.at.part.flip ? 2 - hold.side : hold.side, by = along[flat ? 0 : 1] / whole * (hold.side < 2 ? 1 : -1);
        return this.trial(core.crop(hold.base, hold.id, hold.dt, side, was[side] + by, !hold.at.row));
      }
      const main = !hold.at.row, pull = (v, half, name) => {
        if (ev.altKey) return [v, null];
        // The picture that fills the film keeps filling it, unless it is pulled away for good.
        const most = half - 0.5;
        if (main && most >= -0.001 && Math.abs(v) > most && Math.abs(v) - most < 0.06) return [Math.sign(v) * Math.max(0, most), null];
        const near = 7 / (name === 'x' ? r.width : r.height), spots = [[0, 0.5], ...(main ? [] : [[half - 0.5, 0], [0.5 - half, 1], [half - 0.46, 0.04], [0.46 - half, 0.96]])];
        const spot = spots.find(([to]) => Math.abs(v - to) < near);
        return spot ? spot : [v, null];
      };
      const [x, rx] = pull(from.x + (ev.clientX - hold.x) / r.width, box.w / 2, 'x'), [y, ry] = pull(from.y + (ev.clientY - hold.y) / r.height, box.h / 2, 'y');
      this.rule(rx, ry);
      this.covered(!main);
      put({ x, y });
    }
    /** Shows where the buttons and the caption of МТок will lie: when asked, and while something is moved about a tall film. */
    covered(moves) { this.$('.cut-safe').hidden = !(this.safe || (moves && this.plan.h > this.plan.w)); }
    // Lines that say what it stands in line with.
    rule(x, y) {
      for (const [name, at, side] of [['x', x, 'left'], ['y', y, 'top']]) {
        const el = this.over.querySelector(`.cut-rule.is-${name}`);
        el.hidden = at === null || at === undefined;
        if (!el.hidden) el.style[side] = `${at * 100}%`;
      }
    }
    wheel(ev) {
      const { one } = this;
      if (!one || one.part.kind === 'fx' || one.part.kind === 'sound' || one.part.lock) return;
      ev.preventDefault();
      const dt = clamp(this.now - one.at, 0, one.part.long), size = core.value(one.part, 'size', dt, 1);
      this.do('Size', core.put(this.plan, one.part.id, dt, { size: clamp(size * Math.exp(-ev.deltaY * (ev.deltaMode ? 0.04 : 0.0012)), 0.05, 10) }), `size:${one.part.id}`);
    }
    nudge(dx, dy) {
      const { one } = this, dt = clamp(this.now - one.at, 0, one.part.long);
      if (one.part.lock) return;
      this.do('Move', core.put(this.plan, one.part.id, dt, { x: core.value(one.part, 'x', dt, 0) + dx / this.plan.w * 2, y: core.value(one.part, 'y', dt, 0) + dy / this.plan.h * 2 }), `nudge:${one.part.id}`);
    }
    whole() {
      const on = this.el.classList.toggle('is-whole');
      const b = this.$('[data-cut="whole"]');
      b.innerHTML = icon(on ? 'minimize' : 'maximize');
      b.title = on ? 'Back to the tracks (F)' : 'Full screen (F)';
      requestAnimationFrame(() => this.measure());
    }

    // ---- Words near the hand, lists of actions ---------------------------------------------------------------

    hint(text, ev) {
      const el = this.$('.cut-hint');
      el.hidden = !text;
      if (!text) return;
      el.textContent = text;
      el.style.left = `${clamp(ev.clientX, 40, innerWidth - 60)}px`;
      el.style.top = `${ev.clientY - 40}px`;
    }
    zoomed() { this.$('.cut-near').value = this.line.near; }
    /** A list of actions at a place of the window: [sign, words, key, what it does, off], null is a line between them. */
    menu(x, y, items, from = null) {
      this.shut?.();
      const el = document.createElement('div');
      el.className = 'cut-menu';
      el.setAttribute('role', 'menu');
      el.innerHTML = items.map((it, i) => (it ? `<button type="button" role="menuitem" data-do="${i}"${it[4] ? ' disabled' : ''}>${icon(it[0])}<span>${e(it[1])}</span><kbd>${e(it[2] || '')}</kbd></button>` : '<hr>')).join('');
      this.el.append(el);
      const box = el.getBoundingClientRect();
      el.style.left = `${clamp(x, 6, innerWidth - box.width - 6)}px`;
      el.style.top = `${clamp(y, 6, innerHeight - box.height - 6)}px`;
      const outside = ev => el.contains(ev.target) || this.shut();
      const move = ev => {
        const all = [...el.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[ev.key];
        if (to !== undefined) {
          ev.preventDefault();
          all[(to + all.length) % all.length].focus();
        } else if (ev.key === 'Tab') this.shut();
        ev.stopPropagation();
        if (ev.key === 'Escape') this.shut();
      };
      this.shut = () => {
        this.shut = null;
        window.removeEventListener('pointerdown', outside, true);
        el.remove();
        from?.focus({ preventScroll: true });
      };
      window.addEventListener('pointerdown', outside, true);
      el.addEventListener('keydown', move);
      el.addEventListener('contextmenu', ev => ev.preventDefault());
      el.addEventListener('click', ev => {
        const b = ev.target.closest('[data-do]');
        if (!b) return;
        this.shut();
        items[b.dataset.do][3]();
      });
      el.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    }
    partMenu(x, y) {
      const picks = this.picks, one = this.one, kind = one?.part.kind, runs = picks.some(p => p.part.kind === 'film' || p.part.kind === 'sound'), act = (name, off = false, words = ACTS[name][1]) => [ACTS[name][0], words, ACTS[name][2], () => this.press(name), off];
      const inside = picks.some(p => this.now > p.at && this.now < p.end), off = picks[0]?.part.sound?.off;
      this.menu(x, y, [
        act('split', !inside), act('head', !inside), act('tail', !inside), null,
        act('copy'), act('double'), act('paste', !clip), null,
        ...(runs ? [act('back'), ['volume' + (off ? '' : '-off'), off ? 'With sound' : 'Muted speaker', '', () => this.mute()]] : []),
        ...(kind === 'film' ? [act('freeze', !inside), act('detach', !!off || !core.hears(this.plan.media[one.part.media]))] : []),
        ...(one && core.KINDS[kind].main ? [act('lift', !one.row && this.plan.main.length < 2, one.row ? 'Into the main row' : ACTS.lift[1])] : []),
        ...(one?.part.media && one.part.kind !== 'still' ? [['refresh', 'Replace the file', '', () => this.panel.swap()]] : []),
        [picks[0]?.part.lock ? 'lock-open' : 'lock', picks[0]?.part.lock ? 'Unlock' : 'Pin', '', () => this.lock()], null,
        act('remove'),
      ]);
    }
    rowMenu(id, x, y) {
      const row = this.plan.rows.find(r => r.id === id), i = this.plan.rows.indexOf(row), same = this.plan.rows.filter(r => r.kind === row.kind), n = same.indexOf(row);
      const move = by => {
        const rows = this.plan.rows.filter(r => r !== row), next = same[n + by];
        rows.splice(rows.indexOf(next) + (by > 0 ? 1 : 0), 0, row);
        this.do(by > 0 ? 'Track down' : 'Track up', { ...this.plan, rows });
      };
      const off = row.kind === 'over' ? row.off : row.quiet;
      this.menu(x, y, [
        ['settings', 'Set up the track', '', () => this.chooseRow(id)],
        row.kind === 'over' ? [off ? 'eye' : 'eye-off', off ? 'Show' : 'Hide', '', () => this.eye(id)] : [off ? 'volume' : 'volume-off', off ? 'With sound' : 'Muted speaker', '', () => this.eye(id)],
        [row.lock ? 'lock-open' : 'lock', row.lock ? 'Unlock' : 'Pin', '', () => this.do('Lock of the track', core.setRow(this.plan, id, { lock: !row.lock || undefined }))],
        ['arrow-up', 'Higher', '', () => move(-1), n === 0], ['down', 'Lower', '', () => move(1), n === same.length - 1], null,
        ['paste', 'Paste here', 'Ctrl+V', () => this.paste(), !clip],
        ['trash', 'Delete the track', '', () => this.do('Delete the track', { ...this.plan, rows: this.plan.rows.filter((_, k) => k !== i) }), row.lock],
      ]);
    }
    shapeMenu(b) {
      const r = b.getBoundingClientRect(), { w, h } = this.plan;
      this.menu(r.left, r.bottom + 6, Object.entries(core.SIZES).map(([key, x]) => [x.w === w && x.h === h ? 'check' : key === 'wide' ? 'monitor' : key === 'square' ? 'square' : 'phone', `${x.name}  ${x.of}`, '', () => this.shape(key)]), b);
    }
    shape(key) {
      const { w, h } = core.SIZES[key];
      this.do('Shape of the clip', core.setPlan(this.plan, { w, h, shaped: true }));
    }

    // ---- Keeping it ---------------------------------------------------------------------------------------

    keepSoon() {
      clearTimeout(this.saving);
      this.$('.cut-kept').textContent = '';
      this.saving = setTimeout(() => this.keep(), 900);
    }
    /** What is written: the plan with what the list of films shows of it. */
    written() {
      const { plan } = this.history, used = core.used(plan);
      return {
        ...plan, sent: this.sent || undefined, seconds: core.total(plan) / T, cover: this.small?.width ? this.small.toDataURL('image/jpeg', 0.72) : plan.cover,
        // Words that were spoken for this film and are not in it any more need not be kept.
        media: Object.fromEntries(Object.entries(plan.media).filter(([id, m]) => m.from !== 'voice' || used.has(id))),
      };
    }
    async keep() {
      clearTimeout(this.saving);
      this.saving = null;
      const { plan } = this.history, el = this.$('.cut-kept');
      // A film that is made in a moment is written before its first picture has been seen: that one goes after it.
      if ((plan === this.kept && !(this.bare && this.closed && this.small)) || (!plan.main.length && !plan.rows.length && !this.id)) return;
      this.bare = !this.small && !plan.cover;
      this.writing = this.writing.then(async () => {
        try {
          this.id = await invoke('cut_keep', { id: this.id, plan: this.written() });
          this.kept = plan;
          el.classList.remove('is-bad');
          el.textContent = 'Saved';
        } catch (err) {
          el.classList.add('is-bad');
          el.textContent = `Not saved: ${err?.message || err}`;
        }
      });
      await this.writing;
    }
    /** What became of this film on the forum. It is no step of the player, and it is known also when the editor has been closed meanwhile. */
    async remember(sent) {
      this.sent = sent;
      if (this.closed) {
        await this.writing;
        return this.id && this.lib.told(this.id, sent);
      }
      this.kept = null;
      await this.keep();
    }
    async close() {
      if (this.closed) return;
      this.closed = true;
      cancelAnimationFrame(this.waits);
      this.shut?.();
      this.hold?.off();
      this.out?.close();
      for (const f of this.off.splice(0)) f();
      this.panel.close();
      this.line.close();
      this.player.close();
      this.thumbs.close();
      await this.keep();
      this.sources.close();
    }
  }
  // An angle from -180 to 180; near a straight one it is straight.
  function right(turn, free = false) {
    const t = ((turn + 180) % 360 + 360) % 360 - 180, near = Math.round(t / 45) * 45;
    return !free && Math.abs(t - near) < 3 ? near : Math.round(t * 10) / 10;
  }

  window.cutEditor = { Cut, ACTS };
})();
