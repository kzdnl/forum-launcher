// Made of ../nicks.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
/* ——— Nicks ———
   Every nick the player has taken stands on a card with the face of its skin: a press takes
   it for the next game. While a game is open on a computer, another nick opens one more
   window beside it: a second player at the same desk, or a second character. The account,
   the friends and the calls stay with the game that was opened first. */
const nicks = (() => {
  const MOST = 20;
  const DAY = 864e5;
  const list = () => {
    const kept = saved("nickname-history");
    const all = [...(Array.isArray(kept) ? kept : []), ...s.games.map((g) => g.nick)];
    if (!all.includes(s.nick)) all.unshift(s.nick);
    return [...new Set(all.filter(localNick))].slice(0, MOST);
  };

  /** The next game is played under this nick; the cards keep their places. */
  async function take(nick) {
    const known = list().filter((n) => n !== nick || n === s.nick);
    store("nickname-history", (list().includes(nick) ? list() : [nick, ...known]).slice(0, MOST));
    localStorage.setItem("guest-nick", nick);
    localStorage.setItem("nick", nick);
    s.nick = nick;
    ahead.soon();
    identity();
    if (["home", "wardrobe", "account"].includes(s.tab)) await navigate(s.tab);
    else update();
  }
  function drop(nick) {
    store("nickname-history", list().filter((n) => n !== nick));
    const faces = saved("nick-faces") || {};
    delete faces[nick];
    store("nick-faces", faces);
    update();
  }

  // The skin a licensed player of this name wears; an offline nick has none.
  const skinOf = (nick) => invoke("player_skin", { nick, skin: "", model: "classic" });
  /** What the game of another nick is dressed in. */
  const look = async (nick) => {
    const found = await skinOf(nick).catch(() => null);
    return validImage(found?.texture) ? { texture: found.texture, model: found.model === "slim" ? "slim" : "classic" } : null;
  };
  const picture = (src) =>
    new Promise((done, fail) => {
      const image = new Image();
      image.onload = () => done(image);
      image.onerror = fail;
      image.src = src;
    });
  // The face with what is worn over it, eight points wide.
  function portrait(canvas, skin) {
    const c = canvas.getContext("2d"),
      k = skin.width / 64;
    c.clearRect(0, 0, 8, 8);
    c.imageSmoothingEnabled = false;
    for (const x of [8, 40]) c.drawImage(skin, x * k, 8 * k, 8 * k, 8 * k, 0, 0, 8, 8);
  }
  async function faceOf(nick) {
    const kept = (saved("nick-faces") || {})[nick];
    if (kept && Date.now() - kept.at < (kept.face ? 7 : 1) * DAY) return kept.face;
    if (!navigator.onLine) return kept?.face || "";
    let face = "";
    try {
      const canvas = Object.assign(document.createElement("canvas"), { width: 8, height: 8 });
      portrait(canvas, await picture((await skinOf(nick)).texture));
      face = canvas.toDataURL();
    } catch {
      face = kept?.face || "";
    }
    store("nick-faces", { ...saved("nick-faces"), [nick]: { at: Date.now(), face } });
    return face;
  }
  /** Draws the faces of the cards that have just come to the page. */
  function faces(root = document) {
    window.refreshFaces?.();
    for (const canvas of root.querySelectorAll("canvas[data-face]")) {
      const nick = canvas.dataset.face;
      canvas.removeAttribute("data-face");
      picture(guestLook.texture)
        .then((steve) => portrait(canvas, steve))
        .then(() => faceOf(nick))
        .then(async (face) => {
          if (!face || !canvas.isConnected) return;
          const c = canvas.getContext("2d");
          c.clearRect(0, 0, 8, 8);
          c.drawImage(await picture(face), 0, 0);
        })
        .catch(() => {});
    }
  }

  function card(nick) {
    const here = nick === s.nick,
      game = s.games.find((g) => g.nick === nick);
    const beside = !game && s.games.length && s.os !== "android" && active();
    const state = game ? `In the game${game.beside ? " · second window" : ""}` : here ? "For the next game" : "Press to choose";
    return `<div class="nick-card${game ? " in-game" : ""}"><button type="button" class="nick-pick" data-nick-take="${e(nick)}" aria-pressed="${here}"><canvas class="nick-face${here ? " avatar-face" : ""}" width="8" height="8"${here ? "" : ` data-face="${e(nick)}"`} aria-hidden="true"></canvas><span><strong>${e(nick)}</strong><small>${state}</small></span></button>${
      here || game ? "" : `<button type="button" class="icon-btn nick-drop" data-nick-drop="${e(nick)}" aria-label="Remove the name ${e(nick)}" title="Remove">${icon("close")}</button>`
    }${game ? `<button type="button" class="btn small" data-nick-front="${e(nick)}">${icon("play")}To the game</button>` : beside ? `<button type="button" class="btn small" data-nick-beside="${e(nick)}">${icon("plus")}Open beside it</button>` : ""}</div>`;
  }
  const html = () =>
    `<div class="nick-grid">${list().map(card).join("")}<button type="button" class="nick-card new" data-action="setup">${icon("plus")}<strong>New name</strong></button></div>`;
  const hint = () =>
    s.os !== "android"
      ? "The name is seen on servers and in friends’ worlds. While the game is open, one more window can be opened with another name: two people play at one computer, or one runs a second character. Friends, the look and calls stay in the first window."
      : "The name is seen on servers and in friends’ worlds.";
  function update() {
    for (const grid of document.querySelectorAll(".nick-grid")) {
      const focused = grid.contains(document.activeElement);
      grid.outerHTML = html();
      if (focused) document.querySelector('.nick-pick[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
    faces();
  }
  function open() {
    dialog("Names", `<div class="stack">${html()}<p class="faint" data-css="font-size:13px">${hint()}</p></div>`, "wide fit");
    faces();
  }

  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-nick-take], [data-nick-drop], [data-nick-front], [data-nick-beside]");
    if (!b) return;
    const d = b.dataset;
    let act;
    if (d.nickDrop) act = drop(d.nickDrop);
    else if (d.nickFront) act = invoke("game_front", { nick: d.nickFront, profile: s.games.find((g) => g.nick === d.nickFront)?.profile });
    else if (d.nickBeside) act = play(null, null, d.nickBeside);
    else if (d.nickTake !== s.nick) act = take(d.nickTake);
    Promise.resolve(act).catch(failure);
  });

  return { take, look, html, hint, update, open, faces, faceOf };
})();
