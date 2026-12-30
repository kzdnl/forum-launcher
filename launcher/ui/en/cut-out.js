// Made of ../cut-out.js by "go run ./cmd/words launcher": change that file, not this one.
// The end of the work: the film becomes a file, or goes to МТок right from here. Whoever only wants the
// file presses one button. The making goes on while the player changes the film further: a plan never
// changes, so what is written is the film as it was when the button was pressed.
(() => {
  'use strict';
  const core = window.cutCore, eng = window.filmEngine, { T, clamp } = core, { clock } = window.cutLine, { node } = window.cutPanel;
  // The forum takes files up to 63 MB, and МТок films of two seconds to three minutes.
  const MB = 1 << 20, MOST = 62 * MB, SHORTEST = 2 * T, LONGEST = 180 * T;
  const SIDES = [[720, '720p', 'Light file'], [1080, '1080p', 'Fits everywhere'], [1440, '1440p', 'Sharper'], [2160, '4K', 'For large screens']];
  const GOODS = [[0.6, 'Smaller file'], [1, 'Regular'], [1.8, 'Best']];
  const PLACES = [['mtock', 'MTock'], ['video', 'Videos'], ['both', 'Both ways']];

  // Encoders of phones cut a film whose sides are not multiples of 16: Chromium for Android does that for all of them.
  const phone = () => s.os === 'android', grid = () => (phone() ? 16 : 2), shape = (plan, side) => core.shape(plan, side, grid());
  /** About how large the file will be. */
  const weight = (plan, { size, fps, good, most = 0 }) => {
    const [w, h] = shape(plan, size), long = core.total(plan) / T;
    return (eng.rate(w, h, fps, good, long, most) + 192000) / 8 * long;
  };
  /** The largest size that still looks right in a file no larger than `most`. */
  function suit(plan, most) {
    const long = core.total(plan) / T;
    for (const [size, fps] of [[1080, plan.fps], [1080, Math.min(30, plan.fps)], [720, plan.fps], [720, Math.min(30, plan.fps)]]) {
      const [w, h] = shape(plan, size);
      if (eng.rate(w, h, fps, 1, long, most) >= eng.bits(w, h, fps, 1) * 0.36) return { size, fps, good: 1, most };
    }
    return { size: 540, fps: Math.min(30, plan.fps), good: 1, most };
  }
  /** What stands in the way of a film to МТок, or to the videos of the forum; an empty list is a film that fits. */
  function hinders(plan, place) {
    const all = core.total(plan), out = [];
    if (place === 'video') return all < SHORTEST ? ['The clip is shorter than two seconds'] : out;
    if (plan.h <= plan.w) out.push('MTock takes only vertical clips');
    if (all > LONGEST) out.push(`MTock takes clips of up to three minutes, and this one is ${clock(all)}`);
    if (all < SHORTEST) out.push('The clip is shorter than two seconds');
    return out;
  }
  const heavy = bytes => (bytes >= 1000 * MB ? `${(bytes / 1024 / MB).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(bytes / MB))} MB`);
  const left = s => (s > 90 ? `${Math.round(s / 60)} min` : `${Math.max(1, Math.round(s))} s`);

  class Out {
    constructor(cut) {
      Object.assign(this, { cut, step: 'form', phase: '', to: 'file', made: cut.sent?.made || null, gone: [], how: { size: 1080, good: 1, cover: false, ...saved('film-out') } });
      this.box = node('<dialog class="cut-out" aria-labelledby="cut-out-title"><div class="cut-out-in"><header><h2 id="cut-out-title">Is the clip ready?</h2><button type="button" class="icon-btn small" data-out="shut" aria-label="Close">' + icon('close') + '</button></header><section class="cut-cover"><div class="cut-cover-pic"><canvas></canvas></div><label>Cover<input type="range" min="0" max="1" step="0.0005" aria-describedby="cut-cover-says"></label><small id="cut-cover-says">The frame that is seen before watching</small></section><section class="cut-out-side"></section></div></dialog>');
      this.side = this.box.querySelector('.cut-out-side');
      this.pic = this.box.querySelector('canvas');
      this.shot = this.box.querySelector('[type="range"]');
      cut.el.append(this.box);
      this.shot.addEventListener('input', () => {
        this.shot.style.setProperty('--fill', `${this.shot.value * 100}%`);
        cut.seek(this.shot.value * core.total(cut.plan));
      });
      this.shot.addEventListener('change', () => cut.do('Cover', core.setPlan(cut.plan, { shot: core.snap(cut.plan, this.shot.value * core.total(cut.plan)) })));
      this.box.addEventListener('click', ev => {
        const b = ev.target.closest('[data-out]');
        if (b) this.press(b.dataset.out, b);
      });
      this.box.addEventListener('close', () => this.left());
      this.side.addEventListener('input', ev => this.typed(ev.target));
      this.side.addEventListener('submit', ev => {
        ev.preventDefault();
        this.go();
      });
    }
    get busy() { return this.step === 'work'; }
    /** Whether closing the launcher or the editor now throws away what has been done. When the forum has the film, its answer comes to the notifications as well. */
    get risks() { return this.busy && this.phase !== 'forum'; }
    /** What the forum has said of this very film to this player. */
    get there() {
      const { sent, plan } = this.cut;
      if (!sent || sent.user !== s.user) return null;
      if (this.marked?.plan !== plan) this.marked = { plan, mark: core.mark(plan) };
      return sent.mark === this.marked.mark ? sent : null;
    }
    show() {
      const { cut } = this, all = core.total(cut.plan);
      if (this.box.open) return;
      this.back = cut.now;
      if (!this.busy) {
        this.step = 'form';
        this.why = '';
        this.again = false;
      }
      // The picture of a kept film is its cover, unless the player has chosen another one.
      const shot = clamp(cut.plan.shot ?? this.first(), 0, Math.max(0, all - core.frame(cut.plan)));
      this.shot.value = shot / all;
      this.shot.style.setProperty('--fill', `${shot / all * 100}%`);
      this.box.classList.toggle('is-wide', cut.plan.w > cut.plan.h);
      // What the editor shows can be taken only in the moment it is drawn: until then there is the small picture of the film.
      if (cut.small) this.paint(cut.small);
      this.box.showModal();
      cut.player.pause();
      cut.seek(shot);
      this.view();
      // Files may have gone since the film was opened: better heard before the button than after it.
      cut.missing().then(gone => {
        this.gone = gone;
        this.warn();
      });
    }
    paint(from) {
      const { pic } = this;
      pic.width = from.width;
      pic.height = from.height;
      pic.getContext('2d').drawImage(from, 0, 0);
    }
    // Where the first big word stands, else a third of the film.
    first() {
      const { plan } = this.cut, all = core.total(plan), word = plan.rows.flatMap(r => r.parts).filter(p => p.kind === 'text').sort((a, b) => (b.size || 1) - (a.size || 1))[0];
      return word ? word.at + Math.min(word.long / 2, T) : all / 3;
    }
    left() {
      if (this.back !== undefined && !this.cut.closed) this.cut.seek(this.back);
      this.back = undefined;
    }
    /** The editor has drawn the moment that is to be the cover. */
    draw() {
      if (this.box.open && !this.cut.player.playing && this.cut.canvas.width) this.paint(this.cut.canvas);
    }

    // ---- What stands in the window ------------------------------------------------------------------------------

    view() {
      const { step, to } = this, title = { form: 'Finished clip', work: this.does || 'Saving', done: !this.posted ? 'The clip is saved' : this.posted.held ? 'The clip is under review' : 'Sent' }[step];
      if (this.box.dataset.step !== step) this.box.scrollTop = 0;
      this.box.dataset.step = step;
      this.box.querySelector('h2').textContent = title;
      this.shot.disabled = step !== 'form';
      this.side.innerHTML = step === 'work' ? this.work() : step === 'done' ? this.done() : `<div class="cut-tabs" role="group" aria-label="Where to">${[['file', 'download', phone() ? 'File to the phone' : 'File on the computer'], ['mtock', 'upload', 'Post to MTock']].map(([id, sign, words]) => `<button type="button" data-out="to" data-to="${id}" aria-pressed="${id === to}">${icon(sign)}<span>${words}</span></button>`).join('')}</div>${to === 'file' ? this.file() : this.post()}`;
      this.weigh();
      this.warn();
      if (step === 'work') this.told(this.at || 0, null, this.phase === 'forum' ? this.asks : '');
    }
    /** What this film will lack: files that are gone, and sounds this computer cannot read. */
    warn() {
      const el = this.side.querySelector('[data-warn]'), { plan } = this.cut;
      if (!el) return;
      const gone = this.gone.filter(m => core.needs(plan).includes(m)), all = [...gone.map(m => [m, `The file “${m.title || m.file}” is no longer in its place. The clip cannot be saved without it: bring the file back or replace it`, true]), ...core.deaf(plan).filter(m => !gone.includes(m)).map(m => [m, core.deafWords(m), false])];
      el.innerHTML = all.slice(0, 3).map(([m, words, bad]) => `<div class="cut-lack"><p class="cut-note${bad ? ' is-bad' : ''}">${e(words)}.</p><button type="button" class="cut-link" data-out="lack" data-v="${e(core.partsOf(plan, m)[0]?.id || '')}">Show in the clip</button></div>`).join('') + (all.length > 3 ? `<p class="cut-note">And ${all.length - 3} more</p>` : '');
    }
    // How the file is to be, with only what this film can have.
    get wanted() {
      const { plan } = this.cut, { size, good } = this.how;
      return { size, good, fps: Math.min(this.how.fps || plan.fps, 60) };
    }
    file() {
      const { plan } = this.cut, now = this.wanted;
      return `<form class="stack">
        <label>Title<input name="title" maxlength="80" autocomplete="off" value="${e(plan.title || '')}" placeholder="My clip"></label>
        <details class="cut-fold"${this.more ? ' open' : ''}><summary>Size and quality</summary>
          <div class="cut-tiles is-out" role="group" aria-label="Size">${SIDES.map(([side, name, about]) => { const [w, h] = shape(plan, side); return `<button type="button" class="cut-tile" data-out="size" data-v="${side}" aria-pressed="${side === now.size}"><b>${name}</b><small>${w}×${h}</small><small>${about}</small></button>`; }).join('')}</div>
          <div class="cut-field cut-pick" role="group" aria-label="Frames per second"><span class="cut-label">Frames per second</span><span class="cut-seg">${[30, 60].map(n => `<button type="button" data-out="fps" data-v="${n}" aria-pressed="${n === now.fps}"><span>${n}</span></button>`).join('')}</span></div>
          <div class="cut-field cut-pick" role="group" aria-label="Quality"><span class="cut-label">Quality</span><span class="cut-seg">${GOODS.map(([v, words]) => `<button type="button" data-out="good" data-v="${v}" aria-pressed="${v === now.good}"><span>${words}</span></button>`).join('')}</span></div>
          <label class="check cut-flag"><input type="checkbox" name="cover"${this.how.cover ? ' checked' : ''}><span>Save the cover too<small>As a separate picture, for YouTube</small></span></label>
        </details>
        <div data-warn></div>
        <p class="cut-note" data-weight></p>
        <p class="cut-why" role="alert">${e(this.why || '')}</p>
        <div class="cut-buttons"><button class="btn primary">${icon('download')}<span>Save the clip</span></button></div>
      </form>`;
    }
    // The words of the post: until the player writes a title of their own, it is that of the film.
    get draft() { return { title: this.cut.plan.title || '', text: '', server: '', place: 'mtock', ...this.cut.plan.post }; }
    post() {
      const { plan } = this.cut, d = this.draft, tall = plan.h > plan.w, place = tall ? d.place : 'video', bad = hinders(plan, place);
      if (!s.user) return `<div class="stack"><p>Sign in to your forum account to post the clip. It is saved in the editor and will wait for you.</p><div class="cut-buttons"><button type="button" class="btn primary" data-out="enter">${icon('key')}<span>Sign in</span></button></div></div>`;
      const { there } = this, lost = there?.state === 'asked';
      if (there && !lost && !this.again) return this.already(there);
      const servers = this.cut.lib.servers(), known = servers.some(x => x.address === d.server), other = this.other || (d.server && !known);
      return `<form class="stack" novalidate>
        <label>Heading<input name="title" maxlength="200" required value="${e(d.title)}" placeholder="What the clip is about, in a few words"></label>
        <label>Description<textarea name="text" rows="4" maxlength="5000" required placeholder="What happens and where it was">${e(d.text)}</textarea></label>
        <label>Server<select name="known"><option value="">Do not say</option>${servers.map(x => `<option value="${e(x.address)}"${x.address === d.server ? ' selected' : ''}>${e(x.name)}</option>`).join('')}<option value="?"${other ? ' selected' : ''}>Another…</option></select></label>
        ${other ? `<label>Server Address<input name="server" maxlength="255" value="${e(known ? '' : d.server)}" placeholder="play.example.ru"></label>` : ''}
        ${tall ? `<div class="cut-field cut-pick" role="group" aria-label="Section"><span class="cut-label">Section</span><span class="cut-seg">${PLACES.map(([v, words]) => `<button type="button" data-out="place" data-v="${v}" aria-pressed="${v === place}"><span>${words}</span></button>`).join('')}</span></div>` : `<p class="cut-note">This clip is wide, so it will go to the “Videos” section. <button type="button" class="cut-link" data-out="tall">Make it vertical for MTock</button></p>`}
        ${bad.map(x => `<p class="cut-note is-bad">${e(x)}</p>`).join('')}
        <div data-warn></div>
        ${lost && !this.why ? '<p class="cut-note">The forum may have taken this clip already, but its answer did not reach us. Press “Post” once more: no second copy will appear.</p>' : ''}
        <p class="cut-note" data-weight></p>
        <p class="cut-why" role="alert">${e(this.why || '')}</p>
        <div class="cut-buttons"><button class="btn primary"${bad.length ? ' disabled' : ''}>${icon('upload')}<span>Post</span></button></div>
      </form>`;
    }
    /** This very film has been sent: the player hears what became of it, and it does not go there again by itself. */
    already({ state, path }) {
      const on = state === 'on';
      return `<div class="stack"><p>${on ? 'This video is already on the forum.' : 'This clip is sent already and the forum is checking it. The answer will come to your notifications.'}</p><p class="cut-note">If you change the clip, you can post it as a new one.</p>
        <p class="cut-why" role="alert">${e(this.why || '')}</p>
        <div class="cut-buttons">${this.page(path)}<button type="button" class="btn" data-out="again">${icon('refresh')}<span>${on ? 'Post again' : 'Ask the forum once more'}</span></button></div></div>`;
    }
    page(path) {
      if (!path) return '';
      return `<button type="button" class="btn primary" data-out="page" data-to="${e(path)}">${icon('external')}<span>${path.startsWith('/en/account/') ? 'Open the notifications' : 'Open on the forum'}</span></button>`;
    }
    work() {
      const forum = this.phase === 'forum';
      return `<div class="stack cut-work"><div class="cut-went" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="${e(this.does)}"><i></i></div><p role="status"></p>
        <p class="cut-note">${forum ? 'It can no longer be canceled. You need not wait for the answer: it will also come to your notifications on the forum.' : 'You can go back to the clip and edit on: it will be saved as it was when you pressed the button.'}</p>
        <div class="cut-buttons"><button type="button" class="btn" data-out="shut">${icon('minimize')}<span>Edit on</span></button>${forum ? '' : `<button type="button" class="btn" data-out="stop">${icon('close')}<span>Cancel</span></button>`}</div></div>`;
    }
    done() {
      const { made, posted } = this, torn = made.torn?.length ? `<p class="cut-note is-bad">The sound is damaged in ${made.torn.length > 1 ? 'files' : 'file'} ${made.torn.map(name => `«${e(name)}»`).join(', ')}: those parts of the clip are silent.</p>` : '';
      if (posted) {
        return `<div class="stack"><p>${e(posted.message || 'The clip is sent.')}</p>${torn}<div class="cut-buttons">${this.page(posted.held ? '/en/account/notifications/' : posted.redirect)}${phone() ? this.gives('btn') : `<button type="button" class="btn" data-out="folder">${icon('folder')}<span>Show the file</span></button>`}<button type="button" class="btn" data-out="shut"><span>To the clip</span></button></div></div>`;
      }
      return `<div class="stack"><p>«${e(made.name.replace(/\.mp4$/, ''))}», ${clock(core.total(made.plan))}, ${heavy(made.bytes)}</p>${torn}
        <div class="cut-buttons">${phone() ? this.gives('btn primary') : `<button type="button" class="btn primary" data-out="folder">${icon('folder')}<span>Show in the folder</span></button>`}<button type="button" class="btn" data-out="to" data-to="mtock">${icon('upload')}<span>Post to MTock</span></button></div>
        <p class="cut-note">${phone() ? '“Share” opens the clip in YouTube, TikTok, a messenger or another app of the phone.' : 'For other sites open their upload page and drag the file there from the folder: the launcher itself sends nothing to accounts elsewhere.'}</p>
        <div class="cut-buttons">${phone() ? '' : `<button type="button" class="btn small" data-out="site" data-to="youtube">${icon('external')}<span>YouTube</span></button><button type="button" class="btn small" data-out="site" data-to="tiktok">${icon('external')}<span>TikTok</span></button>`}<button type="button" class="btn small" data-out="words" title="The title, your link and tags. By the link in the description the forum counts views for authors.">${icon('copy')}<span>Copy the description</span></button></div></div>`;
    }
    /** A phone has no folder to look into: the film goes to the gallery, or to another app. */
    gives(first) { return `<button type="button" class="${first}" data-out="gallery">${icon('image')}<span>To the gallery</span></button><button type="button" class="btn" data-out="share">${icon('external')}<span>Share</span></button>`; }
    /** What to put under a film on another site: its views count for an author when the link of the forum stands there. */
    words() {
      const { plan } = this.cut, card = plan.rows.flatMap(r => r.parts).find(p => p.kind === 'card' && /\/servers\/\d+\/$/.test(p.link || ''));
      const { title, text } = plan.post || {};
      return [title || plan.title || this.made.name.replace(/\.mp4$/, ''), text || false, '', card && `Server: ${card.text}`, card && card.link, `I play with Forum Launcher: ${this.cut.lib.link}`, '#minecraft #minecraftclips #forumlauncher'].filter(x => x !== undefined && x !== false).join('\n');
    }
    weigh() {
      const el = this.side.querySelector('[data-weight]'), { plan } = this.cut;
      if (!el) return;
      const how = this.to === 'file' ? this.wanted : suit(plan, MOST), [w, h] = shape(plan, how.size), grows = how.size > Math.min(plan.w, plan.h) * 1.01 || this.small(how.size);
      el.textContent = `${clock(core.total(plan))}, ${w}×${h}, ${how.fps} frames per second, about ${heavy(weight(plan, how))}${this.to === 'file' && grows ? '. The clip will not be sharper than the recordings themselves' : ''}`;
    }
    // Whether no recording of the film has as many dots.
    small(size) {
      const { plan } = this.cut, all = [...core.used(plan)].map(id => plan.media[id]).filter(m => m?.kind === 'film' && m.w);
      return all.length > 0 && all.every(m => Math.min(m.w, m.h) < size * 0.95);
    }

    // ---- What the player does -----------------------------------------------------------------------------------

    typed(field) {
      const { cut } = this;
      if (field.name === 'cover') return this.keep({ cover: field.checked });
      if (this.to === 'file') return void (field.name === 'title' && cut.rename(field.value));
      if (!field.name) return;
      const next = { ...cut.plan.post };
      if (field.name === 'known') {
        this.other = field.value === '?';
        next.server = this.other ? '' : field.value;
      } else next[field.name] = field.value;
      cut.do('Description of the clip', core.setPlan(cut.plan, { post: next }), 'post');
      if (field.name !== 'known') return;
      this.view();
      this.side.querySelector(this.other ? '[name="server"]' : '[name="known"]')?.focus();
    }
    keep(change) {
      Object.assign(this.how, change);
      store('film-out', this.how);
    }
    press(what, b) {
      const { cut } = this;
      switch (what) {
        case 'shut': return this.box.close();
        case 'to':
          this.to = b.dataset.to;
          this.step = 'form';
          this.why = '';
          this.posted = null;
          return this.view();
        case 'size': case 'fps': case 'good':
          this.keep({ [what]: +b.dataset.v });
          this.more = true;
          this.view();
          return void this.side.querySelector(`[data-out="${what}"][data-v="${b.dataset.v}"]`)?.focus();
        case 'place':
          cut.do('Description of the clip', core.setPlan(cut.plan, { post: { ...cut.plan.post, place: b.dataset.v } }), 'post');
          return this.view();
        case 'tall':
          this.box.close();
          return cut.shape('tall');
        case 'enter':
          this.box.close();
          return navigate('account');
        case 'stop': return this.stop();
        case 'again':
          if (this.there?.state !== 'on') return void this.go();
          this.again = true;
          this.why = '';
          this.view();
          return this.side.querySelector('[name="title"]').focus();
        case 'lack': {
          const at = core.find(cut.plan, b.dataset.v);
          if (!at) return;
          // The film stays where that part is.
          this.back = undefined;
          this.box.close();
          cut.choose([b.dataset.v]);
          return cut.seek(at.at);
        }
        case 'folder': return void invoke('film_show', { name: this.made.name }).catch(failure);
        case 'gallery':
          b.disabled = true;
          return void invoke('film_give', { name: this.made.name, cover: this.made.cover || null, share: false }).then(given => { if (given) b.querySelector('span').textContent = 'The clip is in the gallery'; b.disabled = given; }, err => { b.disabled = false; failure(err); });
        case 'share': return void invoke('film_give', { name: this.made.name, cover: null, share: true }).catch(failure);
        case 'page': return void openSite(b.dataset.to).catch(failure);
        case 'site': return void invoke('film_site', { place: b.dataset.to }).catch(failure);
        case 'words': return void navigator.clipboard.writeText(this.words()).then(() => { b.querySelector('span').textContent = 'The description is copied'; }).catch(failure);
      }
    }
    stop() {
      // The forum has it: nobody can take that back from here.
      if (!this.risks) return;
      this.ctl.abort(Error('Canceled'));
      if (this.phase === 'send') invoke('film_post_stop').catch(() => {});
    }
    /** Makes the film and sends it; `over` tells when that has ended, well or not. */
    go() {
      if (!this.busy) this.over = this.run();
      return this.over;
    }
    /** Windows asks before it closes a launcher that saves a film. */
    holds(on) { invoke('film_busy', { on }).catch(() => {}); }
    async run() {
      const { cut } = this, { plan } = cut, forum = this.to === 'mtock', d = this.draft;
      if (forum) {
        const bad = d.title.trim().length < 3 ? ['title', 'Give the clip a title of at least three letters'] : d.text.trim().length < 10 ? ['text', 'Describe the clip in at least one sentence'] : null;
        this.side.querySelectorAll('[aria-invalid]').forEach(f => f.removeAttribute('aria-invalid'));
        if (bad) {
          const field = this.side.querySelector(`[name="${bad[0]}"]`);
          field.setAttribute('aria-invalid', 'true');
          this.side.querySelector('.cut-why').textContent = bad[1];
          return field.focus();
        }
      }
      this.why = '';
      this.posted = null;
      this.step = 'work';
      this.phase = 'save';
      this.at = 0;
      this.does = 'Saving the clip';
      this.ctl = new AbortController();
      this.holds(true);
      this.view();
      try {
        this.gone = await cut.missing();
        const gone = this.gone.filter(m => core.needs(plan).includes(m));
        if (gone.length) throw Error(gone.length > 1 ? `Files are missing: ${gone.length}. Bring them back or replace them` : 'A file is missing. Bring it back or replace it');
        const how = forum ? suit(plan, MOST) : this.wanted, name = (plan.title || (forum && d.title) || 'Video').trim() + (forum && this.how.size !== how.size ? ' MTock' : '');
        await this.make(plan, how, name, forum);
        if (forum) await this.send(plan, { title: d.title.trim(), text: d.text.trim(), server: d.server, place: plan.h > plan.w ? d.place : 'video' });
        else if (this.how.cover) await this.cover(plan, name);
        this.step = 'done';
      } catch (err) {
        this.step = 'form';
        const text = String(err?.message || err);
        this.why = ['Canceled', 'The sending is stopped'].includes(text) ? '' : text;
        if (this.why && !this.box.open) toast(this.why, true);
      }
      this.phase = '';
      this.ctl = null;
      this.holds(false);
      this.told(null);
      if (cut.closed) return void (this.posted && toast(this.posted.message || 'The clip is sent.'));
      if (this.box.open) this.view();
      else if (this.step === 'done' && !document.querySelector('dialog[open]')) this.showDone();
    }
    // It has been made behind the back of the player.
    showDone() {
      const { step } = this;
      this.show();
      this.step = step;
      this.view();
    }
    async make(plan, how, title, forum) {
      const { cut, made } = this, { size, fps } = how, mark = core.mark(plan), bits = eng.rate(...shape(plan, size), fps, how.good, core.total(plan) / T, how.most);
      // The same film has been written already, and its file is still there: other words are no reason to write it again.
      const same = made?.mark === mark && made.size === size && made.fps === fps && (made.bits === bits || (forum && made.bits > bits && made.bytes <= how.most));
      if (same && await cut.lib.door.size(made.name).then(() => true, () => false)) {
        const name = forum || made.title === title ? made.name : await invoke('film_rename', { name: made.name, to: title }).catch(() => '');
        if (name) {
          if (name !== made.name) cut.lib.fresh?.();
          this.made = { ...made, plan, name, title: forum ? made.title : title };
          return;
        }
      }
      const done = await eng.make(plan, cut.sources, cut.lib.writer(title, 'mp4'), { ...how, grid: grid(), signal: this.ctl.signal, onStep: (p, _, rest) => this.told(p, rest) });
      this.made = { plan, mark, size, fps, bits, title, name: done.name, bytes: done.bytes, torn: done.torn };
      cut.lib.fresh?.();
    }
    snap(plan, w) { return eng.snapshot(plan, this.cut.sources, clamp(plan.shot ?? this.first(), 0, core.total(plan)), w, 'image/jpeg', 0.88); }
    async cover(plan, title) {
      const bytes = new Uint8Array(await (await this.snap(plan, plan.w > plan.h ? 1280 : 720)).arrayBuffer()), to = this.cut.lib.writer(`${title}, cover`, 'jpg');
      await to.begin(bytes.length);
      try {
        await to.write(bytes, 0);
        this.made.cover = await to.done();
      } catch (err) {
        await to.drop();
        throw err;
      }
    }
    async send(plan, post) {
      const { cut } = this, { plan: _, ...made } = this.made, user = s.user, was = cut.sent;
      // The number the forum gave to this film: with it the forum knows the film again, also after the launcher was closed.
      let file = was?.user === user && was.mark === made.mark ? was.file || 0 : 0;
      const keep = (state, more) => cut.remember({ mark: made.mark, user, made, file, state, at: Date.now(), ...more });
      this.does = 'Sending to the forum';
      this.phase = 'send';
      if (this.box.open) this.view();
      const bytes = new Uint8Array(await (await this.snap(plan, plan.w > plan.h ? 960 : 540)).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const began = performance.now(), off = await tauri().event.listen('film-post', ({ payload: { sent, size, asked } }) => {
        if (asked) {
          file = asked;
          this.at = 1;
          this.asks = this.ctl.signal.aborted ? 'Too late to cancel: the clip is on the forum already, waiting for the answer' : 'The clip is on the forum already, waiting for the answer';
          this.phase = 'forum';
          this.holds(false);
          keep('asked');
          return this.box.open && !cut.closed ? this.view() : this.told(1);
        }
        const p = sent / Math.max(1, size), gone = (performance.now() - began) / 1000;
        this.told(p, p > 0.03 && p < 1 ? gone / p * (1 - p) : null);
      });
      try {
        this.ctl.signal.throwIfAborted();
        const answer = await invoke('film_post', { name: made.name, post: { ...post, cover: btoa(text), file } });
        if (answer.lost) throw Object.assign(Error(answer.message), { lost: true });
        const path = answer.held ? '/en/account/notifications/' : answer.redirect || '';
        await keep(/^\/(mtock|media)\/./.test(path) ? 'on' : 'held', { path: path.length > '/en/media/'.length ? path : '/en/account/notifications/' });
        this.posted = answer;
      } catch (err) {
        // It has said no: there is no film of this on the forum.
        if (this.phase === 'forum' && !err?.lost) await cut.remember(null);
        throw err;
      } finally {
        off();
      }
    }
    // How far it is, in the window and on the button that opened it.
    told(p, rest = null, words = '') {
      const b = this.cut.$('[data-cut="out"] span');
      if (p === null) return void (b.textContent = 'Done');
      this.at = p;
      if (this.phase === 'forum') return void (b.textContent = 'Waiting for the answer', this.wait(words));
      const n = Math.min(99, Math.floor(p * 100));
      b.textContent = `${n}%`;
      const bar = this.side.querySelector('.cut-went');
      if (!bar) return;
      bar.setAttribute('aria-valuenow', n);
      bar.firstElementChild.style.width = `${p * 100}%`;
      this.side.querySelector('[role="status"]').textContent = words || `${n}%${rest > 0 ? `, about ${left(rest)} left` : ''}`;
    }
    // How long the forum takes nobody can say.
    wait(words) {
      const bar = this.side.querySelector('.cut-went');
      if (!bar) return;
      bar.classList.add('is-waiting');
      bar.removeAttribute('aria-valuenow');
      this.side.querySelector('[role="status"]').textContent = words || this.asks;
    }
    close() {
      this.stop();
      if (this.box.open) this.box.close();
    }
  }

  window.cutOut = { open: cut => (cut.out ||= new Out(cut)).show(), suit, hinders, weight, Out };
})();
