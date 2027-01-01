"use strict";
// The lobby: the player on a platform, the look in the game, the settings players change
// most, the server of the day and the play button.
window.featuredServer = null;

/* ——— Lobby ——— */
// Quick settings on the home: the lines of the game's settings players change most,
// saved to the chosen profile as soon as a slider is let go, and mcDev Client.
const QUICK_OPTIONS = ["renderDistance", "fov", "gamma", "maxFps"];
// Under the tiles, the look of the player in the game: the parts of it are changed right
// here, the player on the platform shows each one at once, and the rest is in the wardrobe.
const LOOK_ROWS = ["wings", "halo", "aura", "trail", "pet", "tool", "nick"];
function lookPanel() {
  return `<aside class="panel quick look-panel" aria-label="Облик в игре"><div class="quick-head"><span class="eyebrow">${icon("sparkle")}Облик</span><button type="button" class="link" data-nav="wardrobe">Весь гардероб</button></div><div class="quick-body" id="look-body"><p class="muted">Загружаем облик…</p></div></aside>`;
}
function quickPanel(p) {
  if (!p) return "";
  return `<aside class="panel quick" aria-label="Быстрые настройки"><div class="quick-head"><span class="eyebrow">${icon("sliders")}Настройки игры</span><small title="${e(p.name)}">${e(p.name)}</small></div><div class="quick-body" id="quick-body"><p class="muted">Читаем настройки профиля…</p></div><button class="btn small wide" data-action="quick-all" data-cat="game">${icon("gear")}Все настройки</button></aside>`;
}
function quickClient(p) {
  if (!p) return "";
  const c = visuals.clientFor === p.id ? visuals.client : null;
  return c?.fits
    ? `<div class="quick-client"><span>${icon("sparkle")}<b>mcDev Client</b><small>${c.enabled ? "Эффекты и бейджи в игре" : "Выключен"}</small></span><button type="button" class="hub-toggle" role="switch" aria-checked="${c.enabled}" aria-label="mcDev Client" data-action="quick-client" data-on="${c.enabled ? "0" : "1"}"><span></span></button></div>`
    : "";
}
const lookOption = (part, id) => part.options.find((o) => o.id === id) || part.options[0];
// "1.21.11, 26.4 и 26.3": the game versions mcDev Client is built for.
const gameList = (games) => (games.length > 1 ? `${games.slice(0, -1).join(", ")} и ${games.at(-1)}` : games[0] || "");
async function fillLook(p, turn) {
  const tasks = p ? [visClientInfo(p)] : [];
  if (s.user && (s.gameLook?.user !== s.user || s.gameLook.old))
    tasks.push(
      invoke("forum", { method: "GET", path: "/api/launcher/look" }).then((r) => {
        s.gameLook = { ...r, look: { ...r.look, ...s.lookWait }, user: s.user };
      }),
    );
  await Promise.allSettled(tasks);
  const body = $("#look-body");
  if (s.tab !== "home" || turn !== s.viewSeq || !body) return;
  const c = p && visuals.clientFor === p.id ? visuals.client : null;
  const note = c && !c.fits ? `<p class="quick-note">${icon("info")}Облик рисует mcDev Client в профилях Fabric ${e(gameList(c.games?.length ? c.games : [c.minecraft || "1.21.11"]))}.</p>` : "";
  if (!s.user) {
    body.innerHTML = `${note}<p class="quick-note">${icon("sparkle")}Крылья, нимб, аура и шлейф хранятся в аккаунте mcDev, их видят игроки с mcDev Client.</p>${btn("go-account", icon("link") + "Привязать аккаунт", "small primary wide")}${quickClient(p)}`;
    return;
  }
  const g = s.gameLook?.user === s.user ? s.gameLook : null;
  if (!g?.parts?.length) {
    body.innerHTML = `${note}<p class="muted">Облик не загрузился.</p>${btn("look-retry", "Повторить", "small wide")}`;
    return;
  }
  const rows = LOOK_ROWS.map((key) => g.parts.find((x) => x.key === key))
    .filter(Boolean)
    .map((part) => {
      const o = lookOption(part, g.look[part.key]),
        own = String(g.look[part.key] || "").startsWith("u") && o.id !== g.look[part.key];
      return `<div class="look-row"><span>${e(part.title)}</span><div class="look-cycle"><button type="button" data-action="look-step" data-part="${part.key}" data-step="-1" aria-label="${e(part.title)}: предыдущий">${icon("back")}</button><button type="button" class="look-name" data-action="look-show" data-part="${part.key}" title="Показать: ${e(part.title)}"><b aria-live="polite">${own ? "Своя работа" : e(o.title)}</b></button><button type="button" data-action="look-step" data-part="${part.key}" data-step="1" aria-label="${e(part.title)}: следующий">${icon("next")}</button></div></div>`;
    })
    .join("");
  const colors = (g.colors || [])
    .map((c) => `<button type="button" class="look-swatch" data-action="look-color" data-color="${e(c)}" data-css="--c:${e(c)}" aria-pressed="${c === g.look.color}" aria-label="Цвет ${e(c)}"></button>`)
    .join("");
  const more = g.parts.reduce((n, part) => n + part.options.filter((o) => o.locked).length, 0);
  body.innerHTML = `${note}<div class="look-rows">${rows}</div><div class="look-swatches" role="group" aria-label="Цвет облика">${colors}</div>${more ? `<p class="quick-note">${icon("gem")}Ещё ${count(more)} — по подписке, за кристаллы и из сундуков.</p>` : ""}${quickClient(p)}`;
}
document.addEventListener("dressed", () => {
  if (s.tab === "home" && s.gameLook?.old) fillLook(active(), s.viewSeq);
});
// A change shows on the player at once and is saved to the account a moment later, so
// stepping through the options sends one request. Only what was changed goes there: the
// rest may have been taken off in the wardrobe, in the game or on the site meanwhile.
function lookChange(part, value) {
  const g = s.gameLook;
  if (!g?.look) return;
  g.look = { ...g.look, [part]: value };
  s.lookWait = { ...s.lookWait, [part]: value };
  dresser.put({ look: { [part]: value === "off" ? null : value } });
  if (part !== "color") showPart(part);
  fillLook(active(), s.viewSeq);
  clearTimeout(s.lookTimer);
  s.lookTimer = setTimeout(async () => {
    const sent = s.lookWait;
    s.lookWait = null;
    if (!sent || s.user !== g.user) return;
    try {
      await dresser.send("/api/launcher/look", sent);
      // What was changed while the answer was on its way stays, it is sent next.
      if (s.lookWait && s.gameLook === g) {
        g.look = { ...g.look, ...s.lookWait };
        dresser.put({ look: Object.fromEntries(Object.entries(s.lookWait).map(([k, v]) => [k, v === "off" ? null : v])) });
      }
      toast("Облик сохранён в аккаунте: его увидят игроки с mcDev Client");
    } catch (err) {
      if (s.user === g.user) s.lookWait = { ...sent, ...s.lookWait };
      toast(String(err?.message || err), true);
    }
  }, 700);
}
// The player turns to the part, shows it and goes back to standing.
function showPart(part) {
  const id = s.gameLook?.look?.[part];
  clearTimeout(s.lookRest);
  if (!id || id === "off") return dresser.rest();
  dresser.present({ part, id });
  s.lookRest = setTimeout(() => s.tab === "home" && dresser.rest(), 6500);
}
async function fillQuick(p, turn) {
  await visReadOptions(p, true).catch(() => {});
  const body = $("#quick-body");
  if (s.tab !== "home" || turn !== s.viewSeq || !body) return;
  if (visuals.optsFor !== p.id) {
    body.innerHTML = `<p class="muted">Настройки появятся после первого запуска профиля.</p>`;
    return;
  }
  const row = (k) => {
    const o = visOption(k);
    const v = visuals.opts?.[k] ?? o.def;
    return `<label class="quick-opt"><span>${e(o.t)}<b data-quick-out="${k}">${e(o.fmt(v))}</b></span><input type="range" data-quick="${k}" min="${o.min}" max="${o.max}" step="${o.step}" value="${e(v)}"></label>`;
  };
  body.innerHTML = QUICK_OPTIONS.map(row).join("");
}
document.addEventListener("input", (ev) => {
  const k = ev.target.dataset?.quick;
  if (!k || s.tab !== "home") return;
  const out = $(`[data-quick-out="${k}"]`);
  if (out) out.textContent = visOption(k).fmt(ev.target.value);
});
document.addEventListener("change", async (ev) => {
  const k = ev.target.dataset?.quick;
  const p = active();
  if (!k || !p || s.tab !== "home") return;
  const o = visOption(k);
  try {
    await visWriteOptions(p, { [k]: ev.target.value });
    toast(`${o.t}: ${o.fmt(ev.target.value)} — сохранено в профиле «${p.name}»`);
  } catch (err) {
    toast(String(err?.message || err), true);
    fillQuick(p, s.viewSeq);
  }
});
// The player's stand, its arrows and the side columns end above the dock, however many rows
// it has now: friends in a game, the quests of the day, the profile and the button.
let dockHeight = null;
function clearDock() {
  dockHeight?.disconnect();
  const bar = $(".play-bar"),
    lobby = $(".lobby");
  const fit = () => lobby.style.setProperty("--dock-top", `${Math.round(bar.offsetHeight + parseFloat(getComputedStyle(bar).bottom))}px`);
  dockHeight = new ResizeObserver(fit);
  dockHeight.observe(bar);
  fit();
}
// The big button starts the game of the chosen profile and leads back to one that is open. Another
// profile or nick opens a window beside it; a phone has room for one game and asks which goes on.
function playButtonHTML() {
  const p = active();
  const here = s.games.some((g) => g.profile === p?.id && g.nick === s.nick);
  const [action, picture, text, small] =
    here
      ? ["game-front", "play", "В игру", "Minecraft открыт"]
      : p
        ? ["play", "play", "Играть", s.games.length ? (s.os === "android" ? "Вместо открытой игры" : "Ещё одно окно") : bound.of(p) ? `Сразу на ${e(bound.of(p).host)}` : s.nick ? `Ник ${e(s.nick)}` : "Без регистрации"]
        : ["new", "plus", "Создать", "профиль игры"];
  return `<button class="play-btn" data-action="${action}"${s.busy ? ' aria-busy="true"' : ""}><span class="play-face">${icon(picture)}<span>${text}</span></span><small data-idle="${small}">${small}</small></button>`;
}
window.playButton = () => {
  const button = $(".play-btn");
  if (button) button.outerHTML = playButtonHTML();
};
function home() {
  const p = active(),
    turn = s.viewSeq;
  const [loader] = loaderArt[p?.loader] || loaderArt.vanilla;
  const allServers = `<button class="btn small wide" data-nav="servers">${icon("server")}Все серверы</button>`;
  $("#view").innerHTML = `<section class="lobby" aria-label="Игровое лобби">
    ${backdrop.html()}
    <div class="lobby-left"><nav class="lobby-tiles" aria-label="Быстрые разделы">
      <button class="tile gold" data-nav="wardrobe" data-shelf="case" title="Магазин: сундуки и наборы"><span class="tile-art">${art("chest")}</span><strong>Магазин</strong><small>Сундуки и наборы</small></button>
      <button class="tile blue" data-nav="wardrobe" title="Гардероб: крылья, плащи, питомцы, эмоции, граффити"><span class="tile-art">${art("hat")}</span><strong>Образ</strong><small>Крылья, плащи, питомцы</small></button>
      <button class="tile violet" data-action="social" title="Друзья: кто во что играет, чаты и звонки"><span class="tile-art">${art("headset")}</span><strong>Друзья</strong><small>Игра, чаты, звонки</small></button>
    </nav>${lookPanel()}</div>
    ${dresser.html()}<div class="scene-btns"><button type="button" class="scene-btn prev" data-scene-step="-1" aria-label="Предыдущий фон" title="Предыдущий фон">${icon("back")}</button><button type="button" class="scene-btn next" data-scene-step="1" aria-label="Следующий фон" title="Следующий фон">${icon("next")}</button><button type="button" class="scene-btn nicks" data-action="nicks" aria-label="Ники" title="Ники: сменить или добавить">${icon("user")}</button><button type="button" class="scene-btn palette" data-action="backdrop" aria-label="Фон и площадка" title="Фон: ${e(backdrop.title())}. Сменить фон и площадку" data-scene-title>${icon("palette")}</button></div>
    <div class="lobby-side"><aside class="panel featured" id="featured" aria-label="Сервер из мониторинга"><span class="eyebrow">${icon("crown")}Мониторинг</span><div class="featured-head">${art("server")}<div class="featured-copy"><strong>Серверы mcDev</strong><small>Загружаем лучшие серверы…</small></div></div>${allServers}</aside>
    ${quickPanel(p)}</div>
    <div class="panel play-bar${s.busy ? " is-busy" : ""}" role="group" aria-label="Запуск игры"><span class="dock-rail" aria-hidden="true"><span></span></span><div class="dock-friends" id="dock-friends" role="group" aria-label="Друзья в игре" hidden></div>
    <button class="loadout" data-action="pick-profile" aria-label="Выбрать игровой профиль"><span class="world-slot">${art(loader)}</span><span class="loadout-text"><small>${p ? "Игровой профиль" : "Начните здесь"}</small><strong>${e(p?.name || "Новый профиль")}</strong><span class="loadout-tags">${(p ? [p.game, loaders[p.loader] || p.loader] : ["Minecraft Java Edition"]).filter(Boolean).map((t) => `<i>${e(t)}</i>`).join("")}</span></span>${icon("down")}</button>
    ${quests.html()}
    ${playButtonHTML()}</div>
  </section>`;
  window.social?.dock();
  quests.stand();
  clearDock();
  // Here stands what other players see: things only tried on stay in the wardrobe.
  dresser.giveUp();
  dresser.stand();
  dresser.load();
  dresser.fresh();
  fillLook(p, turn);
  if (p) fillQuick(p, turn);
  window.featuredServer = null;
  invoke("browse", { section: "servers", query: { page: 1 } })
    .then((r) => {
      if (s.tab !== "home" || turn !== s.viewSeq || !r.items?.length) return;
      const x = r.items[0],
        box = $("#featured");
      if (!box) return;
      window.featuredServer = x;
      const img = safeImage(x.icon_url);
      const line = [x.edition === "bedrock" ? "Bedrock" : "Java", x.game_version].filter(Boolean).join(" · ");
      box.innerHTML = `<span class="eyebrow">${icon("crown")}№ 1 в мониторинге</span><div class="featured-head">${img ? `<img alt="" src="${img}">` : art("server")}<div class="featured-copy"><strong title="${e(x.title)}">${e(x.title)}</strong><small>${e(line)}</small></div></div>${onlineMeter(x)}<button class="btn primary wide" data-action="featured">${icon("play")}Быстрый вход</button>${allServers}`;
    })
    .catch(() => {
      const line = $("#featured small");
      if (line && s.tab === "home" && turn === s.viewSeq) line.textContent = "Мониторинг доступен при подключении к интернету.";
    });
}
function profilePicker() {
  dialog(
    "Игровой профиль",
    `<div class="stack"><div class="profile-grid">${s.profiles
      .map((x) => {
        const [, bg] = loaderArt[x.loader] || loaderArt.vanilla;
        return `<button class="profile-tile" data-css="--tile-bg:${bg}" data-profile="${e(x.id)}" aria-pressed="${active()?.id === x.id}">${profileArt(x)}<strong>${e(x.name)}</strong><small>${facts(x)}</small></button>`;
      })
      .join("")}<button class="profile-tile new" data-action="new">${icon("plus")}<strong>Новый</strong></button></div></div>`,
  );
}

window.lobbyAction = async (b) => {
  if ((await quests.click(b)) || (await closet.click(b))) return;
  switch (b.dataset.action) {
    case "quick-all":
      visuals.cat = b.dataset.cat === "game" ? "game" : "forum";
      visSave();
      return navigate("visuals");
    case "look-retry":
      s.gameLook = null;
      return fillLook(active(), s.viewSeq);
    case "look-step": {
      const g = s.gameLook;
      const part = g?.parts?.find((x) => x.key === b.dataset.part);
      if (!part) return;
      const at = Math.max(0, part.options.findIndex((o) => o.id === g.look[part.key]));
      // Only what the player may wear: the rest waits in the wardrobe.
      const open = part.options.filter((o, i) => !o.locked || i === at),
        from = open.indexOf(part.options[at]);
      return lookChange(part.key, open[(from + Number(b.dataset.step) + open.length) % open.length].id);
    }
    case "look-show":
      return showPart(b.dataset.part);
    case "look-color":
      return lookChange("color", b.dataset.color);
    case "quick-client": {
      const p = active();
      if (!p) return;
      const on = b.dataset.on === "1";
      await job(async () => {
        showActivity(on ? "Ставим mcDev Client и Fabric API…" : "Убираем mcDev Client из профиля…");
        await invoke("set_client", { profile: p.id, on });
        toast(on ? `mcDev Client включён в профиле «${p.name}». ${clientKeys()}` : `mcDev Client убран из профиля «${p.name}»`);
      });
      return fillLook(p, s.viewSeq);
    }
    case "pick-profile":
      return s.profiles.length ? profilePicker() : newProfile();
    case "upload-skin":
      return $("#skin-input").click();
    case "nick-skin":
      return chooseSkin({ source: "nick" }, { byNick: true });
    case "go-account":
      return navigate("account");
  }
};
window.lobbySubmit = async (f, d) => {
  if (f.id === "skin-model" && window.pendingSkin) {
    const url = window.pendingSkin;
    window.pendingSkin = null;
    close();
    await chooseSkin({ source: "upload", png: url.split(",")[1], model: d.model }, { texture: url, model: d.model, title: "Свой скин" });
  }
};
