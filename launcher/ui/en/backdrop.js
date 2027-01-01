// Made of ../backdrop.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
/* ——— Lobby backdrops ———
   The lobby and the dressing room stand in a place photographed in the game itself, all
   round, at several hours (tools/scenery): a lake shore with a farm, cherries and a
   waterfall. The view turns slowly around the player. The skies of mcDev Visuals stand
   over the same shore, just as they look in the game. A launcher with no saved choice
   opens on the view of mcDev itself: its sign over a sea of clouds at night, drawn as it
   goes (scene.js, made of frontend/scene-live.mjs). It stands still behind the player.
   The player stands on a platform that suits the place, unless a platform of one's own is
   chosen: then it stays whatever the place. light is the hour for the player and for the
   land under a sky; from is where the turn begins, in degrees; falls is what the game
   itself lets fall or fly there; tone is the colour the launcher takes from the place
   (theme.js). A picture of the player's own stands there as it is, without the turn. */
const BACKDROPS = forumDecor.PLACES;

// Platforms under the player: pieces of the game's world, built by stands.js. The block is
// the picture on the chip and what stands under the flat player where WebGL is missing.
const STANDS = [
  { id: "grass", title: "Lake shore", block: "grass_block" },
  { id: "isle", title: "Floating island", block: "flowering_azalea" },
  { id: "cloud", title: "Cloud", block: "white_wool" },
  { id: "sand", title: "Desert", block: "sand" },
  { id: "planks", title: "Pier with a lantern", block: "spruce_planks" },
  { id: "blossom", title: "Cherry glade", block: "cherry_leaves" },
  { id: "snow", title: "Snowy hill", block: "snow_block" },
  { id: "ice", title: "The ice box", block: "packed_ice" },
  { id: "neon", title: "Glowing slab", block: "pearlescent_froglight" },
  { id: "magma", title: "The Nether", block: "magma_block" },
  { id: "amethyst", title: "Amethyst geode", block: "amethyst_block" },
  { id: "end", title: "Island of the End", block: "end_stone" },
  { id: "quartz", title: "Quartz pedestal", block: "chiseled_quartz_block" },
  { id: "moon", title: "Moonstone", block: "tuff" },
];

// The player's own picture. It stays in the launcher's storage on this device: the picture as
// it is shown, a small one for its card, and what was read off it for the light and the colours.
const ownPicture = (() => {
  const LARGEST = 40 * 1024 * 1024;
  let now = null;
  async function ask(mode, act) {
    const db = await new Promise((done, fail) => {
      const r = indexedDB.open("forum-launcher", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pictures");
      r.onsuccess = () => done(r.result);
      r.onerror = () => fail(r.error);
    });
    try {
      return await new Promise((done, fail) => {
        const r = act(db.transaction("pictures", mode).objectStore("pictures"));
        r.onsuccess = () => done(r.result);
        r.onerror = () => fail(r.error);
      });
    } finally {
      db.close();
    }
  }
  function hold(kept) {
    for (const url of [now?.url, now?.small]) if (url) URL.revokeObjectURL(url);
    now = kept && { ...kept, url: URL.createObjectURL(kept.whole), small: URL.createObjectURL(kept.card) };
  }
  // The hour by how bright the picture is, and the colour that fills the most of it.
  function read(picture) {
    const c = Object.assign(document.createElement("canvas"), { width: 48, height: 30 }).getContext("2d", { willReadFrequently: true });
    c.drawImage(picture, 0, 0, 48, 30);
    const { data } = c.getImageData(0, 0, 48, 30);
    const hues = Array.from({ length: 24 }, () => ({ weight: 0, x: 0, y: 0 }));
    let bright = 0;
    for (let i = 0; i < data.length; i += 4) {
      const p = theme.parts(`#${[0, 1, 2].map((k) => data[i + k].toString(16).padStart(2, "0")).join("")}`);
      bright += p.l;
      const bin = hues[Math.floor(((p.h + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 12)) % 24];
      const weight = p.c * p.c;
      bin.weight += weight;
      bin.x += Math.cos(p.h) * weight;
      bin.y += Math.sin(p.h) * weight;
    }
    bright /= data.length / 4;
    // Neighbouring hues count together: a sunset is not split between orange and red.
    const sum = (i) => [23, 0, 1].reduce((n, d) => n + hues[(i + d) % 24].weight, 0);
    const best = hues[hues.map((_, i) => i).sort((a, b) => sum(b) - sum(a))[0]];
    const grey = best.weight < 0.35;
    return {
      light: bright < 0.34 ? "night" : bright < 0.56 ? "evening" : "day",
      tone: theme.hex({ l: 0.76, c: grey ? 0.02 : 0.15, h: Math.atan2(best.y, best.x) }),
    };
  }
  const shrunk = (picture, w, h, quality) =>
    new Promise((done, fail) => {
      const k = Math.min(1, Math.max(w / picture.width, h / picture.height));
      const canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(picture.width * k)), height: Math.max(1, Math.round(picture.height * k)) });
      const c = canvas.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(picture, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? done(blob) : fail(Error("The picture could not be saved"))), "image/webp", quality);
    });
  async function take(file) {
    if (file.size > LARGEST) throw Error("The picture is larger than 40 MB. Take a smaller file");
    const picture = await createImageBitmap(file).catch(() => {
      throw Error("This is not a picture, or the file is damaged. PNG, JPEG, WebP, AVIF and GIF will do");
    });
    if (Math.min(picture.width, picture.height) < 200) throw Error("The picture is too small: it needs at least 200 pixels on each side");
    const kept = { whole: await shrunk(picture, 2560, 1440, 0.88), card: await shrunk(picture, 320, 200, 0.8), at: [50, 50], ...read(picture) };
    picture.close();
    await ask("readwrite", (box) => box.put(kept, "lobby"));
    hold(kept);
  }
  return {
    get now() {
      return now;
    },
    take,
    async load() {
      hold(await ask("readonly", (box) => box.get("lobby")).catch(() => null));
    },
    async drop() {
      await ask("readwrite", (box) => box.delete("lobby"));
      hold(null);
    },
    // The place the lobby keeps in sight when the window is not of the picture's shape.
    async look(x, y) {
      now.at = [Math.round(x), Math.round(y)];
      const { whole, card, at, light, tone } = now;
      await ask("readwrite", (box) => box.put({ whole, card, at, light, tone }, "lobby"));
    },
  };
})();

const backdrop = (() => {
  const place = (id) => (id === "own" && ownPicture.now ? { title: "Your own picture", stand: "quartz", ...ownPicture.now } : BACKDROPS.find((b) => b.id === id));
  const chosen = () => (place(s.settings.backdrop) ? s.settings.backdrop : "mcdev");
  // The platform: one's own choice, or the one that suits the background.
  const stand = (id = chosen()) => {
    const own = s.settings.stand;
    if (STANDS.some((x) => x.id === own)) return own;
    return suits(id);
  };
  // The view of mcDev lies in snow as long as the site's does, from December to February, and so
  // does what the player stands on there.
  const winter = () => [11, 0, 1].includes(new Date().getMonth());
  const suits = (id) => (place(id)?.live && winter() ? "snow" : place(id)?.stand || "grass");
  const light = (id = chosen()) => place(id)?.light || "evening";
  const tone = () => place(chosen()).tone;
  // A little block in the platform's colours, a pixel brighter on top.
  const block = (id = stand()) => px.art((STANDS.find((x) => x.id === id) || STANDS[0]).block);
  // The pictures of the four hours lie in the launcher; the other places, the skies and the
  // land that is cut out for them come from the site and stay in the cache.
  const site = () => window.forumAssetOrigin || SITE;
  function pictures(b, small) {
    if (b.scene?.startsWith("lake-")) return [["scene-land", `art/scene/${b.scene}${small ? "-s" : ""}.webp`]];
    if (b.scene) return [["scene-land", `${site()}/static/looks/scene/${b.scene}${small ? "-soft" : ""}.webp`]];
    const land = `${site()}/static/looks/scene/lake-${b.light === "dawn" ? "evening" : b.light}-cut${small ? "-s" : ""}.webp`;
    return [
      ["scene-sky", `${site()}/api/launcher/visuals/${small ? "sky" : "backdrop"}/${b.id.slice(4)}?v=2`],
      ["scene-land", land],
    ];
  }
  const snowy = () => (winter() ? " is-snowy" : "");
  // Two copies of a whole turn slide by one of them, so the turn never ends.
  const track = (b, small) => {
    if (b.live) return small ? `<i class="scene-still${snowy()}" data-hour="${b.live}"></i>` : `<mc-scene class="hero-scene${snowy()}" tone="${b.live}" lay><i></i></mc-scene>`;
    const copy = `<span class="scene-copy">${pictures(b, small)
      .map(([cls, src]) => `<img class="${cls}" src="${src}" alt="" decoding="async" draggable="false">`)
      .join("")}</span>`;
    return `<span class="scene-track"${b.swing ? " data-swing" : ""} data-css="--from:${(b.from / 360).toFixed(4)}">${copy}${copy}</span>`;
  };
  // Petals, fireflies: a few of the game's own particles, spread by the golden ratio.
  function falling(kind) {
    if (!kind) return "";
    const n = kind === "petals" ? 16 : 14;
    let html = "";
    for (let i = 0; i < n; i++) {
      const r = (k) => (i * 0.6180339887 + k * 0.7548776662 + (i * k * 0.137)) % 1;
      html += `<i data-css="left:${(r(1) * 100).toFixed(1)}%;top:${(38 + r(2) * 44).toFixed(1)}%;--n:${i % 12};--d:${(9 + r(3) * 9).toFixed(1)}s;--delay:-${(r(4) * 18).toFixed(1)}s;--x:${Math.round((r(5) - 0.35) * 220)}px;--k:${(1.6 + r(6) * 1.4).toFixed(2)}"></i>`;
    }
    return `<span class="falling" data-kind="${kind}">${html}</span>`;
  }

  /** A sky of mcDev Visuals over the shore, or the game's own sky: a picture of a card. The launcher's
      own view stands where no sky has been chosen. */
  const view = (theme, hour, cls = "") => {
    const b = theme === "mcdev" ? place(theme) : /^[a-z]+$/.test(theme || "") ? BACKDROPS.find((x) => x.id === `sky:${theme}`) || { id: `sky:${theme}`, light: hour, from: 150 } : { scene: `lake-${hour}`, light: hour, from: 60 };
    return `<span class="scene-view ${cls}" data-light="${b.light}">${track(b, !/hub-sky|dialog-sky/.test(cls))}</span>`;
  };

  const picture = (b, small) => `<img class="scene-own" src="${small ? b.small : b.url}" alt="" decoding="async" draggable="false" data-css="object-position:${b.at[0]}% ${b.at[1]}%">`;
  function html(id = chosen()) {
    const b = place(id) || BACKDROPS[0];
    if (b.url) return `<div class="stage-bg" data-light="${b.light}" aria-hidden="true">${picture(b)}</div>`;
    return `<div class="stage-bg" data-light="${b.light}" aria-hidden="true">${track(b)}${falling(b.falls)}</div>`;
  }
  const still = () => document.documentElement.classList.contains("quiet") || matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The player's own picture: chosen, moved about and changed on its card.
  function ownCard(id) {
    const own = ownPicture.now;
    const file = `<input type="file" accept="image/*" data-own-picture hidden>`;
    if (!own)
      return `<label class="theme-card backdrop-card own-card" tabindex="0" role="button"><span class="scene-view own-empty">${icon("image")}</span><span class="theme-copy"><strong>Your own picture</strong><small>Choose a file: it stays on this device</small></span>${file}</label>`;
    const on = id === "own";
    return `<div class="own-card"><button type="button" class="theme-card backdrop-card" data-backdrop="own" aria-pressed="${on}"><span class="scene-view" data-light="${own.light}"${on ? " data-own-look" : ""}>${picture(own, true)}${on ? `<i class="own-at" data-css="left:${own.at[0]}%;top:${own.at[1]}%"></i>` : ""}</span><span class="theme-copy"><strong>Your own picture</strong><small>${on ? "Press the picture where its main part is" : "Kept on this device"}</small></span>${on ? `<span class="theme-check">${icon("check")}</span>` : ""}</button><div class="own-acts"><label class="btn small" tabindex="0" role="button">${icon("image")}Another${file}</label><button type="button" class="btn small ghost" data-own-drop aria-label="Remove your picture" title="Remove your picture">${icon("trash")}</button></div></div>`;
  }

  // The picker: a card per place with a small live view of it.
  function picker() {
    const id = chosen();
    return `<div class="backdrop-grid" role="group" aria-label="Background of the lobby">${ownCard(id)}${BACKDROPS.map(
      (b) =>
        `<button type="button" class="theme-card backdrop-card" data-backdrop="${b.id}" aria-pressed="${b.id === id}"><span class="scene-view" data-light="${b.light}">${track(b, true)}</span><span class="theme-copy"><strong>${b.title}</strong><small>${b.hint}</small></span>${b.id === id ? `<span class="theme-check">${icon("check")}</span>` : ""}</button>`,
    ).join("")}</div>`;
  }

  // The platforms: "Под фон" follows the background, the others stay put.
  function standPicker() {
    const own = STANDS.some((x) => x.id === s.settings.stand) ? s.settings.stand : "";
    const auto = STANDS.find((x) => x.id === suits(chosen())) || STANDS[0];
    const chip = (id, x, label) => `<button type="button" class="stand-chip" data-stand="${id}" aria-pressed="${own === (id === "auto" ? "" : id)}">${px.art(x.block, "stand-cube")}<span>${label}</span></button>`;
    return `<div class="stand-grid" role="group" aria-label="Platform under the character">${chip("auto", auto, `Match the background · ${auto.title}`)}${STANDS.map((x) => chip(x.id, x, x.title)).join("")}</div>`;
  }

  // Shows the background and the platform wherever a stage is on screen.
  function apply() {
    const id = chosen(),
      kind = stand(id);
    document.querySelectorAll(".lobby > .stage-bg, .dressing-scene > .stage-bg, .fc-scene > .stage-bg").forEach((el) => {
      el.outerHTML = html(id);
    });
    document.querySelectorAll(".backdrop-grid").forEach((grid) => {
      grid.outerHTML = picker();
    });
    document.querySelectorAll(".stand-grid").forEach((grid) => {
      grid.outerHTML = standPicker();
    });
    document.querySelectorAll(".plinth").forEach((el) => {
      el.innerHTML = block(kind);
    });
    document.querySelectorAll("[data-scene-title]").forEach((el) => {
      el.title = `Background: ${title()}. Change the background and the platform`;
    });
    if (s.settings.theme?.id === "backdrop") theme.apply();
    forumLooks.platform(kind);
    forumLooks.stage?.go(null, light(id));
  }
  function choose(id) {
    if (!place(id)) return;
    s.settings.backdrop = id;
    store("settings", s.settings);
    apply();
    decorSync.changed();
  }
  function chooseStand(id) {
    if (id !== "auto" && !STANDS.some((x) => x.id === id)) return;
    s.settings.stand = id === "auto" ? "" : id;
    store("settings", s.settings);
    apply();
    decorSync.changed();
  }
  // The arrows by the player go through the backgrounds in turn.
  function step(by) {
    const all = [...(ownPicture.now ? ["own"] : []), ...BACKDROPS.map((b) => b.id)];
    choose(all[(all.indexOf(chosen()) + by + all.length) % all.length]);
  }
  const title = () => place(chosen()).title;

  return { apply, html, view, picker, standPicker, choose, chooseStand, step, stand, block, light, title, tone, still };
})();

// Without the site a sky cannot come: the shore stays, whole, as the launcher has it.
document.addEventListener(
  "error",
  (ev) => {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement) || !img.closest(".scene-copy") || img.src.includes("art/scene/")) return;
    if (img.classList.contains("scene-sky")) img.hidden = true;
    img.closest(".scene-track").removeAttribute("data-swing");
    const light = img.closest("[data-light]")?.dataset.light || "evening";
    img.parentElement.querySelector(".scene-land").src = `art/scene/lake-${light}${img.closest(".stage-bg") ? "" : "-s"}.webp`;
  },
  true,
);

document.addEventListener("change", async (ev) => {
  const file = ev.target.matches?.("[data-own-picture]") && ev.target.files[0];
  if (!file) return;
  // A large photograph takes a moment on a slow computer.
  const card = ev.target.closest(".own-card");
  card.setAttribute("aria-busy", "true");
  card.querySelector("small").textContent = "Preparing the picture…";
  try {
    await ownPicture.take(file);
    backdrop.choose("own");
  } catch (err) {
    toast(String(err?.message || err), true);
    backdrop.apply();
  }
});
document.addEventListener("keydown", (ev) => {
  if (!["Enter", " "].includes(ev.key) || !ev.target.matches?.("label[role=button]")) return;
  ev.preventDefault();
  ev.target.click();
});
document.addEventListener("click", async (ev) => {
  const look = ev.target.closest?.("[data-own-look]");
  if (look && ev.detail) {
    const box = look.getBoundingClientRect();
    await ownPicture.look(((ev.clientX - box.left) / box.width) * 100, ((ev.clientY - box.top) / box.height) * 100);
    return backdrop.apply();
  }
  if (ev.target.closest?.("[data-own-drop]")) {
    await ownPicture.drop();
    return backdrop.choose("mcdev");
  }
  const card = ev.target.closest?.("[data-backdrop]");
  if (card) backdrop.choose(card.dataset.backdrop);
  const chip = ev.target.closest?.("[data-stand]");
  if (chip?.classList.contains("stand-chip")) backdrop.chooseStand(chip.dataset.stand);
  const arrow = ev.target.closest?.("[data-scene-step]");
  if (arrow) backdrop.step(Number(arrow.dataset.sceneStep) || 1);
});
