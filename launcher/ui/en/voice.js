// Made of ../voice.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
// Voice rooms and calls between launchers. Audio goes peer to peer over WebRTC;
// the forum only passes connection offers between signed-in players. They travel
// through the launcher's forum gate: a long poll brings what others sent, short
// posts deliver ours in batches.
(() => {
  const ICE = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
  const v = {
    conn: "",
    after: 0,
    outbox: [],
    flushing: false,
    ready: null,
    want: false,
    self: null,
    room: "",
    peer: "",
    peers: new Map(),
    friends: [],
    stream: null,
    local: null,
    muted: false,
    deaf: false,
    device: localStorage.getItem("mic-device") || "",
    volume: 1,
    sounds: true,
    calls: true,
    open: false,
    ring: null,
    outgoing: null,
    retry: 0,
    turn: 0,
    ctx: null,
    // The player's own voice: when it was last heard and whether it is heard now.
    spoke: 0,
    talking: false,
    // A game of the player listens: it is told about the room and may steer it.
    game: false,
    told: "",
    toldAt: 0,
    due: false,
    problem: "",
  };
  const panel = () => document.getElementById("voice");
  const linked = () => !!s.user;
  const pause = (ms) => invoke("pause", { ms: Math.round(ms) }).catch(() => new Promise((done) => setTimeout(done, ms)));
  const supported = () => typeof RTCPeerConnection === "function" && !!navigator.mediaDevices?.getUserMedia;
  const roomPattern = /^[A-Z0-9]{6}$/;
  const normalize = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const send = (m) => {
    if (!v.conn) return;
    v.outbox.push(m);
    if (!v.flushing) flush();
  };
  // Messages written while a post is on its way leave together in the next one, so
  // a burst of network candidates costs a few requests.
  async function flush() {
    v.flushing = true;
    try {
      while (v.outbox.length && v.conn) {
        const conn = v.conn;
        const batch = v.outbox.splice(0, 40);
        try {
          await invoke("forum", { method: "POST", path: "/api/launcher/voice/send", data: { conn, batch: JSON.stringify(batch) } });
        } catch {
          // The poll notices a closed connection and reconnects.
          return;
        }
      }
    } finally {
      v.flushing = false;
    }
  }

  /* ——— Rendering ——— */
  function memberRow(p, self) {
    const state = self ? (v.muted ? "The microphone is off" : "You") : p.muted ? "The microphone is off" : p.link === "failed" ? "No direct connection" : p.link === "connected" ? "Joining the talk" : "Connecting…";
    const loud = self
      ? ""
      : `<input class="member-volume" type="range" min="0" max="100" step="5" value="${volumeOf(p.name)}" data-voice-volume="${e(p.name)}" aria-label="Volume: ${e(p.name)}" title="Volume of the other person">`;
    return `<div class="member" data-peer="${e(self ? "self" : p.id)}" data-speaking="${!!(self ? v.talking : p.talking)}"><span class="face">${art("face")}</span><div><strong>${e(self ? s.nick || p.name : p.name)}</strong><small>${e(state)}</small></div>${(self ? v.muted : p.muted) ? icon("mic-off", "Muted speaker") : ""}${loud}</div>`;
  }
  function body() {
    if (!linked())
      return `<div class="stack"><div class="empty">${art("headset")}<p>Voice chat and calls are available once you link a forum account.</p></div><button class="btn primary wide" data-voice="account">${icon("link")}Link an account</button></div>`;
    if (!supported())
      return `<div class="empty">${art("headset")}<p>The browser engine of this device cannot carry sound. Update WebView2 on Windows, the system itself on a Mac, or Android System WebView on a phone. On Linux voice chat is not there on every system: it depends on the build of WebKitGTK.</p></div>`;
    if (v.room) {
      const others = [...v.peers.values()];
      const waiting = v.outgoing && !others.length;
      const linking = !v.conn;
      return `<section class="panel stack voice-room"><span class="eyebrow">${waiting ? "Call" : "Room"}</span>${
        waiting
          ? `<div class="pair-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Calling ${e(v.outgoing.name)}…</div>`
          : `<div class="actions spread"><span class="room-code" aria-label="Room code ${e(v.room)}">${e(v.room)}</span><span class="actions"><button class="icon-btn" data-voice="copy-code" aria-label="Copy the code">${icon("copy")}</button><button class="icon-btn" data-voice="copy-link" aria-label="Copy the invitation">${icon("link")}</button></span></div><p class="voice-note">${linking ? "The connection with the forum broke off, coming back to the room…" : "Send the code to a friend: they enter it in their launcher."}</p>`
      }</section><div class="member-list" aria-live="polite">${memberRow(v.self || {}, true)}${others.map((p) => memberRow(p, false)).join("")}</div>${others.length >= 7 ? '<p class="voice-note">A room holds up to 8 people.</p>' : ""}`;
    }
    const friends = v.friends
      .map((f) => `<div class="member" data-speaking="false"><span class="face">${art("face")}</span><div><strong>${e(f.name)}</strong><small>${f.online ? "Online" : "Offline"}</small></div><button class="btn small${f.online ? " primary" : ""}" data-voice="call" data-name="${e(f.name)}" ${f.online ? "" : "disabled"} aria-label="Call ${e(f.name)}">${icon("phone")}</button></div>`)
      .join("");
    return `<div class="stack"><button class="btn primary wide" data-voice="create">${icon("plus")}Create a room</button>
      <form class="stack voice-form" id="voice-join"><label for="voice-code">Join by a code</label><div class="actions"><input id="voice-code" class="room-input" name="code" required maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123"><button class="btn">Sign in</button></div></form>
      <form class="stack voice-form" id="voice-call"><label for="voice-user">Call a friend</label><div class="actions"><input id="voice-user" name="user" required maxlength="50" autocomplete="off" spellcheck="false" placeholder="Name on the forum"><button class="btn">${icon("phone")}Call</button></div></form>
      ${friends ? `<h3>Friends</h3><div class="member-list">${friends}</div>` : ""}
      <p class="voice-note">Friends are players who accepted your request on the forum or in the launcher. You can call them, and they see that you are online.</p>
      <p class="voice-note">Sound goes straight between launchers, so those who talk see each other’s IP addresses.</p></div>`;
  }
  function foot() {
    if (!linked() || !v.room) return "";
    const mic = v.muted ? "Turn on the microphone" : "Turn off the microphone";
    const sound = v.deaf ? "Sound of the others on" : "Sound of the others off";
    return `<div class="voice-foot"><button class="icon-btn" data-voice="mute" aria-pressed="${v.muted}" aria-label="${mic}" title="${mic}">${icon(v.muted ? "mic-off" : "mic")}</button><button class="icon-btn" data-voice="deaf" aria-pressed="${v.deaf}" aria-label="${sound}" title="${sound}">${icon(v.deaf ? "speaker-off" : "speaker")}</button><button class="btn danger" data-voice="leave">${icon("hangup")}${v.outgoing && !v.peers.size ? "Cancel" : "Sign out"}</button></div>`;
  }
  function render() {
    const box = panel();
    const chip = document.getElementById("voice-chip");
    if (chip) {
      chip.setAttribute("aria-pressed", String(v.open));
      chip.querySelector(".voice-dot").hidden = !v.room;
    }
    tell();
    if (!box) return;
    box.hidden = !v.open;
    if (!v.open) return;
    box.innerHTML = `<div class="voice-head"><h2>${icon("headset")} Voice chat</h2><button class="icon-btn" data-voice="close" aria-label="Close">${icon("close")}</button></div><div class="voice-body">${body()}</div>${foot()}`;
  }
  function renderRing() {
    let card = document.getElementById("incoming-call");
    if (!v.ring) {
      card?.remove();
      return;
    }
    if (!card) {
      card = document.createElement("div");
      card.id = "incoming-call";
      card.className = "incoming";
      card.setAttribute("role", "alertdialog");
      card.setAttribute("aria-label", "Incoming call");
      document.getElementById("toasts").prepend(card);
    }
    card.innerHTML = `<div class="actions">${art("headset")}<div><span class="eyebrow">Incoming call</span><strong class="caller">${e(v.ring.name)}</strong></div></div><div class="actions"><button class="btn primary" data-voice="accept">${icon("phone")}Answer</button><button class="btn danger" data-voice="decline">${icon("hangup")}Decline</button></div>`;
  }

  /* ——— Sound ——— */
  window.voiceTone = (freqs) => tone(freqs, 0.12);
  function tone(freqs, length = 0.18) {
    if (!v.sounds) return;
    try {
      v.ctx ||= new AudioContext();
      let t = v.ctx.currentTime;
      for (const f of freqs) {
        const o = v.ctx.createOscillator(),
          g = v.ctx.createGain();
        o.type = "square";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + length);
        o.connect(g).connect(v.ctx.destination);
        o.start(t);
        o.stop(t + length);
        t += length * 0.9;
      }
    } catch {
      /* Sound is decoration only. */
    }
  }
  let ringTimer = 0;
  function ringing(on) {
    clearInterval(ringTimer);
    if (on) {
      tone([660, 880, 660]);
      ringTimer = setInterval(() => tone([660, 880, 660]), 2200);
    }
  }

  /* ——— Microphone and levels ——— */
  // Calls back with the loudness of a stream ten times a second and returns what stops it.
  // Where the browser engine has no worklets, a timer looks at the wave instead.
  function meter(stream, heard) {
    let stopped = false,
      stop = () => {};
    (async () => {
      v.ctx ||= new AudioContext();
      const ctx = v.ctx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      try {
        v.worklet ||= ctx.audioWorklet.addModule("meter.js");
        await v.worklet;
        if (stopped) return;
        const node = new AudioWorkletNode(ctx, "meter"),
          mute = ctx.createGain();
        mute.gain.value = 0;
        node.port.onmessage = (ev) => stopped || heard(Number(ev.data) || 0);
        source.connect(node).connect(mute).connect(ctx.destination);
        stop = () => [source, node, mute].forEach((x) => x.disconnect());
      } catch {
        const a = ctx.createAnalyser(),
          wave = new Float32Array((a.fftSize = 2048));
        source.connect(a);
        const timer = setInterval(() => {
          a.getFloatTimeDomainData(wave);
          heard(Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length));
        }, 120);
        stop = () => (clearInterval(timer), source.disconnect());
      }
      if (stopped) stop();
    })().catch(() => {});
    return () => {
      stopped = true;
      stop();
    };
  }
  // A voice is heard for a moment longer than it sounds, so words do not flicker.
  function hear(id, loudness) {
    const self = id === "self",
      p = self ? v : v.peers.get(id);
    if (!p || !v.room) return;
    const now = performance.now(),
      quiet = self ? v.muted : p.muted || v.deaf;
    if (!quiet && loudness > (self ? 0.02 : 0.015)) p.spoke = now;
    const on = !quiet && now - (p.spoke || -1000) < 400;
    if (p.talking !== on) {
      p.talking = on;
      const row = document.querySelector(`.member[data-peer="${CSS.escape(id)}"]`);
      if (row) row.dataset.speaking = String(on);
      tell();
    } else if (v.due) tell();
  }
  // How loud each friend is, kept by name for the next conversations.
  let volumes = null;
  const volumeOf = (name) => Math.max(0, Math.min(100, Number((volumes ||= saved("voice-volumes") || {})[name] ?? 100)));
  function setVolume(name, value) {
    volumeOf(name);
    volumes[name] = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    if (volumes[name] === 100) delete volumes[name];
    store("voice-volumes", volumes);
    for (const p of v.peers.values()) if (p.name === name) p.audio.volume = (v.volume * volumeOf(name)) / 100;
    tell();
  }

  /* ——— The game ——— */
  // The mod has no voice of its own: it shows this room and steers it. While a game listens
  // it hears of every change, at most a few times a second.
  function tell(now) {
    if (!v.game || !v.conn) return;
    const time = performance.now();
    if (!now && time - v.toldAt < 400) {
      if (!v.due) setTimeout(() => v.due && tell(), 420);
      v.due = true;
      return;
    }
    v.due = false;
    const state = {
      t: "voice-state",
      room: v.room,
      muted: v.muted,
      deaf: v.deaf,
      outgoing: v.outgoing && !v.peers.size ? v.outgoing.name : "",
      problem: v.problem,
      ...(v.ring ? { ring: { name: v.ring.name, room: v.ring.room } } : {}),
      ...(window.social?.world?.() || {}),
      members: v.room
        ? [
            { name: v.self?.name || s.nick, muted: v.muted, talking: v.talking, you: true, volume: 100 },
            ...[...v.peers.values()].map((p) => ({ name: p.name, muted: p.muted, talking: !!p.talking, you: false, volume: volumeOf(p.name) })),
          ]
        : [],
    };
    const text = JSON.stringify(state);
    if (!now && text === v.told) return;
    Object.assign(v, { told: text, toldAt: time });
    send(state);
  }
  async function steer(m) {
    v.problem = "";
    // Worlds of friends need no microphone; what goes wrong with them is told by themselves.
    if (["share", "unshare", "visit"].includes(m.do)) {
      try {
        await window.social[m.do](m.do === "share" ? m.value : String(m.user || ""));
      } catch (err) {
        v.problem = String(err?.message || err);
      }
      tell(true);
      return;
    }
    try {
      if (!supported()) throw Error("The system engine of this computer cannot send sound");
      switch (m.do) {
        case "create":
          if (!v.room) await enter({ t: "create" });
          break;
        case "join":
          await joinCode(m.room, true);
          break;
        case "leave":
          if (v.room) leaveRoom();
          break;
        case "mute":
          setMuted(!!m.on);
          break;
        case "deaf":
          setDeaf(!!m.on);
          break;
        case "call":
          await call(m.user, true);
          break;
        case "accept":
          await answer();
          break;
        case "decline":
          decline();
          break;
        case "volume":
          setVolume(String(m.user || ""), m.value);
          break;
      }
    } catch (err) {
      v.problem = String(err?.message || err);
    }
    tell(true);
  }
  async function microphone() {
    if (v.stream) return v.stream;
    if (!navigator.mediaDevices?.getUserMedia) throw Error("The microphone is not available in this system");
    try {
      v.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: v.device ? { exact: v.device } : undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch (err) {
      if (err?.name === "OverconstrainedError" && v.device) {
        v.device = "";
        return microphone();
      }
      throw Error(err?.name === "NotAllowedError" ? "Allow the launcher to use the microphone in the settings of the system" : "The microphone could not be turned on");
    }
    v.stream.getAudioTracks().forEach((t) => (t.enabled = !v.muted));
    v.local?.();
    v.local = meter(v.stream, (loudness) => hear("self", loudness));
    return v.stream;
  }
  function releaseMicrophone() {
    v.stream?.getTracks().forEach((t) => t.stop());
    v.stream = null;
    v.local?.();
    v.local = null;
    v.talking = false;
  }

  /* ——— Signaling ——— */
  async function connect() {
    if (v.conn) return;
    v.ready ||= (async () => {
      const r = await invoke("forum", { method: "POST", path: "/api/launcher/voice/open", data: { kind: "launcher" } });
      if (!/^[0-9a-f]{64}$/.test(r?.conn || "")) throw Error("Voice chat is not available for now");
      v.conn = r.conn;
      v.after = 0;
      v.outbox = [];
      v.retry = 0;
      receive({ t: "hello", self: r.self, friends: r.friends, social: r.social });
      poll(r.conn);
    })().finally(() => (v.ready = null));
    return v.ready;
  }
  async function poll(conn) {
    while (v.conn === conn) {
      let r;
      try {
        r = await invoke("forum", { method: "GET", path: `/api/launcher/voice/poll?conn=${conn}&after=${v.after}` });
      } catch {
        return closed(conn);
      }
      for (const m of r?.events || []) {
        if (v.conn !== conn) return;
        if (!(m.seq > v.after)) continue;
        v.after = m.seq;
        receive(m);
      }
    }
  }
  // hangUp closes the connection on the forum too, so friends see us leave at once.
  function hangUp() {
    const conn = v.conn;
    v.conn = "";
    v.game = false;
    v.outbox = [];
    if (conn) invoke("forum", { method: "POST", path: "/api/launcher/voice/close", data: { conn } }).catch(() => {});
  }
  function closed(conn) {
    if (!conn || conn !== v.conn) return;
    hangUp();
    const room = v.room;
    dropPeers();
    if (!room) v.peer = "";
    reconnect(room);
    render();
  }
  // Reconnect and return to the same room; the other members see a rejoin. After a
  // forum restart the first launcher back recreates the room under its code. Friends and
  // their invitations live on this line, so it is tried for as long as the launcher is
  // open. The pause is the system's: a covered window's own timers run once a minute.
  function reconnect(room) {
    const turn = ++v.turn;
    if (!v.want || !linked()) {
      if (room) leaveRoom(false);
      return;
    }
    // All launchers lose the line at once when the forum is updated: they come back apart. The
    // way into friends' worlds hangs on it, so only a long silence makes the tries rare.
    const wait = Math.min(room || v.retry < 12 ? 10000 : 60000, 1000 * 2 ** Math.min(6, v.retry++)) * (0.6 + Math.random() * 0.8);
    pause(wait).then(async () => {
      if (turn !== v.turn || !v.want || v.conn) return;
      try {
        await connect();
        if (room && v.room === room) send({ t: "join", room, rejoin: true });
      } catch {
        reconnect(v.room);
      }
    });
  }
  // The network is back or the player looks at the launcher: no reason to wait any longer.
  function hurry() {
    if (!v.want || v.conn || v.ready || !linked()) return;
    v.retry = 0;
    const room = v.room;
    v.turn++;
    connect().then(
      () => room && v.room === room && send({ t: "join", room, rejoin: true }),
      () => reconnect(v.room),
    );
  }
  function receive(m) {
    if (!m || typeof m !== "object") return;
    // Statuses, games and invitations are the friends panel's business.
    window.social?.receive(m);
    switch (m.t) {
      case "quest":
        // A step of a quest of the day: taken here, on the site or in the game.
        quests.told(m);
        return;
      case "game":
        // The game opened or closed: from now on it is told about the room, or no longer.
        v.game = !!m.on;
        tell(true);
        return;
      case "place":
        window.social?.place(m.kind);
        return;
      case "voice":
        steer(m);
        return;
      case "hello":
        v.self = m.self;
        v.friends = Array.isArray(m.friends) ? m.friends : [];
        break;
      case "friends":
        v.friends = Array.isArray(m.friends) ? m.friends : [];
        break;
      case "joined":
        v.room = m.room;
        v.peer = m.peer;
        dropPeers();
        for (const p of m.peers || []) addPeer(p, true);
        v.problem = "";
        break;
      case "peer-join":
        addPeer(m.peer, false);
        if (v.outgoing) {
          v.outgoing = null;
          clearTimeout(v.outgoingTimer);
        }
        tone([523, 784], 0.12);
        break;
      case "peer-leave":
        dropPeer(m.peer);
        tone([523, 392], 0.12);
        break;
      case "signal":
        signal(m.from, m.data).catch(() => {});
        return;
      case "state": {
        const p = v.peers.get(m.peer);
        if (p) p.muted = !!m.muted;
        break;
      }
      case "ring":
        // Without a way to carry sound the call is left to the player's other devices.
        if (!supported()) return;
        if (v.room || !v.calls) {
          send({ t: "decline", room: m.room, busy: true });
          return;
        }
        v.ring = { room: m.room, name: m.from?.name || "Player" };
        renderRing();
        ringing(true);
        tell(true);
        toast(`${v.ring.name} is calling`);
        return;
      case "ring-cancel":
        if (v.ring?.room === m.room) {
          v.ring = null;
          ringing(false);
          renderRing();
          tell(true);
        }
        return;
      case "declined":
        if (v.outgoing) {
          v.problem = m.busy ? `${v.outgoing.name} is talking now` : "The call was declined";
          toast(v.problem, true);
          leaveRoom();
        }
        return;
      case "error":
        // Invitations and worlds are no trouble of the voice.
        if (m.code === "invite") return void toast(m.message, !m.soon);
        v.problem = m.message || "Voice chat error";
        toast(v.problem, true);
        if (m.code === "call" && v.outgoing) return leaveRoom(false);
        if (m.code === "room" && !v.peers.size) {
          v.room = "";
          if (!v.outgoing) releaseMicrophone();
        }
        break;
      case "pong":
        return;
      default:
        return;
    }
    render();
  }

  /* ——— Peers ——— */
  function addPeer(info, offer) {
    if (!info?.id || v.peers.has(info.id) || info.id === v.peer) return;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const audio = new Audio();
    audio.autoplay = true;
    audio.volume = (v.volume * volumeOf(info.name)) / 100;
    audio.muted = v.deaf;
    const p = { id: info.id, name: info.name || "Player", muted: !!info.muted, pc, audio, pending: [], meter: null, link: "new" };
    v.peers.set(info.id, p);
    for (const track of v.stream?.getAudioTracks() || []) pc.addTrack(track, v.stream);
    pc.onicecandidate = (ev) => {
      if (ev.candidate) send({ t: "signal", to: p.id, data: { candidate: ev.candidate.toJSON() } });
    };
    pc.ontrack = (ev) => {
      audio.srcObject = ev.streams[0];
      audio.play().catch(() => {});
      p.meter?.();
      p.meter = meter(ev.streams[0], (loudness) => hear(p.id, loudness));
    };
    pc.onconnectionstatechange = () => {
      p.link = pc.connectionState;
      const row = document.querySelector(`.member[data-peer="${CSS.escape(p.id)}"] small`);
      if (row) row.textContent = p.muted ? "The microphone is off" : p.link === "failed" ? "No direct connection" : p.link === "connected" ? "Joining the talk" : "Connecting…";
    };
    if (offer)
      (async () => {
        await pc.setLocalDescription(await pc.createOffer());
        send({ t: "signal", to: p.id, data: { sdp: pc.localDescription.toJSON() } });
      })().catch(() => {});
  }
  async function signal(from, data) {
    const p = v.peers.get(from);
    if (!p || !data) return;
    const pc = p.pc;
    if (data.sdp) {
      await pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === "offer") {
        await pc.setLocalDescription(await pc.createAnswer());
        send({ t: "signal", to: from, data: { sdp: pc.localDescription.toJSON() } });
      }
      for (const c of p.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } else if (data.candidate) {
      if (!pc.remoteDescription) p.pending.push(data.candidate);
      else await pc.addIceCandidate(data.candidate).catch(() => {});
    }
  }
  function dropPeer(id) {
    const p = v.peers.get(id);
    if (!p) return;
    p.pc.close();
    p.meter?.();
    p.audio.srcObject = null;
    v.peers.delete(id);
  }
  function dropPeers() {
    for (const id of [...v.peers.keys()]) dropPeer(id);
  }

  /* ——— Actions ——— */
  async function enter(message, outgoing = null) {
    if (!linked() || !supported()) {
      v.open = true;
      return render();
    }
    await microphone();
    v.want = true;
    await connect();
    if (v.room) leaveRoom(true, true);
    v.outgoing = outgoing;
    send(message);
  }
  function leaveRoom(notify = true, keepMic = false) {
    if (notify && v.room) send({ t: "leave" });
    dropPeers();
    v.room = "";
    v.peer = "";
    v.outgoing = null;
    clearTimeout(v.outgoingTimer);
    if (!keepMic) releaseMicrophone();
    // The connection stays for friends: presence, games and invitations.
    v.want = linked();
    if (!v.want && !keepMic) hangUp();
    render();
  }
  // From the game the panel stays as it is: the player looks at the game, not at the launcher.
  async function call(name, quiet = false) {
    name = String(name || "").trim();
    if (!name || name.length > 50) throw Error("Enter the name of your friend on the forum");
    v.open ||= !quiet;
    await enter({ t: "call", user: name }, { name });
    clearTimeout(v.outgoingTimer);
    v.outgoingTimer = setTimeout(() => {
      if (v.outgoing && !v.peers.size) {
        v.problem = `${name} does not answer`;
        toast(v.problem, true);
        leaveRoom();
      }
    }, 45000);
    render();
  }
  async function joinCode(code, quiet = false) {
    code = normalize(code);
    if (!roomPattern.test(code)) throw Error("A room code is 6 Latin letters and digits");
    v.open ||= !quiet;
    render();
    await enter({ t: "join", room: code });
  }
  function setMuted(on) {
    v.muted = on;
    v.stream?.getAudioTracks().forEach((t) => (t.enabled = !on));
    send({ t: "state", muted: on });
    render();
  }
  function setDeaf(on) {
    v.deaf = on;
    for (const p of v.peers.values()) p.audio.muted = on;
    render();
  }
  async function answer(open = false) {
    const room = v.ring?.room;
    v.ring = null;
    ringing(false);
    renderRing();
    if (room) await joinCode(room, !open);
  }
  function decline() {
    if (v.ring) send({ t: "decline", room: v.ring.room });
    v.ring = null;
    ringing(false);
    renderRing();
    tell(true);
  }
  async function act(b) {
    switch (b.dataset.voice) {
      case "close":
        v.open = false;
        return render();
      case "account":
        v.open = false;
        render();
        return navigate("account");
      case "create":
        return enter({ t: "create" });
      case "copy-code":
        await navigator.clipboard.writeText(v.room);
        return toast("The room code is copied");
      case "copy-link":
        await navigator.clipboard.writeText(`Join the voice chat of Forum Launcher: forumcraft://voice/${v.room} (code ${v.room})`);
        return toast("The invitation is copied");
      case "call":
        return call(b.dataset.name);
      case "mute":
        return setMuted(!v.muted);
      case "deaf":
        return setDeaf(!v.deaf);
      case "leave":
        return leaveRoom();
      case "accept":
        return answer(true);
      case "decline":
        return decline();
    }
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-voice]");
    if (b) act(b).catch(failure);
  });
  document.addEventListener("input", (ev) => {
    const slider = ev.target.closest?.("[data-voice-volume]");
    if (slider) setVolume(slider.dataset.voiceVolume, slider.value);
  });
  document.addEventListener("submit", (ev) => {
    const f = ev.target;
    if (f.id === "voice-join") joinCode(new FormData(f).get("code")).catch(failure);
    else if (f.id === "voice-call") call(new FormData(f).get("user")).catch(failure);
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && v.open && !document.querySelector("dialog[open]")) {
      v.open = false;
      render();
    }
  });

  window.addEventListener("online", hurry);
  document.addEventListener("visibilitychange", () => document.hidden || hurry());

  window.voice = {
    toggle() {
      v.open = !v.open;
      render();
      if (v.open) panel().querySelector("button, input")?.focus();
    },
    open(mode) {
      v.open = true;
      render();
      if (mode === "invite" && linked() && !v.room) enter({ t: "create" }).catch(failure);
    },
    leave() {
      leaveRoom();
      v.want = false;
      v.turn++;
      hangUp();
      v.ring = null;
      renderRing();
    },
    joinCode: (code) => joinCode(code).catch(failure),
    // A signed-in launcher stays in touch with friends: presence, invitations and,
    // when calls are on, incoming calls.
    presence() {
      v.asked = true;
      if (!linked() || v.conn || v.ready) return;
      v.want = true;
      hurry();
    },
    async listDevices(select) {
      if (!select || !navigator.mediaDevices?.enumerateDevices) return;
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default");
      select.innerHTML =
        `<option value="">The system’s own</option>` +
        devices.map((d, i) => `<option value="${e(d.deviceId)}"${d.deviceId === v.device ? " selected" : ""}>${e(d.label || `Microphone ${i + 1}`)}</option>`).join("");
    },
    async setDevice(id) {
      v.device = id || "";
      localStorage.setItem("mic-device", v.device);
      if (!v.stream) return;
      // Swap the track in place so the call continues without renegotiation.
      const old = v.stream;
      v.stream = null;
      const fresh = await microphone();
      const track = fresh.getAudioTracks()[0];
      for (const p of v.peers.values()) for (const sender of p.pc.getSenders()) if (sender.track?.kind === "audio") await sender.replaceTrack(track);
      old.getTracks().forEach((t) => t.stop());
    },
    applySettings(settings) {
      v.volume = Math.max(0, Math.min(1, Number(settings.volume ?? 100) / 100));
      v.sounds = settings.sounds !== false;
      v.calls = settings.calls !== false;
      for (const p of v.peers.values()) p.audio.volume = (v.volume * volumeOf(p.name)) / 100;
      if (v.asked) window.voice.presence();
    },
    connected: () => !!v.conn,
    // Whether the game that is open has Forum Client in it and listens.
    playing: () => !!v.conn && v.game,
    send(m) {
      send(m);
    },
    // The world of the player has changed: the game that listens hears of it.
    tell: (now) => tell(now),
  };
})();
