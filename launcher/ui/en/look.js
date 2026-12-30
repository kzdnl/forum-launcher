// Made of ../look.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
// The player of the launcher: the skin, the things worn and the ones being tried on. The
// lobby, the wardrobe and the visuals show the same player, drawn by the engine of the
// forum's pages (renderer.js), so a thing looks here as it does on the site and in the game.
const guestLook = { texture: "art/guest.png", model: "classic" };
const rarityNames = {
  common: "Normal",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  mythic: "Mythic",
};

function ownerKey() {
  return "wardrobe:" + (s.user || "local");
}
function validImage(data) {
  return (
    typeof data === "string" &&
    data.length < 1400000 &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(data)
  );
}
function currentLook() {
  return saved(ownerKey()) || {};
}

const dresser = (() => {
  const BARE = { version: "", wear: { look: {} }, worn: [], level: "", level_title: "" };
  // The player stands lower in the picture than on the pages of the forum: the platform
  // needs its room, and tall hats and wings need theirs.
  const VIEWS = { body: { yaw: 18, pitch: 8, dist: 5.1, y: 0.59 } };
  // What the strip of buttons under the player asks for.
  const ACTS = [
    ["stand", "user", "Stand"],
    ["run", "trail", "Run"],
    ["fly", "elytra", "Flight"],
    ["jump", "jump", "Jump"],
    ["swing", "sword", "Swing"],
    ["hit", "hit", "Strike"],
    ["shoot", "bow", "Shot"],
    ["die", "skull", "Death"],
  ];
  const tried = new Map();
  let owner = "",
    data = BARE,
    skin = null,
    asked = 0,
    retry = 0,
    heard = { who: "", at: 0 },
    page = {};

  const key = () => "wear:" + (s.user || "local");
  // What the forum last said the account wears. The launcher keeps it, so the player is
  // dressed at once and without a connection too.
  function now() {
    if (owner !== key()) {
      owner = key();
      const kept = saved(owner);
      data = kept?.wear?.look ? kept : { ...BARE, version: data.version };
      tried.clear();
    }
    return data;
  }
  function worn() {
    const look = skin || guestLook;
    return { ...now().wear, skin: new URL(look.texture, location.href).href, slim: look.model === "slim", name: s.nick || "", named: !!s.nick };
  }
  // Always by the common rules: they name the empty places too, and what was taken off leaves the player.
  const outfit = () => forumLooks.outfit(worn(), tried);

  function dress() {
    forumLooks.dress(outfit());
    document.dispatchEvent(new Event("dressed"));
  }

  /** Takes over what an answer of the forum says about the player. */
  function take(answer) {
    if (!answer?.wear?.look) return;
    const { version, wear, level = "", level_title = "" } = answer,
      list = answer.worn || [];
    const { version: old, wear: before } = now(),
      home = s.gameLook?.user === s.user ? s.gameLook : null;
    // The home page has a copy of the look with all the choices: what is changed elsewhere reaches it.
    if (home && answer.look) Object.assign(home, { look: answer.look, at: answer.at });
    else if (home && JSON.stringify(before.look) !== JSON.stringify(wear.look)) home.old = true;
    // The clocks of the forum and of this computer differ: what counts is how much is left.
    for (const w of list) if (w.trial) w.until = Date.now() + Number(w.trial_left) * 1000;
    data = { version, wear, worn: list, level, level_title };
    store(owner, data);
    if (answer.balance != null && s.account) {
      s.account.balance = answer.balance;
      identity();
    }
    dress();
    // New pictures came out on the forum: the stage opens them.
    if (old !== version && forumLooks.stage) stand(page);
  }

  /** Asks the forum what is worn, and with a shelf also for the things on it, narrowed by `more`. */
  async function ask(shelf = "", more = {}) {
    const who = key(),
      query = new URLSearchParams(Object.entries({ shelf, ...more }).filter(([, value]) => value));
    const answer = await invoke("forum", { method: "GET", path: `/api/launcher/wardrobe${shelf ? `?${query}` : ""}` });
    if (who === key()) take(answer);
    return answer;
  }
  /** Asks again when the last answer is old or was about somebody else. */
  function fresh(age = 300000) {
    if (heard.who === key() && Date.now() - heard.at < age) return;
    heard = { who: key(), at: Date.now() };
    ask().catch(() => (heard.at = 0));
  }
  /** The account leaves this computer: nothing of its wardrobe stays. */
  function forget() {
    localStorage.removeItem(key());
    s.gameLook = s.lookWait = null;
  }
  async function send(path, form) {
    const who = key();
    const answer = await invoke("forum", { method: "POST", path, data: form });
    if (who === key()) take(answer);
    return answer;
  }

  /* ——— The stage ——— */
  // Until the 3D is ready the stage shows the skin flat, behind a soft blur; where WebGL
  // is missing the flat player stays, on a block in the platform's colours.
  function flat(host) {
    const canvas = host.querySelector(".skin-front");
    if (!canvas) return;
    const look = skin || guestLook,
      image = new Image();
    image.onload = () => canvas.isConnected && forumLooks.front(canvas, image, look.model === "slim");
    image.src = look.texture;
  }
  const html = (label = "Your character. Drag to turn") =>
    `<div class="player-stage is-loading" id="skin-stage" data-stage-label="${e(label)}"><canvas class="skin-front" aria-hidden="true"></canvas><div class="plinth" aria-hidden="true">${backdrop.block()}</div><span class="nameplate">${e(s.nick || "")}</span></div>`;

  const acts = () =>
    `<div class="stage-acts" role="group" aria-label="What the character does">${ACTS.map(([key, ic, title]) => `<button type="button" data-act="${key}" aria-pressed="${key === "stand"}" aria-label="${title}" title="${title}">${icon(ic)}</button>`).join("")}<button type="button" data-action="stage-turn" aria-label="Turn its back or face to you" title="Turn">${icon("rotate-ccw")}</button></div>`;
  const mark = (name, emote) => $$(".stage-acts [data-act]").forEach((b) => b.setAttribute("aria-pressed", String(!emote && b.dataset.act === name)));

  async function stand(options = {}) {
    page = options;
    const host = $("#skin-stage"),
      turn = s.viewSeq;
    if (!host) return null;
    clearTimeout(retry);
    host.classList.toggle("is-loading", !host.classList.contains("is-live"));
    flat(host);
    try {
      // On the first start the launcher does not know yet which pictures are current.
      if (!now().version) await Promise.race([ask().catch(() => {}), new Promise((done) => setTimeout(done, 6000))]);
      await forumLooks.open(now().version);
    } catch {
      // No connection and nothing kept: the player comes when the forum answers.
      if (turn !== s.viewSeq || !host.isConnected) return null;
      host.classList.replace("is-loading", "is-flat");
      retry = setTimeout(() => host.isConnected && stand(options), 20000);
      return null;
    }
    const row = host.parentElement.querySelector(".stage-acts:not(.car-moves)");
    host.parentElement.querySelector(".car-bar")?.remove();
    const bar = row && forumLooks.carBar(row, icon("user"));
    try {
      const stage = await forumLooks.mount(host, {
        version: now().version,
        wear: outfit,
        stand: backdrop.stand(),
        hour: backdrop.light(),
        views: { ...VIEWS, ...options.views },
        wheel: options.wheel,
        onact: mark,
        onlook: (part, car) => bar?.(car),
      });
      if (!stage || turn !== s.viewSeq) return null;
      host.classList.remove("is-loading", "is-flat");
      host.classList.add("is-live");
      options.ready?.(stage);
      return stage;
    } catch (err) {
      console.warn("player stage", err);
      host.classList.replace("is-loading", "is-flat");
      return null;
    }
  }

  /** Turns the player to a thing and plays what shows it best. */
  function present(live) {
    const stage = forumLooks.stage;
    if (!stage || !live) return;
    if (live.part === "car") return void stage.park(live).catch(() => toast("The car did not load. Check the connection and try again"));
    const what = live.definition || live.id;
    stage.look(live.part === "skin" ? "body" : live.part, what, live.view);
    stage.act(forumLooks.actionOf(live.part, what), live.part === "emote" ? live.id : undefined);
  }
  function rest() {
    forumLooks.stage?.look("body");
    forumLooks.stage?.act("stand");
  }
  function act(name) {
    const part = forumLooks.VIEWS[name] || "body";
    forumLooks.stage?.look(part, outfit().look[part]);
    forumLooks.stage?.act(name);
  }

  /* ——— Trying things on ——— */
  function attempt(live, item, title) {
    if (!forumLooks.isUsed(live)) {
      forumLooks.tryOn(tried, live, { item, title });
      dress();
    }
    present(live);
  }
  function drop(slot) {
    if (tried.delete(slot)) dress();
  }
  function giveUp() {
    tried.clear();
    dress();
    rest();
  }
  /** A thing just put on is worn now, no longer tried. */
  function settle(item) {
    for (const [slot, x] of tried) if (x.item === item) tried.delete(slot);
    dress();
  }
  const trying = () => [...tried.values()].map((x) => x.title).filter(Boolean);

  /** Changes a setting of a worn thing at once; the page saves it a moment later. */
  function tune(slot, change) {
    const look = now().wear.look,
      sets = forumLooks.readTune(look.tune || "");
    if (change) sets[slot] = { size: 1, speed: 1, glow: 1, amount: 1, color: "", dye: "", ...sets[slot], ...change };
    else delete sets[slot];
    const line = forumLooks.writeTune(sets);
    data = { ...data, wear: { ...data.wear, look: { ...look, tune: line } } };
    forumLooks.dress(outfit());
    return line;
  }
  function put(change) {
    data = { ...now(), wear: { ...data.wear, ...change, look: { ...data.wear.look, ...change.look } } };
    forumLooks.dress(outfit());
  }

  /* ——— Small live pictures ——— */
  const liven = (root) => {
    const { skin: texture, slim, name, look } = worn();
    forumLooks.enliven(root, now().version, { skin: texture, slim, name: name || "Player", color: look.color }).catch(() => {});
    forumLooks.chests(root);
  };

  /* ——— The skin ——— */
  const skinIdentity = (look) => JSON.stringify([ownerKey(), s.nick, look.texture || "", look.model || "", look.skin || ""]);
  function show(look) {
    skin = look;
    faces();
    const host = $("#skin-stage");
    if (host) flat(host);
    dress();
  }
  async function load() {
    const rev = ++asked,
      look = currentLook(),
      id = skinIdentity(look),
      cache = saved("last-player-texture");
    if (validImage(look.texture)) return show(look);
    if (cache?.key === id && validImage(cache.value?.texture)) {
      show(cache.value);
      if (Date.now() - cache.time < 3600000) return;
    } else show(guestLook);
    if (!look.texture && ((s.user && !look.byNick) || (!s.user && !localStorage.getItem("nick")))) return;
    try {
      const found = await invoke("player_skin", { nick: s.nick, skin: look.texture || "", model: look.model || "classic" });
      if (rev !== asked || !validImage(found.texture)) return;
      show(found);
      store("last-player-texture", { key: id, time: Date.now(), value: found });
    } catch {
      /* The last texture remains usable offline. */
    }
  }
  function faces() {
    const image = new Image();
    image.onload = () => {
      for (const canvas of document.querySelectorAll(".avatar-face, .member-face")) {
        const c = canvas.getContext("2d"),
          k = image.width / 64;
        c.clearRect(0, 0, 8, 8);
        c.imageSmoothingEnabled = false;
        for (const x of [8, 40]) c.drawImage(image, x * k, 8 * k, 8 * k, 8 * k, 0, 0, 8, 8);
      }
    };
    image.src = (skin || guestLook).texture;
  }

  return {
    act, acts, ask, attempt, drop, faces, forget, fresh, giveUp, html, liven, load, now, outfit, present, put, rest, send, settle, stand, take, tried, trying, tune,
    get skin() {
      return skin;
    },
  };
})();
window.refreshFaces = dresser.faces;
// While Minecraft is open the launcher leaves the graphics card to the game.
forumLooks.busy = () => gameAhead();
// What was changed on the site meanwhile shows once the window is looked at again.
addEventListener("focus", () => ["home", "wardrobe", "visuals"].includes(s.tab) && dresser.fresh());

function acceptForumAccount(user) {
  s.user = user?.username || "";
  s.account = user || null;
  localStorage.setItem("forum-user", s.user);
  if (!s.user) return;
  const p = user.profile;
  store(ownerKey(), p?.look || { byNick: !!s.nick });
}

/* ——— The skin that goes into the game ——— */
// A player without Forum Client still sees the flat hat and the cape in their own game:
// the hat is drawn over the outer layer of the head, the cape goes as a file.
async function loadImage(src) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  return img;
}
function pngData(img, w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  draw(g, img);
  return c.toDataURL("image/png");
}
const clothFile = (path) => (/^\/(?:capes\/texture|cosmetics\/assets)\/[\w.-]+\.png(?:\?v=\w+)?$/.test(path || "") ? (window.forumAssetOrigin || SITE) + path : "");
window.gameLook = async () => {
  const look = dresser.skin;
  if (!look || (look !== guestLook && !validImage(look.texture))) return null;
  const out = { texture: look.texture, model: look.model },
    { wear } = dresser.now(),
    hat = clothFile(wear.hat),
    cape = clothFile(wear.cape);
  try {
    if (hat && look !== guestLook) {
      const [skin, top] = await Promise.all([loadImage(look.texture), loadImage(hat)]);
      if (skin.width === 64 && skin.height === 64)
        out.texture = pngData(skin, 64, 64, (g) => {
          g.drawImage(skin, 0, 0);
          g.drawImage(top, 32, 0, 32, 16, 32, 0, 32, 16);
        });
    }
    if (cape) out.cape = pngData(await loadImage(cape), 64, 32, (g, img) => g.drawImage(img, 0, 0, 64, 32));
  } catch {
    /* Cosmetics are optional: the game still starts with the plain skin. */
  }
  return out;
};

async function chooseSkin(choice, look) {
  if (s.user) acceptForumAccount(await invoke("save_appearance", { choice: { ...choice, nick: s.nick } }));
  else store(ownerKey(), look);
  dresser.tried.delete("skin");
  await dresser.load();
  toast("The skin is saved");
}
window.localPng = async function localPng(file) {
  if (!file || file.size > 73728) throw Error("Choose a PNG of 64 × 64 or 64 × 32, up to 72 KB");
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  if (!validImage(url)) throw Error("A PNG file is needed");
  const image = new Image();
  image.src = url;
  await image.decode();
  if (image.width !== 64 || ![32, 64].includes(image.height)) throw Error("A PNG of 64 × 64 or 64 × 32 is needed");
  // An empty fourth column of the right arm is how a skin with thin arms is told apart.
  let slim = false;
  if (image.height === 64)
    pngData(image, 64, 64, (g) => {
      g.drawImage(image, 0, 0);
      slim = g.getImageData(54, 20, 2, 12).data.every((v, i) => i % 4 !== 3 || v === 0);
    });
  dialog(
    "Model of the skin",
    `<form id="skin-model" class="stack"><label>Arms of the character<select name="model"><option value="classic">Usual, 4 pixels (Steve)</option><option value="slim"${slim ? " selected" : ""}>Slim, 3 pixels (Alex)</option></select></label><button class="btn primary">${icon("check")}Wear the skin</button></form>`,
  );
  window.pendingSkin = url;
};
