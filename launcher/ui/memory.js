/* The memory of a game. One panel serves the profile, a game that fell for want of memory and a
   computer with no room for a second one. A change is kept at once and counts from the next start;
   the bar shows what that start would really get. */
const memory = (() => {
  const gb = (mb) => `${(mb / 1024).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ГБ`;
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
      ["rest", phone() ? "Система и приложения" : "Система и программы", busy],
      [lent ? "disk" : "profiles", lent ? "Игра, память с диска" : "Игра", lent ? heap : here],
      ["short", phone() ? "Потеснит приложения" : "Потеснит программы", lent ? 0 : real - here],
      ["free", "Свободно", m.free - here],
    ].filter((x) => x[2] > 0);
    return `<div class="space-bar" aria-hidden="true">${parts.map(([k, , v]) => `<span class="space-seg ${k}" data-css="flex-grow:${v}"></span>`).join("")}</div>
      <div class="space-legend">${parts.map(([k, label, v]) => `<span><i class="space-dot ${k}"></i>${label} · ${gb(v)}</span>`).join("")}</div>`;
  }
  function note(m, heap) {
    const lent = m.start.disk || disk(m);
    if (heap > m.safe && !lent)
      return ["warn", `Больше ${gb(m.safe)} отдавать не стоит: ${phone() ? "Android закроет игру, когда памяти не останется другим приложениям" : "системе и другим программам останется слишком мало, и всё начнёт подвисать"}.`];
    if (gets(m, heap) < heap)
      return ["warn", `Свободно ${gb(m.free)}, поэтому игра получит ${gb(gets(m, heap))} вместо ${gb(heap)}. Закройте браузер и другие программы, и памяти у неё будет больше.`];
    if (m.past?.tight) return ["warn", `В прошлый раз игре было тесно: она заняла ${gb(m.past.used)}.`];
    const about = m.mods ? `Сборкам на ${plural(m.mods, ["мод", "мода", "модов"])} обычно нужно ${gb(m.need)}` : `Игре без модов хватает ${gb(m.need)}`;
    const least = m.auto < m.need ? `, но здесь без вреда для системы можно отдать ${gb(m.auto)}` : "";
    return [heap < m.need * 0.6 ? "warn" : "", `${about}${least}.${m.past ? ` В прошлый раз игра заняла ${gb(m.past.used)}.` : ""}`];
  }
  function diskRow(m, id) {
    const d = m.disk;
    const text =
      d.hinder === "java"
        ? "Этой версии недоступна: до Minecraft 1.17 игра работает на старой Java."
        : d.hinder === "room"
          ? `Нужно ${gb(given(m) + 2048)} свободного места на диске, сейчас ${gb(d.free)}.`
          : `Игра хранит память в файле на диске, и Windows не отказывает ей, когда оперативной мало.${d.way === "auto" ? (m.start.disk ? " Сейчас нужна, поэтому включена." : " Включится сама, когда понадобится.") : ""}${d.slow ? " Диск здесь жёсткий, игра будет подвисать: лучше увеличить файл подкачки." : ""}`;
    const ways = { auto: "Авто", always: "Всегда", never: "Никогда" };
    const seg = Object.entries(ways)
      .map(([way, label]) => `<button type="button" data-mem="disk" data-id="${e(id)}" data-value="${way}" aria-pressed="${d.way === way}"${d.hinder === "java" ? " disabled" : ""}>${label}</button>`)
      .join("");
    return row("Память с диска", text, `<div class="seg" role="group" aria-label="Память с диска">${seg}</div>`);
  }
  function pageText(g) {
    if (g.kind === "off") return "Выключен. Когда оперативная память кончается, Windows закрывает игру.";
    if (g.kind === "fixed") return `Ограничен ${gb(g.most)}. Когда он заполнится, Windows откажет игре в памяти.`;
    const low = g.most - g.now < 4096 && g.free < 12288;
    return `Сейчас ${gb(g.now)}, при нехватке памяти Windows сама увеличит его до ${gb(g.most)}.${low ? ` На диске ${e(g.disk)}: свободно ${gb(g.free)}: освободите место, чтобы файл мог расти.` : ""}`;
  }
  const pageRow = (m, id) =>
    row(
      "Файл подкачки Windows",
      pageText(m.page) + (m.page.offer ? " Windows спросит разрешение администратора." : ""),
      m.page.offer ? button("page", id, `Увеличить до ${gb(m.page.offer)}`, "primary") : `<span class="space-size">${icon("check")}</span>`,
    );
  function phoneRow(m, id) {
    const l = m.lent;
    const where = l.place ? `Настройки → ${e(l.place)}.` : `В настройках телефона найдите «${e(l.name || "расширение ОЗУ")}» или «виртуальная память».`;
    const now = l.total ? ` Сейчас такой памяти ${gb(l.total)}, свободно ${gb(l.free)}.` : "";
    return row(`${e(l.name || "Расширение памяти")}`, `Телефон отдаёт под память часть хранилища, и Android реже закрывает тяжёлые сборки. ${where}${now}`, button("settings", id, icon("smartphone") + "Открыть настройки"));
  }
  function panel(m, id) {
    const heap = given(m);
    const part = (mb) => `${Math.max(0, Math.min(100, ((mb - m.least) / Math.max(1, m.most - m.least)) * 100)).toFixed(1)}%`;
    const [tone, said] = note(m, heap);
    return `<div class="space-total">${icon("memory")}<strong>${gb(m.total)}</strong><span>памяти ${phone() ? "в телефоне" : "в компьютере"} · свободно ${gb(m.free)}</span></div>
      <div class="mem-bar">${bar(m, heap)}</div>
      <div class="hub-opt mem-size"><label class="hub-opt-name" for="mem-heap">Память для игры<b><span id="mem-out">${gb(heap)}</span>${m.heap == null ? `<small>авто</small>` : ""}</b></label>
        <input type="range" id="mem-heap" min="${m.least}" max="${m.most}" step="256" value="${heap}" aria-valuetext="${gb(heap)}">
        <span class="mem-scale" aria-hidden="true" data-css="--safe:${part(m.safe)};--need:${part(m.need)}"><i></i></span>
        <p class="mem-note ${tone}" id="mem-note">${said}</p>
        ${m.heap == null ? "" : `<div class="actions">${button("auto", id, `${icon("rotate-ccw")}Вернуть авто: ${gb(m.auto)}`, "ghost")}</div>`}</div>
      ${m.disk ? diskRow(m, id) + pageRow(m, id) : ""}${m.lent ? phoneRow(m, id) : ""}
      <p class="muted hub-small">Сохраняется сразу и действует со следующего запуска игры.</p>`;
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
    dialog(`Память игры «${p.name}»`, `<div id="mem" class="stack">${skeletons(3, "row")}</div>`, "wide");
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
    if (why === "game" && m.more) list.push([`Дать игре ${gb(m.more)} вместо ${gb(given(m))}`, disk(m) && m.more > m.safe ? "Чего не хватит в оперативной памяти, возьмётся с диска" : "Памяти этого устройства на это хватит", "give", label("Дать"), m.more]);
    if (why === "system" && disk(m) && !m.start.disk) list.push(["Взять память с диска", m.disk.slow ? "Диск жёсткий: игра запустится, но будет подвисать" : "Игра хранит память в файле и не упирается в отказ Windows", "disk-play", label("Взять"), "always"]);
    if (m.page?.offer) list.push([`Увеличить файл подкачки до ${gb(m.page.offer)}`, "Поможет всем программам. Windows спросит разрешение администратора", "page", "Увеличить", ""]);
    if (why === "system" && m.lent) list.push([m.lent.name ? `Включить «${e(m.lent.name)}»` : "Расширить память телефона", "Телефон отдаст под память часть хранилища", "settings", "Открыть настройки", ""]);
    return list.map(([title, text, act, name, value], i) => row(title, text, button(act, id, name, i ? "" : "primary", value))).join("");
  }
  async function fell(seq, id, why) {
    const m = await state(id);
    const box = $("#short");
    if (seq !== s.dialogSeq || !box) return;
    // A game that stood still while the computer had nothing left: memory from the disk is what it waited for.
    const list =
      why === "busy"
        ? row("Закройте браузер и другие программы", `Пока игра шла, свободная память кончилась, и Windows перекладывала её на диск. Сейчас свободно ${gb(m.free)}.`, "")
        : offers(m, id, why, (word) => `${word} и запустить`);
    box.innerHTML = `${list}<div class="actions">${button("open", id, icon("memory") + "Память игры")}</div>`;
    box.hidden = false;
    if (list && why !== "busy") $("[data-action=repair-and-play]")?.classList.remove("primary");
  }

  const quiet = () => saved("memory-quiet") || {};
  const card = (id, title, text, later, value, list = "") => {
    const box = $("#advice");
    box.innerHTML = `<span class="resume-icon">${icon("memory")}</span><div><strong>${title}</strong><small>${text}</small></div><button type="button" class="icon-btn" data-mem="later" data-id="${e(later)}" data-value="${value}" aria-label="Не сейчас" title="Не сейчас">${icon("close")}</button><div class="resume-actions">${list}${button("open", id, "Настроить")}</div>`;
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
    card(id, `Свободно всего ${gb(m.free)} памяти`, `Закройте браузер и другие программы, пока «${named(id)}» загружается: так игра не зависнет.`, later, given(m));
  }
  // A game that ended well but had it tight says so once for each size of its memory. One that had
  // only a part of it gets the rest with the next start by itself.
  async function after(id) {
    const m = await state(id);
    const box = $("#advice");
    if (!box || !m.past?.tight || m.past.of || quiet()[id] === given(m) || s.games.length) return;
    const list = m.more ? button("give", id, `Дать ${gb(m.more)}`, "primary", m.more) : disk(m) && m.disk.way !== "always" ? button("disk", id, "Взять память с диска", "primary", "always") : m.lent ? button("settings", id, "Расширить память", "primary") : "";
    if (!list) return;
    card(id, `«${named(id)}» не хватает памяти`, `Игра заняла ${gb(m.past.used)} из ${gb(given(m))}: от этого бывают паузы и вылеты.`, id, given(m), list);
  }
  const hide = () => {
    const box = $("#advice");
    if (box) box.hidden = true;
  };

  async function more(id, computer) {
    let done;
    await job(async () => {
      if (computer) showActivity("Windows спрашивает разрешение изменить файл подкачки…");
      done = await invoke("memory_more");
      if (computer) toast(done ? "Файл подкачки увеличен, можно играть" : "Готово. Новый размер заработает после перезагрузки компьютера");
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
      return toast(m.start.disk ? "Со следующего запуска память игры берётся с диска" : `Со следующего запуска у игры ${gb(given(m))} памяти`);
    }
    if (mem === "disk") return save(id, { disk: value });
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-mem]");
    if (b) act(b).catch(failure);
  });

  return { open, state, fell, before, after, hide, disk };
})();
