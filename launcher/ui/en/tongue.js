// Made of ../tongue.js by "go run ./cmd/words launcher": change that file, not this one.
// The language of the launcher. Every other one has a page of its own with its own scripts,
// "go run ./cmd/words launcher" makes them of these. The choice is kept on the device; whoever
// has made none reads Russian and is asked once when the device speaks another language.
"use strict";
const tongue = (() => {
  const code = document.documentElement.lang,
    here = TONGUES.find((t) => t.code === code) || TONGUES[0];
  const kept = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const keep = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };
  const turn = (to) => {
    tongue.turning = true;
    document.documentElement.style.display = "none";
    location.replace(to.page + location.search);
  };

  // What the launcher's program says is Russian, in its errors and its reports alike. A phrase is
  // looked for whole, then by the words between its values, the most exact one first.
  let whole = new Map(),
    parted = [];
  const russian = /[А-Яа-яЁё]/;
  function learn(list) {
    whole = new Map(list);
    parted = list
      .filter(([key]) => /\{\d+\}/.test(key))
      .map(([key, said]) => {
        const words = key.split(/\{\d+\}/),
          letters = words.join("").replace(/[^А-Яа-яЁё]/g, "").length;
        return { words, letters, said, holes: [...key.matchAll(/\{(\d+)\}/g)].map((m) => m[1]) };
      })
      // One or two letters between the values would be found in what people write.
      .filter((p) => p.letters > 3)
      .sort((a, b) => b.letters - a.letters);
  }
  function match(text, { words }) {
    const last = words.length - 1;
    if (!text.startsWith(words[0]) || !text.endsWith(words[last])) return null;
    const end = text.length - words[last].length,
      holes = [];
    let at = words[0].length;
    for (let i = 1; i <= last; i++) {
      const next = i === last ? end : text.indexOf(words[i], at);
      if (next < at || next > end) return null;
      holes.push(text.slice(at, next));
      at = next + words[i].length;
    }
    return holes;
  }
  function phrase(text) {
    const said = whole.get(text);
    if (said !== undefined) return said;
    for (const p of parted) {
      const holes = match(text, p);
      if (!holes) continue;
      const values = new Map();
      // A name in quotes is somebody's own.
      holes.forEach((h, i) => values.set(p.holes[i], p.words[i].endsWith("«") ? h : say(h)));
      return p.said.replace(/\{(\d+)\}/g, (_, n) => values.get(n) ?? "");
    }
    return null;
  }
  function say(text) {
    if (!whole.size || !russian.test(text)) return text;
    const [, before, middle, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    const said = phrase(middle);
    if (said !== null) return before + said + after;
    // Two phrases put side by side.
    for (const gap of ["\n\n", "\n", ". ", " · "]) {
      const parts = middle.split(gap);
      if (parts.length < 2) continue;
      const dot = gap === ". " ? "." : "";
      let known = false;
      const all = parts.map((part, i) => {
        const end = i < parts.length - 1 ? dot : "",
          one = phrase(part + end) ?? (end && phrase(part));
        known ||= !!one;
        return one ? (end && one.endsWith(end) ? one.slice(0, -1) : one) : part;
      });
      if (known) return before + all.join(gap) + after;
    }
    return text;
  }
  // Only words of the program itself are looked at: names and messages belong to their authors.
  const WORDS = new Set(["text", "message", "note", "why", "reason", "error", "detail", "about", "advice", "stage", "state", "said", "trouble", "hint"]);
  function hear(value, key = "text") {
    if (!whole.size || value == null) return value;
    if (typeof value === "string") return WORDS.has(key) ? say(value) : value;
    if (Array.isArray(value)) return value.map((x) => hear(x, key === "text" ? key : typeof x === "object" ? "text" : key));
    if (Object.prototype.toString.call(value) !== "[object Object]") return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hear(v, k)]));
  }
  // What these bring is written by people or comes from the forum, which speaks the language itself.
  const OTHERS = /^(forum|browse|film_|project|page_fault|plugin:)/;
  function bridge(tauri) {
    if (!whole.size || !tauri) return tauri;
    const { invoke } = tauri.core,
      { listen } = tauri.event;
    return {
      ...tauri,
      core: {
        ...tauri.core,
        invoke: (name, ...rest) =>
          invoke(name, ...rest).then(
            (value) => (OTHERS.test(name) ? value : hear(value)),
            (err) => {
              throw typeof err === "string" ? say(err) : err instanceof Error ? Object.assign(err, { message: say(err.message) }) : hear(err);
            },
          ),
      },
      event: { ...tauri.event, listen: (name, cb, ...rest) => listen(name, (ev) => cb({ ...ev, payload: hear(ev.payload) }), ...rest) },
    };
  }

  // ——— The choice ———
  const flags = () =>
    TONGUES.map(
      (t) =>
        `<button type="button" class="tongue" data-tongue="${t.code}" lang="${t.code}" aria-pressed="${t === here}"><img src="${t.flag}" alt="" width="24" height="24"><span>${t.name}</span></button>`,
    ).join("");
  const panel = () =>
    `<section class="panel stack" id="tongue-panel"><h3>Language</h3><div class="tongues" role="group" aria-label="Language of the launcher and the game">${flags()}</div><p class="faint" data-css="font-size:13px">Changes the launcher, the Forum Client mod and the language of Minecraft in your profiles.</p></section>`;
  async function choose(next) {
    const to = TONGUES.find((t) => t.code === next);
    if (!to) return;
    if (to !== here && s.busy) return toast("The language can be changed once the download or the launch ends", true);
    if (to !== here && films.cut && !(await films.leave())) return;
    keep("language", to.code);
    await invoke("speak", { code: to.code });
    if (to !== here) turn(to);
  }
  // A device in another language that the launcher speaks: its owner is asked once.
  function wanted() {
    if (kept("language") || kept("language-asked")) return null;
    const speaks = (navigator.languages?.length ? navigator.languages : [navigator.language || ""]).map((l) => l.slice(0, 2).toLowerCase());
    if (!speaks[0] || here.speaks.includes(speaks[0])) return null;
    return TONGUES.find((t) => t !== here && t.speaks.includes(speaks[0])) || TONGUES.find((t) => t !== here && t.code === "en") || null;
  }
  // The flags for a window that opens before the player could choose. One that is not shown again
  // for a time comes back in the new language.
  const ask = (again) => (wanted() ? `<div class="tongues" role="group" aria-label="Language of the launcher and the game" data-tongue-again="${again}">${flags()}</div>` : "");
  // The program keeps the choice too, for the forum, the game and the windows of the system.
  // Whichever of the two has lost it learns it from the other.
  async function meet(first) {
    const chosen = kept("language"),
      told = await invoke("spoken");
    if (chosen && chosen !== told) await invoke("speak", { code: chosen });
    const lost = !chosen && TONGUES.find((t) => t.code === told);
    if (lost) {
      keep("language", lost.code);
      if (lost !== here) return turn(lost);
    }
    const t = first ? null : wanted(),
      box = document.querySelector("#tongue-offer");
    box.hidden = !t;
    if (!t) return;
    box.lang = t.code;
    box.innerHTML = `<img class="tongue-flag" src="${t.flag}" alt="" width="34" height="34"><div><strong>${t.ask}</strong></div><div class="resume-actions"><button type="button" class="btn small primary" data-tongue="${t.code}">${t.yes}</button><button type="button" class="btn small" data-tongue-stay>${t.no}</button></div>`;
  }
  document.addEventListener("click", (ev) => {
    const pick = ev.target.closest?.("[data-tongue]");
    if (pick) {
      const again = pick.closest("[data-tongue-again]")?.dataset.tongueAgain;
      if (again) localStorage.removeItem(again);
      return void choose(pick.dataset.tongue).catch(failure);
    }
    if (ev.target.closest?.("[data-tongue-stay]")) {
      keep("language-asked", "1");
      document.querySelector("#tongue-offer").hidden = true;
    }
  });

  // A script that comes later is asked for by its name.
  const script = (name) => (here.scripts.includes(name) ? `${here.code}/${name}` : name);
  const tongue = { code: here.code, turning: false, learn, say, hear, bridge, panel, flags, ask, meet, script };
  const chosen = TONGUES.find((t) => t.code === kept("language"));
  if (chosen && chosen !== here) turn(chosen);
  return tongue;
})();
// The word that goes with a number. The page of another language has its own tag in place of
// this one, so a word is chosen by the rules of that language.
const wordFor = (() => {
  const rules = new Intl.PluralRules("en-GB");
  return (n, one, few, many) => ({ one, few })[rules.select(Math.abs(n))] ?? many;
})();
