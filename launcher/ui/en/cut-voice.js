// Made of ../cut-voice.js by "go run ./cmd/words launcher": change that file, not this one.
// Speaking over a film: it plays, the player speaks into the microphone, and what was said lies under it as
// a part of its own. The microphone is kept as it was heard. Its noise is taken away while the film is put
// together, so how much of it goes may be changed at any time.
(() => {
  'use strict';
  const core = window.cutCore, snd = window.filmSound, { T, clamp } = core, { clock } = window.cutLine, { RATE } = snd;
  // Half an hour of a voice is as much as fits into the memory without a thought.
  const MOST = 1800 * RATE, PIECE = 1 << 20;

  /** A sound of one side as a file: 16 bits for each point. */
  function wav(parts, n) {
    const head = new DataView(new ArrayBuffer(44)), text = (at, words) => [...words].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF');
    head.setUint32(4, 36 + n * 2, true);
    text(8, 'WAVEfmt ');
    head.setUint32(16, 16, true);
    head.setUint16(20, 1, true);
    head.setUint16(22, 1, true);
    head.setUint32(24, RATE, true);
    head.setUint32(28, RATE * 2, true);
    head.setUint16(32, 2, true);
    head.setUint16(34, 16, true);
    text(36, 'data');
    head.setUint32(40, n * 2, true);
    const out = new Uint8Array(44 + n * 2), points = new DataView(out.buffer, 44);
    out.set(new Uint8Array(head.buffer));
    let at = 0;
    for (const part of parts) for (const v of part) points.setInt16(2 * at++, Math.round(clamp(v, -1, 1) * 32767), true);
    return out;
  }
  /**
   * Which moment of the film the first point of a sound belongs to, in seconds. `spots` are [moment of the
   * film, how many points there were by then]: a message may come late, but never early, so the smallest
   * difference is the true one.
   */
  function begun(spots) {
    const all = spots.map(([at, n]) => at - n / RATE).sort((a, b) => a - b);
    return all.length ? all[Math.floor(all.length * 0.1)] : null;
  }

  class Voice {
    constructor(cut) { Object.assign(this, { cut, step: '', hears: !!saved('film-hears'), last: null, says: '' }); }

    /** What stands in the panel. The same element while it is open. */
    open(then) {
      this.then = then;
      if (this.el) return this.el;
      this.el = window.cutPanel.node(`<div class="cut-voice stack">
        <p class="cut-note">The clip will play from this point while you speak. The recording goes on a track of its own, and noise is removed from it.</p>
        <div class="cut-ear">${icon('mic')}<span class="cut-level" aria-hidden="true"><i></i></span></div>
        <select class="cut-mics" aria-label="Microphone" hidden></select>
        <label class="check cut-flag"><input type="checkbox"${this.hears ? ' checked' : ''}><span>Hear the clip while I speak<small>With headphones only, or it will get into the recording</small></span></label>
        <div class="cut-buttons"><button type="button" class="btn primary" data-say="turn">${icon('mic')}<span>Speak</span></button><button type="button" class="btn small" data-say="again" hidden>${icon('refresh')}<span>Again</span></button></div>
        <p class="cut-note" role="status"></p>
        <div class="cut-field cut-words"><label for="cut-script">Text to read</label><textarea id="cut-script" rows="5" maxlength="6000" placeholder="Write what you are going to say. While recording, the text is large and scrolls by itself"></textarea></div>
      </div>`);
      const $ = what => this.el.querySelector(what);
      [this.level, this.mics, this.turn, this.redo, this.told, this.script] = [$('.cut-level i'), $('.cut-mics'), $('[data-say="turn"]'), $('[data-say="again"]'), $('[role="status"]'), $('textarea')];
      this.script.value = this.cut.plan.script || '';
      this.script.addEventListener('input', () => this.cut.do('Text for reading', core.setPlan(this.cut.plan, { script: this.script.value || undefined }), 'script'));
      $('[type="checkbox"]').addEventListener('change', ev => {
        store('film-hears', this.hears = ev.target.checked);
        // It listens otherwise then: the microphone has to be opened anew.
        if (this.stream && !this.step) this.hear().catch(err => this.say(err.message));
      });
      this.mics.addEventListener('change', () => {
        store('film-mic', this.mics.value);
        this.hear().catch(err => this.say(err.message));
      });
      this.turn.addEventListener('click', () => (this.step ? this.stop() : this.start()));
      this.redo.addEventListener('click', () => this.again());
      // Where the microphone was allowed before, one sees at once that it hears.
      navigator.permissions?.query({ name: 'microphone' }).then(p => p.state === 'granted' && this.el && !this.stream && this.hear(), () => {}).catch(() => {});
      return this.el;
    }
    say(text) { if (this.told) this.told.textContent = text; }

    async hear() {
      this.deaf();
      if (!navigator.mediaDevices?.getUserMedia) throw Error('The microphone is not available here');
      const mic = saved('film-mic'), want = id => ({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: this.hears, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(want(mic)).catch(err => {
          if (!mic || err?.name === 'NotAllowedError') throw err;
          // The one that was chosen has been pulled out.
          return navigator.mediaDevices.getUserMedia(want(null));
        });
      } catch (err) {
        throw Error(err?.name === 'NotAllowedError' ? { windows: 'Allow the launcher to use the microphone: Windows Settings, “Privacy”, “Microphone”', macos: 'Let the launcher use the microphone: System Settings, “Privacy & Security”, “Microphone”' }[s.os] || 'Allow the launcher to use the microphone in the settings of the system' : err?.name === 'NotFoundError' ? 'No microphone was found. Connect one and press again' : 'The microphone did not switch on. Another program may be holding it');
      }
      if (!this.el) return void stream.getTracks().forEach(t => t.stop());
      this.stream = stream;
      this.ctx ||= new AudioContext({ sampleRate: RATE });
      this.module ||= this.ctx.audioWorklet.addModule('film-ear.js');
      await Promise.all([this.module, this.ctx.resume()]);
      if (this.stream !== stream) return;
      this.source = this.ctx.createMediaStreamSource(stream);
      this.ear = new AudioWorkletNode(this.ctx, 'film-ear', { numberOfInputs: 1, numberOfOutputs: 0 });
      this.source.connect(this.ear);
      this.ear.port.onmessage = ev => this.heard(ev.data);
      stream.getAudioTracks()[0].addEventListener('ended', () => {
        if (this.stream !== stream) return;
        this.say('The microphone went off');
        if (this.step) this.stop();
        this.deaf();
      });
      this.list();
    }
    async list() {
      const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications'), now = this.stream?.getAudioTracks()[0]?.getSettings().deviceId;
      if (!this.el) return;
      this.mics.hidden = all.length < 2;
      this.mics.innerHTML = all.map((d, i) => `<option value="${e(d.deviceId)}"${d.deviceId === now ? ' selected' : ''}>${e(d.label || `Microphone ${i + 1}`)}</option>`).join('');
    }
    deaf() {
      this.source?.disconnect();
      if (this.ear) this.ear.port.onmessage = null;
      this.stream?.getTracks().forEach(t => t.stop());
      this.stream = this.source = this.ear = null;
      if (this.level) this.level.style.width = '0';
    }
    heard({ top, sound }) {
      const { take, cut } = this, { player } = cut;
      // To the ear twice as loud is ten times the power: even steps of it fill the bar evenly.
      this.level.style.width = `${clamp(1 + Math.log10(Math.max(top, 1e-4)) / 2.2, 0, 1) * 100}%`;
      this.level.classList.toggle('is-over', top > 0.97);
      if (this.step !== 'on' || !sound) return;
      take.parts.push(sound);
      take.n += sound.length;
      take.top = Math.max(take.top, top);
      const all = core.total(cut.plan);
      if (all) {
        if (player.playing && player.at > take.from) take.spots.push([player.at / T, take.n]);
        // The film has come to its end, or has stopped by itself.
        else if (!player.playing) return void this.stop();
        if (this.prompt) this.prompt.scrollTop = (this.prompt.scrollHeight - this.prompt.clientHeight) * clamp((player.at - take.from) / Math.max(T, all - take.from) * 1.08 - 0.04, 0, 1);
      }
      this.say(`Recording: ${clock(take.n / RATE * T, true)}${take.n > RATE * 3 && take.top < 0.01 ? '. The microphone is silent: check that the right one is chosen' : ''}`);
      if (take.n >= MOST) this.stop();
    }

    async start(from = null) {
      if (this.step) return;
      const { cut } = this, { player } = cut, all = core.total(cut.plan);
      this.step = 'wait';
      player.pause();
      cut.panel.taste.stop();
      this.show();
      try {
        if (!this.stream) await this.hear();
      } catch (err) {
        this.step = '';
        this.show();
        return this.say(err.message);
      }
      if (this.step !== 'wait' || !this.stream) return;
      from ??= cut.now >= all - core.frame(cut.plan) ? 0 : cut.now;
      cut.seek(from);
      const count = document.createElement('b');
      count.className = 'cut-count';
      cut.frame.append(count);
      this.count = count;
      for (const n of [3, 2, 1]) {
        count.textContent = n;
        this.say(`Starting in ${n}`);
        await new Promise(done => setTimeout(done, 750));
        if (this.step !== 'wait') return;
      }
      count.remove();
      this.take = { from: cut.now, parts: [], n: 0, top: 0, spots: [] };
      this.step = 'on';
      this.was = player.volume;
      player.loud(this.hears ? this.was || 1 : 0);
      this.show();
      this.ear.port.postMessage(true);
      if (all) player.play();
    }
    /** Ends what goes on: the count before it, or the speaking itself. */
    async stop() {
      const { cut, take, step } = this;
      if (step !== 'on' && step !== 'wait') return;
      this.count?.remove();
      this.ear?.port.postMessage(false);
      if (step === 'on') {
        cut.player.pause();
        cut.player.loud(this.was);
      }
      this.step = step === 'on' ? 'write' : '';
      this.show();
      if (step === 'wait') return this.say('');
      try {
        if (take.n < RATE / 3) throw Error('The recording is too short');
        if (take.top < 0.003) throw Error('The microphone heard nothing. Check that it is on and that the right one is chosen');
        await this.lay(take);
      } catch (err) {
        this.say(String(err?.message || err));
        toast(String(err?.message || err), true);
      }
      this.step = '';
      if (this.el) this.show();
    }
    async lay(take) {
      const { cut } = this, bytes = wav(take.parts, take.n), to = cut.lib.writer('Voice-over', 'wav');
      // What is said to a picture reaches the program a little later than it was said.
      const late = (this.stream?.getAudioTracks()[0]?.getSettings().latency || 0) + (this.ctx?.baseLatency || 0);
      let name;
      try {
        await to.begin(bytes.length);
        for (let at = 0; at < bytes.length; at += PIECE) await to.write(bytes.subarray(at, at + PIECE), at);
        name = await to.done();
      } catch (err) {
        await to.drop();
        throw err;
      }
      const start = begun(take.spots), n = Object.values(cut.plan.media).filter(m => m.from === 'voice').length + 1;
      const media = await cut.lib.media(cut.sources, { name, title: `Voice-over ${n}`, voice: true }), [plan, id] = core.addMedia(cut.plan, media);
      const from = start === null ? 0 : clamp(core.ticks(take.from / T - start + late), 0, Math.max(0, media.long - T / 3)), part = core.partOf(plan, id, from);
      this.last = { id: cut.lay('Voice-over', part, { plan, at: take.from }), from: take.from };
      this.say(`${clock(take.n / RATE * T, true)} recorded. Listen to it: space`);
      cut.seek(take.from);
      // Its fields would take the place of these: the player may want to speak once more.
      cut.choose([]);
      cut.panel.voice();
    }
    // The last one goes, and it begins from the same place.
    again() {
      const { last, cut } = this;
      if (!last || this.step) return;
      if (core.find(cut.plan, last.id)) cut.do('Remove the voice-over', core.remove(cut.plan, [last.id]));
      this.last = null;
      this.start(last.from);
    }

    show() {
      const { step, cut } = this, on = step === 'on' || step === 'wait';
      cut.el.classList.toggle('is-voicing', !!step);
      if (!this.el) return;
      this.turn.disabled = step === 'write';
      this.turn.innerHTML = step === 'write' ? `${icon('refresh')}<span>Saving</span>` : on ? `${icon('square')}<span>Stop</span>` : `${icon('mic')}<span>Speak</span>`;
      this.turn.classList.toggle('danger', on);
      this.redo.hidden = !!step || !this.last;
      this.mics.disabled = !!step;
      this.script.parentElement.hidden = on;
      this.prompt?.remove();
      this.prompt = null;
      if (on && this.script.value.trim()) {
        this.prompt = document.createElement('div');
        this.prompt.className = 'cut-prompt';
        this.prompt.textContent = this.script.value.trim();
        this.el.append(this.prompt);
      }
      // While one speaks, every key only ends it.
      if (on && !this.keys) {
        this.keys = ev => {
          if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(ev.key)) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (['Escape', ' ', 'Enter'].includes(ev.key) && !ev.repeat) this.stop();
        };
        window.addEventListener('keydown', this.keys, true);
      } else if (!on && this.keys) {
        window.removeEventListener('keydown', this.keys, true);
        this.keys = null;
      }
    }
    close() {
      if (!this.el) return;
      if (this.step === 'on' || this.step === 'wait') this.stop();
      this.deaf();
      this.ctx?.close();
      this.el = this.ctx = this.module = null;
      if (this.keys) window.removeEventListener('keydown', this.keys, true);
      this.cut.el.classList.remove('is-voicing');
      this.then?.();
    }
  }

  window.cutVoice = { Voice, wav, begun };
})();
