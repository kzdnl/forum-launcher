// Made of ../theme.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
/* ——— The launcher's colours ———
   Every surface and accent of the window is a token of style.css. A theme names two colours,
   the accent and the tone of the panels, and the tokens are worked out from the launcher's own
   ones: each keeps its step of lightness and takes the hue of the theme. So the window stays
   as deep and as readable as it was drawn, whatever the player picks. */
const { THEMES } = forumDecor;

const theme = (() => {
  // The tokens that take the tone of the panels, as style.css has them.
  const SURFACES = {
    "--bg": "#0a0c11", "--bg-2": "#0d1017", "--panel": "#131823", "--panel-2": "#192031", "--raised": "#232b3d", "--raised-2": "#2c364c",
    "--slot": "#0b0e15", "--pit": "#070a10", "--edge": "#030407", "--line": "#262e40", "--rim": "#3a4459", "--track": "#2b3245", "--thumb": "#2f3850",
    "--well": "#0a0f1a", "--well-hi": "#111a2c", "--glow": "#14213a",
  };
  const WORDS = { "--muted": "#b3bac7", "--faint": "#828b9c" };
  // The same colours as three numbers, for the places that lay them thinly over a picture.
  const THIN = { "--bg-rgb": "--bg", "--bg-2-rgb": "--bg-2", "--panel-rgb": "--panel", "--accent-rgb": "--accent", "--accent-hi-rgb": "--accent-hi", "--accent-deep-rgb": "--accent-deep" };

  const { between, channels, isColour: colour, parts, hex, glow, contrast } = forumDecor;
  // As light as it must be to read on a surface.
  function readable(c, on, least) {
    let out = hex(c);
    while (contrast(out, on) < least && c.l < 0.97) out = hex((c = { ...c, l: c.l + 0.02 }));
    return out;
  }

  /** The tokens of a theme: { accent, tone, tint, depth }. */
  function tokens({ accent, tone, tint = 1, depth = 1 }) {
    const out = {};
    const t = parts(tone);
    // A grey tone makes grey panels.
    const strength = tint * between(t.c / 0.1, 0, 1);
    for (const [name, own] of Object.entries(SURFACES)) {
      const c = parts(own);
      out[name] = hex({ l: c.l * depth, c: c.c * strength * depth, h: t.h });
    }
    // Frames of the fields, rails and lines stay visible in the deepest theme too.
    for (const [name, least] of [["--rim", 1.75], ["--thumb", 1.4], ["--track", 1.35], ["--raised", 1.2], ["--line", 1.18]])
      out[name] = readable(parts(out[name]), out["--panel"], least);
    for (const [name, own] of Object.entries(WORDS)) {
      const c = parts(own);
      out[name] = readable({ l: c.l, c: c.c * strength, h: t.h }, out["--panel-2"], name === "--muted" ? 7 : 4.6);
    }
    // The accent is a word on the panels as well as a button: it must stand out on both.
    const a = parts(accent);
    out["--accent"] = readable({ ...a, l: Math.max(a.l, 0.6) }, out["--panel-2"], 5);
    const real = parts(out["--accent"]);
    out["--accent-hi"] = hex({ l: Math.min(0.95, real.l + 0.105), c: real.c * 0.72, h: real.h });
    // White words stand on this one.
    let low = { l: real.l - 0.22, c: real.c * 0.95, h: real.h };
    while (contrast(hex(low), "#ffffff") < 5) low = { ...low, l: low.l - 0.02 };
    out["--accent-lo"] = hex(low);
    out["--accent-deep"] = hex({ l: 0.33, c: real.c * 0.66, h: real.h });
    out["--accent-ink"] = hex({ l: 0.17, c: Math.min(0.035, real.c), h: real.h });
    // White words on a button of the accent, and dark ones where the accent is nearly white itself.
    const pale = glow(out["--accent"]) > 0.43;
    out["--accent-word"] = pale ? out["--accent-ink"] : "#ffffff";
    out["--accent-word-shade"] = pale ? "rgb(255 255 255 / 0.4)" : `rgb(${channels(out["--accent-deep"]).join(" ")} / 0.7)`;
    for (const [name, of] of Object.entries(THIN)) out[name] = channels(out[of]).join(" ");
    return out;
  }

  /** What the player has picked: a known theme, or two colours of their own. */
  function picked() {
    const x = s.settings.theme;
    const id = THEMES.some((t) => t.id === x?.id) ? x.id : "diamond";
    const own = forumDecor.own(x?.own);
    return { id, own };
  }
  // "Под фон" takes the colour of the place behind the player, "Под наряд" that of the worn things.
  const colours = (id, own = picked().own) => forumDecor.colours({ theme: id, own, place: "own", tone: backdrop.tone() }, dresser.now().wear?.look?.color);
  let worn = [];
  function apply() {
    const { id, own } = picked();
    const root = document.documentElement;
    for (const name of worn) root.style.removeProperty(name);
    worn = [];
    root.dataset.theme = id;
    // The launcher's own colours are those of style.css, to the last shade.
    if (id !== "diamond") {
      const set = tokens(colours(id, own));
      for (const [name, value] of Object.entries(set)) root.style.setProperty(name, value);
      worn = Object.keys(set);
    }
    for (const grid of document.querySelectorAll(".look-grid")) grid.outerHTML = picker();
  }
  function choose(id) {
    s.settings.theme = { ...picked(), id };
    store("settings", s.settings);
    apply();
    decorSync.changed();
    const box = document.querySelector("#own-colours");
    if (box) box.hidden = id !== "own";
  }
  function mix(key, value) {
    const now = picked();
    now.own[key] = colour(value) ? value.toLowerCase() : Number(value);
    s.settings.theme = { id: "own", own: now.own };
    store("settings", s.settings);
    apply();
    decorSync.changed();
  }

  // A card shows the theme on a small window of its own.
  function picker() {
    const now = picked();
    return `<div class="look-grid" role="group" aria-label="Colors of the launcher">${THEMES.map((t) => {
      const css = Object.entries(tokens(colours(t.id, now.own)))
        .map(([k, v]) => `${k}:${v}`)
        .join(";");
      return `<button type="button" class="look-card" data-theme-id="${t.id}" aria-pressed="${t.id === now.id}" data-css="${css}"><span class="look-window" aria-hidden="true"><i></i><b></b><b></b><u></u></span><span class="look-copy"><strong>${t.title}</strong><small>${t.hint}</small></span></button>`;
    }).join("")}</div>`;
  }
  function panel() {
    const { id, own } = picked();
    return `<section class="panel stack settings-wide" id="looks-panel"><h3>Colors</h3>${picker()}<div class="own-colours" id="own-colours"${id === "own" ? "" : " hidden"}>
      <label><span>Buttons and links</span><input type="color" data-theme-mix="accent" value="${own.accent}"></label>
      <label><span>Panels</span><input type="color" data-theme-mix="tone" value="${own.tone}"></label>
      <label><span>Richness of the panels</span><input type="range" min="0" max="2" step="0.05" data-theme-mix="tint" value="${own.tint}"></label>
      <label><span>Depth: darker — lighter</span><input type="range" min="0.4" max="1.3" step="0.05" data-theme-mix="depth" value="${own.depth}"></label>
      <p class="faint">The launcher lightens a color of buttons that is too dark by itself, so that the words can be read.</p></div>${decorSync.row()}</section>`;
  }

  document.addEventListener("click", (ev) => {
    const card = ev.target.closest?.("[data-theme-id]");
    if (!card) return;
    choose(card.dataset.themeId);
    // The grid was drawn anew: the keyboard stays on the card it pressed.
    document.querySelector(`[data-theme-id="${card.dataset.themeId}"]`)?.focus({ preventScroll: true });
  });
  document.addEventListener("input", (ev) => {
    const key = ev.target.dataset?.themeMix;
    if (key) mix(key, ev.target.value);
  });

  // "Под наряд" follows what the player puts on.
  document.addEventListener("dressed", () => picked().id === "outfit" && apply());

  return { apply, panel, picked, tokens, contrast, parts, hex };
})();

/* ——— The same look on the site ———
   The colours, the place and the platform lie with the account (internal/app/decor.go): what is
   chosen here goes there, and what was chosen on the site or on another device is put on when
   the launcher is on the screen again. A change made without a connection waits for one. */
const decorSync = (() => {
  const kept = () => s.settings.decor || {};
  const keep = (change) => {
    s.settings.decor = { ...kept(), ...change };
    store("settings", s.settings);
  };
  const both = () => kept().both !== false;
  let timer = 0,
    asked = 0;

  function look() {
    const { id, own } = theme.picked(),
      place = s.settings.backdrop || "";
    return {
      theme: id === "diamond" ? "" : id,
      ...(id === "own" && { own }),
      place,
      ...(place === "own" && ownPicture.now && { tone: ownPicture.now.tone }),
      stand: s.settings.stand || "auto",
    };
  }
  async function send() {
    clearTimeout(timer);
    if (!s.user || !kept().waits) return;
    const sent = JSON.stringify(look());
    try {
      const { decor } = await invoke("forum", { method: "POST", path: "/api/launcher/decor", data: { where: both() ? "both" : "client", look: sent } });
      // What was changed meanwhile goes with the next one.
      keep({ at: decor.at, waits: sent !== JSON.stringify(look()) });
      if (kept().waits) changed();
    } catch {
      /* It stays marked and goes when the forum answers again. */
    }
  }
  /** The player changed the look here. A slider is moved many times: only where it stops counts. */
  function changed() {
    // Without an account the look is this launcher's alone, and signing in brings the account's.
    if (!s.user) return;
    keep({ waits: true });
    clearTimeout(timer);
    timer = setTimeout(send, 900);
  }
  /** Puts on what the account has, unless the change made here has not reached it yet. */
  function take(decor) {
    if (kept().waits) return send();
    if (!decor || decor.at === kept().at) return;
    keep({ at: decor.at, both: decor.both });
    const x = decor.client;
    if (x) {
      s.settings.theme = { ...theme.picked(), id: x.theme || "diamond", ...(x.own && { own: x.own }) };
      // A picture of one's own lies on the device where it was chosen.
      if (x.place !== "own" || ownPicture.now) s.settings.backdrop = x.place || "";
      s.settings.stand = !x.stand || x.stand === "auto" ? "" : x.stand;
      store("settings", s.settings);
    }
    backdrop.apply();
    theme.apply();
    for (const box of document.querySelectorAll("[data-decor-both]")) box.checked = both();
  }
  async function ask() {
    if (!s.user || Date.now() - asked < 20000) return;
    asked = Date.now();
    const answer = await invoke("forum", { method: "GET", path: "/api/launcher/decor" }).catch(() => null);
    if (answer) take(answer.decor);
  }
  const row = () => (s.user ? `<label class="check"><input type="checkbox" data-decor-both ${both() ? "checked" : ""}> Change the look of the site along with the launcher</label>` : `<p class="faint" data-css="font-size:13px">Sign in to your forum account, and the site can look the same.</p>`);

  document.addEventListener("change", (ev) => {
    if (!ev.target.matches?.("[data-decor-both]")) return;
    keep({ both: ev.target.checked });
    changed();
  });
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && ask());
  addEventListener("focus", ask);
  return { changed, take, row };
})();
