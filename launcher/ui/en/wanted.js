// Made of ../wanted.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
/* ——— Files a pack only names ———
   Some authors share their mods from their own pages alone: a pack brings a list of such
   files and does not start without them. What the forum has under the same names is already
   in place. The pages of the rest open in the browser, a few at a time; the launcher takes
   what has come from the folder of downloads and starts the game by itself once nothing is
   missing. A phone does not let one app read the downloads of another: there the player
   shows the files. Some pages do not tell the name of their file: such a pack opens without
   them, and what has come is known by the words of the page and by the time it was opened. */
const wanted = (() => {
  const TICK = 2000;
  // A page that has brought nothing for so long gives its place to the next one.
  const SILENT = 90000;
  // A window hands a file over in parts of this size.
  const PART = 3 << 20;
  const phone = () => s.os === "android";
  const number = (n) => plural(n, ["file","files","files"]);
  let now = null;

  const shown = () => !!now && now.seq === s.dialogSeq && $("#dialog").open;
  const here = (x) => !now.left.some((y) => y.file === x.file);
  // The damaged copy lies in the downloads until a whole one comes after it.
  const bad = (x) => now.damaged.includes(x.file) && !(now.opened.get(x.file) > Date.now() - 30000);
  // On a phone nothing is known of a page once it is open.
  const waited = (x) => !phone() && now.opened.get(x.file) > Date.now() - SILENT && !bad(x);
  const fresh = () => now.left.filter((x) => x.site && !now.opened.has(x.file));
  // The pages a file without a telling name may have come from, the last one first.
  const waits = () => [...now.opened.keys()].reverse().filter((file) => now.left.some((x) => x.file === file && (phone() || waited(x))));

  /** Shows what the profile still needs. False when nothing is missing and the game may start;
      otherwise `then` is called as soon as everything is there. */
  async function asks(p, then = null) {
    const ask = (command) => invoke(command, { profile: p.id }).catch(() => []);
    let left = await ask("wanted_files");
    if (!left.length) return false;
    // A pack from an older launcher, or put in while the forum was silent: a part of the files
    // may come from the catalogue.
    const asked = saved("wanted-asked") || {};
    if (!s.busy && left.some((x) => !x.loose) && Date.now() - (asked[p.id] || 0) > 864e5) {
      await job(async () => {
        left = await invoke("wanted_fetch", { profile: p.id });
      });
      remember(p.id);
      if (!left.length) return false;
    }
    show(p, left, then);
    return true;
  }
  /** The catalogue has just been asked for the files of this profile. */
  function remember(id) {
    const all = Object.entries(saved("wanted-asked") || {}).filter(([key]) => key !== id && s.profiles.some((p) => p.id === key));
    store("wanted-asked", Object.fromEntries([...all, [id, Date.now()]]));
  }

  function show(p, left, then) {
    clearTimeout(now?.timer);
    now = { profile: p.id, name: p.name, all: left, left, opened: new Map(), damaged: [], since: since(p.id), going: false, then };
    const sites = [...new Set(left.map(siteOf).filter(Boolean))];
    const where = sites.length === 1 ? ` for ${sites[0]}` : "";
    const how = phone()
      ? ". Open the pages one by one, the download will start by itself, and then mark what you downloaded with the “Choose files” button."
      : ", so they did not go into the modpack. The launcher will open the pages in a browser, take what is downloaded from the “Downloads” folder by itself and put it in place.";
    dialog(
      `The modpack is short of ${number(left.length)}`,
      `<div class="stack wanted"><p>The authors give these files out only from their own pages${e(where)}${how}${then ? " As soon as everything is there, the game will start." : ""}</p><div class="wanted-count" role="status"><span class="meter"><span></span></span><b class="num"></b></div><ul class="wanted-list"></ul><p class="faint" id="wanted-note" hidden></p><div class="actions"></div></div>`,
      "wanted-dialog",
    );
    now.seq = s.dialogSeq;
    draw();
    tick();
  }
  /** When these files were first asked for: what came later was fetched for the pack, also while
      the launcher was closed. */
  function since(id) {
    const all = Object.fromEntries(Object.entries(saved("wanted-since") || {}).filter(([key, at]) => at > Date.now() - 7 * 864e5 && s.profiles.some((p) => p.id === key)));
    all[id] ||= Date.now();
    store("wanted-since", all);
    return all[id];
  }
  const siteOf = (x) => (/(^|\.)(curseforge\.com|forgecdn\.net)$/.test(x.site) ? "CurseForge" : x.site);

  function draw() {
    if (!shown()) return;
    const box = $(".wanted"),
      list = box.querySelector(".wanted-list"),
      { all, left } = now,
      got = all.length - left.length;
    $("#dialog-title").textContent = `The modpack is short of ${number(left.length)}`;
    box.querySelector(".meter > span").dataset.css = `--v:${Math.round((got / all.length) * 100)}%`;
    box.querySelector(".wanted-count .num").textContent = `${got} of ${all.length}`;
    const rows = all.map((x) => {
      const state = here(x) ? "here" : bad(x) ? "bad" : waited(x) ? "open" : now.opened.has(x.file) ? "late" : "";
      return { x, state };
    });
    const look = rows.map((r) => r.state).join();
    if (list.dataset.look !== look) {
      // The list is drawn anew under the player's hand: the place and the focus stay.
      const focus = list.contains(document.activeElement) && document.activeElement.dataset.wantedPage;
      const word = { here: "in place", bad: "did not download in full", open: "waiting for the download", late: phone() ? "the page is open" : "not downloaded yet", "": "" };
      list.dataset.look = look;
      list.innerHTML = rows
        .map(({ x, state }) => {
          const page = state !== "here" && state !== "open" && x.site ? `<button type="button" class="btn small" data-wanted-page="${e(x.file)}">${state ? "Again" : "Page"}</button>` : "";
          return `<li class="${state}">${icon(state === "here" ? "check" : state === "bad" ? "alert" : x.folder === "mods" ? "puzzle" : "image")}<div><strong>${e(x.title)}</strong><small>${e([word[state], x.loose ? siteOf(x) : x.file].filter(Boolean).join(" · "))}</small></div>${page}</li>`;
        })
        .join("");
      if (focus) [...list.querySelectorAll("[data-wanted-page]")].find((b) => b.dataset.wantedPage === focus)?.focus({ preventScroll: true });
    }
    // Without a texture the pack plays; without a mod most likely not, and that way is offered
    // only when the pages have brought nothing. Some packs open without their mods as well.
    const tried = !fresh().length && !left.some(waited);
    const harmless = left.every((x) => x.loose || x.folder !== "mods");
    const poorer = harmless && left.some((x) => x.folder === "mods");
    const note = $("#wanted-note");
    note.hidden = !poorer && (harmless || !tried);
    note.textContent = poorer ? "Without these mods the modpack will open, but some of its quests and items will be missing." : "Without these mods the modpack will most likely not start.";
    const waiting = now.going && !tried;
    const more = !left.some((x) => x.site)
      ? ""
      : phone()
        ? fresh().length
          ? main("next", icon("external") + (now.opened.size ? "Next page" : "Open the page"), !now.opened.size)
          : ""
        : waiting
          ? `<span class="wanted-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Waiting for the download</span>`
          : main("open", icon("external") + (now.opened.size ? "Open the remaining ones" : "Open the pages"), true);
    const choose = `<label class="btn${phone() && now.opened.size ? " primary" : ""}" tabindex="0" role="button">${icon("folder")}Choose files<input type="file" multiple hidden data-wanted-files${phone() ? "" : ' accept=".jar,.zip"'}></label>`;
    const without = harmless || tried ? main("without", now.then ? "Play without them" : "Do without them") : "";
    const acts = more + choose + without;
    const actions = box.querySelector(".actions");
    if (now.acts !== acts) {
      const focus = actions.contains(document.activeElement) && document.activeElement.dataset.wanted;
      actions.innerHTML = now.acts = acts;
      if (focus) (actions.querySelector(`[data-wanted="${focus}"]`) || actions.querySelector(".btn"))?.focus({ preventScroll: true });
    }
  }
  const main = (act, text, primary = false) => `<button type="button" class="btn${primary ? " primary" : act === "without" ? " ghost" : ""}" data-wanted="${act}">${text}</button>`;

  /** Looks at what has come. The window may be behind the browser all this time. */
  async function tick() {
    const mine = now;
    clearTimeout(mine.timer);
    const state = await invoke("wanted_collect", { profile: mine.profile, since: mine.since, waits: waits() }).catch(() => null);
    if (now !== mine || !shown()) return;
    if (state) {
      mine.left = state.left;
      mine.damaged = state.damaged;
    }
    if (!mine.left.length) return done();
    if (mine.going) {
      if (fresh().length) await next().catch(failure);
      else if (!mine.left.some(waited)) mine.going = false;
      if (now !== mine || !shown()) return;
    }
    draw();
    mine.timer = setTimeout(tick, TICK);
  }

  async function open(files) {
    for (const file of files) now.opened.set(file, Date.now());
    draw();
    await invoke("wanted_open", { profile: now.profile, files });
  }
  /** Opens the next pages while only a few of them are waited for. */
  async function next() {
    // An app behind the browser may not open one page more.
    const free = phone() ? 1 : 3 - now.left.filter(waited).length;
    const files = fresh().slice(0, Math.max(0, free));
    if (files.length) await open(files.map((x) => x.file));
  }

  /** Files the player has shown: each goes where the pack wants it, by its name. */
  async function give(files) {
    const mine = now,
      strange = [];
    for (const file of files) {
      let known = file.size > 0;
      try {
        for (let at = 0; known && at < file.size; at += PART)
          known = await invoke("wanted_give", { profile: mine.profile, name: file.name, data: await text(file.slice(at, at + PART)), first: !at, last: at + PART >= file.size, waits: waits() });
        if (!known) strange.push(file.name);
      } catch (err) {
        failure(err);
      }
    }
    if (strange.length) toast(`Not from this modpack: ${strange.slice(0, 3).join(", ")}${strange.length > 3 ? ` and ${strange.length - 3} more` : ""}`, true);
    if (now === mine && shown()) await tick();
  }
  const text = (part) =>
    new Promise((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result.slice(reader.result.indexOf(",") + 1));
      reader.onerror = () => fail(Error("The file cannot be read, choose it again"));
      reader.readAsDataURL(part);
    });

  /** The window has done its work, and nothing looks after it any more. */
  function leave() {
    const mine = now;
    clearTimeout(mine.timer);
    now = null;
    close();
    return mine;
  }
  async function done() {
    const { then, name } = leave();
    toast(then ? "All files are in place, starting the game" : `All files of the modpack “${name}” are in place`);
    if (then) await then();
    else if (!phone()) bringToFront();
  }
  async function without() {
    const mine = now;
    await invoke("wanted_skip", { profile: mine.profile });
    // While it was being written down, the last file may have come and the game be started by that.
    if (now !== mine) return;
    leave();
    if (mine.then) await mine.then();
  }

  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-wanted], [data-wanted-page]");
    if (!b || !shown()) return;
    let act;
    if (b.dataset.wantedPage) act = open([b.dataset.wantedPage]);
    else if (b.dataset.wanted === "without") act = without();
    else {
      // What has been opened in vain is opened again.
      if (!fresh().length) now.opened.clear();
      now.going = !phone();
      act = next();
    }
    act.catch(failure);
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.matches?.("[data-wanted-files]") && shown()) give([...ev.target.files]).catch(failure);
  });
  document.addEventListener("keydown", (ev) => {
    // Asked in two steps: a WebView of an old phone does not know such a selector and throws.
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches?.("label") && ev.target.querySelector("[data-wanted-files]")) {
      ev.preventDefault();
      ev.target.click();
    }
  });
  // Back from the browser, the player sees at once what has come.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && shown()) tick();
  });

  return { asks, remember };
})();
