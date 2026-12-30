/* The worlds of the builds: what a player has built goes to another build, is copied there, is put
   into an archive or comes from one. What the launcher does with the files is in worlds.rs. */
const saves = (() => {
  const MORE = 6;
  const modes = { survival: "Выживание", creative: "Творчество", adventure: "Приключение", spectator: "Наблюдатель", hardcore: "Хардкор" };
  const phone = () => s.os === "android";
  let builds = [],
    now = "",
    all = false;

  const build = (id = now) => builds.find((b) => b.id === id);
  const world = (id, folder) => build(id)?.worlds.find((w) => w.folder === folder);
  const two = (n) => String(n).padStart(2, "0");
  // The game names its own archives by the clock of the player in the same way.
  const stamp = (d = new Date()) =>
    `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}`;
  const when = (at) => {
    if (!at) return "";
    const d = new Date(at),
      days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5),
      time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    return days === 0 ? `сегодня, ${time}` : days === 1 ? `вчера, ${time}` : d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", ...(days > 300 ? { year: "numeric" } : {}) });
  };
  // «2026-12-29_14-32-10_Дом.zip» is an archive of «Дом».
  const plain = (file) => file.replace(/\.zip$/i, "").replace(/^\d{4}(-\d\d){2}_\d\d(-\d\d){2}_(?=.)/, "");

  const button = (act, text, sign, set = {}, cls = "", off = false) =>
    `<button type="button" class="btn small ${cls}" data-save="${act}"${Object.entries(set)
      .map(([k, v]) => ` data-${k}="${e(v)}"`)
      .join("")}${off ? " disabled" : ""}>${icon(sign)}${text}</button>`;
  // Beside the main button there is room only for a sign.
  const sign = (act, text, picture, set, cls = "", off = false) =>
    `<button type="button" class="icon-btn ${cls}" data-save="${act}"${Object.entries(set)
      .map(([k, v]) => ` data-${k}="${e(v)}"`)
      .join("")} aria-label="${e(text)}" title="${e(text)}"${off ? " disabled" : ""}>${icon(picture)}</button>`;

  const about = (w) =>
    w.damaged
      ? "Описание мира повреждено: игра предложит вернуть его из запасной копии"
      : [w.game && `Minecraft ${e(w.game)}`, modes[w.mode], w.cheats && w.mode !== "creative" ? "с командами" : "", size(w.bytes)].filter(Boolean).join(" · ");
  const card = (w, side, place = "") =>
    `<div class="save-row"><span class="save-picture">${w.picture ? `<img src="${e(w.picture)}" alt="">` : art("grass")}</span><div class="save-text"><strong>${e(w.title)}</strong><small>${about(w)}</small><small>${[place, w.played ? `играли ${when(w.played)}` : ""].filter(Boolean).join(" · ")}</small></div><div class="save-actions">${side}</div></div>`;

  function draw() {
    const box = $("#saves"),
      b = build();
    if (!box || !b) return;
    const off = b.open;
    const own = b.worlds
      .map((w) => {
        const set = { of: b.id, world: w.folder };
        return card(
          w,
          button("send", "Перенести", "upload", set, "primary", off) +
            sign("pack", `Сохранить архив мира «${w.title}»`, "save", set, "", off) +
            sign("name", `Переименовать мир «${w.title}»`, "pen", set, "", off || w.damaged) +
            sign("remove", `Удалить мир «${w.title}»`, "trash", set, "danger", off),
        );
      })
      .join("");
    const others = builds.filter((x) => x.id !== b.id).flatMap((x) => x.worlds.map((w) => ({ x, w })));
    others.sort((a, c) => c.w.played - a.w.played);
    const shown = all ? others : others.slice(0, MORE);
    const there = shown.map(({ x, w }) => card(w, button("here", "Скопировать сюда", "copy", { of: x.id, world: w.folder }, "", off || x.open), `из «${e(x.name)}»`)).join("");
    const kept = b.copies
      .map(
        (c) =>
          `<div class="save-row is-copy"><span class="save-picture">${art("chest")}</span><div class="save-text"><strong>${e(plain(c.file))}</strong><small>Архив · ${size(c.bytes)} · ${when(c.made)}</small></div><div class="save-actions">${button("back", "Вернуть", "undo", { file: c.file }, "", off)}${sign("give", phone() ? "Сохранить архив на телефон" : "Показать архив в папке", phone() ? "download" : "folder", { file: c.file })}${sign("unkeep", `Удалить архив ${c.file}`, "trash", { file: c.file }, "danger")}</div></div>`,
      )
      .join("");
    const choice = builds.length > 1 ? `<label class="save-build">Сборка<select data-save-build>${builds.map((x) => `<option value="${e(x.id)}"${x.id === b.id ? " selected" : ""}>${e(x.name)} · ${e(x.game)}${x.worlds.length ? ` · ${plural(x.worlds.length, ["мир", "мира", "миров"])}` : ""}</option>`).join("")}</select></label>` : "";
    box.innerHTML = `<div class="save-head">${choice}${button("bring", "Добавить из архива", "plus", {}, "", off)}</div>
      ${off ? `<p class="save-note warn">Minecraft с этой сборкой открыт. Закройте игру, чтобы переносить и менять её миры.</p>` : ""}
      ${own ? `<div class="save-list">${own}</div>` : `<div class="empty">${art("grass")}<p>В этой сборке миров пока нет.${others.length ? " Скопируйте мир из другой сборки, он ниже." : " Они появятся здесь, когда вы создадите мир в игре."}</p></div>`}
      ${kept ? `<h4>Архивы миров</h4><div class="save-list">${kept}</div>` : ""}
      ${there ? `<h4>Миры других сборок</h4><div class="save-list">${there}</div>${others.length > shown.length ? `<div class="actions">${button("all", `Показать ещё ${others.length - shown.length}`, "chevron-down")}</div>` : ""}` : ""}`;
  }

  async function open(id = now) {
    now = id || active()?.id || s.profiles[0]?.id || "";
    all = false;
    dialog("Миры", `<div id="saves" class="stack">${skeletons(4, "row")}</div>`, "wide");
    await look();
  }
  async function look() {
    const seq = s.dialogSeq;
    try {
      const got = await invoke("world_list");
      if (seq !== s.dialogSeq || !$("#saves")) return;
      builds = got;
      if (!build()) now = builds[0]?.id || "";
      if (now) draw();
      else $("#saves").innerHTML = `<div class="empty">${art("grass")}<p>Сначала создайте профиль или поставьте сборку: миры живут в них.</p></div>`;
    } catch (err) {
      if (seq === s.dialogSeq && $("#saves")) $("#saves").innerHTML = `<p class="faint">${e(String(err?.message || err))}</p>`;
    }
  }

  /** Long work closes the window, and the list comes back with what has changed. */
  async function work(task, id = now) {
    let bad = null;
    close();
    await job(task, (err) => {
      bad = err;
    });
    await open(id);
    if (bad) failure(bad);
  }

  // What awaits the world there, in words. The last part tells whether the world itself may go.
  function words(fit, w, to, same) {
    if (same) return [["", "Рядом появится вторая копия этого мира: в ней можно пробовать что угодно."]];
    const out = [];
    if (fit.older) out.push(["warn", `Мир сохранён в Minecraft ${e(w.game)}, а сборка на ${e(to.game)}. Старая игра такой мир не откроет или испортит, поэтому отправить можно только копию.`]);
    else if (fit.newer) out.push(["", `Minecraft ${e(to.game)} обновит мир, и в ${e(w.game)} он уже не вернётся. При переносе лаунчер сам сохранит архив прежнего мира.`]);
    else if (fit.unknown) out.push(["warn", `Не удалось сравнить версии мира и сборки: ${e(w.game || "неизвестная")} и ${e(to.game)}. Надёжнее отправить копию.`]);
    const n = fit.lacks.length;
    if (n)
      out.push(["warn", `В сборке нет ${n === 1 ? "мода" : "модов"}: ${fit.lacks.slice(0, 6).map(e).join(", ")}${n > 6 ? ` и ещё ${n - 6}` : ""}. ${n === 1 ? "Его" : "Их"} блоки, предметы и существа пропадут из мира.`]);
    if (!out.length) out.push(["", "Версия игры та же, и все моды с блоками и предметами на месте."]);
    return out;
  }

  function send(of, folder) {
    const w = world(of, folder),
      from = build(of);
    if (!w) return;
    // The nearest build goes first: of the same version of the game, then the rest as they stand.
    const places = [...builds.filter((b) => b.id !== of && !b.open).sort((a, b) => (b.game === w.game) - (a.game === w.game)), from];
    dialog(
      `Куда отправить «${w.title}»?`,
      `<form id="save-send" class="stack" data-of="${e(of)}" data-world="${e(folder)}"><label>Сборка<select name="to">${places
        .map((b) => `<option value="${e(b.id)}">${b === from ? "Эта же: сделать копию" : `${e(b.name)} · ${e(b.game)}`}</option>`)
        .join("")}</select></label><div id="save-fit" class="stack" aria-live="polite"></div><div class="actions"></div></form>`,
    );
    return weigh();
  }
  async function weigh() {
    const form = $("#save-send");
    if (!form) return;
    const { of, world: folder } = form.dataset,
      to = build(form.elements.to.value),
      same = to.id === of;
    const box = $("#save-fit"),
      buttons = form.querySelector(".actions");
    box.innerHTML = `<p class="faint">Сверяем версии и моды…</p>`;
    buttons.innerHTML = "";
    const fit = same ? { lacks: [] } : await invoke("world_fit", { from: of, world: folder, to: to.id });
    // The player may have chosen another build meanwhile, or gone away.
    if ($("#save-send") !== form || form.elements.to.value !== to.id) return;
    box.innerHTML = words(fit, world(of, folder), to, same)
      .map(([bad, text]) => `<p class="save-note ${bad}">${text}</p>`)
      .join("");
    const set = { of, world: folder, to: to.id };
    // What is lost there is lost only in the copy.
    const safe = !fit.older && !fit.unknown && !fit.lacks.length;
    const copied = button("copy", same ? "Сделать копию" : "Скопировать", "copy", set, same || !safe ? "primary" : "");
    const moved = same || fit.older ? "" : button("move", "Перенести", "upload", set, safe ? "primary" : "");
    buttons.innerHTML = safe ? moved + copied : copied + moved;
  }
  const carry = (of, folder, to, moves) => {
    const title = world(of, folder)?.title || folder,
      name = build(to)?.name || "";
    return work(async () => {
      await invoke("world_send", { from: of, world: folder, to, moves, at: stamp() });
      toast(of === to ? `Готово: рядом с миром «${title}» появилась копия` : moves ? `Мир «${title}» теперь в сборке «${name}»` : `Копия мира «${title}» в сборке «${name}»`);
    }, to);
  };

  function rename(of, folder) {
    const w = world(of, folder);
    if (!w) return;
    dialog(
      "Название мира",
      `<form id="save-name" class="stack" data-of="${e(of)}" data-world="${e(folder)}"><label>Название<input name="name" required maxlength="64" value="${e(w.title)}" autofocus></label><button class="btn primary">${icon("check")}Сохранить</button></form>`,
    );
  }

  async function act(b) {
    const { save, of, world: folder, to, file } = b.dataset;
    if (save === "open") return open(b.dataset.id);
    if (save === "all") {
      all = true;
      return draw();
    }
    if (save === "send") return send(of, folder);
    if (save === "here") return carry(of, folder, now, false);
    if (save === "copy" || save === "move") return carry(of, folder, to, save === "move");
    if (save === "name") return rename(of, folder);
    if (save === "pack")
      return work(async () => {
        const made = await invoke("world_pack", { profile: of, world: folder, at: stamp() });
        const given = await invoke("world_give", { profile: of, file: made });
        toast(phone() && !given ? "Архив остался в лаунчере, он в этом же окне" : "Архив мира сохранён");
      });
    if (save === "back")
      return work(async () => {
        await invoke("world_unpack", { profile: now, file });
        toast(`Мир «${plain(file)}» вернулся отдельным миром`);
      });
    if (save === "give") {
      if (await invoke("world_give", { profile: now, file })) if (phone()) toast("Архив сохранён");
      return;
    }
    if (save === "bring") {
      // The window for the choice of a file comes first: without a file nothing happens.
      let got = [];
      const id = now;
      await job(async () => {
        showActivity("Выберите архив с миром");
        got = await invoke("world_bring", { profile: id });
        if (got.length) toast(got.length === 1 ? `Мир «${got[0]}» добавлен` : `Добавлено: ${plural(got.length, ["мир", "мира", "миров"])}`);
      });
      if (got.length && $("#saves")) await look();
      return;
    }
    if (save === "remove") {
      const w = world(of, folder);
      const say = await choose(`Удалить мир «${w.title}»?`, `<p>${size(w.bytes)}${w.played ? `, играли ${when(w.played)}` : ""}.</p><p class="faint">${phone() ? "Вернуть его будет нельзя. Если жалко, сначала сохраните архив." : s.os === "windows" ? "Windows положит его в корзину. Очень большой мир может туда не поместиться, тогда он удалится сразу." : "Мир уйдёт в корзину: оттуда его можно вернуть."}</p>`, [
        ["keep", "Оставить"],
        ["remove", "Удалить", "trash"],
      ]);
      if (say === "remove")
        return work(async () => {
          await invoke("world_remove", { profile: of, world: folder });
          toast(`Мир «${w.title}» удалён`);
        });
      return open();
    }
    if (save === "unkeep") {
      const say = await choose("Удалить архив?", `<p>${e(file)}</p>`, [
        ["keep", "Оставить"],
        ["remove", "Удалить", "trash"],
      ]);
      if (say === "remove") await invoke("world_unkeep", { profile: now, file });
      return open();
    }
  }

  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-save]");
    if (b) act(b).catch(failure);
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.matches?.("[data-save-build]")) {
      now = ev.target.value;
      all = false;
      draw();
      $("[data-save-build]")?.focus({ preventScroll: true });
    } else if (ev.target.closest?.("#save-send")) weigh().catch(failure);
  });
  document.addEventListener("submit", (ev) => {
    const form = ev.target;
    if (form.id !== "save-name" && form.id !== "save-send") return;
    ev.preventDefault();
    if (form.id === "save-send") return form.querySelector(".actions .primary")?.click();
    const { of, world: folder } = form.dataset;
    invoke("world_rename", { profile: of, world: folder, name: form.elements.name.value })
      .then(() => open(of))
      .catch(failure);
  });

  return { open };
})();
