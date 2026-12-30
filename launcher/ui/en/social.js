// Made of ../social.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
// Friends in Forum Launcher: statuses, who plays what, getting into a friend's game,
// chats with friends and the forum helper. Presence and invitations travel through
// the forum hub that voice.js keeps open; lists and chats are launcher API calls.
// The launcher also tells the forum what the player does in the game, read from the
// game's log, so friends see it in their dock and on the site.
(() => {
  const emptyTop = () => ({ mode: "time", scope: "friends", period: "week", data: null, key: "", at: 0, xp: null, xpKey: "", xpAt: 0 });
  const emptyClub = () => ({ member: false, members: 0, unread: 0, latest: "", messages: [] });
  const f = {
    open: false,
    tab: "friends",
    friends: [],
    faces: new Map(),
    requests: [],
    me: { status: "online", join: "friends", activity: true, invite: "" },
    loaded: 0,
    loading: null,
    chats: [],
    unread: 0,
    chat: null,
    messages: [],
    chatTimer: 0,
    helper: [],
    // The «Уведомления» channel: posts of the forum team.
    news: [],
    newsUnread: 0,
    newsLatest: "",
    invites: new Map(),
    asks: new Set(), // whose requests stand on the screen as cards
    // «way» is the server the game went to last, «went» the moment it did.
    game: { running: false, profile: null, last: null, timer: 0, way: null, went: 0 },
    // Worlds through the forum: the port of the world the game opened to the network,
    // that world once it is open for friends, and a friend's world this player is in.
    // «opens» tells that the game itself can open its world when it is asked.
    lan: 0,
    opens: false,
    opening: null,
    // The room of a world that the broken line has closed: it opens again under the same link.
    shut: "",
    reopened: [],
    // The way into a friend's world that the game has asked for, until it knows the port.
    visit: null,
    // The player's own profile while a friend's game takes its place.
    chosen: "",
    own: "",
    // Friends asked from this window to let the player in, with the moment that is over.
    asked: new Map(),
    offered: 0,
    world: null,
    guest: null,
    // «Игроки рядом»: launchers heard on the local network or, on Android, over Bluetooth,
    // what keeps a phone from hearing more, and what this launcher says.
    nearby: { on: localStorage.getItem("fl-nearby") === "1", list: [], radio: "", said: "", since: Date.now() },
    // The boards: time in the game through the launcher (/api/launcher/top) and
    // experience of the achievements (/api/launcher/achievements/top).
    top: emptyTop(),
    // The club of Premium and Elite: a closed chat among the chats (/api/launcher/club).
    club: emptyClub(),
    // A player's card with the level and achievements, over the open tab.
    card: null,
  };
  const TIER_ICONS = { easy: "check", medium: "star", hard: "gem", legendary: "trophy" };
  const tierName = (t) => (t === "elite" ? "Elite" : "Premium");
  // The button of an author beside a nick (author-mark.css); the site counts them from one.
  const BUTTONS = [["oak", "oak"], ["copper", "copper"], ["iron", "iron"], ["gold", "gold"], ["diamond", "diamond"], ["nether", "netherite"]];
  const authorSign = (n) => {
    const b = BUTTONS[Number(n) - 1];
    return b ? `<i class="author-mark is-${b[0]}" role="img" aria-label="Author: ${b[1]} button" title="Author: ${b[1]} button"></i>` : "";
  };
  const STATUSES = [
    ["online", "Online"],
    ["dnd", "Do not disturb"],
    ["invisible", "Invisible"],
  ];
  const JOINS = [
    ["friends", "Friends only"],
    ["all", "Everyone with an invitation link"],
    ["none", "Nobody, only by invitation"],
  ];
  const panel = () => document.getElementById("social");
  const linked = () => !!s.user;
  const api = (method, path, data) => invoke("forum", { method, path, data });
  // The game covers this window, and the system then wakes its timers once a minute.
  const pause = (ms) => invoke("pause", { ms }).catch(() => new Promise((done) => setTimeout(done, ms)));
  const byId = (id) => f.friends.find((x) => x.id === Number(id));
  const byName = (name) => f.friends.find((x) => x.name.toLowerCase() === String(name || "").toLowerCase());

  /* ——— What friends do ——— */
  const LOADERS = { fabric: "Fabric", forge: "Forge", neoforge: "NeoForge", quilt: "Quilt" };
  function doing(fr) {
    const a = fr.activity;
    if (a) {
      const what = a.kind === "server" ? `On the server ${a.server || a.address || ""}`.trim() : a.kind === "guest" ? (!a.host && a.title) || a.label || "In a friend’s world" : a.label || "In the game";
      // Where the forum does not name the host, the title is the world of a friend.
      const extra = ((a.kind !== "guest" || a.host) && a.title) || [a.game, LOADERS[String(a.loader || "").toLowerCase()]].filter(Boolean).join(" ");
      return extra ? `${what} · ${extra}` : what;
    }
    if (!fr.online) return "Offline";
    if (fr.status === "dnd") return "Do not disturb";
    return fr.playing ? "In the game" : "Online";
  }
  const state = (fr) => (!fr.online ? "off" : fr.activity ? "game" : fr.status === "dnd" ? "dnd" : "on");
  function face(fr, size = 34) {
    const src = safeImage(f.faces.get(fr.id) || "");
    return `<span class="face friend-face" data-state="${state(fr)}">${src ? `<img alt="" src="${src}" width="${size}" height="${size}" loading="lazy">` : art("face")}<i aria-hidden="true"></i></span>`;
  }
  // The game the player is in, as a friend may come to it.
  const mine = () => f.game.running && f.game.last && (f.game.last.kind === "server" || f.game.last.kind === "host");
  // The player is in this friend's world now.
  const inside = (fr) => f.game.running && f.game.last?.kind === "guest" && !!f.guest && f.guest.host.toLowerCase() === fr.name.toLowerCase();
  // Whose world a friend is in, by what the forum or the friend's launcher says.
  const hostOf = (fr) => (fr.activity?.kind === "guest" ? fr.activity.host || String(fr.activity.title || "").replace(/^(?:Мир|World of|The world of) /, "") : "");
  // Who is in the player's own world: those who came through the forum, and friends who came straight over
  // the home network.
  function guests() {
    const came = f.world?.guests || [];
    const near = f.world || f.lan ? f.friends.filter((fr) => s.user && hostOf(fr) === s.user && !came.some((x) => x.toLowerCase() === fr.name.toLowerCase())) : [];
    return [...came, ...near.map((fr) => fr.name)];
  }
  // The two are in one world, the friend's or the player's own: there is nowhere to call or to go.
  const together = (fr) => inside(fr) || guests().some((x) => x.toLowerCase() === fr.name.toLowerCase());

  /* ——— Rendering ——— */
  function friendRow(fr) {
    const name = e(fr.name);
    const here = together(fr);
    let first = "";
    if (here) first = "";
    else if (fr.join === "join") first = `<button class="btn small primary" data-social="join" data-id="${fr.id}" aria-label="Join the game of ${name}">${icon("play")}Join</button>`;
    else if (fr.join === "ask") first = `<button class="btn small" data-social="ask" data-id="${fr.id}" aria-label="Ask ${name} to let you into the game">Ask</button>`;
    else if (mine() && fr.online && fr.status !== "dnd") first = `<button class="btn small" data-social="invite" data-id="${fr.id}" aria-label="Call ${name} to your game">Call</button>`;
    const call = fr.online && fr.status !== "dnd" ? `<button class="icon-btn" data-voice="call" data-name="${name}" aria-label="Call ${name}" title="Call">${icon("phone")}</button>` : "";
    return `<div class="member friend-row${fr.online && fr.activity ? " is-game" : ""}" data-friend="${fr.id}">${face(fr)}<div><strong>${name}${authorSign(fr.author)}</strong><small>${here ? "You are playing together" : e(doing(fr))}</small>${fr.invited && !here ? `<em class="friend-pass">${icon("star")}${fr.join === "join" ? "You are invited" : "You will be let in as soon as the world opens"}</em>` : ""}</div><div class="friend-acts">${first}<button class="icon-btn" data-social="chat" data-name="${name}" aria-label="Write to ${name}" title="Write">${icon("message-circle")}</button>${call}<button class="icon-btn" data-social="card" data-id="${fr.id}" data-name="${name}" aria-label="Level and achievements of ${name}" title="Level and achievements">${icon("trophy")}</button></div></div>`;
  }
  // The player's own world: a way to open it for friends, its link and who came in.
  function worldBody() {
    const here = guests();
    if (f.world) {
      const who = here.length ? `<small>In a world: ${here.map(e).join(", ")}</small>` : `<small>${f.me.join === "none" ? "Friends will ask, and you decide who to let in" : "Friends will see the world in the dock and join with one button"}</small>`;
      return `<div class="world-card is-open">${icon("globe")}<div><strong>Your world is open to friends</strong>${who}</div><div class="friend-acts"><button class="btn small" data-social="world-copy" title="Copy the link to the world">${icon("link")}Link</button><button class="btn small ghost" data-social="world-close">Close</button></div></div>`;
    }
    if (f.lan) return `<div class="world-card">${icon("globe")}<div><strong>The world is open to LAN</strong><small>Call friends through the forum, no ports need to be opened</small></div><div class="friend-acts"><button class="btn small primary" data-social="world-open">${icon("users")}Call friends</button></div></div>`;
    if (alone())
      return `<div class="world-card">${icon("lock")}<div><strong>Your world is closed to friends</strong><small>${f.opens ? "Open it, and friends will join from any network" : "In the game: Esc → “Open to LAN”, and friends can join"}</small></div>${f.opens ? `<div class="friend-acts"><button class="btn small primary" data-social="world-open">${icon("users")}Open</button></div>` : ""}</div>`;
    return "";
  }
  // The player is in a world of their own that nobody can come into yet.
  const alone = () => f.game.running && f.game.last?.kind === "single" && !f.world;
  // What keeps a phone from finding players over Bluetooth (BluetoothNeighbours.kt), and
  // the button that mends it.
  const RADIO = {
    blocked: ["Without the “Nearby devices” permission Android does not let the launcher reach neighbors, neither over the network nor over Bluetooth.", "Allow"],
    denied: ["Allow “Nearby devices” to find players over Bluetooth too.", "Allow"],
    "place-denied": ["Before Android 12 a Bluetooth search needs the “Location” permission. The launcher does not learn where you are.", "Allow"],
    "place-off": ["Before Android 12 a Bluetooth search works only with location switched on. The launcher does not learn where you are.", "Turn on"],
    off: ["Bluetooth is off, so we are searching only in your network.", "Turn on"],
    mute: ["This phone hears others over Bluetooth but is not seen by them itself. In one network you are seen as usual."],
  };
  // Players in the same network, on Android also those near the phone: a world opened in
  // the network is joined directly, anyone may be asked to be a friend.
  function nearbyBody() {
    const n = f.nearby;
    const phone = s.os === "android";
    if (!n.on)
      return `<h3 class="social-h">Players nearby</h3><div class="near-off">${icon("wifi")}<p>${phone ? "Players in one network with you or near you over Bluetooth find each other at once. Android will ask about “Nearby devices”, and before version 12 about “Location”. The launcher does not learn where you are." : "Players in one network with you, at home or in a computer club, find each other at once and join worlds without the internet."}</p><button class="btn small" data-social="nearby-on">${icon("search")}Find players nearby</button></div>`;
    const [why, mend] = RADIO[n.radio] || [];
    const radio = why ? `<div class="near-off">${icon("bluetooth")}<p>${why}</p>${mend ? `<button class="btn small" data-social="nearby-allow">${mend}</button>` : ""}</div>` : "";
    const rows = n.list
      .map((x, i) => {
        const w = x.world;
        const friend = byName(x.name);
        const far = x.via === "bluetooth";
        const here = together(x);
        const what = (far ? icon("bluetooth", "Over Bluetooth") : "") + (here ? "You are playing together" : w ? `The world is open${w.title ? ` · ${e(w.title)}` : ""}${w.game ? ` · ${e(w.game)}` : ""}` : x.status === "dnd" ? "Do not disturb" : x.play ? "In the game" : "In the launcher");
        let act = "";
        if (here) act = "";
        else if (w) act = `<button class="btn small primary" data-social="near-join" data-i="${i}" title="${far ? "Join through the forum" : "Join directly over the network"}">${icon("play")}Join</button>`;
        else if (!friend && x.name !== s.user) act = `<button class="btn small" data-social="near-add" data-i="${i}" title="Send a friend request">${icon("user-plus")}Be friends</button>`;
        return `<div class="member friend-row near-row">${face({ id: friend?.id || 0, online: true, activity: w ? {} : null, status: x.status })}<div><strong>${e(x.name)}${friend ? ' <em class="near-tag">A friend</em>' : ""}</strong><small>${what}${x.nick && x.nick !== x.name ? ` · name ${e(x.nick)}` : ""}</small></div><div class="friend-acts">${act}</div></div>`;
      })
      .join("");
    return `<h3 class="social-h">Players nearby<span>${n.list.length || ""}</span></h3>${radio}${rows ? `<div class="member-list">${rows}</div>` : `<p class="voice-note near-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Looking for players in your network${n.radio === "on" || n.radio === "mute" ? " and nearby over Bluetooth" : ""}. Ask your friend to press “Find players nearby” too.</p>${Date.now() - n.since > 20000 ? `<p class="voice-note">Nobody is heard? ${phone ? "" : "If Windows asked about network access, allow Forum Launcher in private networks. "}In guest Wi-Fi devices often do not see each other; open the world through the forum then.</p>` : ""}`}<button class="btn small ghost near-stop" data-social="nearby-off">Stop searching</button>`;
  }
  // What this launcher tells the network: nothing while invisible or signed out.
  function nearbySay() {
    const n = f.nearby;
    if (!n.on) return;
    const p = f.game.profile || {};
    const me =
      linked() && f.me.status !== "invisible"
        ? { fl: 1, name: s.user, nick: s.nick || "", status: f.me.status, play: !!f.game.running, world: f.lan ? { port: f.lan, game: p.game || "", loader: p.loader || "", title: "", room: f.world?.room || "", resource: Number(p.resource) || 0 } : null }
        : null;
    const said = JSON.stringify(me);
    if (said === n.said) return;
    n.said = said;
    invoke("nearby_set", { on: true, me })
      .then((a) => {
        n.list = a.list;
        // The phone may have said more while the answer was on its way.
        n.radio = a.radio || n.radio;
      })
      .catch(() => {});
  }
  async function nearbySwitch(on) {
    const n = f.nearby;
    n.on = on;
    n.since = Date.now();
    n.said = "";
    localStorage.setItem("fl-nearby", on ? "1" : "0");
    if (!on) {
      n.list = [];
      n.radio = "";
      await invoke("nearby_set", { on: false, me: null });
    } else {
      nearbySay();
      // The hint for a network where nobody is heard.
      setTimeout(() => f.open && f.nearby.on && !f.nearby.list.length && render(), 21000);
    }
    render();
    if (on) await invoke("nearby_allow");
  }
  /* What the player has asked for and only waits for something else first: for the game that is
     open to close, or for the friend's modpack to be installed. Then the launcher goes on by itself. */
  function wish(kind, minutes, go, resource = 0) {
    f.wish = { kind, go, resource, until: Date.now() + minutes * 60000 };
  }
  async function granted(kind) {
    const w = f.wish;
    if (w?.kind !== kind || (w.resource && !s.profiles.some((p) => Number(p.resource) === w.resource))) return;
    f.wish = null;
    // A game leaves the list of open ones a moment after it has said that it closes.
    for (let i = 0; i < 40 && (s.busy || s.games.length); i++) await new Promise((r) => setTimeout(r, 250));
    if (Date.now() > w.until || s.busy || s.games.length || !linked()) return;
    await w.go().catch(failure);
  }
  // The launcher opens a friend's world in a game it starts itself.
  function free() {
    if (s.busy) throw Error("Wait until the current installation or launch ends");
    if (s.games.length) throw Error("Close Minecraft first: the launcher will open it right in your friend’s world");
  }
  async function nearbyJoin(x, fresh = false) {
    const w = x?.world;
    if (!w) return;
    const act = { game: w.game, loader: w.loader, resource: Number(w.resource) || 0, title: w.title };
    // Bluetooth only finds the player: the world is reached through the forum.
    if (x.via === "bluetooth") {
      if (w.room) return enterWorld(w.room, act, x.name);
      throw Error(`A world cannot be joined over Bluetooth: connect to the same Wi-Fi as ${x.name} or switch on a hotspot on one of the phones`);
    }
    // A firewall on the friend's computer turns a direct join away: then the world is
    // reached through the forum, when the friend opened it there.
    if (!(await invoke("nearby_probe", { address: x.address, port: Number(w.port) }))) {
      if (w.room) {
        toast(`${x.name} cannot be reached directly over the network, joining through the forum`);
        return enterWorld(w.room, act, x.name);
      }
      throw Error(`${x.name} cannot be reached directly over the network. Let ${x.name} press “Call” by their world, and you will join through the forum. If the world is open on a computer, allowing Java in the Windows firewall helps too`);
    }
    // The mods of a world are known to the forum alone, when the world is open there too.
    const told = w.room && linked() ? await api("POST", "/api/launcher/relay/join", { room: w.room, host: x.name, peek: "1" }).catch(() => ({})) : {};
    const at = { ...told, ...act };
    // It is a friend's world here too: for the friends of the player, and in the game itself.
    const guest = { host: x.name, room: w.room || "", title: w.title || "", address: `${x.address}:${Number(w.port)}`, near: x.id, known: at, started: !f.game.running };
    if (f.game.running) return goThere({ ...at, kind: "server", address: guest.address, guest, again: () => nearbyJoin(x) }, x.name);
    free();
    if (!(await readyProfile(at, x.name, () => nearbyJoin(x, true), fresh))) return;
    f.guest = guest;
    await playThere({ id: 0, title: `World of ${x.name}`, host: x.address, port: Number(w.port), edition: "java", once: true, visit: { near: x.id, link: w.room || "", name: x.name } }, `Joining the world of ${x.name} over the local network`).finally(leaveWorld);
  }
  // Who plays the most through the launcher: among friends or everyone, this week or
  // for all time; the player's own place and the modpacks people play now.
  function topBody() {
    const t = f.top;
    const seg = (name, value, label) => `<button type="button" class="seg" data-social="top-${name}" data-value="${value}" aria-pressed="${t[name] === value}">${label}</button>`;
    const mode = `<div class="status-seg top-seg top-mode" role="group" aria-label="What the ranking is by">${seg("mode", "time", `${icon("history")}Time in the game`)}${seg("mode", "xp", `${icon("trophy")}XP and levels`)}</div>`;
    if (t.mode === "xp") return mode + xpBody(seg);
    const head = `${mode}<div class="top-switch"><div class="status-seg top-seg" role="group" aria-label="Whose ranking">${seg("scope", "friends", "Friends")}${seg("scope", "all", "All players")}</div><div class="status-seg top-seg" role="group" aria-label="For what time">${seg("period", "week", "Week")}${seg("period", "all", "All time")}</div></div>`;
    const d = t.data;
    if (!d) return `${head}<p class="voice-note near-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Counting hours…</p>`;
    const when = t.period === "week" ? "this week" : "all time";
    const mine = d.mine?.played
      ? `<div class="top-mine">${icon("trophy")}<div><strong>${d.mine.place ? `Place ${count(d.mine.place)}` : "You are not in this ranking"}</strong><small>You played ${when}: ${e(d.mine.time || "0 min")} · ${e(d.mine.total || "0 min")} in all</small></div></div>`
      : `<p class="voice-note">Time counts while the game is open, even in the menu. Guests take part under a random number. Once you sign in, the time goes to your profile.</p>`;
    const players = (d.players || [])
      .slice(0, 30)
      .map((p) => {
        const fav = p.pack?.title || p.server?.title || "";
        const tag = p.guest ? "div" : "button";
        const card = p.guest ? "" : `data-social="card" data-id="${Number(p.id)}" data-name="${e(p.username)}" title="Profile and achievements"`;
        return `<${tag} class="member top-row top-place${!p.guest && p.username === s.user ? " is-me" : ""}" ${card}><span class="top-rank${p.rank <= 3 ? " r" + p.rank : ""}">${p.rank}</span><div><strong>${e(p.username)}${authorSign(p.author)}</strong><small>${e(p.time)}${fav ? ` · ${e(fav)}` : ""}</small><i class="top-bar" aria-hidden="true" data-css="width:${Math.max(2, Math.min(100, Number(p.share) || 0))}%"></i></div>${p.guest ? "" : icon("chevron")}</${tag}>`;
      })
      .join("");
    const packs = (d.packs || [])
      .slice(0, 5)
      .map((p) => `<button class="member top-row top-place" data-social="top-pack" data-id="${Number(p.id)}"><span class="top-rank">${p.rank}</span><div><strong>${e(p.title)}</strong><small>${e(p.hours)} in the launcher${p.now ? ` · <b class="client-play is-live"><i aria-hidden="true"></i>${count(p.now)} now</b>` : ""}</small></div>${icon("chevron")}</button>`)
      .join("");
    const empty = t.scope === "friends" ? "Friends have not played through the launcher yet " + when + ". Call them to your world!" : "Nobody has played yet " + when + ".";
    return `${head}${mine}<h3 class="social-h">Players${d.live ? `<span class="top-live">${count(d.live)} in the game now</span>` : ""}</h3>${players ? `<div class="member-list">${players}</div>` : `<p class="voice-note">${empty}</p>`}${packs ? `<h3 class="social-h">Modpacks people play</h3><div class="member-list">${packs}</div>` : ""}<button class="btn small ghost near-stop" data-social="site" data-path="/launcher/top/">${icon("external")}The full ranking on the site</button><button class="btn small ghost near-stop" data-social="site" data-path="/partners/top/">${icon("play")}Authors of clips: most watched</button>`;
  }
  // The board of experience: levels of players or friends, a row opens the card.
  function xpBody(seg) {
    const t = f.top;
    const head = `<div class="top-switch"><div class="status-seg top-seg" role="group" aria-label="Whose ranking">${seg("scope", "friends", "Friends")}${seg("scope", "all", "All players")}</div></div>`;
    if (!t.xp) return `${head}<p class="voice-note near-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Counting XP…</p>`;
    const rows = (t.xp.items || [])
      .slice(0, 30)
      .map(
        (p) =>
          `<button class="member top-row top-place${p.me ? " is-me" : ""}" data-social="card" data-id="${Number(p.id)}" data-name="${e(p.username)}" title="Profile and achievements"><span class="top-rank${p.place <= 3 ? " r" + p.place : ""}">${Number(p.place)}</span><div><strong>${e(p.username)}${authorSign(p.author)}${p.tier ? `<i class="tier-dot is-${e(p.tier)}" title="${tierName(p.tier)}"></i>` : ""}</strong><small>Level ${Number(p.level)} · ${count(p.xp)} XP</small></div>${icon("chevron")}</button>`,
      )
      .join("");
    const lv = s.account?.level;
    const mine = lv?.level
      ? `<div class="top-mine">${icon("trophy")}<div><strong>You are at level ${Number(lv.level)}</strong><small>${count(lv.xp)} XP · ${count(lv.left)} more to level ${Number(lv.next)}</small></div></div>`
      : `<p class="voice-note">XP comes from achievements: playing through the launcher, publications, friends, the Wardrobe and servers.</p>`;
    return `${head}${mine}<h3 class="social-h">By XP</h3>${rows ? `<div class="member-list">${rows}</div>` : `<p class="voice-note">${t.scope === "friends" ? "Your friends have no XP yet. Call them to play!" : "Nobody has XP yet."}</p>`}<button class="btn small ghost near-stop" data-social="site" data-path="/achievements/">${icon("external")}All achievements on the site</button>`;
  }
  async function xpLoad(force = false) {
    const t = f.top;
    const key = t.scope;
    if (!force && t.xp && t.xpKey === key && Date.now() - t.xpAt < 60000) return;
    t.xpKey = key;
    const d = await api("GET", `/api/launcher/achievements/top?scope=${t.scope}`);
    if (t.xpKey !== key) return;
    t.xp = d;
    t.xpAt = Date.now();
    if (f.open && f.tab === "top") render(true);
  }
  // A player's card: level, experience and the achievements, from the forum.
  function cardBody() {
    const c = f.card;
    const head = `<div class="chat-head"><button class="icon-btn" data-social="card-back" aria-label="Back">${icon("back")}</button><strong>${e(c.name || "Player")}</strong><button class="icon-btn" data-social="site" data-path="/members/${Number(c.id)}/" aria-label="Profile on the forum" title="Profile on the forum">${icon("external")}</button></div>`;
    if (c.error) return `${head}<div class="empty">${art("compass")}<p>${e(c.error)}</p></div>${partBody(c)}`;
    const d = c.data;
    if (!d) return `${head}<p class="voice-note near-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Loading achievements…</p>`;
    const lv = d.level || {};
    const tiers = (d.tiers || [])
      .map((t) => `<span class="card-tier-count tier-${e(t.key)}">${icon(TIER_ICONS[t.key] || "star")}<b>${Number(t.earned)}</b>/${Number(t.total)}</span>`)
      .join("");
    const earned = (d.earned || [])
      .slice(0, 24)
      .map((a) => `<li class="ach-chip tier-${e(a.tier)}" title="${e(a.description)} · ${e(a.rarity)}">${icon(TIER_ICONS[a.tier] || "star")}<span>${e(a.title)}</span></li>`)
      .join("");
    const since = d.since ? new Date(d.since).getFullYear() : "";
    return `${head}<section class="player-card">
        <div class="player-card-top"><div class="card-level" data-css="--lp:${Math.max(0, Math.min(100, Number(lv.percent) || 0))}%"><b>${Number(lv.level) || 1}</b><small>lvl</small></div>
        <div><strong>${e(d.username)}${authorSign(d.author)}${d.tier ? `<em class="card-member is-${e(d.tier)}">${icon("crown")}${tierName(d.tier)}</em>` : ""}</strong><small>${count(lv.xp || 0)} XP · to level ${Number(lv.next) || 2} ${count(lv.left || 0)}</small><i class="card-bar" aria-hidden="true"><i data-css="width:${Math.max(2, Math.min(100, Number(lv.percent) || 0))}%"></i></i></div></div>
        <div class="card-facts"><span>${icon("trophy")}<b>${Number(d.earned_count) || 0}</b> of ${Number(d.total) || 0}</span>${d.hours ? `<span>${icon("history")}<b>${count(d.hours)}</b> h in the game</span>` : ""}${since ? `<span>${icon("user")}since ${since}</span>` : ""}</div>
        <div class="card-tiers">${tiers}</div>
        ${earned ? `<h3 class="social-h">Achievements</h3><ul class="ach-chips">${earned}</ul>` : `<p class="voice-note">No achievements yet.</p>`}
      </section>${partBody(c)}`;
  }
  // The end of a friendship stands under the card of the friend, and is asked about once more.
  function partBody(c) {
    const fr = byId(c.id);
    if (!fr) return "";
    return c.asks
      ? `<div class="talk-closed is-ask"><p>Remove ${e(fr.name)} from friends? You will not see each other online or join each other’s worlds. The messages stay.</p><div class="actions"><button class="btn danger" data-social="part" data-sure="1">Remove</button><button class="btn" data-social="part">Cancel</button></div></div>`
      : `<div class="social-ways"><button class="btn small ghost" data-social="part">${icon("close")}Remove from friends</button></div>`;
  }
  async function openCard(id, name) {
    f.card = { id: Number(id), name, data: null, error: "" };
    render(true);
    try {
      const d = await api("GET", `/api/launcher/members/${Number(id)}/achievements`);
      if (f.card?.id === Number(id)) f.card.data = d;
    } catch (err) {
      if (f.card?.id === Number(id)) f.card.error = "The profile of the player is closed or not confirmed yet";
    }
    if (f.card?.id === Number(id)) render(true);
  }
  async function topLoad(force = false) {
    const t = f.top;
    if (t.mode === "xp") return xpLoad(force);
    const key = t.scope + ":" + t.period;
    if (!force && t.data && t.key === key && Date.now() - t.at < 60000) return;
    t.key = key;
    const d = await api("GET", `/api/launcher/top?scope=${t.scope}&period=${t.period}`);
    if (t.key !== key) return;
    t.data = d;
    t.at = Date.now();
    if (f.open && f.tab === "top") render(true);
  }
  // What a friend brings the player and where to take the link. Whoever closes the words is never
  // told again, here, in the game and on the site; the button «Заработать» opens them once more.
  function earnBody() {
    const x = f.me.earn;
    if (!x?.friend || (f.me.quiet && !f.earn)) return "";
    const gift = Number(f.me.gift) || 0;
    const n = Number(x.qr_size) || 0;
    return `<section class="social-earn">${f.me.quiet ? "" : `<button class="icon-btn" data-social="gift-close" title="Don’t show again" aria-label="Don’t show again">${icon("close")}</button>`}
      <h3>${icon("gift")}Call others to play and earn</h3>
      <ul><li><b>+${count(x.friend)}${coin()}</b>${x.play ? `for a friend who has played ${plural(x.play, ["minute","minutes","minutes"])}` : "for a friend who has begun to play"}${gift ? `, and ${count(gift)} for them` : ""}</li><li><b>${count(x.percent)}%</b>of all their purchases</li><li><b>${count(x.from)} ₽</b>from this sum on, earnings are paid out to a card</li></ul>
      <div class="social-ways"><button class="btn small primary" data-social="earn-link">${icon("copy")}Copy the link</button><button class="btn small" data-social="earn-pictures">${icon("image")}Pictures</button><button class="btn small" data-social="earn-all">${icon("wallet")}My earnings</button></div>
      ${/^[Mhvz\d -]+$/.test(x.qr || "") && n ? `<details class="social-qr"><summary>${icon("qr")}Show the QR code</summary><svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code with your link" shape-rendering="crispEdges"><path d="${x.qr}"/></svg><p>Is your friend nearby? Let them point a phone camera at it.</p></details>` : ""}</section>`;
  }
  // A new account may say once who has called it, and both get the gift.
  function inviterBody() {
    if (!f.me.can_name) return "";
    const gift = Number(f.me.gift) || 0;
    const play = Number(f.me.earn?.play) || 0;
    return `<form class="social-inviter" id="social-inviter"><label for="inviter-name">Did somebody invite you?<small>${gift ? `Enter their name and ${play ? `play for ${plural(play, ["minute","minutes","minutes"])}` : "start the game"}: each of you will get ${count(gift)} ${coin()}` : "Enter their name, and they will see that you have come"}</small></label><div class="actions social-add"><input id="inviter-name" name="code" required minlength="2" maxlength="50" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Name of the friend"><button class="btn small primary">Save</button></div></form>`;
  }
  function friendsBody() {
    const seg = STATUSES.map(([id, label]) => `<button type="button" class="seg is-${id}" data-social="status" data-value="${id}" aria-pressed="${f.me.status === id}"><i aria-hidden="true"></i>${label}</button>`).join("");
    const playing = f.friends.filter((x) => x.online && x.activity);
    const online = f.friends.filter((x) => x.online && !x.activity);
    const offline = f.friends.filter((x) => !x.online);
    const group = (title, list) => (list.length ? `<h3 class="social-h">${title}<span>${list.length}</span></h3><div class="member-list">${list.map(friendRow).join("")}</div>` : "");
    const requests = f.requests.length
      ? `<h3 class="social-h is-hot">Friend requests<span>${f.requests.length}</span></h3><div class="member-list">${f.requests
          .map((r) => `<div class="member friend-row is-ask">${face({ id: r.id, online: false })}<div><strong>${e(r.name)}${authorSign(r.author)}</strong><small>wants to be friends</small></div><div class="friend-acts"><button class="btn small primary" data-social="accept" data-id="${r.id}" aria-label="Accept the request: ${e(r.name)}">${icon("check")}Accept</button><button class="btn small" data-social="refuse" data-id="${r.id}" aria-label="Decline the request: ${e(r.name)}">${icon("close")}Decline</button></div></div>`)
          .join("")}</div>`
      : "";
    const empty = !f.friends.length && !f.requests.length;
    // Whoever has friends comes here for them, and the words about new ones stand below.
    const calls = inviterBody() + earnBody();
    return `<section class="social-me stack">
        <div class="status-seg" role="group" aria-label="Your status">${seg}</div>
        ${worldBody()}
        ${empty ? calls : ""}
        <div class="social-ways"><button class="btn small" data-social="invite-link" title="Copy the friend invitation link">${icon("link")}Invite</button><button class="btn small" data-social="add-open" title="Send a request by the name on the forum or in the game">${icon("user-plus")}By name</button><button class="btn small" data-social="world-link-open" title="Join a friend’s world by a link or a code">${icon("log-in")}Join a world by a link</button>${f.me.quiet && !f.earn && f.me.earn?.friend ? `<button class="btn small" data-social="earn-open" title="How much a friend brings, and your link">${icon("gift")}Earn</button>` : ""}</div>
        <form class="actions social-add" id="social-add" hidden><input name="name" required maxlength="50" autocomplete="off" spellcheck="false" placeholder="Name on the forum or in the game" aria-label="Name of the friend on the forum or in the game"><button class="btn small primary">Add</button></form>
        <form class="actions social-add" id="world-link" hidden><input name="link" required maxlength="300" autocomplete="off" spellcheck="false" placeholder="Link to the world or a code such as K7Q2MX" aria-label="Link to a friend’s world or its code"><button class="btn small primary">Sign in</button></form>
        <details class="social-prefs"><summary>${icon("gamepad")}Playing together</summary>
          <label>Who can join my game<select id="social-join">${JOINS.map(([id, label]) => `<option value="${id}"${f.me.join === id ? " selected" : ""}>${label}</option>`).join("")}</select></label>
          <label class="check"><input type="checkbox" id="social-activity"${f.me.activity ? " checked" : ""}> Show friends what I play</label>
          <p class="voice-note">Friends join your world from any network, no ports need to be opened. Open the world with the button in this panel, in the Forum Client menu or in the game itself: Esc → “Open to LAN”. If “Nobody” is chosen, friends will ask for an invitation, and you decide yourself.</p>
        </details>
      </section>
      ${requests}${group("In the game", playing)}${group("Online", online)}${nearbyBody()}${offline.length ? `<details class="social-off"><summary class="social-h">Offline<span>${offline.length}</span></summary><div class="member-list">${offline.map(friendRow).join("")}</div></details>` : ""}
      ${empty ? `<div class="empty">${art("headset")}<p>Friends will appear here. Send a friend an invitation link and they become your friend with one press.</p></div>` : calls && `<section class="social-me stack">${calls}</section>`}`;
  }
  const clock = (t) => {
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  };
  // Deals of the member market speak in their own notes: the deal itself, the buyer's
  // confirmation or complaint and the forum staff who stepped in.
  const notes = { sale: ["package-check", "Deal · guaranteed by the forum"], staff: ["shield", "Forum administration"], "sale-dispute": ["flag", ""], "sale-received": ["check", ""] };
  // Voices, stickers and reactions of a chat: talk.js, the same file as on the site. It is made
  // when the first chat opens. This window has no session of the site, so sounds and pictures
  // of a chat come through the launcher's own requests.
  const FORUM = "https://forum-minecraft.ru";
  const attached = new Map();
  function chatFile(id) {
    let asked = attached.get(id);
    if (!asked) {
      asked = api("GET", `/api/launcher/chat/file?id=${Number(id)}`).then((x) => `data:${x.mime};base64,${x.data}`);
      attached.set(id, asked);
      asked.catch(() => attached.delete(id));
      if (attached.size > 40) attached.delete(attached.keys().next().value);
    }
    return asked;
  }
  const inBase64 = (blob) =>
    new Promise((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result).split(",")[1] || "");
      reader.onerror = () => fail(reader.error);
      reader.readAsDataURL(blob);
    });
  const talk = () =>
    (f.talk ||= window.FMTalk({
      room: () => f.chat?.id || 0,
      log: () => document.getElementById("chat-log"),
      async call(action, fields, blob) {
        const data = Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, String(value)]));
        if (blob) data.sound = await inBase64(blob);
        return api("POST", `/api/launcher/chat/act/${action}`, data);
      },
      list: (query) => api("GET", `/api/launcher/chat/stickers?${query}`),
      picture: (path) => (/^\//.test(path) ? FORUM + path.replace(/^\/img\//, "/static/") : path),
      sound: chatFile,
      say(text, bad) {
        const line = document.querySelector("#chat-send .form-status");
        if (line) {
          line.textContent = text;
          line.classList.toggle("is-bad", !!bad);
        } else if (text) toast(text, bad);
      },
      refresh: () => fetchMessages(),
      microphone: () => localStorage.getItem("mic-device") || "",
    }));
  // A picture sent in a chat shows once it is looked at; a press opens the chat on the site.
  const withPictures = (text) =>
    e(text).replace(/!\[([^\]\n]{0,120})\]\(\/uploads\/(\d{1,18})\)/g, (_, label, id) => `<button class="link-chip" data-social="site" data-shot="${id}" data-label="${label}" data-path="/conversations/?id=${encodeURIComponent(f.chat?.id || "")}">${icon("external")}Picture</button>`);
  const looked = "IntersectionObserver" in window
    ? new IntersectionObserver((seen) => {
        for (const { isIntersecting, target } of seen) {
          if (!isIntersecting) continue;
          looked.unobserve(target);
          chatFile(target.dataset.shot).then(
            (src) => {
              const img = new Image();
              img.alt = target.dataset.label || "Picture";
              img.onload = () => {
                const log = target.closest(".chat-log");
                const low = log && log.scrollTop + log.clientHeight >= log.scrollHeight - 60;
                target.className = "chat-shot";
                target.replaceChildren(img);
                if (low) log.scrollTop = log.scrollHeight;
              };
              img.src = src;
            },
            () => {}, // the chip stays and opens the site
          );
        }
      })
    : null;
  const lookAtPictures = (root) => root.querySelectorAll("[data-shot]:not(.chat-shot)").forEach((x) => looked?.observe(x));
  const bubble = (m) => {
    const own = m.username === s.user;
    const note = m.meta && notes[m.meta.kind];
    if (note) {
      return `<div class="bubble deal-note is-${e(m.meta.kind)}">${icon(note[0])}<div><strong>${e(note[1] || (own ? "You" : m.username))}</strong><p>${withPictures(m.body)}</p><small>${e(clock(m.created_at))}</small></div></div>`;
    }
    const view = m.view || {};
    const kind = view.gone ? " is-gone" : view.sticker ? " is-sticker" : "";
    return `<div class="bubble${own ? " own" : ""}${kind}" data-message-id="${Number(m.id)}">${talk().body(view) || `<p>${withPictures(m.body)}</p>`}<small>${own ? "You" : e(m.username)} · ${e(clock(m.created_at))}</small>${talk().tail(m.id, view)}</div>`;
  };
  // The composer of a chat, or why nothing can be written in it: one of the two has closed it.
  function composer() {
    const closed = f.chat.closed;
    if (closed === 1) return `<div class="talk-closed" role="status">${icon("lock")}<p>You have closed this conversation: the other person cannot write to you.</p><button class="btn" data-social="chat-reopen">Open again</button></div>`;
    if (closed) return `<div class="talk-closed" role="status">${icon("lock")}<p>The other person has closed the conversation. You can read it, but not write for now.</p></div>`;
    return `<form class="chat-send" id="chat-send" data-talk-form>${talk().stickerTool()}<textarea name="body" rows="2" maxlength="4000" required placeholder="Message" aria-label="Message for ${e(f.chat.name)}"></textarea>${talk().voiceTool()}<button class="btn primary" aria-label="Send">${icon("arrow-right")}</button><p class="form-status" role="status"></p></form>`;
  }
  function newsBody() {
    const posts = f.news
      .map((p) => `<article class="news-card${p.unread ? " is-new" : ""}"><header>${icon("megaphone")}<span>The forum team</span><time>${e(new Date(p.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</time></header><strong>${e(p.title)}</strong><p>${e(p.body)}</p>${p.path ? `<button class="link-chip" data-social="site" data-path="${e(p.path)}">Open${icon("external")}</button>` : ""}</article>`)
      .join("");
    return `<div class="chat-head"><button class="icon-btn" data-social="chat-back" aria-label="To the list of chats">${icon("back")}</button><strong>Notifications</strong><button class="icon-btn" data-social="site" data-path="/account/#notifications" aria-label="Set up notifications on the forum" title="Set up">${icon("settings")}</button></div><div class="chat-log" id="chat-log" aria-live="polite">${posts || `<div class="empty">${art("chest")}<p>News of the forum will be here: updates of the launcher, events and gifts.</p></div>`}</div>`;
  }
  const clubLog = () =>
    f.club.messages.map((m) => `<div class="bubble is-club${m.own ? " own" : ""}"><p>${e(m.body)}</p><small>${m.own ? "You" : e(m.username)}${authorSign(m.author)}${m.tier ? ` · ${tierName(m.tier)}` : ""} · ${e(clock(m.created_at))}</small></div>`).join("") ||
    '<p class="voice-note">Premium and Elite subscribers talk here: call others to play, share modpacks and servers. Be the first to write.</p>';
  function clubBody() {
    const c = f.club;
    const head = `<div class="chat-head is-club"><button class="icon-btn" data-social="chat-back" aria-label="To the list of chats">${icon("back")}</button><strong>Premium Club</strong><small class="faint">${count(c.members)} in the club</small></div>`;
    if (!c.member) {
      return `${head}<div class="club-locked"><span class="club-lock" aria-hidden="true">${icon("lock")}</span><strong>The private Premium Club</strong><p>A separate chat of Premium and Elite subscribers: people to play with, modpacks and servers from those who have played for long, and the first news about Wardrobe items and events.</p><button class="btn primary" data-social="site" data-path="/premium/">${icon("crown")}Get Premium</button></div>`;
    }
    return `${head}<div class="chat-log" id="chat-log" aria-live="polite">${clubLog()}</div><form class="chat-send" id="club-send"><textarea name="body" rows="2" maxlength="1000" required placeholder="Message to the members of the club" aria-label="Message to the club"></textarea><button class="btn primary is-club" aria-label="Send">${icon("arrow-right")}</button></form>`;
  }
  async function clubFetch(read) {
    const c = f.club;
    const r = await api("GET", `/api/launcher/club${read ? "?read=1" : ""}`);
    if (c !== f.club) return;
    c.member = !!r.member;
    c.members = Number(r.members) || 0;
    c.messages = (r.messages || []).slice().reverse();
    c.unread = read ? 0 : Number(r.unread) || 0;
    const last = r.messages?.[0];
    c.latest = last ? `${last.username}: ${last.body}` : "";
    if (!f.open || f.chat?.id !== "club") return;
    const log = document.getElementById("chat-log");
    if (log && c.member && panel()?.dataset.tab === "chats:club") {
      const bottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      log.innerHTML = clubLog();
      if (bottom) log.scrollTop = log.scrollHeight;
    } else render(true);
  }
  async function openClub() {
    f.open = true;
    f.tab = "chats";
    const chat = { id: "club", name: "Premium Club" };
    f.chat = chat;
    clearInterval(f.chatTimer);
    render();
    await clubFetch(true);
    if (!f.open || f.chat !== chat) return;
    render(true);
    f.chatTimer = setInterval(() => {
      if (f.open && f.chat?.id === "club") clubFetch(true).catch(() => {});
    }, 10000);
  }
  function chatsBody() {
    if (f.chat?.id === "news") return newsBody();
    if (f.chat?.id === "club") return clubBody();
    if (f.chat) {
      const list = f.messages.map(bubble).join("");
      const tool = f.chat.support
        ? `<button class="icon-btn" data-action="support" aria-label="Send the error with the log" title="Send the error with the log">${icon("book")}</button>`
        : f.chat.closed === 1
          ? ""
          : `<button class="icon-btn" data-social="chat-shut" aria-label="Close the conversation" title="Close the conversation" aria-expanded="${!!f.chat.asks}">${icon("lock")}</button>`;
      const ask = f.chat.asks
        ? `<div class="talk-closed is-ask"><p>Close the conversation? You will no longer be friends, and ${e(f.chat.name)} will not be able to write to you until you open it again.</p><div class="actions"><button class="btn danger" data-social="chat-shut" data-sure="1">Close</button><button class="btn" data-social="chat-shut">Cancel</button></div></div>`
        : "";
      return `<div class="chat-head"><button class="icon-btn" data-social="chat-back" aria-label="To the list of chats">${icon("back")}</button><strong>${e(f.chat.name)}</strong>${tool}</div>${ask}<div class="chat-log" id="chat-log" aria-live="polite">${list || '<p class="voice-note">No messages yet. Be the first to write.</p>'}</div>${composer()}`;
    }
    const support = f.chats.find((c) => c.support);
    const items = f.chats
      .filter((c) => c !== support)
      .map((c) => `<button class="member chat-item${c.unread ? " is-unread" : ""}" data-social="chat-open" data-id="${c.id}" data-name="${e(c.name)}">${face({ id: c.user_id, online: c.online })}<div><strong>${e(c.name)}${authorSign(c.author)}</strong><small>${c.last ? (c.last_own ? "You: " : "") + e(c.last) : "No messages yet"}</small></div>${c.unread ? `<span class="chip-badge">${c.unread > 99 ? "99+" : c.unread}</span>` : ""}</button>`)
      .join("");
    const channel = `<button class="member chat-item is-channel${f.newsUnread ? " is-unread" : ""}" data-social="news-open"><span class="face">${icon("megaphone")}</span><div><strong>Notifications</strong><small>${e(f.newsLatest || "Forum news, events and gifts")}</small></div>${f.newsUnread ? `<span class="chip-badge is-news">${f.newsUnread > 99 ? "99+" : f.newsUnread}</span>` : ""}</button>`;
    const club = `<button class="member chat-item is-channel is-club${f.club.unread ? " is-unread" : ""}" data-social="club-open"><span class="face">${icon("crown")}</span><div><strong>Premium Club</strong><small>${f.club.member ? e(f.club.latest || "A private chat of Premium and Elite members") : "A private chat for Premium and Elite"}</small></div>${f.club.unread ? `<span class="chip-badge is-club">${f.club.unread > 99 ? "99+" : f.club.unread}</span>` : f.club.member ? "" : `<span class="club-lock-mini" aria-label="Closed">${icon("lock")}</span>`}</button>`;
    const help = `<button class="member chat-item is-support${support?.unread ? " is-unread" : ""}" data-social="support"><span class="face">${icon("headset")}</span><div><strong>Support</strong><small>${support?.last ? (support.last_own ? "You: " : "") + e(support.last) : "Questions and errors of modpacks"}</small></div>${support?.unread ? `<span class="chip-badge">${support.unread > 99 ? "99+" : support.unread}</span>` : ""}</button>`;
    return `${channel}${help}${club}<button class="member chat-item is-helper" data-social="tab" data-tab="helper"><span class="face">${icon("sparkles")}</span><div><strong>Forum helper</strong><small>Tells you what is where</small></div></button><div class="member-list">${items || '<p class="voice-note">No conversations yet. Write to a friend from the list of friends.</p>'}</div>`;
  }
  function helperBody() {
    const log = f.helper
      .map((m) => `<div class="bubble${m.own ? " own" : ""}"><p>${e(m.text)}</p>${(m.links || []).map((l) => `<button class="link-chip" data-social="site" data-path="${e(l.path)}">${e(l.title)}${icon("external")}</button>`).join("")}</div>`)
      .join("");
    return `<div class="chat-log" id="chat-log" aria-live="polite">${log}</div><div class="helper-chips">${(f.helperChips || []).map((q) => `<button class="link-chip" data-social="ask-helper" data-q="${e(q)}">${e(q)}</button>`).join("")}</div><form class="chat-send" id="helper-send"><textarea name="q" rows="2" maxlength="300" required placeholder="Ask about the forum or the launcher" aria-label="A question to the helper"></textarea><button class="btn primary" aria-label="Ask">${icon("arrow-right")}</button></form>`;
  }
  // A field the player is typing in keeps its focus: the panel redraws after it.
  const typing = () => {
    const el = document.activeElement;
    return !!el && panel()?.contains(el) && el.matches("input, textarea, select");
  };
  function render(force = false) {
    nearbySay();
    renderChip();
    renderDock();
    const box = panel();
    if (!box) return;
    box.hidden = !f.open;
    if (!f.open) return f.talk?.close();
    const tab = (f.card ? "card:" : "") + f.tab + (f.chat ? ":" + f.chat.id : "");
    // An open menu, the stickers and a recording are held like a field being typed in.
    if (!force && (typing() || f.talk?.busy()) && !box.hidden && box.dataset.tab === tab) {
      f.dirty = true;
      return;
    }
    f.dirty = false;
    if (box.dataset.tab !== tab || force) f.talk?.close(box.dataset.tab === tab);
    const keep = box.dataset.tab === tab ? box.querySelector("textarea")?.value : "";
    box.dataset.tab = tab;
    const tabs = [
      ["friends", "Friends", f.requests.length],
      ["chats", "Chats", f.unread + f.newsUnread + f.club.unread],
      ["top", "Ranking", 0],
      ["helper", "Helper", 0],
    ]
      .map(([id, label, n]) => `<button role="tab" aria-selected="${f.tab === id}" data-social="tab" data-tab="${id}">${label}${n ? `<span class="chip-badge">${n > 99 ? "99+" : n}</span>` : ""}</button>`)
      .join("");
    const body = !linked()
      ? `<div class="stack"><div class="empty">${art("headset")}<p>Friends, chats and playing together are available once you link a forum account.</p></div><button class="btn primary wide" data-social="account">${icon("link")}Link an account</button><button class="btn wide" data-action="support">${icon("headset")}Write to support</button></div>`
      : f.card
        ? cardBody()
        : f.tab === "chats"
        ? chatsBody()
        : f.tab === "helper"
          ? helperBody()
          : f.tab === "top"
            ? topBody()
            : friendsBody();
    const chatty = !f.card && ((f.tab === "chats" && f.chat) || f.tab === "helper");
    box.innerHTML = `<div class="voice-head"><h2>${icon("users")} Friends</h2><button class="icon-btn" data-social="close" aria-label="Close">${icon("close")}</button></div>${linked() ? `<div class="social-tabs" role="tablist">${tabs}</div>` : ""}<div class="voice-body social-body${chatty ? " is-chat" : ""}">${body}</div>`;
    const area = box.querySelector("textarea");
    if (area && keep) area.value = keep;
    const log = box.querySelector("#chat-log");
    if (log) {
      log.scrollTop = log.scrollHeight;
      lookAtPictures(log);
    }
    if (area?.form.matches("[data-talk-form]")) talk().sync(area.form);
    f.talk?.paint();
  }
  function renderChip() {
    const chip = document.getElementById("social-chip");
    if (!chip) return;
    chip.hidden = !linked();
    chip.setAttribute("aria-pressed", String(f.open));
    const n = f.requests.length + f.unread + f.newsUnread + f.club.unread;
    const badge = chip.querySelector(".chip-badge");
    if (badge) {
      badge.hidden = !n;
      badge.textContent = n > 99 ? "99+" : String(n);
    }
    chip.classList.toggle("has-game", f.friends.some((x) => x.online && x.activity));
    const on = f.friends.filter((x) => x.online).length;
    chip.title = on ? `Friends: ${on} online` : "Friends and chats";
  }
  // The dock shows friends in a game first: one tap gets the player there.
  function renderDock() {
    const box = document.getElementById("dock-friends");
    if (!box) return;
    if (!linked()) {
      box.hidden = true;
      return;
    }
    const playing = f.friends.filter((x) => x.online && x.activity && !together(x));
    const here = guests();
    const own = f.world
      ? `<div class="dock-friend is-world">${icon("globe")}<span class="dock-friend-text"><strong>Your world is open</strong><small>${here.length ? `Guests: ${here.map(e).join(", ")}` : "Waiting for friends"}</small></span><button class="btn small" data-social="world-copy">${icon("link")}Link</button></div>`
      : f.lan
        ? `<div class="dock-friend is-world">${icon("globe")}<span class="dock-friend-text"><strong>The world is open to LAN</strong><small>Friends will join through the forum</small></span><button class="btn small primary" data-social="world-open">${icon("users")}Call</button></div>`
        : "";
    box.hidden = !playing.length && !own;
    if (box.hidden) return;
    const shown = playing.slice(0, own ? 1 : 3);
    box.innerHTML = `<span class="dock-friends-label">${icon("users")}<span>${playing.length ? "Friends in the game" : "Playing together"}</span></span>${own}${shown
      .map((fr) => {
        const action = fr.join === "join" ? "join" : fr.join === "ask" ? "ask" : "chat";
        const label = action === "join" ? "Join" : action === "ask" ? "Ask" : "Write";
        return `<div class="dock-friend" title="${e(fr.name)}: ${e(doing(fr))}">${face(fr, 30)}<span class="dock-friend-text"><strong>${e(fr.name)}</strong><small>${e(doing(fr))}</small></span><button class="btn small${action === "join" ? " primary" : ""}" data-social="${action}" data-id="${fr.id}" data-name="${e(fr.name)}">${label}</button></div>`;
      })
      .join("")}${playing.length > shown.length ? `<button class="dock-pill" data-social="open">+${playing.length - shown.length}</button>` : ""}`;
  }

  /* ——— Data ——— */
  async function load(force = false) {
    if (!linked()) return;
    if (!force && Date.now() - f.loaded < 20000) return;
    // What is on its way now may be older than the news this call comes with.
    if (force && f.loading) await f.loading.catch(() => {});
    const user = s.user;
    f.loading ||= (async () => {
      // A request that comes while these lists are on their way is not in them yet.
      const asked = [...f.asks];
      const [lists, chats, news, club, own] = await Promise.all([
        api("GET", "/api/launcher/friends"),
        api("GET", "/api/launcher/chats"),
        api("GET", "/api/launcher/news").catch(() => null),
        api("GET", "/api/launcher/club").catch(() => null),
        f.me.gift === undefined ? api("GET", "/api/launcher/social").catch(() => null) : null,
      ]);
      if (s.user !== user) return;
      f.loaded = Date.now();
      if (club) {
        f.club.member = !!club.member;
        f.club.members = Number(club.members) || 0;
        if (f.chat?.id !== "club") f.club.unread = Number(club.unread) || 0;
        const last = club.messages?.[0];
        f.club.latest = last ? `${last.username}: ${last.body}` : "";
      }
      if (news) {
        f.newsUnread = Number(news.unread) || 0;
        f.newsLatest = news.posts?.[0]?.title || "";
      }
      for (const x of [...(lists.friends || []), ...(lists.requests || [])]) if (x.avatar) f.faces.set(x.id, x.avatar);
      for (const c of chats.chats || []) if (c.avatar) f.faces.set(c.user_id, c.avatar);
      f.requests = lists.requests || [];
      if (!window.voice?.connected?.()) f.friends = lists.friends || [];
      answered(asked.filter((id) => !f.requests.some((r) => Number(r.id) === id)));
      if (lists.status) f.me.status = lists.status;
      if (lists.join) f.me.join = lists.join;
      f.chats = chats.chats || [];
      f.unread = Number(chats.unread) || 0;
      if (own) f.me = { ...f.me, invite: own.invite, gift: own.gift, quiet: !!own.quiet, earn: own.earn, can_name: !!own.can_name };
    })().finally(() => {
      if (s.user === user) f.loading = null;
    });
    await f.loading;
    render();
  }
  async function prefs(data) {
    const r = await api("POST", "/api/launcher/social", data);
    f.me = { ...f.me, status: r.status, join: r.join, activity: !!r.activity };
    if (r.invite) f.me.invite = r.invite;
    render();
    // Who lets friends in while playing in a world of their own wants the world open.
    if (data.join && welcomes() && alone() && (f.lan || f.opens)) return letFriends();
    toast(data.join && welcomes() && alone() ? "Saved. For friends to join your world, open it in the game: Esc → “Open to LAN”" : r.message || "Saved");
  }

  /* ——— Getting into a friend's game ——— */
  // The way to a friend: what the forum shows now comes before an invitation of a while ago,
  // for the world may have opened anew since.
  function wayTo(id) {
    const fr = byId(id);
    if (fr?.join === "join" && fr.activity) return fr.activity;
    const invite = f.invites.get(Number(id));
    const fresh = invite && Date.now() - invite.at < 15 * 60000;
    return fresh && (invite.activity?.kind === "server" || invite.activity?.room) ? invite.activity : null;
  }
  // The game that is open goes to a friend by itself when Forum Client is in it.
  async function goThere(act, name, link = "") {
    const again = act.again || (() => (link ? enterWorld(link, {}, name) : joinGame(act, name)));
    if (!window.voice?.playing?.()) {
      wish("game", 10, again);
      toast(`Close the game: the launcher will open it by itself ${name ? `in the world of ${name}` : "in this world"}`);
      return;
    }
    if (act.kind === "host") await visitWorld(name, true, link);
    else if (act.kind === "server" && act.address) {
      const why = unfit(act) || (await unlike(act, name));
      if (why) {
        wish("game", 10, again);
        throw Error(why);
      }
      if (act.guest) f.guest = { ...act.guest, live: true, since: Date.now() };
      f.visit = { name, address: act.address, go: true };
      setTimeout(() => (f.visit = null), 3000);
    } else throw Error(`${name} plays in a world of their own: ask them to open the world to friends`);
    const problem = f.visit?.problem;
    if (!problem) window.voice.tell(true);
    if (problem) throw Error(problem);
    f.open = false;
    render();
    toast(`The game is joining ${name || f.guest.host}`);
    invoke("game_front").catch(() => {});
  }
  // The world turned out closed: the friend is asked to open it, and the answer comes by itself.
  function knock(err, fr) {
    const text = String(err?.message || err);
    if (!fr || !/закрыт|closed/.test(text)) throw err;
    hub({ t: "ask-join", to: fr.name });
    throw Object.assign(Error(`${text}. A request to open it is sent: the invitation will come here`), { asked: true });
  }
  async function joinGame(act, name, fresh = false) {
    if (!act) throw Error(`${name} is not in the game now`);
    if (f.game.running) return goThere(act, name);
    free();
    if (act.kind === "host") return enterWorld(act.room, act, name);
    if (act.kind !== "server" || !act.address) throw Error(`${name} plays in a world of their own: ask them to open the world to friends`);
    const target = parseAddress(act.address);
    if (!(await readyProfile(act, name, () => joinGame(act, name, true), fresh))) return;
    await playThere(target);
  }
  // A friend's game is open in place of the profile the player has chosen, which comes back after
  // it. The window about a game that broke down speaks of the friend's one and is left alone.
  async function playThere(target, words = "") {
    const mine = f.chosen,
      theirs = s.active;
    f.chosen = "";
    if (target.visit) target.visit.mine = mine;
    f.open = false;
    render();
    if (s.tab === "home") await navigate("home");
    if (words) toast(words);
    try {
      await play(target);
    } finally {
      if (mine && s.active === theirs && s.profiles.some((p) => p.id === mine) && !document.getElementById("dialog")?.open) {
        setActive(mine);
        if (s.tab === "home") await navigate("home");
      }
    }
  }
  // Who is no friend of the host is let in by the secret of the link alone, so the way back needs
  // it as well: after a fall, from the game and in a new window of the launcher. It stays on this
  // computer; the forum, the friends and the game hear only the code of the room.
  const whole = (link) => (/[a-z0-9]{6}-[a-f0-9]{16}/i.test(link) ? link : "");
  const keepWay = (host, link) => whole(link) && store("world-way", { host, link });
  function wayIn(link, host) {
    const kept = saved("world-way");
    return whole(link) || (host && kept?.host?.toLowerCase() === host.toLowerCase() ? kept.link : link);
  }
  // A friend's world through the forum: the launcher gets the version or modpack of
  // the world ready, listens on a local port and starts the game straight into it.
  async function enterWorld(link, known = {}, name = "", fresh = false) {
    link = String(link || "").trim();
    if (!link) throw Error("Paste a link to the world or its code");
    if (!linked()) throw Error("Connect a forum account to join friends’ worlds");
    if (f.game.running) return goThere({ kind: "host" }, name, link);
    free();
    link = wayIn(link, name);
    // By the friend's name the forum finds the world they have open now, whatever its code was.
    const w = await invoke("world_join", { link, host: name }).catch((err) => knock(err, byName(name)));
    const host = w.host || name || "your friend";
    keepWay(host, link);
    const act = { ...w, resource: Number(w.resource) || Number(known.resource) || 0, game: w.game || known.game || "", loader: w.loader || known.loader || "", title: w.title || known.title || "" };
    let ready = false;
    try {
      ready = await readyProfile(act, host, () => enterWorld(link, known, name, true), fresh);
    } finally {
      if (!ready) invoke("world_leave").catch(() => {});
    }
    if (!ready) return;
    link = whole(link) || w.room || link;
    f.guest = { room: w.room, link, host, title: w.title || "", port: Number(w.port), known, started: true };
    try {
      await playThere({ id: 0, title: `World of ${host}`, host: "127.0.0.1", port: f.guest.port, edition: "java", once: true, visit: { link, name: host, known } }, `Joining the world of ${host}${w.title && w.title !== `World of ${host}` ? ` «${w.title}»` : ""}`);
    } finally {
      leaveWorld();
    }
  }
  // A friend's game in the words of the launcher's core (guest.rs). Without «mods» nothing is known
  // of them: the friend has an older launcher or plays on a server.
  const placeOf = (at, name) => ({
    host: at.host || name || "",
    game: at.game || "",
    loader: Object.keys(LOADERS).find((x) => x === String(at.loader || "").toLowerCase()) || "vanilla",
    loader_version: at.loader_version || "",
    resource: Number(at.resource) || 0,
    release: at.release || "",
    mods: Array.isArray(at.mods) ? at.mods : null,
  });
  const modList = (mods) => `<ul class="skipped-list">${mods.map((m) => `<li>${icon("puzzle")}<span>${e(m.name || m.id)}</span>${m.version ? `<small class="faint">${e(m.version)}</small>` : ""}</li>`).join("")}</ul>`;
  /* The profile for the friend's game: one that has everything already, or a new one made for this
     friend with the same mods, while the player's own stay as they are. The friend's modpack comes
     first when it is not here. False means that the way is not open: the question was closed, or
     the pack is on its way, and «go» is called as soon as it is there; «fresh» tells that it is. */
  async function readyProfile(act, name, go, fresh = false) {
    const world = placeOf(act, name);
    if (!world.game && !world.resource) return true;
    const way = await invoke("world_way", { world, active: s.active || "" });
    if (!way.profile && way.pack && !fresh) return packFirst(world, act.title || "", name, go);
    let id = way.profile;
    if (!id && way.mods.length && !way.own && !fresh) {
      const rest = way.base ? 0 : world.mods.length - way.mods.length;
      const say = await choose(
        `The world of ${name} has mods`,
        `<p>This world usually does not let anyone in without the mods that ${e(name)} has. The launcher will install them in a separate profile, and your profiles and worlds stay as they are.</p>${modList(way.mods)}${rest > 0 ? `<p class="faint">And ${plural(rest, ["mod that they", "mods that they", "mods that they"])} work with.</p>` : ""}`,
        [["take", "Install and join"], ...(way.near ? [["as-is", "Join without them"]] : [])],
      );
      if (!say) return false;
      if (say === "as-is") id = way.near;
    }
    if (!id) {
      f.open = false;
      render();
      // The pack that has just come may be of another release: the friend's one is made of it.
      const pack = s.profiles.find((p) => p.id === s.active && Number(p.resource) === world.resource) || s.profiles.find((p) => Number(p.resource) === world.resource);
      let ready = null;
      await job(async () => {
        ready = await invoke("world_ready", { world, base: way.base || (world.resource && pack?.id) || "", near: way.near || "" });
        await profiles();
      });
      if (!ready) return false;
      id = ready.profile.id;
      if (ready.mods.length) {
        const say = await choose(
          "Not all mods were found",
          `<p>These versions are not in the catalog. Ask ${e(name)} to send the files and put them into the mods folder of the profile “${e(ready.profile.name)}”: without them the world will most likely not let you in.</p>${modList(ready.mods)}`,
          [...(s.os === "android" ? [] : [["folder", "Open the mods folder", "folder"]]), ["go", "Join anyway"]],
        );
        if (say === "folder") {
          await invoke("profile_folder", { profile: id });
          toast("Put the files into this folder and press “Join” once more");
        }
        if (say !== "go") return false;
      } else if (!way.own) toast(`The profile “${ready.profile.name}” is ready`);
    }
    f.chosen = s.active && s.active !== id ? s.active : f.own;
    f.own = "";
    setActive(id);
    return true;
  }
  /* The modpack of the friend's world is not here, or only in another release. A launcher that
     names its release gets the very same one; otherwise the player picks it on its page. */
  async function packFirst(world, title, name, go) {
    const other = s.profiles.some((p) => Number(p.resource) === world.resource);
    let say = "page";
    if (world.release) {
      say = await choose(
        `The world of ${name} is on a modpack`,
        `<p>${title ? `It is “${e(title)}”. ` : ""}The launcher will install the same version of the modpack that ${e(name)} has and join the world by itself.${other ? " Yours stays beside it as it is." : ""}</p>`,
        [["take", "Install and join"], ["page", "Page of the modpack"]],
      );
      if (!say) return false;
    }
    f.open = false;
    render();
    if (say === "take") {
      wish("pack", 60, go, world.resource);
      const request = { resource: world.resource, page: 1, url: world.release, profile: "", world: "", optional: true, kind: "modpack", filter_game: world.game, filter_loader: "" };
      install({ kind: "install", request, title: title || "The friend’s modpack" }).catch(failure);
      return false;
    }
    const r = await invoke("browse", { section: "catalog", query: { id: world.resource } });
    if (!r.items?.length) throw Error("The friend’s modpack is not available in the catalog");
    await navigate("catalog");
    await resourceDialog(r.items[0]);
    wish("pack", 60, go, world.resource);
    toast(`Install “${title || "modpack"}”: the launcher will join ${name} by itself`);
    return false;
  }

  /* ——— The player's own world for friends ——— */
  // Whether friends may come in without asking: then a world that opens is open for them too.
  const welcomes = () => linked() && f.me.join !== "none" && f.me.status !== "invisible";
  async function letFriends() {
    if (!f.lan) return askGame();
    try {
      await openWorld(true);
      toast("The world is open to friends: they see it and can join from any network");
    } catch {
      f.offered = 0;
      offerWorld();
    }
  }
  // Only the game can open its world to the network; the mod does it when it is asked.
  function askGame() {
    hub({ t: "open-world" });
    if (f.opens) toast("Opening the world to friends…");
  }
  function offerWorld() {
    if (!linked() || f.world || f.offered === f.lan || f.me.status === "invisible") return;
    f.offered = f.lan;
    card(
      "world-offer",
      `<div class="actions">${art("chest")}<div><span class="eyebrow">The world is open to LAN</span><strong class="caller">Call friends through the forum?</strong><small class="faint">No ports or Hamachi are needed: friends will join from their dock or by a link</small></div></div><div class="actions"><button class="btn primary" data-social="world-open">${icon("users")}Call friends</button><button class="btn" data-social="card-close" data-card="world-offer">Not now</button></div>`,
    );
  }
  async function openWorld(quiet) {
    card("world-offer", "");
    if (!f.lan) throw Error("Open the world to LAN in the game first: Esc → “Open to LAN”");
    if (f.world) return quiet ? undefined : copyWorld();
    // The log, the game and the player may all ask for it at the same moment.
    const lan = f.lan;
    f.opening ||= (async () => {
      const p = f.game.profile || {};
      const r = await invoke("world_open", { port: lan, title: null, game: p.game || null, loader: p.loader || null, resource: Number(p.resource) || null, again: f.shut || null, profile: f.game.id || null });
      if (f.lan !== lan) {
        // The player has left the world meanwhile.
        invoke("world_close").catch(() => {});
        throw Error("The world is already closed in the game");
      }
      f.world = { room: r.room, link: r.link, guests: [] };
      f.shut = "";
      f.game.last = { kind: "host", room: r.room };
      report(f.game.last);
      render();
      window.voice?.tell?.();
    })().finally(() => (f.opening = null));
    await f.opening;
    if (quiet || !f.world) return;
    const copied = await navigator.clipboard.writeText(f.world.link).then(
      () => true,
      () => false,
    );
    toast(copied ? "The world is open to friends. The link is copied: send it or call friends from the list" : "The world is open to friends: they will see it in the dock");
  }
  async function copyWorld() {
    if (!f.world) return;
    await navigator.clipboard.writeText(f.world.link);
    toast("The link to the world is copied: your friend will open it in the launcher");
  }
  function closeWorld() {
    f.shut = "";
    if (!f.world) return;
    f.world = null;
    invoke("world_close").catch(() => {});
    // The game shows the world as open until it hears otherwise.
    window.voice?.tell?.();
  }
  // The player closes it for friends by hand: whoever was let in before is not let in any more.
  function lockWorld() {
    closeWorld();
    if (window.voice?.connected?.()) window.voice.send({ t: "close-world" });
  }
  function leaveWorld() {
    if (!f.guest) return;
    f.guest = null;
    invoke("world_leave").catch(() => {});
  }
  // The way back to where the player is in the game: into a friend's world, also one they went to from
  // the game itself; null for their own world, and undefined while it is not known.
  function here() {
    const kind = f.game.last?.kind;
    if (kind !== "guest" || !f.guest) return kind === "single" || kind === "host" ? null : undefined;
    const { host: name, room, link = room, near, known } = f.guest;
    return { id: 0, title: `World of ${name}`, edition: "java", once: true, visit: { name, link: link || "", near, known } };
  }
  // The line to the forum broke, or the forum was updated: the world opens again by itself and
  // keeps its link. Two launchers of one player would take it from each other for ever, so
  // this is not done again and again.
  async function reopenWorld() {
    f.reopened = f.reopened.filter((at) => Date.now() - at < 10 * 60000);
    if (f.reopened.length >= 4) return toast("The world has closed to friends. Press “Call friends” to open it again", true);
    f.reopened.push(Date.now());
    const lan = f.lan;
    for (let i = 0; i < 60 && f.shut && f.lan === lan && lan && !f.world && linked(); i++) {
      try {
        return await openWorld(true);
      } catch {
        if (i === 2) toast("The connection with the forum is lost. The world will open to friends by itself as soon as it is back", true);
        await pause(Math.min(20000, 1000 * 2 ** i));
      }
    }
  }
  // The same from inside the game: the mod has opened the world to the network and tells
  // its port; the log tells it too, a moment later.
  async function shareWorld(port) {
    if (!f.lan && port > 0 && port < 65536) f.lan = port;
    for (let i = 0; i < 40 && !f.lan; i++) await new Promise((done) => setTimeout(done, 200));
    if (!f.lan) throw Error("The game did not open the world to LAN. Try again");
    await openWorld(true);
  }
  // Why the game that runs cannot go into a world, or nothing.
  function unfit(at) {
    const mine = f.game.profile || {};
    const loader = (x) => String(x || "vanilla").toLowerCase();
    if (at.game && mine.game && at.game !== mine.game) return `The world is on Minecraft ${at.game}, and you have ${mine.game}. Leave the game: the launcher will open the right version by itself`;
    if (Number(at.resource) && Number(at.resource) !== Number(mine.resource)) return `The world is on the modpack “${at.title || "your friend"}”. Leave the game: the launcher will open it by itself`;
    if (["forge", "neoforge"].includes(loader(at.loader)) && loader(at.loader) !== loader(mine.loader)) return `The world is on ${LOADERS[loader(at.loader)]}. Leave the game: the launcher will open a fitting one by itself`;
    return "";
  }
  // The same about the mods: the core compares them with those of the world.
  async function unlike(at, name) {
    if (!Array.isArray(at.mods) || !f.game.id) return "";
    const lack = await invoke("world_lack", { world: placeOf(at, name), profile: f.game.id }).catch(() => ({}));
    const some = (list) => list.slice(0, 3).join(", ") + (list.length > 3 ? ` and ${list.length - 3} more` : "");
    if (lack.mods?.length) return `This game does not have the mods of the world: ${some(lack.mods.map((m) => m.name || m.id))}. Leave the game: the launcher will install them and join by itself`;
    if (lack.extra?.length) return `The world does not have the mods of your game: ${some(lack.extra)}. Leave the game: the launcher will open it without them by itself`;
    return "";
  }
  // The way into a friend's world for a game that already runs: the launcher listens on a
  // port of this computer, the game joins it by itself. The versions have to be the same.
  async function visitWorld(name, go = false, link = "") {
    f.visit = null;
    try {
      if (!f.friends.length) await load(true).catch(() => {});
      const fr = byName(name);
      const known = (fr && wayTo(fr.id)) || {};
      link = wayIn(link, name);
      // The forum says which world the friend has open at this very moment. The world the
      // player is in now is left only once the way into the other one is sure.
      const at = await api("POST", "/api/launcher/relay/join", { room: link || known.room || "", host: name, peek: "1" }).catch((err) => knock(err, fr));
      const why = unfit(at) || (await unlike(at, name));
      if (why) {
        // The player is told to leave the game, and the launcher goes on from there.
        wish("game", 10, () => enterWorld(link || at.room || "", at, name));
        throw Error(why);
      }
      link ||= at.room || "";
      const w = await invoke("world_join", { link, host: name });
      keepWay(w.host || name, link);
      f.guest = { room: w.room, link, host: w.host || name, title: w.title || "", port: Number(w.port), known: at, live: true, since: Date.now() };
      f.visit = { name: name || f.guest.host, port: f.guest.port, go };
    } catch (err) {
      f.visit = { name, problem: String(err?.message || err), asked: !!err?.asked };
      // The game keeps in mind what it has asked for by itself.
      if (go && err?.asked) f.asked.set(byName(name)?.id, Date.now() + 5 * 60000);
    }
    render();
    // It is told once: the next report is only about the room.
    setTimeout(() => (f.visit = null), 3000);
  }
  // Events of the forum relay: a guest came in or left, the world closed, a way in was refused.
  function onWorld(m) {
    if (!m?.t) return;
    if (m.t === "guest" && f.world && f.world.room === m.room) {
      const name = String(m.name || "");
      if (name && !f.world.guests.includes(name)) {
        f.world.guests.push(name);
        toast(`${name} is joining your world`);
      }
      render();
      window.voice?.tell?.();
    } else if (m.t === "left" && f.world && f.world.room === m.room) {
      f.world.guests = f.world.guests.filter((name) => name !== m.name);
      render();
      window.voice?.tell?.();
    } else if (m.t === "closed" && f.world && f.world.room === m.room) {
      f.world = null;
      if (f.game.running) {
        f.game.last = { kind: "single" };
        report(f.game.last);
      }
      f.shut = m.room;
      render();
      window.voice?.tell?.();
      if (f.lan) reopenWorld();
    } else if (m.t === "out" && f.guest?.port === Number(m.port)) {
      // The game has closed its connection: the player left the friend's world, which the log
      // of the game does not say.
      if (f.game.running && f.game.last?.kind === "guest") onGame({ kind: "menu" });
    } else if (m.t === "refused") {
      toast(m.message || "Could not join the friend’s world", true);
    }
  }
  async function join(id) {
    const fr = byId(id);
    const act = wayTo(id);
    if (!act && fr?.join === "ask") return ask(id);
    await joinGame(act, fr?.name || f.invites.get(Number(id))?.from?.name || "A friend");
  }
  function hub(m) {
    if (!window.voice?.connected?.()) throw Error("There is no connection with the forum. Check your internet and try again.");
    window.voice.send(m);
  }
  function ask(id) {
    const fr = byId(id);
    if (!fr) return;
    hub({ t: "ask-join", to: fr.name });
    f.asked.set(fr.id, Date.now() + 5 * 60000);
  }
  // A friend has let the player in who has asked here: a game that sits in its menu goes there
  // by itself. What was asked from inside the game the game answers on its own.
  function letIn(m) {
    const id = Number(m.from?.id),
      waits = f.asked.get(id) > Date.now();
    f.asked.delete(id);
    if (!m.answer || !waits || !window.voice?.playing?.() || f.game.last?.kind !== "menu") return inviteCard(m);
    f.invites.set(id, { from: m.from, activity: m.activity, at: Date.now() });
    goThere(m.activity || {}, m.from.name).catch((err) => {
      toast(String(err?.message || err), true);
      inviteCard(m);
    });
  }

  /* ——— Cards for invitations and requests ——— */
  function card(id, html) {
    let el = document.getElementById(id);
    if (!html) return el?.remove();
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      el.className = "incoming social-card";
      el.setAttribute("role", "alertdialog");
      document.getElementById("toasts").prepend(el);
    }
    el.innerHTML = html;
  }
  // The card of a request goes with the request: it may be answered in the panel, on the site or
  // in the game.
  function answered(ids) {
    for (const id of ids) {
      f.asks.delete(id);
      card(`friend-${id}`, "");
    }
  }
  function inviteCard(m) {
    const from = m.from || {};
    if (!from.id) return;
    f.invites.set(Number(from.id), { from, activity: m.activity, at: Date.now() });
    const a = m.activity || {};
    const where = a.kind === "server" ? `to the server ${a.server || a.address || ""}` : a.kind === "host" ? "to their world" : "to a game";
    card(
      `invite-${from.id}`,
      `<div class="actions">${art("chest")}<div><span class="eyebrow">${m.answer ? "You are let into the game" : "Invitation to a game"}</span><strong class="caller">${e(from.name)} invites you ${e(where)}</strong>${a.title ? `<small class="faint">${e(a.title)}${a.game ? " · " + e(a.game) : ""}</small>` : ""}</div></div><div class="actions"><button class="btn primary" data-social="join-invite" data-id="${from.id}">${icon("play")}Join</button><button class="btn" data-social="card-close" data-card="invite-${from.id}">Later</button></div>`,
    );
    window.voiceTone?.([659, 880]);
  }
  function askCard(m) {
    const from = m.from || {};
    if (!from.name) return;
    card(
      `ask-${from.id}`,
      `<div class="actions">${art("headset")}<div><span class="eyebrow">Asks to join the game</span><strong class="caller">${e(from.name)}</strong><small class="faint">Let them into your game?</small></div></div><div class="actions"><button class="btn primary" data-social="let-in" data-name="${e(from.name)}" data-card="ask-${from.id}">${icon("check")}Let in</button><button class="btn danger" data-social="deny" data-name="${e(from.name)}" data-card="ask-${from.id}">No</button></div>`,
    );
  }

  /* ——— Reports about the game ——— */
  // The log watcher sends: menu, single, server (address), lan (port), closed.
  function onGame(a) {
    if (!a?.kind) return;
    const g = f.game;
    if (a.kind === "closed") {
      f.was = here();
      g.running = false;
      g.last = null;
      clearInterval(g.timer);
      g.timer = 0;
      f.lan = 0;
      card("world-offer", "");
      card("to-game", "");
      closeWorld();
      // The launcher mends a game that has fallen and starts it again: a visit it was started for lasts
      // until that is over (playThere).
      if (!f.guest?.started) leaveWorld();
      report(null);
      render();
      granted("game");
      return;
    }
    g.running = true;
    // The player is in the game already.
    card("to-game", "");
    if (a.kind === "lan") {
      // A world opened to the network: friends get in at once, or, when the player decides
      // every time, once they are called.
      const port = Number(a.port) || 0;
      if (f.world && f.lan !== port) closeWorld();
      f.lan = port;
      g.last = f.world ? { kind: "host", room: f.world.room } : { kind: "single" };
      if (!f.world && welcomes()) letFriends();
      else offerWorld();
    } else {
      if (f.lan) {
        f.lan = 0;
        card("world-offer", "");
        closeWorld();
      }
      if (a.kind === "server") {
        g.way = a;
        g.went = Date.now();
      }
      // The game joins a friend's world through the launcher's own port, or straight over the home
      // network. The core leaves out the usual port of an address.
      const door = f.guest && (f.guest.address || `127.0.0.1:${f.guest.port}`).replace(/:25565$/, "");
      if (a.kind === "server" && door && a.address === door) {
        g.last = { kind: "guest", title: `World of ${f.guest.host}`, room: f.guest.room || "" };
        f.guest.inside = true;
        const host = byName(f.guest.host);
        if (host) card(`invite-${host.id}`, "");
      } else {
        // Nobody else gets to an address of this very computer.
        g.last = a.kind !== "server" ? { kind: a.kind } : /^(127\.|localhost(:|$))/.test(a.address) ? { kind: "local" } : { kind: "server", address: a.address };
        // A world joined from inside the game is left with the first other place.
        if (f.guest?.live && (f.guest.inside || Date.now() - f.guest.since > 60000)) leaveWorld();
      }
    }
    window.voice?.tell?.();
    report(g.last);
    if (!g.timer) g.timer = setInterval(() => g.running && report(g.last), 60000);
    render();
  }
  // Friends see the last state, so only that one is told: one report at a time, in order, and
  // one that did not get through goes again.
  const word = { next: null, busy: false };
  function report(act) {
    if (!linked()) return;
    const p = f.game.profile || {};
    word.next = act ? { kind: act.kind, address: act.address || "", room: act.room || "", title: act.title || "", resource: p.resource ? String(p.resource) : "", game: p.game || "", loader: p.loader || "" } : { kind: "" };
    if (!word.busy) tellForum();
  }
  async function tellForum() {
    word.busy = true;
    for (let tries = 0; word.next && linked() && tries < 8; ) {
      const data = word.next;
      word.next = null;
      try {
        await api("POST", "/api/launcher/activity", data);
        tries = 0;
      } catch {
        word.next ||= data;
        await pause(Math.min(15000, 500 * 2 ** ++tries));
      }
    }
    word.busy = false;
  }

  /* ——— Events from the hub ——— */
  function receive(m) {
    switch (m.t) {
      case "hello":
        if (m.social) f.me = { ...f.me, ...m.social };
        f.friends = Array.isArray(m.friends) ? m.friends : [];
        load().catch(() => {});
        if (f.game.running) report(f.game.last);
        break;
      case "friends": {
        const before = guests().join();
        f.friends = Array.isArray(m.friends) ? m.friends : [];
        if (guests().join() !== before) window.voice?.tell?.();
        answered([...f.asks].filter(byId));
        // An invitation into a world that has been closed leads nowhere.
        for (const fr of f.friends)
          if (f.invites.has(fr.id) && fr.join !== "join" && fr.activity?.kind === "single") {
            f.invites.delete(fr.id);
            card(`invite-${fr.id}`, "");
          }
        break;
      }
      // The request was answered in the game or on another computer.
      case "join-answered":
        return card(`ask-${Number(m.id)}`, "");
      // So was a request to be friends, or on the site.
      case "friend-answered":
        answered([Number(m.id)]);
        load(true).catch(() => {});
        return;
      case "social": {
        // Changed here, on the site or on another device.
        const before = welcomes();
        if (m.social) f.me = { ...f.me, ...m.social };
        if (!before && welcomes() && f.lan && !f.world) letFriends();
        break;
      }
      case "game":
        f.opens = !!(m.on && m.opens);
        break;
      case "invite":
        letIn(m);
        break;
      case "ask-join":
        askCard(m);
        return;
      // Somebody wants to be friends, or said yes to this player's request.
      case "friend-ask": {
        const from = m.from || {};
        if (!from.id) return;
        if (m.friends) {
          card(`friend-${from.id}`, "");
          toast(`${from.name} is your friend now: chat and voice are open`);
        } else {
          f.asks.add(Number(from.id));
          card(
            `friend-${from.id}`,
            `<div class="actions">${icon("user-plus")}<div><span class="eyebrow">Friend request</span><strong class="caller">${e(from.name)}</strong><small class="faint">${m.uuid ? "You met on a server" : "Wants to be friends and play together"}</small></div></div><div class="actions"><button class="btn primary" data-social="friend-yes" data-id="${from.id}">${icon("check")}Accept</button><button class="btn" data-social="card-close" data-card="friend-${from.id}">Later</button></div>`,
          );
          window.voiceTone?.([587, 784]);
        }
        load(true).catch(() => {});
        return;
      }
      case "asked":
        toast(`The request is sent: ${m.to} will see it in the launcher`);
        return;
      case "invited":
        toast(`Invitation sent: ${m.to}`);
        return;
      case "join-declined":
        toast(`${m.from?.name || "A friend"} cannot let you in now`, true);
        return;
      case "chat":
        if (f.open && f.chat?.id === Number(m.id)) {
          fetchMessages().catch(() => {});
          return;
        }
        f.unread += 1;
        f.loaded = 0;
        if (f.me.status !== "dnd") toast(`${m.from}: ${m.text || "new message"}`);
        break;
      case "chat-change":
        // A reaction, or a message taken back.
        if (f.open && f.chat?.id === Number(m.id)) fetchMessages().catch(() => {});
        return;
      case "login-ask":
        return askLogin(m);
      case "news":
        f.newsUnread += 1;
        f.newsLatest = m.title || f.newsLatest;
        if (f.open && f.chat?.id === "news") {
          openNews().catch(() => {});
          return;
        }
        toast(`Notifications: ${m.title}`);
        break;
      default:
        return;
    }
    render();
  }

  /* ——— Actions ——— */
  async function act(b) {
    const id = b.dataset.id;
    switch (b.dataset.social) {
      case "open":
        f.open = true;
        f.tab = "friends";
        render();
        return load();
      case "close":
        f.open = false;
        clearInterval(f.chatTimer);
        return render();
      case "account":
        f.open = false;
        render();
        return navigate("account");
      case "tab":
        f.tab = b.dataset.tab;
        f.chat = null;
        f.card = null;
        clearInterval(f.chatTimer);
        render();
        if (f.tab === "helper" && !f.helper.length) return helperAsk("");
        if (f.tab === "top") return topLoad();
        return load(true);
      case "status":
        return prefs({ status: b.dataset.value });
      case "gift-close":
        f.me.quiet = true;
        f.earn = false;
        render();
        return void (await api("POST", "/api/launcher/social", { quiet: 1 }));
      case "earn-open":
        f.earn = true;
        return render();
      case "earn-link":
        await navigator.clipboard.writeText(f.me.earn.link);
        return toast("The link is copied: your friend downloads the launcher with it, and you get a reward");
      case "earn-pictures":
        return openSite("/en/account/friends/?kit=1#invite-kit");
      case "earn-all":
        return openSite("/en/account/referrals/");
      case "invite-link": {
        if (!f.me.invite) {
          const r = await api("GET", "/api/launcher/social");
          f.me.invite = r.invite;
        }
        await navigator.clipboard.writeText(`Add me as a friend on forum-minecraft.ru: ${f.me.invite}`);
        return toast("The invitation link is copied: send it to your friend");
      }
      case "add-open": {
        const form = document.getElementById("social-add");
        form.hidden = !form.hidden;
        if (!form.hidden) form.querySelector("input").focus();
        return;
      }
      case "friend-yes":
        card(`friend-${id}`, "");
      // falls through
      case "accept": {
        const r = await api("POST", "/api/launcher/friend", { id, follow: "1" });
        toast(r.message || "You are friends now");
        return load(true);
      }
      case "refuse": {
        card(`friend-${id}`, "");
        const r = await api("POST", "/api/launcher/friend", { id, follow: "no" });
        toast(r.message || "The request is declined");
        return load(true);
      }
      case "join":
      case "join-invite":
        card(`invite-${id}`, "");
        return join(id);
      case "ask":
        return ask(id);
      case "invite": {
        const fr = byId(id);
        if (fr) hub({ t: "invite", to: fr.name });
        return;
      }
      case "world-open":
        return f.lan ? openWorld() : askGame();
      case "world-copy":
        return copyWorld();
      case "world-close":
        lockWorld();
        if (f.game.running && f.lan) {
          f.game.last = { kind: "single" };
          report(f.game.last);
        }
        render();
        return toast("The world is closed to friends");
      case "top-mode":
        f.top.mode = b.dataset.value;
        render(true);
        return topLoad();
      case "top-scope":
      case "top-period":
        f.top[b.dataset.social.slice(4)] = b.dataset.value;
        f.top.data = null;
        f.top.xp = null;
        render(true);
        return topLoad(true);
      case "card":
        return openCard(id, b.dataset.name);
      case "card-back":
        f.card = null;
        return render(true);
      case "part": {
        const c = f.card;
        if (!b.dataset.sure) {
          c.asks = !c.asks;
          return render(true);
        }
        const r = await api("POST", "/api/launcher/friend", { id: String(c.id), follow: "0" });
        toast(r.message || "No longer among your friends");
        if (f.card === c) f.card = null;
        render(true);
        return load(true);
      }
      case "club-open":
        return openClub();
      case "top-pack": {
        f.open = false;
        render();
        const r = await invoke("browse", { section: "catalog", query: { id: Number(b.dataset.id) } });
        if (!r.items?.length) throw Error("The modpack is no longer published");
        await navigate("catalog");
        return resourceDialog(r.items[0]);
      }
      case "nearby-on":
        return nearbySwitch(true);
      case "nearby-off":
        return nearbySwitch(false);
      case "nearby-allow":
        return invoke("nearby_allow");
      case "near-join":
        return nearbyJoin(f.nearby.list[Number(b.dataset.i)]);
      case "near-add": {
        const x = f.nearby.list[Number(b.dataset.i)];
        if (!x) return;
        const r = await api("POST", "/api/launcher/friend", { name: x.name });
        toast(r.message || `The request is sent: ${x.name}`);
        return load(true);
      }
      case "world-link-open": {
        const form = document.getElementById("world-link");
        form.hidden = !form.hidden;
        if (!form.hidden) form.querySelector("input").focus();
        return;
      }
      case "let-in":
      case "deny":
        hub({ t: "answer-join", to: b.dataset.name, ok: b.dataset.social === "let-in" });
        card(b.dataset.card, "");
        // Into a closed world the invitation goes once it is open; the forum says so itself.
        if (b.dataset.social === "let-in" && mine()) toast(`${b.dataset.name} has got an invitation to your game`);
        if (b.dataset.social === "let-in" && f.lan && !f.world) return openWorld(true);
        return;
      case "card-close":
        return card(b.dataset.card, "");
      case "to-game":
        card("to-game", "");
        return invoke("game_front");
      case "login-approve": {
        const data = { id: b.dataset.login, deny: "1" };
        card(b.dataset.card, "");
        const r = await api("POST", "/api/launcher/login-approve", data);
        return toast(r.message || "Done");
      }
      case "chat": {
        const r = await api("POST", "/api/launcher/chat/open", { name: b.dataset.name });
        return openChat(r.id, b.dataset.name);
      }
      case "chat-open":
        return openChat(Number(id), b.dataset.name);
      case "support": {
        const chat = f.chats.find((c) => c.support);
        return chat ? openChat(chat.id, chat.name) : supportDialog();
      }
      case "news-open":
        return openNews();
      case "chat-back":
        f.chat = null;
        f.card = null;
        clearInterval(f.chatTimer);
        render();
        return load(true);
      case "chat-shut":
        if (b.dataset.sure) return closeChat(true);
        f.chat.asks = !f.chat.asks;
        return render(true);
      case "chat-reopen":
        return closeChat(false);
      case "site":
        return openSite(b.dataset.path);
      case "ask-helper":
        return helperAsk(b.dataset.q);
    }
  }
  async function openChat(id, name) {
    f.open = true;
    f.tab = "chats";
    const row = f.chats.find((c) => c.id === id);
    f.chat = { id, name, support: !!row?.support, closed: Number(row?.closed) || 0, since: 0 };
    f.messages = [];
    // The forum marks the conversation read as soon as it is opened.
    if (row?.unread) {
      f.unread = Math.max(0, f.unread - row.unread);
      row.unread = 0;
    }
    render();
    await fetchMessages();
    clearInterval(f.chatTimer);
    f.chatTimer = setInterval(() => {
      if (f.open && f.chat) fetchMessages().catch(() => {});
    }, 8000);
  }
  async function closeChat(on) {
    const chat = f.chat;
    const r = await api("POST", "/api/launcher/chat/act/block", { id: String(chat.id), on: String(on) });
    chat.closed = on ? 1 : 0;
    chat.asks = false;
    toast(r.message || "Done");
    if (f.chat === chat) render(true);
    return load(true);
  }
  // A sign-in elsewhere asks this launcher: the right number lets it in.
  function askLogin(m) {
    if (!/^[\da-f]{64}$/i.test(m?.id || "")) return;
    const id = `login-${m.id.slice(0, 16)}`;
    card(
      id,
      `<div class="actions">${icon("shield")}<div><span class="eyebrow">Signing in to the account</span><strong class="caller">Is it you signing in?</strong><small class="faint">${e(m.where || "Sign-in to the site")}</small></div></div><p class="ask-hint">Enter the number shown on the sign-in page</p><form class="ask-number" data-login-form data-login="${m.id}" data-card="${id}"><input name="number" inputmode="numeric" pattern="[0-9]{2}" maxlength="2" required autocomplete="off" placeholder="00" aria-label="Number from the sign-in page"><button class="btn primary">${icon("check")}Confirm</button></form><button class="btn ghost" data-social="login-approve" data-login="${m.id}" data-deny="1" data-card="${id}">It’s not me</button>`,
    );
    document.querySelector(`#${id} input`)?.focus();
    window.voiceTone?.([523, 784]);
    setTimeout(() => card(id, ""), 10 * 60 * 1000);
  }
  async function openNews() {
    f.open = true;
    f.tab = "chats";
    f.chat = { id: "news", name: "Notifications" };
    clearInterval(f.chatTimer);
    render();
    const r = await api("GET", "/api/launcher/news?read=1");
    f.news = (r.posts || []).slice().reverse();
    f.newsUnread = 0;
    f.newsLatest = r.posts?.[0]?.title || f.newsLatest;
    render(true);
  }
  async function fetchMessages() {
    const chat = f.chat;
    if (!chat) return;
    const last = f.messages.at(-1)?.id || 0;
    // Beside the new messages come those changed since the last look: a reaction, a message taken back.
    const rows = await api("GET", `/api/launcher/chat?id=${chat.id}${last ? `&after=${last}&since=${chat.since}` : ""}`);
    if (f.chat !== chat || !Array.isArray(rows) || (!rows.length && last)) return;
    for (const m of rows) chat.since = Math.max(chat.since, Number(m.view?.at) || 0);
    const log = document.getElementById("chat-log");
    if (!last || !log || panel()?.dataset.tab !== `chats:${chat.id}`) {
      if (!last) f.messages = rows;
      return render(true);
    }
    // They join the open conversation without redrawing the field being typed in.
    const low = log.scrollTop + log.clientHeight >= log.scrollHeight - 60;
    let more = false;
    for (const m of rows) {
      const at = f.messages.findIndex((x) => x.id === m.id);
      if (at < 0) {
        log.querySelector(".voice-note")?.remove();
        f.messages.push(m);
        log.insertAdjacentHTML("beforeend", bubble(m));
        more = true;
      } else if (JSON.stringify(f.messages[at].view) !== JSON.stringify(m.view)) {
        f.messages[at] = m;
        const old = log.querySelector(`[data-message-id="${Number(m.id)}"]`);
        if (old) old.outerHTML = bubble(m);
      }
    }
    lookAtPictures(log);
    talk().paint();
    if (more || low) log.scrollTop = log.scrollHeight;
  }
  async function helperAsk(q) {
    q = String(q || "").trim();
    if (q) f.helper.push({ own: true, text: q });
    render();
    const r = await api("GET", `/api/launcher/helper${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    if (Array.isArray(r.chips)) f.helperChips = r.chips;
    f.helper.push({ text: r.text || "", links: Array.isArray(r.links) ? r.links : [] });
    render(true);
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-social]");
    if (b) {
      ev.preventDefault();
      act(b).catch(failure);
      return;
    }
    // A call from the friends list opens the voice panel in place of this one.
    if (f.open && ev.target.closest('#social [data-voice="call"]')) {
      f.open = false;
      render();
    }
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (f.dirty && !typing()) render();
    }, 0);
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.id === "social-join") prefs({ join: ev.target.value }).catch(failure);
    if (ev.target.id === "social-activity") prefs({ activity: ev.target.checked ? "1" : "0" }).catch(failure);
  });
  document.addEventListener("submit", (ev) => {
    const form = ev.target;
    if (form.matches("[data-login-form]")) {
      ev.preventDefault();
      const number = String(new FormData(form).get("number") || "");
      card(form.dataset.card, "");
      api("POST", "/api/launcher/login-approve", { id: form.dataset.login, number })
        .then((r) => toast(r.message || "Done"))
        .catch(failure);
      return;
    }
    if (!["social-add", "world-link", "chat-send", "helper-send", "club-send", "social-inviter"].includes(form.id)) return;
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    (async () => {
      // The panel does not redraw itself under a hand that types, so a field that has done its work
      // is let go: a new friend would not appear in the list else.
      const done = () => {
        form.reset();
        form.hidden = true;
        document.activeElement?.blur?.();
      };
      if (form.id === "world-link") {
        await enterWorld(d.link);
        return done();
      }
      if (form.id === "social-add") {
        const r = await api("POST", "/api/launcher/friend", { name: String(d.name || "").trim() });
        toast(r.message || "Request sent");
        done();
        return load(true);
      }
      if (form.id === "social-inviter") {
        const r = await api("POST", "/api/launcher/social", { code: String(d.code || "").trim() });
        f.me.can_name = false;
        toast(r.message || "Saved");
        done();
        return render();
      }
      if (form.id === "helper-send") {
        form.reset();
        return helperAsk(d.q);
      }
      if (form.id === "club-send") {
        const body = String(d.body || "").trim();
        if (!body) return;
        await api("POST", "/api/launcher/club", { body });
        form.reset();
        await clubFetch(true);
        const log = document.getElementById("chat-log");
        if (log) log.scrollTop = log.scrollHeight;
        return form.querySelector("textarea")?.focus();
      }
      const body = String(d.body || "").trim();
      if (!body || !f.chat) return;
      await api("POST", "/api/launcher/chat/send", { id: String(f.chat.id), body });
      form.reset();
      talk().sync(form);
      await fetchMessages();
      form.querySelector("textarea")?.focus();
    })().catch(failure);
  });
  // Whoever goes to another window needs no way into the game any more.
  window.addEventListener("blur", () => card("to-game", ""));
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && f.open && !document.querySelector("dialog[open]")) {
      f.open = false;
      render();
    }
    // Enter sends, Shift+Enter starts a new line.
    if (ev.key === "Enter" && !ev.shiftKey && ev.target.matches?.("#chat-send textarea, #helper-send textarea, #club-send textarea")) {
      ev.preventDefault();
      ev.target.form.requestSubmit();
    }
  });

  window.social = {
    receive,
    render,
    dock: renderDock,
    open() {
      f.open = true;
      f.tab = "friends";
      render();
      load().catch(() => {});
    },
    toggle() {
      f.open = !f.open;
      render();
      if (f.open) load().catch(() => {});
    },
    async openSupport(id) {
      f.open = true;
      f.tab = "chats";
      await load(true).catch(() => {});
      const own = Number(id) || Number(f.chats.find((c) => c.support)?.id);
      return own ? openChat(own, "Support") : supportDialog();
    },
    async openFriend(id) {
      f.open = true;
      f.tab = "friends";
      render();
      await load(true).catch(() => {});
      const fr = byId(id);
      if (f.invites.has(Number(id)) || fr?.join === "join") return join(id);
      if (fr?.join === "ask") return ask(id);
      if (fr) toast(`${fr.name}: ${doing(fr).toLowerCase()}`);
    },
    // play() names the profile before Minecraft starts, so reports carry the modpack.
    launching(profile) {
      // Whoever starts a game by themselves does not want to go anywhere else.
      f.wish = null;
      f.was = undefined;
      f.game.id = profile?.id || "";
      f.game.profile = profile ? { resource: profile.resource || 0, game: profile.game, loader: profile.loader } : null;
    },
    // The game that runs gets the account of a player who signed in after its start.
    async lend() {
      if (!f.game.running || !f.game.id || !linked()) return;
      const lent = await invoke("game_account", { profile: f.game.id }).then(
        () => true,
        () => false,
      );
      if (!lent) return;
      card(
        "to-game",
        `<div class="actions">${art("chest")}<div><span class="eyebrow">The account is connected</span><strong class="caller">The game already knows about it</strong></div></div><div class="actions"><button class="btn primary" data-social="to-game">${icon("play")}To the game</button><button class="btn" data-social="card-close" data-card="to-game">Stay here</button></div>`,
      );
    },
    // A modpack has just been installed: a friend may be waiting in it.
    installed: () => granted("pack"),
    enterWorld: (link) => enterWorld(link),
    // The game tells by itself where the player is: its log is silent when they leave a server by
    // hand. A word sent a moment before the game went to another one is late.
    place(kind) {
      const g = f.game;
      if (!g.running || !g.last) return;
      if (kind === "menu" && ["server", "guest", "local"].includes(g.last.kind) && Date.now() - g.went > 2500) onGame({ kind: "menu" });
      else if (kind === "server" && g.last.kind === "menu" && g.way) onGame(g.way);
    },
    // What the game asks for over the voice line, and what it is told back.
    share: (port) => shareWorld(Number(port)),
    unshare() {
      lockWorld();
      if (f.game.running) report((f.game.last = { kind: "single" }));
      render();
    },
    visit: (name) => visitWorld(name),
    // The way into a friend's world is held only while the game goes there: for a game that has fallen it is
    // made anew, and the player's own profile is chosen after this visit too.
    back(visit) {
      const near = visit.near && f.nearby.list.find((x) => x.id === visit.near && x.world);
      if (!near && !visit.link) throw Error(`The world of ${visit.name} is no longer seen nearby. Wait a minute or ask ${visit.name} to press “Call”`);
      f.own = visit.mine || "";
      return near ? nearbyJoin(near) : enterWorld(visit.link, visit.known, visit.name);
    },
    // Where a game that was opened for «target» was when it ended: the same friend's world keeps
    // what was remembered at its start.
    was(target) {
      const at = f.game.running ? here() : f.was;
      return at === undefined || (at && target?.visit?.name === at.visit.name) ? target : at;
    },
    world: () => ({
      world: { open: !!f.world, link: f.world?.link || "", room: f.world?.room || "", guests: guests() },
      ...(f.guest ? { guest: { room: f.guest.room, port: f.guest.port || 0, address: f.guest.address || "", host: f.guest.host } } : {}),
      ...(f.visit ? { visit: f.visit } : {}),
    }),
    start(events) {
      events.listen("game-activity", (ev) => onGame(ev.payload));
      events.listen("world", (ev) => onWorld(ev.payload));
      events.listen("nearby", (ev) => {
        Object.assign(f.nearby, ev.payload);
        render();
      });
      setInterval(() => {
        if (f.open) load().catch(() => {});
      }, 30000);
      render();
    },
    reset() {
      // The world was open in the name of the account that has just been left.
      closeWorld();
      store("world-way", null);
      f.invites.clear();
      f.asked.clear();
      f.wish = null;
      clearInterval(f.chatTimer);
      f.talk?.close();
      attached.clear();
      panel()?.replaceChildren();
      f.club = emptyClub();
      f.top = emptyTop();
      f.card = null;
      f.messages = [];
      f.loaded = 0;
      f.loading = null;
      f.friends = [];
      f.requests = [];
      f.chats = [];
      f.unread = 0;
      f.chat = null;
      f.me = { status: "online", join: "friends", activity: true, invite: "" };
      f.open = false;
      render();
    },
  };
})();
