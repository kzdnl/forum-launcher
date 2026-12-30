// Made of ../builder.js by "go run ./cmd/words launcher": change that file, not this one.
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
    { projects: ["AANobbMI", "sk9rgfiA"], text: "Sodium and Embeddium are two rendering engines. Keep one." },
    { projects: ["YL57xq9U", "GchcoXML"], text: "Iris and Oculus are two shader loaders. Keep one." },
    { projects: ["fRiHVvU7", "u6dRKJwZ", "nfn13YXA"], text: "Several recipe books (EMI, JEI, REI): one is enough.", soft: true },
    { projects: ["1bokaNcj", "lfHFW1mp"], text: "Two minimaps: one is enough.", soft: true },
  ];
  const SHADERS = ["YL57xq9U", "GchcoXML"];
  const RENDER = ["AANobbMI", "sk9rgfiA", "YL57xq9U", "GchcoXML"];

  const profile = () => s.profiles.find((p) => p.id === B.profile);
  const query = (extra = {}) => ({ game: profile().game, loader: profile().loader, page: 1, ...extra });
  const enabled = () => B.files.filter((f) => f.enabled);
  const modCount = () => {
    const n = enabled().filter((f) => f.folder === "mods").length;
    return `${n} ${wordFor(n, "mod","mods","mods")}`;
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
      out.push({ level: "error", text: `OptiFine (${optifine.file}) does not work together with Sodium, Embeddium, Iris and Oculus. Keep one or the other.` });
    if (on.some((f) => f.folder === "shaderpacks") && !SHADERS.some((x) => projects.has(x)) && !optifine)
      out.push({ level: "warn", text: "Shaders switch on only with Iris or Oculus: add it from the “Recommended” tab." });
    const fabricLike = p.loader === "fabric" || p.loader === "quilt";
    for (const f of mods) {
      const forge = /(^|[-_+.])(neo)?forge([-_+.]|$)/i.test(f.file),
        fabric = /(^|[-_+.])(fabric|quilt)([-_+.]|$)/i.test(f.file);
      if (fabricLike && forge && !fabric) out.push({ level: "warn", text: `It looks like ${f.file} is a mod for Forge. It will not load in a ${LOADERS[p.loader]} modpack.` });
      if (!fabricLike && p.loader !== "vanilla" && fabric && !forge) out.push({ level: "warn", text: `It looks like ${f.file} is a mod for Fabric. It will not load in a ${LOADERS[p.loader]} modpack.` });
    }
    const off = B.files.filter((f) => !f.enabled).length;
    if (off) out.push({ level: "info", text: `Files switched off: ${off}. They go neither into the game nor into the published modpack.` });
    const foreign = on.filter((f) => FOLDERS.includes(f.folder)).length - parts().length;
    if (foreign > 0) out.push({ level: "info", text: `Not from the catalog: ${foreign}. Such files stay with you but do not go into the published modpack.` });
    if (!out.some((x) => x.level !== "info")) out.unshift({ level: "ok", text: "No conflicts were found. The launcher installs what mods depend on by itself." });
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
    const action = B.tab === "packs" ? `<button class="btn small" data-builder="pack" data-id="${Number(item.id)}">${icon("download")}Open</button>` : inBuild ? `<span class="tag ok">${icon("check")}In the modpack</span>` : `<button class="btn small primary" data-builder="add" data-id="${Number(item.id)}">${icon("plus")}Add</button>`;
    return `<article class="build-row${inBuild ? " is-in" : ""}"><span class="build-cover">${cover ? `<img alt="" loading="lazy" decoding="async" src="${cover}">` : art(B.tab === "packs" ? "chest" : "anvil")}</span><div class="build-text"><strong>${e(item.title)}</strong><small>${e(item.why || (item.summary || "").slice(0, 120))}</small><small class="build-meta">${icon("download")}${short(item.downloads)}</small></div>${action}</article>`;
  }
  // Our own mod stays pinned at the top of the picks: it is not in the catalog, the
  // launcher installs it into Fabric profiles of the versions it is built for.
  function pinned() {
    const c = B.client,
      p = profile();
    if (!c || c.error) return "";
    const games = c.games?.length ? c.games : [c.minecraft || "1.21.11"];
    const where = games.length > 1 ? `${games.slice(0, -1).join(", ")} and ${games.at(-1)}` : games[0];
    const on = c.fits && c.enabled;
    const note = c.fits
      ? `Your look, elytra neon, trails, emotes, pets, the client badge and microphones of players. ${clientKeys()}`
      : p.loader !== "fabric"
        ? `Works in ${where} Fabric profiles. It will not start in a ${LOADERS[p.loader] || p.loader} modpack.`
        : `Exists for Minecraft ${where}. The mod is not built for ${p.game} yet.`;
    const action = on
      ? `<span class="build-pin-actions"><span class="tag ok">${icon("check")}In the modpack</span><button class="btn small" data-builder="client-off">Remove</button></span>`
      : c.fits
        ? `<button class="btn small primary" data-builder="client-on">${icon("plus")}Add</button>`
        : `<span class="tag">${icon("lock")}${e(games[0])}</span>`;
    return `<article class="build-row build-pin${on ? " is-in" : ""}${c.fits ? "" : " is-off"}"><span class="build-cover"><img alt="" src="mark.png" width="32" height="32"></span><div class="build-text"><strong>Forum Client <span class="pin-tag">${icon("star")}Pinned</span></strong><small>${e(note)}</small><small class="build-meta">${icon("sparkles")}Our own mod · installed together with Fabric API</small></div>${action}</article>`;
  }
  function list() {
    const box = $("#build-list");
    if (!box) return;
    const mine = installed();
    let head = "";
    if (B.tab === "picks") {
      const missing = B.items.filter((x) => x.base && !has(x, mine));
      head = pinned() + (missing.length ? `<div class="build-base"><div><strong>Basic optimization set</strong><small>${missing.length} more of the recommended ones: more FPS and less memory</small></div><button class="btn primary" data-builder="base">${icon("zap")}Add all</button></div>` : "");
    }
    const empty =
      B.tab === "search" && !B.q
        ? "Enter the name of a mod: the search shows only what fits this modpack."
        : B.tab === "packs"
          ? "There are no ready modpacks for this version and mod loader yet."
          : "Nothing here yet for this version and mod loader.";
    box.innerHTML = head + (B.items.length ? B.items.map((x) => row(x, mine)).join("") : `<div class="empty">${art("compass")}<p>${e(empty)}</p></div>`);
    box.setAttribute("aria-busy", "false");
    $("#build-more").innerHTML = B.more ? `<button class="btn small" data-builder="more">Show more</button>` : "";
  }
  // Three tabs and a list of themes: fourteen groups as chips would crowd the window.
  function tabs() {
    const own = [
      ["picks", "Recommended"],
      ["packs", "Ready modpacks"],
      ["search", "Search"],
    ];
    const chips = own.map(([k, v]) => `<button type="button" class="filter-chip" data-builder="tab" data-tab="${k}" aria-pressed="${k === B.tab}">${e(v)}</button>`).join("");
    const groups = B.data?.tags || [];
    if (!groups.length) return chips;
    const options = groups.map((t) => `<option value="${e(t.tag)}"${t.tag === B.tab ? " selected" : ""}>${e(t.label)}</option>`).join("");
    return `${chips}<select id="build-group" class="build-group" aria-label="Mods by topic"><option value="">Mods by topic…</option>${options}</select>`;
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
      "Modpack builder",
      `<div class="builder"><header class="build-head"><div><strong>${e(p.name)}</strong><small>Minecraft ${e(p.game)} · ${e(LOADERS[p.loader] || p.loader)} · <span id="build-count">${modCount()}</span></small></div><div class="actions">${modded ? `<button class="btn" data-builder="publish">${icon("upload")}Publish</button>` : ""}</div></header>
      <div id="build-checks">${checks()}</div>
      ${modded ? "" : `<p class="build-note">${icon("info")}Mods work with a mod loader: create a Fabric, Forge or NeoForge profile. Ready modpacks for ${e(p.game)} are below.</p>`}
      <nav class="build-tabs filter-chips" aria-label="Sections of the builder">${tabs()}</nav>
      <form id="build-search" class="searchbar"${B.tab === "search" ? "" : " hidden"}><div class="field">${icon("search")}<input name="q" maxlength="100" value="${e(B.q)}" placeholder="Name of a mod" aria-label="Search for mods for the modpack"></div><button class="btn primary">Search</button></form>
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
      $("#build-list").innerHTML = `<div class="empty">${art("compass")}<p>Could not load: ${e(String(err?.message || err))}</p><button class="btn small" data-builder="retry">Try again</button></div>`;
    }
  }
  async function add(ids) {
    const p = profile();
    const failed = [];
    const later = [];
    let open = false;
    if (s.busy) {
      toast("Wait until the current installation or launch ends", true);
      return;
    }
    const items = ids.map((id) => ({ kind: "mod", profile: p.id, resource: id, title: B.items.find((x) => Number(x.id) === id)?.title || "Mod" }));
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
    else if (later.length) toast(`${open ? "The modpack is open now. The launcher will add it by itself once you close Minecraft" : "The connection broke off. The launcher will add it by itself"}: ${later.slice(0, 3).join(", ")}`, true);
    else toast(ids.length > 1 ? `Mods added: ${ids.length}` : "The mod is added to the modpack");
  }
  // A mod whose install was cut off, continued from the card in the corner.
  async function resume(item, auto) {
    await job(
      async () => {
        const id = rememberPending(item);
        const [err] = await invoke("add_mods", { profile: item.profile, resources: [item.resource] });
        if (err) throw err;
        forgetPending((x) => pendingId(x) === id);
        toast(`“${item.title}” is added to the modpack`);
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
      dialog("Publishing the modpack", `<div class="stack"><p>The modpack is published in your name: connect a forum account.</p><div class="actions">${btn("connect", icon("link") + "Sign in with the browser", "primary")}</div></div>`);
      return;
    }
    // A build that cannot start must not reach the catalog.
    const errors = findings().filter((x) => x.level === "error");
    if (errors.length) {
      dialog("Publishing the modpack", `<div class="stack"><p>Remove the conflicts first, the modpack will not start with them:</p><ul class="build-checks">${errors.map((x) => `<li class="is-error">${icon("alert")}<span>${e(x.text)}</span></li>`).join("")}</ul><div class="actions"><button class="btn primary" data-builder="back">${icon("arrow-left")}To the builder</button></div></div>`);
      return;
    }
    if (!ready.length) {
      dialog("Publishing the modpack", `<div class="stack"><p>The modpack has no mods from the catalog yet. Add some in the builder, and then it can be published.</p><div class="actions"><button class="btn primary" data-builder="back">${icon("arrow-left")}To the builder</button></div></div>`);
      return;
    }
    const left = enabled().filter((f) => FOLDERS.includes(f.folder)).length - ready.length;
    dialog(
      "Publishing the modpack",
      `<form id="build-publish" class="stack"><p class="muted">The modpack becomes a draft on forum-minecraft.ru: add a cover and a description and send it for review. The forum will compare every file with the catalog.</p>
      <label>Title<input name="name" required minlength="3" maxlength="100" value="${e(p.name)}"></label>
      <label>The modpack in short<textarea name="summary" maxlength="300" rows="3" placeholder="Who the modpack is for and what is good about it"></textarea></label>
      <p class="faint">Files to go in: ${ready.length}${left > 0 ? ` · not from the catalog and will be left out: ${left}` : ""} · Minecraft ${e(p.game)} · ${e(LOADERS[p.loader])}</p>
      <div class="actions"><button class="btn" type="button" data-builder="back">${icon("arrow-left")}Back</button><button class="btn primary">${icon("upload")}Create a draft</button></div></form>`,
    );
    $("#build-publish").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const d = Object.fromEntries(new FormData(ev.target));
      const submit = ev.target.querySelector("button:not([type])");
      submit.disabled = true;
      $("#dialog-status").textContent = "The forum is checking the files of the modpack…";
      try {
        const r = await invoke("forum", {
          method: "POST",
          path: "/api/launcher/builds",
          data: { name: d.name, summary: d.summary, game: p.game, loader: p.loader, loader_version: p.loader_version || "", based_on: p.resource || "", items: JSON.stringify(ready) },
        });
        dialog(
          "The draft is created",
          `<div class="stack"><p>The modpack “${e(d.name)}” is saved on the forum as a draft: ${Number(r.files)} files. Open it on the site, add a cover and a description and send it for review; after that it appears in the catalog and in the launcher.</p><div class="actions"><button class="btn primary" data-builder="site" data-path="${e(r.edit)}">${icon("external-link")}Open on the site</button><button class="btn" data-builder="back">To the builder</button></div></div>`,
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
          showActivity(on ? "Installing Forum Client and Fabric API…" : "Removing Forum Client from the profile…");
          await invoke("set_client", { profile: p.id, on });
          toast(on ? `Forum Client is on in the modpack “${p.name}”. ${clientKeys()}` : `Forum Client is removed from the modpack “${p.name}”`);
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
