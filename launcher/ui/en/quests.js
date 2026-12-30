// Made of ../quests.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
// The quests of the day. A slot beside the play button says what is left for today and opens
// a window with the gift of the day, the quests and the rewards of the season. The forum
// counts everything; here it is shown, and the rewards are asked for.
const quests = (() => {
  const state = { board: null, who: "", at: 0, open: 0, won: [], drawn: new Map(), said: new Map(), busy: false };
  const VIEWS = { winter: "winter-dark", spring: "home-dark", summer: "lake", autumn: "valley" };
  const word = wordFor;
  const who = () => s.user || "guest";
  const board = () => (state.who === who() ? state.board : null);
  // Where a quest leads inside the launcher. The others open on the forum.
  const PLACES = {
    mods: () => navigate("catalog", { kind: "mod" }),
    builds: () => navigate("catalog", { kind: "modpack" }),
    packs: () => navigate("catalog", { kind: "resourcepack" }),
    servers: () => navigate("servers"),
    skins: () => navigate("wardrobe", { closet: "skin" }),
    try: () => navigate("wardrobe"),
    dress: () => navigate("wardrobe"),
    friend: () => (close(), window.social?.open()),
    play: () => navigate("home"),
    emote: () => navigate("wardrobe", { closet: "emote" }),
  };
  // A card opened here counts as the page of the same thing on the forum.
  const SEEN = { mods: "resource", builds: "resource", packs: "resource", servers: "server", skins: "skin" };

  async function load(age = 60000) {
    if (board() && Date.now() - state.at < age) return board();
    const asked = who();
    const answer = await invoke("forum", { method: "GET", path: "/api/launcher/quests" });
    if (asked === who() && answer?.quests) take(answer);
    return board();
  }
  function take(answer) {
    Object.assign(state, { board: answer, who: who(), at: Date.now() });
    dock();
    if (state.open === s.dialogSeq && $("#quests-box")) draw();
    document.dispatchEvent(new Event("quests"));
  }

  /* ——— The slot beside the play button ——— */
  function slot() {
    const b = board();
    if (!b) return { art: art("gift"), title: "Daily quests", note: "A gift every day", pips: [] };
    const pips = b.quests.map((q) => q.done);
    if (!b.signed) return { art: art("gift"), title: "Daily quests", note: "A gift for signing in", pips: [], call: true };
    if (!b.fit) return { art: art("gift"), title: "Daily quests", note: "Confirm your email", pips };
    if (!b.day.claimed) return { art: art("gift"), title: "Gift of the day", note: "Can be taken", pips, call: true };
    if (b.waiting > 0) return { art: art("chest"), title: "A reward is waiting", note: `${count(b.waiting)} ${word(b.waiting, "reward","rewards","rewards")}`, pips, call: true };
    const next = b.quests.find((q) => !q.done);
    if (!next) return { art: art("sparkle"), title: "Everything is ready", note: "New quests at midnight", pips };
    return { art: item(next.art), title: next.title, note: `${count(next.have)} of ${count(next.need)}${next.unit ? ` ${next.unit}` : ""}`, pips };
  }
  const item = (src) => {
    const path = safeImage(src);
    return path ? `<img class="px-art" src="${path}" alt="" width="64" height="64" draggable="false">` : art("sparkle");
  };
  const html = () => `<button type="button" class="quest-dock" id="quest-dock" data-action="quests">${face()}</button>`;
  function face() {
    const x = slot();
    return `<span class="quest-dock-art">${x.art}</span><span class="quest-dock-text"><strong>${e(x.title)}</strong><small>${e(x.note)}</small>${x.pips.length ? `<span class="quest-pips" aria-label="${x.pips.filter(Boolean).length} of ${x.pips.length} done">${x.pips.map((done) => `<i${done ? ' class="is-done"' : ""}></i>`).join("")}</span>` : ""}</span>`;
  }
  function dock() {
    const node = $("#quest-dock");
    if (!node) return;
    node.innerHTML = face();
    node.classList.toggle("is-calling", !!slot().call);
  }
  /** The lobby is drawn: the slot fills itself. */
  function stand() {
    dock();
    load().catch(() => {});
  }

  /* ——— Rewards ——— */
  function prizeArt(p) {
    if (p.kind === "chest") return `<span class="prize-art"><span class="chest-3d" data-chest="${e(p.rarity || "rare")}" aria-hidden="true">${art("chest")}</span></span>`;
    if (p.kind === "crystals") return `<span class="prize-art is-coin">${coin()}</span>`;
    if (p.kind === "club") return `<span class="prize-art is-coin"><span class="coin" data-gem="${p.tier === "elite" ? "elite" : "premium"}" aria-hidden="true"></span></span>`;
    if (p.live || p.preview) {
      const src = safeImage(p.preview);
      return `<span class="prize-art thumb">${src ? `<img class="still${p.live ? "" : " is-flat"}" data-fallback="none" alt="" loading="lazy" src="${src}">` : ""}${p.live ? `<canvas data-live="${e(JSON.stringify(p.live))}" aria-hidden="true"></canvas>` : ""}</span>`;
    }
    return `<span class="prize-art">${art(p.kind === "stars" ? "sparkle" : "clock")}</span>`;
  }
  const bar = (percent, title, big) => `<span class="quest-bar${big ? " is-big" : ""}" role="progressbar" aria-label="${e(title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}"><i data-css="--p:${Math.max(0, Math.min(100, percent))}%"></i></span>`;

  /* ——— The window ——— */
  function parts(b) {
    const d = b.day,
      z = b.season,
      name = String(z.key || "").split("-").pop(),
      rows = [];
    const sum = (picture, n, words, more) => `<li>${art(picture)}<span><strong>${count(n)}</strong><small>${words}${more ? `<em>${more}</em>` : ""}</small></span></li>`;
    rows.push([
      "top",
      `<img class="quests-view" data-fallback="none" alt="" src="art/scene/lake-evening-s.webp"><img class="quests-view" data-fallback="none" alt="" src="${SITE}/static/views/${VIEWS[name] || VIEWS.winter}.webp">${
        b.fit
          ? `<ul class="quests-sum">${sum("blaze_powder", d.streak, `${word(d.streak, "day","days","days")} in a row`, d.best > d.streak ? `best streak ${count(d.best)}` : "sign-in streak")}${sum("sparkle", z.stars, word(z.stars, "star","stars","stars"), "for this season")}${sum("clock", b.trials, word(b.trials, "trial","trials","trials"), "of Wardrobe items")}</ul>`
          : `<div class="quests-invite"><p>${b.signed ? "Confirm your email in the settings of the forum, and quests will start to count." : "Three short tasks a day, a gift for every visit and items of the season for your character. Most rewards are free."}</p>${b.signed ? `<button type="button" class="btn primary" data-open-path="/account/">${icon("settings")}Open settings</button>` : btn("go-account", icon("link") + "Link an account", "primary")}</div>`
      }`,
    ]);
    if (state.won.length) rows.push(["won", won()]);
    const gifts = d.week.map((x) => `<li class="is-${b.fit ? x.state : "later"}"><small>Day ${count(x.day)}</small>${prizeArt(x.prize)}<span>${e(x.prize.title)}</span>${b.fit && x.state === "done" ? `<i class="gift-check">${icon("check", "received")}</i>` : ""}</li>`).join("");
    rows.push([
      "gift",
      `<header><h3>Gift of the day</h3><p>${b.fit && d.claimed ? "You already have today’s one, the next is tomorrow" : "A different one every day, a chest on the seventh"}</p>${b.fit && !d.claimed ? `<button type="button" class="btn gold" data-quest-do="day">${icon("gift")}Take the gift</button>` : ""}</header><ol class="gift-week">${gifts}</ol>`,
    ]);
    const list = b.quests
      .map((q) => {
        const line = b.fit ? `<span class="quest-line">${bar(q.percent, q.title)}<b>${count(q.have)} of ${count(q.need)}${q.unit ? ` ${e(q.unit)}` : ""}</b></span>` : "";
        const side = q.done
          ? `<span class="quest-ready">${icon("check")}Done</span>`
          : `<button type="button" class="btn small" data-quest-go="${e(q.key)}">${e(PLACES[q.key] ? "Go" : "On the forum")}</button>${b.fit && b.swap ? `<button type="button" class="icon-btn small" data-quest-do="swap" data-key="${e(q.key)}" aria-label="Replace the quest “${e(q.title)}”" title="One quest a day can be replaced">${icon("refresh")}</button>` : ""}`;
        return `<li class="quest-row${q.done ? " is-done" : ""}"><span class="quest-slot">${item(q.art)}</span><div><strong>${e(q.title)}</strong><p>${e(q.about)}</p>${line}</div><span class="quest-stars">+${count(q.stars)}${art("sparkle")}</span><span class="quest-side">${side}</span></li>`;
      })
      .join("");
    const ready = b.quests.every((q) => q.done);
    rows.push(["today", `<header><h3>${b.signed ? "For today" : "An example for today"}</h3><p>${!b.fit ? "Every player has quests of their own, and new ones appear every day" : ready ? "All done, new quests come at midnight Moscow time" : `${count(b.done)} of ${b.quests.length} done. ${count(b.all_stars)} more stars for all three`}</p></header><ul class="quest-rows">${list}</ul>`]);

    const full = z.step >= z.steps,
      waiting = [...z.free, ...z.paid].filter((x) => x.state === "ready").length;
    const cell = (x, lane) => {
      const p = x.prize;
      const foot = x.state === "ready" ? `<button type="button" class="btn small gold" data-quest-do="season" data-row="${lane}" data-step="${Number(x.step)}">Claim</button>` : x.state === "taken" ? `<i class="is-mine">${icon("check")}Received</i>` : x.state === "club" ? `<button type="button" class="link" data-action="open-premium">With a subscription</button>` : "";
      return `<span class="season-prize is-${e(x.state)}"${p.rarity ? ` data-rarity="${e(p.rarity)}"` : ""} data-kind="${e(p.kind)}">${prizeArt(p)}<b>${e(p.title)}</b>${foot}</span>`;
    };
    const steps = z.free.map((x, i) => `<li class="season-step${b.fit && x.step <= z.step ? " is-open" : ""}${b.fit && x.step === z.step + 1 ? " is-next" : ""}">${cell(x, "free")}<span class="season-no"><i>${Number(x.step)}</i></span>${cell(z.paid[i], "paid")}</li>`).join("");
    rows.push([
      "season",
      `<header><h3>${e(z.title)}</h3><p>The season lasts until ${e(z.ends_text)}. A step takes ${count(z.per)} stars</p>${waiting > 1 ? `<button type="button" class="btn gold" data-quest-do="season">Take everything: ${count(waiting)}</button>` : ""}</header>
      ${b.fit ? `<div class="season-state"><b>Step ${count(z.step)} of ${count(z.steps)}</b>${bar(full ? 100 : (z.into / z.per) * 100, "To the next step", true)}<span>${full ? "The season is complete" : `${count(z.into)} of ${count(z.per)}`}</span></div>` : ""}
      <div class="season-wrap"><div class="season-lanes"><span><b>For everyone</b><i>The upper row is for everyone</i></span><span><b>${b.tier ? "Your subscription" : "With a subscription"}</b><i>The lower row: ${b.tier ? "your subscription" : "with a subscription"}</i></span></div><ol class="season-track" id="season-track" tabindex="0" aria-label="Rewards by step">${steps}</ol></div>
      ${b.tier ? "" : `<footer><p>Any subscription opens the second row, even for one day. The steps that you have passed open at once.</p><button type="button" class="btn small" data-action="open-premium">Compare subscriptions</button></footer>`}`,
    ]);
    return rows;
  }
  function won() {
    const cards = state.won
      .map((p) => {
        const act =
          p.kind === "thing" && p.part !== "emote" && p.id
            ? `<button type="button" class="btn small primary" data-quest-wear="${Number(p.id)}">${icon("check")}Wear</button>`
            : p.kind === "chest" && p.id
              ? `<button type="button" class="btn small gold" data-quest-chest="${Number(p.id)}">${icon("package-check")}Open</button>`
              : p.kind === "pass" || p.kind === "club"
                ? `<button type="button" class="btn small" data-quest-go="try">Choose an item</button>`
                : "";
        return `<li${p.rarity ? ` data-rarity="${e(p.rarity)}"` : ""}>${prizeArt(p)}<div><strong>${e(p.title)}</strong>${act}</div></li>`;
      })
      .join("");
    return `<header><h3>${state.won.length > 1 ? "You have the rewards" : "The reward is yours"}</h3></header><ul class="won-list">${cards}</ul>`;
  }
  // Only the parts that changed are drawn again, so the living pictures go on moving.
  function draw() {
    const box = $("#quests-box"),
      b = board();
    if (!box || !b) return;
    const rows = parts(b),
      keys = rows.map(([key]) => key);
    for (const node of [...box.children]) if (!keys.includes(node.dataset.part)) node.remove();
    let before = null;
    for (const [key, code] of rows) {
      let node = box.querySelector(`:scope > [data-part="${key}"]`);
      if (!node) {
        node = document.createElement("section");
        node.className = `quests-${key}`;
        node.dataset.part = key;
        state.drawn.delete(key);
        if (before) before.after(node);
        else box.prepend(node);
      }
      if (state.drawn.get(key) !== code) {
        const at = $("#season-track")?.scrollLeft;
        node.innerHTML = code;
        state.drawn.set(key, code);
        const track = node.querySelector("#season-track");
        if (track) {
          const next = track.querySelector(".is-next");
          track.scrollLeft = at ?? Math.max(0, (next?.offsetLeft || 0) - 170);
        }
        dresser.liven(node);
      }
      before = node;
    }
  }
  async function open() {
    state.won = [];
    state.drawn.clear();
    dialog("Daily quests", `<div class="quests-box" id="quests-box">${board() ? "" : skeletons(4, "row")}</div>`, "wide quests-dialog");
    const seq = (state.open = s.dialogSeq);
    if (board()) draw();
    try {
      await load(board() ? 15000 : 0);
      if (seq === s.dialogSeq && !$("#quests-box [data-part]")) {
        $("#quests-box").innerHTML = "";
        draw();
      }
    } catch (err) {
      if (seq !== s.dialogSeq || board()) return;
      $("#quests-box").innerHTML = `<div class="empty">${art("compass")}<h3>The quests did not load</h3><p class="muted">${e(String(err?.message || err))}</p>${btn("quests", icon("refresh") + "Try again")}</div>`;
    }
  }

  async function ask(form) {
    const answer = await invoke("forum", { method: "POST", path: "/api/launcher/quests", data: form });
    if (answer.board) {
      state.won = answer.prizes?.length ? answer.prizes : state.won;
      take(answer.board);
    }
    if (answer.prizes?.length) {
      if ($("#quests-box")) $("#dialog").scrollTo({ top: 0, behavior: forumLooks.calm ? "auto" : "smooth" });
      // The balance, the trials and the wardrobe have grown.
      dresser.ask().catch(() => {});
    }
    return answer;
  }

  /** Tells whether the button belonged to the quests. */
  async function click(b) {
    const d = b.dataset;
    if (d.action === "quests") {
      await open();
      return true;
    }
    if (d.questGo !== undefined) {
      const q = board()?.quests.find((x) => x.key === d.questGo);
      if (PLACES[d.questGo]) await PLACES[d.questGo]();
      else if (q) await openSite(q.path);
      return true;
    }
    if (d.questWear) {
      await dresser.send("/api/launcher/cosmetics/equip", { id: d.questWear });
      const p = state.won.find((x) => String(x.id) === d.questWear);
      b.outerHTML = `<span class="is-mine">${icon("check")}On</span>`;
      toast(`Put on: ${p?.title || "item"}`);
      return true;
    }
    if (d.questChest) {
      const id = Number(d.questChest);
      await navigate("wardrobe", { closet: "case", show: id });
      return true;
    }
    if (d.questDo) {
      if (state.busy) return true;
      state.busy = true;
      b.setAttribute("aria-busy", "true");
      try {
        const answer = await ask({ do: d.questDo, ...(d.key ? { key: d.key } : {}), ...(d.row ? { row: d.row } : {}), ...(d.step ? { step: d.step } : {}) });
        // Outside the window a reward is told in words, in it the reward itself is shown.
        if (answer.message && (!answer.prizes?.length || !$("#quests-box"))) toast(answer.message);
      } finally {
        state.busy = false;
        b.removeAttribute("aria-busy");
      }
      return true;
    }
    return false;
  }

  /* ——— What is going on ——— */
  /** The forum says a step was taken: here, on the site or in the game. */
  function told(m) {
    if (!m?.key) return;
    const mark = `${m.key}:${m.have}`;
    if (Date.now() - (state.said.get(mark) || 0) < 20000) return;
    state.said.set(mark, Date.now());
    const next = m.next?.title ? ` Next: ${m.next.title.toLowerCase()}.` : "";
    toast(m.all ? `Daily quests are done: +${count(m.stars)} stars` : m.done ? `“${m.title}” is done, +${count(m.stars)} stars.${next}` : `${m.title}: ${count(m.have)} of ${count(m.need)}`);
    load(0).catch(() => {});
  }
  /** A card of the catalogue was opened: it may be what the quest of the day asks for. */
  function seen(what, id) {
    const b = board();
    if (!b?.fit || !b.quests.some((q) => !q.done && SEEN[q.key] === what)) return;
    invoke("forum", { method: "POST", path: "/api/launcher/quests", data: { do: "seen", what, id: String(id) } })
      .then((r) => (r.told || []).forEach(told))
      .catch(() => {});
  }
  /** The collection of a shelf, for the wardrobe. */
  const set = (key) => (board()?.fit ? board().sets?.find((x) => x.key === key) : null) || null;

  return { html, stand, open, click, told, seen, set, load, prizeArt, bar };
})();
window.quests = quests;
