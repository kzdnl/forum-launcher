// Made of ../talk.js by "go run ./cmd/words launcher": change that file, not this one.
'use strict';
// What a private chat has beside words: voice messages, stickers, reactions and the menu of a
// message. The site and the launcher read the same file: launcher/ui/talk.js is its copy, and a
// test compares the two. The styles are in talk.css, in both places as well.
//   call(action, fields, blob)  asks the forum: voice, sticker, react, delete, report
//   list(query, signal)         the list of stickers
//   picture(path)               the address of a picture of the forum
//   sound(file)                 the address of the sound of a voice message
//   say(text, wrong)            tells the reader something beside the composer
//   refresh()                   reads the chat again after a change
//   room()                      the number of the open chat
//   log()                       the list of messages, which stays at its end while things open under it
//   microphone()                the chosen microphone, if there is one
window.FMTalk = ({call, list, picture = path => path, sound, say, refresh, room, log, microphone = () => ''}) => {
  const LIMIT = 300, RECENT = 24, SPEEDS = [1, 1.5, 2];
  const paths = {
    play: '<path d="M6 4.6a1 1 0 0 1 1.5-.86l12 7.4a1 1 0 0 1 0 1.72l-12 7.4A1 1 0 0 1 6 19.4Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="5" y="4" width="5" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
    mic: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',
    sticker: '<path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/><path d="M8 13h.01"/><path d="M16 13h.01"/><path d="M10 16s.8 1 2 1c1.3 0 2-1 2-1"/>',
    smile: '<path d="M22 11v1a10 10 0 1 1-9-10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/><path d="M16 5h6"/><path d="M19 2v6"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  };
  const icon = name => `<svg class="talk-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const length = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const words = error => error?.message || String(error);
  const kept = {
    get(key, other) { try { return JSON.parse(localStorage.getItem(key)) ?? other; } catch { return other; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* A private window forgets. */ } },
  };
  const fine = matchMedia('(pointer: fine)');
  function keepEnd(change) {
    const list = log(), low = list && list.scrollTop + list.clientHeight >= list.scrollHeight - 60;
    change();
    if (low) list.scrollTop = list.scrollHeight;
  }

  /* ——— Voice messages ——— */

  const bars = levels => levels.map((level, i) => {
    const height = Math.max(3, Math.min(35, Number(level) || 0));
    return `<rect x="${i * 4}" y="${(36 - height) / 2}" width="2.6" height="${height}" rx="1.3"/>`;
  }).join('');
  const wave = levels => `<svg class="talk-wave" viewBox="0 0 ${levels.length * 4 - 1} 36" preserveAspectRatio="none" aria-hidden="true">${bars(levels)}</svg>`;
  const voice = v => `<div class="talk-voice" data-voice="${Number(v.file)}" data-seconds="${Number(v.seconds)}">
    <button type="button" class="talk-play" data-talk="play" aria-label="Listen to a voice message, ${esc(v.length)}">${icon('play')}</button>
    <div class="talk-line">${wave(v.wave || [])}<input type="range" min="0" max="1000" value="0" aria-label="Position in the recording" data-talk-seek></div>
    <span class="talk-time">${esc(v.length)}</span>
    <button type="button" class="talk-speed" data-talk="speed" aria-label="Playback speed">${speedName()}</button>
  </div>`;

  const audio = new Audio();
  audio.preload = 'auto';
  let playing = 0, frame = 0, speed = SPEEDS.includes(kept.get('fm-voice-speed', 1)) ? kept.get('fm-voice-speed', 1) : 1;
  function speedName() { return `${String(speed).replace('.', ',')}×`; }
  const players = file => document.querySelectorAll(`[data-voice="${file}"]`);
  const whole = box => audio.duration > 0 && Number.isFinite(audio.duration) ? audio.duration : Number(box.dataset.seconds) || 1;

  function paint() {
    cancelAnimationFrame(frame);
    if (!playing) return;
    for (const box of players(playing)) {
      const share = Math.min(1, audio.currentTime / whole(box)), rects = box.querySelectorAll('.talk-wave rect');
      const paused = audio.paused;
      if (box.classList.contains('is-playing') === paused) {
        box.classList.toggle('is-playing', !paused);
        const button = box.querySelector('.talk-play');
        button.innerHTML = icon(paused ? 'play' : 'pause');
        button.setAttribute('aria-label', paused ? 'Go on listening' : 'Pause');
      }
      rects.forEach((rect, i) => rect.classList.toggle('is-heard', i < share * rects.length));
      const seek = box.querySelector('[data-talk-seek]');
      if (seek !== document.activeElement || !paused) seek.value = Math.round(share * 1000);
      seek.setAttribute('aria-valuetext', `${length(audio.currentTime)} of ${length(whole(box))}`);
      box.querySelector('.talk-time').textContent = audio.currentTime > 0 ? length(audio.currentTime) : length(Number(box.dataset.seconds));
    }
    if (!audio.paused) frame = requestAnimationFrame(paint);
  }
  function quiet() {
    if (!playing) return;
    audio.pause();
    audio.currentTime = 0;
    for (const box of players(playing)) {
      box.classList.remove('is-playing', 'is-loading');
      box.querySelector('.talk-play').innerHTML = icon('play');
      box.querySelector('.talk-play').setAttribute('aria-label', 'Listen to a voice message');
      box.querySelectorAll('.is-heard').forEach(rect => rect.classList.remove('is-heard'));
      box.querySelector('[data-talk-seek]').value = 0;
      box.querySelector('.talk-time').textContent = length(Number(box.dataset.seconds));
    }
    playing = 0;
  }
  async function listen(file, from) {
    if (file === playing && from === undefined) {
      if (audio.paused) await audio.play(); else audio.pause();
      return paint();
    }
    if (file !== playing) {
      quiet();
      playing = file;
      for (const box of players(file)) box.classList.add('is-loading');
      try {
        const address = await sound(file);
        if (playing !== file) return; // another one was chosen meanwhile
        audio.src = address;
        audio.defaultPlaybackRate = audio.playbackRate = speed;
        await audio.play();
      } catch (error) {
        if (playing !== file || error?.name === 'AbortError') return;
        quiet();
        say(error?.name === 'NotSupportedError' ? 'The recording is not available: the message was deleted' : words(error), true);
        return;
      } finally {
        for (const box of players(file)) box.classList.remove('is-loading');
      }
    }
    if (from !== undefined) audio.currentTime = from * whole(players(file)[0]);
    paint();
  }
  audio.addEventListener('pause', paint);
  audio.addEventListener('ended', () => {
    // The next voice follows by itself, as in a talk, if no words stand between the two.
    const message = players(playing)[0]?.closest('[data-message-id]');
    quiet();
    const next = message?.nextElementSibling?.querySelector('[data-voice]');
    if (next) listen(Number(next.dataset.voice));
  });

  /* ——— Recording ——— */

  let record = null;
  const refusal = error => ({
    NotAllowedError: 'Allow the microphone to record a voice message',
    NotFoundError: 'The microphone is not found. Connect it and try again',
    NotReadableError: 'Another program is using the microphone',
  })[error?.name] || 'The microphone did not turn on. Try again';

  async function start(form) {
    if (record) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== 'function') return say('You cannot record sound here: update the browser', true);
    quiet();
    closePanel();
    say('');
    const mine = record = {form};
    let type;
    try {
      const chosen = microphone(), sound = {echoCancellation: true, noiseSuppression: true, autoGainControl: true};
      try {
        mine.stream = await navigator.mediaDevices.getUserMedia({audio: chosen ? {...sound, deviceId: {exact: chosen}} : sound});
      } catch (error) {
        if (error?.name !== 'OverconstrainedError') throw error;
        mine.stream = await navigator.mediaDevices.getUserMedia({audio: sound});
      }
      type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
      mine.recorder = new MediaRecorder(mine.stream, {...(type && {mimeType: type}), audioBitsPerSecond: 48000});
    } catch (error) {
      record = null;
      mine.stream?.getTracks().forEach(track => track.stop());
      return say(refusal(error), true);
    }
    mine.parts = [];
    mine.levels = Array(48).fill(0);
    mine.recorder.addEventListener('dataavailable', event => { if (event.data.size) mine.parts.push(event.data); });
    mine.over = new Promise(done => mine.recorder.addEventListener('stop', () => {
      mine.stream.getTracks().forEach(track => track.stop());
      mine.context?.close();
      clearInterval(mine.timer);
      done(new Blob(mine.parts, {type: mine.recorder.mimeType || type || 'audio/webm'}));
    }));
    const bar = mine.bar = document.createElement('div');
    bar.className = 'talk-rec';
    bar.innerHTML = `<button type="button" class="talk-tool" data-talk="rec-drop" aria-label="Delete the entry">${icon('trash')}</button>
      <span class="talk-dot" aria-hidden="true"></span><span class="talk-time" role="timer">0:00</span>
      <div class="talk-line">${wave(mine.levels)}</div>
      <button type="button" class="talk-tool is-main" data-talk="rec-send" aria-label="Send the voice message">${icon('send')}</button>`;
    form.append(bar);
    form.classList.add('is-recording');
    bar.querySelector('[data-talk="rec-send"]').focus({preventScroll: true});
    // How loud it is now: whoever speaks into a muted microphone sees it at once.
    let hear = () => 0;
    try {
      const context = mine.context = new AudioContext(), analyser = context.createAnalyser(), data = new Uint8Array(1024);
      analyser.fftSize = 1024;
      context.createMediaStreamSource(mine.stream).connect(analyser);
      hear = () => {
        analyser.getByteTimeDomainData(data);
        return Math.sqrt(data.reduce((sum, v) => sum + (v - 128) ** 2, 0) / data.length);
      };
    } catch { /* The recording does without its picture. */ }
    mine.recorder.start(1000);
    mine.since = performance.now();
    mine.timer = setInterval(() => {
      if (!form.isConnected) return drop();
      const seconds = (performance.now() - mine.since) / 1000;
      mine.levels = [...mine.levels.slice(1), Math.min(35, hear() * 1.6)];
      bar.querySelector('.talk-wave').innerHTML = bars(mine.levels);
      bar.querySelector('.talk-time').textContent = length(Math.min(seconds, LIMIT));
      if (seconds >= LIMIT && mine.recorder.state === 'recording') {
        mine.recorder.stop();
        bar.classList.add('is-over');
        say('A voice message lasts up to 5 minutes: send the recording');
      }
    }, 100);
  }
  function drop() {
    const mine = record;
    if (!mine) return;
    record = null;
    if (mine.recorder?.state === 'recording') mine.recorder.stop();
    mine.bar?.remove();
    mine.form.classList.remove('is-recording');
  }
  async function send() {
    const mine = record;
    if (!mine?.bar || mine.sending) return;
    if (performance.now() - mine.since < 900) return say('Speak longer than a second', true);
    mine.sending = true;
    if (mine.recorder.state === 'recording') mine.recorder.stop();
    mine.bar.classList.add('is-over', 'is-sending');
    mine.bar.querySelectorAll('button').forEach(button => { button.disabled = true; });
    say('Sending the voice message…');
    try {
      await call('voice', {id: room()}, await mine.over);
      drop();
      say('');
      await refresh();
    } catch (error) {
      // The recording stays: it may be sent once more.
      mine.sending = false;
      mine.bar.classList.remove('is-sending');
      mine.bar.querySelectorAll('button').forEach(button => { button.disabled = false; });
      say(words(error), true);
    }
  }

  /* ——— Stickers ——— */

  let panel = null, offer = null;
  // What the menu of a message offers: a few reactions and the reasons of a complaint.
  const offered = () => offer ||= list(new URLSearchParams({emoji: 1, talk: 1})).catch(error => { offer = null; throw error; });
  const pick = (item, more = '') => `<button type="button" class="talk-pick" data-talk="pick" data-key="${esc(item.key)}" data-path="${esc(item.asset_path)}" title="${esc(item.label)}" aria-label="${esc(item.label)}"${more}><img src="${esc(picture(item.asset_path))}" alt="" width="64" height="64" loading="lazy" decoding="async"></button>`;
  const made = html => { const box = document.createElement('template'); box.innerHTML = html.trim(); return box.content.firstElementChild; };
  const recent = () => kept.get('fm-stickers', []).filter(item => item?.key && item.asset_path);

  function closePanel(back) {
    if (!panel) return;
    const {box, stickers, opener, timer} = panel;
    panel = null;
    clearTimeout(timer);
    stickers.stop();
    keepEnd(() => box.remove());
    if (back && opener?.isConnected) opener.focus();
  }
  // openPanel shows the stickers over the composer: to be sent, or to be put on a message.
  function openPanel(opener, message) {
    const form = document.querySelector('[data-talk-form]');
    if (!form) return;
    closePanel();
    const box = document.createElement('div');
    box.className = 'talk-panel';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', message ? 'Reaction to the message' : 'Stickers');
    box.innerHTML = `<div class="talk-panel-head">
        <label class="talk-search">${icon('search')}<input type="search" maxlength="80" placeholder="${message ? 'Find a reaction' : 'Find a sticker'}" aria-label="Search for a sticker" enterkeyhint="search"></label>
        <button type="button" class="talk-tool" data-talk="panel-close" aria-label="Close">${icon('close')}</button>
      </div>
      <div class="talk-packs" role="group" aria-label="Sticker sets"></div>
      <div class="talk-scroll" tabindex="-1"><div class="talk-grid"></div><p class="talk-more" role="status"></p></div>`;
    keepEnd(() => form.before(box));
    const search = box.querySelector('input'), packs = box.querySelector('.talk-packs'), grid = box.querySelector('.talk-grid'), more = box.querySelector('.talk-more');
    const mine = panel = {box, message, opener, pack: recent().length ? 'recent' : 'emoji'};
    const choose = pack => {
      mine.pack = pack;
      packs.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pack === pack)));
      if (pack === 'recent') {
        mine.stickers.stop();
        grid.replaceChildren(...recent().map(item => made(pick(item))));
        more.textContent = '';
        return;
      }
      mine.stickers.load(true);
    };
    const show = all => {
      packs.innerHTML = [...(recent().length ? [['recent', 'Recent']] : []), ['', 'All'], ...all.map(p => [p.id, p.label])]
        .map(([id, name]) => `<button type="button" class="talk-pack" data-pack="${esc(id)}" aria-pressed="${id === mine.pack}">${esc(name)}</button>`).join('');
    };
    mine.stickers = window.FMStickers({
      grid, more, message: more, scroller: box.querySelector('.talk-scroll'),
      ask: (offset, signal) => list(new URLSearchParams({emoji: 1, offset, q: search.value.trim(), pack: mine.pack === 'recent' ? '' : mine.pack}), signal),
      choice: item => made(pick(item)),
    });
    show([]);
    offered().then(data => { if (panel === mine) show(data.packs || []); }, () => {});
    packs.addEventListener('click', event => {
      const button = event.target.closest('[data-pack]');
      if (!button) return;
      search.value = '';
      choose(button.dataset.pack);
    });
    search.addEventListener('input', () => {
      clearTimeout(mine.timer);
      mine.timer = setTimeout(() => choose(mine.pack === 'recent' && search.value.trim() ? '' : mine.pack), 250);
    });
    choose(mine.pack);
    // On a phone the keyboard would cover the stickers.
    if (fine.matches) search.focus();
  }
  async function chosen(button) {
    const {message} = panel || {}, {key, path} = button.dataset, item = {key, asset_path: path, label: button.title};
    if (button.disabled) return;
    kept.set('fm-stickers', [item, ...recent().filter(one => one.key !== key)].slice(0, RECENT));
    if (message) {
      closePanel(true);
      return react(message, key);
    }
    button.disabled = true;
    try {
      await call('sticker', {id: room(), sticker: key});
      closePanel(true);
      say('');
      await refresh();
    } catch (error) {
      button.disabled = false;
      say(words(error), true);
    }
  }

  /* ——— The menu of a message ——— */

  let menu = null;
  function closeMenu(back) {
    if (!menu) return;
    const {box, opener} = menu;
    menu = null;
    box.remove();
    opener.setAttribute('aria-expanded', 'false');
    if (back && opener.isConnected) opener.focus();
  }
  async function openMenu(opener) {
    const again = menu?.opener === opener;
    closeMenu();
    if (again) return;
    closePanel();
    const message = opener.closest('[data-message-id]'), {id, take, report} = opener.dataset;
    const box = document.createElement('div');
    const mine = menu = {box, opener};
    box.className = 'talk-menu';
    opener.setAttribute('aria-expanded', 'true');
    let data = {quick: [], reasons: []};
    try { data = await offered(); } catch { /* Without the forum's list the rest of the menu works. */ }
    if (menu !== mine || !message.isConnected) return;
    mine.reasons = data.reasons;
    box.innerHTML = `<div class="talk-quick">${data.quick.slice(0, 5).map(item => pick(item, ` data-on="${Number(id)}"`)).join('')}<button type="button" class="talk-pick" data-talk="react-more" data-id="${Number(id)}" title="All reactions" aria-label="All reactions">${icon('plus')}</button></div>
      ${take ? `<button type="button" class="talk-act" data-talk="take" data-id="${Number(id)}">${icon('trash')}<span>Delete for both</span></button>` : ''}
      ${report ? `<button type="button" class="talk-act" data-talk="report" data-id="${Number(id)}">${icon('flag')}<span>Report</span></button>` : ''}`;
    message.append(box);
    place();
    box.querySelector('button')?.focus({preventScroll: true});
  }
  // The menu opens towards the side with more room in the list.
  function place() {
    const {box, opener} = menu, list = box.parentElement.parentElement.getBoundingClientRect(), at = box.parentElement.getBoundingClientRect();
    box.classList.toggle('is-above', list.bottom - at.bottom < box.offsetHeight + 8 && at.top - list.top > list.bottom - at.bottom);
    box.classList.toggle('is-end', at.left + box.offsetWidth > list.right - 8);
    if (!opener.isConnected) closeMenu();
    else box.scrollIntoView({block: 'nearest'});
  }
  async function react(id, key) {
    try {
      await call('react', {id, reaction: key});
      await refresh();
    } catch (error) { say(words(error), true); }
  }
  async function settle(button, action, fields, label) {
    button.disabled = true;
    try {
      const data = await call(action, fields);
      closeMenu(true);
      say(data?.message || label);
      if (action === 'delete' && playing) quiet();
      await refresh();
    } catch (error) {
      button.disabled = false;
      say(words(error), true);
    }
  }

  /* ——— What the reader does ——— */

  const acts = {
    play: button => listen(Number(button.closest('[data-voice]').dataset.voice)),
    speed() {
      speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
      kept.set('fm-voice-speed', speed);
      audio.defaultPlaybackRate = audio.playbackRate = speed;
      document.querySelectorAll('.talk-speed').forEach(button => { button.textContent = speedName(); });
    },
    stickers: button => panel && !panel.message ? closePanel(true) : (closeMenu(), openPanel(button)),
    'panel-close': () => closePanel(true),
    record: button => start(button.closest('form')),
    'rec-drop': button => { const {form} = button; drop(); say(''); form?.querySelector('textarea')?.focus(); },
    'rec-send': () => send(),
    pick: button => {
      if (!button.dataset.on) return chosen(button);
      closeMenu(true);
      return react(button.dataset.on, button.dataset.key);
    },
    react: button => react(button.dataset.id, button.dataset.key),
    'react-more'(button) { const {opener} = menu; closeMenu(); openPanel(opener, button.dataset.id); },
    menu: openMenu,
    take(button) {
      if (!button.dataset.sure) {
        button.dataset.sure = '1';
        button.querySelector('span').textContent = 'Really delete?';
        return;
      }
      return settle(button, 'delete', {id: button.dataset.id}, 'Message deleted');
    },
    report(button) {
      const {box, reasons} = menu;
      box.innerHTML = `<p class="talk-ask">What is wrong?</p>${reasons.map(reason => `<button type="button" class="talk-act" data-talk="complain" data-id="${Number(button.dataset.id)}" data-reason="${esc(reason)}">${esc(reason)}</button>`).join('')}`;
      place();
      box.querySelector('button')?.focus({preventScroll: true});
    },
    complain: button => settle(button, 'report', {id: button.dataset.id, reason: button.dataset.reason}, 'The complaint is sent'),
  };
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-talk]');
    if (menu && !menu.box.contains(event.target) && !menu.opener.contains(event.target)) closeMenu();
    if (!button) return;
    event.preventDefault();
    Promise.resolve(acts[button.dataset.talk]?.(button)).catch(error => say(words(error), true));
  });
  document.addEventListener('input', event => {
    if (event.target.matches('[data-talk-seek]')) listen(Number(event.target.closest('[data-voice]').dataset.voice), event.target.value / 1000);
    if (event.target.matches('[data-talk-form] textarea')) sync(event.target.form);
  });
  // Escape closes what is open here and nothing behind it.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu && !panel && !record?.bar) return;
    event.preventDefault();
    event.stopPropagation();
    if (menu) closeMenu(true); else if (panel) closePanel(true); else if (!record.sending) drop();
  }, true);

  // A composer with words in it sends them; an empty one offers the microphone.
  function sync(form) {
    form.classList.toggle('has-words', Boolean(form.querySelector('textarea')?.value.trim()));
  }

  return {
    // busy tells that a redraw of the chat would take something out of the reader's hands.
    busy: () => Boolean(menu || panel || record),
    // The two buttons of a composer; its form is marked with data-talk-form.
    stickerTool: () => `<button type="button" class="talk-tool" data-talk="stickers" title="Stickers" aria-label="Stickers">${icon('sticker')}</button>`,
    voiceTool: () => `<button type="button" class="talk-tool talk-mic" data-talk="record" title="Record a voice message" aria-label="Record a voice message">${icon('mic')}</button>`,
    sync,
    // What stands in a message in place of its words, and what stands under them.
    body: view => view?.voice ? voice(view.voice) : view?.sticker ? `<img class="talk-sticker" src="${esc(picture(view.sticker.url))}" alt="${esc(view.sticker.label)}" title="${esc(view.sticker.label)}" width="120" height="120" decoding="async">` : '',
    tail(id, view) {
      const chips = (view?.reactions || []).map(r => `<button type="button" class="talk-chip" data-talk="react" data-id="${Number(id)}" data-key="${esc(r.key)}" aria-pressed="${Boolean(r.own)}" title="${esc(r.label)}" aria-label="${esc(r.label)}: ${Number(r.count)}"><img src="${esc(picture(r.url))}" alt="" width="22" height="22" decoding="async">${r.count > 1 ? `<span>${Number(r.count)}</span>` : ''}</button>`).join('');
      return (chips ? `<div class="talk-chips">${chips}</div>` : '') + (view?.react ? `<button type="button" class="talk-open" data-talk="menu" data-id="${Number(id)}"${view.take ? ' data-take="1"' : ''}${view.report ? ' data-report="1"' : ''} aria-haspopup="true" aria-expanded="false" title="Reaction and actions" aria-label="Reaction and actions with the message">${icon('smile')}</button>` : '');
    },
    // The painted players of a redrawn chat catch up with the sound.
    paint,
    // close puts everything away; a redraw of the same chat lets the sound go on.
    close(listening) { closeMenu(); closePanel(); drop(); if (!listening) quiet(); },
  };
};
