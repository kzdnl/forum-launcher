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
    if (!b) return { art: art("gift"), title: "Задания дня", note: "Подарок каждый день", pips: [] };
    const pips = b.quests.map((q) => q.done);
    if (!b.signed) return { art: art("gift"), title: "Задания дня", note: "Подарок после входа", pips: [], call: true };
    if (!b.fit) return { art: art("gift"), title: "Задания дня", note: "Подтвердите почту", pips };
    if (!b.day.claimed) return { art: art("gift"), title: "Подарок дня", note: "Можно забрать", pips, call: true };
    if (b.waiting > 0) return { art: art("chest"), title: "Награда ждёт", note: `${count(b.waiting)} ${word(b.waiting, "награда", "награды", "наград")}`, pips, call: true };
    const next = b.quests.find((q) => !q.done);
    if (!next) return { art: art("sparkle"), title: "Всё готово", note: "Новые задания в полночь", pips };
    return { art: item(next.art), title: next.title, note: `${count(next.have)} из ${count(next.need)}${next.unit ? ` ${next.unit}` : ""}`, pips };
  }
  const item = (src) => {
    const path = safeImage(src);
    return path ? `<img class="px-art" src="${path}" alt="" width="64" height="64" draggable="false">` : art("sparkle");
  };
  const html = () => `<button type="button" class="quest-dock" id="quest-dock" data-action="quests">${face()}</button>`;
  function face() {
    const x = slot();
    return `<span class="quest-dock-art">${x.art}</span><span class="quest-dock-text"><strong>${e(x.title)}</strong><small>${e(x.note)}</small>${x.pips.length ? `<span class="quest-pips" aria-label="Готово ${x.pips.filter(Boolean).length} из ${x.pips.length}">${x.pips.map((done) => `<i${done ? ' class="is-done"' : ""}></i>`).join("")}</span>` : ""}</span>`;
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
          ? `<ul class="quests-sum">${sum("blaze_powder", d.streak, `${word(d.streak, "день", "дня", "дней")} подряд`, d.best > d.streak ? `лучшая серия ${count(d.best)}` : "серия заходов")}${sum("sparkle", z.stars, word(z.stars, "звезда", "звезды", "звёзд"), "за этот сезон")}${sum("clock", b.trials, word(b.trials, "проба", "пробы", "проб"), "вещей гардероба")}</ul>`
          : `<div class="quests-invite"><p>${b.signed ? "Подтвердите почту в настройках форума, и задания начнут считаться." : "Три коротких дела в день, подарок за каждый вход и вещи сезона для вашего персонажа. Большинство наград бесплатны."}</p>${b.signed ? `<button type="button" class="btn primary" data-open-path="/account/">${icon("settings")}Открыть настройки</button>` : btn("go-account", icon("link") + "Привязать аккаунт", "primary")}</div>`
      }`,
    ]);
    if (state.won.length) rows.push(["won", won()]);
    const gifts = d.week.map((x) => `<li class="is-${b.fit ? x.state : "later"}"><small>День ${count(x.day)}</small>${prizeArt(x.prize)}<span>${e(x.prize.title)}</span>${b.fit && x.state === "done" ? `<i class="gift-check">${icon("check", "получено")}</i>` : ""}</li>`).join("");
    rows.push([
      "gift",
      `<header><h3>Подарок дня</h3><p>${b.fit && d.claimed ? "Сегодняшний уже у вас, следующий — завтра" : "Каждый день свой, на седьмой — сундук"}</p>${b.fit && !d.claimed ? `<button type="button" class="btn gold" data-quest-do="day">${icon("gift")}Забрать подарок</button>` : ""}</header><ol class="gift-week">${gifts}</ol>`,
    ]);
    const list = b.quests
      .map((q) => {
        const line = b.fit ? `<span class="quest-line">${bar(q.percent, q.title)}<b>${count(q.have)} из ${count(q.need)}${q.unit ? ` ${e(q.unit)}` : ""}</b></span>` : "";
        const side = q.done
          ? `<span class="quest-ready">${icon("check")}Готово</span>`
          : `<button type="button" class="btn small" data-quest-go="${e(q.key)}">${e(PLACES[q.key] ? "Перейти" : "На форуме")}</button>${b.fit && b.swap ? `<button type="button" class="icon-btn small" data-quest-do="swap" data-key="${e(q.key)}" aria-label="Заменить задание «${e(q.title)}»" title="Одно задание в день можно заменить">${icon("refresh")}</button>` : ""}`;
        return `<li class="quest-row${q.done ? " is-done" : ""}"><span class="quest-slot">${item(q.art)}</span><div><strong>${e(q.title)}</strong><p>${e(q.about)}</p>${line}</div><span class="quest-stars">+${count(q.stars)}${art("sparkle")}</span><span class="quest-side">${side}</span></li>`;
      })
      .join("");
    const ready = b.quests.every((q) => q.done);
    rows.push(["today", `<header><h3>${b.signed ? "На сегодня" : "Пример на сегодня"}</h3><p>${!b.fit ? "У каждого игрока свои задания, новые появляются каждый день" : ready ? "Всё готово, новые задания в полночь по Москве" : `Выполнено ${count(b.done)} из ${b.quests.length}. За все три — ещё ${count(b.all_stars)} звёзд`}</p></header><ul class="quest-rows">${list}</ul>`]);

    const full = z.step >= z.steps,
      waiting = [...z.free, ...z.paid].filter((x) => x.state === "ready").length;
    const cell = (x, lane) => {
      const p = x.prize;
      const foot = x.state === "ready" ? `<button type="button" class="btn small gold" data-quest-do="season" data-row="${lane}" data-step="${Number(x.step)}">Забрать</button>` : x.state === "taken" ? `<i class="is-mine">${icon("check")}Получено</i>` : x.state === "club" ? `<button type="button" class="link" data-action="open-premium">С подпиской</button>` : "";
      return `<span class="season-prize is-${e(x.state)}"${p.rarity ? ` data-rarity="${e(p.rarity)}"` : ""} data-kind="${e(p.kind)}">${prizeArt(p)}<b>${e(p.title)}</b>${foot}</span>`;
    };
    const steps = z.free.map((x, i) => `<li class="season-step${b.fit && x.step <= z.step ? " is-open" : ""}${b.fit && x.step === z.step + 1 ? " is-next" : ""}">${cell(x, "free")}<span class="season-no"><i>${Number(x.step)}</i></span>${cell(z.paid[i], "paid")}</li>`).join("");
    rows.push([
      "season",
      `<header><h3>${e(z.title)}</h3><p>Сезон идёт до ${e(z.ends_text)}. Шаг открывают ${count(z.per)} звёзд</p>${waiting > 1 ? `<button type="button" class="btn gold" data-quest-do="season">Забрать всё: ${count(waiting)}</button>` : ""}</header>
      ${b.fit ? `<div class="season-state"><b>Шаг ${count(z.step)} из ${count(z.steps)}</b>${bar(full ? 100 : (z.into / z.per) * 100, "До следующего шага", true)}<span>${full ? "Сезон пройден" : `${count(z.into)} из ${count(z.per)}`}</span></div>` : ""}
      <div class="season-wrap"><div class="season-lanes"><span><b>Всем</b><i>Верхний ряд — всем</i></span><span><b>${b.tier ? "Ваша подписка" : "С подпиской"}</b><i>Нижний ряд — ${b.tier ? "ваша подписка" : "с подпиской"}</i></span></div><ol class="season-track" id="season-track" tabindex="0" aria-label="Награды по шагам">${steps}</ol></div>
      ${b.tier ? "" : `<footer><p>Второй ряд открывает любая подписка, даже на один день. Пройденные шаги откроются сразу.</p><button type="button" class="btn small" data-action="open-premium">Сравнить подписки</button></footer>`}`,
    ]);
    return rows;
  }
  function won() {
    const cards = state.won
      .map((p) => {
        const act =
          p.kind === "thing" && p.part !== "emote" && p.id
            ? `<button type="button" class="btn small primary" data-quest-wear="${Number(p.id)}">${icon("check")}Надеть</button>`
            : p.kind === "chest" && p.id
              ? `<button type="button" class="btn small gold" data-quest-chest="${Number(p.id)}">${icon("package-check")}Открыть</button>`
              : p.kind === "pass" || p.kind === "club"
                ? `<button type="button" class="btn small" data-quest-go="try">Выбрать вещь</button>`
                : "";
        return `<li${p.rarity ? ` data-rarity="${e(p.rarity)}"` : ""}>${prizeArt(p)}<div><strong>${e(p.title)}</strong>${act}</div></li>`;
      })
      .join("");
    return `<header><h3>${state.won.length > 1 ? "Награды у вас" : "Награда у вас"}</h3></header><ul class="won-list">${cards}</ul>`;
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
    dialog("Задания дня", `<div class="quests-box" id="quests-box">${board() ? "" : skeletons(4, "row")}</div>`, "wide quests-dialog");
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
      $("#quests-box").innerHTML = `<div class="empty">${art("compass")}<h3>Задания не загрузились</h3><p class="muted">${e(String(err?.message || err))}</p>${btn("quests", icon("refresh") + "Повторить")}</div>`;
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
      b.outerHTML = `<span class="is-mine">${icon("check")}Надето</span>`;
      toast(`Надето: ${p?.title || "вещь"}`);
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
    const next = m.next?.title ? ` Дальше: ${m.next.title.toLowerCase()}.` : "";
    toast(m.all ? `Задания дня выполнены: +${count(m.stars)} звёзд` : m.done ? `«${m.title}» — готово, +${count(m.stars)} звёзд.${next}` : `${m.title}: ${count(m.have)} из ${count(m.need)}`);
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
