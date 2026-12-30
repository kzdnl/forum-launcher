"use strict";
// The build constructor: what fits a profile's game version and loader, grouped the way
// players look for mods. One click adds a mod with its required dependencies; the check
// warns about mods that do the same job or belong to another loader; a finished build
// goes to the forum as the player's modpack draft, with a pack index the forum checks.
(() => {
  const B = { profile: null, tab: "picks", data: null, files: [], items: [], page: 1, more: false, q: "", seq: 0, loading: false, client: null };
  const LOADERS = { fabric: "Fabric", quilt: "Quilt", forge: "Forge", neoforge: "NeoForge", vanilla: "Vanilla" };
  const FOLDERS = ["mods", "resourcepacks", "shaderpacks"];
  // Mods that do the same job: a build keeps one of each group.
  const CLASHES = [
    { projects: ["AANobbMI", "sk9rgfiA"], text: "Sodium и Embeddium — два движка отрисовки. Оставьте один." },
    { projects: ["YL57xq9U", "GchcoXML"], text: "Iris и Oculus — два загрузчика шейдеров. Оставьте один." },
    { projects: ["fRiHVvU7", "u6dRKJwZ", "nfn13YXA"], text: "Несколько книг рецептов (EMI, JEI, REI): хватит одной.", soft: true },
    { projects: ["1bokaNcj", "lfHFW1mp"], text: "Две миникарты: хватит одной.", soft: true },
  ];
  const SHADERS = ["YL57xq9U", "GchcoXML"];
  const RENDER = ["AANobbMI", "sk9rgfiA", "YL57xq9U", "GchcoXML"];

  const profile = () => s.profiles.find((p) => p.id === B.profile);
  const query = (extra = {}) => ({ game: profile().game, loader: profile().loader, page: 1, ...extra });
  const enabled = () => B.files.filter((f) => f.enabled);
  const modCount = () => {
    const n = enabled().filter((f) => f.folder === "mods").length;
    return `${n} ${wordFor(n, "мод", "мода", "модов")}`;
  };
  const installed = () => {
    const projects = new Set(),
      resources = new Set();
    for (const f of B.files) {
      if (f.project) projects.add(f.project);
      if (f.resource) resources.add(Number(f.resource));
    }
    return { projects, resources };
  };
  const has = (item, mine = installed()) => mine.projects.has(item.project_id) || mine.resources.has(Number(item.id));

  // What a published build is made of: enabled files the launcher installed from the
  // catalog or a pack, with their release and hash.
  const parts = () =>
    enabled()
      .filter((f) => FOLDERS.includes(f.folder) && f.project && f.version && /^[0-9a-f]{128}$/.test(f.sha512 || ""))
      .map((f) => ({ resource: Number(f.resource || 0), project: f.project, version: f.version, sha512: f.sha512, folder: f.folder }));

  function findings() {
    const p = profile();
    const on = enabled();
    const mods = on.filter((f) => f.folder === "mods");
    const projects = new Set(on.map((f) => f.project).filter(Boolean));
    const out = [];
    for (const c of CLASHES) {
      const found = c.projects.filter((x) => projects.has(x));
      if (found.length > 1) out.push({ level: c.soft ? "warn" : "error", text: c.text });
    }
    const optifine = mods.find((f) => /optifine|optifabric/i.test(f.file));
    if (optifine && RENDER.some((x) => projects.has(x)))
      out.push({ level: "error", text: `OptiFine (${optifine.file}) не работает вместе с Sodium, Embeddium, Iris и Oculus. Оставьте что-то одно.` });
    if (on.some((f) => f.folder === "shaderpacks") && !SHADERS.some((x) => projects.has(x)) && !optifine)
      out.push({ level: "warn", text: "Шейдеры включатся только с Iris или Oculus: добавьте его из вкладки «Рекомендуем»." });
    const fabricLike = p.loader === "fabric" || p.loader === "quilt";
    for (const f of mods) {
      const forge = /(^|[-_+.])(neo)?forge([-_+.]|$)/i.test(f.file),
        fabric = /(^|[-_+.])(fabric|quilt)([-_+.]|$)/i.test(f.file);
      if (fabricLike && forge && !fabric) out.push({ level: "warn", text: `Похоже, ${f.file} — мод для Forge. В сборке на ${LOADERS[p.loader]} он не загрузится.` });
      if (!fabricLike && p.loader !== "vanilla" && fabric && !forge) out.push({ level: "warn", text: `Похоже, ${f.file} — мод для Fabric. В сборке на ${LOADERS[p.loader]} он не загрузится.` });
    }
    const off = B.files.filter((f) => !f.enabled).length;
    if (off) out.push({ level: "info", text: `Выключено файлов: ${off}. В игру и в публикацию они не попадут.` });
    const foreign = on.filter((f) => FOLDERS.includes(f.folder)).length - parts().length;
    if (foreign > 0) out.push({ level: "info", text: `Не из каталога: ${foreign}. Такие файлы остаются у вас, но в опубликованную сборку не войдут.` });
    if (!out.some((x) => x.level !== "info")) out.unshift({ level: "ok", text: "Конфликтов не найдено. Зависимости модов лаунчер ставит сам." });
    return out;
  }
  const checkIcon = { ok: "check", info: "info", warn: "alert", error: "alert" };
  const checks = () =>
    `<ul class="build-checks">${findings()
      .map((x) => `<li class="is-${x.level}">${icon(checkIcon[x.level])}<span>${e(x.text)}</span></li>`)
      .join("")}</ul>`;

  function row(item, mine) {
    const cover = safeImage(item.cover);
    const inBuild = has(item, mine);
    const action = B.tab === "packs" ? `<button class="btn small" data-builder="pack" data-id="${Number(item.id)}">${icon("download")}Открыть</button>` : inBuild ? `<span class="tag ok">${icon("check")}В сборке</span>` : `<button class="btn small primary" data-builder="add" data-id="${Number(item.id)}">${icon("plus")}Добавить</button>`;
    return `<article class="build-row${inBuild ? " is-in" : ""}"><span class="build-cover">${cover ? `<img alt="" loading="lazy" decoding="async" src="${cover}">` : art(B.tab === "packs" ? "chest" : "anvil")}</span><div class="build-text"><strong>${e(item.title)}</strong><small>${e(item.why || (item.summary || "").slice(0, 120))}</small><small class="build-meta">${icon("download")}${short(item.downloads)}</small></div>${action}</article>`;
  }
  // Our own mod stays pinned at the top of the picks: it is not in the catalog, the
  // launcher installs it into Fabric profiles of the versions it is built for.
  function pinned() {
    const c = B.client,
      p = profile();
    if (!c || c.error) return "";
    const games = c.games?.length ? c.games : [c.minecraft || "1.21.11"];
    const where = games.length > 1 ? `${games.slice(0, -1).join(", ")} и ${games.at(-1)}` : games[0];
    const on = c.fits && c.enabled;
    const note = c.fits
      ? `Облик, неон элитр, шлейфы, эмоции, питомцы, бейдж клиента и микрофоны игроков. ${clientKeys()}`
      : p.loader !== "fabric"
        ? `Работает в профилях Fabric ${where}. В сборке на ${LOADERS[p.loader] || p.loader} он не запустится.`
        : `Есть для Minecraft ${where}. Для ${p.game} мод ещё не собран.`;
    const action = on
      ? `<span class="build-pin-actions"><span class="tag ok">${icon("check")}В сборке</span><button class="btn small" data-builder="client-off">Убрать</button></span>`
      : c.fits
        ? `<button class="btn small primary" data-builder="client-on">${icon("plus")}Добавить</button>`
        : `<span class="tag">${icon("lock")}${e(games[0])}</span>`;
    return `<article class="build-row build-pin${on ? " is-in" : ""}${c.fits ? "" : " is-off"}"><span class="build-cover"><img alt="" src="mark.png" width="32" height="32"></span><div class="build-text"><strong>Forum Client <span class="pin-tag">${icon("star")}Закреплено</span></strong><small>${e(note)}</small><small class="build-meta">${icon("sparkles")}Наш мод · ставится вместе с Fabric API</small></div>${action}</article>`;
  }
  function list() {
    const box = $("#build-list");
    if (!box) return;
    const mine = installed();
    let head = "";
    if (B.tab === "picks") {
      const missing = B.items.filter((x) => x.base && !has(x, mine));
      head = pinned() + (missing.length ? `<div class="build-base"><div><strong>Базовый набор оптимизации</strong><small>Ещё ${missing.length} из рекомендованных: больше FPS и меньше памяти</small></div><button class="btn primary" data-builder="base">${icon("zap")}Добавить всё</button></div>` : "");
    }
    const empty =
      B.tab === "search" && !B.q
        ? "Введите название мода: поиск покажет только то, что подходит этой сборке."
        : B.tab === "packs"
          ? "Готовых сборок для этой версии и загрузчика пока нет."
          : "Здесь пока пусто для этой версии и загрузчика.";
    box.innerHTML = head + (B.items.length ? B.items.map((x) => row(x, mine)).join("") : `<div class="empty">${art("compass")}<p>${e(empty)}</p></div>`);
    box.setAttribute("aria-busy", "false");
    $("#build-more").innerHTML = B.more ? `<button class="btn small" data-builder="more">Показать ещё</button>` : "";
  }
  // Three tabs and a list of themes: fourteen groups as chips would crowd the window.
  function tabs() {
    const own = [
      ["picks", "Рекомендуем"],
      ["packs", "Готовые сборки"],
      ["search", "Поиск"],
    ];
    const chips = own.map(([k, v]) => `<button type="button" class="filter-chip" data-builder="tab" data-tab="${k}" aria-pressed="${k === B.tab}">${e(v)}</button>`).join("");
    const groups = B.data?.tags || [];
    if (!groups.length) return chips;
    const options = groups.map((t) => `<option value="${e(t.tag)}"${t.tag === B.tab ? " selected" : ""}>${e(t.label)}</option>`).join("");
    return `${chips}<select id="build-group" class="build-group" aria-label="Моды по темам"><option value="">Моды по темам…</option>${options}</select>`;
  }
  document.addEventListener("change", (ev) => {
    if (ev.target.id !== "build-group" || !ev.target.value) return;
    B.tab = ev.target.value;
    $$(".build-tabs [data-tab]").forEach((n) => n.setAttribute("aria-pressed", "false"));
    $("#build-search").hidden = true;
    load();
  });
  function frame() {
    const p = profile();
    const modded = p.loader !== "vanilla";
    dialog(
      "Конструктор сборки",
      `<div class="builder"><header class="build-head"><div><strong>${e(p.name)}</strong><small>Minecraft ${e(p.game)} · ${e(LOADERS[p.loader] || p.loader)} · <span id="build-count">${modCount()}</span></small></div><div class="actions">${modded ? `<button class="btn" data-builder="publish">${icon("upload")}Опубликовать</button>` : ""}</div></header>
      <div id="build-checks">${checks()}</div>
      ${modded ? "" : `<p class="build-note">${icon("info")}Моды работают с загрузчиком: создайте профиль Fabric, Forge или NeoForge. Готовые сборки для ${e(p.game)} — ниже.</p>`}
      <nav class="build-tabs filter-chips" aria-label="Разделы конструктора">${tabs()}</nav>
      <form id="build-search" class="searchbar"${B.tab === "search" ? "" : " hidden"}><div class="field">${icon("search")}<input name="q" maxlength="100" value="${e(B.q)}" placeholder="Название мода" aria-label="Поиск модов для сборки"></div><button class="btn primary">Найти</button></form>
      <div id="build-list" class="build-list" aria-live="polite" aria-busy="true">${skeletons(5, "row")}</div><div class="more" id="build-more"></div></div>`,
      "wide",
    );
    $("#build-search").addEventListener("submit", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      B.q = new FormData(ev.target).get("q").trim();
      load();
    });
  }
  async function refreshFiles() {
    B.files = await invoke("profile_files", { profile: B.profile });
    const box = $("#build-checks");
    if (box) box.innerHTML = checks();
    const n = $("#build-count");
    if (n) n.textContent = modCount();
  }
  async function load(append = false) {
    const seq = ++B.seq,
      p = profile();
    if (!append) {
      B.page = 1;
      B.items = [];
      const box = $("#build-list");
      if (box) {
        box.innerHTML = skeletons(5, "row");
        box.setAttribute("aria-busy", "true");
      }
    }
    try {
      let r;
      if (B.tab === "picks" || B.tab === "packs") {
        B.data = B.data || (await invoke("browse", { section: "builder", query: query() }));
        r = { items: B.tab === "picks" ? B.data.picks : B.data.packs, more: false };
      } else if (B.tab === "search") {
        r = B.q ? await invoke("browse", { section: "catalog", query: query({ q: B.q, kind: "mod", page: B.page }) }) : { items: [], more: false };
      } else r = await invoke("browse", { section: "builder", query: query({ tag: B.tab, page: B.page }) });
      if (seq !== B.seq || !$("#build-list") || profile() !== p) return;
      B.items.push(...(r.items || []));
      B.more = !!r.more;
      list();
    } catch (err) {
      if (seq !== B.seq || !$("#build-list")) return;
      $("#build-list").innerHTML = `<div class="empty">${art("compass")}<p>Не удалось загрузить: ${e(String(err?.message || err))}</p><button class="btn small" data-builder="retry">Повторить</button></div>`;
    }
  }
  async function add(ids) {
    const p = profile();
    const failed = [];
    const later = [];
    let open = false;
    if (s.busy) {
      toast("Дождитесь конца текущей установки или запуска игры", true);
      return;
    }
    const items = ids.map((id) => ({ kind: "mod", profile: p.id, resource: id, title: B.items.find((x) => Number(x.id) === id)?.title || "Мод" }));
    await job(async () => {
      // Written down first: a set cut off by a phone that ran flat goes on from where it stopped.
      [...items].reverse().forEach(rememberPending);
      const mine = new Set(items.map(pendingId));
      const said = await invoke("add_mods", { profile: p.id, resources: ids }).catch((err) => ids.map(() => err));
      forgetPending((x) => mine.has(pendingId(x)));
      items.forEach((item, i) => {
        const err = said[i];
        if (!err) return;
        if (err.again || err.playing) {
          open ||= !!err.playing;
          stopped(item, err, true);
          later.push(item.title);
        } else failed.push(`${item.title}: ${err.message || err}`);
      });
    });
    await refreshFiles().catch(() => {});
    if ($("#build-list")) list();
    if (failed.length) toast(failed.slice(0, 2).join(" · "), true);
    else if (later.length) toast(`${open ? "Сборка сейчас открыта. Когда закроете Minecraft, лаунчер добавит сам" : "Связь прервалась. Лаунчер добавит сам"}: ${later.slice(0, 3).join(", ")}`, true);
    else toast(ids.length > 1 ? `Добавлено модов: ${ids.length}` : "Мод добавлен в сборку");
  }
  // A mod whose install was cut off, continued from the card in the corner.
  async function resume(item, auto) {
    await job(
      async () => {
        const id = rememberPending(item);
        const [err] = await invoke("add_mods", { profile: item.profile, resources: [item.resource] });
        if (err) throw err;
        forgetPending((x) => pendingId(x) === id);
        toast(`«${item.title}» добавлен в сборку`);
      },
      (err) => stopped(item, err, auto),
    );
    if (!$("#build-list")) return;
    await refreshFiles().catch(() => {});
    list();
  }
  function publishForm() {
    const p = profile();
    const ready = parts();
    if (!s.user) {
      dialog("Публикация сборки", `<div class="stack"><p>Сборка публикуется от вашего имени: подключите аккаунт форума.</p><div class="actions">${btn("connect", icon("link") + "Войти через браузер", "primary")}</div></div>`);
      return;
    }
    // A build that cannot start must not reach the catalog.
    const errors = findings().filter((x) => x.level === "error");
    if (errors.length) {
      dialog("Публикация сборки", `<div class="stack"><p>Сначала уберите конфликты — с ними сборка не запустится:</p><ul class="build-checks">${errors.map((x) => `<li class="is-error">${icon("alert")}<span>${e(x.text)}</span></li>`).join("")}</ul><div class="actions"><button class="btn primary" data-builder="back">${icon("arrow-left")}К конструктору</button></div></div>`);
      return;
    }
    if (!ready.length) {
      dialog("Публикация сборки", `<div class="stack"><p>В сборке пока нет модов из каталога. Добавьте их в конструкторе — тогда сборку можно будет опубликовать.</p><div class="actions"><button class="btn primary" data-builder="back">${icon("arrow-left")}К конструктору</button></div></div>`);
      return;
    }
    const left = enabled().filter((f) => FOLDERS.includes(f.folder)).length - ready.length;
    dialog(
      "Публикация сборки",
      `<form id="build-publish" class="stack"><p class="muted">Сборка станет черновиком на forum-minecraft.ru: добавьте обложку и описание и отправьте на проверку. Форум сверит каждый файл с каталогом.</p>
      <label>Название<input name="name" required minlength="3" maxlength="100" value="${e(p.name)}"></label>
      <label>Коротко о сборке<textarea name="summary" maxlength="300" rows="3" placeholder="Для кого сборка и чем она хороша"></textarea></label>
      <p class="faint">Войдёт файлов: ${ready.length}${left > 0 ? ` · не из каталога и не войдут: ${left}` : ""} · Minecraft ${e(p.game)} · ${e(LOADERS[p.loader])}</p>
      <div class="actions"><button class="btn" type="button" data-builder="back">${icon("arrow-left")}Назад</button><button class="btn primary">${icon("upload")}Создать черновик</button></div></form>`,
    );
    $("#build-publish").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const d = Object.fromEntries(new FormData(ev.target));
      const submit = ev.target.querySelector("button:not([type])");
      submit.disabled = true;
      $("#dialog-status").textContent = "Форум проверяет файлы сборки…";
      try {
        const r = await invoke("forum", {
          method: "POST",
          path: "/api/launcher/builds",
          data: { name: d.name, summary: d.summary, game: p.game, loader: p.loader, loader_version: p.loader_version || "", based_on: p.resource || "", items: JSON.stringify(ready) },
        });
        dialog(
          "Черновик создан",
          `<div class="stack"><p>Сборка «${e(d.name)}» сохранена на форуме как черновик: ${Number(r.files)} файлов. Откройте её на сайте, добавьте обложку и описание и отправьте на проверку — после неё сборка появится в каталоге и в лаунчере.</p><div class="actions"><button class="btn primary" data-builder="site" data-path="${e(r.edit)}">${icon("external-link")}Открыть на сайте</button><button class="btn" data-builder="back">К конструктору</button></div></div>`,
        );
      } catch (err) {
        submit.disabled = false;
        $("#dialog-status").textContent = String(err?.message || err);
      }
    });
  }
  async function open(id) {
    B.profile = id;
    B.data = null;
    B.tab = "picks";
    B.q = "";
    B.files = [];
    B.client = null;
    if (!profile()) return;
    try {
      B.files = await invoke("profile_files", { profile: id });
    } catch {
      B.files = [];
    }
    // The pin draws once the launcher knows which versions the mod is built for.
    invoke("client_info", { profile: id })
      .then((c) => {
        if (B.profile !== id) return;
        B.client = c;
        if ($("#build-list") && B.tab === "picks" && B.data) list();
      })
      .catch(() => {});
    frame();
    if (profile().loader === "vanilla") B.tab = "packs";
    $$(".build-tabs [data-tab]").forEach((n) => n.setAttribute("aria-pressed", String(n.dataset.tab === B.tab)));
    await load();
    // The groups come with the overview: draw them once it is here.
    const nav = $(".build-tabs");
    if (nav && B.data) nav.innerHTML = tabs();
  }
  async function click(b) {
    switch (b.dataset.builder) {
      case "tab":
        B.tab = b.dataset.tab;
        if ($("#build-group")) $("#build-group").value = "";
        $$(".build-tabs [data-tab]").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
        $("#build-search").hidden = B.tab !== "search";
        if (B.tab === "search") $("#build-search input").focus();
        await load();
        break;
      case "more":
        B.page++;
        await load(true);
        break;
      case "retry":
        await load();
        break;
      case "add":
        await add([Number(b.dataset.id)]);
        break;
      case "base": {
        const mine = installed();
        await add(B.items.filter((x) => x.base && !has(x, mine)).map((x) => Number(x.id)));
        break;
      }
      case "pack": {
        const pack = B.items.find((x) => Number(x.id) === Number(b.dataset.id));
        if (pack) {
          s.filterFiles = false;
          await resourceDialog({ ...pack, kind: "modpack" });
        }
        break;
      }
      case "client-on":
      case "client-off": {
        const p = profile(),
          on = b.dataset.builder === "client-on";
        await job(async () => {
          showActivity(on ? "Ставим Forum Client и Fabric API…" : "Убираем Forum Client из профиля…");
          await invoke("set_client", { profile: p.id, on });
          toast(on ? `Forum Client включён в сборке «${p.name}». ${clientKeys()}` : `Forum Client убран из сборки «${p.name}»`);
        });
        B.client = await invoke("client_info", { profile: p.id }).catch(() => B.client);
        await refreshFiles().catch(() => {});
        if ($("#build-list")) list();
        break;
      }
      case "publish":
        publishForm();
        break;
      case "back":
        await open(B.profile);
        break;
      case "site":
        await openSite(b.dataset.path);
        break;
    }
  }
  window.builder = { open, click, resume };
})();
