// Made of ../visuals.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
/* ——— Client hub («Визуалы») ———
   Laid out like the menu of a game client: sections on the left, switches on the
   right. Switches are open mods from the catalog, installed into the profile with
   their dependencies and switched off by renaming (the game skips *.disabled).
   The forum draws skies, the menu background and the crosshair into one resource
   pack. FPS modes pair speed mods with game settings, configs keep a whole set
   and follow the forum account. Nothing here marks players, aims or plays for
   the player. */
// This script runs before app.js, so it reads its own storage.
const visLoad = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const visuals = {
  data: null,
  seq: 0,
  choice: { day: "", dusk: "", night: "", menu: "", cross: "", ...visLoad("visuals", {}) },
  // Projects installed by launcher 1.0.1, which kept no file names.
  installed: visLoad("visual-modules", {}),
  // profile → project → file name in the profile.
  files: visLoad("visual-files", {}),
  // profile → shader pack Iris was told to load.
  shader: visLoad("visual-shader", {}),
  // profile → FPS mode last switched on.
  boost: visLoad("visual-boost", {}),
  // profile → what that mode has changed: the settings before it (was) and by it (put), the modules
  // it switched off and the packs it brought, and whether it took off «Forum Visuals».
  before: visLoad("visual-before", {}),
  // How the launcher starts the game: above background programs and on the stronger card,
  // and on a phone the size of the picture in percent (0 is auto) and the screen's full rate.
  speed: { priority: false, gpu: false, smooth: false, picture: 0, full: false, ...visLoad("visual-speed", {}) },
  // Configs saved here without an account; with one, the forum keeps them.
  guestConfigs: visLoad("visual-configs", []),
  configs: [],
  synced: "",
  cat: visLoad("visual-cat", "forum"),
  // Forum Client in the chosen profile, as the launcher last found it.
  client: null,
  clientFor: "",
  q: "",
  disk: null,
  diskFor: "",
  opts: null,
  optsFor: "",
  draft: {},
  hw: null,
  switches: null,
  pendingDelete: "",
  mirror: visLoad("visual-mirror", true),
  paint: null,
  cursor: 112,
};
const VIS_SLOTS = [
  { slot: "day", title: "Day", icon: "sun", hint: "From morning to sunset" },
  { slot: "dusk", title: "Dawn and sunset", icon: "sunset", hint: "While the sun is at the horizon" },
  { slot: "night", title: "Night", icon: "moon", hint: "From dusk to dawn" },
];
// The groups launcher 1.0.1 knew, for a forum that does not describe them yet.
const VIS_GROUPS = [
  { id: "sky", title: "Sky, fog and particles", icon: "cloud" },
  { id: "effects", title: "Jumps, hats and trails", icon: "hat" },
  { id: "hud", title: "Interface and crosshair", icon: "layout" },
  { id: "pvp", title: "PvP and damage", icon: "sword" },
  { id: "comfort", title: "Convenience", icon: "sparkle" },
];
const VIS_NUIT = "YBz7DOs8";
const VIS_SIDE = 15;
const VIS_CROSS_MODULES = ["obfJASPU", "zLAdIOH7"];
const visPct = (v) => `${Math.round(Number(v) * 100)}%`;
// Game settings the hub may change, with the values the game accepts. The
// launcher core and the forum check the same list.
const VIS_OPTIONS = [
  { k: "renderDistance", t: "Render distance", type: "int", min: 2, max: 32, step: 1, def: "12", fmt: (v) => `${v} chunks` },
  { k: "simulationDistance", t: "Simulation distance", type: "int", min: 5, max: 32, step: 1, def: "12", fmt: (v) => `${v} chunks` },
  { k: "maxFps", t: "FPS limit", type: "int", min: 10, max: 260, step: 10, def: "120", fmt: (v) => (Number(v) >= 260 ? "No limit" : `${v} frames`) },
  { k: "fov", t: "Field of view", type: "float", min: -1, max: 1, step: 0.025, def: "0.0", fmt: (v) => `${Math.round(70 + 40 * Number(v))}°` },
  { k: "gamma", t: "Brightness", type: "float", min: 0, max: 1, step: 0.05, def: "0.5", fmt: visPct },
  { k: "entityDistanceScaling", t: "Entity distance", type: "float", min: 0.5, max: 5, step: 0.25, def: "1.0", fmt: visPct },
  { k: "biomeBlendRadius", t: "Biome blend", type: "int", min: 0, max: 7, step: 1, def: "2", fmt: (v) => (Number(v) === 0 ? "Off" : `${2 * v + 1}×${2 * v + 1}`) },
  { k: "menuBackgroundBlurriness", t: "Menu background blur", type: "int", min: 0, max: 10, step: 1, def: "5", fmt: (v) => (Number(v) === 0 ? "Off" : String(v)) },
  { k: "mipmapLevels", t: "Smoothing of distant textures", type: "int", min: 0, max: 4, step: 1, def: "4", fmt: (v) => (Number(v) === 0 ? "Off" : `${v} of 4`) },
  { k: "screenEffectScale", t: "Distortion effects", type: "float", min: 0, max: 1, step: 0.05, def: "1.0", fmt: visPct },
  { k: "fovEffectScale", t: "FOV effects", type: "float", min: 0, max: 1, step: 0.05, def: "1.0", fmt: visPct },
  { k: "damageTiltStrength", t: "Camera tilt from damage", type: "float", min: 0, max: 1, step: 0.05, def: "1.0", fmt: visPct },
  { k: "graphicsMode", t: "Graphics", type: "choice", choices: [["0", "Fast"], ["1", "Fancy"], ["2", "Fabulous"]], def: "1" },
  { k: "particles", t: "Particles", type: "choice", choices: [["0", "All"], ["1", "Fewer"], ["2", "Minimum"]], def: "0" },
  { k: "renderClouds", t: "Clouds", type: "choice", choices: [["true", "Fancy"], ["fast", "Fast"], ["false", "Off"]], def: "true" },
  { k: "entityShadows", t: "Entity shadows", type: "bool", def: "true" },
  { k: "enableVsync", t: "Vertical sync", type: "bool", def: "true" },
  { k: "bobView", t: "Camera bobbing while walking", type: "bool", def: "true" },
  { k: "hideLightningFlashes", t: "Hide lightning flashes", type: "bool", def: "false" },
];
const visOption = (k) => VIS_OPTIONS.find((o) => o.k === k);
function visValid(k, v) {
  const o = visOption(k);
  if (!o || typeof v !== "string" || !v || v.length > 8) return false;
  if (o.type === "bool") return v === "true" || v === "false";
  if (o.type === "choice") return o.choices.some(([c]) => c === v);
  const n = Number(v);
  if (!Number.isFinite(n) || n < o.min || n > o.max) return false;
  return o.type === "float" || Number.isInteger(n);
}
// From 1.21.11 the game keeps «Графика» as several settings, which only a mode needs to know: it gives
// each of them back as it was.
const VIS_PARTS = { cutoutLeaves: /^(true|false)$/, weatherRadius: /^([3-9]|10)$/, vignette: /^(true|false)$/, improvedTransparency: /^(true|false)$/, graphicsPreset: /^(fast|fancy|fabulous|custom)$/ };
const visCleanOptions = (values) =>
  Object.fromEntries(Object.entries(values || {}).filter(([k, v]) => visValid(k, v)));
// Settings the FPS modes change; "back to normal" returns them to the game's own.
const VIS_BOOST_KEYS = ["renderDistance", "simulationDistance", "graphicsMode", "renderClouds", "particles", "entityShadows", "biomeBlendRadius", "entityDistanceScaling", "maxFps", "enableVsync", "mipmapLevels", "menuBackgroundBlurriness"];

// A sky stands over the shore it was tried on in the game; without one it is the game's own.
const VIS_LIGHT = { day: "day", dusk: "evening", night: "night" };
const visPan = (id, cls = "", slot = "") => backdrop.view(id, VIS_LIGHT[slot || visTheme(id)?.slot] || "evening", cls);
const visTheme = (id) => visuals.data?.themes.find((t) => t.id === id);
function visSave() {
  store("visuals", visuals.choice);
  store("visual-modules", visuals.installed);
  store("visual-files", visuals.files);
  store("visual-shader", visuals.shader);
  store("visual-boost", visuals.boost);
  store("visual-before", visuals.before);
  store("visual-speed", visuals.speed);
  store("visual-cat", visuals.cat);
}
function visProfile() {
  return s.profiles.find((p) => p.id === $("#visual-profile")?.value) || active();
}
// Nuit 1.0 reads the sky format; it exists for a few releases and loaders.
function visSkyReady(p) {
  const d = visuals.data;
  return !!p && d.sky_games.includes(p.game) && d.sky_loaders.includes(p.loader);
}
function visQuery() {
  const q = new URLSearchParams();
  for (const k of ["day", "dusk", "night", "menu", "cross"]) if (visuals.choice[k]) q.set(k, visuals.choice[k]);
  return q.toString();
}

/* Crosshair cells travel as 57 hexadecimal digits, row by row, most significant
   bit first — the same code the forum reads. */
function visBits(code = visuals.choice.cross) {
  return Array.from(
    { length: VIS_SIDE * VIS_SIDE },
    (_, i) => !!code && ((parseInt(code[i >> 2], 16) >> (3 - (i & 3))) & 1) === 1,
  );
}
function visCode(bits) {
  if (!bits.some(Boolean)) return "";
  let hex = "";
  for (let i = 0; i < 228; i += 4) {
    let n = 0;
    for (let k = 0; k < 4; k++) n = (n << 1) | (bits[i + k] ? 1 : 0);
    hex += n.toString(16);
  }
  return hex;
}
function visDraw(canvas, bits) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, VIS_SIDE, VIS_SIDE);
  ctx.fillStyle = "#fff";
  bits.forEach((on, i) => on && ctx.fillRect(i % VIS_SIDE, Math.floor(i / VIS_SIDE), 1, 1));
}

/* ——— Modules ———
   Mods that do one job for different game versions share a key and show as one
   switch; the first mod that suits the profile is the one installed. */
function visSwitches() {
  if (visuals.switches?.src === visuals.data) return visuals.switches.list;
  const by = new Map();
  // Resource packs, like the 8×8 textures, switch on and off beside the mods.
  for (const m of [...(visuals.data.modules || []), ...(visuals.data.packs || [])]) {
    const key = m.key || m.project;
    if (!by.has(key))
      by.set(key, { key, group: m.group, title: m.title, summary: m.summary, load: Number(m.load || 0), keys: m.keys || "", note: m.note || "", needs: m.needs || "", cover: m.cover, mods: [] });
    const sw = by.get(key);
    sw.mods.push(m);
    sw.cover ||= m.cover;
  }
  visuals.switches = { src: visuals.data, list: [...by.values()] };
  return visuals.switches.list;
}
const visSwitch = (key) => visSwitches().find((sw) => sw.key === key);
const visOwner = (project) => visSwitches().find((sw) => sw.mods.some((m) => m.project === project));
const visShader = (m) => (m.kind || "mod") === "shader";
const visResPack = (m) => m.kind === "resourcepack";
const visFolder = (m) => (visShader(m) ? "shaderpacks" : visResPack(m) ? "resourcepacks" : "mods");
// Shader and resource packs suit any loader of their game version.
const visAnyLoader = (m) => visShader(m) || visResPack(m);
function visFits(m, p) {
  if (!(m.game_versions || []).includes(p.game)) return false;
  // Shader packs name Iris or OptiFine as their loader; Iris itself is a module.
  if (visAnyLoader(m)) return true;
  return (m.platforms || []).some((x) => String(x).toLowerCase() === p.loader);
}
const visPick = (sw, p) => (p ? sw.mods.find((m) => visFits(m, p)) : undefined);
function visKnown(p) {
  return (visuals.files[p.id] ||= {});
}
function visOnDisk(p, m, file) {
  if (visuals.diskFor !== p.id || !visuals.disk) return undefined;
  return visuals.disk.find((f) => f.folder === visFolder(m) && f.file === file) || null;
}
// on: in the profile and switched on; off: in the profile, switched off;
// none: not there. Until the profile's files are read, a known file counts as on.
function visState(sw, p) {
  if (!p) return "none";
  const known = visKnown(p);
  for (const m of sw.mods) {
    const file = known[m.project];
    if (!file) continue;
    const f = visOnDisk(p, m, file);
    if (f === null) continue;
    if (visShader(m)) return visuals.shader[p.id] === file ? "on" : "off";
    // A resource pack is on while the game's own list names it.
    if (visResPack(m)) return !f || f.selected ? "on" : "off";
    return !f || f.enabled ? "on" : "off";
  }
  if (sw.mods.some((m) => !known[m.project] && (visuals.installed[p.id] || []).includes(m.project))) return "on";
  return "none";
}
function visReason(sw, p) {
  if (!p) return "Choose a profile";
  if (visState(sw, p) !== "none") return "";
  if (!visPick(sw, p)) return `There is no version for ${p.game} · ${loaders[p.loader] || p.loader}`;
  if (sw.needs) {
    const dep = visOwner(sw.needs);
    if (dep && visState(dep, p) === "none" && !visPick(dep, p)) return `${dep.title} is needed, and there is none for ${p.game} · ${loaders[p.loader] || p.loader}`;
  }
  return "";
}
function visRemember(p, m, file) {
  visKnown(p)[m.project] = file;
  const legacy = new Set(visuals.installed[p.id] || []);
  legacy.add(m.project);
  visuals.installed[p.id] = [...legacy];
  visSave();
}
function visForget(p, sw) {
  const known = visKnown(p);
  for (const m of sw.mods) delete known[m.project];
  visuals.installed[p.id] = (visuals.installed[p.id] || []).filter((x) => !sw.mods.some((m) => m.project === x));
  visSave();
}
async function visDisk(p, force = false) {
  if (!p) return [];
  if (!force && visuals.diskFor === p.id && visuals.disk) return visuals.disk;
  visuals.disk = await invoke("profile_files", { profile: p.id });
  visuals.diskFor = p.id;
  return visuals.disk;
}
async function visUsePack(p, file, on) {
  await invoke("use_pack", { profile: p.id, file, on });
}
async function visUseShader(p, file) {
  await invoke("use_shader", { profile: p.id, pack: file });
  visuals.shader[p.id] = file;
  visSave();
}
// The releases that suit the profile, newest first.
async function visReleases(m, p) {
  const list = await invoke("browse", { section: "files", query: { id: m.id, page: 1, game: p.game, loader: visAnyLoader(m) ? "" : p.loader } });
  return list.items || [];
}
// A mod the player already has, from a modpack say, is adopted instead of being
// installed twice under another name.
async function visAdopt(sw, p) {
  const m = visPick(sw, p);
  if (!m) return { m, items: [], have: null };
  const disk = await visDisk(p, true);
  const items = await visReleases(m, p);
  const have = items.map((f) => disk.find((d) => d.folder === visFolder(m) && d.file === f.filename)).find(Boolean) || null;
  if (have) visRemember(p, m, have.file);
  return { m, items, have };
}
async function visTurnOn(sw, p) {
  if (sw.needs) {
    const dep = visOwner(sw.needs);
    if (dep && visState(dep, p) !== "on") await visTurnOn(dep, p);
  }
  const st = visState(sw, p);
  if (st === "on") return;
  const known = visKnown(p);
  if (st === "off") {
    const m = sw.mods.find((x) => known[x.project]);
    if (visShader(m)) await visUseShader(p, known[m.project]);
    else if (visResPack(m)) await visUsePack(p, known[m.project], true);
    else await invoke("toggle_mod", { profile: p.id, file: known[m.project], enabled: true });
    return;
  }
  if (!visPick(sw, p)) throw new Error(`“${sw.title}”: there is no version for ${p.game} · ${loaders[p.loader] || p.loader}`);
  showActivity(`Looking for “${sw.title}”…`);
  const { m, items, have } = await visAdopt(sw, p);
  if (have) {
    if (visShader(m)) await visUseShader(p, have.file);
    else if (visResPack(m)) await visUsePack(p, have.file, true);
    else if (!have.enabled) await invoke("toggle_mod", { profile: p.id, file: have.file, enabled: true });
    return;
  }
  const first = items[0];
  const file = items.find((f) => first && f.version_id === first.version_id && f.primary) || first;
  if (!file) throw new Error(`“${sw.title}”: there is no file for ${p.game} · ${loaders[p.loader] || p.loader}`);
  showActivity(`Installing “${sw.title}”…`);
  const shader = visShader(m);
  await invoke("install_release", {
    request: { resource: m.id, page: 1, url: file.url, profile: p.id, optional: false, world: "", filter_game: p.game, filter_loader: visAnyLoader(m) ? "" : p.loader },
  });
  visRemember(p, m, file.filename);
  if (shader) await visUseShader(p, file.filename);
  else if (visResPack(m)) await visUsePack(p, file.filename, true);
}
async function visTurnOff(sw, p) {
  // Shader packs go dark with Iris: they are switched off first.
  for (const other of visSwitches())
    if (other.needs && sw.mods.some((m) => m.project === other.needs) && visState(other, p) === "on") await visTurnOff(other, p);
  const known = visKnown(p);
  let m = sw.mods.find((x) => known[x.project]);
  if (!m) {
    // Launcher 1.0.1 kept no file names: look for the file among the catalog's releases.
    ({ m } = await visAdopt(sw, p));
    if (m && !known[m.project]) m = undefined;
  }
  if (!m) {
    visForget(p, sw);
    return;
  }
  const file = known[m.project];
  if (visShader(m)) {
    if (visuals.shader[p.id] === file) await visUseShader(p, "");
    return;
  }
  if (visResPack(m)) {
    await visUsePack(p, file, false);
    return;
  }
  await invoke("toggle_mod", { profile: p.id, file, enabled: false });
}
async function visToggle(key) {
  const p = visProfile(),
    sw = visSwitch(key);
  if (!p || !sw) return;
  const on = visState(sw, p) === "on";
  await job(
    async () => {
      if (on) await visTurnOff(sw, p);
      else await visTurnOn(sw, p);
      await visDisk(p, true);
      toast(on ? `“${sw.title}” is off. The file stays in the profile and can be switched on again.` : `“${sw.title}” is on in the profile “${p.name}”`);
    },
    (err) => (!on && (err?.again || err?.playing) ? stopped(visWaiting(sw, p), err) : failure(err)),
  );
  visRender();
}
// A module whose install was cut off, as the card in the corner continues it.
const visWaiting = (sw, p) => ({ kind: "visual", key: sw.key, profile: p.id, title: sw.title });
async function visResume(item, auto) {
  const p = s.profiles.find((x) => x.id === item.profile);
  await job(
    async () => {
      const id = rememberPending(item);
      visuals.data ||= await invoke("browse", { section: "visuals", query: {} });
      const sw = visSwitch(item.key);
      await visDisk(p, true);
      if (sw && visState(sw, p) !== "on") await visTurnOn(sw, p);
      forgetPending((x) => pendingId(x) === id);
      await visDisk(p, true);
      if (sw) toast(`“${sw.title}” is on in the profile “${p.name}”`);
    },
    (err) => stopped(item, err, auto),
  );
  if (s.tab === "visuals") visRender();
}

/* ——— Game settings ——— */
async function visReadOptions(p, force = false) {
  if (!p) return {};
  if (!force && visuals.optsFor === p.id && visuals.opts) return visuals.opts;
  visuals.opts = await invoke("game_options", { profile: p.id, values: null });
  visuals.optsFor = p.id;
  return visuals.opts;
}
async function visWriteOptions(p, values) {
  const clean = visCleanOptions(values);
  for (const [k, fits] of Object.entries(VIS_PARTS)) if (fits.test(values?.[k])) clean[k] = values[k];
  if (!Object.keys(clean).length) return [];
  visuals.opts = await invoke("game_options", { profile: p.id, values: clean });
  visuals.optsFor = p.id;
  return Object.keys(clean).filter((k) => visuals.opts[k] === undefined);
}
const visOpt = (k) => visuals.draft[k] ?? (visuals.optsFor === visProfile()?.id ? visuals.opts?.[k] : undefined) ?? visOption(k).def;

/* ——— Load gauge ———
   A rough guide, not a measurement: module weights plus the settings that cost
   the most frames. */
function visScore(p) {
  let score = 0,
    gain = 0;
  // Speed mods share the same work: ten of them do not lift the weight of shaders.
  for (const sw of visSwitches())
    if (visState(sw, p) === "on") {
      if (sw.load < 0) gain += sw.load;
      else score += sw.load;
    }
  score += Math.max(-6, gain);
  score += (Number(visOpt("renderDistance")) - 12) / 3;
  score += { 0: -1, 1: 0, 2: 2 }[visOpt("graphicsMode")] ?? 0;
  score += { 0: 0.5, 1: 0, 2: -0.5 }[visOpt("particles")] ?? 0;
  if (visOpt("renderClouds") === "false") score -= 0.5;
  if (visOpt("entityShadows") === "false") score -= 0.5;
  return score;
}
function visGauge(p) {
  const level = p ? Math.max(1, Math.min(12, Math.round(6 + visScore(p)))) : 6;
  const label = level <= 3 ? "Very light" : level <= 5 ? "Light" : level <= 7 ? "Fine" : level <= 9 ? "Heavy" : "Very heavy";
  const cells = Array.from({ length: 12 }, (_, i) => `<i${i < level ? ' class="on"' : ""}></i>`).join("");
  return `<div class="hub-gauge" role="meter" aria-valuemin="1" aria-valuemax="12" aria-valuenow="${level}" aria-label="Load on the computer: ${label}">
    <span class="hub-gauge-head">${icon("gauge")}Load<b>${label}</b></span>
    <span class="hub-gauge-cells lvl-${level <= 5 ? "low" : level <= 7 ? "mid" : "high"}">${cells}</span>
    <small>An estimate from modules and settings, not a measurement of FPS</small></div>`;
}

/* ——— Hardware ———
   What the interface itself can see: threads, rough memory and the video card's
   name. It picks the FPS mode the Auto card suggests. */
function visHardware() {
  if (visuals.hw) return visuals.hw;
  const cores = navigator.hardwareConcurrency || 0;
  const memory = navigator.deviceMemory || 0;
  let gpu = "";
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    gpu = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || "");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {}
  const angle = /^ANGLE \([^,]*, ([^,(]+)/.exec(gpu);
  const name = (angle ? angle[1] : gpu).replace(/\((?:R|TM)\)/gi, "").replace(/\s+/g, " ").trim().slice(0, 48);
  const phone = s.os === "android";
  const weakGpu = /intel|uhd|hd graphics|mali|adreno|powervr|swiftshader|llvmpipe|basic render|videocore|vivante/i.test(gpu) && !/\barc\b/i.test(gpu);
  const strongGpu = /rtx|radeon rx [5-9]|radeon pro|\barc a[57]/i.test(gpu);
  // Drawing without a graphics card, or a decade-old one, or two threads.
  const noGpu = /swiftshader|llvmpipe|softpipe|basic render|\bgma ?\d|\bhd graphics(?: [2-4]000)?(?! ?\d)|mali-[t4]\d\d|adreno[^0-9]*[1-4]\d\d\b|videocore|vivante/i.test(gpu.replace(/\((?:R|TM)\)/gi, ""));
  let mode = "balance";
  if (noGpu || (cores && cores <= 2) || (memory && memory <= 2) || (phone && memory && memory <= 3)) mode = "potato";
  else if (phone || (cores && cores <= 4) || (memory && memory <= 4) || weakGpu) mode = "max";
  else if (cores >= 8 && (!memory || memory >= 8) && strongGpu) mode = "light";
  visuals.hw = { cores, memory, gpu: name, mode, phone };
  return visuals.hw;
}
const visPlural = wordFor;
function visHardwareLine(hw) {
  const parts = [];
  if (hw.phone) parts.push("phone or tablet");
  if (hw.cores) parts.push(`${hw.cores} ${visPlural(hw.cores, "thread","threads","threads")}`);
  if (hw.memory) parts.push(hw.memory >= 8 ? "8 GB of memory or more" : `about ${hw.memory} GB of memory`);
  if (hw.gpu) parts.push(hw.gpu);
  return parts.join(" · ");
}

/* ——— Configs ———
   A config holds modules, game settings, the Forum Visuals choice and the FPS
   mode. Codes carry it as text, so a friend can paste it into their launcher. */
const visNow = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
function visSnapshot(p, name) {
  const options = {};
  for (const o of VIS_OPTIONS) {
    const v = visuals.draft[o.k] ?? (visuals.optsFor === p.id ? visuals.opts?.[o.k] : undefined);
    if (v !== undefined && visValid(o.k, v)) options[o.k] = v;
  }
  const sky = {};
  for (const k of ["day", "dusk", "night", "menu", "cross"]) if (visuals.choice[k]) sky[k] = visuals.choice[k];
  return {
    name,
    modules: visSwitches()
      .filter((sw) => visState(sw, p) === "on")
      .map((sw) => sw.key),
    options,
    sky,
    booster: visuals.boost[p.id] || "",
    saved: visNow(),
  };
}
function visEncode(c) {
  const json = JSON.stringify({ n: c.name, m: c.modules, o: c.options, s: c.sky, b: c.booster });
  let bin = "";
  for (const b of new TextEncoder().encode(json)) bin += String.fromCharCode(b);
  return "FC1-" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function visDecode(code) {
  const m = /^FC1-([A-Za-z0-9_-]{8,6000})$/.exec(String(code).trim());
  if (!m) throw new Error("This is not a config code: it begins with FC1-");
  let x;
  try {
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
    x = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
  } catch {
    throw new Error("The config code is damaged: copy it whole");
  }
  if (!x || typeof x !== "object") throw new Error("The config code is damaged: copy it whole");
  const keys = new Set(visSwitches().map((sw) => sw.key));
  const sky = {};
  for (const k of ["day", "dusk", "night", "menu"]) if (typeof x.s?.[k] === "string" && visTheme(x.s[k])) sky[k] = x.s[k];
  if (typeof x.s?.cross === "string" && /^[0-9a-f]{57}$/.test(x.s.cross)) sky.cross = x.s.cross;
  return {
    name:
      String(x.n || "")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .slice(0, 40) || "Config from a code",
    modules: [...new Set((Array.isArray(x.m) ? x.m : []).filter((k) => typeof k === "string" && keys.has(k)))],
    options: visCleanOptions(x.o),
    sky,
    booster: (visuals.data.boosters || []).some((b) => b.id === x.b) ? x.b : "",
    saved: visNow(),
  };
}
const visAllConfigs = () => (s.user ? visuals.configs : visuals.guestConfigs);
async function visPullConfigs() {
  if (!s.user || visuals.synced === s.user) return;
  const res = await invoke("forum", { method: "GET", path: "/api/launcher/visuals/configs" });
  const remote = Array.isArray(res?.configs) ? res.configs : [];
  // Configs saved here before signing in join the account's list once.
  const guest = visuals.guestConfigs.filter((c) => !remote.some((r) => r.name.toLowerCase() === c.name.toLowerCase()));
  visuals.configs = remote;
  visuals.synced = s.user;
  if (guest.length) await visPushConfigs([...remote, ...guest].slice(0, 12));
  visuals.guestConfigs = [];
  store("visual-configs", []);
}
async function visPushConfigs(list = visAllConfigs()) {
  if (!s.user) {
    visuals.guestConfigs = list;
    store("visual-configs", list);
    return;
  }
  const res = await invoke("forum", { method: "POST", path: "/api/launcher/visuals/configs", data: { configs: JSON.stringify(list) } });
  visuals.configs = Array.isArray(res?.configs) ? res.configs : list;
}
async function visKeepConfig(c) {
  const list = visAllConfigs().filter((x) => x.name.toLowerCase() !== c.name.toLowerCase());
  if (list.length >= 12) throw new Error("There are 12 configs already: delete one that you do not need");
  await visPushConfigs([c, ...list]);
}
// What the mode that is on has changed. A mode put on by an earlier launcher left no word of it: then
// its own list tells, and the game's usual values stand for the player's.
function visModeKept(p) {
  if (visuals.before[p.id]) return visuals.before[p.id];
  const b = (visuals.data?.boosters || []).find((x) => x.id === visuals.boost[p.id]);
  if (!b) return null;
  const put = visCleanOptions(b.options);
  let off = visSwitches().filter((sw) => (b.off || []).includes(sw.group) && visState(sw, p) === "off");
  // The game draws with one pack of shaders: of several nobody knows which it was.
  const shaders = off.filter((sw) => sw.mods.some(visShader));
  if (shaders.length > 1) off = off.filter((sw) => !shaders.includes(sw));
  return { was: Object.fromEntries(Object.keys(put).map((k) => [k, visOption(k).def])), put, off: off.map((sw) => sw.key), on: b.packs || [], pack: false };
}
// Takes back what the mode has changed, but for what the next one changes too: that stays remembered
// as it was before the first. A setting the player has moved since is left alone.
async function visModeBack(p, next = {}) {
  await visDisk(p, true).catch(() => []);
  const now = await visReadOptions(p, true);
  const kept = visModeKept(p);
  const wanted = visCleanOptions(next.options);
  const mode = { was: {}, put: wanted, off: [], on: [], pack: false };
  const back = {};
  const own = (k) => kept && k in kept.was && (now[k] === undefined || Number(now[k]) === Number(kept.put[k]) || now[k] === kept.put[k]);
  const again = (k) => k in wanted || (k in VIS_PARTS && "graphicsMode" in wanted);
  for (const k of Object.keys(kept?.was || {})) if (own(k) && !again(k)) back[k] = kept.was[k];
  for (const k of Object.keys(wanted)) mode.was[k] = own(k) ? kept.was[k] : now[k] ?? visOption(k).def;
  if (Object.keys(wanted).length) for (const k of Object.keys(VIS_PARTS)) if (now[k] !== undefined) mode.was[k] = own(k) ? kept.was[k] : now[k];
  const off = new Set(next.off || []);
  const failed = [];
  const returned = [];
  // Until all of it is back, the profile remembers both: a game that is open may stop this halfway.
  visuals.before[p.id] = { was: { ...kept?.was, ...mode.was }, put: { ...kept?.put }, off: kept?.off || [], on: kept?.on || [], pack: !!kept?.pack };
  visSave();
  await visWriteOptions(p, back);
  for (const key of kept?.off || []) {
    const sw = visSwitch(key);
    if (!sw || visState(sw, p) !== "off") continue;
    if (off.has(sw.group)) {
      mode.off.push(key);
      continue;
    }
    await visTurnOn(sw, p).then(
      () => returned.push(sw.title),
      () => {
        failed.push(sw.title);
        mode.off.push(key);
      },
    );
    await visDisk(p, true).catch(() => []);
  }
  for (const key of kept?.on || []) {
    const sw = visSwitch(key);
    if (!sw || visState(sw, p) !== "on") continue;
    if ((next.packs || []).includes(key)) mode.on.push(key);
    else await visTurnOff(sw, p).catch(() => failed.push(sw.title));
  }
  if (kept?.pack) {
    if (off.has("sky")) mode.pack = true;
    else
      await visPack(p).then(
        () => returned.push("Forum Visuals"),
        () => failed.push("Forum Visuals"),
      );
  }
  await visDisk(p, true).catch(() => []);
  return { mode, returned, failed };
}
// Applies a set to the profile. Configs are exact: modules missing from them are
// switched off. Presets and FPS modes only add.
async function visApplySet(set, p, exact, title) {
  const want = new Set(set.modules || []);
  for (const k of [...want]) {
    const sw = visSwitch(k);
    const dep = sw?.needs && visOwner(sw.needs);
    if (dep) want.add(dep.key);
  }
  const skipped = [];
  // A mode begins from what was before the one that is on now.
  const { mode, returned } = set.booster !== undefined && !exact ? await visModeBack(p, set) : { mode: null, returned: [] };
  if (mode) visuals.before[p.id] = mode;
  else if (exact) delete visuals.before[p.id];
  visSave();
  if (exact)
    for (const sw of visSwitches())
      if (!want.has(sw.key) && visState(sw, p) === "on") {
        showActivity(`${title}: switching off “${sw.title}”…`);
        await visTurnOff(sw, p).catch(() => skipped.push(sw.title));
      }
  // A mode for weak computers switches off whole groups and the Forum Visuals pack.
  const off = new Set(set.off || []);
  const dropped = [];
  if (off.size) {
    const lit = visSwitches().filter((sw) => visState(sw, p) === "on");
    for (const sw of lit)
      if (off.has(sw.group) && !want.has(sw.key) && visState(sw, p) === "on") {
        showActivity(`${title}: switching off “${sw.title}”…`);
        await visTurnOff(sw, p).catch(() => skipped.push(sw.title));
      }
    const disk = await visDisk(p, true).catch(() => []);
    // The shaders go dark together with Iris: what has gone is seen only afterwards.
    for (const sw of lit)
      if (visState(sw, p) !== "on") {
        dropped.push(sw.title);
        if (mode && !mode.off.includes(sw.key)) mode.off.push(sw.key);
      }
    visSave();
    if (off.has("sky") && disk.some((f) => f.folder === "resourcepacks" && f.file === "forum-visuals.zip" && f.selected)) {
      showActivity(`${title}: removing “Forum Visuals”…`);
      await invoke("apply_visuals", { profile: p.id, choice: "" }).then(
        () => {
          dropped.push("Forum Visuals");
          if (mode) mode.pack = true;
        },
        () => skipped.push("Forum Visuals"),
      );
    }
  }
  for (const k of set.modules || []) {
    const sw = visSwitch(k);
    if (!sw || visState(sw, p) === "on") continue;
    if (visReason(sw, p)) {
      skipped.push(sw.title);
      continue;
    }
    showActivity(`${title}: «${sw.title}»…`);
    if (mode && (set.packs || []).includes(k)) mode.on.push(k);
    await visTurnOn(sw, p).catch((err) => {
      skipped.push(sw.title);
      // Lost to a bad connection or to an open game: the launcher brings it later by itself.
      if (err?.again || err?.playing) stopped(visWaiting(sw, p), err, true);
    });
  }
  let lost = [];
  if (Object.keys(set.options || {}).length) {
    lost = await visWriteOptions(p, set.options);
    // One setting may stand for several in the file: the profile remembers what has come of it.
    if (mode) for (const k of Object.keys(mode.was)) mode.put[k] = visuals.opts[k] ?? mode.put[k];
    for (const k of Object.keys(set.options)) delete visuals.draft[k];
  }
  if (set.booster !== undefined) visuals.boost[p.id] = set.booster;
  if (set.sky && Object.values(set.sky).some(Boolean)) {
    visuals.choice = { day: "", dusk: "", night: "", menu: "", cross: "", ...set.sky };
    const locked = ["day", "dusk", "night", "menu"].map((k) => visTheme(visuals.choice[k])).filter((t) => t?.premium && !visuals.data.premium);
    if (locked.length) skipped.push(`Premium theme “${locked[0].title}”`);
    else await visPack(p);
  }
  visSave();
  await visDisk(p, true);
  const notes = [];
  if (returned.length) notes.push(`switched on again: ${returned.join(", ")}`);
  if (dropped.length) notes.push(`off: ${dropped.join(", ")}`);
  if (skipped.length) notes.push(`without: ${skipped.join(", ")}`);
  if (lost.includes("menuBackgroundBlurriness")) notes.push("menu blur will be set after the first launch");
  toast(`${title} is in the profile “${p.name}”${notes.length ? ` (${notes.join("; ")})` : ""}`);
}

/* ——— Helper ———
   Matches what the player types against module names, summaries and the words
   players use for them. It never offers cheats and says so. */
const VIS_CHEATS =
  /(аимбот|(^|[^а-я])аим|\baim|киллаур|kill ?aura|\besp\b|(^|[^а-я])есп([^а-я]|$)|wall ?hack|валл?хак|(^|[^а-я])вх([^а-я]|$)|x-?ray|икс-?рей|рентген|автоклик|auto ?click|кликер|(^|[^а-я])чит(ы|ов|ам|ами|ах|а|у|е|ерск[а-я]*)?([^а-я]|$)|cheat|\bfly\b|флай|спидхак|speed ?hack|\breach\b|scaffold|скаффолд|trigger ?bot|триггербот|no ?fall|антинокбек|anti ?knockback|velocity|велосити|автототем|auto ?totem)/i;
const VIS_INTENTS = [
  { re: /фпс|fps|лаг|тормоз|фриз|слаб|ноут|оптимиз|ускор|производит|подвис|тянет|греет|\blags?\b|laggy|slow|stutter|freez|weak|laptop|optimi[sz]|boost|perform|\bhot\b/i, cat: "fps", boost: true },
  { re: /памят|(^|[^а-я])озу([^а-я]|$)|оператив|\bram\b|swap|подкачк|гигабайт|memory|gigabyte|page ?file/i, cat: "fps", memory: true },
  { re: /шейдер|красив|графи|тени|отраж|вод[аыу]|реалист|лучи|shader|beaut|graphic|shadow|reflect|water|realis|\brays?\b/i, cat: "graphics", preset: "beauty" },
  { re: /неб[оа]|закат|рассвет|звёзд|звезд|облак|скайбокс|skybox|панорам|фон меню|\bsky\b|sunset|dawn|sunrise|\bstars?\b|cloud|panorama|menu background/i, cat: "sky" },
  { re: /прицел|crosshair|кроссхейр|\baim(ing)? dot\b/i, cat: "cross" },
  { re: /пвп|pvp|(^|[^а-я])бо[йи]|драк|урон|(^|[^а-я])хп([^а-я]|$)|здоров|таргет|target|fight|combat|battle|damage|health|\bhp\b/i, cat: "pvp", preset: "pvp" },
  { re: /карт|навигац|заблуд|координат|метк|путев|\bmaps?\b|minimap|navigat|\blost\b|coordinat|waypoint/i, cat: "nav", preset: "explorer" },
  { re: /звук|шаг|эхо|атмосфер|уют|птиц|дожд|погод|снег|sound|footstep|\bsteps?\b|echo|atmospher|cozy|\bbirds?\b|\brain\b|weather|\bsnow\b/i, cat: "atmo", preset: "cozy" },
  { re: /плащ|шляп|косметик|крыл|питом|образ|гардероб|\bcapes?\b|\bhats?\b|cosmetic|wings|\bpets?\b|outfit|wardrobe/i, cat: "effects", wardrobe: true },
  { re: /зум|приближ|бинокл|оптик|zoom|spyglass|binocular/i, cat: "comfort" },
  { re: /яркост|темн|поле зрения|\bfov\b|(^|[^а-я])фов|размыт|blur|качан|укачив|дальност|чанк|bright|\bdark\b|field of view|bobbing|motion sick|render distance|chunk/i, cat: "game" },
  { re: /конфиг|config|набор|пресет|сохран|поделит|preset|\bshare\b/i, cat: "configs" },
];
function visStems(text) {
  return String(text)
    .toLowerCase()
    .replace(/ё/g, "е")
    .split(/[^a-zа-я0-9]+/)
    .filter((w) => w.length >= 3)
    .map((w) => (w.length > 5 ? w.slice(0, w.length - 2) : w));
}
function visMatches(q) {
  const stems = visStems(q);
  if (!stems.length) return [];
  return visSwitches()
    .map((sw) => {
      const strong = `${sw.title} ${sw.keys}`.toLowerCase().replace(/ё/g, "е");
      const weak = sw.summary.toLowerCase().replace(/ё/g, "е");
      let score = 0;
      for (const st of stems) score += strong.includes(st) ? 3 : weak.includes(st) ? 1 : 0;
      return { sw, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.sw);
}

/* ——— Page ——— */
async function visualsView() {
  const seq = ++visuals.seq;
  $("#view").innerHTML = `<div class="page visuals"><div class="card-grid">${skeletons(4)}</div></div>`;
  try {
    visuals.data = await invoke("browse", { section: "visuals", query: {} });
  } catch (err) {
    if (seq !== visuals.seq || s.tab !== "visuals") return;
    $("#view").innerHTML = `<div class="page"><div class="empty panel">${art("compass")}<h3>The client center did not load</h3><p class="muted">${e(String(err?.message || err))}</p>${btn("retry", icon("refresh") + "Try again")}</div></div>`;
    return;
  }
  if (seq !== visuals.seq || s.tab !== "visuals") return;
  for (const [k, slot] of [["day", "day"], ["dusk", "dusk"], ["night", "night"]])
    if (visuals.choice[k] && visTheme(visuals.choice[k])?.slot !== slot) visuals.choice[k] = "";
  if (visuals.choice.menu && !visTheme(visuals.choice.menu)) visuals.choice.menu = "";
  if (!visCats().some((c) => c.id === visuals.cat)) visuals.cat = visCats()[0].id;
  visRender();
  await visRefresh(seq);
}
// The profile's files, its settings and the account's configs arrive after the
// first paint; any of them may be missing without breaking the page.
async function visRefresh(seq = visuals.seq) {
  const p = visProfile();
  if (p) await Promise.allSettled([visDisk(p, true), visReadOptions(p, true), visPullConfigs(), visClientInfo(p)]);
  else await visPullConfigs().catch(() => {});
  if (seq !== visuals.seq || s.tab !== "visuals") return;
  visRender();
}
async function visClientInfo(p) {
  try {
    visuals.client = await invoke("client_info", { profile: p.id });
  } catch (err) {
    visuals.client = { error: String(err?.message || err) };
  }
  visuals.clientFor = p.id;
}
function visCats() {
  const groups = visuals.data.groups?.length ? visuals.data.groups : VIS_GROUPS;
  const cats = [{ id: "forum", title: "Forum Client", icon: "sparkle", summary: "Our mod: HUD, menu, combat effects, emotes, Wardrobe, friends and voice right in the game." }];
  for (const g of groups) {
    if (g.id === "sky") {
      cats.push({ id: "sky", group: "sky", title: "Sky and menu", icon: "cloud", summary: "A sky for day, sunset and night, a background of the main menu and mods for sky, fog and particles." });
      cats.push({ id: "cross", title: "Crosshair", icon: "crosshair", summary: "Draw a crosshair cell by cell: it goes into the Forum Visuals pack together with the sky." });
    } else cats.push({ id: g.id, group: g.id, title: g.title, icon: g.icon || "sparkle", summary: g.summary || "" });
  }
  cats.push({ id: "game", title: "Game settings", icon: "sliders", summary: "Distance, graphics, field of view, brightness and camera effects, right into the settings file of the profile." });
  cats.push({ id: "configs", title: "Configs", icon: "save", summary: "Ready sets and your configs: save them, share them by a code, move them to another device." });
  return cats;
}
function visCount(cat, p) {
  if (cat.id === "forum" && p && visuals.clientFor === p.id && visuals.client?.fits && visuals.client.enabled) return `<span class="hub-count" aria-label="enabled">${icon("check")}</span>`;
  if (!cat.group || !p) return "";
  const on = visSwitches().filter((sw) => sw.group === cat.group && visState(sw, p) === "on").length;
  return on ? `<span class="hub-count" aria-label="on: ${on}">${on}</span>` : "";
}
function visRender() {
  // A switch may take its time, and the player goes on to another page meanwhile.
  if (s.tab !== "visuals") return;
  const p = visProfile();
  const c = visuals.choice;
  const hero = c.night || c.dusk || c.day || c.menu || "aurora";
  const cats = visCats();
  $("#view").innerHTML = `<div class="page visuals hub">
    <section class="hub-top panel">
      ${visPan(hero, "hub-sky")}
      <div class="hub-top-copy">
        <span class="eyebrow">${icon("sparkle")}Forum Client</span>
        <h2>Client center</h2>
        <p>Forum Client is our mod for Minecraft: HUD, a transparent menu, combat effects, the Wardrobe, friends and voice right in the game. Beside it are FPS boosts, shaders, the sky and interface from the catalog of the forum: they are switched on one by one or in sets, and configs are kept in your account.</p>
        <span class="hub-fair">${icon("shield")}Functions that some servers forbid are off and marked “may get you banned”</span>
      </div>
      <div class="hub-top-side">
        ${s.profiles.length ? `<label>Profile<select id="visual-profile">${profileOptions()}</select></label>${visGauge(p)}` : `<p class="muted">Modules, the sky and settings are installed in a game profile.</p>${btn("new", icon("plus") + "Create a profile", "primary")}`}
      </div>
    </section>
    <label class="hub-ask">${icon("search")}<input id="hub-ask" type="search" autocomplete="off" spellcheck="false" maxlength="80" placeholder="Helper: describe what you want, such as “more FPS”, “beautiful water”, “minimap”…" value="${e(visuals.q)}"></label>
    <div class="hub-body">
      <nav class="hub-nav" aria-label="Sections of the client">${cats
        .map((cat) => `<button type="button" data-hub-cat="${cat.id}" aria-current="${!visuals.q && visuals.cat === cat.id ? "page" : "false"}">${icon(cat.icon)}<span>${e(cat.title)}</span>${visCount(cat, p)}</button>`)
        .join("")}<button type="button" data-nav="wardrobe" class="hub-nav-link">${icon("shirt")}<span>Wardrobe and capes</span>${icon("arrow-right")}</button></nav>
      <div class="hub-main" id="hub-main">${visMain(p)}</div>
    </div>
  </div>`;
  visAfterPaint();
}
function visRenderMain() {
  const main = $("#hub-main");
  if (!main) return visRender();
  main.innerHTML = visMain(visProfile());
  $$(".hub-nav [data-hub-cat]").forEach((b) => b.setAttribute("aria-current", !visuals.q && b.dataset.hubCat === visuals.cat ? "page" : "false"));
  const gauge = $(".hub-gauge");
  if (gauge && visProfile()) gauge.outerHTML = visGauge(visProfile());
  visAfterPaint();
}
function visAfterPaint() {
  if ($(".fc-scene")) {
    dresser.stand({ wheel: false });
    dresser.load();
    dresser.fresh();
  }
  if ($("#cross-grid")) {
    visPaintPresets();
    visPaintCross();
  }
}
function visMain(p) {
  if (visuals.q.trim()) return visAnswer(p);
  const cat = visCats().find((c) => c.id === visuals.cat) || visCats()[0];
  const head = `<div class="hub-head"><h2>${icon(cat.icon)}${e(cat.title)}</h2>${cat.summary ? `<p class="muted">${e(cat.summary)}</p>` : ""}</div>`;
  if (!p && cat.id !== "configs")
    return `${head}<div class="empty panel">${art("grass")}<h3>No game profile</h3><p class="muted">Create a profile: modules, the sky and settings are installed in it.</p>${btn("new", icon("plus") + "Create a profile", "primary")}</div>`;
  if (cat.id === "forum") return head + visClientSection(p);
  if (cat.id === "cross") return head + visCrossSection(p);
  if (cat.id === "game") return head + visOptionsSection(p);
  if (cat.id === "configs") return head + visConfigsSection(p);
  const top = cat.id === "fps" ? visBoostSection(p) : cat.id === "sky" ? visSkySection(p) : "";
  const list = visSwitches().filter((sw) => sw.group === cat.group);
  const grid = list.length ? `<div class="hub-grid">${list.map((sw) => visCard(sw, p)).join("")}</div>` : `<p class="muted">Modules of this section will appear once they are published in the catalog.</p>`;
  return `${head}${top}${top && list.length ? `<div class="hub-head small"><h3>${icon("puzzle")}Modules of the section</h3></div>` : ""}${grid}`;
}
const VIS_CLIENT_FEATURES = [
  ["sliders", "Transparent menu", "The right Shift opens it over the world. Every function has its own settings, and the result is seen in a live preview."],
  ["layout", "HUD", "Target, minimap, armor, effects and timers. Parts of the screen are dragged, resized and recolored."],
  ["zap", "Combat and camera", "Damage in numbers, a mark on the target, color of a hit, a victory effect, position of hands and items."],
  ["globe", "World", "Your own time of day and weather, particles, block animation, zoom. Physics of blocks and mobs is switched on separately."],
  ["smile", "Look, emotes, graffiti", "The Wardrobe changes your character right on the server. The B key opens the wheel of emotes, N opens graffiti for walls. Players with Forum Client see them."],
  ["users", "Friends and voice", "A friend request with the H key, chats, the voice room of the launcher and joining a friend’s world from the menu of the game."],
];
function visClientSection(p) {
  const info = visuals.clientFor === p.id ? visuals.client : null;
  const features = `<div class="fc-features">${VIS_CLIENT_FEATURES.map(([ic, title, text]) => `<article class="fc-feature">${icon(ic)}<h4>${e(title)}</h4><p>${e(text)}</p></article>`).join("")}</div>`;
  const fair = `<p class="hub-fair">${icon("shield")}Radar, outlines of players, flight prediction and auto-help are off and marked “may get you banned”. Read the rules of the server before you switch them on.</p>`;
  let state;
  if (!info) state = `<p class="muted">Checking the profile…</p>`;
  else if (info.error) state = `<p class="hub-reason">Could not learn about Forum Client: ${e(info.error)}</p>`;
  else if (!info.fits)
    state = `<div class="fc-state"><div><h3>Forum Client works in ${e(info.minecraft)} Fabric profiles</h3><p class="muted">The profile “${e(p.name)}” is ${e(p.game)} · ${e(loaders[p.loader] || p.loader)}. Create a separate profile: the mod and Fabric API are installed by themselves at the first launch.</p></div>${btn("hub-client-new", icon("plus") + `Fabric ${e(info.minecraft)} profile`, "primary")}</div>`;
  else {
    const status = !info.enabled ? "Off in this profile" : info.installed ? `On · version ${e(info.version)}` : "Will be installed together with Fabric API when the game starts";
    state = `<div class="fc-state"><div><h3>${icon(info.enabled ? "check" : "minus")}${e(status)}</h3><p class="muted">${s.user ? "The forum account is connected: players with Forum Client will see your badge, look and Wardrobe items." : "Sign in to your forum account for others to see your badge and look. Without it the mod shows the looks of the others."}</p></div><button type="button" class="hub-toggle" role="switch" aria-checked="${info.enabled}" aria-label="Forum Client" data-hub-client="${info.enabled ? "off" : "on"}"><span></span></button></div>`;
  }
  // The player as the others see them: with everything worn, on the scene of the lobby.
  const scene = `<div class="fc-scene">${backdrop.html()}${dresser.html("Your character with everything it wears. Drag to turn")}${dresser.acts()}</div>`;
  return `<section class="fc-panel panel stack">${state}<div class="fc-show">${scene}${features}</div>${fair}</section>`;
}
function visLoadTag(load) {
  if (load <= -2) return `<span class="tag load fast">${icon("zap")}Many FPS</span>`;
  if (load < 0) return `<span class="tag load fast">${icon("zap")}+FPS</span>`;
  if (load === 0) return `<span class="tag load none">No load</span>`;
  if (load === 1) return `<span class="tag load light">Light</span>`;
  if (load === 2) return `<span class="tag load mid">Medium</span>`;
  return `<span class="tag load heavy">Heavy</span>`;
}
function visCard(sw, p) {
  const st = visState(sw, p);
  const reason = visReason(sw, p);
  const cover = safeImage(sw.cover);
  const on = st === "on";
  return `<article class="hub-switch is-${st}">
    <span class="module-cover">${cover ? `<img src="${cover}" alt="" loading="lazy" decoding="async">` : art(sw.key === VIS_NUIT ? "portal" : "anvil")}</span>
    <div class="hub-switch-copy">
      <h4>${e(sw.title)}</h4>
      <p>${e(sw.summary)}</p>
      <div class="hub-switch-meta">${visLoadTag(sw.load)}${st === "off" ? `<span class="tag">Disabled</span>` : ""}</div>
      ${sw.note ? `<small class="hub-note">${icon("info")}${e(sw.note)}</small>` : ""}
      ${reason ? `<small class="hub-reason">${e(reason)}</small>` : ""}
    </div>
    <button type="button" class="hub-toggle" role="switch" aria-checked="${on}" aria-label="${e(sw.title)}" data-hub-switch="${e(sw.key)}" ${!on && reason ? "disabled" : ""}><span></span></button>
  </article>`;
}

function visBoostSection(p) {
  const hw = visHardware();
  const boosters = visuals.data.boosters || [];
  if (!boosters.length) return "";
  const current = visuals.boost[p.id] || "";
  // A forum that does not offer the potato mode yet suggests the fastest it has.
  const rec = boosters.find((b) => b.id === hw.mode) || boosters.find((b) => b.id === "max") || boosters[0];
  const offName = (id) => VIS_OFF_NAMES[id] || ((visuals.data.groups || VIS_GROUPS).find((g) => g.id === id)?.title || id).toLowerCase();
  const facts = (b) => {
    const mods = (b.modules || []).map(visSwitch).filter(Boolean);
    const ready = mods.filter((sw) => visState(sw, p) === "on" || !visReason(sw, p)).length;
    const parts = [`${ready} of ${mods.length} ${visPlural(mods.length, "mod","mods","mods")} fit the profile`];
    const far = Number(b.options?.renderDistance);
    if (far) parts.push(`distance ${far} ${visPlural(far, "chunk","chunks","chunks")}`);
    const packs = (b.packs || []).map(visSwitch).filter(Boolean);
    if (packs.length) parts.push(packs.map((sw) => sw.title.toLowerCase()).join(", "));
    if (b.off?.length) parts.push(`without ${b.off.map(offName).join(", ")}`);
    return parts.join(" · ");
  };
  const card = (b, auto = false) => `<article class="hub-mode${current === b.id && !auto ? " is-on" : ""}${auto ? " is-auto" : ""}">
      <span class="hub-mode-title">${icon(auto ? "cpu" : "zap")}${auto ? "Auto" : e(b.title)}${auto ? `<small>→ ${e(b.title)}</small>` : ""}</span>
      <p>${auto ? "Will choose a mode for your device." : e(b.summary)}</p>
      <small class="muted">${e(facts(b))}</small>
      <button type="button" class="btn small${auto ? " primary" : ""}" data-hub-boost="${e(b.id)}">${current === b.id && !auto ? icon("check") + "Enabled" : icon("zap") + "Turn on"}</button>
    </article>`;
  const line = visHardwareLine(hw);
  return `<section class="hub-boost panel">
    <div class="hub-boost-head"><h3>${icon("gauge")}Booster</h3><p class="muted">${line ? `Your device: ${e(line)}. ` : ""}The modes install optimization mods and change the settings that cost the most frames.</p></div>
    <div class="hub-modes">${card(rec, true)}${boosters.map((b) => card(b)).join("")}</div>
    ${visSpeedSwitches()}
    <div class="actions">${btn("hub-boost-reset", icon("rotate-ccw") + (current ? "Bring back the graphics as they were before the mode" : "Bring back the usual graphics and distance"), "small ghost")}</div>
  </section>`;
}

// Short names of the groups a mode switches off, for its card.
const VIS_OFF_NAMES = { graphics: "shaders", sky: "the sky", atmo: "sounds of nature", effects: "effects" };
// What the launcher itself does when it starts the game, on each system.
const VIS_SPEED = [
  { k: "priority", os: ["windows"], icon: "zap", title: "Priority for the game", text: "The processor gives time to the game first and to background programs after it. Sound and voice chat do not suffer." },
  { k: "gpu", os: ["windows", "linux"], icon: "cpu", title: "Powerful graphics card", text: "On a laptop with two graphics cards the game runs on the discrete one, not on the integrated one." },
  { k: "smooth", os: ["windows", "macos", "linux"], icon: "sparkles", title: "No pauses for clearing memory", text: "Java clears memory on the go, and the game does not freeze. It needs 16 GB of memory and Minecraft 1.20.5 or newer. On 26.1 and newer it is usually on anyway." },
  {
    k: "picture",
    os: ["android"],
    icon: "image",
    title: "Sharpness of the picture",
    text: "The lower it is, the easier it is for the graphics chip and the less heat there is. “Auto” lowers it on phones with a 2K screen and when the phone gets hot.",
    choices: { 0: "Auto", 50: "50%", 75: "75%", 100: "100%" },
  },
  { k: "full", os: ["android"], icon: "zap", title: "More than 60 frames", text: "The screen runs at its full rate, up to the frame limit in the settings of the game. The phone gets hotter and its battery runs down faster." },
];
function visSpeedSwitches() {
  const choices = (x) =>
    `<div class="seg" role="group" aria-label="${x.title}">${Object.entries(x.choices)
      .map(([v, name]) => `<button type="button" data-hub-speed="${x.k}" data-value="${v}" aria-pressed="${visuals.speed[x.k] === Number(v)}">${name}</button>`)
      .join("")}</div>`;
  const toggle = (x) =>
    `<button type="button" class="hub-toggle" role="switch" aria-checked="${!!visuals.speed[x.k]}" aria-label="${x.title}" data-hub-speed="${x.k}"><span></span></button>`;
  const p = visProfile();
  const room = p
    ? `<div class="hub-speed-row"><span>${icon("memory")}<strong>Memory of the game</strong><small>How many gigabytes a modpack gets and where to take them from when RAM is short.</small></span><button type="button" class="btn small" data-mem="open" data-id="${e(p.id)}">Set up</button></div>`
    : "";
  return `<div class="hub-speed">${room}${VIS_SPEED.filter((x) => x.os.includes(s.os))
    .map((x) => `<div class="hub-speed-row"><span>${icon(x.icon)}<strong>${x.title}</strong><small>${x.text}</small>${x.choices ? choices(x) : ""}</span>${x.choices ? "" : toggle(x)}</div>`)
    .join("")}</div>`;
}
// What the play command passes on; each system takes its own.
const visSpeedFor = () => ({ priority: !!visuals.speed.priority, gpu: !!visuals.speed.gpu, smooth: !!visuals.speed.smooth, picture: Number(visuals.speed.picture) || 0, full: !!visuals.speed.full });

function visSkySection(p) {
  const d = visuals.data;
  return `<section class="hub-sky-panel panel stack">
    <div class="hub-apply"><p class="visual-note" id="visual-note" aria-live="polite">${visNote(p)}</p><div class="actions">${btn("visual-apply", icon("download") + "Apply to the profile", "primary")}${btn("visual-remove", icon("trash") + "Remove the pack")}</div></div>
    <div class="sky-slots">${VIS_SLOTS.map(
      (v) => `<div class="sky-slot"><h3>${icon(v.icon)}${v.title}<small>${v.hint}</small></h3><div class="theme-row">${visPlain(v.slot, "Usual sky", "As in the game")}${d.themes
        .filter((t) => t.slot === v.slot)
        .map((t) => visThemeCard(t, v.slot))
        .join("")}</div></div>`,
    ).join("")}
      <div class="sky-slot"><h3>${icon("layout")}Background of the main menu<small>The panorama behind the “Singleplayer” and “Multiplayer” buttons</small></h3><div class="theme-row">${visPlain("menu", "Usual panorama", "As in the game")}${d.themes.map((t) => visThemeCard(t, "menu")).join("")}</div></div>
    </div>
  </section>`;
}
function visCrossSection(p) {
  const list = VIS_CROSS_MODULES.map((k) => visSwitch(k)).filter(Boolean);
  return `<section class="panel stack">
    ${visCrossEditor()}
    <div class="hub-apply"><p class="visual-note" id="visual-note" aria-live="polite">${visNote(p)}</p><div class="actions">${btn("visual-apply", icon("download") + "Apply to the profile", "primary")}</div></div>
  </section>
  ${list.length ? `<div class="hub-head small"><h3>${icon("crosshair")}Crosshair in the game itself</h3></div><div class="hub-grid">${list.map((sw) => visCard(sw, p)).join("")}</div>` : ""}`;
}

function visOptionsSection(p) {
  if (visuals.optsFor !== p.id) return `<div class="panel hub-loading">${icon("refresh")}Reading the settings of the profile…</div>`;
  const changed = Object.keys(visuals.draft).length;
  const field = (o) => {
    const v = visOpt(o.k);
    const edited = visuals.draft[o.k] !== undefined ? " is-edited" : "";
    if (o.type === "bool") return `<label class="check hub-opt${edited}"><input type="checkbox" data-opt="${o.k}" ${v === "true" ? "checked" : ""}> ${e(o.t)}</label>`;
    if (o.type === "choice")
      return `<div class="hub-opt${edited}"><span class="hub-opt-name">${e(o.t)}</span><div class="seg" role="group" aria-label="${e(o.t)}">${o.choices
        .map(([c, name]) => `<button type="button" data-opt-choice="${o.k}" data-value="${c}" aria-pressed="${v === c}">${e(name)}</button>`)
        .join("")}</div></div>`;
    return `<label class="hub-opt${edited}"><span class="hub-opt-name">${e(o.t)}<b data-opt-out="${o.k}">${e(o.fmt(v))}</b></span><input type="range" data-opt="${o.k}" min="${o.min}" max="${o.max}" step="${o.step}" value="${e(v)}"></label>`;
  };
  return `<section class="hub-options panel stack">
    <div class="hub-opt-grid">${VIS_OPTIONS.filter((o) => o.type !== "bool").map(field).join("")}</div>
    <div class="hub-opt-checks">${VIS_OPTIONS.filter((o) => o.type === "bool").map(field).join("")}</div>
    <p class="muted hub-small">The launcher changes only these lines of the settings file of the profile, the rest stays as in the game. The changes work from the next launch; while the game is open, the settings are not touched.</p>
    <div class="actions"><button type="button" class="btn primary" data-action="hub-save-options" ${changed ? "" : "disabled"}>${icon("save")}Save to the profile</button>${changed ? btn("hub-drop-options", icon("rotate-ccw") + "Undo the changes", "ghost") : ""}</div>
  </section>`;
}

function visConfigsSection(p) {
  const presets = visuals.data.presets || [];
  const list = visAllConfigs();
  const presetCard = (x) => {
    const b = (visuals.data.boosters || []).find((v) => v.id === x.booster);
    const names = (x.modules || [])
      .map(visSwitch)
      .filter(Boolean)
      .map((sw) => sw.title);
    return `<article class="hub-preset panel">
      <h3>${icon(x.icon || "sparkle")}${e(x.title)}</h3>
      <p>${e(x.summary)}</p>
      <div class="hub-chips">${b ? `<span class="tag accent">${icon("zap")}${e(b.title)}</span>` : ""}${names.map((n) => `<span class="tag">${e(n)}</span>`).join("")}</div>
      <button type="button" class="btn small primary" data-hub-preset="${e(x.id)}" ${p ? "" : "disabled"}>${icon("download")}Add to the profile</button>
    </article>`;
  };
  const date = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  };
  const mine = list
    .map((c, i) => {
      const b = (visuals.data.boosters || []).find((v) => v.id === c.booster);
      const n = (c.modules || []).length;
      const meta = [`${n} ${visPlural(n, "module","modules","modules")}`];
      if (Object.keys(c.options || {}).length) meta.push("game settings");
      if (Object.values(c.sky || {}).some(Boolean)) meta.push("sky and crosshair");
      if (b) meta.push(`mode “${b.title}”`);
      if (date(c.saved)) meta.push(date(c.saved));
      return `<article class="hub-config">
        <span class="hub-config-icon">${icon("save")}</span>
        <div class="hub-config-copy"><strong>${e(c.name)}</strong><small>${e(meta.join(" · "))}</small></div>
        <div class="actions">
          <button type="button" class="btn small primary" data-hub-config="apply" data-index="${i}" ${p ? "" : "disabled"}>${icon("download")}Apply</button>
          <button type="button" class="btn small" data-hub-config="share" data-index="${i}">${icon("share")}Code</button>
          <button type="button" class="btn small ghost" data-hub-config="delete" data-index="${i}" aria-label="Delete “${e(c.name)}”">${icon("trash")}</button>
        </div>
      </article>`;
    })
    .join("");
  return `<div class="hub-sub"><h3>${icon("sparkles")}Ready sets</h3><p class="muted">They add their own modules and settings, the rest of the profile does not change.</p></div>
  <div class="hub-presets">${presets.map(presetCard).join("")}</div>
  <div class="hub-sub"><h3>${icon("save")}My configs</h3><p class="muted">${s.user ? "Kept in your forum account and available on every device where you are signed in." : "Kept on this device. Sign in to your forum account to have them on all devices."} A config switches on exactly its own modules and switches off the other modules of the center.</p></div>
  <form class="hub-config-new panel" id="hub-config-form"><input id="hub-config-name" maxlength="40" required placeholder="A name, such as “PvP on the laptop”" aria-label="Name of the config"><button type="submit" class="btn primary" ${p ? "" : "disabled"}>${icon("save")}Save the profile as a config</button></form>
  <div class="hub-config-list">${mine || `<p class="muted">Nothing yet. Set up modules and save them, or paste a friend’s code below.</p>`}</div>
  <form class="hub-config-new panel" id="hub-import-form"><input id="hub-import-code" required spellcheck="false" autocomplete="off" placeholder="Config code: FC1-…" aria-label="Config code"><button type="submit" class="btn">${icon("plus")}Add by a code</button></form>`;
}

function visAnswer(p) {
  const q = visuals.q.trim();
  const parts = [];
  if (VIS_CHEATS.test(q))
    parts.push(`<div class="hub-warn panel">${icon("shield")}<div><strong>There are no cheats here</strong><p>There will be no aim, seeing through walls, autoclicker or flight in the client center. Forum Client itself has functions that not every server allows: outlines of players in sight, radar, quick change of items. They are off and marked “may get you banned”. Modules on the topic are below.</p></div></div>`);
  const cats = visCats();
  const actions = [];
  for (const it of VIS_INTENTS.filter((x) => x.re.test(q))) {
    if (it.boost && p && (visuals.data.boosters || []).length) {
      const b = visuals.data.boosters.find((x) => x.id === visHardware().mode) || visuals.data.boosters[0];
      actions.push(`<article class="hub-suggest">${icon("zap")}<div><strong>Mode “${e(b.title)}”</strong><small>${e(b.summary)}</small></div><button type="button" class="btn small primary" data-hub-boost="${e(b.id)}">Turn on</button></article>`);
    }
    if (it.memory && p)
      actions.push(`<article class="hub-suggest">${icon("memory")}<div><strong>Memory of the game</strong><small>Give the modpack more or take what it lacks from the disk</small></div><button type="button" class="btn small primary" data-mem="open" data-id="${e(p.id)}">Set up</button></article>`);
    const preset = it.preset && (visuals.data.presets || []).find((x) => x.id === it.preset);
    if (preset && p)
      actions.push(`<article class="hub-suggest">${icon(preset.icon || "sparkle")}<div><strong>Set “${e(preset.title)}”</strong><small>${e(preset.summary)}</small></div><button type="button" class="btn small primary" data-hub-preset="${e(preset.id)}">Add</button></article>`);
    if (it.wardrobe)
      actions.push(`<article class="hub-suggest">${icon("shirt")}<div><strong>Wardrobe</strong><small>Capes, hats and skins of the forum are seen by other players with the launcher.</small></div><button type="button" class="btn small" data-nav="wardrobe">Open</button></article>`);
    const cat = cats.find((c) => c.id === it.cat);
    if (cat)
      actions.push(`<article class="hub-suggest">${icon(cat.icon)}<div><strong>${e(cat.title)}</strong><small>${e(cat.summary || "Section of the client center")}</small></div><button type="button" class="btn small" data-hub-cat="${cat.id}">Open the section</button></article>`);
  }
  const found = visMatches(q);
  if (actions.length) parts.push(`<div class="hub-suggests">${[...new Set(actions)].slice(0, 4).join("")}</div>`);
  if (found.length) parts.push(`<div class="hub-head small"><h3>${icon("search")}Fitting modules</h3></div><div class="hub-grid">${found.map((sw) => visCard(sw, p)).join("")}</div>`);
  if (!actions.length && !found.length)
    parts.push(`<div class="empty panel">${art("compass")}<h3>Nothing found</h3><p class="muted">Try other words: “shadows”, “sound of steps”, “ping”, “minimap”, “more FPS”.</p></div>`);
  return `<div class="hub-head"><h2>${icon("sparkles")}Helper</h2><p class="muted">Picks by a description among modules, sets and sections of the center.</p></div>${parts.join("")}`;
}

function visNote(p) {
  const c = visuals.choice;
  const parts = [];
  if (!p) return "No profile is chosen.";
  if (c.day || c.dusk || c.night) {
    const nuit = visSwitch(VIS_NUIT);
    parts.push(
      visSkyReady(p)
        ? nuit && visState(nuit, p) === "on"
          ? "The Nuit sky mod is in the profile already."
          : s.user
          ? "The launcher will install the Nuit mod for the sky."
          : "The sky needs the Nuit mod: sign in to your forum account and the launcher will install it by itself."
        : `The sky works in Fabric, Quilt and NeoForge profiles on ${visuals.data.sky_games.join(", ")}. In “${p.name}” the menu background and the crosshair will work.`,
    );
  }
  if (!visQuery()) parts.push("Nothing is chosen yet: choose a theme or draw a crosshair.");
  return e(parts.join(" ") || "Ready to install. The pack will take a few megabytes.");
}

function visThemeCard(t, slot) {
  const locked = t.premium && !visuals.data.premium;
  const picked = visuals.choice[slot] === t.id;
  return `<button type="button" class="theme-card" data-visual-theme="${slot}:${e(t.id)}" aria-pressed="${picked}">${visPan(t.id)}<span class="theme-copy"><strong>${e(t.title)}</strong><small>${e(t.summary)}</small></span>${
    t.premium ? `<span class="tag gold theme-badge">${icon(locked ? "lock" : "crown")}Premium</span>` : ""
  }${picked ? `<span class="theme-check">${icon("check")}</span>` : ""}</button>`;
}
function visPlain(slot, title, summary) {
  const picked = !visuals.choice[slot];
  return `<button type="button" class="theme-card plain" data-visual-theme="${slot}:" aria-pressed="${picked}">${visPan("", "", slot)}<span class="theme-copy"><strong>${title}</strong><small>${summary}</small></span>${picked ? `<span class="theme-check">${icon("check")}</span>` : ""}</button>`;
}

function visCrossEditor() {
  const bits = visBits();
  const stage = visuals.choice.day || visuals.choice.night || "pastel";
  const cells = bits
    .map(
      (on, i) =>
        `<button type="button" class="cross-cell" data-cell="${i}" aria-pressed="${on}" tabindex="${i === visuals.cursor ? 0 : -1}" aria-label="Cell ${(i % VIS_SIDE) + 1}, ${Math.floor(i / VIS_SIDE) + 1}"></button>`,
    )
    .join("");
  return `<div class="cross-editor">
    <div class="cross-grid" id="cross-grid" role="group" aria-label="A crosshair of 15 by 15 cells. The arrows move the cursor, space changes a cell.">${cells}</div>
    <div class="cross-side stack">
      <div class="cross-stage">${visPan(stage)}<canvas id="cross-canvas" width="${VIS_SIDE}" height="${VIS_SIDE}" aria-hidden="true"></canvas><span class="cross-caption">${visuals.choice.cross ? "Your crosshair" : "The usual crosshair of the game"}</span></div>
      <div class="cross-presets">${visuals.data.crosshairs
        .map((x) => `<button type="button" class="cross-preset" data-cross-preset="${e(x.id)}" title="${e(x.title)}" aria-label="${e(x.title)}"><canvas width="${VIS_SIDE}" height="${VIS_SIDE}" data-bits="${e(x.bits)}"></canvas></button>`)
        .join("")}</div>
      <label class="check"><input type="checkbox" id="cross-mirror" ${visuals.mirror ? "checked" : ""}> Draw mirrored on four sides</label>
      <p class="muted hub-small">In the game white pixels invert the color under them, as the usual crosshair does, so it is seen on any background.</p>
      <div class="actions">${btn("cross-clear", icon("rotate-ccw") + "The usual crosshair", "small")}</div>
    </div>
  </div>`;
}
function visPaintPresets() {
  $$(".cross-preset canvas").forEach((cv) => visDraw(cv, visBits(cv.dataset.bits)));
  visMarkPreset();
}
function visMarkPreset() {
  $$(".cross-preset").forEach((b) => b.setAttribute("aria-pressed", String(b.querySelector("canvas").dataset.bits === visuals.choice.cross)));
}
function visPaintCross() {
  const cv = $("#cross-canvas");
  if (!cv) return;
  const fallback = visuals.data.crosshairs[0]?.bits;
  visDraw(cv, visBits(visuals.choice.cross || fallback));
  cv.classList.toggle("default", !visuals.choice.cross);
  visMarkPreset();
  const caption = $(".cross-caption");
  if (caption) caption.textContent = visuals.choice.cross ? "Your crosshair" : "The usual crosshair of the game";
  const note = $("#visual-note");
  if (note) note.innerHTML = visNote(visProfile());
}
function visSetCells(cells, on) {
  const bits = visBits();
  for (const i of cells) bits[i] = on;
  visuals.choice.cross = visCode(bits);
  for (const i of cells) $(`.cross-cell[data-cell="${i}"]`)?.setAttribute("aria-pressed", String(on));
  visPaintCross();
  visSave();
}
// Cells on the straight line between two cells, so a fast stroke leaves no gaps.
function visLine(a, b) {
  let x0 = a % VIS_SIDE,
    y0 = Math.floor(a / VIS_SIDE);
  const x1 = b % VIS_SIDE,
    y1 = Math.floor(b / VIS_SIDE);
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  const out = [];
  for (let err = dx + dy; ; ) {
    out.push(y0 * VIS_SIDE + x0);
    if (x0 === x1 && y0 === y1) return out;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}
function visMirrored(i) {
  const x = i % VIS_SIDE,
    y = Math.floor(i / VIS_SIDE),
    m = VIS_SIDE - 1;
  if (!visuals.mirror) return [i];
  return [...new Set([y * VIS_SIDE + x, y * VIS_SIDE + m - x, (m - y) * VIS_SIDE + x, (m - y) * VIS_SIDE + m - x])];
}

// Builds Forum Visuals for the profile and lists it above the other packs; the
// sky also needs the Nuit mod, which comes along when the profile can run it.
async function visPack(p) {
  showActivity("Putting “Forum Visuals” together…");
  const name = await invoke("apply_visuals", { profile: p.id, choice: visQuery() });
  const c = visuals.choice;
  const nuit = visSwitch(VIS_NUIT);
  let sky = "";
  if ((c.day || c.dusk || c.night) && nuit && visSkyReady(p) && s.user && visState(nuit, p) !== "on") {
    await visTurnOn(nuit, p);
    sky = " and the sky mod";
  }
  return { name, sky };
}
async function visApply() {
  const p = visProfile();
  if (!p) return;
  if (!visQuery()) {
    toast("Choose a sky, a menu background or draw a crosshair", true);
    return;
  }
  const c = visuals.choice;
  const locked = [c.day, c.dusk, c.night, c.menu].map(visTheme).filter((t) => t?.premium && !visuals.data.premium);
  if (locked.length) {
    visPremium(locked[0]);
    return;
  }
  await job(async () => {
    const { name, sky } = await visPack(p);
    await visDisk(p, true).catch(() => {});
    toast(`Visuals${sky} are on in the profile “${name}”`);
  });
  visRender();
}
async function visRemove() {
  const p = visProfile();
  if (!p) return;
  await job(async () => {
    const name = await invoke("apply_visuals", { profile: p.id, choice: "" });
    toast(`“Forum Visuals” is removed from the profile “${name}”. The sky mod is switched off in the list of modules.`);
  });
}
function visPremium(t) {
  dialog(
    "Premium theme",
    `<div class="stack">${visPan(t.id, "dialog-sky")}<p><strong>${e(t.title)}</strong> is part of Premium. It is a one-time purchase on the forum: all files of the premium section and premium themes of the visuals, without a subscription or automatic charges.</p><div class="actions">${btn("visual-premium", icon("crown") + "Open Premium on the forum", "primary")}${btn("close", "Choose another theme")}</div></div>`,
  );
}
function visShare(c) {
  dialog(
    `Code of the config “${c.name}”`,
    `<div class="stack"><p class="muted">Send the code to a friend: they paste it in “Visuals → Configs”. The code holds only a list of modules and settings, no account and no files.</p><textarea id="hub-code" readonly rows="4" spellcheck="false">${e(visEncode(c))}</textarea><div class="actions">${btn("hub-copy-code", icon("copy") + "Copy", "primary")}${btn("close", "Done")}</div></div>`,
  );
}

document.addEventListener("click", async (ev) => {
  if (s.tab !== "visuals" && !ev.target.closest("#dialog")) return;
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.hubCat) {
    visuals.cat = b.dataset.hubCat;
    visuals.q = "";
    const ask = $("#hub-ask");
    if (ask) ask.value = "";
    visSave();
    visRenderMain();
    if (visuals.cat === "game" && visuals.optsFor !== visProfile()?.id) visRefresh();
    return;
  }
  if (b.dataset.hubSwitch) {
    await visToggle(b.dataset.hubSwitch);
    return;
  }
  if (b.dataset.hubClient) {
    const p = visProfile();
    if (!p) return;
    const on = b.dataset.hubClient === "on";
    await job(async () => {
      showActivity(on ? "Installing Forum Client and Fabric API…" : "Removing Forum Client from the profile…");
      await invoke("set_client", { profile: p.id, on });
      await visClientInfo(p);
      visuals.disk = null;
      toast(on ? `Forum Client is on in the profile “${p.name}”. ${clientKeys()}` : `Forum Client is removed from the profile “${p.name}”`);
    });
    visRender();
    return;
  }
  if (b.dataset.hubSpeed) {
    const k = b.dataset.hubSpeed,
      x = VIS_SPEED.find((v) => v.k === k);
    if (!x) return;
    visuals.speed[k] = x.choices ? Number(b.dataset.value) : !visuals.speed[k];
    visSave();
    if (x.choices) for (const c of b.parentElement.children) c.setAttribute("aria-pressed", String(c === b));
    else b.setAttribute("aria-checked", String(visuals.speed[k]));
    toast(`“${x.title}” ${x.choices ? "will change" : visuals.speed[k] ? "will be on" : "will be off"} from the next launch of the game`);
    return;
  }
  if (b.dataset.hubBoost) {
    const p = visProfile(),
      x = (visuals.data.boosters || []).find((v) => v.id === b.dataset.hubBoost);
    if (!p || !x) return;
    await job(() => visApplySet({ modules: [...(x.modules || []), ...(x.packs || [])], packs: x.packs, options: x.options, booster: x.id, off: x.off }, p, false, `Mode “${x.title}”`));
    visRender();
    return;
  }
  if (b.dataset.hubPreset) {
    const p = visProfile(),
      x = (visuals.data.presets || []).find((v) => v.id === b.dataset.hubPreset);
    if (!p || !x) return;
    const boost = (visuals.data.boosters || []).find((v) => v.id === x.booster);
    const set = { modules: [...new Set([...(boost?.modules || []), ...(boost?.packs || []), ...(x.modules || [])])], packs: boost?.packs, options: { ...(boost?.options || {}), ...(x.options || {}) }, off: boost?.off };
    if (boost) set.booster = boost.id;
    await job(() => visApplySet(set, p, false, `Set “${x.title}”`));
    visRender();
    return;
  }
  if (b.dataset.hubConfig) {
    const c = visAllConfigs()[Number(b.dataset.index)];
    if (!c) return;
    const p = visProfile();
    if (b.dataset.hubConfig === "apply" && p) {
      await job(() => visApplySet(c, p, true, `Config “${c.name}”`));
      visRender();
    } else if (b.dataset.hubConfig === "share") visShare(c);
    else if (b.dataset.hubConfig === "delete") {
      visuals.pendingDelete = c.name;
      dialog("Delete the config?", `<div class="stack"><p>The config “${e(c.name)}” will vanish${s.user ? " from all devices" : ""}. Mods and settings in profiles stay.</p><div class="actions">${btn("hub-delete-config", icon("trash") + "Delete", "danger")}${btn("close", "Keep")}</div></div>`);
    }
    return;
  }
  if (b.dataset.optChoice) {
    visuals.draft[b.dataset.optChoice] = b.dataset.value;
    visRenderMain();
    return;
  }
  if (b.dataset.visualTheme !== undefined) {
    const [slot, id] = b.dataset.visualTheme.split(":");
    const t = visTheme(id);
    if (t?.premium && !visuals.data.premium) {
      visPremium(t);
      return;
    }
    visuals.choice[slot] = id;
    visSave();
    visRenderMain();
    return;
  }
  if (b.dataset.crossPreset) {
    const x = visuals.data.crosshairs.find((v) => v.id === b.dataset.crossPreset);
    visuals.choice.cross = x?.bits || "";
    visSave();
    visBits().forEach((on, i) => $(`.cross-cell[data-cell="${i}"]`)?.setAttribute("aria-pressed", String(on)));
    visPaintCross();
    return;
  }
  const p = visProfile();
  switch (b.dataset.action) {
    case "visual-apply":
      await visApply();
      break;
    case "visual-remove":
      await visRemove();
      break;
    case "visual-premium":
      close();
      await openSite("/en/shop/");
      break;
    case "cross-clear":
      visuals.choice.cross = "";
      visSave();
      visBits().forEach((on, i) => $(`.cross-cell[data-cell="${i}"]`)?.setAttribute("aria-pressed", String(on)));
      visPaintCross();
      break;
    case "hub-save-options":
      if (!p) return;
      await job(async () => {
        const lost = await visWriteOptions(p, visuals.draft);
        visuals.draft = {};
        toast(lost.includes("menuBackgroundBlurriness") ? "The settings are saved. Menu blur will be set after the first launch of the profile." : `The settings are saved in the profile “${p.name}”`);
      });
      visRender();
      break;
    case "hub-drop-options":
      visuals.draft = {};
      visRenderMain();
      break;
    case "hub-client-new": {
      const mc = visuals.client?.minecraft;
      if (!mc) return;
      await job(async () => {
        showActivity(`Creating a Fabric ${mc} profile…`);
        const made = await invoke("create_profile", { name: `Forum Client ${mc}`, game: mc, loader: "fabric" });
        await profiles();
        setActive(made.id);
        await visClientInfo(made);
        toast(`The profile “${made.name}” is created. Forum Client will be installed at the first launch.`);
      });
      visRender();
      return;
    }
    case "hub-boost-reset":
      if (!p) return;
      await job(async () => {
        if (visModeKept(p)) {
          const { mode, returned, failed } = await visModeBack(p);
          if (failed.length) visuals.before[p.id] = mode;
          else delete visuals.before[p.id];
          visuals.boost[p.id] = "";
          visuals.draft = {};
          visSave();
          const notes = [];
          if (returned.length) notes.push(`switched on again: ${returned.join(", ")}`);
          if (failed.length) notes.push(`could not bring back: ${failed.join(", ")}`);
          toast(`The graphics are as they were before the mode${notes.length ? ` (${notes.join("; ")})` : ""}. The speed mods stay.`, failed.length > 0);
          return;
        }
        await visWriteOptions(p, Object.fromEntries(VIS_BOOST_KEYS.map((k) => [k, visOption(k).def])));
        // Textures the modes made smaller go back to the game's own.
        const packs = new Set((visuals.data.boosters || []).flatMap((b) => b.packs || []));
        for (const sw of visSwitches()) if (packs.has(sw.key) && visState(sw, p) === "on") await visTurnOff(sw, p);
        await visDisk(p, true).catch(() => {});
        visSave();
        toast("Graphics, distance and textures are back to the usual values of the game. The optimization mods stay.");
      });
      visRender();
      break;
    case "hub-copy-code": {
      const area = $("#hub-code");
      if (!area) return;
      try {
        await navigator.clipboard.writeText(area.value);
      } catch {
        area.select();
        document.execCommand("copy");
      }
      toast("Code copied");
      break;
    }
    case "hub-delete-config": {
      const name = visuals.pendingDelete;
      close();
      await job(async () => {
        await visPushConfigs(visAllConfigs().filter((x) => x.name !== name));
        toast(`The config “${name}” is deleted`);
      });
      visRender();
      break;
    }
  }
});
document.addEventListener("submit", async (ev) => {
  if (s.tab !== "visuals") return;
  if (ev.target.id === "hub-config-form") {
    ev.preventDefault();
    const p = visProfile();
    const name = $("#hub-config-name")
      .value.replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, 40);
    if (!p || !name) return;
    await job(async () => {
      if (visuals.optsFor !== p.id) await visReadOptions(p, true).catch(() => {});
      await visKeepConfig(visSnapshot(p, name));
      toast(`The config “${name}” is saved${s.user ? " in your account" : ""}`);
    });
    visRender();
  } else if (ev.target.id === "hub-import-form") {
    ev.preventDefault();
    await job(async () => {
      const c = visDecode($("#hub-import-code").value);
      await visKeepConfig(c);
      toast(`The config “${c.name}” is added: ${c.modules.length} ${visPlural(c.modules.length, "module","modules","modules")}`);
    });
    visRender();
  }
});
let visAskTimer = 0;
document.addEventListener("input", (ev) => {
  if (s.tab !== "visuals") return;
  if (ev.target.id === "hub-ask") {
    clearTimeout(visAskTimer);
    visAskTimer = setTimeout(() => {
      visuals.q = ev.target.value.slice(0, 80);
      visRenderMain();
    }, 160);
    return;
  }
  const k = ev.target.dataset?.opt;
  if (k && ev.target.type === "range") {
    visuals.draft[k] = ev.target.value;
    const out = $(`[data-opt-out="${k}"]`);
    if (out) out.textContent = visOption(k).fmt(ev.target.value);
    ev.target.closest(".hub-opt")?.classList.add("is-edited");
    const save = $('[data-action="hub-save-options"]');
    if (save) save.disabled = false;
  }
});
document.addEventListener("change", (ev) => {
  if (s.tab !== "visuals") return;
  if (ev.target.id === "visual-profile") {
    setActive(ev.target.value);
    visuals.draft = {};
    visuals.disk = visuals.opts = null;
    visuals.diskFor = visuals.optsFor = "";
    visRender();
    visRefresh();
  } else if (ev.target.id === "cross-mirror") {
    visuals.mirror = ev.target.checked;
    store("visual-mirror", visuals.mirror);
  } else if (ev.target.dataset?.opt && ev.target.type === "checkbox") {
    visuals.draft[ev.target.dataset.opt] = String(ev.target.checked);
    visRenderMain();
  } else if (ev.target.dataset?.opt && ev.target.type === "range") {
    visRenderMain();
  }
});
// Pressing a cell picks the colour for the whole stroke; dragging paints with it.
document.addEventListener("pointerdown", (ev) => {
  const cell = ev.target.closest?.(".cross-cell");
  if (!cell || ev.button !== 0) return;
  ev.preventDefault();
  const i = Number(cell.dataset.cell);
  visuals.paint = !visBits()[i];
  visuals.cursor = i;
  visSetCells(visMirrored(i), visuals.paint);
  cell.closest(".cross-grid")?.setPointerCapture?.(ev.pointerId);
});
document.addEventListener("pointermove", (ev) => {
  if (visuals.paint === null) return;
  const cell = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".cross-cell");
  if (!cell) return;
  const i = Number(cell.dataset.cell);
  if (i === visuals.cursor) return;
  visSetCells([...new Set(visLine(visuals.cursor, i).flatMap(visMirrored))], visuals.paint);
  visuals.cursor = i;
});
for (const end of ["pointerup", "pointercancel"]) document.addEventListener(end, () => (visuals.paint = null));
// Cells are one tab stop: arrows move the cursor, Space or Enter flips the cell.
document.addEventListener("keydown", (ev) => {
  const cell = ev.target.closest?.(".cross-cell");
  if (!cell) return;
  const i = Number(cell.dataset.cell);
  if (ev.key === " " || ev.key === "Enter") {
    ev.preventDefault();
    visSetCells(visMirrored(i), !visBits()[i]);
    return;
  }
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -VIS_SIDE, ArrowDown: VIS_SIDE }[ev.key];
  if (step === undefined) return;
  ev.preventDefault();
  const next = i + step;
  if (next < 0 || next >= VIS_SIDE * VIS_SIDE || (Math.abs(step) === 1 && Math.floor(next / VIS_SIDE) !== Math.floor(i / VIS_SIDE))) return;
  cell.tabIndex = -1;
  const target = $(`.cross-cell[data-cell="${next}"]`);
  target.tabIndex = 0;
  target.focus();
  visuals.cursor = next;
});
