// Made of ../memory.js by "go run ./cmd/words launcher": change that file, not this one.
/* The memory of a game. One panel serves the profile, a game that fell for want of memory and a
   computer with no room for a second one. A change is kept at once and counts from the next start;
   the bar shows what that start would really get. */
const memory = (() => {
  const gb = (mb) => `${(mb / 1024).toLocaleString("en-GB", { maximumFractionDigits: 1 })} GB`;
  const state = (id) => invoke("memory_state", { profile: id });
  const keep = (id, change) => invoke("memory_set", { profile: id, heap: null, auto: false, disk: null, ...change });
  const phone = () => s.os === "android";
  const button = (act, id, label, cls = "", value = "") => `<button type="button" class="btn small ${cls}" data-mem="${act}" data-id="${e(id)}"${value === "" ? "" : ` data-value="${e(value)}"`}>${label}</button>`;
  const row = (title, text, side) => `<div class="space-row mem-row"><div class="space-text"><strong>${title}</strong><small>${text}</small></div><div class="space-actions">${side}</div></div>`;
  // Whether the disk can hold the memory of this profile, and the player has not said no.
  const disk = (m) => !!m.disk && !m.disk.hinder && m.disk.way !== "never";
  const given = (m) => m.heap ?? m.auto;
  // What the next start gets: where other programs have left little, less than the profile's own.
  const gets = (m, heap) => (m.heap == null && heap === m.auto && !m.start.disk ? m.start.heap : heap);

  // What the system holds already, the game and what stays.
  function bar(m, heap) {
    const busy = m.total - m.free;
    // Past what is free a game either takes the rest from the disk or has too little.
    const lent = m.start.disk || (heap > (m.total * 3) / 4 && disk(m));
    const real = gets(m, heap);
    const here = Math.min(real, m.free);
    const parts = [
      ["rest", phone() ? "System and apps" : "System and programs", busy],
      [lent ? "disk" : "profiles", lent ? "The game, memory from the disk" : "Game", lent ? heap : here],
      ["short", phone() ? "Will crowd out apps" : "Will crowd out programs", lent ? 0 : real - here],
      ["free", "Free", m.free - here],
    ].filter((x) => x[2] > 0);
    return `<div class="space-bar" aria-hidden="true">${parts.map(([k, , v]) => `<span class="space-seg ${k}" data-css="flex-grow:${v}"></span>`).join("")}</div>
      <div class="space-legend">${parts.map(([k, label, v]) => `<span><i class="space-dot ${k}"></i>${label} · ${gb(v)}</span>`).join("")}</div>`;
  }
  function note(m, heap) {
    const lent = m.start.disk || disk(m);
    if (heap > m.safe && !lent)
      return ["warn", `It is not worth giving more than ${gb(m.safe)}: ${phone() ? "Android will close the game when no memory is left for other apps" : "too little will be left for the system and other programs, and everything will begin to lag"}.`];
    if (gets(m, heap) < heap)
      return ["warn", `${gb(m.free)} is free, so the game will get ${gb(gets(m, heap))} instead of ${gb(heap)}. Close the browser and other programs, and it will have more memory.`];
    if (m.past?.tight) return ["warn", `Last time the game was short of room: it took ${gb(m.past.used)}.`];
    const about = m.mods ? `Modpacks of ${plural(m.mods, ["mod","mods","mods"])} usually need ${gb(m.need)}` : `${gb(m.need)} is enough for a game without mods`;
    const least = m.auto < m.need ? `, but only ${gb(m.auto)} can be given here without harm to the system` : "";
    return [heap < m.need * 0.6 ? "warn" : "", `${about}${least}.${m.past ? ` Last time the game took ${gb(m.past.used)}.` : ""}`];
  }
  function diskRow(m, id) {
    const d = m.disk;
    const text =
      d.hinder === "java"
        ? "Not for this version: up to Minecraft 1.17 the game runs on an old Java."
        : d.hinder === "room"
          ? `${gb(given(m) + 2048)} of free disk space is needed, there is ${gb(d.free)} now.`
          : `The game keeps its memory in a file on the disk, and Windows does not refuse it when RAM is short.${d.way === "auto" ? (m.start.disk ? " It is needed now, so it is on." : " Will switch on by itself when needed.") : ""}${d.slow ? " The disk here is a hard drive, so the game will lag: it is better to enlarge the page file." : ""}`;
    const ways = { auto: "Auto", always: "Always", never: "Never" };
    const seg = Object.entries(ways)
      .map(([way, label]) => `<button type="button" data-mem="disk" data-id="${e(id)}" data-value="${way}" aria-pressed="${d.way === way}"${d.hinder === "java" ? " disabled" : ""}>${label}</button>`)
      .join("");
    return row("Memory from the disk", text, `<div class="seg" role="group" aria-label="Memory from the disk">${seg}</div>`);
  }
  function pageText(g) {
    if (g.kind === "off") return "Switched off. When RAM runs out, Windows closes the game.";
    if (g.kind === "fixed") return `Limited to ${gb(g.most)}. When it is full, Windows will refuse the game memory.`;
    const low = g.most - g.now < 4096 && g.free < 12288;
    return `Now it is ${gb(g.now)}; when memory is short, Windows will enlarge it by itself to ${gb(g.most)}.${low ? ` On the disk ${e(g.disk)}: ${gb(g.free)} is free, so free up some space to let the file grow.` : ""}`;
  }
  const pageRow = (m, id) =>
    row(
      "Windows page file",
      pageText(m.page) + (m.page.offer ? " Windows will ask for administrator permission." : ""),
      m.page.offer ? button("page", id, `Enlarge to ${gb(m.page.offer)}`, "primary") : `<span class="space-size">${icon("check")}</span>`,
    );
  function phoneRow(m, id) {
    const l = m.lent;
    const where = l.place ? `Settings → ${e(l.place)}.` : `Find “${e(l.name || "RAM extension")}” or “virtual memory” in the settings of the phone.`;
    const now = l.total ? ` There is ${gb(l.total)} of such memory now, ${gb(l.free)} is free.` : "";
    return row(`${e(l.name || "Memory extension")}`, `The phone gives a part of its storage for memory, and Android closes heavy modpacks less often. ${where}${now}`, button("settings", id, icon("smartphone") + "Open settings"));
  }
  function panel(m, id) {
    const heap = given(m);
    const part = (mb) => `${Math.max(0, Math.min(100, ((mb - m.least) / Math.max(1, m.most - m.least)) * 100)).toFixed(1)}%`;
    const [tone, said] = note(m, heap);
    return `<div class="space-total">${icon("memory")}<strong>${gb(m.total)}</strong><span>${phone() ? "in the phone" : "in the computer"} of memory · ${gb(m.free)} free</span></div>
      <div class="mem-bar">${bar(m, heap)}</div>
      <div class="hub-opt mem-size"><label class="hub-opt-name" for="mem-heap">Memory for the game<b><span id="mem-out">${gb(heap)}</span>${m.heap == null ? `<small>auto</small>` : ""}</b></label>
        <input type="range" id="mem-heap" min="${m.least}" max="${m.most}" step="256" value="${heap}" aria-valuetext="${gb(heap)}">
        <span class="mem-scale" aria-hidden="true" data-css="--safe:${part(m.safe)};--need:${part(m.need)}"><i></i></span>
        <p class="mem-note ${tone}" id="mem-note">${said}</p>
        ${m.heap == null ? "" : `<div class="actions">${button("auto", id, `${icon("rotate-ccw")}Back to auto: ${gb(m.auto)}`, "ghost")}</div>`}</div>
      ${m.disk ? diskRow(m, id) + pageRow(m, id) : ""}${m.lent ? phoneRow(m, id) : ""}
      <p class="muted hub-small">Saved at once and used from the next launch of the game.</p>`;
  }
  function draw(m, id) {
    const box = $("#mem");
    if (!box) return;
    box.innerHTML = panel(m, id);
    const range = $("#mem-heap");
    range.addEventListener("input", () => {
      const heap = Number(range.value);
      $("#mem-out").textContent = gb(heap);
      range.setAttribute("aria-valuetext", gb(heap));
      $(".mem-bar", box).innerHTML = bar(m, heap);
      const [tone, said] = note({ ...m, heap, past: null }, heap);
      $("#mem-note").className = `mem-note ${tone}`;
      $("#mem-note").textContent = said;
    });
    range.addEventListener("change", () => save(id, { heap: Number(range.value) }));
  }
  async function save(id, change) {
    const seq = s.dialogSeq;
    // The control the player has just used keeps the focus: the panel is drawn anew.
    const at = document.activeElement?.id || document.activeElement?.dataset?.value;
    try {
      const m = await keep(id, change);
      if (seq !== s.dialogSeq) return;
      draw(m, id);
    } catch (err) {
      failure(err);
      if (seq === s.dialogSeq) draw(await state(id), id);
    }
    (at === "mem-heap" ? $("#mem-heap") : at ? $(`[data-mem="disk"][data-value="${at}"]`) : null)?.focus();
  }
  async function open(id) {
    const p = s.profiles.find((x) => x.id === id);
    if (!p) return;
    const seq = s.dialogSeq + 1;
    dialog(`Memory of the game “${p.name}”`, `<div id="mem" class="stack">${skeletons(3, "row")}</div>`, "wide");
    try {
      const m = await state(id);
      if (seq === s.dialogSeq) draw(m, id);
    } catch (err) {
      if (seq === s.dialogSeq) $("#mem").innerHTML = `<p class="faint">${e(String(err?.message || err))}</p>`;
    }
  }

  // What helps a fallen game. `why`: "game" filled what it had and needs more; "system" had none left
  // for it, and only memory from elsewhere helps.
  function offers(m, id, why, label) {
    const list = [];
    if (why === "game" && m.more) list.push([`Give the game ${gb(m.more)} instead of ${gb(given(m))}`, disk(m) && m.more > m.safe ? "What RAM lacks will be taken from the disk" : "This device has enough memory for that", "give", label("Give"), m.more]);
    if (why === "system" && disk(m) && !m.start.disk) list.push(["Take memory from the disk", m.disk.slow ? "The disk is a hard drive: the game will start but will lag" : "The game keeps its memory in a file and does not run into a refusal from Windows", "disk-play", label("Take"), "always"]);
    if (m.page?.offer) list.push([`Enlarge the page file to ${gb(m.page.offer)}`, "Helps all programs. Windows will ask for administrator permission", "page", "Enlarge", ""]);
    if (why === "system" && m.lent) list.push([m.lent.name ? `Switch on “${e(m.lent.name)}”` : "Extend the memory of the phone", "The phone will give a part of its storage for memory", "settings", "Open settings", ""]);
    return list.map(([title, text, act, name, value], i) => row(title, text, button(act, id, name, i ? "" : "primary", value))).join("");
  }
  async function fell(seq, id, why) {
    const m = await state(id);
    const box = $("#short");
    if (seq !== s.dialogSeq || !box) return;
    // A game that stood still while the computer had nothing left: memory from the disk is what it waited for.
    const list =
      why === "busy"
        ? row("Close the browser and other programs", `While the game ran, the free memory was used up and Windows kept moving it to the disk. Now ${gb(m.free)} is free.`, "")
        : offers(m, id, why, (word) => `${word} and play`);
    box.innerHTML = `${list}<div class="actions">${button("open", id, icon("memory") + "Memory of the game")}</div>`;
    box.hidden = false;
    if (list && why !== "busy") $("[data-action=repair-and-play]")?.classList.remove("primary");
  }

  const quiet = () => saved("memory-quiet") || {};
  const card = (id, title, text, later, value, list = "") => {
    const box = $("#advice");
    box.innerHTML = `<span class="resume-icon">${icon("memory")}</span><div><strong>${title}</strong><small>${text}</small></div><button type="button" class="icon-btn" data-mem="later" data-id="${e(later)}" data-value="${value}" aria-label="Not now" title="Not now">${icon("close")}</button><div class="resume-actions">${list}${button("open", id, "Set up")}</div>`;
    box.hidden = false;
  };
  const named = (id) => e(s.profiles.find((p) => p.id === id)?.name || "Minecraft");
  // Other programs have left the game less than it takes: said while it loads and they can still be closed.
  async function before(id) {
    if (phone() || s.games.length) return;
    const m = await state(id);
    const wants = m.heap ?? m.start.heap;
    const later = `${id}:free`;
    if (!$("#advice") || m.start.disk || m.free >= wants || quiet()[later] === given(m)) return;
    card(id, `Only ${gb(m.free)} of memory is free`, `Close the browser and other programs while “${named(id)}” is loading, so that the game does not hang.`, later, given(m));
  }
  // A game that ended well but had it tight says so once for each size of its memory. One that had
  // only a part of it gets the rest with the next start by itself.
  async function after(id) {
    const m = await state(id);
    const box = $("#advice");
    if (!box || !m.past?.tight || m.past.of || quiet()[id] === given(m) || s.games.length) return;
    const list = m.more ? button("give", id, `Give ${gb(m.more)}`, "primary", m.more) : disk(m) && m.disk.way !== "always" ? button("disk", id, "Take memory from the disk", "primary", "always") : m.lent ? button("settings", id, "Extend memory", "primary") : "";
    if (!list) return;
    card(id, `“${named(id)}” is short of memory`, `The game took ${gb(m.past.used)} of ${gb(given(m))}: this brings pauses and crashes.`, id, given(m), list);
  }
  const hide = () => {
    const box = $("#advice");
    if (box) box.hidden = true;
  };

  async function more(id, computer) {
    let done;
    await job(async () => {
      if (computer) showActivity("Windows asks for permission to change the page file…");
      done = await invoke("memory_more");
      if (computer) toast(done ? "The page file is larger now, you can play" : "Done. The new size will work after the computer restarts");
    });
    if (done !== undefined && $("#mem")) draw(await state(id), id);
  }
  async function act(b) {
    const { mem, id, value } = b.dataset;
    const falls = !!b.closest("#short");
    const advice = !!b.closest("#advice");
    if (mem === "later") store("memory-quiet", { ...quiet(), [id]: Number(value) });
    if (advice) hide();
    if (mem === "open") return open(id);
    if (mem === "page" || mem === "settings") return more(id, mem === "page");
    if (mem === "auto") return save(id, { auto: true });
    if (mem === "give" || mem === "disk-play" || (mem === "disk" && advice)) {
      const m = await keep(id, mem === "give" ? { heap: Number(value) } : { disk: value });
      if (falls) return playAgain();
      return toast(m.start.disk ? "From the next launch the memory of the game is taken from the disk" : `From the next launch the game has ${gb(given(m))} of memory`);
    }
    if (mem === "disk") return save(id, { disk: value });
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-mem]");
    if (b) act(b).catch(failure);
  });

  return { open, state, fell, before, after, hide, disk };
})();
