// Made of ../app.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
// The bridge to the program, whose words come in the language of the page.
let bridged;
const tauri = () => (bridged ||= tongue.bridge(window.__TAURI__));
const invoke = (name, args = {}) =>
  tauri()
    .core.invoke(name, args)
    .catch((err) => sessionEnded(name, args, err));
// The site may end a session at any moment: it expired, or the player signed out
// everywhere. The launcher then shows the player signed out at once, and asks again
// as a guest for what the site also gives guests: file versions, visuals and the
// shop's list.
async function sessionEnded(name, args, err) {
  const text = String(err?.message || err);
  const guestList =
    (name === "browse" && (args.section === "files" || args.section === "visuals")) ||
    (name === "forum" && args.method === "GET" && String(args.path).startsWith("/api/launcher/cosmetics?"));
  const ended = text.startsWith("The mcDev session has ended") || (guestList && text === "Sign in to your mcDev account");
  if (name === "account" || !s.user || !ended) throw err;
  await verifyAccount().catch(() => {});
  if (s.user || !guestList) throw err;
  return tauri().core.invoke(name, args);
}
const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const e = escapeHTML;
const icon = (name, label = "") => px.icon(name, label);
// The currency everywhere is the 3D crystal (crystal.js); the pixel gem is its fallback.
const coin = () => `<span class="coin" aria-hidden="true">${icon("gem")}</span>`;
const art = (name, cls = "") => px.art(name, cls);
const hydrateIcons = (root = document) =>
  $$("i[data-px]", root).forEach((n) => (n.outerHTML = icon(n.dataset.px)));
hydrateIcons();

const SITE = "https://mcdev.su";
// The site before 2.1.0: what the player has kept and what the site answers may still name it.
const FORMER_SITE = "https://forum-minecraft.ru";
const labels = {
  home: "Lobby",
  library: "Library",
  catalog: "Catalog",
  servers: "Servers",
  wardrobe: "Wardrobe",
  visuals: "Visuals",
  films: "Videos",
  account: "Account",
  settings: "Settings",
};
const kinds = {
  modpack: "Modpacks",
  mod: "Mods",
  shader: "Shaders",
  resourcepack: "Textures",
  datapack: "Data packs",
  world: "Maps",
};
const kindArt = {
  modpack: "chest",
  mod: "anvil",
  shader: "sparkle",
  resourcepack: "gem",
  datapack: "book",
  world: "grass",
};
const loaders = {
  vanilla: "Vanilla",
  fabric: "Fabric",
  forge: "Forge",
  neoforge: "NeoForge",
  quilt: "Quilt",
};
const loaderArt = {
  vanilla: ["grass", "#22466f"],
  fabric: ["fabric", "#4c3f2b"],
  forge: ["anvil", "#3b2d24"],
  neoforge: ["anvil", "#5a3418"],
  quilt: ["quilt", "#3a2a57"],
};
const gameVersions = ["26.4", "26.3", "26.2", "26.1.2", "1.21.11", "1.21.8", "1.21.4", "1.21.1", "1.20.1", "1.19.2", "1.18.2", "1.16.5", "1.12.2"];
// The version a new profile starts on, and the one of the ready mcDev Client profile.
const defaultGame = "1.21.11";
const validNick = (name) =>
  typeof name === "string" && /^[A-Za-z0-9_]{3,16}$/.test(name);
const localNick = (name) => validNick(name) && !/^(guest|player)$/i.test(name);
const saved = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const savedNick =
  [localStorage.getItem("nick"), localStorage.getItem("guest-nick")].find(
    localNick,
  ) || "";
if (savedNick) localStorage.setItem("nick", savedNick);
localStorage.removeItem("mode");

const s = {
  tab: "home",
  os: "",
  profiles: [],
  active: localStorage.getItem("profile") || "",
  nick: savedNick,
  user: localStorage.getItem("forum-user") || "",
  account: null,
  fingerprint: localStorage.getItem("fingerprint") || "",
  pairing: 0,
  busy: false,
  // The games that are open: [{ profile, nick, beside }]. They are no work of the launcher.
  games: [],
  servers: { q: "", edition: "", version: "", page: 1, items: [], more: false, mode: "list" },
  versions: null,
  versionsLoading: null,
  vp: null,
  catalog: { q: "", kind: "", game: "", loader: "", sort: "", page: 1, items: [], more: false },
  resource: null,
  server: null,
  files: [],
  filePage: 1,
  filterFiles: false,
  viewSeq: 0,
  dialogSeq: 0,
  filesSeq: 0,
  settings: { motion: true, sounds: true, calls: true, music: true, ahead: true, servers: true, volume: 100, ...(saved("settings") || {}) },
};
const active = () => s.profiles.find((p) => p.id === s.active) || s.profiles[0];
const opts = (map, value) =>
  Object.entries(map)
    .map(
      ([v, n]) =>
        `<option value="${e(v)}"${v === value ? " selected" : ""}>${e(n)}</option>`,
    )
    .join("");
const btn = (action, text, cls = "") =>
  `<button type="button" class="btn ${cls}" data-action="${action}">${text}</button>`;
const count = (n) => Number(n || 0).toLocaleString("en-GB");
const short = (n) => {
  n = Number(n || 0);
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(".", ",")}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(".", ",")}K`;
  return String(n);
};
const size = (n) =>
  n >= 1073741824
    ? `${(n / 1073741824).toFixed(1).replace(".", ",")} GB`
    : n >= 1048576
      ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB`
      : `${Math.ceil(n / 1024)} KB`;
const facts = (p) => `${e(p.game)} · ${e(loaders[p.loader] || p.loader)}`;
function safeImage(path) {
  if (typeof path !== "string" || !path) return "";
  try {
    const url = new URL(path, SITE);
    if (
      (url.origin !== SITE && url.origin !== FORMER_SITE) ||
      !/^\/(?:proxy\/icon\/|proxy\/image\/[0-9a-f]{64}$|attachments\/\d+\/$|servers\/\d+\/icon\.png$|uploads\/|skins\/assets\/|data\/resource_icons\/|static\/reactions\/server-tags\/[a-z0-9_]+\.webp$|static\/reactions\/noto-emoji\/catalog\/emoji_u[0-9a-f_]+\.svg$|cosmetics\/assets\/|cosmetics\/models\/|static\/looks\/shots\/[a-z]+-[a-z0-9-]+\.jpg$|static\/looks\/visuals\/[a-z]+-[a-z0-9]+\.webp$|static\/game\/items\/[a-z0-9_]+\.png$|static\/avatars\/[a-z]+\/[a-z0-9-]+\.png$|static\/looks\/scene\/[a-z-]+-card\.webp$|members\/\d+\/face\.png$|capes\/(?:texture|preview)\/[a-z0-9-]+\.png$)/.test(
        url.pathname,
      )
    )
      return "";
    return e((window.forumAssetOrigin || SITE) + url.pathname + url.search + (/^#[a-z]+$/.test(url.hash) ? url.hash : ""));
  } catch {
    return "";
  }
}

/* ——— Feedback ——— */
let statusTimer = 0;
function status(text = "", bad = false) {
  if ($("#dialog").open) {
    const target = $("#dialog-status");
    target.textContent = text;
    target.classList.toggle("error", bad);
    if (bad) target.scrollIntoView({ block: "nearest" });
    if (!bad && text) showActivity(text);
    return;
  }
  if (bad) {
    toast(text, true);
    hideActivity();
    return;
  }
  if (text) showActivity(text);
  else hideActivity();
}
/* The launcher reports a line of text and, for a measured step, the bytes or files
   done of their total and the step of several. Speed and time left come from the
   bytes of the same step, smoothed so one slow second does not swing the estimate. */
const pace = { text: "", start: 0, at: 0, done: 0, rate: 0, report: null };
function measure(report) {
  const now = performance.now();
  if (report.text !== pace.text || !(report.done >= pace.done)) {
    Object.assign(pace, { text: report.text, start: now, at: now, done: report.done || 0, rate: 0 });
    return;
  }
  const seconds = (now - pace.at) / 1000;
  if (seconds < 0.5) return;
  const rate = (report.done - pace.done) / seconds;
  pace.rate = pace.rate ? pace.rate * 0.8 + rate * 0.2 : rate;
  pace.at = now;
  pace.done = report.done;
}
function timeLeft(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  if (seconds < 60) return "less than a minute";
  const m = Math.ceil(seconds / 60);
  return m < 60 ? `≈ ${m} min` : `≈ ${Math.floor(m / 60)} h ${m % 60} min`;
}
function progressDetail(r) {
  const parts = [];
  let share = null,
    left = "";
  if (r.total > 0) {
    share = Math.min(1, r.done / r.total);
    parts.push(`${Math.floor(share * 100)}%`, `${size(r.done)} of ${size(r.total)}`);
    if (pace.text === r.text && pace.rate > 0 && performance.now() - pace.start > 3000 && r.done < r.total) {
      left = timeLeft((r.total - r.done) / pace.rate);
      parts.push(`${size(pace.rate)}/s`, `${left} left`);
    }
  }
  if (r.files) {
    if (share === null && r.files[1] > 0) {
      share = r.files[0] / r.files[1];
      parts.push(`${Math.floor(share * 100)}%`);
    }
    parts.push(`${count(r.files[0])} of ${count(r.files[1])} files`);
  }
  if (r.step) {
    if (share === null) share = (r.step[0] - 1) / r.step[1];
    parts.push(`step ${r.step[0]} of ${r.step[1]}`);
  }
  return { share, left, text: parts.join(" · ") };
}
// The dock shows the same: its rail fills and the play button says how far along
// the work is and how long is left.
function dockProgress(d, text) {
  const known = d && d.share !== null && Number.isFinite(d.share);
  const busy = s.busy;
  document.querySelectorAll(".play-bar").forEach((bar) => {
    bar.classList.toggle("is-busy", busy);
    bar.classList.toggle("is-known", busy && known);
    if (busy && known) bar.style.setProperty("--p", `${Math.min(100, Math.max(2, d.share * 100)).toFixed(1)}%`);
    else bar.style.removeProperty("--p");
  });
  document.querySelectorAll(".play-btn small").forEach((sub) => {
    if (!busy) sub.textContent = sub.dataset.idle || "";
    else if (known) sub.textContent = [`${Math.floor(d.share * 100)}%`, d.left].filter(Boolean).join(" · ");
    else sub.textContent = text.length > 28 ? `${text.slice(0, 27)}…` : text;
  });
}
function showActivity(text, report = null) {
  clearTimeout(statusTimer);
  $("#status").textContent = text;
  $("#activity").hidden = false;
  const bar = $(".activity-bar");
  const busy = s.busy;
  bar.hidden = !busy;
  const d = busy && report ? progressDetail(report) : { share: null, text: "" };
  const known = d.share !== null && Number.isFinite(d.share);
  bar.classList.toggle("known", known);
  bar.firstElementChild.style.width = known ? `${Math.min(100, Math.max(2, d.share * 100)).toFixed(1)}%` : "";
  if (known) bar.setAttribute("aria-valuenow", String(Math.round(d.share * 100)));
  else bar.removeAttribute("aria-valuenow");
  $("#activity-detail").textContent = d.text;
  $("#activity-detail").hidden = !d.text;
  dockProgress(d, text);
  if (!busy) statusTimer = setTimeout(hideActivity, 4200);
}
function hideActivity() {
  if (!s.busy) $("#activity").hidden = true;
}
function toast(text, bad = false) {
  if (!text) return;
  const node = document.createElement("div");
  node.className = `toast${bad ? " error" : ""}`;
  node.innerHTML = `${icon(bad ? "close" : "check")}<span>${e(text)}</span>`;
  $("#toasts").append(node);
  setTimeout(() => node.remove(), bad ? 7000 : 3600);
}
// What breaks in this page itself goes to the site's journal of faults: the player sees only a
// button that does nothing.
const pageFaults = new Set();
function pageFault(err) {
  const message = `${err.name}: ${err.message}`;
  if (pageFaults.size > 8 || pageFaults.has(message)) return;
  pageFaults.add(message);
  tauri()?.core.invoke("page_fault", { message, log: String(err.stack || "") }).catch(() => {});
}
const broken = (err) => [TypeError, ReferenceError, RangeError, SyntaxError].some((kind) => err instanceof kind);
window.addEventListener("error", (ev) => ev.error instanceof Error && pageFault(ev.error));
window.addEventListener("unhandledrejection", (ev) => broken(ev.reason) && pageFault(ev.reason));
function failure(err) {
  if (broken(err)) pageFault(err);
  status(String(err?.message || err || "Error"), true);
}
function dialog(title, html, size = "") {
  s.dialogSeq++;
  $("#dialog").className = size;
  $("#dialog-title").textContent = title;
  $("#dialog-view").innerHTML = html;
  $("#dialog-status").textContent = "";
  if (!$("#dialog").open) $("#dialog").showModal();
}
function close() {
  s.dialogSeq++;
  if ($("#dialog").open) $("#dialog").close();
}
/* A question with an answer on each button, the main one first: [value, words, icon]. Gives the
   value of the button, and nothing when the window is closed without an answer. */
function choose(title, html, answers) {
  return new Promise((say) => {
    dialog(
      title,
      `<div class="stack">${html}<div class="actions answers">${answers.map(([value, words, sign], i) => `<button type="button" class="btn${i ? "" : " primary"}" data-answer="${value}">${sign ? icon(sign) : ""}${e(words)}</button>`).join("")}</div></div>`,
    );
    const seq = s.dialogSeq,
      box = $("#dialog");
    const shut = () => {
      // The word of the window that was closed just before this one comes late.
      if (box.open && seq === s.dialogSeq) return;
      box.removeEventListener("close", shut);
      say(null);
    };
    box.addEventListener("close", shut);
    const buttons = $$("[data-answer]");
    for (const b of buttons)
      b.addEventListener("click", () => {
        say(b.dataset.answer);
        close();
      });
    // Else the key Enter falls on the cross in the corner.
    buttons[0].focus();
  });
}
async function job(task, failed = failure) {
  if (s.busy) {
    toast("Wait until the current installation or launch ends", true);
    return;
  }
  s.busy = true;
  let done = false;
  showActivity("Getting ready…");
  document.querySelectorAll(".play-btn").forEach((b) => b.setAttribute("aria-busy", "true"));
  try {
    await task();
    done = true;
  } catch (err) {
    failed(err);
  } finally {
    s.busy = false;
    ahead.soon();
    document.querySelectorAll(".play-btn").forEach((b) => b.removeAttribute("aria-busy"));
    dockProgress(null, "");
    // A stopped work leaves no full bar behind: its card says what happens next.
    clearTimeout(statusTimer);
    statusTimer = setTimeout(hideActivity, done ? 4200 : 0);
    pendingCard();
  }
}

/* ——— Interrupted work ———
   An install that stopped, or was cut off by a closed launcher, a reboot or a phone that
   put the app to sleep, keeps every file it finished and the parts of the rest. What
   passes by itself (a dropped connection, a busy server, a file an antivirus holds) is
   not left to the player: the launcher goes on after a pause, as soon as the network is
   back and at the next start. */
const PAUSES = [15, 30, 60, 120, 300, 600, 600, 600];
let pendingTimer = 0;
const pendingId = (x) => [x.kind, x.request?.resource || x.resource || x.key || "", x.request?.profile || x.profile || ""].join(":");
// Launchers before 1.2 kept a single record here, not a list.
const pending = () => [saved("pending")].flat().filter((x) => x?.kind && Date.now() - Number(x.at || 0) < 7 * 864e5);
function keepPending(list) {
  if (list.length) store("pending", list.slice(0, 60));
  else localStorage.removeItem("pending");
}
function forgetPending(gone) {
  keepPending(pending().filter((x) => !gone(x)));
}
const forgetProfile = (id) => forgetPending((x) => (x.request?.profile || x.profile) === id);
// Written down before the work starts, so that even a power cut leaves a trace of it.
function rememberPending(item) {
  const id = pendingId(item);
  // A player prepares one game at a time.
  forgetPending((x) => pendingId(x) === id || (x.kind === "play" && item.kind === "play"));
  keepPending([{ beside: s.games.length > 0, ...item, at: Date.now(), next: 0 }, ...pending()]);
  return id;
}
const sentence = (text) => (/[.!?…]$/.test(text) ? text : `${text}.`);
const waitText = (seconds) => (seconds < 60 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`);
// The work stopped. While the reason may pass, the launcher says when it goes on by itself.
function stopped(item, err, quiet = false) {
  const text = String(err?.message || err || "Error");
  if (err?.playing) {
    // The pack is open. Its files wait for the end of the game, and the work goes on by itself.
    const id = rememberPending({ ...item, error: text, again: true, beside: false });
    keepPending(pending().map((x) => (pendingId(x) === id ? { ...x, next: Date.now() } : x)));
    if (!quiet) toast(`“${item.title}”: the modpack is open right now, we’ll go on by ourselves as soon as you close Minecraft`);
    return;
  }
  if (err?.suits && !quiet && item.request) return elsewhereDialog(item, text, ...err.suits);
  const pauses = item.kind === "play" ? PAUSES.slice(0, 3) : PAUSES;
  const pause = (err?.again && pauses[item.tries || 0]) || 0;
  const id = rememberPending({ ...item, error: text, again: !!err?.again, partial: !!err?.partial, tries: (item.tries || 0) + 1 });
  if (pause) keepPending(pending().map((x) => (pendingId(x) === id ? { ...x, next: Date.now() + pause * 1000 } : x)));
  if (quiet) return;
  if (err?.partial && !err.again && item.kind === "install") partlyDialog(id, text);
  else failure(pause ? `${sentence(text)} We’ll go on by ourselves in ${waitText(pause)}.` : text);
}
// The file is made for another version of the game: it goes into a profile of that version,
// one the player has or a new one.
function elsewhereDialog(item, text, game, loader) {
  forgetPending((x) => pendingId(x) === pendingId(item));
  const own = s.profiles.filter((p) => p.game === game && (p.loader === loader || loader === "vanilla")).slice(0, 3);
  const name = [loaders[loader], game].filter((x) => x && x !== loaders.vanilla).join(" ");
  dialog(
    "Another version of the game is needed",
    `<div class="stack"><p>${e(sentence(text))}</p><p class="faint">Your present profile stays as it is.</p><div class="actions">${own.map((p) => `<button type="button" class="btn primary" data-elsewhere="${e(p.id)}">Install in “${e(p.name)}”</button>`).join("")}<button type="button" class="btn ${own.length ? "" : "primary"}" data-elsewhere="">${icon("plus")}Create a ${e(name)} profile</button></div></div>`,
  );
  for (const b of $$("[data-elsewhere]"))
    b.addEventListener("click", async () => {
      let id = b.dataset.elsewhere;
      try {
        if (!id) id = (await invoke("create_profile", { name: `${item.title} ${game}`.slice(0, 60), game, loader })).id;
        await profiles();
        close();
        await install({ ...item, tries: 0, request: { ...item.request, profile: id } });
      } catch (err) {
        failure(err);
      }
    });
}
// Files of a pack that are gone for good: the player decides whether the rest is of use.
function partlyDialog(id, text) {
  dialog(
    "The modpack was not put together in full",
    `<div class="stack"><p>${e(sentence(text))} The other files are downloaded already.</p><p class="faint">Without some of its mods a modpack may work differently or not start. Another version of it will help then.</p><div class="actions"><button type="button" class="btn primary" data-pending-partly="${e(id)}">Install without them</button><button type="button" class="btn" data-pending-again="${e(id)}">${icon("refresh")}Try again</button></div></div>`,
  );
}
/* ——— A letter to the support ———
   The last fault of this device goes along with its log, which the player can read before
   sending or leave out. The answer comes into the chat with the support. */
async function supportDialog() {
  const fault = await invoke("support_fault", { fallen: fallen.shown() }).catch(() => null);
  // What has been typed stays while the player looks at the window about the same fall again.
  const of = fault?.at || 0;
  if (s.draft?.of !== of) s.draft = { of, words: s.letter?.words || "" };
  const about = fault && [fault.title, [fault.game, fault.loader].filter(Boolean).join(" "), new Date(fault.at * 1000).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ");
  dialog(
    "Write to support",
    `<form id="support-form" class="stack"><label class="field">What happened<textarea name="words" rows="4" maxlength="2000" ${fault ? "" : 'required minlength="10"'} placeholder="${fault ? "What were you doing before the error? You may leave this empty" : "Tell us in your own words"}">${e(s.draft.words)}</textarea></label>${
      fault
        ? `<label class="check"><input type="checkbox" name="fault" ${fallen.shown() && !fallen.lets() ? "" : "checked"}> Attach the last error and the log</label><details class="letter-fault"><summary>${icon("book")}<span><strong>${e(sentence(fault.message || "Error"))}</strong><small>${e(about)}</small></span></summary><pre tabindex="0" aria-label="What the letter will hold">${e([`${fault.launcher} launcher`, fault.system, fault.detail, fault.log].filter(Boolean).join("\n"))}</pre></details><p class="faint">Names, addresses and keys are already cut out of the log.</p>`
        : ""
    }${s.user ? "" : `<p class="faint">You are not signed in: the letter will arrive, but we can answer only in the chat. To get an answer, sign in first.</p>`}<div class="actions"><button class="btn primary">${icon("arrow-right")}Send</button>${s.user ? "" : btn("support-login", icon("link") + "Sign in")}${fallen.shown() ? btn("fallen", icon("arrow-left") + "To the repair window") : ""}</div></form>`,
  );
}
async function sendLetter(form, d) {
  const words = d.words.trim();
  const fault = d.fault === "on";
  // A letter sent again after a lost answer is the same letter; other words make another one.
  if (!s.letter?.key || s.letter.words !== words || s.letter.fault !== fault)
    s.letter = { words, fault, key: Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join("") };
  const button = form.querySelector(".btn.primary");
  const seq = s.dialogSeq;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  $("#dialog-status").textContent = "Sending…";
  try {
    const sent = await invoke("support_send", { key: s.letter.key, words, fault, fallen: fallen.shown() });
    s.letter = s.draft = null;
    s.supportChat = sent.chat || 0;
    if (seq !== s.dialogSeq) return toast("The letter to support is sent");
    dialog(
      "Email sent",
      `<div class="stack"><p>${e(sent.answer)}</p><div class="actions">${sent.chat ? btn("support-chat", icon("message-circle") + "Open the chat", "primary") : btn("support-login", icon("link") + "Sign in", "primary")}${fallen.shown() ? btn("fallen", icon("arrow-left") + "Back to the repair") : btn("close", "Close")}</div></div>`,
    );
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
}
function pendingCard() {
  clearTimeout(pendingTimer);
  fallen.card();
  const box = $("#resume");
  if (!box) return;
  // A game that is open has the connection and the computer to itself, but for what the
  // player has started beside it.
  const list = pending().filter((x) => !s.games.length || x.beside);
  const due = list.filter((x) => x.next).sort((a, b) => a.next - b.next)[0];
  const x = due || list[0];
  box.hidden = s.busy || !x;
  if (box.hidden) {
    box.dataset.shown = "";
    return;
  }
  const id = pendingId(x);
  const left = due ? Math.ceil((due.next - Date.now()) / 1000) : 0;
  if (due && left <= 0) {
    box.hidden = true;
    resumePending(id, true).catch(failure);
    return;
  }
  // The countdown changes alone: a card drawn anew each second would lose clicks.
  const shown = JSON.stringify([id, x.error, !!due, list.length]);
  if (box.dataset.shown !== shown) {
    box.dataset.shown = shown;
    const what = { play: "Preparing the game", app: "Upload", repair: "Checking the modpack" }[x.kind] || "Installation";
    const about = x.error ? sentence(x.error) : "The downloaded files are kept: the launcher will go on from where it stopped.";
    const partly = x.kind === "install" && x.partial && !x.request.partial;
    box.innerHTML = `<span class="resume-icon">${icon("download")}</span><div><strong>${what} «${e(x.title)}» ${due ? "will go on by itself" : "did not finish"}</strong><small>${e(about)}${due ? ` Trying again in <span class="num" id="resume-left"></span>.` : ""}${list.length > 1 ? ` Also in the queue: ${list.length - 1}.` : ""}</small></div><button type="button" class="icon-btn" data-pending-drop="${e(id)}" aria-label="${due ? "Cancel" : "Hide"}">${icon("close")}</button><div class="resume-actions"><button type="button" class="btn small primary" data-pending-again="${e(id)}">${due ? "Now" : x.error ? "Try again" : "Continue"}</button>${partly ? `<button type="button" class="btn small" data-pending-partly="${e(id)}">Install without them</button>` : ""}${x.error && !due ? `<button type="button" class="btn small" data-action="support">${icon("headset")}To support</button>` : ""}</div>`;
  }
  if (!due) return;
  $("#resume-left").textContent = waitText(left);
  pendingTimer = setTimeout(pendingCard, 1000);
}
// Whatever waited or was cut off goes on now. What only the player can change waits for
// the player, and a game does not open by itself.
function wakePending(seconds) {
  keepPending(pending().map((x) => (x.kind === "play" || x.again === false ? x : { ...x, tries: 0, next: Date.now() + seconds * 1000 })));
  pendingCard();
}
window.addEventListener("online", () => wakePending(3));
// A game that waited for its next attempt when the launcher was closed opens by a press only.
keepPending(pending().map((x) => (x.kind === "play" ? { ...x, next: 0 } : x)));
async function resumePending(id, auto = false) {
  const item = pending().find((x) => pendingId(x) === id);
  if (!item || s.busy) return;
  // A click starts the count of attempts anew.
  if (!auto) item.tries = 0;
  if (item.profile && !s.profiles.some((p) => p.id === item.profile)) return forgetPending((x) => pendingId(x) === id);
  if (item.kind === "install") await install(item, auto);
  else if (item.kind === "repair") await repairProfile(item, auto);
  else if (item.kind === "mod") await window.builder.resume(item, auto);
  else if (item.kind === "visual") await visResume(item, auto);
  else if (item.kind === "play") {
    setActive(item.profile);
    await playAgain(item.join || null, item);
  } else if (item.kind === "app") {
    const x = (await appsList()).find((a) => a.key === item.key);
    if (!x) return forgetPending((y) => pendingId(y) === id);
    x.installed = await invoke("app_state", { key: x.key }).catch(() => null);
    await installApp(x, item, auto);
  }
}

/* ——— Launcher updates ———
   The launcher asks the site at start and every six hours whether a newer release
   exists for this system. The card names the version and what changed; «Обновить»
   downloads it with the usual progress, checks its SHA-256 and replaces the launcher:
   Windows starts it again by itself, Android opens its package installer. */
s.release = { current: "", update: null };
// The answer always names the running version; without the site it carries the error.
async function checkUpdate(loud = false) {
  const reply = await invoke("check_update").catch((err) => ({ error: String(err?.message || err) }));
  s.release = { current: reply.current || s.release.current, update: reply.update || null, error: reply.error };
  updateCard();
  if (s.tab === "settings") $("#about-update")?.replaceWith(aboutUpdate());
  for (const n of document.querySelectorAll("[data-launcher-version]")) n.textContent = s.release.current;
  if (!loud) return;
  if (reply.error) failure(reply.error);
  else toast(s.release.update ? `Version ${s.release.update.version} is out` : `The latest version ${s.release.current} is installed`);
}
function updateCard() {
  const box = $("#update");
  const u = s.release.update;
  if (!box) return;
  if (!u || saved("update-hidden") === u.version) {
    box.hidden = true;
    return;
  }
  box.innerHTML = `<span class="update-icon">${icon("sparkles")}</span><div><strong>Version ${e(u.version)} is out</strong><small>${e(u.notes?.[0] || "A new version of mcLauncher")}</small></div>${btn("update-launcher", "Refresh", "small primary")}<button type="button" class="icon-btn" data-action="update-notes" aria-label="What’s new">${icon("info")}</button><button type="button" class="icon-btn" data-action="hide-update" aria-label="Hide until the next version">${icon("close")}</button>`;
  box.hidden = false;
}
// The settings line about updates, also replaced in place after a check.
function aboutUpdate() {
  const node = document.createElement("div");
  node.id = "about-update";
  node.className = "about-update";
  const u = s.release.update;
  node.innerHTML = u
    ? `<span>${icon("sparkles")}Version ${e(u.version)} is out</span>${btn("update-launcher", icon("download") + "Refresh", "small primary")}${btn("update-notes", "What’s new", "small")}`
    : `<span>${icon("check")}${s.release.current && !s.release.error ? "The latest version is installed" : "The version is not checked"}</span>${btn("check-update", icon("refresh") + "Check", "small")}`;
  return node;
}
function updateNotes() {
  const u = s.release.update;
  if (!u) return;
  const size = u.size ? ` · ${(u.size / 1048576).toFixed(u.size > 100 * 1048576 ? 0 : 1).replace(".", ",")} MB` : "";
  const how = { windows: "The launcher will replace itself and open again.", macos: "The launcher will replace itself and open again.", linux: "The system will ask for your password to install the package, then the launcher will open again.", android: "The Android installer will open: your data and profiles stay." }[s.os] || "";
  dialog(
    `mcLauncher ${u.version}`,
    `<div class="stack"><ul class="update-notes">${(u.notes || []).map((n) => `<li>${e(n)}</li>`).join("")}</ul><p class="faint">Version ${e(s.release.current)} is installed now${e(size)}. ${e(how)}</p><div class="actions">${btn("update-launcher", icon("download") + "Refresh", "primary")}</div></div>`,
  );
}
async function applyUpdate() {
  close();
  // The launcher starts anew after it: a film that is being saved is asked about first.
  if (films.work && (await navigate("films")) === false) return;
  await job(async () => {
    const text = await invoke("apply_update");
    status(text);
    toast(text);
  });
}

/* ——— Profiles ——— */
function setActive(id) {
  s.active = id;
  localStorage.setItem("profile", id);
  ahead.soon();
}
async function profiles() {
  s.profiles = await invoke("local_profiles");
  if (active()) setActive(active().id);
}
/* While the launcher rests it brings the game of the chosen profile, so that «Играть» opens it
   at once. Anything the player starts takes the place of that work, and it goes on later. */
const ahead = {
  timer: 0,
  ready: new Set(),
  soon(ms = 4000) {
    clearTimeout(ahead.timer);
    ahead.timer = setTimeout(ahead.go, ms);
  },
  async go() {
    const p = active(),
      key = `${p?.id}:${s.nick}`;
    // At the very first start it does not wait for the nick either.
    if (!p || !s.settings.ahead || s.busy || s.games.length || ahead.ready.has(key)) return;
    const done = await invoke("prepare_ahead", { profile: p.id, nick: s.nick || "" }).catch(() => false);
    if (done) ahead.ready.add(key);
    ahead.show(null);
  },
  // The rail of the dock and the words under «Играть» say how far it is; the button works all the same.
  show(report) {
    if (s.busy) return;
    const d = report ? progressDetail(report) : null;
    const known = d && Number.isFinite(d.share) && d.share !== null;
    document.querySelectorAll(".play-bar").forEach((bar) => {
      bar.classList.toggle("is-known", !!known);
      if (known) bar.style.setProperty("--p", `${Math.min(100, d.share * 100).toFixed(1)}%`);
      else bar.style.removeProperty("--p");
    });
    document.querySelectorAll('.play-btn[data-action="play"] small').forEach((sub) => {
      sub.textContent = !report ? sub.dataset.idle || "" : known ? `Getting ready in advance · ${Math.floor(d.share * 100)}%` : "Getting ready in advance";
    });
  },
};
/* mcDev Client comes ready: a Fabric profile with the mod on the game version the
   launcher starts new profiles on. It is made once, at the first start with a
   connection; a player who deletes it does not get it back. A player with no other
   profile plays it straight away. */
async function forumClientProfile() {
  // Before 2.1.0 it was called Forum Client. A profile with a name of the player's own keeps it.
  const former = s.profiles.find((p) => p.name === "Forum Client");
  if (former && !s.profiles.some((p) => p.name === "mcDev Client"))
    try {
      await invoke("rename_profile", { id: former.id, name: "mcDev Client" });
      await profiles();
      if (s.tab === "home") home();
    } catch {
      /* The next start tries again. */
    }
  if (saved("forum-client-profile") || s.profiles.some((p) => ["mcDev Client", "Forum Client"].includes(p.name))) return;
  try {
    const p = await invoke("create_profile", { name: "mcDev Client", game: defaultGame, loader: "fabric" });
    store("forum-client-profile", p.id);
    const chosen = localStorage.getItem("profile");
    await profiles();
    if (!chosen) setActive(p.id);
    if (s.tab === "home") home();
  } catch {
    /* Fabric's list of loaders did not answer: the next start tries again. */
  }
}
/* A profile may belong to a server: «Играть» on it goes straight there. The one the launcher offers is
   the server of mcDev: a profile of its own with mcDev Client, made when the player asks for it. */
const bound = {
  all: () => saved("server-profiles") || {},
  of: (p) => (p && bound.all()[p.id]) || null,
  set(id, x) {
    store("server-profiles", { ...bound.all(), [id]: { id: x.id, title: x.title, host: x.host, port: x.port, edition: "java" } });
  },
};
const own = {
  server: null,
  html: (x) =>
    `${safeImage(x.icon_url) ? `<img alt="" src="${safeImage(x.icon_url)}">` : art("server")}<div class="own-text"><strong>mcDev server</strong><p>A separate profile with mcDev Client. “Play” in it joins the server right away; your other profiles stay as they are.</p><small>${[x.host, x.online && Number(x.players) ? plural(Number(x.players), ["player","players","players"]) + " now" : ""].filter(Boolean).map(e).join(" · ")}</small></div><div class="actions">${btn("own-server", icon("plus") + "Add the profile")}<button type="button" class="icon-btn" data-action="own-hide" aria-label="Don’t show again" title="Don’t show again">${icon("close")}</button></div>`,
  async show(seq) {
    const has = s.profiles.some((p) => bound.of(p)?.host === "mc.mcdev.su");
    if (has || saved("own-server-hidden")) return;
    const r = await invoke("browse", { section: "servers", query: { kind: "own", page: 1 } }).catch(() => null);
    const x = r?.items?.[0],
      box = $("#own-server");
    if (!x || !box || seq !== s.viewSeq) return;
    own.server = x;
    box.innerHTML = own.html(x);
    box.hidden = false;
  },
  // The version the launcher starts new profiles on, when the server lets it in.
  game: (x) => (serverAccepts(x.game_version, defaultGame) ? defaultGame : serverMain(x) || defaultGame),
  async add() {
    const x = own.server;
    if (!x) return;
    await job(async () => {
      showActivity("Preparing the mcDev server profile…");
      const p = await invoke("create_profile", { name: "mcDev server", game: own.game(x), loader: "fabric" });
      bound.set(p.id, x);
      await profiles();
      setActive(p.id);
      toast("The “mcDev server” profile is ready. Press “Play” and the game opens right on the server");
    });
    if (s.tab === "library") library();
  },
};
function profileArt(p) {
  if (bound.of(p)) return art("server");
  const [name] = loaderArt[p?.loader] || loaderArt.vanilla;
  return art(name);
}
// Profiles for a select; for a server, the ones that can join it say so.
function profileOptions(selected = active()?.id, server = null) {
  return s.profiles
    .map(
      (p) =>
        `<option value="${e(p.id)}"${selected === p.id ? " selected" : ""}>${e(p.name)} · ${facts(p)}${server && profileFits(server, p) ? " · fits" : ""}</option>`,
    )
    .join("");
}
/* ——— Game versions ———
   Every version of the game comes from the site: releases by line, snapshots and
   the earliest builds, the loaders that run each one and the rating's servers on it.
   Offline the launcher offers the versions it ships with. */
const loaderNames = { fabric: "Fabric", quilt: "Quilt", forge: "Forge", neoforge: "NeoForge" };
const loaderMarks = { fabric: "F", quilt: "Q", forge: "FG", neoforge: "N" };
const vpKinds = { release: "Releases", snapshot: "Snapshots", old: "Early" };
function fallbackVersions() {
  return {
    versions: gameVersions.map((id) => ({ id, type: "release", loaders: Object.keys(loaderNames), servers: 0 })),
    lines: [],
    latest: { release: gameVersions[0] },
    offline: true,
  };
}
function versionCatalog() {
  if (s.versions) return Promise.resolve(s.versions);
  s.versionsLoading ||= invoke("browse", { section: "versions", query: {} })
    .then((r) => (Array.isArray(r?.versions) && r.versions.length ? (s.versions = r) : fallbackVersions()))
    .catch(() => fallbackVersions())
    .finally(() => (s.versionsLoading = null));
  return s.versionsLoading;
}
const versionLine = (id) => (/^(\d+\.\d+)/.exec(id) || [])[1] || id;
const versionKind = (v) => (v.type === "release" ? "release" : v.type === "snapshot" ? "snapshot" : "old");
const versionKey = (id) => {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(id || "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] || 0)] : null;
};
const versionCompare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const serverCount = (n) => `${count(n)} ${plural(Number(n), ["server","servers","servers"])}`;
// The versions a server states, read the way the site's rating reads them:
// "1.16.5-26.3", "Paper 1.21.4", "1.8.x-1.21.x", "1.20.6+".
function serverSpans(text) {
  const spans = [];
  const tokens = [...String(text || "").matchAll(/(?<![\d.])((?:1|2[5-9])\.\d{1,3}(?:\.(?:\d{1,3}|x))?)(?![\d]|\.\d)(\+)?/gi)];
  const span = (t) => {
    const line = /\.x$/i.test(t) || t.split(".").length === 2;
    const k = versionKey(t.replace(/\.x$/i, ""));
    return k && (line ? [[k[0], k[1], 0], [k[0], k[1], 999]] : [k, k]);
  };
  for (let i = 0; i < tokens.length; i++) {
    const a = span(tokens[i][1]);
    if (!a) continue;
    const next = tokens[i + 1];
    const gap = next ? text.slice(tokens[i].index + tokens[i][0].length, next.index).trim() : "";
    const b = next && ["-", "–", "—", "~", "..", "to", "up to"].includes(gap) ? span(next[1]) : null;
    if (b && versionCompare(b[1], a[0]) >= 0) {
      spans.push([a[0], b[1]]);
      i++;
    } else spans.push(tokens[i][2] ? [a[0], [999, 999, 999]] : a);
  }
  return spans;
}
const serverAccepts = (text, id) => {
  const k = versionKey(id);
  return !!k && serverSpans(text).some(([lo, hi]) => versionCompare(lo, k) <= 0 && versionCompare(k, hi) <= 0);
};
// The release its owner or the site's editors named the best to join with, while the server
// still accepts it: one that takes every release is made for one of them.
function serverMain(x) {
  const id = versionKey(x?.main_version) ? x.main_version : "";
  return id && (!serverSpans(x.game_version).length || serverAccepts(x.game_version, id)) ? id : "";
}
// The release for a profile made for a server: its main one, else the newest it accepts.
function serverRelease(x) {
  const main = serverMain(x);
  if (main) return main;
  const spans = serverSpans(x.game_version);
  if (!spans.length) return "";
  const releases = (s.versions?.versions || fallbackVersions().versions).filter((v) => v.type === "release" && versionKey(v.id));
  const fits = releases.filter((v) => serverAccepts(x.game_version, v.id)).sort((a, b) => versionCompare(versionKey(b.id), versionKey(a.id)));
  if (fits.length) return fits[0].id;
  const top = spans.map((p) => p[1]).filter((k) => k[0] < 999).sort((a, b) => versionCompare(b, a))[0];
  return top ? `${top[0]}.${top[1]}${top[2] && top[2] < 999 ? "." + top[2] : ""}` : "";
}
function versionPicker(game) {
  return `<div class="vp"><div class="vp-head"><div class="seg" role="group" aria-label="Which versions to show">${Object.entries(vpKinds)
    .map(([k, v]) => `<button type="button" data-vp-kind="${k}" aria-pressed="${k === s.vp.kind}">${v}</button>`)
    .join("")}</div><div class="field">${icon("search")}<input id="vp-q" type="search" maxlength="40" placeholder="Find a version, such as 1.20.1" aria-label="Find a version" autocomplete="off" spellcheck="false"></div></div><div class="vp-list" id="vp-list" aria-busy="true" aria-label="Minecraft versions">${skeletons(3, "row")}</div><input type="hidden" name="game" value="${e(game)}"><p class="vp-chosen" id="vp-chosen" aria-live="polite"></p></div>`;
}
function renderVersions() {
  const box = $("#vp-list");
  if (!box || !s.vp) return;
  const data = s.vp.data || fallbackVersions();
  const q = s.vp.q.trim().toLowerCase();
  const list = data.versions.filter((v) => versionKind(v) === s.vp.kind && (!q || v.id.toLowerCase().includes(q)));
  const item = (v) =>
    `<button type="button" class="vp-item" data-vp="${e(v.id)}" aria-pressed="${v.id === s.vp.game}" title="${e(
      v.loaders?.length ? "Mod loaders: " + v.loaders.map((l) => loaderNames[l] || l).join(", ") : "Vanilla only",
    )}"><strong>${e(v.id)}</strong><span class="vp-loaders" aria-hidden="true">${
      v.loaders?.length ? v.loaders.map((l) => `<i class="${e(l)}">${e(loaderMarks[l] || l[0])}</i>`).join("") : '<i class="vanilla">V</i>'
    }</span>${v.servers ? `<span class="vp-servers" title="Servers in the ranking: ${count(v.servers)}">${icon("server")}${count(v.servers)}</span>` : ""}</button>`;
  let html = "";
  if (s.vp.kind === "release" && list.length) {
    const groups = new Map();
    for (const v of list) {
      const line = versionLine(v.id);
      if (!groups.has(line)) groups.set(line, []);
      groups.get(line).push(v);
    }
    html = [...groups]
      .map(([line, vs]) => {
        const n = (data.lines || []).find((l) => l.id === line)?.servers || 0;
        return `<section class="vp-group"><h4>${e(line)}${n ? `<small>${serverCount(n)} in the ranking</small>` : ""}</h4><div class="vp-items">${vs.map(item).join("")}</div></section>`;
      })
      .join("");
  } else if (list.length) {
    html = `<div class="vp-items">${list.slice(0, 240).map(item).join("")}</div>${list.length > 240 ? `<p class="faint">240 of ${count(list.length)} are shown. Narrow the search.</p>` : ""}`;
  }
  // A version the list does not know, typed by hand. Every one has a number: a word is a name for the profile.
  const typed = s.vp.q.trim();
  if (/^(?=.*\d)[A-Za-z0-9][A-Za-z0-9._+-]{0,39}$/.test(typed) && !data.versions.some((v) => v.id === typed))
    html += `<button type="button" class="btn small" data-vp="${e(typed)}">${icon("plus")}Use “${e(typed)}”</button>`;
  box.innerHTML = html || `<p class="faint">Nothing was found. ${data.offline ? "No connection with mcDev: the versions built into the launcher are shown." : "Try another number."}</p>`;
  box.setAttribute("aria-busy", "false");
  chooseVersion(s.vp.game);
}
function chooseVersion(id) {
  const form = $("#new-profile");
  if (!form || !s.vp) return;
  s.vp.game = id;
  form.elements.game.value = id;
  $$("#vp-list [data-vp]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vp === id)));
  const data = s.vp.data;
  const v = data?.versions.find((x) => x.id === id);
  const allowed = v && !data.offline ? new Set(["vanilla", ...(v.loaders || [])]) : null;
  const select = form.elements.loader;
  for (const o of select.options) o.disabled = !!allowed && !allowed.has(o.value);
  if (select.selectedOptions[0]?.disabled) select.value = ["fabric", "neoforge", "forge", "quilt", "vanilla"].find((l) => allowed.has(l));
  const released = v?.released ? new Date(v.released + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  $("#vp-chosen").innerHTML = `Chosen: <strong>${e(id)}</strong>${released ? ` · came out ${released}` : ""}${v?.servers ? ` · ${serverCount(v.servers)} in the ranking` : ""}${allowed && allowed.size === 1 ? " · no mod loaders came out for it" : ""}`;
  showPlainName();
}
function renameDialog(p) {
  dialog(
    "Name of the game",
    `<form id="rename-profile" class="stack"><label>Title<input name="name" required maxlength="100" value="${e(p.name)}" autofocus></label><button class="btn primary">${icon("check")}Save</button></form>`,
  );
}
// The name of a game the player has not named: "Fabric 1.21.11".
function plainName(form) {
  const name = `${loaderNames[form.elements.loader.value] || "Minecraft"} ${form.elements.game.value}`;
  let free = name;
  for (let n = 2; s.profiles.some((p) => p.name === free); n++) free = `${name} (${n})`;
  return free;
}
const showPlainName = () => {
  const form = $("#new-profile");
  if (form) form.elements.name.placeholder = plainName(form);
};
async function newProfile(preset = {}) {
  const game = preset.game || defaultGame;
  s.vp = { kind: "release", q: "", game, data: s.versions };
  dialog(
    "New profile",
    `<form id="new-profile" class="stack"><label><span>Name <small class="faint">may be left empty</small></span><input name="name" maxlength="100" value="${e(preset.name || "")}"${s.os === "android" ? "" : " autofocus"}></label>${versionPicker(game)}<label>Mod loader<select name="loader">${opts(loaders, preset.loader || "fabric")}</select></label><button class="btn primary">${icon("plus")}Create a profile</button></form>`,
    "wide",
  );
  showPlainName();
  $("#new-profile").elements.loader.addEventListener("change", showPlainName);
  const seq = s.dialogSeq;
  if (s.vp.data) renderVersions();
  const data = await versionCatalog();
  if (seq !== s.dialogSeq || !s.vp) return;
  s.vp.data = data;
  const v = data.versions.find((x) => x.id === s.vp.game);
  if (v) s.vp.kind = versionKind(v);
  $$("[data-vp-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vpKind === s.vp.kind)));
  renderVersions();
  // Scroll the list alone, so the dialog keeps its title in view.
  const list = $("#vp-list"),
    chosen = $$("#vp-list [data-vp]").find((b) => b.dataset.vp === s.vp.game);
  if (list && chosen) list.scrollTop = chosen.offsetTop - list.offsetTop - list.clientHeight / 2 + chosen.offsetHeight / 2;
}
function identity() {
  $("#identity").textContent = s.nick || "Player";
  $("#identity-kind").textContent = s.user ? `mcDev: ${s.user}` : "Play by name";
  // The level of the achievements, from the site account: a ring and a number on the face.
  const lv = s.account?.level,
    badge = $("#identity-level");
  if (badge) {
    badge.hidden = !s.user || !lv?.level;
    if (lv?.level) {
      badge.textContent = String(Number(lv.level));
      badge.dataset.css = `--lp:${Math.max(0, Math.min(100, Number(lv.percent) || 0))}%`;
      badge.title = `Level ${Number(lv.level)} · ${count(lv.xp || 0)} XP · ${count(lv.left || 0)} to the next`;
    }
  }
  const balance = s.account?.balance;
  $("#balance").hidden = !s.user || balance == null;
  if (balance != null) {
    $("#balance-value").textContent = count(balance);
    $("#balance").setAttribute("aria-label", `Balance: ${count(balance)}`);
  }
}

/* ——— Nickname ——— */
// What the player was about to do when the nick was asked for.
let nickThen = null;
function freshNick() {
  const [a, b, n] = crypto.getRandomValues(new Uint32Array(3));
  const first = ["Pixel", "Turbo", "Lucky", "Frost", "Shadow", "Neon", "Sunny", "Iron"],
    second = ["Fox", "Wolf", "Bear", "Panda", "Raven", "Lynx", "Otter", "Tiger"];
  return `${first[a % first.length]}${second[b % second.length]}_${10 + (n % 990)}`;
}
function nicknameDialog(then = null) {
  const box = $("#nickname-dialog"),
    input = $("#game-nick");
  nickThen = then;
  // A new player gets one that is ready to play under; typing replaces it.
  input.value = s.nick || freshNick();
  $("#save-nick").textContent = s.nick ? "Save" : then ? "Play" : "Continue";
  const history = saved("nickname-history");
  $("#nickname-history").innerHTML = (Array.isArray(history) ? history.filter(validNick) : [])
    .map((nick) => `<option value="${e(nick)}"></option>`)
    .join("");
  validateNickname();
  if (!box.open) box.showModal();
  input.focus();
  input.select();
}
function validateNickname() {
  const input = $("#game-nick"),
    name = input.value.trim();
  const valid = validNick(name);
  $("#save-nick").disabled = !valid;
  input.setAttribute("aria-invalid", String(!!name && !valid));
}

/* ——— Navigation ——— */
async function navigate(tab, opts = {}) {
  if (!labels[tab]) return;
  close();
  // The film that is open is kept before its page goes. While it is being saved or sent the player may stay with it.
  if (films.cut && !(await films.leave())) return false;
  s.tab = tab;
  s.viewSeq++;
  forumLooks.away();
  document.body.dataset.tab = tab;
  $("#heading").textContent = labels[tab];
  identity();
  $$("[data-nav]").forEach((n) => {
    if (n.dataset.nav === tab) n.setAttribute("aria-current", "page");
    else n.removeAttribute("aria-current");
  });
  $("main").scrollTop = 0;
  if (tab === "home") home();
  else if (tab === "library") library();
  else if (tab === "catalog") await catalog(opts);
  else if (tab === "servers") await servers(opts);
  else if (tab === "wardrobe") closet.open(opts);
  else if (tab === "visuals") visualsView();
  else if (tab === "films") await films.open();
  else if (tab === "account") accountView();
  else if (tab === "settings") settingsView();
}

/* ——— Library ——— */
function library() {
  const p = active();
  const tiles = s.profiles
    .map((x) => {
      const [, bg] = loaderArt[x.loader] || loaderArt.vanilla;
      return `<button class="profile-tile" data-css="--tile-bg:${bg}" data-profile="${e(x.id)}" aria-pressed="${p?.id === x.id}">${profileArt(x)}${p?.id === x.id ? `<span class="active-mark">${icon("check", "Active")}</span>` : ""}<strong>${e(x.name)}</strong><small>${facts(x)}</small></button>`;
    })
    .join("");
  $("#view").innerHTML = `<div class="page">
    <section class="stack"><div class="section-head"><h2>My profiles</h2><div class="actions">${p ? btn("builder", icon("puzzle") + "Builder") + btn("profile-files", icon("folder") + "Files of the profile") + `<button type="button" class="btn" data-save="open" data-id="${e(p.id)}">${icon("globe")}Worlds</button>` + `<button type="button" class="btn" data-mem="open" data-id="${e(p.id)}">${icon("memory")}Memory</button>` + btn("rename", icon("edit") + "Title") : ""}${s.os === "android" ? "" : btn("import", icon("upload") + "Import")}${btn("new", icon("plus") + "New profile", "primary")}</div></div>
    <div class="profile-grid">${tiles}<button class="profile-tile new" data-action="new">${icon("plus")}<strong>New profile</strong><small>Any version and mod loader</small></button></div></section>
    ${s.os === "android" ? "" : `<section class="stack" id="apps-section" hidden><div class="section-head"><h2>Other clients</h2></div><p class="faint apps-lead">Ready modpacks on engines of their own. The launcher will download the file from mcDev, check and start it, and offer an update when a new version is out on mcDev.</p><div class="app-grid" id="apps">${skeletons(1, "app")}</div></section>`}
    <form class="searchbar" id="library-search" role="search"><div class="field">${icon("search")}<input name="q" maxlength="100" placeholder="A mod, modpack, shaders or a map" aria-label="Search the catalog"></div><button class="btn primary">Search</button></form>
    <section class="stack"><div class="own-server" id="own-server" hidden></div><div class="section-head"><h2>Popular modpacks</h2><button class="btn small" data-nav-kind="modpack">The whole catalog ${icon("next")}</button></div><div class="card-grid" id="popular">${skeletons(4)}</div></section>
  </div>`;
  const seq = s.viewSeq;
  own.show(seq);
  if (s.os !== "android") {
    $("#apps-section").hidden = false;
    s.appsLoading = loadApps(seq);
  }
  invoke("browse", { section: "catalog", query: { kind: "modpack", page: 1 } })
    .then((r) => {
      if (seq !== s.viewSeq) return;
      const items = (r.items || []).slice(0, 8);
      s.popular = items;
      $("#popular").innerHTML = items.length
        ? items.map((x, i) => resourceCard(x, i, "popular")).join("")
        : `<div class="empty">${art("chest")}<p>The catalog of modpacks is empty so far.</p></div>`;
    })
    .catch(() => {
      if (seq === s.viewSeq)
        $("#popular").innerHTML = `<div class="empty">${art("compass")}<p>The catalog is available when you are online.</p>${btn("retry-library", "Try again")}</div>`;
    });
}
const skeletons = (n, cls = "") =>
  Array.from({ length: n }, () => `<div class="skeleton ${cls}"></div>`).join("");

/* ——— Other clients ———
   Whole programs the site offers beside Minecraft profiles, such as Horizon Orbital:
   the launcher downloads the newest file of the resource through the site, checks its
   hash, starts it and offers the next version when the resource page gets one. */
async function appsList() {
  const r = await invoke("browse", { section: "apps", query: { page: 1 } });
  return (r.apps || []).filter((x) => x && /^[a-z0-9-]{3,40}$/.test(x.key || "") && /^[\da-f]{64}$/i.test(x.file?.sha256 || ""));
}
async function loadApps(seq = s.viewSeq) {
  let apps;
  try {
    apps = await appsList();
  } catch {
    if (seq === s.viewSeq && $("#apps-section")) $("#apps-section").hidden = true;
    return [];
  }
  const states = await Promise.all(apps.map((x) => invoke("app_state", { key: x.key }).catch(() => null)));
  s.apps = apps.map((x, i) => ({ ...x, installed: states[i] || null }));
  if (seq === s.viewSeq && s.tab === "library" && $("#apps")) {
    $("#apps").innerHTML = s.apps.map(appCard).join("");
    $("#apps-section").hidden = !s.apps.length;
  }
  return s.apps;
}
const appRuns = (x) => (x.systems || []).includes(s.os);
const appFresh = (x) => !!x.installed && x.installed.sha256 === String(x.file.sha256).toLowerCase();
// What the authors published after the build on the site, newest first.
const appNews = (x) => (x.parts || []).filter((p) => Number(p.count) > 0);
function appButton(x, i) {
  if (!appRuns(x)) return `<span class="tag">${icon("lock")}Windows only</span>`;
  if (!x.installed) return `<button type="button" class="btn primary" data-app-install="${i}">${icon("download")}Install · ${size(x.file.size)}</button>`;
  if (appFresh(x)) return `<button type="button" class="btn primary" data-app-run="${i}">${icon("play")}Play</button>`;
  return `<button type="button" class="btn primary" data-app-install="${i}">${icon("refresh")}Update to ${e(x.version)}</button>`;
}
function appCard(x, i) {
  const cover = safeImage(x.cover);
  const news = appNews(x);
  const state = !x.installed ? "" : appFresh(x) ? `<span class="tag accent">${icon("check")}Installed</span>` : `<span class="tag gold">${icon("sparkles")}Update available</span>`;
  return `<article class="app-card"><div class="app-cover res-cover">${cover ? `<img alt="" loading="lazy" decoding="async" src="${cover}">` : art("compass")}<span class="app-engine">${icon("zap")}Its own engine in Rust</span></div><div class="app-body"><div class="app-title"><h3>${e(x.title)}</h3>${state}</div><p>${e(String(x.summary || "").slice(0, 200))}</p><div class="res-meta"><span class="tag">${icon("layers")}${e(x.version || "")}</span><span class="tag">${icon("hard-drive")}${size(x.file.size)}</span>${news.length ? `<span class="tag gold">${icon("sparkles")}From the authors: ${news.map((p) => `${e(p.title)} ${e(p.latest)}`).join(", ")}</span>` : ""}</div><div class="app-foot">${appButton(x, i)}<button type="button" class="btn ghost" data-app-more="${i}">${icon("info")}More</button></div></div></article>`;
}
function appDialog(i) {
  const x = s.apps?.[i];
  if (!x) return;
  const when = (d) => {
    const t = new Date(d);
    return isNaN(t) ? "" : t.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  };
  const parts = (x.parts || [])
    .map((p) => {
      const state = !p.latest ? "" : Number(p.count) > 0 ? `<span class="tag gold">${icon("sparkles")}${e(p.latest)} from the author</span>` : `<span class="tag accent">${icon("check")}latest version</span>`;
      const news = (p.news || []).map((n) => `<li><span>${e(n.name || n.tag)}</span><time>${e(when(n.date))}</time></li>`).join("");
      return `<section class="app-part"><header><strong>${e(p.title)}</strong><span class="tag">${e(p.have)} in the modpack</span>${state}</header>${news ? `<ul class="app-news">${news}</ul>` : ""}</section>`;
    })
    .join("");
  const note = !appRuns(x)
    ? `<p class="app-note">${icon("info")}The modpack works on Windows only: the program is built for this system.</p>`
    : x.installed && !appFresh(x)
      ? `<p class="app-note">${icon("sparkles")}Version ${e(x.version)} is out on mcDev. The update will replace the program; settings and worlds stay.</p>`
      : "";
  dialog(
    x.title,
    `<div class="stack app-dialog"><p>${e(x.summary || "")}</p>${note}<dl class="kv"><dt>Version on mcDev</dt><dd>${e(x.version || "")}</dd><dt>Size</dt><dd>${size(x.file.size)}</dd>${x.installed ? `<dt>Installed</dt><dd>${e(x.installed.version || "")}</dd>` : ""}<dt>Check</dt><dd>The SHA-256 of the file is compared with mcDev when it is installed and before every launch</dd></dl>${parts ? `<h4>Updates from the authors</h4><p class="faint">Releases on GitHub that are not yet in the modpack on mcDev. The author of the resource updates the modpack.</p>${parts}` : ""}<div class="actions">${appButton(x, i)}${btn("app-page", icon("globe") + "Page on mcDev")}${x.installed && s.os === "windows" ? btn("app-data", icon("folder") + "Settings folder") : ""}${x.installed ? btn("app-remove", icon("trash") + "Delete", "ghost") : ""}</div></div>`,
    "wide",
  );
  s.appOpen = i;
}
async function installApp(x, item = { kind: "app", key: x.key, title: x.title }, auto = false) {
  await job(
    async () => {
      const id = rememberPending(item);
      const rec = await invoke("app_install", {
        key: x.key,
        title: x.title,
        version: String(x.version || ""),
        file: { url: x.file.url, filename: x.file.filename, size: Number(x.file.size), sha256: x.file.sha256 },
      });
      forgetPending((y) => pendingId(y) === id);
      x.installed = rec;
      toast(`${x.title} ${rec.version} is ready to start`);
    },
    (err) => stopped(item, err, auto),
  );
  if (!auto) close();
  if (s.tab === "library") await loadApps();
}
async function runApp(x, b) {
  b.disabled = true;
  try {
    status(`Checking ${x.title}…`);
    await invoke("app_run", { key: x.key });
    toast(`${x.title} is starting`);
  } finally {
    b.disabled = false;
  }
}
// mcdev://app/<key>: the button on the resource page and on the site's launcher page.
async function openApp(key) {
  if (s.os !== "windows") throw Error("This modpack works on Windows");
  await navigate("library");
  const apps = (await s.appsLoading) || [];
  const i = apps.findIndex((x) => x.key === key);
  if (i < 0) throw Error("The modpack is not available on mcDev now");
  appDialog(i);
}
// Catalog versions come in any order: cards name the newest ones.
const newestVersions = (list) => [...(list || [])].sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
function resourceCard(x, i, scope = "catalog") {
  const cover = safeImage(x.cover);
  const versions = newestVersions(x.game_versions).slice(0, 2).join(", ");
  return `<article class="res-card"><div class="res-cover">${cover ? `<img alt="" loading="lazy" decoding="async" src="${cover}">` : art(kindArt[x.kind] || "chest")}</div><div class="res-body"><h3>${e(x.title)}</h3><div class="res-meta"><span class="tag accent">${e(kinds[x.kind] || "Resource")}</span>${versions ? `<span class="tag">${e(versions)}</span>` : ""}<span>${icon("download")} ${short(x.downloads)}</span></div><p>${e((x.summary || "").slice(0, 140))}</p><div class="res-foot">${Number(x.price) > 0 ? `<span class="tag gold">${icon("lock")}Purchase</span>` : "<span></span>"}<button class="btn small primary" data-item="${i}" data-scope="${scope}">${icon("download")}Install</button></div></div></article>`;
}

/* ——— Catalog ——— */
async function catalog(opts = {}) {
  const q = s.catalog;
  if (opts.kind !== undefined) {
    q.kind = opts.kind;
    q.page = 1;
  }
  if (opts.q !== undefined) {
    q.q = opts.q;
    q.page = 1;
  }
  const chips = Object.entries({ "": "All", ...kinds })
    .map(([k, v]) => `<button data-kind="${k}" aria-pressed="${k === q.kind}">${v}</button>`)
    .join("");
  const filterChips = (name, values, current) =>
    values
      .map(([v, label]) => `<button class="filter-chip" data-filter="${name}" data-value="${e(v)}" aria-pressed="${v === current}">${e(label)}</button>`)
      .join("");
  $("#view").innerHTML = `<div class="page">
    <nav class="kinds" aria-label="Type of resource">${chips}</nav>
    <form class="searchbar" id="search" role="search"><div class="field">${icon("search")}<input name="q" value="${e(q.q)}" maxlength="100" placeholder="Find a modpack, mod or map" aria-label="Search"></div><button class="btn primary">Search</button></form>
    <div class="catalog-layout">
      <aside class="panel filters-side" aria-label="Filters">
        <div class="filter-group"><h3>Sort by</h3><div class="filter-chips is-list">${filterChips("sort", [["", "Popular"], ["new", "New"], ["updated", "Updated"]], q.sort)}</div></div>
        <div class="filter-group"><h3>Game version</h3><div class="filter-chips is-grid">${filterChips("game", [["", "All"], ...gameVersions.map((v) => [v, v])], q.game)}</div><select id="catalog-game" class="filter-select" aria-label="Another version of the game"><option value="">Another version…</option>${q.game && !gameVersions.includes(q.game) ? `<option selected>${e(q.game)}</option>` : ""}</select></div>
        <div class="filter-group"><h3>Mod loader</h3><div class="filter-chips is-pair">${filterChips("loader", [["", "Any"], ["fabric", "Fabric"], ["forge", "Forge"], ["neoforge", "NeoForge"], ["quilt", "Quilt"]], q.loader)}</div></div>
        <p class="faint" data-css="font-size:12px">mcDev checks files and access rights. Paid items will open once you link your account.</p>
      </aside>
      <section aria-live="polite"><div id="results" class="card-grid" aria-busy="true">${skeletons(6)}</div><div class="more" id="more"></div></section>
    </div></div>`;
  versionCatalog().then((data) => {
    const select = $("#catalog-game");
    if (!select) return;
    const groups = new Map();
    for (const v of data.versions) {
      if (v.type !== "release" || gameVersions.includes(v.id)) continue;
      const line = versionLine(v.id);
      if (!groups.has(line)) groups.set(line, []);
      groups.get(line).push(v.id);
    }
    select.innerHTML = `<option value="">Another version…</option>${[...groups]
      .map(([line, ids]) => `<optgroup label="${e(line)}">${ids.map((id) => `<option${id === s.catalog.game ? " selected" : ""}>${e(id)}</option>`).join("")}</optgroup>`)
      .join("")}`;
  });
  await loadCatalog(false);
}
// A list keeps what its cards on the page show until an answer replaces both: the old cards can be
// pressed while the next list is on its way. Of two lists asked for the last one is right, and a list
// whose place has left the page since then takes no answer.
function askList(q, append, place) {
  if (!append) {
    q.page = 1;
    q.turn = (q.turn || 0) + 1;
  }
  const turn = q.turn;
  return {
    late: () => !place?.isConnected || turn !== q.turn,
    // Puts the answer into the list and tells where it starts.
    take(r) {
      const start = append ? q.items.length : 0;
      q.items = [...(append ? q.items : []), ...(r?.items || [])];
      q.more = !!r?.more;
      return start;
    },
  };
}
async function loadCatalog(append) {
  const q = s.catalog,
    results = $("#results"),
    asked = askList(q, append, results);
  try {
    const r = await invoke("browse", {
      section: "catalog",
      query: { q: q.q, kind: q.kind, game: q.game, loader: q.loader, sort: q.sort, page: q.page },
    });
    if (asked.late()) return;
    const start = asked.take(r);
    const html = (r.items || []).map((x, i) => resourceCard(x, start + i)).join("");
    if (append) results.insertAdjacentHTML("beforeend", html);
    else
      results.innerHTML =
        html ||
        `<div class="empty" data-css="grid-column:1/-1">${art("compass")}<p>Nothing was found. Change the search or the filters.</p></div>`;
    results.setAttribute("aria-busy", "false");
    $("#more").innerHTML = q.more ? btn("more-catalog", "Show more") : "";
  } catch (err) {
    if (asked.late()) return;
    asked.take();
    results.innerHTML = `<div class="empty" data-css="grid-column:1/-1">${art("compass")}<p>The catalog could not be loaded.</p>${btn("retry", "Try again")}</div>`;
    failure(err);
  }
}

/* ——— Servers ——— */
const favorites = () => (Array.isArray(saved("favorite-servers")) ? saved("favorite-servers") : []);
const recents = () => (Array.isArray(saved("recent-servers")) ? saved("recent-servers") : []);
const serverRef = (x) => ({
  id: x.id || 0,
  title: x.title || x.host,
  host: x.host,
  port: x.port || 25565,
  edition: x.edition || "java",
  icon_url: x.icon_url || "",
  game_version: x.game_version || "",
  main_version: x.main_version || "",
});
function remember(x) {
  const ref = serverRef(x);
  const key = (r) => (r.id ? `#${r.id}` : `${r.host}:${r.port}`);
  store("recent-servers", [ref, ...recents().filter((r) => key(r) !== key(ref))].slice(0, 8));
}
function toggleFavorite(x) {
  const list = favorites();
  const exists = list.some((r) => r.id === x.id);
  store("favorite-servers", exists ? list.filter((r) => r.id !== x.id) : [serverRef(x), ...list].slice(0, 30));
  return !exists;
}
async function servers(opts = {}) {
  const q = s.servers;
  if (opts.mode) q.mode = opts.mode;
  $("#view").innerHTML = `<div class="page">
    <div class="section-head"><h2>Servers</h2><div class="seg" role="group" aria-label="Mode"><button data-server-mode="list" aria-pressed="${q.mode === "list"}">${icon("signal")}Server list</button><button data-server-mode="quick" aria-pressed="${q.mode === "quick"}">${icon("play")}Quick join</button></div></div>
    <div id="server-view"></div></div>`;
  if (q.mode === "quick") quickJoin();
  else await serverList();
}
async function serverList() {
  const q = s.servers;
  $("#server-view").innerHTML = `<div class="stack"><form class="server-tools" id="server-search" role="search"><div class="searchbar" data-css="grid-template-columns:1fr"><div class="field">${icon("search")}<input name="q" value="${e(q.q)}" maxlength="100" placeholder="Name or address of a server" aria-label="Search for a server"></div></div><select aria-label="Edition of the game" name="edition">${opts({ "": "All editions", java: "Java Edition", bedrock: "Bedrock" }, q.edition)}</select><select aria-label="Game version" name="version" id="server-version"><option value="">All versions</option>${q.version ? `<option selected>${e(q.version)}</option>` : ""}</select><button class="btn primary">Search</button></form>
    <p class="faint" data-css="font-size:13px">The order is that of mcDev’s server list: promoted servers first, then by ranking and players online.</p>
    <div class="server-list" id="server-results" aria-busy="true">${skeletons(6, "row")}</div><div class="more" id="more"></div></div>`;
  versionCatalog().then((data) => {
    const select = $("#server-version");
    if (!select) return;
    const lines = data.lines?.length ? data.lines : [...new Set(data.versions.filter((v) => v.type === "release").map((v) => versionLine(v.id)))].map((id) => ({ id, servers: 0 }));
    select.innerHTML = `<option value="">All versions</option>${lines
      .map((l) => {
        const patches = data.versions.filter((v) => v.type === "release" && versionLine(v.id) === l.id && v.id !== l.id && v.servers);
        return `<optgroup label="${e(l.id)}"><option value="${e(l.id)}"${l.id === q.version ? " selected" : ""}>${e(l.id)} · all${l.servers ? ` (${count(l.servers)})` : ""}</option>${patches
          .map((v) => `<option value="${e(v.id)}"${v.id === q.version ? " selected" : ""}>${e(v.id)} (${count(v.servers)})</option>`)
          .join("")}</optgroup>`;
      })
      .join("")}`;
    if (q.version && select.value !== q.version) select.insertAdjacentHTML("beforeend", `<option selected>${e(q.version)}</option>`);
  });
  await loadServers(false);
}
async function loadServers(append) {
  const q = s.servers,
    results = $("#server-results"),
    asked = askList(q, append, results);
  try {
    const r = await invoke("browse", {
      section: "servers",
      query: { q: q.q, edition: q.edition, version: q.version, page: q.page },
    });
    if (asked.late()) return;
    const start = asked.take(r);
    const html = (r.items || []).map((x, i) => serverRow(x, start + i)).join("");
    if (append) results.insertAdjacentHTML("beforeend", html);
    else
      results.innerHTML =
        html || `<div class="empty">${art("server")}<p>No servers were found. Change the search.</p></div>`;
    results.setAttribute("aria-busy", "false");
    $("#more").innerHTML = q.more ? btn("more-servers", "Show more") : "";
  } catch (err) {
    if (asked.late()) return;
    asked.take();
    results.innerHTML = `<div class="empty">${art("server")}<p>The server list could not be loaded.</p>${btn("retry", "Try again")}</div>`;
    failure(err);
  }
}
// As on the site: big networks put the year where the number of places goes, and
// "10 169 / 2 026" reads as our mistake.
function playersLine(x) {
  const players = Number(x.players) || 0;
  const slots = Number(x.max_players) || 0;
  return `${count(players)}${slots && slots >= players ? ` / ${count(slots)}` : ""} playing`;
}
function onlineMeter(x) {
  if (!x.online) return `<span class="online-meter">No data<span class="meter"><span data-css="--v:0%"></span></span></span>`;
  const pct = x.max_players ? Math.min(100, Math.round((100 * x.players) / x.max_players)) : 0;
  return `<span class="online-meter"><span class="num">${playersLine(x)}</span><span class="meter" aria-hidden="true"><span data-css="--v:${pct}%"></span></span></span>`;
}
// Points give a server its place. The colour of a row is bought by itself: the page draws only what
// the site sells, and no server is coloured for its points.
const SERVER_COLOURS = ["diamond", "emerald", "gold", "copper", "redstone", "cherry", "amethyst", "lapis"];
function serverRow(x, i) {
  const art_ = safeImage(x.icon_url);
  const fav = favorites().some((r) => r.id === x.id);
  const points = Number(x.promotion_points) || 0;
  const colour = SERVER_COLOURS.includes(x.highlight) ? x.highlight : "";
  return `<article class="server-row"${colour ? ` data-glow="${colour}"` : ""}><span class="rank">${i + 1}</span><span class="server-icon">${art_ ? `<img alt="" loading="lazy" src="${art_}">` : art("server")}</span><div class="server-copy"><h3>${e(x.title)}</h3><p>${e(x.summary || "")}</p><div class="res-meta">${colour ? `<span class="tag is-glow">Highlighted</span>` : ""}${points > 0 ? `<span class="tag" title="Boost points">${icon("zap", "Boost points")}${count(points)}</span>` : ""}<span class="tag">${x.edition === "bedrock" ? "Bedrock" : "Java"}</span>${x.game_version ? `<span class="tag">${e(x.game_version)}</span>` : ""}${clientPlay(x.client)}<code>${e(x.host)}${x.port && x.port !== 25565 && x.port !== 19132 ? ":" + e(x.port) : ""}</code></div></div>${onlineMeter(x)}<div class="server-actions"><button class="icon-btn star-btn" data-fav="${i}" aria-pressed="${fav}" aria-label="${fav ? "Remove from favorites" : "Add to favorites"}">${icon("star")}</button><button class="btn primary" data-server="${i}">${icon("play")}Play</button></div></article>`;
}
function quickJoin() {
  const list = (items, empty) =>
    items.length
      ? `<div class="quick-list">${items
          .map((x, i) => {
            const img = safeImage(x.icon_url);
            return `<div class="quick-item">${img ? `<img alt="" src="${img}">` : art("server")}<div><strong>${e(x.title)}</strong><small>${e(x.host)}${x.port && x.port !== 25565 ? ":" + e(x.port) : ""} · ${x.edition === "bedrock" ? "Bedrock" : "Java"}${x.game_version ? " · " + e(x.game_version) : ""}</small></div><button class="btn small primary" data-quick="${i}" data-list="${empty ? "fav" : "recent"}">${icon("play")}Join</button></div>`;
          })
          .join("")}</div>`
      : `<p class="faint">${empty ? "Mark servers with a star in the server list and they will appear here." : "Servers that you have joined will appear here."}</p>`;
  $("#server-view").innerHTML = `<div class="quick-grid">
    <section class="panel quick-join stack"><div><span class="eyebrow">Quick join</span><h2 data-css="margin-top:8px">A server by its address</h2></div><p class="muted">The launcher will prepare a profile and connect you to a Java Edition server at once.</p>
    <form id="direct-join"><input name="address" required maxlength="260" placeholder="play.example.ru:25565" autocomplete="off" spellcheck="false" aria-label="Server Address"><button class="btn primary">${icon("play")}Join</button></form><div id="direct-check" class="direct-check" aria-live="polite"></div>
    <label>Game profile<select id="direct-profile">${profileOptions() || '<option value="">Create a profile first</option>'}</select></label>
    <h3>Recent</h3>${list(recents(), false)}</section>
    <section class="panel stack"><h3>${icon("star")} Favorite servers</h3>${list(favorites(), true)}</section></div>`;
}
// What a server asks of a profile: the versions it lets in and, on a modded server, the
// same loader. The launcher only recommends one; the player keeps the choice.
function serverNeeds(x) {
  const loader = String(x?.loader || "").toLowerCase();
  return {
    versions: serverSpans(x?.game_version).length > 0,
    loader: loader === "forge" || loader === "neoforge" ? loader : "",
    modpack: String(x?.modpack || "").trim(),
    mods: Number(x?.mod_count) || 0,
  };
}
function profileFits(x, p) {
  if (!p || !x) return false;
  const need = serverNeeds(x);
  return (!need.versions || serverAccepts(x.game_version, p.game)) && (!need.loader || p.loader === need.loader);
}
// The profile to offer for a server: the current one when it fits, else one of the server's
// main release, else the newest that does.
function fitProfile(x) {
  const fits = s.profiles.filter((p) => profileFits(x, p));
  const current = active();
  if (current && fits.some((p) => p.id === current.id)) return current;
  const main = serverMain(x);
  return fits.sort((a, b) => (b.game === main) - (a.game === main) || versionCompare(versionKey(b.game) || [0, 0, 0], versionKey(a.game) || [0, 0, 0]))[0] || null;
}
// The profile a server needs, named for the new-profile button: "Forge 1.20.1" or "1.21.4".
function serverOffer(x) {
  const need = serverNeeds(x);
  return [need.loader ? loaderNames[need.loader] : "", serverRelease(x)].filter(Boolean).join(" ");
}
function joinNote(x, p) {
  const need = serverNeeds(x);
  const main = need.loader ? "" : serverMain(x);
  if (!need.versions && !need.loader) return main ? `<p class="hub-note">${icon("info")}It is best to join with version ${e(main)}.</p>` : "";
  const loader = need.loader ? loaderNames[need.loader] : "";
  const pack = need.modpack ? `, modpack “${e(need.modpack)}”` : "";
  const mods = need.mods ? `, ${plural(need.mods, ["mod","mods","mods"])}` : "";
  const server = loader ? `A server on ${loader}${pack}${mods}` : `The server accepts ${e(x.game_version)}${main ? `, it is best to join with ${e(main)}` : ""}`;
  if (profileFits(x, p)) return `<p class="hub-note ok">${icon("check")}${server}. The profile “${e(p.name)}” fits.</p>`;
  const other = fitProfile(x);
  const why = p ? `, and the profile “${e(p.name)}” is ${facts(p)}` : "";
  const offer = serverOffer(x);
  const hint = other ? ` The profile “${e(other.name)}” fits.` : loader ? ` You need a ${e(offer)} profile with the mods of the server.` : offer ? ` We recommend a ${e(offer)} profile.` : "";
  return `<p class="hub-note">${icon("info")}${server}${why}.${hint}</p>`;
}
// Play through the launcher, counted by the site: who plays now and the time spent.
function clientPlay(c, long = false) {
  if (!c) return "";
  const now = Number(c.now) || 0;
  const parts = [now ? `${count(now)} ${long ? "playing now" : "now"}` : "", c.hours ? `${e(c.hours)}${long ? " played" : ""}` : ""].filter(Boolean);
  if (!parts.length) return "";
  return `<span class="client-play${now ? " is-live" : ""}" title="Through mcLauncher: ${now ? `${count(now)} playing now, ` : ""}played ${e(c.hours || "0 min")}">${now ? '<i aria-hidden="true"></i>' : icon("gamepad")}${parts.join(" · ")}${long ? " in the launcher" : ""}</span>`;
}
// The site is told what brought a player to a server: its list or a page of the site.
function serverDialog(x, from = "") {
  s.server = { ...x, from };
  quests.seen("server", x.id);
  const bed = x.edition === "bedrock";
  const img = safeImage(x.icon_url);
  const pick = bed ? null : fitProfile(x) || active();
  const offer = bed ? "" : serverOffer(x);
  const fits = !bed && profileFits(x, pick);
  const need = bed ? null : serverNeeds(x);
  const create = btn("new-for-server", icon("plus") + (offer ? `Create a ${e(offer)} profile` : "Create a profile"), pick ? "" : "primary");
  dialog(
    "Quick join",
    `<div class="stack"><div class="featured-head">${img ? `<img alt="" src="${img}">` : art("server")}<div><h3>${e(x.title)}</h3><p class="muted" data-css="font-size:13px">${bed ? "Bedrock" : "Java Edition"}${x.game_version ? " · " + e(x.game_version) : ""}</p>${clientPlay(x.client, true)}</div></div>${x.online ? onlineMeter(x) : ""}<p><code class="tag">${e(x.host)}:${e(x.port)}</code></p>${bed || !s.profiles.length ? "" : `<label>Game profile<select id="join-profile">${profileOptions(pick?.id, x)}</select></label>`}<div id="join-note">${bed ? "" : joinNote(x, pick)}</div><div class="actions">${bed || pick ? btn("join", icon("play") + "Join the server", "primary") : ""}${!bed && (!pick || (!fits && need && (need.versions || need.loader))) ? create : ""}${need?.modpack ? btn("find-pack", icon("search") + "Find a modpack") : ""}${btn("copy-address", icon("copy") + "Copy the address")}</div></div>`,
  );
}

/* ——— Install ——— */
/* ——— Resource page ———
   One dialog per catalog entry: an overview with pictures and the description,
   the versions with filters by game and loader, and for a modpack its contents. */
const resKinds = { mod: "Mod", resourcepack: "Resource pack", shader: "Shader", datapack: "Data pack", modpack: "Modpack", world: "Map" };
const plural = (n, forms) => `${count(n)} ${wordFor(n, ...forms)}`;
const kindForms = {
  mod: ["mod","mods","mods"],
  resourcepack: ["resource pack","resource packs","resource packs"],
  shader: ["shader pack","shader packs","shader packs"],
  datapack: ["data pack","data packs","data packs"],
  other: ["file","files","files"],
};
// One page of the catalog may be a mod and a data pack at once: a mod goes into a build with a
// loader, a data pack into one world of any build.
const takenAs = (x, kind) => (x.also === kind ? { ...x, kind, also: x.kind } : x);
const asFits = (x) => (active()?.loader === "vanilla" ? takenAs(x, "datapack") : x);
async function resourceDialog(x, page = 1) {
  const same = s.resource && s.resource.id === x.id && $("#res-page") && $("#dialog").open;
  if (!same) x = asFits(x);
  s.resource = x;
  s.filePage = page;
  if (!same) {
    Object.assign(s, { resTab: "about", fileGame: "", fileLoader: "", detail: null, contents: null, contentsKey: "", contentsFile: null, shot: 0 });
    dialog(x.title, resourceShell(x), "wide");
    loadDetail(x);
    quests.seen("resource", x.id);
  }
  if (s.resTab === "files" || !same) await resourceFiles(page);
}
function resourceShell(x) {
  const cover = safeImage(x.cover);
  const paid = Number(x.price) > 0;
  const tabs = [
    ["about", "book", "Overview"],
    ["files", "download", "Versions"],
    ...(x.kind === "modpack" ? [["contents", "layers", "Contents"]] : []),
    ["gallery", "image", "Gallery"],
  ];
  return `<div class="res-page" id="res-page">
    <header class="res-hero"><span class="res-hero-cover">${cover ? `<img alt="" src="${cover}">` : art(kindArt[x.kind] || "chest")}</span><div class="res-hero-copy"><div class="res-meta">${(x.also ? ["mod", "datapack"] : [x.kind]).map((k) => `<span class="tag accent">${e(kinds[k] || "Resource")}</span>`).join("")}${paid ? `<span class="tag gold">${icon("lock")}Buy on mcDev</span>` : ""}<span>${icon("download")} ${short(x.downloads)}</span><span id="res-play"></span><span id="res-author"></span></div><p>${e(x.summary || "")}</p><div class="res-chips" id="res-chips"></div></div>
    <div class="res-hero-actions">${btn("res-latest", icon("download") + (x.kind === "modpack" ? "Install the modpack" : "Install"), "primary")}${x.path ? `<button class="btn small" data-open-path="${e(x.path)}">${icon("external")}On mcDev</button>` : ""}</div></header>
    <div class="seg res-tabs" role="tablist" aria-label="Sections">${tabs.map(([id, ic, label]) => `<button role="tab" id="res-tab-${id}" data-res-tab="${id}" aria-selected="${s.resTab === id}" aria-controls="res-pane"${id === "gallery" ? " hidden" : ""}>${icon(ic)}${label}<span class="res-count" id="res-count-${id}"></span></button>`).join("")}</div>
    <div id="res-pane" role="tabpanel" aria-labelledby="res-tab-${s.resTab}"><div id="res-about">${skeletons(2, "row")}</div><div id="res-files" hidden></div><div id="res-contents" hidden></div><div id="res-gallery" hidden></div></div>
  </div>`;
}
async function loadDetail(x) {
  const seq = s.dialogSeq;
  try {
    const d = await invoke("browse", { section: "resource", query: { id: x.id } });
    if (seq !== s.dialogSeq) return;
    s.detail = d;
    $("#res-author").textContent = d.author ? `Author: ${d.author}` : "";
    $("#res-play").innerHTML = clientPlay(d.client, true);
    // Loaders the launcher installs come first; server platforms stay on the site page.
    const own = (d.platforms || []).filter((p) => loaders[String(p).toLowerCase()]);
    $("#res-chips").innerHTML = [...(own.length ? own : (d.platforms || []).slice(0, 3)).map((p) => `<span class="tag">${e(p)}</span>`), ...(d.game_versions || []).slice(0, 3).map((v) => `<span class="tag">${e(v)}</span>`), (d.game_versions || []).length > 3 ? `<span class="tag faint">+${d.game_versions.length - 3}</span>` : ""].join("");
    const pics = d.gallery || [];
    $("#res-tab-gallery").hidden = !pics.length;
    $("#res-count-gallery").textContent = pics.length ? String(pics.length) : "";
    renderAbout();
    if (s.resTab === "gallery") renderGallery();
    renderVersionChips();
  } catch (err) {
    if (seq !== s.dialogSeq) return;
    $("#res-about").innerHTML = `<div class="stack"><p>${e(x.summary || "")}</p><p class="faint">The description did not load.</p>${btn("res-reload", icon("refresh") + "Try again")}</div>`;
  }
}
function renderAbout() {
  const d = s.detail;
  if (!d) return;
  const pics = d.gallery || [];
  const strip = pics.length
    ? `<div class="res-strip">${pics
        .slice(0, 4)
        .map((g, i) => `<button class="res-thumb" data-shot="${i}" aria-label="${e(g.caption || `Picture ${i + 1}`)}"><img alt="" loading="lazy" src="${safeImage(g.url)}"></button>`)
        .join("")}${pics.length > 4 ? `<button class="res-thumb more" data-shot="4">+${pics.length - 4}</button>` : ""}</div>`
    : "";
  const blocks = (d.description || [])
    .map((b) => {
      if (b.t === "h") return `<h3>${e(b.text)}</h3>`;
      if (b.t === "li") return `<p class="res-li">${e(b.text)}</p>`;
      if (b.t === "img") {
        const src = safeImage(b.src);
        return src ? `<img class="res-pic" alt="" loading="lazy" src="${src}">` : "";
      }
      return `<p>${e(b.text)}</p>`;
    })
    .join("");
  $("#res-about").innerHTML = `${strip}<article class="res-text">${blocks || `<p>${e(d.summary || "The author has not added a description yet.")}</p>`}</article>`;
}
function renderGallery() {
  const pics = s.detail?.gallery || [];
  if (!pics.length) {
    $("#res-gallery").innerHTML = `<p class="faint">This resource has no gallery.</p>`;
    return;
  }
  const i = Math.max(0, Math.min(s.shot, pics.length - 1));
  const g = pics[i];
  $("#res-gallery").innerHTML = `<figure class="res-viewer"><img alt="${e(g.caption || "")}" src="${safeImage(g.url)}">${g.caption ? `<figcaption>${e(g.caption)}</figcaption>` : ""}${pics.length > 1 ? `<button class="icon-btn res-prev" data-shot="${(i - 1 + pics.length) % pics.length}" aria-label="Previous">${icon("chevron-left")}</button><button class="icon-btn res-next" data-shot="${(i + 1) % pics.length}" aria-label="Next">${icon("chevron")}</button>` : ""}</figure>
    <div class="res-strip">${pics.map((p, j) => `<button class="res-thumb" data-shot="${j}" aria-pressed="${j === i}" aria-label="${e(p.caption || `Picture ${j + 1}`)}"><img alt="" loading="lazy" src="${safeImage(p.url)}"></button>`).join("")}</div>`;
}
function showResTab(tab) {
  s.resTab = tab;
  for (const b of $$("[data-res-tab]")) b.setAttribute("aria-selected", String(b.dataset.resTab === tab));
  for (const id of ["about", "files", "contents", "gallery"]) $(`#res-${id}`).hidden = id !== tab;
  $("#res-pane").setAttribute("aria-labelledby", `res-tab-${tab}`);
  if (tab === "gallery") renderGallery();
  if (tab === "files" && !$("#res-files").innerHTML) resourceFiles(1);
  if (tab === "contents") resourceContents(s.contentsFile);
}
// Version picks: the game versions and loaders the resource lists, newest first.
function renderVersionChips() {
  const box = $("#res-games");
  const d = s.detail;
  if (!box || !d) return;
  const x = s.resource;
  if (x.kind === "mod" && s.filterFiles) {
    box.innerHTML = "";
    return;
  }
  const games = (d.game_versions || []).slice(0, 14);
  // A data pack asks for no loader.
  const plats = x.kind === "datapack" ? [] : (d.platforms || []).map((p) => p.toLowerCase()).filter((p) => loaders[p] && p !== "vanilla");
  const chip = (attr, value, label, on) => `<button class="filter-chip" ${attr}="${e(value)}" aria-pressed="${on}">${e(label)}</button>`;
  box.innerHTML = `${games.length > 1 ? `<div class="filter-chips" role="group" aria-label="Game version">${chip("data-game-chip", "", "All versions", !s.fileGame)}${games.map((v) => chip("data-game-chip", v, v, s.fileGame === v)).join("")}</div>` : ""}${plats.length > 1 ? `<div class="filter-chips" role="group" aria-label="Mod loader">${chip("data-loader-chip", "", "Any mod loader", !s.fileLoader)}${plats.map((p) => chip("data-loader-chip", p, loaders[p], s.fileLoader === p)).join("")}</div>` : ""}`;
}
async function resourceFiles(page = 1) {
  const x = s.resource;
  s.filePage = page;
  const seq = ++s.filesSeq;
  const pane = $("#res-files");
  if (!pane) return;
  const as = x.also
    ? `<div class="res-as"><div class="filter-chips" role="group" aria-label="How to place it">${["mod", "datapack"]
        .map((k) => `<button class="filter-chip" data-res-as="${k}" aria-pressed="${x.kind === k}">${k === "mod" ? "As a mod" : "As a data pack"}</button>`)
        .join("")}</div><small class="faint">${x.kind === "mod" ? "Goes into the modpack and works in all of its worlds." : "Goes into one world, no mod loader is needed."}</small></div>`
    : "";
  pane.innerHTML = `<div class="stack">${as}${x.kind !== "modpack" ? `<div class="res-target"><label>Install in a profile<select id="install-profile">${profileOptions()}</select></label>${active() ? "" : btn("new", icon("plus") + "Create a profile")}</div>` : '<p class="muted">A modpack creates a profile of its own. Installing it again brings back missing files and keeps the worlds.</p>'}${x.kind === "mod" ? `<label class="check"><input type="checkbox" id="compatible" ${s.filterFiles ? "checked" : ""}> Only versions for the chosen profile</label>` : ""}<div id="res-games" class="stack"></div><div id="file-list">${skeletons(3, "row")}</div></div>`;
  renderVersionChips();
  try {
    const p = active(),
      query = { id: x.id, page, kind: x.kind };
    if (s.filterFiles && x.kind === "mod" && p) {
      query.game = p.game;
      query.loader = p.loader;
    } else {
      if (s.fileGame) query.game = s.fileGame;
      if (s.fileLoader) query.loader = s.fileLoader;
    }
    const r = await invoke("browse", { section: "files", query });
    if (seq !== s.filesSeq) return;
    const worlds = x.kind === "datapack" && p ? await invoke("local_worlds", { id: p.id }) : [];
    if (seq !== s.filesSeq) return;
    // Server plugin builds of a mod are of no use in a game profile.
    s.files = (r.items || []).filter((f) => x.kind !== "mod" || !(f.loaders || []).length || f.loaders.some((l) => loaders[String(l).toLowerCase()]));
    s.queryFiles = query;
    const disabled = (!p && x.kind !== "modpack") || (x.kind === "datapack" && !worlds.length);
    $("#file-list").innerHTML = `${x.kind === "modpack" ? '<label class="check" data-css="margin-bottom:10px"><input id="optional-files" type="checkbox" checked> Install the optional mods of the modpack too</label>' : ""}${x.kind === "datapack" ? `<label>World<select id="world">${worlds.map((v) => `<option>${e(v)}</option>`).join("")}</select></label>${worlds.length ? "" : "<p class='muted'>Create a world in the game first.</p>"}` : ""}<div class="file-list">${
      s.files
        .map((f, i) => {
          const games = f.games || [];
          return `<div class="file-row"><div><strong>${e(f.version || f.filename)}</strong><small>${e(f.filename)} · ${size(f.size)}</small><span class="file-tags">${(f.loaders || [])
            .slice(0, 3)
            .map((l) => `<span class="tag">${e(loaders[String(l).toLowerCase()] || resKinds[l] || l)}</span>`)
            .join("")}${games
            .slice(0, 4)
            .map((g) => `<span class="tag">${e(g)}</span>`)
            .join("")}${games.length > 4 ? `<span class="tag faint">+${games.length - 4}</span>` : ""}</span></div><div class="file-actions">${x.kind === "modpack" ? `<button class="btn small" data-contents="${i}">${icon("layers")}Contents</button>` : ""}<button class="btn small primary" data-install="${i}" ${disabled ? "disabled" : ""}>${icon("download")}Install</button></div></div>`;
        })
        .join("") || `<p class='muted'>${s.fileGame || s.fileLoader || s.filterFiles ? "There are no files for this version, choose another one." : "There are no fitting files on this page."}</p>`
    }</div>${filePager(page, r.more)}`;
  } catch (err) {
    if (seq === s.filesSeq) {
      $("#file-list").innerHTML = btn("reload-files", icon("refresh") + "Try again");
      failure(err);
    }
  }
}
const filePager = (page, more) =>
  page > 1 || more
    ? `<div class="actions" data-css="justify-content:space-between;margin-top:10px"><button class="btn small" data-file-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>${icon("back")}Back</button><span class="faint num">${page}</span><button class="btn small" data-file-page="${page + 1}" ${!more ? "disabled" : ""}>Next${icon("next")}</button></div>`
    : "";
// What a modpack installs, for the newest release or the one picked in Versions.
async function resourceContents(file = null) {
  const x = s.resource;
  const query = { id: x.id };
  if (file?.version_id) query.version = file.version_id;
  else {
    const m = /^\/api\/launcher\/files\/(\d+)$/.exec(file?.url || "");
    if (m) query.file = m[1];
  }
  const key = JSON.stringify(query);
  if (s.contentsKey === key && s.contents) return renderContents();
  s.contentsKey = key;
  s.contents = null;
  const seq = s.dialogSeq;
  $("#res-contents").innerHTML = skeletons(4, "row");
  try {
    const r = await invoke("browse", { section: "contents", query });
    if (seq !== s.dialogSeq || s.contentsKey !== key) return;
    s.contents = r;
    renderContents();
  } catch (err) {
    if (seq !== s.dialogSeq) return;
    s.contentsKey = "";
    $("#res-contents").innerHTML = `<div class="empty">${art("chest")}<p>The contents of this modpack are not available yet. They will open in the profile once it is installed.</p>${btn("res-contents-retry", icon("refresh") + "Try again")}</div>`;
  }
}
function renderContents() {
  const r = s.contents;
  const items = r.items || [];
  const counts = {};
  for (const c of items) counts[c.kind || "other"] = (counts[c.kind || "other"] || 0) + 1;
  const summary = Object.entries(counts)
    .map(([k, n]) => plural(n, kindForms[k] || kindForms.other))
    .join(" · ");
  $("#res-count-contents").textContent = items.length ? String(items.length) : "";
  if (!items.length) {
    $("#res-contents").innerHTML = `<div class="empty">${art("chest")}<p>The author did not list the contents of this version. The launcher will download everything it needs during installation.</p></div>`;
    return;
  }
  $("#res-contents").innerHTML = `<div class="stack"><div class="res-contents-head"><p><strong>${e(r.version ? `Version ${r.version}` : "Latest version")}</strong><span class="faint"> · ${e(summary)}</span></p><div class="field">${icon("search")}<input id="contents-filter" placeholder="Find a mod in the modpack" aria-label="Find in the contents" autocomplete="off"></div></div>
    <div class="component-list" id="component-list">${items
      .map((c) => {
        const img = safeImage(c.icon);
        const label = c.title || `Project ${c.project}`;
        return `<div class="component" data-name="${e(label.toLowerCase())} ${e((c.file || "").toLowerCase())}"><span class="component-icon">${img ? `<img alt="" loading="lazy" data-fallback="${kindArt[c.kind] || "anvil"}" src="${img}">` : art(kindArt[c.kind] || "anvil")}</span><div><strong>${e(label)}</strong><small>${e(resKinds[c.kind] || "File")}${c.file ? " · " + e(c.file) : ""}</small></div>${c.path ? `<button class="icon-btn" data-open-path="${e(c.path)}" aria-label="Open “${e(label)}” on mcDev">${icon("external")}</button>` : ""}</div>`;
      })
      .join("")}</div></div>`;
}
async function installFile(f, query, page) {
  const p = active();
  if (!p && s.resource.kind !== "modpack") return;
  const request = {
    resource: s.resource.id,
    page,
    url: f.url,
    profile: p?.id || "",
    optional: $("#optional-files")?.checked ?? true,
    world: $("#world")?.value || "",
    kind: s.resource.kind || "",
    filter_game: query.game || "",
    filter_loader: query.loader || "",
  };
  await install({ kind: "install", request, title: s.resource.title });
}
async function install(item, auto = false) {
  await job(
    async () => {
      const id = rememberPending(item);
      const result = await invoke("install_release", { request: item.request });
      forgetPending((x) => pendingId(x) === id);
      if (result.wanted) wanted.remember(result.id);
      await profiles();
      setActive(result.id);
      // Going on by itself, the launcher does not take the player away from the page.
      const reading = auto && ($("#dialog").open || !["home", "library"].includes(s.tab));
      if (!reading) {
        close();
        await navigate(auto ? s.tab : "home");
      }
      installedNote(result, reading);
      window.social?.installed();
      // Files the author of the pack only names are asked for now or before the first game.
      if (result.wanted && !reading && !$("#dialog").open) await wanted.asks(result);
    },
    (err) => stopped(item, err, auto),
  );
}
/* A pack can lose a file at every source: the launcher then looks for the same file
   elsewhere or a newer release of its mod, and installs the rest when there is none.
   The player learns which files are missing instead of getting no pack at all. */
function installedNote(result, reading = false) {
  const missing = Array.isArray(result?.skipped) ? result.skipped : [];
  const some = missing.slice(0, 3).join(", ") + (missing.length > 3 ? ` and ${missing.length - 3} more` : "");
  if (!missing.length || reading) {
    toast([`Installed in the profile “${result.name}”`, missing.length ? `Files not found: ${some}` : "", result.note].filter(Boolean).map(sentence).join(" "));
    return;
  }
  dialog(
    "The modpack is installed without a few files",
    `<div class="stack"><p>Neither the author, nor mcDev, nor other sources have these files, and the launcher found nothing to replace them. Everything else is installed in the profile “${e(result.name)}”. If the game lacks one of these mods, the launcher will look for it once more at launch.</p><ul class="skipped-list">${missing.map((n) => `<li>${icon("puzzle")}${e(n)}</li>`).join("")}</ul>${result.note ? `<p class="faint">${e(sentence(result.note))}</p>` : ""}<div class="actions">${btn("close", "Got it", "primary")}</div></div>`,
  );
}
/* Every file of a pack is compared with what its author published, and what is lost or
   damaged comes back; worlds, settings and the player's own mods stay as they are. */
async function repairProfile(item, auto = false) {
  let whole = false,
    result;
  if (!auto) close();
  await job(
    async () => {
      const id = rememberPending(item);
      result = await invoke("repair_profile", { id: item.profile });
      forgetPending((x) => pendingId(x) === id);
      if (result.wanted) wanted.remember(item.profile);
      visuals.disk = null;
      whole = true;
      if (!item.play || auto) toast(result.note || "The files of the modpack are checked, all are in place");
    },
    (err) => stopped(item, err, auto),
  );
  // Going on by itself, the launcher does not open the game over the player's work.
  if (whole && item.play && !auto) await playAgain(item.join || null);
  else if (whole && !auto) await wanted.asks(result);
}
const repairItem = (more = {}) => ({ kind: "repair", profile: active().id, title: active().name, ...more });
async function showAs(kind) {
  s.resource = takenAs(s.resource, kind);
  showResTab("files");
  await resourceFiles(1);
  $(`[data-res-as="${kind}"]`)?.focus();
}
// One click: the newest release that suits the profile (a mod also matches its loader).
async function installLatest() {
  const x = s.resource,
    p = active();
  if (Number(x.price) > 0 || x.kind === "datapack" || (x.kind !== "modpack" && !p)) {
    showResTab("files");
    if (Number(x.price) > 0) toast("Paid resources are installed after you buy them on mcDev: choose a file on the “Versions” tab");
    else if (x.kind !== "modpack" && !p) toast("Create or choose a game profile first", true);
    return;
  }
  const query = { id: x.id, page: 1, kind: x.kind };
  if (x.kind === "mod") {
    query.game = p.game;
    query.loader = p.loader;
  }
  let r;
  try {
    r = await invoke("browse", { section: "files", query });
  } catch (err) {
    failure(err);
    return;
  }
  const list = r.items || [];
  const f = list.find((item) => item.primary) || list[0];
  if (!f && x.also === "datapack") {
    s.fileGame = p.game;
    await showAs("datapack");
    toast(`There is no mod for ${p.game} · ${loaders[p.loader] || p.loader}. You can put the data pack into one of the worlds.`, true);
    return;
  }
  if (!f) {
    showResTab("files");
    toast(x.kind === "mod" ? `There is no version for ${p.game} · ${loaders[p.loader] || p.loader}. Choose another one on the “Versions” tab.` : "No files to install were found", true);
    return;
  }
  await installFile(f, query, 1);
}

/* ——— Play ——— */
// Why a game stopped stays on the screen until it is read: a player who looks at the
// closing game misses a line that fades. The core names the log of a game that has fallen.
function gameStopped(err, target, p) {
  if (!err?.journal) return false;
  // The buttons of the window are about this profile, whatever was chosen while the game ran.
  if (p && s.profiles.some((x) => x.id === p.id)) setActive(p.id);
  fallen.show(err, target);
  bringToFront();
  return true;
}
// The mods the log blames, each with a button that switches it off and starts the game.
async function blamedMods(seq) {
  const list = await invoke("blamed_mods", { id: active().id });
  const box = $("#blamed");
  if (seq !== s.dialogSeq || !box || !list?.length) return;
  const many = list.length > 1;
  // Nobody names the mod whose code the game fell in, and it may be a victim itself: it is shown
  // to the player, and the way to go on stays the first one.
  const sure = !list[0].within;
  const head = sure ? (many ? "Mods got in the way of the game" : "A mod got in the way of the game") : many ? "The game crashed inside mods" : "The game crashed inside a mod";
  box.innerHTML = `<h4>${head}</h4>${list
    .slice(0, 4)
    .map((m) => `<div class="space-row"><div class="space-text"><strong>${e(m.file)}</strong><small>The file stays in the profile and can be switched on again. Without the mod its blocks and items will vanish from the world</small></div><div class="space-actions"><button type="button" class="btn small${sure && !many ? " primary" : ""}" data-blamed="${e(m.file)}">Switch off and play</button></div></div>`)
    .join("")}`;
  // With one mod to blame there is one thing to do first.
  if (sure && !many) $("[data-action=repair-and-play]")?.classList.remove("primary");
  box.hidden = false;
}
/* The launcher prepares a game and opens it; from then on it is free for other work, and only
   the files of the open profile are left to the game. The promise of play() ends with the
   game itself. */
const gameKey = (g) => `${g.profile} ${g.nick}`;
const gameEnds = new Map();
let gameWaits = [];
const windowOf = (key) => new Promise((open) => gameWaits.push({ key, open }));
function gamesNow(list) {
  const rest = s.games.length && !list.length;
  s.games = list;
  drawLess();
  const here = new Set(list.map(gameKey));
  gameWaits = gameWaits.filter((w) => !here.has(w.key) || w.open());
  window.playButton();
  nicks.update();
  // The end of a game that was started from this page is told by play(): only then has the core
  // judged how it ended.
  if (rest && !gameEnds.size) fallen.refresh().then(pendingCard);
  if (rest) ahead.soon();
}
// A game that fell right after its start is mended and opened again: that is work once more.
function gameMending(g) {
  const over = gameEnds.get(gameKey(g));
  if (over && !s.busy) job(() => Promise.race([over, windowOf(gameKey(g))]));
}
// There is no room for one more game: the player says which of them goes on. The answer is the game to
// close, "tight" to open this one all the same, or nothing.
async function whichGame(err, p) {
  const open = s.games.slice(0, 3);
  const name = (g) => s.profiles.find((p) => p.id === g.profile)?.name || "Minecraft";
  const phone = s.os === "android";
  const one = open.length === 1;
  // What the computer has no room for comes from the disk, where the disk can hold it.
  const both = (!phone && p && (await memory.state(p.id).then(memory.disk, () => false))) ? "Run both, take memory from the disk" : "Run anyway";
  const say = await choose(
    phone ? "Another game is open" : "Little free memory",
    `<p>${e(sentence(err.message))}${one ? ` “${e(name(open[0]))}” is open now.` : ""}</p><p class="faint">Minecraft will close by itself and save the world, as if you had closed its window.</p>`,
    [...open.map((g, i) => [i, one ? "Close it and start this one" : `Close “${name(g)}” and start this one`]), ...(phone ? [] : [["tight", both]]), ["back", "Back to the game", "play"]],
  );
  if (say === "back" && open[0]) invoke("game_front", { profile: open[0].profile, nick: open[0].nick }).catch(failure);
  return say === "tight" ? say : (say && open[Number(say)]) || null;
}
// Closes a game for another one; false when it would not go.
async function leaveGame(g) {
  let gone = false;
  await job(async () => {
    showActivity("Closing Minecraft, the world is being saved…");
    await invoke("game_close", { profile: g.profile, nick: g.nick });
    gamesNow(await invoke("open_games"));
    gone = true;
  });
  return gone;
}
// The same once more. Into a friend's world the way is made anew: it has closed with the game.
const playAgain = (target = s.again, item = null) => (target?.visit ? window.social.back(target.visit) : play(target, item));
async function play(join = null, item = null, nick = s.nick, tight = false) {
  const target = join || bound.of(active());
  if (!nick && target?.edition !== "bedrock") return nicknameDialog(() => play(join, item));
  if (!active() && (!target || target.edition !== "bedrock")) {
    newProfile();
    return;
  }
  if (target && $("#join-profile")) setActive($("#join-profile").value);
  close();
  // A pack may still wait for files from their authors' pages: with them the game goes on by itself.
  const needs = target?.edition !== "bedrock" && !s.games.some((g) => g.profile === active()?.id);
  if (needs && !s.busy && (await wanted.asks(active(), () => play(join, item, nick)))) {
    forgetPending((x) => x.kind === "play");
    return;
  }
  memory.hide();
  const p = active(),
    beside = s.games.length > 0,
    key = gameKey({ profile: p?.id || "", nick });
  // Another window is opened by hand: one that stopped is not opened again by the launcher.
  const record = p && !beside && target?.edition !== "bedrock" ? { ...item, kind: "play", profile: p.id, title: p.name, join: target } : null;
  let over;
  if (needs && p) memory.before(p.id).catch(() => {});
  await job(async () => {
    const look = nick === s.nick ? await window.gameLook() : await nicks.look(nick);
    if (record) rememberPending(record);
    if (!beside) window.social?.launching(p);
    over = invoke("play", {
      profile: p?.id || "",
      nick,
      serverId: target?.id || null,
      from: target?.from || null,
      // With the id as well: the address opens the game when the site does not answer.
      address: target?.host && target.port ? `${target.host}:${target.port}` : null,
      // Whose world it is: the game tells it from a server.
      friend: target?.visit?.name || null,
      look,
      speed: visSpeedFor(),
      tight,
      servers: s.settings.servers,
    }).then(
      (message) => ({ message }),
      (err) => ({ err }),
    );
    gameEnds.set(key, over);
    // Once the game window opens, nothing of the preparation is left to continue.
    await Promise.race([over, windowOf(key).then(() => forgetPending((x) => x.kind === "play"))]);
  });
  // The launcher was busy with something else.
  if (!over) return;
  const { message, err } = await over;
  gameEnds.delete(key);
  memory.hide();
  await fallen.refresh();
  if (record) forgetPending((x) => x.kind === "play");
  if (err) {
    // Asked here, and not left to the player: a friend's world stays open for as long as this waits.
    if (err.crowded) {
      const room = await whichGame(err, p);
      if (!room || (room !== "tight" && !(await leaveGame(room)))) return;
      if (p) setActive(p.id);
      return play(join, item, nick, room === "tight");
    }
    // The player may have gone to a friend from the game itself, or left the one it was opened for.
    const was = beside || !window.social?.was ? target : window.social.was(target);
    if (gameStopped(err, was, p)) return;
    if (!record) return failure(err);
    stopped(record, err);
    return pendingCard();
  }
  if (target && !target.once) remember(target);
  status(message);
  toast(message);
  pendingCard();
  if (p) memory.after(p.id).catch(() => {});
}
function parseAddress(raw) {
  const text = String(raw || "").trim().replace(/^minecraft:\/\//i, "");
  const m = /^(\[[0-9a-f:]+\]|[A-Za-z0-9.-]{1,253})(?::(\d{1,5}))?$/.exec(text);
  if (!m || /^[.-]/.test(m[1])) throw Error("Enter an address like play.example.com or play.example.com:25565");
  const port = Number(m[2] || 25565);
  if (port < 1 || port > 65535) throw Error("The port must be from 1 to 65535");
  return { id: 0, title: m[1], host: m[1].replace(/^\[|\]$/g, ""), port, edition: "java" };
}

/* ——— The account of the site ——— */
function accountView() {
  const linked = !!s.user;
  const a = s.account || {};
  $("#view").innerHTML = `<div class="page"><div class="section-head"><h2>Account</h2></div><div class="columns">
    <section class="panel stack settings-wide"><span class="eyebrow">Game</span><h3>Names</h3>${nicks.html()}<p class="faint" data-css="font-size:13px">${nicks.hint()}</p></section>
    <section class="panel stack" id="link-panel"><span class="eyebrow">mcdev.su</span><h3>${linked ? "mcDev account" : "Link an mcDev account"}</h3>${
      linked
        ? `<dl class="kv"><dt>Account</dt><dd>${e(s.user)}</dd><dt>Balance</dt><dd class="num balance-line">${coin()}${count(a.balance || 0)}</dd><dt>Wardrobe</dt><dd>synced</dd></dl><p class="faint" data-css="font-size:13px">One balance for the whole of mcDev: purchases in the catalog, the Wardrobe and promotion of servers.</p><div class="actions">${btn("open-wallet", coin() + "Top up", "gold")}${btn("open-profile", icon("external") + "Profile on mcDev")}${btn("logout", "Unlink")}</div><details class="site-code"><summary>${icon("qr")}Sign in to the site on another device</summary><p class="faint" data-css="font-size:13px">On the sign-in page of mcDev press “Sign in with a QR code” and enter the code shown there. Or point the camera of your phone at the QR code.</p><form id="site-code" class="actions"><input name="code" required maxlength="9" placeholder="Such as 7KQ4-M2XP" autocapitalize="characters" autocomplete="off" spellcheck="false" data-css="flex:1;min-width:140px;text-transform:uppercase;letter-spacing:.08em"><button class="btn primary">Confirm the sign-in</button></form></details>`
        : `<p class="muted">One balance of mcDev: purchases in the catalog, the Wardrobe, promotion of servers. With the account come your Wardrobe items and voice chat with friends. The password is entered only on the mcDev site.</p><div id="pairing">${pairingView()}</div>`
    }</section></div></div>`;
  nicks.faces();
}
function mailView() {
  const m = s.mail;
  if (!m) return "";
  if (m.step === "factor")
    return `<form id="mail-factor" class="stack mail-step"><p class="muted">The email is confirmed. Enter the code from your authenticator app.</p><input name="factor" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="Code from the app" autofocus><div class="actions"><button class="btn primary">Sign in</button>${btn("mail-cancel", "Cancel", "ghost")}</div></form>`;
  if (m.step === "code")
    return `<form id="mail-code" class="stack mail-step"><p class="muted">The code is sent to <b>${e(m.email)}</b>. Check your mail and the Spam folder.</p>${m.approve ? `<p class="mail-approve">${icon("smartphone")}<span>Or confirm the sign-in on your phone or on the site where you are signed in: choose the number <b>${Number(m.approve)}</b> there</span></p>` : ""}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="Code from the email" autofocus><div class="actions"><button class="btn primary">Sign in</button>${btn("mail-cancel", "Cancel", "ghost")}</div></form>`;
  return `<form id="mail-start" class="stack mail-step">${m.refused ? `<p class="mail-refused" role="alert">${icon("alert")}<span>${e(m.refused)}</span></p>` : ""}<p class="muted">We will send a code to the email of your mcDev account. If you are signed in on your phone or in a browser, a request will appear there: confirm it and no code is needed.</p><input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="Email of the account" value="${e(m.email || "")}" autofocus><div class="actions"><button class="btn primary">Get a code</button>${btn("mail-cancel", "Cancel", "ghost")}</div></form>`;
}
function pairingView() {
  if (s.mail) return mailView();
  if (!s.fingerprint) return `<div class="actions">${btn("connect", icon("link") + "Sign in with the browser", "primary")}${btn("mail-login", icon("mail") + "Sign in by email")}</div><p class="faint" data-css="font-size:12.5px;margin-top:8px">In the browser just press “Connect” if you are signed in to mcDev: the launcher will open and sign in by itself.</p>`;
  const code = [...s.fingerprint].map((c) => `<span>${e(c)}</span>`).join("");
  return `<div class="stack"><p class="muted">Open the connection page in a browser, check that the number is the same and press “Connect”. The launcher will sign in by itself.</p><div class="pair-code" aria-label="Connection code ${e(s.fingerprint)}">${code}</div><div class="pair-wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span id="pair-said" role="status">${PAIR_WAITS}</span></div><div class="actions">${btn("reopen-connect", icon("external") + "Open the page")}${btn("copy-connect", icon("copy") + "Copy the link")}${btn("mail-login", icon("mail") + "Sign in by email")}${btn("cancel-connect", "Cancel", "ghost")}</div><details><summary class="faint" data-css="cursor:pointer;font-size:13px">The site showed a code instead of a confirmation</summary><form id="pair" class="actions" data-css="margin-top:10px"><input name="code" autocomplete="one-time-code" maxlength="24" required placeholder="Code from the site" autocapitalize="off" spellcheck="false" data-css="flex:1;min-width:140px"><button class="btn">Confirm</button></form></details></div>`;
}
async function verifyAccount() {
  const user = await invoke("account");
  acceptForumAccount(user);
  if (user) decorSync.take(user.decor);
  dresser.load();
  dresser.fresh(10000);
  identity();
  if (s.tab === "account") accountView();
  if (s.user) window.voice?.presence();
  window.social?.render();
}
async function pair(code) {
  // Phone keyboards add capitals, spaces and dashes to a code read off the screen.
  code = String(code || "").replace(/[\s-]+/g, "").toLowerCase();
  if (!/^[\da-f]{12}$/.test(code)) throw Error("The code has 12 Latin letters and digits, as on the page of the site");
  const user = await invoke("finish_account", { code });
  s.user = user;
  s.fingerprint = "";
  stopPairing();
  localStorage.setItem("forum-user", user);
  localStorage.removeItem("fingerprint");
  localStorage.removeItem("connect-link");
  await verifyAccount().catch(() => {});
  await navigate("account");
  window.social?.lend();
  toast("The mcDev account is connected");
}
function stopPairing() {
  clearInterval(s.pairing);
  s.pairing = 0;
}
// The site confirms the device in the browser; the launcher then claims the
// session with its private proof. Codes typed by hand remain a fallback.
function startPairing() {
  stopPairing();
  const started = Date.now();
  s.pairing = setInterval(async () => {
    if (!s.fingerprint || Date.now() - started > 5 * 60 * 1000) {
      stopPairing();
      if (s.fingerprint) {
        s.fingerprint = "";
        localStorage.removeItem("fingerprint");
        localStorage.removeItem("connect-link");
        if (s.tab === "account") accountView();
        toast("The time to connect has run out. Start again.", true);
      }
      return;
    }
    await claimPairing();
  }, 2000);
}
// The letter's sign-in: a device of the member may confirm it before the code is typed.
function showMail() {
  if (s.tab === "account") accountView();
  $(".mail-step input")?.focus();
}
function stopMail() {
  clearInterval(s.mailTimer);
  s.mailTimer = 0;
}
async function mailLogin(code = "", factor = "") {
  const m = s.mail;
  if (!m?.ticket) return;
  const r = await invoke("email_login", { ticket: m.ticket, code, factor });
  if (r?.username) {
    s.mail = null;
    localStorage.setItem("forum-user", r.username);
    await pairDone(r.username);
    return;
  }
  if (r?.factor_required && m.step !== "factor") {
    m.step = "factor";
    stopMail();
    showMail();
  }
  // The letter came back: the player mends the address instead of waiting for its code.
  if (r?.refused) {
    s.mail = { step: "email", email: m.email, refused: r.refused };
    stopMail();
    showMail();
  }
}
function watchMail() {
  stopMail();
  const started = Date.now();
  s.mailTimer = setInterval(async () => {
    if (!s.mail || s.mail.step !== "code" || Date.now() - started > 10 * 60 * 1000) return stopMail();
    if (behind()) return;
    try {
      await mailLogin();
    } catch {
      /* the code still works */
    }
  }, 3000);
}
// Android takes the network from an app that is behind the browser: asking then only fails, and the
// answer waits for the player's return.
const behind = () => s.os === "android" && document.hidden;
let claiming = false;
const PAIR_WAITS = "Waiting for your confirmation on the site…";
let pairLost = 0;
// One lost try is followed by the next; of a line that stays dead the player hears where they wait.
function pairHeard(why = "") {
  pairLost = why ? pairLost + 1 : 0;
  const said = $("#pair-said");
  const text = pairLost < 3 ? PAIR_WAITS : `${why}. Check your internet, the sign-in will go on by itself.`;
  if (said && said.textContent !== text) said.textContent = text;
}
async function claimPairing() {
  if (claiming || !s.fingerprint || behind()) return;
  claiming = true;
  try {
    const user = await invoke("finish_account", { code: "" });
    pairHeard();
    if (user) await pairDone(user);
  } catch (err) {
    pairHeard(String(err?.message || err).replace(/\.$/, ""));
  } finally {
    claiming = false;
  }
}
// After the browser the launcher comes back to the front by itself.
async function bringToFront() {
  try {
    const w = tauri().window.getCurrentWindow();
    await w.unminimize();
    await w.show();
    await w.setFocus();
  } catch {
    /* a system that keeps focus where it is */
  }
}
async function pairDone(user) {
  stopPairing();
  stopMail();
  bringToFront();
  s.user = user;
  s.fingerprint = "";
  localStorage.setItem("forum-user", user);
  localStorage.removeItem("fingerprint");
  localStorage.removeItem("connect-link");
  await verifyAccount().catch(() => {});
  if (s.tab === "account") accountView();
  window.social?.lend();
  toast(`The account ${user} is connected`);
}
const connectURL = () => `${SITE}/launcher/connect/`;

/* ——— Settings ——— */
function settingsView() {
  const st = s.settings;
  $("#view").innerHTML = `<div class="page"><div class="section-head"><h2>Settings</h2></div><div class="columns">
    <section class="panel stack"><h3>Interface</h3><label class="check"><input type="checkbox" data-setting="motion" ${st.motion ? "checked" : ""}> Animations of the lobby and particles</label><label class="check"><input type="checkbox" data-setting="sounds" ${st.sounds ? "checked" : ""}> Sounds of calls and of entering a room</label></section>
    ${tongue.panel()}
    ${theme.panel()}
    <section class="panel stack settings-wide"><h3>Background and platform</h3><p class="faint" data-css="font-size:13px">The place stands behind your character in the lobby and the Wardrobe. It was taken in the game itself; the skies from mcDev’s visuals are seen above the same shore, they are loaded once and then come from the cache.</p>${backdrop.picker()}<h4 class="stand-head">Platform under the character</h4><p class="faint" data-css="font-size:13px">“Match the background” changes the platform along with the background: a cloud in the pastel sky, a glowing slab in the synthwave, magma in the inferno. A platform that you choose stays with any background.</p>${backdrop.standPicker()}</section>
    <section class="panel stack"><h3>Voice chat</h3><label class="check"><input type="checkbox" data-setting="calls" ${st.calls ? "checked" : ""}> Take calls from people who follow each other</label><label>Microphone<select id="mic-device"><option value="">The system’s own</option></select></label><label>Volume of the others<input type="range" min="0" max="100" value="${Number(st.volume ?? 100)}" data-setting="volume"></label><p class="faint" data-css="font-size:13px">Sound goes straight between those who talk, so they see each other’s IP addresses. The server of mcDev only brings you together.</p></section>
    <section class="panel stack"><h3>Music in the game</h3><label class="check"><input type="checkbox" data-setting="music" ${st.music ? "checked" : ""}> Show in the game what is playing now</label><div id="music" class="stack" hidden></div><p class="faint" data-css="font-size:13px">The mcDev Client island at the top of the screen shows the track ${s.os === "macos" ? "from Music or Spotify" : "from any player or browser tab"}, pauses it and switches it. There is nothing to sign in to, and the titles never leave your ${s.os === "android" ? "phone" : "computer"}.</p></section>
    <section class="panel stack"><h3>Quick launch</h3><label class="check"><input type="checkbox" data-setting="ahead" ${st.ahead ? "checked" : ""}> Prepare the chosen modpack in advance</label><p class="faint" data-css="font-size:13px">While the launcher is free it downloads the game and Java, so “Play” opens Minecraft at once. ${s.os === "android" ? "Mobile data is not spent on this" : "It does not do this on a metered network"}, and anything you do goes first.</p></section>
    <section class="panel stack"><h3>Servers in the game</h3><label class="check"><input type="checkbox" data-setting="servers" ${st.servers ? "checked" : ""}> mcDev servers in “Multiplayer”</label><p class="faint" data-css="font-size:13px">They are at the very bottom of the list, your own servers stay where they are. In modpacks with mcDev Client the menu of the mod hides them, in the others this box does. A server you have removed in the game does not come back.</p></section>
    <section class="panel stack"><h3>Reports of launches and errors</h3><label class="check"><input type="checkbox" id="fault-notes" checked> Tell mcDev how launches and installations went</label><p class="faint" data-css="font-size:13px">After a launch we get the versions, the loading time and the result, and after a failure also its cause and the end of the log: this is how we find modpacks that do not open before you write to us. While you play, mcDev learns the modpack from the catalog and the server from the ranking, to count their playing time; the address of the server is replaced by a hash. Names of players, users and worlds, addresses of servers, sign-in keys and chat are cut out while still ${s.os === "android" ? "on a phone" : "on the computer"}.</p><div class="actions">${btn("support", icon("headset") + "Write to support")}</div></section>
    <section class="panel stack" id="placement-panel" hidden><h3>Installation and shortcuts</h3><div id="placement" class="stack"></div></section>
    <section class="panel stack settings-wide"><h3>Disk space</h3><div id="storage" class="stack">${skeletons(3, "row")}</div></section>
    <section class="panel stack"><h3>About the launcher</h3><div class="about-brand"><img alt="" src="mark.png" width="48" height="48"><span><strong>mcLauncher</strong><small>by mcDev</small></span></div><dl class="kv"><dt>Version</dt><dd>mcLauncher <span data-launcher-version>${e(s.release.current)}</span></dd><dt>System</dt><dd>${e(osName(s.os))}</dd><dt>License</dt><dd>GPL-3.0</dd></dl><div class="actions">${btn("open-site", icon("globe") + "mcDev")}${btn("open-launcher-page", icon("download") + "Launcher page")}${btn("licenses", icon("book") + "Licenses")}</div><div id="about-update-slot"></div></section>
  </div></div>`;
  window.voice?.listDevices($("#mic-device"));
  storagePanel();
  musicPanel();
  placementPanel();
  invoke("fault_notes")
    .then((on) => { if ($("#fault-notes")) $("#fault-notes").checked = on; })
    .catch(() => {});
  $("#about-update-slot")?.replaceWith(aboutUpdate());
}

/* ——— Music in the game ———
   The computer tells the launcher what plays, and the launcher tells the island of mcDev Client
   (music.rs). On Android the game asks the system by itself, once the player allows it. */
async function musicPanel() {
  const seq = s.viewSeq;
  const on = s.settings.music;
  const m = on && (await invoke("music_state").catch(() => null));
  const box = $("#music");
  if (seq !== s.viewSeq || on !== s.settings.music || !box) return;
  const line = (title, text) => `<div class="place-where">${icon("music")}<div><strong>${title}</strong><small>${text}</small></div></div>`;
  const note = (text) => `<p class="faint" data-css="font-size:13px">${text}</p>`;
  box.hidden = !m;
  if (!m) return;
  if (s.os === "android") {
    box.innerHTML = m.access
      ? line("Android allows it", "The game will see a track from any player")
      : `${line("Access to notifications is needed", "Android shows players only to apps with this access. mcLauncher does not read the notifications themselves.")}<div class="actions">${btn("music-access", icon("settings") + "Give access", "primary")}</div>${note("If the switch cannot be pressed, open the app info of mcLauncher in Android, press ⋮ and allow restricted settings.")}`;
    return;
  }
  const now = m.now;
  box.innerHTML =
    (now.state === "track"
      ? line(e(now.title), e([now.playing ? "" : "Pause", now.artist, now.app].filter(Boolean).join(" · ")))
      : line("Quiet now", s.os === "macos" ? "Turn on Music or Spotify and let the launcher control them: macOS tells programs nothing about other players" : "Turn on music in any player and it will appear here and in the game")) +
    note(m.game ? "A game with mcDev Client is connected." : "No game with mcDev Client is connected yet.");
}
// Another program has started to play, or the settings of Android have let the game listen.
for (const back of ["focus", "visibilitychange"])
  addEventListener(back, () => {
    if (!document.hidden && s.tab === "settings") musicPanel();
  });

/* ——— Where the launcher lives ———
   A program opened from an unpacked archive is easy to lose: on Windows the launcher
   copies itself into the user's program folder and adds shortcuts. Profiles stay where
   they are, so nothing has to move with it. */
async function placementPanel() {
  const seq = s.viewSeq;
  let p;
  try {
    p = await invoke("placement");
  } catch {
    return;
  }
  const box = $("#placement");
  if (seq !== s.viewSeq || !box || !p.supported) return;
  $("#placement-panel").hidden = false;
  const where = (text, path) => `<div class="place-where">${icon("folder")}<div><strong>${text}</strong><small>${e(path)}</small></div></div>`;
  const toggle = (place, on, label) =>
    `<button type="button" class="btn small${on ? " on" : ""}" data-shortcut="${place}" data-on="${on ? "0" : "1"}" aria-pressed="${on}">${icon(on ? "check" : "plus")}${label}</button>`;
  let lead = where("Installed", p.home || p.exe);
  let actions = "";
  if (!p.installed && s.os === "windows") {
    lead = `${where(p.temporary ? "Opened right from an archive" : "Started from a folder", p.exe)}<p class="faint">${
      p.temporary
        ? "The system will delete this copy together with the temporary folder."
        : "If it is “Downloads” or an unpacked archive, the launcher is easy to lose."
    } Once installed, it will be in the programs folder, with shortcuts on the desktop and in the Start menu. Updates will keep coming by themselves, profiles and worlds stay in place.</p>`;
    actions = p.installed_elsewhere
      ? `${btn("open-installed", icon("play") + "Open the installed one")}${btn("install-launcher", icon("download") + "Replace with this version", "ghost")}`
      : btn("install-launcher", icon("download") + "Install", "primary");
  }
  box.innerHTML = `${lead}${actions ? `<div class="actions">${actions}</div>` : ""}<div class="place-toggles">${toggle("desktop", p.desktop, "Desktop shortcut")}${s.os === "windows" ? toggle("menu", p.menu, "Start menu") : p.installed ? "" : toggle("menu", p.menu, "App menu")}</div>`;
}

/* ——— Import from other launchers ———
   Prism Launcher, PolyMC, MultiMC, CurseForge, the official launcher and TLauncher.
   Files are copied into a new profile; the other launcher keeps its own, and its
   account files are never read. */
async function importDialog() {
  dialog("Import from other launchers", `<div class="stack" id="import-list">${skeletons(2, "row")}</div>`, "wide fit");
  const seq = s.dialogSeq;
  let list;
  try {
    list = await invoke("import_scan");
  } catch (err) {
    if (seq === s.dialogSeq) $("#import-list").innerHTML = `<p class="faint">${e(String(err?.message || err))}</p>`;
    return;
  }
  if (seq !== s.dialogSeq) return;
  s.imports = list;
  const versions = Object.fromEntries(gameVersions.map((v) => [v, v]));
  const what = (x) =>
    x.game
      ? `${e(x.game)} · ${e(loaders[x.loader] || x.loader)}${x.loader_version ? ` ${e(x.loader_version)}` : ""}${x.mods ? ` · mods: ${count(x.mods)}` : ""}`
      : "worlds, resource packs, shaders and settings";
  $("#import-list").innerHTML = list.length
    ? `<p class="faint">Worlds, mods and settings are copied into a new profile. Everything stays in place in the other launcher, and its accounts are not read.</p>${list
        .map(
          (x, i) =>
            `<div class="space-row import-row"><div class="space-text"><strong>${e(x.name)}</strong><small>${e(x.source)} · ${what(x)}${x.worlds ? ` · worlds: ${count(x.worlds)}` : ""}</small>${
              x.game ? "" : `<label class="import-game">Version of the game for the profile<select data-import-game="${i}">${opts(versions, defaultGame)}</select></label>`
            }</div><span class="space-size">${size(x.bytes)}</span><div class="space-actions"><button type="button" class="btn small primary" data-import="${i}">${icon("download")}Move</button></div></div>`,
        )
        .join("")}`
    : `<div class="empty"><h3>No other launchers were found</h3><p class="faint">The launcher looks for Prism Launcher, PolyMC, MultiMC, CurseForge, the official launcher and TLauncher in their usual folders.</p></div>`;
}

/* Once, for a Windows copy that runs from outside the program folder. "Not now" waits
   two weeks before asking again. */
async function offerInstall() {
  if (s.os !== "windows" || $("#dialog").open) return;
  const later = saved("install-offer");
  if (later && Date.now() < later) return;
  let p;
  try {
    p = await invoke("placement");
  } catch {
    return;
  }
  if (!p.supported || p.installed) return;
  store("install-offer", Date.now() + 14 * 24 * 3600 * 1000);
  dialog(
    p.installed_elsewhere ? "The launcher is already installed" : "Install mcLauncher?",
    p.installed_elsewhere
      ? `<div class="stack">${tongue.ask("install-offer")}<p>There is an installed launcher on this computer, and this copy is started from another folder:</p><p class="faint">${e(p.exe)}</p><div class="actions">${btn("open-installed", icon("play") + "Open the installed one", "primary")}${btn("install-launcher", icon("download") + "Replace with this version")}${btn("dialog-close", "Stay here", "ghost")}</div></div>`
      : `<div class="stack">${tongue.ask("install-offer")}<p>${p.temporary ? "The launcher is opened right from an archive: Windows will delete this copy together with its temporary folder." : "The launcher is started from a folder that is easy to lose."}</p><p>Installation copies it into the programs folder and adds shortcuts to the desktop and the Start menu. No administrator rights are needed, updates come by themselves, profiles and worlds stay in place.</p><div class="actions">${btn("install-launcher", icon("download") + "Install", "primary")}${btn("dialog-close", "Not now", "ghost")}</div></div>`,
  );
}

/* ——— Disk space ———
   What each profile takes and what the profiles share, with a way to free each part.
   Only the profile buttons remove worlds and settings; the shared parts come back by
   themselves the next time a game needs them. */
async function storagePanel() {
  const seq = s.viewSeq;
  let u;
  try {
    u = await invoke("disk_usage");
  } catch (err) {
    if (seq === s.viewSeq && $("#storage")) $("#storage").innerHTML = `<p class="faint">${e(String(err?.message || err))}</p>`;
    return;
  }
  const box = $("#storage");
  if (seq !== s.viewSeq || !box) return;
  const inProfiles = u.profiles.reduce((sum, p) => sum + p.bytes, 0);
  const parts = [
    ["profiles", "Profiles", inProfiles],
    ["game", "Game and Java", u.game],
    ["cache", "Cache", u.cache],
    ["rest", "Other", u.partial + u.other],
  ];
  const total = Math.max(1, u.total);
  const shared = [
    ["game", "Files of the game and Java", "Versions of Minecraft, libraries, sounds and Java for all profiles. Once cleared, they are downloaded at the next launch.", u.game, "Clear"],
    ["cache", "Download cache", "Archives of mods and modpacks for quick reinstallation. Profiles are not touched.", u.cache, "Clear"],
    ["partial", "Unfinished downloads", "Parts of files from which the launcher goes on with an interrupted download.", u.partial, "Delete"],
  ];
  box.innerHTML = `<div class="space-total">${icon("hard-drive")}<strong>${size(u.total)}</strong><span>taken by the launcher${u.free != null ? ` · ${size(u.free)} free on the disk` : ""}</span></div>
    <div class="space-bar" aria-hidden="true">${parts.map(([k, , v]) => `<span class="space-seg ${k}" data-css="flex-grow:${(v / total).toFixed(4)}"></span>`).join("")}</div>
    <div class="space-legend">${parts.map(([k, label, v]) => `<span><i class="space-dot ${k}"></i>${label} · ${size(v)}</span>`).join("")}</div>
    <h4>Profiles</h4>${
      u.profiles.length
        ? u.profiles
            .map((p) => `<div class="space-row"><div class="space-text"><strong>${e(p.name)}</strong><small>${facts(p)} · mods ${size(p.mods)} · worlds ${size(p.saves)}</small></div><span class="space-size">${size(p.bytes)}</span><div class="space-actions"><button type="button" class="btn small" data-profile-files="${e(p.id)}">${icon("folder")}Files</button><button type="button" class="btn small danger" data-delete-profile="${e(p.id)}">${icon("trash")}Delete</button></div></div>`)
            .join("")
        : `<p class="faint">No profiles yet.</p>`
    }
    <h4>Shared files</h4>${shared
      .map(([key, title, hint, bytes, label]) => `<div class="space-row"><div class="space-text"><strong>${title}</strong><small>${hint}</small></div><span class="space-size">${size(bytes)}</span><div class="space-actions"><button type="button" class="btn small" data-clean="${key}"${bytes ? "" : " disabled"}>${label}</button></div></div>`)
      .join("")}`;
}
const cleanNames = { game: "files of the game and Java", cache: "download cache", partial: "unfinished downloads" };
function confirmDialog(title, text, action, value, label) {
  dialog(title, `<div class="stack"><p>${text}</p><div class="actions"><button type="button" class="btn danger" data-confirm="${action}" data-value="${e(value)}">${icon("trash")}${label}</button>${btn("close", "Cancel")}</div></div>`);
}
async function confirmed(action, value) {
  close();
  await job(async () => {
    let freed = 0;
    if (action === "clean") freed = await invoke("clean_storage", { what: value });
    else if (action === "profile") {
      freed = await invoke("delete_profile", { id: value });
      if (s.active === value) localStorage.removeItem("profile");
      forgetProfile(value);
      await profiles();
      if (!active() && s.profiles[0]) setActive(s.profiles[0].id);
    }
    toast(`Freed ${size(freed)}`);
  });
  if (s.tab === "settings") settingsView();
  else if (s.tab === "library") library();
}
/* The mods, shader packs and resource packs of one profile: switch a mod off, or
   remove any of them for good. */
async function profileFiles(id) {
  const p = s.profiles.find((x) => x.id === id);
  if (!p) return;
  // A press in this window changes one line of it: the list stays where the player has brought it.
  const open = $("#dialog").open && $("#profile-files")?.dataset.of === id;
  const held = open ? document.activeElement?.dataset.toggleFile : "";
  const seq = s.dialogSeq + (open ? 0 : 1);
  if (open) status();
  else dialog(`Files of the profile “${p.name}”`, `<div id="profile-files" class="stack" data-of="${e(id)}">${skeletons(4, "row")}</div>`, "wide");
  let list;
  try {
    list = await invoke("profile_files", { profile: id });
  } catch (err) {
    if (seq === s.dialogSeq) $("#profile-files").innerHTML = `<p class="faint">${e(String(err?.message || err))}</p>`;
    return;
  }
  if (seq !== s.dialogSeq) return;
  const groups = [
    ["mods", "Mods"],
    ["shaderpacks", "Shaders"],
    ["resourcepacks", "Resource packs"],
  ];
  const html = groups
    .map(([folder, title]) => {
      const files = list.filter((f) => f.folder === folder);
      if (!files.length) return "";
      const bytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
      return `<h4>${title} · ${files.length} · ${size(bytes)}</h4>${files
        .map((f) => `<div class="space-row${f.enabled ? "" : " off"}"><div class="space-text"><strong>${e(f.file)}</strong><small>${folder === "mods" ? (f.enabled ? "Enabled" : f.why ? `Switched off by the launcher: ${e(f.why)}` : "Disabled") : folder === "shaderpacks" ? "Chosen in the graphics settings" : "Switched on in the settings of the game"}</small></div><span class="space-size">${size(f.size || 0)}</span><div class="space-actions">${folder === "mods" ? `<button type="button" class="btn small" data-toggle-file="${e(f.file)}" data-profile-id="${e(id)}" data-on="${f.enabled ? "0" : "1"}">${f.enabled ? "Turn off" : "Turn on"}</button>` : ""}<button type="button" class="icon-btn danger" data-delete-file="${e(f.file)}" data-folder="${folder}" data-profile-id="${e(id)}" aria-label="Delete ${e(f.file)}">${icon("trash")}</button></div></div>`)
        .join("")}`;
    })
    .join("");
  const check = `<div class="space-row"><div class="space-text"><strong>Check and repair files</strong><small>We will bring back lost and damaged files of the modpack. Worlds, settings and your own mods stay as they are</small></div><div class="space-actions"><button type="button" class="btn small primary" data-repair="${e(id)}">${icon("refresh")}Check</button></div></div>`;
  // A phone does not show the folders of one app to another.
  const place = s.os === "android" ? "" : `<div class="space-row"><div class="space-text"><strong>Mods folder</strong><small>For mods that you downloaded by hand</small></div><button type="button" class="btn small" data-profile-folder="${e(id)}">${icon("folder")}Open</button></div>`;
  const lands = `<div class="space-row"><div class="space-text"><strong>Worlds</strong><small>Move to another modpack, copy, save an archive</small></div><div class="space-actions"><button type="button" class="btn small" data-save="open" data-id="${e(id)}">${icon("globe")}Open</button></div></div>`;
  $("#profile-files").innerHTML = check + lands + place + (html || `<div class="empty">${art("chest")}<p>The profile has no mods, shaders or resource packs yet.</p></div>`);
  if (held) $$("[data-toggle-file]").find((b) => b.dataset.toggleFile === held)?.focus({ preventScroll: true });
}
// How the menu of the client is opened in the game: a phone has its buttons at the top of the screen.
const clientKeys = () =>
  s.os === "android" ? "In the game the “Client” and “Actions” buttons are at the top." : "In the game the right Shift opens the menu, and holding it opens the wheel of actions.";
const osName = (os) =>
  ({ windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", ios: "iOS" })[os] || os || "—";

/* ——— Deep links ——— */
async function deepLink(raw) {
  // Older Android WebViews expose an empty URL.host for non-HTTP schemes.
  if (typeof raw !== "string") return;
  // Links given out before 2.1.0 begin with forumcraft.
  const link = /^(?:mcdev|forumcraft):\/\/(.+)$/i.exec(raw.trim())?.[1];
  if (!link) return;
  // A friend's world opened through the site: mcdev://play/K7Q2MX-<secret>
  const world = /^play\/([a-z0-9]{6}(?:-[a-f0-9]{16})?)\/?$/i.exec(link);
  if (world) return window.social?.enterWorld(world[1]);
  // "Войти" inside the game: the account page, and the game gets the account when it is there.
  if (/^account\/?$/i.test(link)) {
    await navigate("account");
    return window.social?.lend();
  }
  // The pages of the site about films: the recordings, or a film about one server.
  const film = /^films(?:\/([1-9]\d{0,14}))?\/?$/i.exec(link);
  if (film) return films.wanted(film[1]);
  const program = /^app\/([a-z0-9-]{3,40})\/?$/i.exec(link);
  if (program) return openApp(program[1].toLowerCase());
  const route = /^(server|resource|link|voice|friend|qr)\/([a-z0-9]+)$/i.exec(link);
  if (!route) return;
  const kind = route[1].toLowerCase();
  const value = route[2];
  if (kind === "link") {
    if (/^[\da-f]{12}$/i.test(value)) await pair(value);
    return;
  }
  if (kind === "voice") {
    window.voice?.joinCode(value);
    return;
  }
  if (kind === "qr") {
    if (!/^[\da-f]{64}$/i.test(value)) return;
    if (!s.user) throw Error("Connect an mcDev account in this launcher first");
    dialog(
      "Signing in to the site",
      `<div class="stack"><p>Sign in to mcDev as <b>${e(s.user)}</b> on the device that shows the QR code?</p><p class="faint" data-css="font-size:13px">Confirm only if the QR code is on your screen and you started the sign-in yourself.</p><div class="actions">${btn("qr-approve", icon("check") + "Sign in", "primary")}${btn("qr-deny", "It’s not me", "ghost")}</div></div>`,
    );
    s.qrKey = value;
    return;
  }
  // "Зайти" at a friend on the site: the launcher gets into the friend's game.
  if (kind === "friend") {
    if (/^[1-9]\d{0,14}$/.test(value)) await window.social?.openFriend(Number(value));
    return;
  }
  if (!/^[1-9]\d{0,14}$/.test(value)) return;
  const tab = kind === "server" ? "servers" : "catalog";
  if ((await navigate(tab)) === false) return;
  const r = await invoke("browse", { section: tab, query: { id: Number(value) } });
  if (!r.items?.length) throw Error("The item is not available on mcDev");
  if (tab === "servers") serverDialog(r.items[0], "page");
  else await resourceDialog(r.items[0]);
}
async function openSite(path) {
  await invoke("open_site", { path });
}

/* ——— Events ——— */
// A picture that fails to load gives way to the block art of its kind.
document.addEventListener(
  "error",
  (ev) => {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement)) return;
    // A shot from the game that is not there yet leaves no gap.
    if (img.dataset.fallback === "none") return (img.closest("figure") || img).remove();
    const box = img.closest(".component-icon, .res-hero-cover, .res-cover, .server-icon, .quick-item, .thing .thumb, .chest-won .thumb");
    if (!box) return;
    // The live picture stands in the same place: nothing to put instead of the still.
    if (box.querySelector("canvas[data-live]")) return img.remove();
    img.insertAdjacentHTML("afterend", art(img.dataset.fallback || "chest"));
    img.remove();
  },
  true,
);
// A picture fades in once it has loaded; until then its box shimmers.
const loaded = (img) => img.classList.add("is-loaded");
$$("img").forEach((img) => img.complete && img.naturalWidth && loaded(img));
// A square icon in a wide cover would be cut to a strip. It is shown whole over
// a few big blocks of its own colours; wide pictures stay covers.
document.addEventListener(
  "load",
  (ev) => {
    const img = ev.target;
    if (img instanceof HTMLImageElement) loaded(img);
    const box = img instanceof HTMLImageElement && img.parentElement;
    if (!box || !box.classList.contains("res-cover") || img.naturalWidth >= img.naturalHeight * 1.3) return;
    const blocks = document.createElement("canvas");
    blocks.width = 8;
    blocks.height = 5;
    blocks.setAttribute("aria-hidden", "true");
    const c = blocks.getContext("2d");
    c.imageSmoothingQuality = "high";
    c.drawImage(img, 0, 0, 8, 5);
    box.classList.add("icon");
    img.before(blocks);
  },
  true,
);
// A typed address is checked through the site a moment after typing stops: whether the
// server answers, what it runs, and which profile can join it.
function checkAddressSoon(raw) {
  clearTimeout(s.addressTimer);
  const box = $("#direct-check");
  if (!box) return;
  // The marks of the last server go as soon as the address changes.
  const marks = (pick, server) => {
    const select = $("#direct-profile");
    if (select && s.profiles.length) select.innerHTML = profileOptions(pick || select.value, server);
  };
  let target;
  try {
    target = parseAddress(raw);
  } catch {
    s.addressCheck = null;
    box.innerHTML = "";
    marks();
    return;
  }
  s.addressTimer = setTimeout(async () => {
    box.innerHTML = `<p class="hub-note">${icon("search")}Checking ${e(target.host)}…</p>`;
    let r;
    try {
      r = await invoke("forum", { method: "GET", path: `/api/launcher/server-check?address=${encodeURIComponent(String(raw).trim())}` });
    } catch (err) {
      if ($("#direct-check") === box && $("#direct-join")?.address?.value === raw) box.innerHTML = `<p class="hub-note">${icon("info")}${e(err?.message || String(err))}</p>`;
      return;
    }
    if ($("#direct-check") !== box || $("#direct-join")?.address?.value !== raw) return;
    s.addressCheck = { raw, result: r };
    if (!r.online) {
      marks();
      box.innerHTML = `<p class="hub-note">${icon("info")}The server ${e(r.address)} does not answer now. You can join when it is up.</p>`;
      return;
    }
    const x = { ...target, ...r, title: r.server?.title || target.title };
    const pick = fitProfile(x);
    marks(pick?.id, x);
    if (pick) setActive(pick.id);
    const head = `${r.server ? `“${e(r.server.title)}” from the server list · ` : ""}${r.game_version ? e(r.game_version) + " · " : ""}${playersLine(r)}`;
    s.server = x;
    const offer = serverOffer(x);
    const note = joinNote(x, pick || active());
    box.innerHTML = `<p class="hub-note ok">${icon("check")}${head}</p>${note}${!pick && offer ? `<div class="actions">${btn("new-for-server", icon("plus") + `Create a ${e(offer)} profile`)}${x.modpack ? btn("find-pack", icon("search") + "Find a modpack") : ""}</div>` : ""}`;
  }, 700);
}
document.addEventListener("input", (ev) => {
  if (ev.target.name === "address" && ev.target.form?.id === "direct-join") {
    checkAddressSoon(ev.target.value);
    return;
  }
  if (ev.target.name === "words" && ev.target.form?.id === "support-form") {
    s.draft.words = ev.target.value;
    return;
  }
  if (ev.target.id === "vp-q" && s.vp) {
    s.vp.q = ev.target.value;
    clearTimeout(s.vp.timer);
    s.vp.timer = setTimeout(renderVersions, 120);
    return;
  }
  if (ev.target.id !== "contents-filter") return;
  const q = ev.target.value.trim().toLowerCase();
  for (const row of $$("#component-list .component")) row.hidden = !!q && !row.dataset.name.includes(q);
});
// Arrow keys leaf through the gallery while it is open.
document.addEventListener("keydown", (ev) => {
  const pics = s.detail?.gallery || [];
  if (!$("#dialog").open || s.resTab !== "gallery" || !$("#res-page") || pics.length < 2) return;
  if (!["ArrowLeft", "ArrowRight"].includes(ev.key) || ev.target.closest("input, select, textarea")) return;
  ev.preventDefault();
  s.shot = (s.shot + (ev.key === "ArrowRight" ? 1 : -1) + pics.length) % pics.length;
  renderGallery();
});
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  try {
    if (b.dataset.window) {
      const w = tauri().window.getCurrentWindow();
      if (b.dataset.window === "minimize") await w.minimize();
      else if (b.dataset.window === "maximize") await w.toggleMaximize();
      else await w.close();
      return;
    }
    if (b.dataset.nav) {
      await navigate(b.dataset.nav, b.dataset.shelf ? { closet: b.dataset.shelf } : {});
      return;
    }
    if (b.dataset.import !== undefined) {
      const i = b.dataset.import;
      const x = s.imports?.[Number(i)];
      if (!x) return;
      const game = x.game || $(`[data-import-game="${i}"]`)?.value || defaultGame;
      close();
      await job(async () => {
        const p = await invoke("import_profile", { path: x.path, name: x.game ? x.name : `${x.name} ${game}`, game });
        await profiles();
        setActive(p.id);
        await navigate("home");
        toast(`The profile “${p.name}” is moved`);
      });
      return;
    }
    if (b.dataset.shortcut) {
      b.disabled = true;
      toast(await invoke("set_shortcut", { place: b.dataset.shortcut, on: b.dataset.on === "1" }));
      await placementPanel();
      return;
    }
    if (b.dataset.navKind !== undefined) {
      await navigate("catalog", { kind: b.dataset.navKind });
      return;
    }
    if (b.dataset.kind !== undefined && b.closest(".kinds")) {
      s.catalog.kind = b.dataset.kind;
      $$(".kinds button").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      await loadCatalog(false);
      return;
    }
    if (b.dataset.vpKind) {
      s.vp.kind = b.dataset.vpKind;
      $$("[data-vp-kind]").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      renderVersions();
      return;
    }
    if (b.dataset.vp) {
      chooseVersion(b.dataset.vp);
      return;
    }
    if (b.dataset.filter) {
      if (b.dataset.filter === "game" && $("#catalog-game")) $("#catalog-game").value = "";
      s.catalog[b.dataset.filter] = b.dataset.value;
      $$(`[data-filter="${b.dataset.filter}"]`).forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      $("#results").innerHTML = skeletons(6);
      await loadCatalog(false);
      return;
    }
    if (b.dataset.serverMode) {
      s.servers.mode = b.dataset.serverMode;
      await servers();
      return;
    }
    if (b.dataset.profileFolder) return await invoke("profile_folder", { profile: b.dataset.profileFolder });
    if (b.dataset.profile) {
      setActive(b.dataset.profile);
      await navigate("home");
      return;
    }
    if (b.dataset.filePage) {
      await resourceDialog(s.resource, Number(b.dataset.filePage));
      return;
    }
    if (b.dataset.item !== undefined) {
      const list = b.dataset.scope === "popular" ? s.popular : s.catalog.items;
      s.filterFiles = false;
      await resourceDialog(list[Number(b.dataset.item)]);
      return;
    }
    if (b.dataset.server !== undefined) {
      serverDialog(s.servers.items[Number(b.dataset.server)], "list");
      return;
    }
    if (b.dataset.fav !== undefined) {
      const x = s.servers.items[Number(b.dataset.fav)];
      const on = toggleFavorite(x);
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", on ? "Remove from favorites" : "Add to favorites");
      toast(on ? `“${x.title}” is in favorites` : "Removed from favorites");
      return;
    }
    if (b.dataset.quick !== undefined) {
      const list = b.dataset.list === "fav" ? favorites() : recents();
      const x = list[Number(b.dataset.quick)];
      if ($("#direct-profile")?.value) setActive($("#direct-profile").value);
      await play(x);
      return;
    }
    if (b.dataset.pendingAgain || b.dataset.pendingPartly) {
      const id = b.dataset.pendingAgain || b.dataset.pendingPartly;
      if (b.dataset.pendingPartly) keepPending(pending().map((x) => (pendingId(x) === id ? { ...x, request: { ...x.request, partial: true } } : x)));
      if ($("#dialog").contains(b)) close();
      await resumePending(id);
      return;
    }
    if (b.dataset.pendingDrop) {
      forgetPending((x) => pendingId(x) === b.dataset.pendingDrop);
      pendingCard();
      return;
    }
    if (b.dataset.repair) {
      setActive(b.dataset.repair);
      await repairProfile(repairItem());
      return;
    }
    if (b.dataset.blamed) {
      await invoke("toggle_mod", { profile: active().id, file: b.dataset.blamed, enabled: false });
      visuals.disk = null;
      await playAgain();
      return;
    }
    if (b.dataset.install !== undefined) {
      await installFile(s.files[Number(b.dataset.install)], s.queryFiles, s.filePage);
      return;
    }
    if (b.dataset.resTab) {
      showResTab(b.dataset.resTab);
      return;
    }
    if (b.dataset.resAs) {
      await showAs(b.dataset.resAs);
      return;
    }
    if (b.dataset.gameChip !== undefined) {
      s.fileGame = b.dataset.gameChip;
      await resourceFiles(1);
      return;
    }
    if (b.dataset.loaderChip !== undefined) {
      s.fileLoader = b.dataset.loaderChip;
      await resourceFiles(1);
      return;
    }
    if (b.dataset.contents !== undefined) {
      s.contentsFile = s.files[Number(b.dataset.contents)] || null;
      showResTab("contents");
      return;
    }
    if (b.dataset.shot !== undefined) {
      s.shot = Number(b.dataset.shot);
      if (s.resTab === "gallery") renderGallery();
      else showResTab("gallery");
      return;
    }
    if (b.dataset.openPath) {
      await openSite(b.dataset.openPath);
      return;
    }
    if (b.dataset.clean) {
      const what = b.dataset.clean;
      confirmDialog("Free up space?", what === "game" ? "The files of the game and Java will be deleted for all profiles and downloaded again at the next launch. Profiles, worlds and settings stay." : `${cleanNames[what]} will be deleted. Profiles, worlds and settings stay.`, "clean", what, "Clear");
      return;
    }
    if (b.dataset.deleteProfile) {
      const p = s.profiles.find((x) => x.id === b.dataset.deleteProfile);
      if (p) confirmDialog("Delete the profile?", `The profile “${e(p.name)}” will be deleted together with its mods, worlds and settings. This cannot be undone.`, "profile", p.id, "Delete the profile");
      return;
    }
    if (b.dataset.confirm) {
      await confirmed(b.dataset.confirm, b.dataset.value);
      return;
    }
    if (b.dataset.profileFiles) {
      await profileFiles(b.dataset.profileFiles);
      return;
    }
    if (b.dataset.builder !== undefined) {
      await window.builder?.click(b);
      return;
    }
    if (b.dataset.toggleFile) {
      const id = b.dataset.profileId;
      await invoke("toggle_mod", { profile: id, file: b.dataset.toggleFile, enabled: b.dataset.on === "1" });
      visuals.disk = null;
      await profileFiles(id);
      return;
    }
    if (b.dataset.appInstall !== undefined) {
      const x = s.apps?.[Number(b.dataset.appInstall)];
      if (x) await installApp(x);
      return;
    }
    if (b.dataset.appRun !== undefined) {
      const x = s.apps?.[Number(b.dataset.appRun)];
      if (x) await runApp(x, b);
      return;
    }
    if (b.dataset.appMore !== undefined) {
      appDialog(Number(b.dataset.appMore));
      return;
    }
    if (b.dataset.deleteFile) {
      const id = b.dataset.profileId;
      const freed = await invoke("delete_file", { profile: id, folder: b.dataset.folder, file: b.dataset.deleteFile });
      visuals.disk = null;
      toast(`Deleted: ${b.dataset.deleteFile} · ${size(freed)}`);
      await profileFiles(id);
      return;
    }
    switch (b.dataset.action) {
      case "app-page": {
        const x = s.apps?.[s.appOpen];
        if (x?.path) await openSite(`${x.path}#upstream`);
        break;
      }
      case "app-data": {
        const x = s.apps?.[s.appOpen];
        if (x) await invoke("app_open_data", { data: x.data || "" });
        break;
      }
      case "app-remove": {
        const x = s.apps?.[s.appOpen];
        if (!x) break;
        if (b.dataset.sure !== "1") {
          b.dataset.sure = "1";
          b.innerHTML = `${icon("trash")}Delete the program file?`;
          break;
        }
        await invoke("app_remove", { key: x.key });
        close();
        toast(`${x.title} is deleted. Its settings and worlds stay in the folder of the program.`);
        await loadApps();
        break;
      }
      case "profile-files":
        if (active()) await profileFiles(active().id);
        break;
      case "rename":
        if (active()) renameDialog(active());
        break;
      case "builder":
        if (active()) await window.builder?.open(active().id);
        break;
      case "featured":
        if (window.featuredServer) serverDialog(window.featuredServer, "list");
        break;
      case "backdrop":
        dialog("Background and platform", `<div class="stack"><p class="muted">The background and the platform change at once. The arrows by the character turn the backgrounds.</p>${backdrop.picker()}<h4 class="stand-head">Platform under the character</h4>${backdrop.standPicker()}</div>`);
        break;
      case "new":
        newProfile();
        break;
      case "import":
        await importDialog();
        break;
      case "new-for-server": {
        const x = s.server;
        await versionCatalog();
        await newProfile({ game: serverRelease(x) || undefined, loader: serverNeeds(x).loader || undefined, name: String(x?.title || "").slice(0, 60) });
        break;
      }
      case "find-pack": {
        // The status names the pack with its version: the catalog finds it by the name.
        const name = serverNeeds(s.server).modpack.replace(/\s+v?\d[\w.+-]*$/i, "") || serverNeeds(s.server).modpack;
        close();
        await navigate("catalog", { q: name, kind: "modpack" });
        break;
      }
      case "close":
        close();
        break;
      case "setup":
        nicknameDialog();
        break;
      case "cancel-nick":
        $("#nickname-dialog").close();
        break;
      case "suggest-nick": {
        const input = $("#game-nick");
        input.value = freshNick();
        validateNickname();
        input.focus();
        break;
      }
      case "retry":
        await navigate(s.tab);
        break;
      case "own-server":
        await own.add();
        break;
      case "own-hide":
        store("own-server-hidden", true);
        $("#own-server").hidden = true;
        break;
      case "retry-library":
        library();
        break;
      case "more-catalog":
        s.catalog.page++;
        b.disabled = true;
        await loadCatalog(true);
        break;
      case "more-servers":
        s.servers.page++;
        b.disabled = true;
        await loadServers(true);
        break;
      case "reload-files":
        await resourceFiles(s.filePage);
        break;
      case "res-latest":
        await installLatest();
        break;
      case "res-reload":
        await loadDetail(s.resource);
        break;
      case "res-contents-retry":
        await resourceContents(s.contentsFile);
        break;
      case "play":
        await play();
        break;
      case "game-front":
        await invoke("game_front", { profile: active()?.id, nick: s.nick });
        break;
      case "nicks":
        nicks.open();
        break;
      case "play-again":
        await playAgain();
        break;
      case "repair-and-play":
        await repairProfile(repairItem({ play: true, join: s.again }));
        break;
      case "support":
        await supportDialog();
        break;
      case "fallen":
        await fallen.again();
        break;
      case "support-login":
        fallen.hold();
        close();
        await navigate("account");
        break;
      case "support-chat":
        close();
        await window.social?.openSupport(s.supportChat);
        break;
      case "copy-log":
        await navigator.clipboard.writeText(s.gameLog || "");
        toast("The path to the log is copied");
        break;
      case "join":
        await play(s.server);
        break;
      case "copy-address":
        await navigator.clipboard.writeText(`${s.server.host}:${s.server.port}`);
        toast("Address copied");
        // The owner of the server sees it among the copies of the address, as from the site.
        if (s.server.id) invoke("browse", { section: "servers", query: { id: s.server.id, copy: true, from: s.server.from || "" } }).catch(() => {});
        break;
      case "connect":
      case "reopen-connect": {
        // Reopening keeps the same number, so a page already confirmed still counts.
        const link = await invoke("connect_account", { again: b.dataset.action === "reopen-connect" });
        s.fingerprint = link.fingerprint;
        localStorage.setItem("fingerprint", link.fingerprint);
        localStorage.setItem("connect-link", link.url);
        accountView();
        startPairing();
        break;
      }
      case "copy-connect":
        await navigator.clipboard.writeText(localStorage.getItem("connect-link") || connectURL());
        toast("The link is copied. Open it in a browser, sign in to mcDev and press “Connect”.");
        break;
      case "qr-approve":
      case "qr-deny": {
        const r = await invoke("forum", { method: "POST", path: "/api/launcher/qr-approve", data: { k: s.qrKey, deny: b.dataset.action === "qr-deny" ? "1" : "" } });
        s.qrKey = "";
        $("#dialog").close();
        toast(r.message || "Done");
        break;
      }
      case "mail-login":
        stopPairing();
        s.fingerprint = "";
        localStorage.removeItem("fingerprint");
        s.mail = { step: "email" };
        showMail();
        break;
      case "mail-cancel":
        stopMail();
        s.mail = null;
        accountView();
        break;
      case "cancel-connect":
        stopPairing();
        s.fingerprint = "";
        localStorage.removeItem("fingerprint");
        localStorage.removeItem("connect-link");
        accountView();
        break;
      case "logout":
        await invoke("logout");
        window.voice?.leave();
        dresser.forget();
        s.user = "";
        s.account = null;
        s.fingerprint = "";
        localStorage.removeItem("fingerprint");
        localStorage.removeItem("last-player-texture");
        localStorage.removeItem("forum-user");
        window.social?.reset();
        await navigate("account");
        toast("The mcDev account is unlinked");
        break;
      case "voice":
        window.voice?.toggle();
        break;
      case "social":
        window.social?.toggle();
        break;
      case "open-wallet":
        await openSite("/en/account/wallet/");
        break;
      case "open-profile":
        if (s.account?.id) await openSite(`/en/members/${Number(s.account.id)}/`);
        break;
      case "open-site":
        await openSite("/");
        break;
      case "open-launcher-page":
        await openSite("/en/launcher/");
        break;
      case "update-launcher":
        await applyUpdate();
        break;
      case "update-notes":
        updateNotes();
        break;
      case "leave-wait":
        close();
        return void invoke("leave", { wait: true });
      case "leave-now":
        return void invoke("leave", { wait: false });
      case "hide-update":
        if (s.release.update) store("update-hidden", s.release.update.version);
        updateCard();
        break;
      case "check-update":
        await checkUpdate(true);
        break;
      // GPL-3.0 asks for the source next to the program: it is offered here, in the
      // launcher itself, and not advertised on the site.
      case "install-launcher":
        toast(await invoke("install_launcher"));
        close();
        if (s.tab === "settings") placementPanel();
        break;
      case "open-installed":
        await invoke("open_installed");
        break;
      case "music-access":
        await invoke("music_access");
        break;
      case "dialog-close":
        close();
        break;
      case "licenses":
        dialog(
          "Licenses",
          `<div class="stack"><p>mcLauncher is distributed under the GPL-3.0 license. It holds code of other projects with the same license: Millida Launcher, CustomSkinLoader and parts of the Android version from Zalith Launcher. The authors and sources are listed in the NOTICE file beside the program.</p><p class="faint">The license gives you the right to get the source code of this version of the launcher. The archive is large, about 0.5 GB.</p><div class="actions">${btn("source-archive", icon("download") + "Download the source code")}</div></div>`,
        );
        break;
      case "source-archive":
        await openSite("/launcher/download/mcLauncher-source.tar.gz");
        break;
      default:
        if (window.lobbyAction) await window.lobbyAction(b);
    }
  } catch (err) {
    failure(err);
  }
});
document.addEventListener("change", async (ev) => {
  try {
    const t = ev.target;
    if (t.id === "skin-input" && t.files.length) await window.localPng(t.files[0]);
    if (t.id === "install-profile") {
      setActive(t.value);
      await resourceDialog(asFits(s.resource));
    }
    if (t.id === "compatible") {
      s.filterFiles = t.checked;
      await resourceDialog(s.resource);
    }
    if (t.id === "direct-profile" && t.value) setActive(t.value);
    if (t.id === "join-profile" && s.server && $("#join-note")) $("#join-note").innerHTML = joinNote(s.server, s.profiles.find((p) => p.id === t.value));
    if (t.name === "edition" || t.id === "server-version") t.form.requestSubmit();
    if (t.id === "catalog-game") {
      s.catalog.game = t.value;
      $$('[data-filter="game"]').forEach((n) => n.setAttribute("aria-pressed", String(n.dataset.value === t.value)));
      $("#results").innerHTML = skeletons(6);
      await loadCatalog(false);
    }
    if (t.dataset.setting) {
      s.settings[t.dataset.setting] = t.type === "checkbox" ? t.checked : Number(t.value);
      store("settings", s.settings);
      drawLess();
      window.voice?.applySettings(s.settings);
      if (t.dataset.setting === "ahead") ahead.soon(0);
      if (t.dataset.setting === "music") {
        await invoke("music_set", { on: t.checked });
        musicPanel();
      }
    }
    if (t.id === "mic-device") window.voice?.setDevice(t.value);
    if (t.id === "fault-notes") t.checked = await invoke("fault_notes", { on: t.checked });
  } catch (err) {
    failure(err);
  }
});
document.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = ev.target,
    d = Object.fromEntries(new FormData(f));
  try {
    if (f.id === "search") {
      s.catalog.q = d.q;
      await loadCatalog(false);
    }
    if (f.id === "library-search") await navigate("catalog", { q: d.q, kind: "" });
    if (f.id === "server-search") {
      s.servers.q = d.q;
      s.servers.edition = d.edition || "";
      s.servers.version = d.version || "";
      await loadServers(false);
    }
    if (f.id === "direct-join") {
      const target = parseAddress(d.address);
      // A server from the rating joins as its card, so the visit counts in its statistics.
      const known = s.addressCheck?.raw === d.address ? s.addressCheck.result?.server : null;
      if ($("#direct-profile")?.value) setActive($("#direct-profile").value);
      await play(known ? { ...target, id: known.id, title: known.title } : target);
    }
    if (f.id === "skin-search") {
      await window.listLooks(d.q);
      return;
    }
    if (f.id === "support-form") await sendLetter(f, d);
    if (f.id === "new-profile") {
      let made = null;
      await job(async () => {
        const p = await invoke("create_profile", { ...d, name: d.name.trim() || plainName(f) });
        await profiles();
        setActive(p.id);
        close();
        await navigate("home");
        toast("The profile is created");
        made = p;
      });
      // A new modded profile is empty: the constructor offers what fits it right away.
      if (made && made.loader !== "vanilla") await window.builder?.open(made.id);
    }
    if (f.id === "rename-profile" && active())
      await job(async () => {
        await invoke("rename_profile", { id: active().id, name: d.name });
        await profiles();
        close();
        await navigate(s.tab);
        toast("The name is saved");
      });
    if (f.id === "nickname-form") {
      let nick = d.nick.trim();
      if (!validNick(nick)) return;
      if (!localNick(nick)) {
        const previousGuest = localStorage.getItem("guest-nick");
        nick = localNick(previousGuest)
          ? previousGuest
          : "MCLauncher_" + String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000).padStart(5, "0");
      }
      const then = nickThen;
      $("#nickname-dialog").close();
      await nicks.take(nick);
      then?.();
    }
    if (f.id === "pair") await pair(d.code);
    if (f.id === "mail-start") {
      const r = await invoke("email_code", { email: d.email });
      s.mail = { step: "code", email: d.email, ticket: r.ticket, approve: r.approve };
      showMail();
      watchMail();
    }
    if (f.id === "mail-code") await mailLogin(d.code);
    if (f.id === "mail-factor") await mailLogin("", d.factor);
    if (f.id === "site-code") {
      const r = await invoke("forum", { method: "POST", path: "/api/launcher/qr-approve", data: { code: d.code } });
      f.reset();
      toast(r.message || "The sign-in to the site is confirmed");
    }
    if (window.lobbySubmit) await window.lobbySubmit(f, d);
  } catch (err) {
    failure(err);
  }
});
$("#dialog").addEventListener("close", () => {
  if (!$("#dialog").open) s.dialogSeq++;
  fallen.closed();
});
$("#game-nick").addEventListener("input", validateNickname);
$("#nickname-dialog").addEventListener("close", () => (nickThen = null));
// A window closes by a click outside it. Both the press and the release count: a text that is
// selected with the mouse and let go beyond the edge closes nothing.
for (const box of document.querySelectorAll("dialog")) {
  const outside = (ev) => {
    const r = box.getBoundingClientRect();
    return ev.target === box && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom);
  };
  let pressed = false;
  box.addEventListener("pointerdown", (ev) => (pressed = outside(ev)));
  box.addEventListener("click", (ev) => {
    if (pressed && outside(ev)) box.close();
    pressed = false;
  });
}
// The phone's «Back» (MainActivity.kt): it closes the window, then leads home, and only then
// puts the launcher away.
window.stepBack = () => {
  const box = document.querySelector("dialog[open]");
  if (box) box.close();
  else if (window.cutNow) window.cutNow.stepBack();
  else if (s.tab !== "home") navigate("home");
  else return false;
  return true;
};
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("hidden-tab", document.hidden);
  // A phone stops the timers of an app that is not on the screen.
  if (!document.hidden) pendingCard();
  // Back from the browser: claim the confirmed session at once instead of on the next tick.
  if (!document.hidden && s.fingerprint) claimPairing();
  if (!document.hidden && s.mail?.step === "code") mailLogin().catch(() => {});
});

// On a phone the game covers the launcher, and the page goes on under it for friends and their
// voices (MainActivity.kt). Nobody sees it there, so it draws nothing: its loops wait for the
// next frame until the player is back. On a computer the window may stand beside the game, so only
// what moves for beauty rests there, and the game gets that part of the computer.
const gameAhead = () => s.games.length > 0 && !document.hasFocus();
const drawLess = (() => {
  const frame = window.requestAnimationFrame.bind(window), waiting = [];
  const covered = () => s.os === "android" && gameAhead();
  const rest = () => {
    document.documentElement.classList.toggle("covered", covered());
    document.documentElement.classList.toggle("quiet", !s.settings.motion || gameAhead());
    if (!covered()) waiting.splice(0).forEach((draw) => frame(draw));
  };
  window.requestAnimationFrame = (draw) => (covered() ? waiting.push(draw) && -1 : frame(draw));
  addEventListener("blur", rest);
  addEventListener("focus", rest);
  return rest;
})();

// The window was asked to close in the middle of an install, a start of the game or the making of a film.
function leavingDialog() {
  const { left } = progressDetail(pace.report || {}),
    film = films.work;
  dialog(
    "The launcher is still working",
    `<div class="stack"><p>${film ? `${e(film.words)} ` : left ? `${e(left.replace("≈ ", "about "))} left. ` : ""}Minimize it: it will finish by itself and call you when everything is ready.</p><p class="faint">${film ? "If you close it, this will have to start over. The clip itself stays in the editor." : "If you close it, what is downloaded is kept, and next time the download goes on from here."}</p><div class="actions">${btn("leave-wait", "Minimize and go on", "primary")}${btn("leave-now", "Close the launcher")}</div></div>`,
  );
  const seq = s.dialogSeq;
  film?.over.then(() => seq === s.dialogSeq && $("#dialog").open && close());
}

const closed = (box) => new Promise((resolve) => (box.open ? box.addEventListener("close", resolve, { once: true }) : resolve()));
/* The very first start: a copy opened out of the archive settles in the computer before anything
   else, then comes the nick, and «Играть» under it does start the game. Whoever wants to look
   around first closes the window. */
async function welcome(linked, ready) {
  await offerInstall().catch(() => {});
  await closed($("#dialog"));
  const begin = async () => {
    status("Preparing mcDev Client…");
    await ready;
    play();
  };
  // Whoever is here for the first time chooses the language along with the nick.
  $("#nick-tongues").innerHTML = tongue.flags();
  $("#nick-tongues").hidden = false;
  nicknameDialog(linked ? null : begin);
  await closed($("#nickname-dialog"));
}

async function start() {
  drawLess();
  // The colours may come from the player's own picture.
  await ownPicture.load();
  theme.apply();
  window.voice?.applySettings(s.settings);
  const first = !s.nick;
  let admit;
  const admitted = new Promise((resolve) => (admit = resolve));
  s.os = await invoke("platform");
  document.documentElement.dataset.os = s.os;
  await tongue.meet(first);
  if (tongue.turning) return;
  // Only Windows draws its own frame; macOS keeps its buttons over our title bar, and Linux the
  // frame of its desktop, which also resizes the window.
  $("#window-controls").hidden = s.os !== "windows";
  await invoke("music_set", { on: s.settings.music });
  await profiles();
  await navigate("home");
  const ready = forumClientProfile();
  const events = tauri().event;
  // A window of the launcher may be opened anew while a game goes on.
  await events.listen("games", (ev) => gamesNow(ev.payload || []));
  await events.listen("mending", (ev) => gameMending(ev.payload));
  await events.listen("told", (ev) => toast(String(ev.payload)));
  gamesNow(await invoke("open_games"));
  fallen.refresh();
  await events.listen("progress", (ev) => {
    if (!s.busy) return;
    const report = typeof ev.payload === "string" ? { text: ev.payload } : ev.payload || {};
    if (report.total > 0) measure(report);
    pace.report = report;
    showActivity(String(report.text || ""), report);
  });
  await events.listen("leaving", leavingDialog);
  await events.listen("ahead", (ev) => {
    if (ev.payload?.profile === active()?.id) ahead.show(ev.payload.report);
  });
  // A game has come to listen or has left.
  await events.listen("music", () => {
    if (s.tab === "settings") musicPanel();
  });
  admitted.then(() => wakePending(6));
  window.social?.start(events);
  films.start(events).catch(failure);
  await events.listen("deep-link://new-url", (ev) => {
    admitted
      .then(async () => {
        for (const u of ev.payload) await deepLink(u);
      })
      .catch(failure);
  });
  const links = window.linked === false ? [] : await invoke("plugin:deep-link|get_current");
  if (first) await welcome(!!links?.length, ready);
  admit();
  for (const u of links || []) await deepLink(u);
  if (s.fingerprint) startPairing();
  if (s.user) verifyAccount().catch(() => {});
  // The site counts open launchers for its statistics: the request carries only the
  // launcher version and system, and is repeated while the launcher stays open.
  const presence = () => invoke("browse", { section: "presence", query: {} }).catch(() => {});
  presence();
  setInterval(presence, 5 * 60 * 1000);
  checkUpdate();
  setInterval(checkUpdate, 6 * 3600 * 1000);
  if (!first && !links?.length) setTimeout(() => offerInstall().catch(() => {}), 1500);
}
if (!tongue.turning) start().catch(failure);
