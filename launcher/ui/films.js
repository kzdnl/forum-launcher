"use strict";
/* ——— Films ———
   The recordings of the game and the films made of them. A recording is watched here, and one
   press makes a finished film of it, which the editor shows at once: what does not fit is
   changed there. The editor itself comes with the first visit, so the launcher opens as fast
   as before. */
const films = (() => {
  const T = 120000;
  const EDITOR = ["cut-core", "film-gl", "film-draw", "film-sound", "film-media", "film-engine", "cut-ready", "cut-line", "cut-panel", "cut-voice", "cut-out", "cut"];
  const SIGNS = { win: ["sword", "Победа"], totem: ["shield", "Тотем"], death: ["skull", "Смерть"], hand: ["flag", "Ваша метка"] };
  let list = null,
    cut = null,
    seen = null,
    loading = null,
    sources = null,
    thumbs = null,
    music = null,
    styled = null,
    many = 24,
    fresh = "",
    // The server whose page on the site has asked for a film about it.
    about = null;
  const picked = new Set();
  // A phone has neither the camera nor folders: films are put together there, and given to the gallery or to another app.
  const phone = () => s.os === "android";

  // ——— The editor's files ———
  const script = (name) =>
    new Promise((done, fail) => {
      const el = document.createElement("script");
      // In their order: each of them stands on those before it.
      el.async = false;
      el.src = tongue.script(`${name}.js`);
      el.onload = done;
      el.onerror = () => fail(Error("Редактор не загрузился. Перезапустите лаунчер"));
      document.head.append(el);
    });
  const sheet = () =>
    (styled ||= new Promise((done) => {
      const el = document.createElement("link");
      el.rel = "stylesheet";
      el.href = "films.css";
      el.onload = el.onerror = done;
      document.head.append(el);
    }));
  const load = () => (loading ||= Promise.all([sheet(), ...EDITOR.map(script)]).catch((err) => { loading = null; throw err; }));

  // ——— Between the page and the computer ———
  const raw = (name, body, headers) => tauri().core.invoke(name, body, { headers });
  const door = {
    size: (name) => invoke("film_size", { name }),
    read: (name, at, long) => invoke("film_read", { name, at, long }),
    write: (id, bytes, at) => raw("film_write", bytes, { film: id, at: String(at) }),
    hush: (numbers, sides, lead, tail) => raw("film_hush", new Uint8Array(numbers.buffer, numbers.byteOffset, numbers.byteLength), { sides: String(sides), lead: String(Math.round(lead)), tail: String(Math.round(tail)) }),
    async face(nick) {
      const face = localNick(nick) && (await nicks.faceOf(nick));
      if (!face) return null;
      const image = new Image();
      image.src = face;
      await image.decode();
      return image;
    },
  };
  /** Writes a new file next to the films, piece by piece. */
  function writer(title, kind) {
    let id = null;
    return {
      async begin(size) { id = await invoke("film_make", { title, size, kind }); },
      write: (bytes, at) => door.write(id, bytes, at),
      async done() {
        const name = await invoke("film_done", { id });
        id = null;
        return name;
      },
      async drop() {
        if (id) await invoke("film_drop", { id }).catch(() => {});
        id = null;
      },
    };
  }
  const stem = (name) => name.replace(/\.[a-z0-9]{2,4}$/i, "");
  const when = (at, long = false) => {
    const d = new Date(at), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5), time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    return days === 0 ? `Сегодня, ${time}` : days === 1 ? `Вчера, ${time}` : d.toLocaleDateString("ru-RU", { day: "numeric", month: long ? "long" : "short", ...(days > 300 ? { year: "numeric" } : {}) }) + (days < 7 ? `, ${time}` : "");
  };
  const clock = (seconds) => {
    const n = Math.round(seconds), h = Math.floor(n / 3600);
    return `${h ? `${h}:${String(Math.floor(n / 60) % 60).padStart(2, "0")}` : Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  };
  // The picture that says most of a recording: a moment before its first mark.
  const moment = (f) => {
    const at = f.note?.marks?.find((m) => m.at > 0 && m.at < f.seconds)?.at;
    return Math.round((at === undefined ? Math.min(f.seconds * 0.4, 20) : Math.max(0, at - 0.3)) * T);
  };
  // The camera names a recording by its time: until the player gives it a name, it is told in words.
  const nameOf = (f) => (f.note && /^Minecraft \d{4}-\d\d-\d\d \d\d-\d\d-\d\d( \(\d+\))?$/.test(stem(f.name)) ? `Запись, ${when(f.at)}` : stem(f.name));

  /** What the editor needs of the rest of the launcher. */
  const lib = {
    door, writer, moment,
    get films() { return list?.films || []; },
    /** Where the code on a banner leads: the page of the launcher, by the player's own link when it is known. */
    get link() {
      const own = s.user && saved("film-link");
      // A link kept before 2.1.0 names the former address.
      return own && own.user === s.user ? own.link.replace(FORMER_SITE, SITE) : `${SITE}/launcher/`;
    },
    /** The two links of a player: one for everybody, which brings a reward for newcomers, and one that makes friends at once. */
    async links() {
      const user = s.user;
      if (!user) return { open: lib.link, friend: "" };
      const own = await invoke("forum", { method: "GET", path: "/api/launcher/social" });
      // The mark at its end tells the player in the earnings how many have come from films.
      if (own?.earn?.link) store("film-link", { user, link: own.earn.link.replace(/\/game$/, "/film") });
      return { open: lib.link, friend: own?.invite || "" };
    },
    when: nameOf,
    /** What a plan has to know of a file: a recording of the game says more of itself. */
    async media(of, file) {
      const kind = /^(own|voice|music):(.+)$/.exec(file.name), known = list?.films.find((f) => f.name === file.name), about = await of.about(file.name), media = { from: kind?.[1] || "film", file: kind?.[2] || file.name, title: file.title || (known ? nameOf(known) : file.name), ...about, marks: [] };
      if (known?.note) {
        media.marks = (known.note.marks || []).filter((m) => Number.isFinite(m.at)).map((m) => ({ at: Math.round(m.at * T), kind: m.kind }));
        // The first track holds the others together: with it a film plays right everywhere.
        if (media.sounds.length > 1) {
          media.apart = true;
          media.sounds = media.sounds.map((x, i) => (i === 2 ? { ...x, voice: true } : x));
        }
      }
      if (file.voice) media.sounds = [{ voice: true }];
      return media;
    },
    /** A piece of music as a source: its file comes from the site when it is not here yet. */
    async tune(of, x) {
      const about = await of.about(`music:${x.slug}`);
      return { from: "music", file: x.slug, title: x.title, by: x.by || "", ...about, kind: "sound", marks: [], bpm: x.bpm || 0, first: x.first || 0, drop: x.drop || 0 };
    },
    music() {
      music ||= invoke("film_music").catch((err) => { music = null; throw err; });
      return music;
    },
    pick: () => invoke("film_pick").catch((err) => { failure(err); toast(String(err?.message || err), true); return []; }),
    servers() {
      const all = [about, window.featuredServer, ...favorites(), ...recents()].filter((x) => x?.host), out = new Map();
      for (const x of all) {
        const address = x.host + (x.port && ![25565, 19132].includes(Number(x.port)) ? `:${x.port}` : "");
        if (!out.has(address)) out.set(address, { name: String(x.title || x.host).slice(0, 40), address, link: x.id > 0 ? `${SITE}/servers/${Number(x.id)}/` : "" });
      }
      return [...out.values()].slice(0, 12);
    },
    /** Lets the player choose one file: a recording or anything else of the computer. */
    ask(title) {
      return new Promise((say) => {
        const shown = lib.films.slice(0, 30);
        dialog(title, `<div class="stack"><div class="actions">${`<button type="button" class="btn primary" data-pick-own>${icon("folder")}${phone() ? "Файл с телефона" : "Файл с компьютера"}</button>`}</div><div class="film-grid is-small">${shown.map((f) => card(f)).join("")}</div></div>`, "wide");
        const seq = s.dialogSeq, view = $("#dialog-view");
        paint(view);
        const click = async (ev) => {
          const b = ev.target.closest("[data-film], [data-pick-own]");
          if (!b) return;
          ev.stopPropagation();
          let file = shown.find((f) => f.name === b.dataset.film) || null;
          if (!file) [file = null] = await lib.pick();
          view.removeEventListener("click", click, true);
          if (seq === s.dialogSeq) close();
          say(file);
        };
        view.addEventListener("click", click, true);
        $("#dialog").addEventListener("close", () => { view.removeEventListener("click", click, true); say(null); }, { once: true });
      });
    },
    back: () => navigate("films"),
    fresh: () => again(),
    /** Writes to a film whose editor is closed what the site has said of it; one that is open again writes that itself. */
    async told(id, sent) {
      if (cut?.id === id) return cut.remember(sent);
      await invoke("cut_keep", { id, plan: { ...(await invoke("cut_read", { id })), sent } });
    },
    onChange: null,
  };

  // ——— The page ———
  async function read() {
    list = await invoke("films");
    lib.onChange?.();
    return list;
  }
  const small = (attr, sign, words) => `<button type="button" class="icon-btn small" ${attr} aria-label="${words}" title="${words}">${icon(sign)}</button>`;
  function card(f, acts = false) {
    const marks = (f.note?.marks || []).filter((m) => SIGNS[m.kind]), kinds = [...new Set(marks.map((m) => m.kind))].slice(0, 3), name = nameOf(f), on = picked.has(f.name);
    return `<article class="film-card${on ? " is-picked" : ""}${f.name === fresh ? " is-new" : ""}"${acts ? ` data-card="${e(f.name)}"` : ""}><button type="button" class="film-pic" data-film="${e(f.name)}" aria-label="${acts ? "Смотреть" : "Выбрать"}: ${e(name)}"><canvas data-thumb="${e(f.name)}" data-at="${moment(f)}" width="256" height="144" aria-hidden="true"></canvas><span class="film-long">${clock(f.seconds)}</span>${kinds.length ? `<span class="film-marks">${kinds.map((k) => `<span title="${SIGNS[k][1]}">${icon(SIGNS[k][0])}</span>`).join("")}</span>` : ""}<span class="film-go">${icon("play")}</span></button><div class="film-about"><strong>${e(name)}</strong><small>${f.w}×${f.h} · ${size(f.size)}</small></div>${
      acts ? `<div class="film-acts"><button type="button" class="btn small primary" data-films="make" data-name="${e(f.name)}">${icon("wand")}<span>Смонтировать</span></button><label class="film-tick" title="Взять несколько записей в один ролик"><input type="checkbox" data-pick="${e(f.name)}"${on ? " checked" : ""} aria-label="Взять в общий ролик: ${e(name)}"><i></i></label>${small(`data-films="more" data-name="${e(f.name)}"`, "more", "Что ещё сделать")}</div>` : ""
    }</article>`;
  }
  const planCard = (p) =>
    `<article class="film-card is-plan"><button type="button" class="film-pic${p.h > p.w ? " is-tall" : ""}" data-films="open" data-id="${e(p.id)}" aria-label="Открыть: ${e(p.title || "Без названия")}">${/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.cover || "") ? `<img src="${p.cover}" alt="">` : art("film")}<span class="film-long">${clock(p.seconds || 0)}</span></button><div class="film-about"><strong>${e(p.title || "Без названия")}</strong><small>${when(p.at)}</small></div><div class="film-acts"><button type="button" class="btn small" data-films="open" data-id="${e(p.id)}">${icon("edit")}<span>Править</span></button>${small(`data-films="plan-more" data-id="${e(p.id)}"`, "more", "Что ещё сделать")}</div></article>`;

  /** A phone gives a film to the gallery or to another app: it has no folder to show. */
  async function give(f, share) {
    try {
      if ((await invoke("film_give", { name: f.name, cover: null, share })) && !share) toast("Ролик в галерее");
    } catch (err) {
      failed(err);
    }
  }
  async function open() {
    const seq = s.viewSeq;
    if (!list) $("#view").innerHTML = `<div class="page films"><div class="film-grid">${skeletons(6)}</div></div>`;
    try {
      await Promise.all([load(), read()]);
    } catch (err) {
      if (seq !== s.viewSeq) return;
      $("#view").innerHTML = `<div class="page films"><div class="empty">${art("film")}<p>${e(err?.message || err)}</p><button type="button" class="btn" data-nav="films">Повторить</button></div></div>`;
      return;
    }
    if (seq === s.viewSeq && s.tab === "films" && !cut) draw();
  }
  /** Something has changed in the folder: the page shows it where it stood. */
  async function again() {
    if (!list) return;
    await read().catch(() => {});
    if (s.tab === "films" && !cut && !seen) draw();
  }
  const keys = () =>
    list.records
      ? `<ul class="film-keys"><li><kbd>F8</kbd><span><b>Сохранить момент</b> последние секунды игры, уже после того, как всё случилось. Самое первое нажатие только включает память</span></li><li><kbd>F9</kbd><span><b>Снять ролик</b> нажмите в начале и ещё раз в конце</span></li></ul>`
      : phone()
        ? `<p class="muted">Снимите игру записью экрана вашего телефона (кнопка в верхней шторке) и возьмите видео сюда. Запись прямо из игры работает на компьютере с Windows.</p>`
        : s.os === "macos"
          ? `<p class="muted">Снимите игру записью экрана: Shift + Command + 5. Готовое видео возьмите сюда. Запись прямо из игры пока работает на компьютере с Windows.</p>`
          : `<p class="muted">Снимите игру записью экрана вашей системы или в OBS Studio и возьмите видео сюда. Запись прямо из игры пока работает на компьютере с Windows.</p>`;
  // The film a server asks for: where to play and what comes of it, until the player says it is about something else.
  const asked = () => {
    if (!about) return "";
    const img = safeImage(about.icon_url);
    return `<div class="film-asked">${img ? `<img alt="" src="${img}">` : art("server")}<div><b>Ролик о сервере «${e(about.title)}»</b><p class="muted">${list.records ? "Снимите на нём самое интересное и нажмите у записи «Смонтировать»" : "Возьмите свои видео с него"}: название, адрес и код для телефона лаунчер поставит сам.</p></div><div class="actions">${list.records ? `<button type="button" class="btn small" data-films="about-play">${icon("play")}Зайти на сервер</button>` : ""}<button type="button" class="icon-btn small" data-films="about-none" aria-label="Ролик не об этом сервере" title="Ролик не об этом сервере">${icon("close")}</button></div></div>`;
  };
  function draw() {
    const { films: all, plans } = list, shots = all.filter((f) => f.note), done = all.filter((f) => !f.note), top = $("main").scrollTop;
    for (const name of picked) if (!all.some((f) => f.name === name)) picked.delete(name);
    sources ||= new filmEngine.Sources(door);
    if (!thumbs) {
      thumbs = new filmEngine.Thumbs(sources, 144);
      thumbs.onNew = () => paint();
    }
    const head = `<div class="section-head"><h2>Ролики</h2><div class="actions">${list.records ? `<button type="button" class="btn" data-films="settings">${icon("settings")}Настройки записи</button>` : ""}${phone() ? "" : `<button type="button" class="btn" data-films="folder">${icon("folder")}Папка</button>`}<button type="button" class="btn primary" data-films="new">${icon("plus")}Новый ролик</button></div></div>`;
    $("#view").innerHTML = `<div class="page films"><section class="stack">${head}${asked()}${
      shots.length ? `<details class="film-help"><summary>${icon("info")}Как снимать в игре</summary>${keys()}</details>` : `<div class="film-first">${art("film")}<div class="stack"><h3>${list.records ? "Снимайте прямо в игре" : "Соберите ролик"}</h3>${keys()}<p class="muted">${list.records ? "Из записи лаунчер сам соберёт готовый ролик с музыкой и надписями, а вы поменяете в нём что захотите." : "Из видео лаунчер сам соберёт готовый ролик с музыкой и надписями, а вы поменяете в нём что захотите."}</p><div class="actions"><button type="button" class="btn primary" data-films="own">${icon("folder")}${phone() ? "Взять видео с телефона" : "Взять видео с компьютера"}</button></div></div></div>`
    }</section>
      ${plans.length ? `<section class="stack"><div class="section-head"><h2>В работе</h2></div><div class="film-grid is-plans">${plans.map(planCard).join("")}</div></section>` : ""}
      ${shots.length ? `<section class="stack"><div class="section-head"><h2>Записи игры</h2><span class="faint">${freeWords()}</span></div><div class="film-grid">${shots.slice(0, many).map((f) => card(f, true)).join("")}</div>${shots.length > many ? `<div class="actions"><button type="button" class="btn" data-films="rest">${icon("down")}Показать ещё</button></div>` : ""}</section>` : ""}
      ${done.length ? `<section class="stack"><div class="section-head"><h2>Готовые ролики и другие видео</h2></div><div class="film-grid">${done.slice(0, many).map((f) => card(f, true)).join("")}</div></section>` : ""}
      <div class="film-picks" role="region" aria-label="Выбранные записи" hidden></div></div>`;
    $("main").scrollTop = top;
    paint();
    picks();
  }
  const freeWords = () => {
    const bytes = list.films.reduce((sum, f) => sum + f.size, 0);
    return `Занято ${size(bytes)}${list.free ? `, свободно ${size(list.free)}` : ""}`;
  };
  function picks() {
    const bar = $(".film-picks");
    if (!bar) return;
    bar.hidden = !picked.size;
    bar.innerHTML = picked.size ? `<b>${plural(picked.size, ["запись", "записи", "записей"])}</b><button type="button" class="btn small primary" data-films="make">${icon("wand")}В один ролик</button><button type="button" class="btn small" data-films="drop">${icon("trash")}Удалить</button>${small('data-films="none"', "close", "Снять выбор")}` : "";
  }
  // Pictures of the recordings come when they have been read, those on the screen first.
  let waits = 0;
  function paint(root = null) {
    if (root) return draws(root);
    waits ||= requestAnimationFrame(() => {
      waits = 0;
      draws(document);
    });
  }
  function draws(root) {
    if (!thumbs) return;
    for (const canvas of root.querySelectorAll("canvas[data-thumb]")) {
      const box = canvas.getBoundingClientRect();
      if (box.bottom < -200 || box.top > innerHeight + 300) continue;
      const pic = thumbs.get(canvas.dataset.thumb, Number(canvas.dataset.at));
      if (pic === null) continue;
      if (pic) {
        const g = canvas.getContext("2d"), k = Math.max(canvas.width / pic.width, canvas.height / pic.height);
        g.drawImage(pic, (canvas.width - pic.width * k) / 2, (canvas.height - pic.height * k) / 2, pic.width * k, pic.height * k);
      }
      canvas.removeAttribute("data-thumb");
    }
  }

  // ——— Watching ———
  function watch(f) {
    leaveWatch();
    const box = document.createElement("dialog"), tall = f.h > f.w, marks = (f.note?.marks || []).filter((m) => SIGNS[m.kind] && m.at < f.seconds);
    box.className = `film-watch${tall ? " is-tall" : ""}`;
    box.setAttribute("aria-label", nameOf(f));
    box.innerHTML = `<header><b>${e(nameOf(f))}</b>${small('data-watch="close"', "close", "Закрыть")}</header><div class="film-screen"><canvas></canvas></div><div class="film-bar"><button type="button" class="icon-btn" data-watch="play" aria-label="Играть" title="Играть (пробел)">${icon("play")}</button><span class="film-line"><input type="range" min="0" max="${f.seconds}" step="0.01" value="0" aria-label="Место в записи">${marks.map((m) => `<button type="button" data-watch="mark" data-at="${m.at}" data-css="left:${m.at / f.seconds * 100}%" title="${SIGNS[m.kind][1]}, ${clock(m.at)}" aria-label="${SIGNS[m.kind][1]}, ${clock(m.at)}">${icon(SIGNS[m.kind][0])}</button>`).join("")}</span><span class="num"><b>0:00</b> / ${clock(f.seconds)}</span></div><footer><button type="button" class="btn primary" data-watch="make">${icon("wand")}Смонтировать</button>${phone() ? `<button type="button" class="btn" data-watch="show">${icon("image")}<span>В галерею</span></button>${small('data-watch="share"', "external", "Поделиться")}` : `<button type="button" class="btn" data-watch="show">${icon("folder")}Показать в папке</button>`}${small('data-watch="name"', "edit", "Переименовать")}${small('data-watch="drop"', "trash", "Удалить")}</footer>`;
    document.body.append(box);
    const screen = $(".film-screen", box), canvas = $("canvas", box), line = $("input", box), said = $(".num b", box), go = $('[data-watch="play"]', box);
    const player = new filmEngine.Player(canvas, sources, {
      onTime: (t) => { line.value = t / T; line.style.setProperty("--fill", `${t / T / f.seconds * 100}%`); said.textContent = clock(Math.floor(t / T)); },
      onState: (on) => { go.innerHTML = icon(on ? "pause" : "play"); go.setAttribute("aria-label", on ? "Остановить" : "Играть"); },
      onFault: (err) => { if (err) toast(String(err?.message || err), true); },
    });
    const fit = () => {
      const k = Math.min(screen.clientWidth / f.w, screen.clientHeight / f.h), dpr = Math.min(2, devicePixelRatio || 1);
      if (!(k > 0)) return;
      canvas.style.width = `${Math.floor(f.w * k)}px`;
      canvas.style.height = `${Math.floor(f.h * k)}px`;
      player.fit(f.w * k * dpr, f.h * k * dpr);
    };
    const sized = new ResizeObserver(fit);
    seen = { box, player, sized };
    box.addEventListener("close", leaveWatch);
    box.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-watch]"), what = b?.dataset.watch;
      if (what === "close") box.close();
      else if (what === "play") player.playing ? player.pause() : player.play();
      else if (what === "mark") {
        player.seek(Math.max(0, Number(b.dataset.at) - 2) * T);
        if (!player.playing) player.play();
      } else if (what) {
        box.close();
        if (what === "make") make([f]).catch(failed);
        else if (what === "show") phone() ? give(f, false) : invoke("film_show", { name: f.name }).catch(failed);
        else if (what === "share") give(f, true);
        else if (what === "name") rename(f);
        else drop([f]);
      }
    });
    $(".film-screen", box).addEventListener("click", () => (player.playing ? player.pause() : player.play()));
    line.addEventListener("input", () => { player.pause(); player.seek(Number(line.value) * T); });
    box.addEventListener("keydown", (ev) => {
      if (ev.key === " " && !ev.target.closest("footer")) {
        ev.preventDefault();
        player.playing ? player.pause() : player.play();
      } else if (["ArrowLeft", "ArrowRight"].includes(ev.key) && ev.target !== line) {
        ev.preventDefault();
        player.seek(player.at + (ev.key === "ArrowRight" ? 5 : -5) * T);
      }
    });
    box.showModal();
    go.focus();
    sized.observe(screen);
    lib.media(sources, { name: f.name }).then((media) => {
      if (seen?.box !== box) return;
      const [plan, id] = cutCore.addMedia({ ...cutCore.create("wide", media.fps > 34 ? 60 : 30), w: Math.round(media.w / 2) * 2, h: Math.round(media.h / 2) * 2 }, media);
      player.set({ ...cutCore.insert(plan, [cutCore.partOf(plan, id)]), loud: false });
      fit();
      player.play();
    }, (err) => toast(String(err?.message || err), true));
  }
  function leaveWatch() {
    if (!seen) return;
    const { box, player, sized } = seen;
    seen = null;
    sized.disconnect();
    player.close();
    box.remove();
  }

  // ——— What can be done with a film ———
  const failed = (err) => toast(String(err?.message || err), true);
  const byName = (name) => list.films.find((f) => f.name === name);
  function rename(f) {
    dialog("Название ролика", `<form class="stack" data-film-name="${e(f.name)}"><label>Название<input name="to" maxlength="120" required autocomplete="off" value="${e(stem(f.name))}"></label><div class="actions"><button class="btn primary">${icon("check")}Сохранить</button><button type="button" class="btn" data-action="close">Отмена</button></div></form>`);
    $("#dialog-view input").select();
  }
  function drop(all) {
    const one = all.length === 1;
    dialog(one ? "Удалить запись?" : "Удалить записи?", `<div class="stack"><p>${one ? `«${e(nameOf(all[0]))}» уйдёт` : `${plural(all.length, ["запись уйдёт", "записи уйдут", "записей уйдут"])}`} ${phone() ? "насовсем" : "в корзину: оттуда можно вернуть"}. Ролики, где есть ${one ? "эта запись" : "эти записи"}, потеряют картинку.</p><div class="actions"><button type="button" class="btn danger" data-film-drop="${e(JSON.stringify(all.map((f) => f.name)))}">${icon("trash")}Удалить</button><button type="button" class="btn" data-action="close">Отмена</button></div></div>`);
  }
  // A list of actions under a button, the same as in the editor.
  function menu(b, items) {
    const at = b.getBoundingClientRect(), host = { el: document.body, shut: null };
    cutEditor.Cut.prototype.menu.call(host, at.right - 180, at.bottom + 4, items, b);
  }
  async function settings() {
    dialog("Запись игры", `<div class="stack">${keys()}<div id="film-settings" class="stack">${skeletons(2, "row")}</div></div>`);
    const seq = s.dialogSeq, voices = await invoke("film_voices").catch(() => ({ all: [], chosen: null }));
    if (seq !== s.dialogSeq) return;
    $("#film-settings").innerHTML = `<label>Микрофон<select data-film-voice><option value="">Обычный микрофон Windows</option>${voices.all.map((v) => `<option value="${e(v.id)}"${v.id === voices.chosen ? " selected" : ""}>${e(v.name)}</option>`).join("")}</select><small class="faint">Записывать ли голос, выбирается в игре: правый Shift, «Удобство», «Запись видео», «Писать микрофон». Голос ложится отдельной дорожкой, его громкость меняется потом.</small></label>
      <div class="stack"><b>Куда сохранять</b><p class="film-folder">${e(list.folder)}</p><div class="actions"><button type="button" class="btn small" data-films="folder-other">${icon("folder")}Другая папка</button>${list.usual ? "" : `<button type="button" class="btn small" data-films="folder-usual">${icon("undo")}Обычная папка</button>`}</div><small class="faint">${freeWords()}. Минута записи занимает примерно 100 МБ.</small></div>`;
  }
  const act = {
    settings,
    feed: () => openSite("/mtock/"),
    folder: () => invoke("film_show"),
    new: () => edit({ plan: cutCore.create("tall", 60), shelf: "film" }),
    own: async () => {
      const files = await lib.pick();
      if (files.length) await make(files);
    },
    rest: () => { many += 24; draw(); },
    "about-play": () => serverDialog(about),
    "about-none": () => { about = null; draw(); },
    none: () => { picked.clear(); draw(); },
    make: (d) => make(d.name ? [byName(d.name)] : list.films.filter((f) => picked.has(f.name)).reverse()),
    drop: () => drop(list.films.filter((f) => picked.has(f.name))),
    open: async (d) => {
      const plan = cutCore.fix(await invoke("cut_read", { id: d.id }));
      if (!plan) throw Error("Этот ролик повреждён и не открывается");
      await edit({ plan, id: d.id, shelf: "ready" });
    },
    more: (d, b) => {
      const f = byName(d.name);
      menu(b, [["play", "Смотреть", "", () => watch(f)], ["edit", "Переименовать", "", () => rename(f)], ...(phone() ? [["image", "Сохранить в галерею", "", () => give(f, false)], ["external", "Поделиться", "", () => give(f, true)]] : [["folder", "Показать в папке", "", () => invoke("film_show", { name: f.name }).catch(failed)]]), null, ["trash", "Удалить", "", () => drop([f])]]);
    },
    "plan-more": (d, b) => {
      const p = list.plans.find((x) => x.id === d.id);
      menu(b, [
        ["edit", "Править", "", () => act.open(d).catch(failed)],
        ["copy", "Сделать копию", "", async () => {
          try {
            const plan = await invoke("cut_read", { id: d.id });
            await invoke("cut_keep", { id: null, plan: { ...plan, title: `${plan.title || "Ролик"}, копия` } });
            again();
          } catch (err) { failed(err); }
        }], null,
        ["trash", "Удалить", "", () => dialog("Удалить работу?", `<div class="stack"><p>«${e(p.title || "Без названия")}» удалится насовсем. Записи игры и сохранённые файлы останутся.</p><div class="actions"><button type="button" class="btn danger" data-plan-drop="${e(d.id)}">${icon("trash")}Удалить</button><button type="button" class="btn" data-action="close">Отмена</button></div></div>`)],
      ]);
    },
    "folder-other": async () => { if (await invoke("film_folder", { usual: false })) await moved(); },
    "folder-usual": async () => { await invoke("film_folder", { usual: true }); await moved(); },
  };
  async function moved() {
    await read();
    if (s.tab === "films" && !cut) draw();
    await settings();
  }

  // ——— The editor ———
  /** Opens the editor in the place of the page. */
  async function edit({ plan, id = null, shelf = "film" }) {
    await load();
    leaveWatch();
    if (!(await leave())) return null;
    if (s.tab !== "films") await navigate("films");
    // Another page was opened while the old film was being kept.
    if (s.tab !== "films" || cut) return null;
    close();
    s.viewSeq++;
    document.body.classList.add("is-cutting");
    cut = new cutEditor.Cut($("#view"), { plan, id, shelf, lib });
    window.cutNow = cut;
    // A banner made in a moment needs the player's link. Without an answer it leads to the page of the launcher.
    cut.linked = s.user && saved("film-link")?.user !== s.user ? Promise.race([lib.links(), new Promise((go) => setTimeout(go, 2500))]).catch(() => {}) : null;
    return cut;
  }
  /** One press: the recordings become a finished film, and it plays. */
  async function make(files) {
    const all = files.filter(Boolean);
    if (!all.length) return;
    await load();
    const marks = all.flatMap((f) => f.note?.marks || []), kinds = marks.map((m) => m.kind), kind = kinds.includes("win") || kinds.includes("totem") ? "win" : kinds.includes("death") ? "fun" : "fast";
    const of = await edit({ plan: cutCore.create("tall", 60), shelf: "ready" });
    if (!of) return;
    const fresh = await of.add(all);
    if (about) of.panel.ready = { words: { nick: s.nick || "", title: about.title.slice(0, 40), server: lib.servers()[0] }, seconds: null, music: undefined };
    // Without a single picture there is nothing to make a film of.
    if (fresh.length && !of.closed && of.plan.main.some((p) => p.kind === "film")) await of.panel.makeReady(about ? "server" : kind);
    picked.clear();
  }
  /** The page of films as a link of the site opens it: by itself, or for a film about one server. */
  async function wanted(id) {
    if (id) {
      const r = await invoke("browse", { section: "servers", query: { id: Number(id) } });
      if (!r.items?.length) throw Error("Публикация недоступна на mcDev");
      [about] = r.items;
    }
    if (s.tab === "films" && !cut) {
      leaveWatch();
      await again();
    } else await navigate("films");
  }
  /** The work that is lost when the editor or the launcher closes now, in words; nothing while there is none. */
  function work() {
    const out = cut?.out;
    if (!out?.risks) return null;
    const done = Math.floor((out.at || 0) * 100);
    return { words: `Ролик ${out.phase === "send" ? "отправляется на mcDev" : "сохраняется"}${done ? `, готово ${done}%` : ""}.`, over: out.over };
  }
  /** Asks before the editor goes in the middle of that work. Whoever stays loses nothing. */
  async function mayLeave() {
    const now = work();
    if (!now) return true;
    const { out } = cut,
      answer = choose("Ролик ещё не готов", `<p>${e(now.words)} Если уйти сейчас, придётся начать это заново. Сам ролик останется в редакторе.</p>`, [["stay", "Остаться", "film"], ["go", "Уйти и отменить", "close"]]),
      seq = s.dialogSeq;
    if (await Promise.race([answer.then((say) => say === "go"), now.over.then(() => null)])) return true;
    // It has ended while the question stood there, and there is nothing to ask any more.
    if (seq === s.dialogSeq && $("#dialog").open) {
      close();
      if (out.step !== "done") return false;
      toast(out.posted?.message || "Ролик сохранён");
      return true;
    }
    return false;
  }
  /** The editor closes and keeps the film. Says whether it has: a film that is being saved may keep the player there. */
  async function leave() {
    if (!cut) return true;
    const was = cut;
    if (!(await mayLeave())) return false;
    // Two links may have come one after another.
    if (cut !== was) return !cut;
    cut = window.cutNow = null;
    document.body.classList.remove("is-cutting");
    await was.close();
    // The page has been left for another one: that one stands there already.
    if (was.el.isConnected) was.el.remove();
    await read().catch(() => {});
    return true;
  }

  // ——— Events ———
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-films], .films [data-film], [data-film-drop], [data-plan-drop]");
    if (!b) return;
    const d = b.dataset;
    let work;
    if (d.films) work = act[d.films]?.(d, b);
    else if (d.film) watch(byName(d.film));
    else if (d.planDrop) {
      close();
      work = invoke("cut_remove", { id: d.planDrop }).then(again);
    } else {
      close();
      work = (async () => {
        for (const name of JSON.parse(d.filmDrop)) {
          await invoke("film_remove", { name });
          picked.delete(name);
        }
        await again();
      })();
    }
    Promise.resolve(work).catch(failed);
  });
  document.addEventListener("change", (ev) => {
    const d = ev.target.dataset || {};
    if (d.pick) {
      picked[ev.target.checked ? "add" : "delete"](d.pick);
      ev.target.closest(".film-card").classList.toggle("is-picked", ev.target.checked);
      picks();
    } else if (ev.target.matches?.("[data-film-voice]")) invoke("film_voice", { id: ev.target.value || null }).catch(failed);
  });
  document.addEventListener("submit", (ev) => {
    const name = ev.target.dataset?.filmName;
    if (!name) return;
    ev.preventDefault();
    invoke("film_rename", { name, to: ev.target.elements.to.value.trim() }).then(() => { close(); return again(); }).catch((err) => {
      $("#dialog-status").textContent = String(err?.message || err);
      $("#dialog-status").className = "error";
    });
  });
  document.addEventListener("scroll", () => paint(), true);

  /** Hears what the game and the system bring: called once when the launcher has started. */
  async function start(events) {
    await events.listen("films", () => again());
    await events.listen("film", ({ payload }) => {
      fresh = payload?.name || "";
      again();
    });
    await events.listen("film-fallen", async () => {
      try {
        const files = await invoke("film_fallen");
        if (!files.length) return;
        if (cut) return void (await cut.add(files, { over: cut.panel.over }));
        if (s.tab === "films") await make(files);
      } catch (err) { failed(err); }
    });
    // The game asked for this window: the player has pressed «Показать» there.
    if (window.films === true || new URLSearchParams(location.search).has("films")) await navigate("films");
  }
  return { open, leave, start, edit, make, again, wanted, get cut() { return cut; }, get work() { return work(); } };
})();
