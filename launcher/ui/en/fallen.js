// Made of ../fallen.js by "go run ./cmd/words launcher": change that file, not this one.
/* The last game that fell. Its window opens again whenever the player wants it, also after the
   launcher was closed, until the game has run well: the core keeps what it says (aftermath.rs).
   A switch in the window decides about the letter to the support. It is on from the start, so a
   player who closes the window without a word is heard as well. */
const fallen = (() => {
  let last = null, // what the core keeps
    open = false; // the window is open, or what the player went to from it
  const button = (act, label, cls = "") => `<button type="button" class="btn small ${cls}" data-fallen="${act}">${label}</button>`;
  const read = async () => (last = await invoke("fallen").catch(() => null));

  // What the core says of a fall: its words, the place of the log and whose memory was too little.
  function show({ message, journal, memory: why = "" }, target = null) {
    s.again = target;
    s.gameLog = journal;
    store("fallen-target", { profile: s.active, target });
    open = true;
    card();
    // A game that falls right after its start leaves «Minecraft запущен» in the corner.
    hideActivity();
    dialog(
      "The game has stopped",
      `<div class="stack"><p>${e(message)}</p><div class="stack" id="short" hidden></div><div class="stack" id="blamed" hidden></div><div id="fall-letter" hidden></div><div class="place-where">${icon("info")}<div><strong>Log of the game</strong><small>${e(s.gameLog)}</small></div><button type="button" class="icon-btn" data-action="copy-log" aria-label="Copy the path to the log" title="Copy the path">${icon("copy")}</button></div><div class="actions fall-ways">${btn("repair-and-play", icon("refresh") + "Repair and play", "primary")}${btn("play-again", icon("play") + "Play once more")}${btn("support", icon("headset") + "Write to support")}${btn("profile-files", icon("folder") + "Files of the profile")}</div></div>`,
    );
    // For want of memory no mod is to blame.
    if (why && active()) memory.fell(s.dialogSeq, active().id, why).catch(() => {});
    else blamedMods(s.dialogSeq).catch(() => {});
    return letter(s.dialogSeq);
  }
  // Whether the log may go to the support. The window about the fall and the letter written from
  // it show the same switch, and what it says holds at once: either of them may be closed before
  // the forum has answered.
  const lets = () => !last || last.letter !== false || last.waits || last.sent > 0;
  async function allow(on) {
    if (!open || !last || last.letter === null || last.waits || last.sent) return;
    last.letter = on;
    await invoke("fallen_letter", { on });
  }
  // What becomes of the letter to the support.
  async function letter(seq) {
    await read();
    const box = $("#fall-letter");
    if (seq !== s.dialogSeq || !box || !last || (last.letter === null && !last.sent)) return;
    const [title, text, side] = last.sent
      ? [`Support has the log, request No. ${last.sent}`, s.user ? "The answer will come to the chat" : "To get an answer, sign in to your account", s.user ? button("chat", "Open the chat") : ""]
      : last.waits
        ? ["The log will go to support", "There is no connection with the forum now. We will send it ourselves as soon as there is one", ""]
        : ["Report to support", "Close this window and the crash log is sent by itself. Names, addresses and messages are cut out of it", `<button type="button" class="hub-toggle" role="switch" aria-checked="${last.letter}" aria-label="Report to support" data-fallen="letter"><span></span></button>`];
    box.innerHTML = `<div class="space-row mem-row"><div class="space-text"><strong>${title}</strong><small>${text}</small></div>${side}</div>`;
    box.hidden = false;
  }
  // The window about the last fall once more, with all its buttons.
  async function again() {
    await read();
    if (!last || !s.profiles.some((p) => p.id === last.profile)) return card();
    // The page behind the window shows the profile it is about.
    if (active()?.id !== last.profile) {
      setActive(last.profile);
      await navigate("home");
    }
    const kept = saved("fallen-target");
    return show(last, kept?.profile === last.profile ? kept.target : null);
  }
  // The window has gone, by whatever button: the letter goes, if the player has left it on.
  async function closed() {
    const box = $("#dialog");
    // The word of a window closed just before this one comes late.
    if (!open || (box.open && box.querySelector("#fall-letter, #support-form"))) return;
    open = false;
    card();
    const said = await invoke("fallen_closed").catch(() => null);
    if (said) {
      s.supportChat = said.chat || 0;
      toast(`Support has the crash log, request No. ${said.id}.${said.chat ? " The answer will come to the chat" : ""}`);
    }
    await refresh();
  }
  // The player goes to sign in first: the letter waits, so that its answer finds them.
  function hold() {
    open = false;
    card();
  }
  // The way back to the window stands in the corner while no game is open.
  function card() {
    const box = $("#fallen");
    if (!box) return;
    const p = last && s.profiles.find((x) => x.id === last.profile);
    box.hidden = !p || open || s.busy || s.games.length > 0;
    const mark = p ? `${last.at} ${p.name}` : "";
    if (box.hidden || box.dataset.shown === mark) return;
    box.dataset.shown = mark;
    box.innerHTML = `<span class="resume-icon">${icon("alert")}</span><div><strong>“${e(p.name)}” has stopped</strong><small>You can come back to the repair at any moment: mend the game, remove a mod or write to support</small></div><button type="button" class="icon-btn" data-fallen="over" aria-label="Do not remind me again" title="Do not remind me again">${icon("close")}</button><div class="resume-actions">${button("open", "Open the repair window", "primary")}</div>`;
  }
  const refresh = () => read().then(card);
  async function act(b) {
    if (b.dataset.fallen === "open") return again();
    if (b.dataset.fallen === "chat") {
      close();
      return window.social?.openSupport(s.supportChat);
    }
    if (b.dataset.fallen === "over") {
      await invoke("fallen_over");
      return refresh();
    }
    const on = b.getAttribute("aria-checked") !== "true";
    await allow(on);
    b.setAttribute("aria-checked", on);
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-fallen]");
    if (b) act(b).catch(failure);
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.matches?.("#support-form [name=fault]")) allow(ev.target.checked).catch(failure);
  });

  return { lets, show, again, closed, hold, card, refresh, shown: () => open };
})();
