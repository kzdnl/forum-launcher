// Made of ../cut-line.js by "go run ./cmd/words launcher": change that file, not this one.
// The lower half of the editor: what a film is made of, along its time. Parts are dragged, cut at
// their edges and put into other rows here. While a hand moves something, the film is shown as it
// would be, and becomes so when the hand lets go.
(() => {
  'use strict';
  const core = window.cutCore, { T, clamp } = core;
  // The heads of the rows stay at the left edge while the rows go by.
  const LEFT = 46;
  const HIGH = { over: 30, main: 66, sound: 40 };
  const WAVE = 18;
  const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  const MARKS = { win: ['Victory', 'sword'], totem: ['Totem', 'shield'], death: ['Death', 'skull'], hand: ['Your mark', 'flag'], key: ['Your mark', 'flag'] };
  const SIGNS = { film: 'film', still: 'freeze', image: 'image', colour: 'square', text: 'type', card: 'card', sticker: 'sticker', fx: 'sparkles', sound: 'sound' };
  const clock = (t, fine = false) => {
    const s = Math.max(0, t / T), whole = Math.floor(s + 1e-6), h = Math.floor(whole / 3600), m = Math.floor(whole / 60) % 60;
    return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(whole % 60).padStart(2, '0')}${fine ? `,${Math.floor((s - whole) * 10 + 1e-6)}` : ''}`;
  };

  class Line {
    constructor(ed, root) {
      Object.assign(this, { ed, root, scale: 60, rows: new Map(), parts: new Map(), joints: new Map(), hold: null, magnet: true, drawn: 0 });
      root.innerHTML = `<div class="cut-long"><canvas class="cut-ruler" aria-hidden="true"></canvas><div class="cut-rows" data-bare="${s.os === 'android' ? 'Add a video below, in “Video”' : 'Add a video on the left or drop files here'}"></div><div class="cut-snap" hidden></div><div class="cut-now"><i></i></div></div>`;
      this.long = root.firstElementChild;
      [this.ruler, this.list, this.stop, this.now] = this.long.children;
      root.addEventListener('pointerdown', ev => this.down(ev));
      root.addEventListener('contextmenu', ev => this.menu(ev));
      // A finger that holds a part, and two that bring the rows nearer, do not scroll them.
      root.addEventListener('touchmove', ev => (this.hold?.kind === 'pinch' || (this.hold?.moved && this.hold.kind !== 'scroll')) && ev.cancelable && ev.preventDefault(), { passive: false });
      root.addEventListener('wheel', ev => this.wheel(ev), { passive: false });
      root.addEventListener('scroll', () => this.paintSoon());
      root.addEventListener('dblclick', ev => ev.target.closest('.cut-part') && this.ed.edit());
      root.addEventListener('click', ev => this.click(ev));
      root.addEventListener('focusin', ev => {
        const part = ev.target.closest?.('.cut-part');
        if (part && part.matches(':focus-visible') && !this.hold) this.ed.choose([part.dataset.part]);
      });
      this.watch = new ResizeObserver(() => {
        if (this.unfit) this.fit();
        this.lay();
        this.paintSoon();
      });
      this.watch.observe(root);
    }
    x(t) { return t / T * this.scale; }
    time(x) { return x / this.scale * T; }
    /** The moment under a place of the screen. */
    under(clientX) { return this.time(clientX - this.root.getBoundingClientRect().left + this.root.scrollLeft - LEFT); }

    // ---- What stands where -------------------------------------------------------------------------

    /** Brings the rows to what the plan says. Parts that stay are the same elements, so they glide to their new places. */
    lay() {
      const { ed } = this, plan = ed.plan, seen = new Set(), all = core.layout(plan);
      const over = plan.rows.filter(r => r.kind === 'over'), under = plan.rows.filter(r => r.kind === 'sound');
      this.long.style.width = `${LEFT + this.x(Math.max(core.total(plan), T)) + this.root.clientWidth * 0.5}px`;
      const order = [...over.map(row => ({ row, parts: row.parts.map(part => ({ part, at: part.at, end: part.at + part.long })) })), { row: null, parts: all }, ...under.map(row => ({ row, parts: row.parts.map(part => ({ part, at: part.at, end: part.at + part.long })) }))];
      let before = null;
      for (const { row, parts } of order) {
        const id = row?.id || 'main', kind = row?.kind || 'main';
        seen.add(id);
        let el = this.rows.get(id);
        if (!el) {
          el = document.createElement('div');
          el.className = `cut-row is-${kind}`;
          el.dataset.row = id;
          el.innerHTML = '<div class="cut-row-head"></div>';
          this.rows.set(id, el);
        }
        el.style.height = `${HIGH[kind]}px`;
        this.head(el, row, plan);
        el.classList.toggle('is-off', !!(row ? row.off || row.quiet : plan.quiet));
        el.classList.toggle('is-locked', !!row?.lock);
        const next = before ? before.nextElementSibling : this.list.firstElementChild;
        if (next !== el) this.list.insertBefore(el, next);
        before = el;
        for (const p of parts) {
          seen.add(p.part.id);
          this.place(el, p, plan, kind);
        }
        if (!row) this.jointsOf(el, all, plan, seen);
      }
      for (const map of [this.rows, this.parts, this.joints]) {
        for (const [id, el] of map) {
          if (seen.has(id)) continue;
          (el.el || el).remove();
          map.delete(id);
        }
      }
      this.list.classList.toggle('is-bare', !plan.main.length && !plan.rows.length);
      this.marks(plan);
      this.keys(plan);
      this.move();
      this.paintSoon(true);
    }
    head(el, row, plan) {
      const head = el.firstElementChild, off = row ? (row.kind === 'over' ? row.off : row.quiet) : plan.quiet;
      const sign = row?.kind === 'over' ? (off ? 'eye-off' : 'eye') : off ? 'volume-off' : 'volume', says = row?.kind === 'over' ? (off ? 'Show the track' : 'Hide the track') : off ? 'Sound of the track on' : 'Sound of the track off';
      const key = `${sign}${row?.lock || ''}${row?.name || ''}`;
      if (head.dataset.key === key) return;
      head.dataset.key = key;
      head.innerHTML = `<button type="button" class="cut-eye" data-eye="${el.dataset.row}" aria-label="${says}" title="${says}${row?.name ? `: ${e(row.name)}` : ''}">${icon(sign)}</button>${row?.lock ? `<span class="cut-lock">${icon('lock')}</span>` : ''}`;
    }
    place(row, { part, at, end }, plan, kind) {
      let p = this.parts.get(part.id);
      if (!p) {
        const el = document.createElement('div');
        el.className = 'cut-part';
        el.dataset.part = part.id;
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.innerHTML = '<canvas aria-hidden="true"></canvas><span class="cut-name"></span><i class="cut-edge is-left"></i><i class="cut-edge is-right"></i>';
        this.parts.set(part.id, p = { el, canvas: el.firstElementChild, name: el.children[1], key: '' });
      }
      const { el } = p, chosen = this.ed.chosen.has(part.id);
      Object.assign(p, { part, at, end, kind });
      if (el.parentElement !== row) row.append(el);
      el.style.left = `${LEFT + this.x(at)}px`;
      el.style.width = `${Math.max(3, this.x(end - at) - 1)}px`;
      const words = this.nameOf(part, plan), pace = part.pace === undefined ? '' : Array.isArray(part.pace) ? 'changing speed' : `×${String(+part.pace.toFixed(2)).replace('.', ',')}`;
      const label = `${words}${part.back ? ', backwards' : ''}${pace ? `, ${pace}` : ''}`;
      const look = `cut-part k-${part.kind}${chosen ? ' is-chosen' : ''}${part.sound?.off ? ' is-quiet' : ''}${part.lock ? ' is-locked' : ''}`;
      if (el.className !== look) el.className = look;
      el.setAttribute('aria-pressed', String(chosen));
      el.setAttribute('aria-label', `${label}, from ${clock(at, true)}, length ${clock(end - at, true)}`);
      const html = `${icon(SIGNS[part.kind])}<b>${e(words)}</b>${pace ? `<em>${pace}</em>` : ''}${part.back ? `<em>${icon('rewind')}</em>` : ''}${part.sound?.off && part.kind === 'film' ? `<em>${icon('volume-off')}</em>` : ''}`;
      if (p.html !== html) p.name.innerHTML = p.html = html;
    }
    /** What a part is called for the player. */
    nameOf(part, plan = this.ed.plan) {
      switch (part.kind) {
        case 'text': return window.filmDraw.plain(part.text || '').replace(/\s+/g, ' ').trim() || 'Empty caption';
        case 'card': return part.title || part.text || 'Plate';
        case 'sticker': return 'Sticker';
        case 'colour': return 'Background';
        case 'fx': return window.filmGL.EFFECTS[part.fx]?.[0] || 'Effect';
        case 'still': return 'Freeze frame';
        default: return plan.media[part.media]?.title || 'File';
      }
    }
    // Between two parts of the main row there is a place for a passage.
    jointsOf(row, all, plan, seen) {
      all.slice(0, -1).forEach(({ part, end, at }, i) => {
        const id = `joint-${part.id}`, room = Math.min(this.x(end - at), this.x(all[i + 1].end - all[i + 1].at));
        if (room < 26) return;
        seen.add(id);
        let el = this.joints.get(id);
        if (!el) {
          el = document.createElement('button');
          el.type = 'button';
          el.className = 'cut-joint';
          this.joints.set(id, el);
        }
        if (el.parentElement !== row) row.append(el);
        const name = part.next ? window.filmGL.PASSAGES[part.next.kind]?.[0] || 'Gradient' : 'Add a transition';
        el.dataset.joint = part.id;
        el.style.left = `${LEFT + this.x(end)}px`;
        el.setAttribute('aria-label', part.next ? `Transition: ${name}` : name);
        el.title = name;
        el.setAttribute('aria-pressed', String(this.ed.joint === part.id));
        const html = icon(part.next ? 'blend' : 'plus');
        if (el.dataset.on !== String(!!part.next)) {
          el.dataset.on = String(!!part.next);
          el.innerHTML = html;
        }
      });
    }
    marks(plan) {
      const list = core.marks(plan).slice(0, 300), key = list.map(m => `${m.kind}${m.at}${m.part}`).join() + this.scale;
      if (key === this.marked) return;
      this.marked = key;
      for (const el of this.list.querySelectorAll('.cut-mark')) el.remove();
      for (const m of list) {
        const [name, sign] = MARKS[m.kind] || MARKS.hand, p = this.parts.get(m.part);
        if (!p) continue;
        const el = document.createElement('i');
        el.className = `cut-mark is-${m.kind}`;
        el.style.left = `${this.x(m.at - p.at)}px`;
        el.title = name;
        el.innerHTML = icon(sign);
        p.el.append(el);
      }
    }
    /** The keys of the chosen part, as small stones along its lower edge. */
    keys(plan) {
      for (const el of this.list.querySelectorAll('.cut-key')) el.remove();
      if (this.ed.chosen.size !== 1) return;
      const p = this.parts.get([...this.ed.chosen][0]);
      if (!p?.part.keys) return;
      const at = new Set(Object.values(p.part.keys).flatMap(list => list.map(k => k[0])));
      for (const dt of at) {
        if (dt < 0 || dt > p.part.long) continue;
        const el = document.createElement('i');
        el.className = 'cut-key';
        el.dataset.key = dt;
        el.title = 'Key: drag to move it';
        el.style.left = `${this.x(dt)}px`;
        p.el.append(el);
      }
    }

    // ---- The moment that is shown -------------------------------------------------------------------

    move(follow = false) {
      const x = this.x(this.ed.player.at);
      this.now.style.transform = `translateX(${LEFT + x}px)`;
      if (!follow) return;
      const { scrollLeft, clientWidth } = this.root, room = clientWidth - LEFT;
      // While it plays, the rows turn over like a page.
      if (x < scrollLeft || x > scrollLeft + room * 0.92) this.root.scrollLeft = Math.max(0, x - room * 0.12);
    }
    /** Brings a moment into sight. */
    reveal(t) {
      const x = this.x(t), { scrollLeft, clientWidth } = this.root, room = clientWidth - LEFT;
      if (x < scrollLeft + 20 || x > scrollLeft + room - 40) this.root.scrollLeft = Math.max(0, x - room / 3);
    }

    // ---- How close it is looked at ------------------------------------------------------------------

    get least() { return Math.min(40, Math.max(0.5, (this.root.clientWidth - LEFT - 40) / Math.max(1, core.total(this.ed.plan) / T) / 2)); }
    get most() { return this.ed.plan.fps * 24; }
    zoom(to, clientX = null) {
      const box = this.root.getBoundingClientRect(), x = clientX === null ? clamp(this.x(this.ed.player.at) - this.root.scrollLeft, 0, box.width - LEFT) : clientX - box.left - LEFT, t = this.time(this.root.scrollLeft + x);
      this.scale = clamp(to, this.least, this.most);
      this.marked = null;
      this.lay();
      this.root.scrollLeft = this.x(t) - x;
      this.paintSoon(true);
      this.ed.zoomed();
    }
    fit() {
      // Behind a sheet of a phone the rows have no width: they are fitted when they come out.
      this.unfit = !this.root.clientWidth;
      if (this.unfit) return;
      this.zoom((this.root.clientWidth - LEFT - 40) / Math.max(1, core.total(this.ed.plan) / T));
      this.root.scrollLeft = 0;
    }
    // From 0 to 1 for a slider: each step makes as much of a difference as any other.
    get near() { return Math.log(this.scale / this.least) / Math.log(this.most / this.least); }
    set near(k) { this.zoom(this.least * (this.most / this.least) ** clamp(k, 0, 1)); }
    wheel(ev) {
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
        this.zoom(this.scale * Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0022)), ev.clientX);
      } else if (!ev.shiftKey && Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && this.root.scrollHeight <= this.root.clientHeight + 1) {
        // There is nothing above or below: the wheel goes along the time.
        ev.preventDefault();
        this.root.scrollLeft += ev.deltaMode ? ev.deltaY * 30 : ev.deltaY;
      }
    }

    // ---- The hand -------------------------------------------------------------------------------------

    click(ev) {
      const eye = ev.target.closest('[data-eye]'), joint = ev.target.closest('[data-joint]');
      if (eye) this.ed.eye(eye.dataset.eye);
      else if (joint) this.ed.chooseJoint(joint.dataset.joint);
    }
    menu(ev) {
      const part = ev.target.closest('.cut-part'), row = ev.target.closest('.cut-row');
      if (!row) return;
      ev.preventDefault();
      // Under a finger that has taken a part the list waits until it lets go: it may still carry the part away.
      if (part && this.hold?.touch) return;
      this.drop();
      if (part) {
        if (!this.ed.chosen.has(part.dataset.part)) this.ed.choose([part.dataset.part]);
        this.ed.partMenu(ev.clientX, ev.clientY);
      } else if (row.dataset.row !== 'main') this.ed.rowMenu(row.dataset.row, ev.clientX, ev.clientY);
    }
    down(ev) {
      if (this.hold?.touch && this.hold.kind !== 'pinch' && ev.pointerType === 'touch') return this.pinch(ev);
      if (ev.button || this.hold || ev.target.closest('.cut-row-head, .cut-joint')) return;
      const el = ev.target.closest('.cut-part'), edge = ev.target.closest('.cut-edge'), key = ev.target.closest('.cut-key');
      const hold = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, base: this.ed.plan, at: this.ed.player.at, moved: false, part: el?.dataset.part, scroll: this.root.scrollLeft, touch: ev.pointerType !== 'mouse' };
      hold.kind = !el ? 'look' : key ? 'key' : edge ? (edge.classList.contains('is-left') ? 'left' : 'right') : 'part';
      if (hold.kind === 'look') {
        // The ruler and the empty places of the rows lead to a moment; a finger scrolls the rows.
        if (hold.touch && !ev.target.closest('.cut-ruler')) hold.kind = 'scroll';
        else if (ev.clientX - this.root.getBoundingClientRect().left < LEFT) return;
      } else {
        hold.found = core.find(hold.base, hold.part);
        if (!hold.found) return;
        if (hold.kind === 'key') hold.key = +key.dataset.key;
        // A finger that comes down on a part may want to scroll: it takes the part when it stays for a while.
        if (hold.touch && hold.kind === 'part') {
          hold.wait = setTimeout(() => {
            hold.wait = null;
            navigator.vibrate?.(12);
            hold.long = true;
            this.take(hold);
          }, 320);
        }
      }
      this.hold = hold;
      const on = (kind, fn) => {
        const listen = e2 => e2.pointerId === hold.id && fn(e2);
        window.addEventListener(kind, listen, { passive: false });
        return () => window.removeEventListener(kind, listen);
      };
      const off = [on('pointermove', e2 => this.drag(e2)), on('pointerup', e2 => this.up(e2)), on('pointercancel', () => this.drop())];
      const keys = e2 => {
        if (e2.key !== 'Escape') return;
        e2.stopPropagation();
        this.drop();
      };
      window.addEventListener('keydown', keys, true);
      hold.off = () => {
        off.forEach(f => f());
        window.removeEventListener('keydown', keys, true);
        clearTimeout(hold.wait);
        clearInterval(hold.roll);
      };
      if (hold.kind === 'look') this.ed.seek(this.under(ev.clientX), true);
      else if (hold.kind !== 'scroll' && !hold.touch) ev.preventDefault();
    }
    /** Two fingers bring the rows nearer or further, and move them along. */
    pinch(ev) {
      const { hold } = this, at = new Map([[hold.id, [hold.last?.clientX ?? hold.x, hold.last?.clientY ?? hold.y]], [ev.pointerId, [ev.clientX, ev.clientY]]]);
      this.drop();
      const far = () => { const [a, b] = [...at.values()]; return Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1])); }, middle = () => [...at.values()].reduce((sum, p) => sum + p[0], 0) / 2;
      const from = far(), scale = this.scale;
      let mid = middle();
      const move = e2 => {
        if (!at.has(e2.pointerId)) return;
        at.set(e2.pointerId, [e2.clientX, e2.clientY]);
        const now = middle();
        this.root.scrollLeft -= now - mid;
        mid = now;
        this.zoom(scale * far() / from, now);
      };
      const end = e2 => at.has(e2.pointerId) && this.hold?.kind === 'pinch' && this.release();
      const all = [['pointermove', move], ['pointerup', end], ['pointercancel', end]];
      for (const [kind, fn] of all) window.addEventListener(kind, fn);
      this.hold = { kind: 'pinch', touch: true, off: () => all.forEach(([kind, fn]) => window.removeEventListener(kind, fn)) };
    }
    take(hold) {
      hold.moved = true;
      if (hold.kind === 'look' || hold.kind === 'scroll') return;
      if (!this.ed.chosen.has(hold.part)) this.ed.choose([hold.part]);
      this.ed.player.pause();
      this.root.classList.add('is-held');
      this.parts.get(hold.part)?.el.classList.add('is-held');
      hold.stops = core.stops(hold.base, { without: [...this.ed.chosen], also: [hold.at] });
      // At the edge of the window the rows go on by themselves.
      hold.roll = setInterval(() => {
        const box = this.root.getBoundingClientRect(), x = hold.last?.clientX ?? 0, by = x > box.right - 30 ? 14 : x < box.left + LEFT + 10 ? -14 : 0;
        if (!by || !hold.last || (hold.kind === 'key')) return;
        this.root.scrollLeft += by;
        this.drag(hold.last);
      }, 30);
    }
    drag(ev) {
      const { hold } = this;
      if (!hold) return;
      const dx = ev.clientX - hold.x, dy = ev.clientY - hold.y;
      hold.last = ev;
      if (hold.wait) {
        if (Math.hypot(dx, dy) < 9) return;
        clearTimeout(hold.wait);
        hold.wait = null;
        hold.kind = 'scroll';
      }
      if (hold.kind === 'scroll') {
        hold.moved ||= Math.hypot(dx, dy) > 5;
        this.root.scrollLeft = hold.scroll - dx;
        return;
      }
      if (!hold.moved) {
        if (Math.hypot(dx, dy) < 4) return;
        this.take(hold);
      }
      ev.preventDefault();
      if (hold.long && !hold.went) {
        if (Math.hypot(dx, dy) < 6) return;
        hold.went = true;
      }
      if (hold.kind === 'look') return this.ed.seek(this.snapped(this.under(ev.clientX), hold), true);
      const by = this.time(dx + this.root.scrollLeft - hold.scroll), { found } = hold;
      if (hold.kind === 'left' || hold.kind === 'right') {
        const edge = hold.kind === 'left' ? found.at : found.end, plan = core.trim(hold.base, hold.part, hold.kind, this.snapped(edge + by, hold)), now = core.find(plan, hold.part);
        this.ed.trial(plan);
        // The picture at the edge that moves.
        this.ed.peek(hold.kind === 'left' ? now.at : now.end - core.frame(plan));
        this.ed.hint(`${clock(now.end - now.at, true)} s`, ev);
      } else if (hold.kind === 'key') {
        const dt = clamp(core.snap(hold.base, this.snapped(found.at + hold.key + by, hold)) - found.at, 0, found.part.long);
        this.ed.trial(shiftKeys(hold.base, hold.part, hold.key, dt));
        this.ed.peek(found.at + dt);
      } else if (!found.row) this.carry(hold, ev, dx);
      else this.slide(hold, ev, by);
    }
    // A part of the main row goes to another place in the order; dragged far up, it lies over the others.
    carry(hold, ev, dx) {
      const el = this.parts.get(hold.part)?.el, row = this.rows.get('main').getBoundingClientRect();
      if (hold.base.main.length > 1 && ev.clientY < row.top - 22 && core.KINDS[hold.found.part.kind].over) {
        const plan = core.lift(hold.base, hold.part), at = core.find(plan, hold.part);
        const to = core.shift(plan, hold.part, Math.max(0, this.snapped(this.under(ev.clientX) - (this.time(hold.x - this.root.getBoundingClientRect().left + hold.scroll - LEFT) - hold.found.at), hold)));
        this.ed.trial(core.find(to, hold.part) ? to : at ? plan : hold.base);
        if (el) el.style.transform = '';
        return;
      }
      const middle = this.under(ev.clientX), all = core.layout(hold.base);
      let to = all.findIndex(p => middle < (p.at + p.end) / 2);
      if (to < 0) to = all.length;
      const plan = core.reorder(hold.base, hold.part, to);
      this.ed.trial(plan);
      // It follows the hand while the others make room.
      const now = core.find(plan, hold.part);
      if (el) el.style.transform = `translate(${dx + this.root.scrollLeft - hold.scroll + this.x(hold.found.at - now.at)}px, -4px)`;
    }
    // Parts of the other rows go anywhere, and into another row of their kind.
    slide(hold, ev, by) {
      const { found, base } = hold, ids = [...this.ed.chosen].filter(id => core.find(base, id)?.row);
      let at = found.at + by;
      const near = this.pulled(at, hold), far = this.pulled(at + found.part.long, hold);
      const one = near === null ? Infinity : Math.abs(near - at), two = far === null ? Infinity : Math.abs(far - at - found.part.long);
      if (one <= two && near !== null) at = near;
      else if (far !== null) at = far - found.part.long;
      this.line(one <= two ? near : far);
      if (ids.length > 1) {
        // All that is chosen goes together, the first of them no further than the beginning.
        const first = Math.min(...ids.map(id => core.find(base, id).at)), go = Math.max(-first, core.snap(base, at) - found.at);
        const order = ids.map(id => core.find(base, id)).sort((a, b) => (go > 0 ? b.at - a.at : a.at - b.at));
        return this.ed.trial(order.reduce((plan, p) => core.shift(plan, p.part.id, p.at + go), base));
      }
      const main = this.rows.get('main').getBoundingClientRect(), film = core.KINDS[found.part.kind].main;
      if (film && ev.clientY > main.top + 8 && ev.clientY < main.bottom - 4) return this.ed.trial(core.lift(core.shift(base, hold.part, Math.max(0, at)), hold.part));
      const row = document.elementsFromPoint(clamp(ev.clientX, this.root.getBoundingClientRect().left + LEFT + 2, this.root.getBoundingClientRect().right - 4), ev.clientY).find(x => x.classList.contains('cut-row'));
      this.ed.trial(core.shift(base, hold.part, Math.max(0, at), row?.dataset.row));
    }
    pulled(t, hold) {
      if (!this.magnet || !hold.stops || hold.last?.altKey) return null;
      const at = core.pull(hold.stops, t, this.time(9));
      return hold.stops.includes(at) ? at : null;
    }
    snapped(t, hold) {
      hold.stops ||= core.stops(hold.base);
      const at = this.pulled(t, hold);
      this.line(at);
      return at ?? t;
    }
    line(t) {
      this.stop.hidden = t === null || t === undefined;
      if (!this.stop.hidden) this.stop.style.transform = `translateX(${LEFT + this.x(t)}px)`;
    }
    up(ev) {
      const { hold } = this;
      if (!hold) return;
      if (hold.long && !hold.went) {
        // Held and let go in the same place: what the right button of a mouse does.
        this.drop();
        return this.ed.partMenu(ev.clientX, ev.clientY);
      }
      this.release();
      if (hold.kind === 'look') return this.ed.looked(hold.moved ? null : ev);
      if (hold.kind === 'scroll') {
        if (!hold.moved) {
          this.ed.seek(this.under(ev.clientX));
          this.ed.choose([]);
        }
        return;
      }
      if (!hold.moved) {
        // Only a press: it chooses the part, and shows it when something else is on the screen.
        const many = ev.ctrlKey || ev.metaKey || ev.shiftKey;
        this.ed.choose(many ? (this.ed.chosen.has(hold.part) ? [...this.ed.chosen].filter(id => id !== hold.part) : [...this.ed.chosen, hold.part]) : [hold.part]);
        const { at, end } = hold.found;
        if (hold.kind === 'key') this.ed.seek(at + hold.key);
        else if (!many && (this.ed.player.at < at || this.ed.player.at >= end)) this.ed.seek(clamp(this.under(ev.clientX), at, end - core.frame(hold.base)));
        return;
      }
      const names = { left: 'Trim the start', right: 'Trim the end', key: 'Move the key', part: hold.found.row ? 'Move' : 'Change the order' };
      this.ed.settle(names[hold.kind]);
      if (hold.kind !== 'part') this.ed.seek(hold.at);
    }
    // The hand has let go without a wish: all stays as it was.
    drop() {
      const { hold } = this;
      if (!hold) return;
      this.release();
      this.ed.trial(null);
      this.ed.seek(hold.at);
    }
    release() {
      const { hold } = this;
      this.hold = null;
      hold.off();
      this.line(null);
      this.ed.hint(null);
      this.root.classList.remove('is-held');
      const el = this.parts.get(hold.part)?.el;
      if (el) {
        el.classList.remove('is-held');
        el.style.transform = '';
      }
    }

    // ---- Pictures and sound inside the parts ---------------------------------------------------------

    paintSoon(all = false) {
      this.stale ||= all;
      if (this.wait) return;
      this.wait = requestAnimationFrame(() => {
        this.wait = null;
        const again = this.stale;
        this.stale = false;
        this.paint(again);
      });
    }
    paint(all) {
      const { root, ed } = this, plan = ed.plan, from = root.scrollLeft, to = from + root.clientWidth - LEFT, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (all || this.painted?.[0] !== from || this.painted?.[1] !== to) {
        this.painted = [from, to];
        this.paintRuler(from, to, dpr);
      }
      for (const p of this.parts.values()) {
        const x0 = this.x(p.at), x1 = this.x(p.end), a = Math.max(x0, from - 240), b = Math.min(x1, to + 240), kind = p.part.kind;
        if (kind !== 'film' && kind !== 'image' && kind !== 'still' && kind !== 'sound') continue;
        if (b <= a) {
          // Out of sight: its picture is let go.
          if (p.canvas.width > 1) p.canvas.width = p.canvas.height = 1;
          p.has = null;
          continue;
        }
        const enough = p.has && p.has[0] <= Math.max(x0, from) && p.has[1] >= Math.min(x1, to);
        if (!all && enough) continue;
        p.has = [a, b];
        const high = HIGH[p.kind] - 4, w = Math.max(1, Math.round((b - a) * dpr)), h = Math.round(high * dpr);
        if (p.canvas.width !== w || p.canvas.height !== h) Object.assign(p.canvas, { width: w, height: h });
        p.canvas.style.cssText = `left:${a - x0}px;width:${b - a}px;height:${high}px`;
        const g = p.canvas.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, b - a, high);
        this.paintPart(g, p, plan, a - x0, b - x0, high);
      }
    }
    paintPart(g, p, plan, a, b, high) {
      const { part } = p, media = plan.media[part.media], heard = (part.kind === 'sound' || part.kind === 'film') && !part.sound?.off ? core.tracks(media, part.sound).filter(t => t[1] > 0).slice(0, 3) : [];
      const name = window.filmEngine.nameOf(media), wave = part.kind === 'sound' ? high : heard.length && p.kind === 'main' ? WAVE : 0, top = high - (part.kind === 'sound' ? 0 : wave);
      if (part.kind !== 'sound') {
        const wide = Math.max(12, top * (media.w || 16) / (media.h || 9));
        for (let x = Math.floor(a / wide) * wide; x < b; x += wide) {
          const dt = clamp(this.time(x + wide / 2), 0, part.long - 1), s = part.kind === 'image' ? 0 : core.source(part, dt);
          // Close moments share a picture: there is one for each second of a recording anyway.
          const pic = this.ed.thumbs.get(name, Math.round(clamp(s, 0, media.long) / (T / 2)) * (T / 2));
          if (pic) g.drawImage(pic, x - a, 0, wide, top);
        }
      }
      if (!wave) return;
      if (part.kind !== 'sound') {
        g.fillStyle = 'rgba(7, 10, 16, .82)';
        g.fillRect(0, top, b - a, wave);
      }
      this.paintBeats(g, part, plan, a, b, high);
      g.fillStyle = part.kind === 'sound' ? 'rgba(214, 246, 255, .9)' : 'rgba(143, 205, 255, .9)';
      const from = Math.max(0, a), long = media.long, gain = Math.min(2, (part.sound?.gain ?? 1) * core.value(part, 'gain', 0, 1)), room = (wave - 4) * (part.kind === 'sound' ? 0.72 : 0.9), base = high - 2;
      for (let x = Math.floor(from); x < b; x += 2) {
        const dt = this.time(x);
        if (dt >= part.long) break;
        let s = core.source(part, dt), s2 = core.source(part, Math.min(part.long, dt + this.time(2)));
        if (part.loop && long) [s, s2] = [s % long, s % long + (s2 - s)];
        const lo = Math.floor(Math.min(s, s2) / T * 50), hi = Math.max(lo, Math.min(lo + 60, Math.floor(Math.max(s, s2) / T * 50)));
        let loud = 0;
        for (const [track, own] of heard) {
          for (let n = lo; n <= hi; n += Math.max(1, (hi - lo) >> 3)) {
            const peaks = n >= 0 && this.ed.sources.peaks(media, track, Math.floor(n / 100));
            // They are kept as roots, from 0 to 255.
            if (peaks) loud = Math.max(loud, (peaks[n % 100] / 255) ** 2 * own);
          }
        }
        // The ear hears quiet things better than a line shows them.
        const y = Math.max(1, Math.min(1, loud * gain) ** 0.6 * room), fade = Math.min(1, part.sound?.in ? dt / part.sound.in : 1, part.sound?.out ? (part.long - dt) / part.sound.out : 1);
        g.fillRect(x - a, base - y * fade, 1.4, y * fade);
      }
    }
    // Where the rhythm of the music falls: a cut likes to stand there.
    paintBeats(g, part, plan, a, b, high) {
      if (part.kind !== 'sound' || !plan.media[part.media]?.bpm || 60 / plan.media[part.media].bpm * this.scale < 5) return;
      for (const beat of core.beats(plan)) {
        const x = this.x(beat.at - part.at);
        if (beat.part !== part.id || x < a || x > b) continue;
        g.fillStyle = beat.strong ? 'rgba(255, 201, 51, .85)' : 'rgba(255, 201, 51, .4)';
        g.fillRect(x - a - 1, beat.strong ? 0 : 2, 2, beat.strong ? high : 5);
      }
    }
    paintRuler(from, to, dpr) {
      const c = this.ruler, wide = this.root.clientWidth, high = 26, g = c.getContext('2d');
      const w = Math.round(wide * dpr), h = Math.round(high * dpr);
      if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h });
      c.style.cssText = `width:${wide}px;height:${high}px`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, wide, high);
      const { fps } = this.ed.plan, step = [1 / fps, 5 / fps, ...STEPS].find(s => s * this.scale >= 62) || 1200, small = step / (step * this.scale > 110 ? 10 : 5);
      g.font = '600 10.5px Manrope, sans-serif';
      g.textBaseline = 'middle';
      for (let n = Math.floor(from / this.scale / small); n * small * this.scale <= to; n++) {
        const t = n * small, x = Math.round(t * this.scale - from) + LEFT + 0.5, big = Math.abs(t / step - Math.round(t / step)) < 1e-6;
        if (x < LEFT || t < 0) continue;
        g.fillStyle = big ? 'rgba(179, 186, 199, .8)' : 'rgba(179, 186, 199, .28)';
        g.fillRect(x, big ? 14 : 20, 1, high);
        if (!big) continue;
        g.fillStyle = '#b3bac7';
        g.fillText(step < 1 ? `${clock(t * T)}${step < 0.1 ? `·${String(Math.round((t - Math.floor(t + 1e-6)) * fps)).padStart(2, '0')}` : `,${Math.round((t - Math.floor(t + 1e-6)) * 10)}`}` : clock(t * T), x + 4, 9);
      }
      // What lies beyond the end of the film is not in it.
      const end = this.x(core.total(this.ed.plan)) - from + LEFT;
      if (end < wide) {
        g.fillStyle = 'rgba(3, 4, 7, .45)';
        g.fillRect(Math.max(LEFT, end), 0, wide, high);
      }
    }
    close() {
      this.hold?.off();
      this.watch.disconnect();
      cancelAnimationFrame(this.wait);
    }
  }
  // All keys of a part that stand at one moment go to another one.
  function shiftKeys(plan, id, from, to) {
    const { part } = core.find(plan, id), near = core.frame(plan) / 2;
    if (Math.abs(from - to) < near) return plan;
    const keys = Object.fromEntries(Object.entries(part.keys).map(([name, list]) => {
      const own = list.filter(k => Math.abs(k[0] - from) < near);
      if (!own.length) return [name, list];
      return [name, [...list.filter(k => !own.includes(k) && Math.abs(k[0] - to) >= near), ...own.map(k => [to, ...k.slice(1)])].sort((a, b) => a[0] - b[0])];
    }));
    return core.set(plan, id, { keys });
  }

  window.cutLine = { Line, clock, MARKS, SIGNS };
})();
