// Made of ../closet.js by "go run ./cmd/words launcher": change that file, not this one.
"use strict";
// The wardrobe: the shelves of the forum on the right, the player who tries things on on
// the left, and under the player what can be done with the chosen thing: put it on, set it
// up, buy it. Chests open in a dialog of their own.
const closet = (() => {
  // All shelves together: the forum chooses and sends them in portions, for there are too many to hold.
  const ALL = { key: "all", title: "All items", shelves: [{ key: "all", title: "All items", icon: "grid" }] };
  const SKINS = { key: "skins", title: "Skins and capes", shelves: [{ key: "skin", title: "Skins", icon: "shirt" }, { key: "cloak", title: "Capes of the catalog", icon: "flag" }] };
  // The two catalogues of pictures, which are found by a description.
  const LOOKS = {
    skin: { section: "skins", ask: "A red-haired girl in a cap", name: "Skin search by description", none: "There are no such skins", failed: "The skins did not load" },
    cloak: { section: "capes", ask: "Black with a dragon", name: "Search capes by description", none: "There are no such capes", failed: "The capes did not load" },
  };
  const SORTS = [["", "Best match"], ["popular", "Popular"], ["new", "New"]];
  const GROUP_ICONS = { all: "grid", garage: "car", visuals: "sparkles", look: "wings", clothes: "hat", actions: "emote", sets: "gift", skins: "user" };
  const FILTERS = [
    ["", "All"],
    ["mine", "Mine"],
    ["free", "Free"],
    ["level", "By subscription"],
  ];
  const ORDERS = [
    ["", "Usual order"],
    ["cheap", "Cheapest first"],
    ["dear", "Most expensive first"],
    ["popular", "By popularity"],
    ["viewed", "By views"],
    ["fine", "By quality"],
  ];
  // What the editor of the forum makes for a shelf.
  const MAKES = { wings: "wings", halo: "halo", aura: "aura", trail: "trail", swing: "swing", nick: "nick", cape: "cape", hat: "hat", face: "model", back: "model" };
  const LEVELS = { premium: "Premium", elite: "Elite" };
  const state = { shelf: "all", page: 0, more: false, found: 0, filters: [], loading: false, filter: "", words: "", theme: "", themes: [], order: "", shelves: [], items: [], picked: null, tune: "", colors: [], densities: {}, seq: 0, skins: [], sure: false, paint: null, unfolded: false, trials: null, from: {}, show: 0 };
  let saving = 0,
    sifting = 0;

  const groups = () => [ALL, ...state.shelves, SKINS];
  const whole = () => state.shelf === "all";
  const looks = () => LOOKS[state.shelf];
  const groupOf = (key) => groups().find((g) => g.shelves.some((x) => x.key === key)) || groups()[0];
  const shelfNow = () => groupOf(state.shelf).shelves.find((x) => x.key === state.shelf);
  const here = () => s.tab === "wardrobe" && !!$("#closet-items");
  const free = (x) => !Number(x.price) && !x.level && !x.exclusive && !x.club;
  const have = (x) => !!(x.owned || x.lent || x.ready || free(x));
  const nameOf = (x) => x.short || x.title;
  const quoted = (title) => `«${String(title).replaceAll("«", "„").replaceAll("»", "“")}»`;
  const plural = wordFor;
  const crystals = (n) => `${count(n)} ${plural(n, "crystal","crystals","crystals")}`;

  /* ——— The page ——— */
  function open(opts = {}) {
    if (opts.closet) state.shelf = opts.closet;
    state.show = opts.show || 0;
    if (!state.shelves.length) state.shelves = saved("shelves") || [];
    Object.assign(state, { picked: null, tune: "", filter: "", words: "", theme: "", sure: false, paint: null });
    $("#view").innerHTML = `<section class="wardrobe">
      <div class="dressing"><div class="dressing-scene">${backdrop.html()}${dresser.html()}${dresser.acts()}
        <button type="button" id="try-reset" class="try-chip" data-action="try-reset" title="Stop trying on" hidden>${icon("eye")}<span></span>${icon("close")}</button></div>
        <div class="dressing-panel" id="closet-panel"></div></div>
      <input hidden type="file" id="skin-input" accept="image/png">
      <section class="closet"><div id="closet-head"></div><div id="closet-bar"></div><div class="thing-grid" id="closet-items" aria-live="polite"></div><div class="more" id="closet-more"></div></section></section>`;
    dresser.stand({ ready: () => state.picked && dresser.present(state.picked.live) });
    dresser.load();
    nearEnd.disconnect();
    panel();
    fill();
    quests.load(120000).catch(() => {});
  }

  function head() {
    // Before the first answer only these two are known: no other shelf to show.
    const group = groups().find((g) => g.shelves.some((x) => x.key === state.shelf)) || { shelves: [] },
      box = $("#closet-head");
    if (!box) return;
    const make = group.key ? MAKES[state.shelf] || (state.shelf === "works" ? "model" : "") : "";
    const purse = s.user ? "" : btn("go-account", icon("link") + "Link an account", "small primary");
    box.innerHTML = `<div class="closet-top"><div class="closet-tabs" role="group" aria-label="Wardrobe sections">${groups()
      .map((g) => `<button type="button" data-closet="${e(g.shelves[0].key)}" aria-pressed="${g === group}">${icon(GROUP_ICONS[g.key] || "box")}<span>${e(g.title)}</span></button>`)
      .join("")}</div>${purse}</div>${
      group.shelves.length > 1 || make
        ? `<div class="shelf-row" role="group" aria-label="${e(group.title)}">${group.shelves
            .map((x) => `<button type="button" data-closet="${e(x.key)}" aria-pressed="${x.key === state.shelf}">${icon(x.icon)}<span>${e(x.title)}</span>${x.count ? `<small>${count(x.count)}</small>` : ""}</button>`)
            .join("")}${make ? `<button type="button" class="is-make" data-action="open-editor" data-kind="${make}">${icon("brush")}<span>Create your own</span></button>` : ""}</div>`
        : ""
    }`;
    // On a narrow screen the groups and the shelves are rows to swipe: the open one is in view.
    for (const row of box.querySelectorAll(".closet-tabs, .shelf-row")) {
      const at = row.querySelector("[aria-pressed=true]");
      if (at && row.scrollWidth > row.clientWidth) row.scrollLeft += at.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - at.offsetWidth) / 2;
    }
  }

  function bar() {
    const box = $("#closet-bar");
    if (!box) return;
    if (looks()) {
      const own = state.shelf === "skin" ? btn("upload-skin", icon("upload") + "Your own PNG", "small") + btn("nick-skin", icon("user") + "By player name", "small") : "";
      box.innerHTML = `<form class="searchbar" id="skin-search" role="search"><div class="field">${icon("search")}<input type="search" name="q" maxlength="200" placeholder="${looks().ask}" aria-label="${looks().name}" autocomplete="off"></div><button class="btn primary">Search</button></form><div class="look-examples" id="look-examples"></div><div class="actions skin-own">${own}<select id="look-sort" aria-label="Order">${SORTS.map(([key, title]) => `<option value="${key}"${key === state.order ? " selected" : ""}>${title}</option>`).join("")}</select></div>`;
      return;
    }
    const filters = filterRow(),
      order = orderRow(),
      where = whole() ? "Find among all items" : "Find on the shelf";
    const search = whole() || state.items.length > 11 ? `<label class="field closet-search">${icon("search")}<input type="search" id="closet-words" maxlength="60" value="${e(state.words)}" placeholder="${where}" aria-label="${where}" autocomplete="off"></label>` : "";
    box.innerHTML = `${filters || search ? `<div class="closet-tools">${filters}${order}${search}</div>` : ""}<div class="shelf-set" id="shelf-set" hidden></div>`;
    collection();
  }
  function filterRow() {
    if (state.shelf === "case" || state.shelf === "works") return "";
    // Only the filters that find something here; one's own things may still come.
    const useful = whole()
      ? [FILTERS[0], FILTERS[1], ...state.filters.filter((f) => f.key && f.key !== "mine").map((f) => [f.key, f.title])]
      : FILTERS.filter(([key]) => !key || key === "mine" || !state.items.length || state.items.some((x) => under(x, key)));
    return `<div class="seg closet-filter" role="group" aria-label="Show">${useful.map(([key, title]) => `<button type="button" data-closet-filter="${e(key)}" aria-pressed="${state.filter === key}">${e(title)}</button>`).join("")}</div>`;
  }
  function orderRow() {
    if (state.shelf === "case" || !(whole() || state.items.length > 11)) return "";
    // The shelf of cheap things goes by price already.
    const orders = state.shelf === "cheap" ? [["", ORDERS[1][1]], ...ORDERS.slice(2)] : ORDERS;
    const options = (list, now) => list.map(([key, title]) => `<option value="${e(key)}"${key === now ? " selected" : ""}>${e(title)}</option>`).join("");
    return `<div class="closet-order">${state.themes.length ? `<select id="closet-theme" aria-label="Subject">${options([["", "Any theme"], ...state.themes.map((x) => [x.key, `${x.title} · ${count(x.count)}`])], state.theme)}</select>` : ""}<select id="closet-sort" aria-label="Order">${options(orders, state.order)}</select></div>`;
  }
  /** What there is to choose from has changed; the field being typed in stays as it is. */
  function rebar() {
    const at = document.activeElement?.id;
    for (const [where, html] of [[".closet-filter", filterRow()], [".closet-order", orderRow()]]) {
      const old = $(`#closet-bar ${where}`);
      if (old) old.outerHTML = html;
    }
    if (at === "closet-theme" || at === "closet-sort") $(`#${at}`)?.focus();
  }
  /** A shelf is a collection too: how much of it is here already and what comes next. */
  function collection() {
    const box = $("#shelf-set"),
      c = quests.set(state.shelf);
    if (!box) return;
    box.hidden = !c;
    if (!c) return;
    const ready = c.goals.find((g) => g.state === "ready"),
      next = c.goals.find((g) => g.need === c.next),
      words = ready
        ? `${count(ready.need)} collected: the reward is yours`
        : next
          ? `${count(next.need)} ${plural(next.need, "item","items","items")}: ${next.prize.title.toLowerCase()}`
          : "All goals of the collection are reached";
    box.innerHTML = `<span class="shelf-set-count"><b>${count(c.have)}</b> of ${count(c.total)} in the collection</span>${quests.bar(((c.have || 0) / (next?.need || c.total || 1)) * 100, "Collection")}<span class="shelf-set-goal">${e(words)}</span>${ready ? `<button type="button" class="btn small gold" data-quest-do="set" data-key="${e(c.key)}">${icon("gift")}Take</button>` : ""}`;
  }

  /* ——— The things on a shelf ——— */
  const narrowed = () => ({ q: state.words, show: state.filter, theme: state.theme, sort: state.order });
  /** The things of an answer as the page keeps them. */
  function received(r) {
    const items = r.items || [];
    for (const x of items) {
      if (x.trying) x.until = Date.now() + Number(x.trial_left) * 1000;
      // Launchers before graffiti would paint a bare player over the picture, so the forum leaves this to us.
      if (x.part === "graffiti") x.live = { part: x.part, id: x.look_id };
      // A car, or the cars of a set: launchers before the garage have no place for them either.
      if (x.garage) x.live = x.garage;
    }
    return items;
  }
  /** After an action only the things it may have changed are asked for: the chosen one first, then what is worn. */
  async function renew() {
    const on = (x) => (x.id === state.picked?.id ? 2 : x.equipped || x.trying ? 1 : 0);
    const cards = [...state.items].sort((a, b) => on(b) - on(a)).slice(0, 80).map((x) => x.id);
    if (!cards.length) return fill();
    const seq = ++state.seq;
    state.loading = false;
    const r = await dresser.ask("all", { cards: cards.join(",") }).catch(() => null);
    if (!r || seq !== state.seq || !here()) return;
    const changed = new Map(received(r).map((x) => [x.id, x]));
    state.items = state.items.map((x) => changed.get(x.id) || x);
    state.trials = r.trials || null;
    if (state.picked) state.picked = changed.get(state.picked.id) || state.picked;
    refresh();
    panel();
    ticking();
    tail();
  }
  /** The next portion of all things, asked for when the end of the list comes near. */
  async function further() {
    if (!whole() || !state.more || state.loading) return;
    const seq = state.seq;
    let trouble = "";
    state.loading = true;
    tail();
    try {
      const r = await dresser.ask("all", { ...narrowed(), page: String(state.page + 1) });
      if (seq !== state.seq || !here()) return;
      const known = new Set(state.items.map((x) => x.id)),
        fresh = received(r).filter((x) => !known.has(x.id)),
        box = $("#closet-items");
      Object.assign(state, { page: r.page, more: !!r.more, found: r.found });
      state.items.push(...fresh);
      box.insertAdjacentHTML("beforeend", fresh.map(card).join(""));
      dresser.liven(box);
    } catch (err) {
      trouble = String(err?.message || err);
    }
    if (seq !== state.seq || !here()) return;
    state.loading = false;
    tail(trouble);
  }
  const nearEnd = new IntersectionObserver((seen) => seen.some((x) => x.isIntersecting) && further(), { rootMargin: "700px" });
  /** Under the list: how much of it is shown, and the way on for whoever has no scroll wheel. */
  function tail(trouble = "") {
    const box = $("#closet-more");
    nearEnd.disconnect();
    if (!box || !whole()) return;
    const shown = state.items.length;
    box.innerHTML = trouble
      ? `<p class="muted">${e(trouble)}</p><button type="button" class="btn" data-action="closet-more">${icon("refresh")}Try again</button>`
      : state.more
        ? `<span class="faint">${count(shown)} of ${count(state.found)} shown</span><button type="button" class="btn" data-action="closet-more"${state.loading ? ' aria-busy="true"' : ""}>Show more</button>`
        : shown > 11
          ? `<span class="faint">That is all ${count(shown)} ${plural(shown, "item","items","items")}</span>`
          : "";
    if (state.more && !state.loading && !trouble) nearEnd.observe(box);
  }
  /** Narrows what is shown: a shelf is here whole, all of them together the forum sifts. */
  function sift(wait = 0) {
    clearTimeout(sifting);
    if (!whole()) return grid();
    sifting = setTimeout(() => here() && whole() && fill(false, true), wait);
  }

  async function fill(quiet = false, narrowing = false) {
    if (quiet && whole()) return renew();
    const seq = ++state.seq,
      shelf = state.shelf;
    state.loading = false;
    clearTimeout(sifting);
    if (!quiet) {
      state.items = [];
      if (!narrowing) {
        head();
        bar();
      }
      nearEnd.disconnect();
      $("#closet-more").innerHTML = "";
      $("#closet-items").className = `thing-grid${shelf === "case" ? " is-wide" : ""}`;
      $("#closet-items").innerHTML = skeletons(12);
    }
    if (looks()) return search("");
    try {
      const r = await dresser.ask(shelf, whole() ? narrowed() : {});
      if (seq !== state.seq || !here()) return;
      const before = state.items;
      Object.assign(state, { page: r.page || 0, more: !!r.more, found: r.found || 0, filters: r.filters || [] });
      Object.assign(state, { shelves: r.shelves || [], items: received(r), colors: r.colors || [], densities: r.densities || {}, trials: r.trials || null, from: r.club_from || {}, themes: r.themes || [] });
      store("shelves", state.shelves);
      if (state.picked) state.picked = state.items.find((x) => x.id === state.picked.id) || state.picked;
      if (!narrowing) head();
      if (quiet && before.length === state.items.length && before.every((x, i) => x.id === state.items[i].id)) refresh();
      else {
        if (narrowing) rebar();
        else bar();
        grid();
      }
      tail();
      panel();
      ticking();
      // Whoever comes for one thing finds it chosen.
      const asked = state.show && state.items.find((x) => x.id === state.show);
      state.show = 0;
      if (asked) pick(asked);
    } catch (err) {
      if (seq !== state.seq || !here() || quiet) return;
      if (!narrowing) $("#closet-bar").innerHTML = "";
      // The reason comes from the launcher: no connection, or the words of the forum.
      $("#closet-items").innerHTML = `<div class="empty">${art("chest")}<h3>The Wardrobe did not load</h3><p class="muted">${e(String(err?.message || err))}</p>${btn("closet-retry", icon("refresh") + "Try again")}</div>`;
    }
  }

  function under(x, filter) {
    const words = (x.filter || "").split(" ");
    return filter === "level" ? words.includes("premium") || words.includes("elite") : words.includes(filter);
  }
  function fits(x) {
    if (state.filter && !under(x, state.filter)) return false;
    if (state.theme && !(x.themes || []).includes(state.theme)) return false;
    const text = `${x.title} ${rarityNames[x.rarity] || ""} ${x.summary || ""}`.toLowerCase().replaceAll("ё", "е");
    return state.words.toLowerCase().replaceAll("ё", "е").split(/\s+/).every((w) => text.includes(w));
  }

  const still = (x) => {
    const src = safeImage(x.preview);
    return src ? `<img class="still${["look", "effect", "kit"].includes(x.kind) ? "" : " is-flat"}" alt="" loading="lazy" src="${src}">` : "";
  };
  const canvas = (live) => (live ? `<canvas data-live="${e(JSON.stringify(live))}" aria-hidden="true"></canvas>` : "");
  const chestBox = (rarity, more = "") => `<span class="chest-3d${more}" data-chest="${e(rarity || "common")}" aria-hidden="true">${art("chest")}</span>`;

  function badges(x) {
    const level = x.club || x.exclusive || x.level;
    return `${x.trying ? `<span class="badge is-try">${icon("clock")}${left(x.id, x.until)}</span>` : ""}${x.deal_percent ? `<span class="badge is-deal">−${Number(x.deal_percent)} %</span>` : ""}${x.equipped && !x.trying ? `<span class="badge is-on">${icon("check")}On</span>` : ""}${level ? `<span class="badge" data-tier="${e(level)}">${LEVELS[level] || ""}</span>` : ""}`;
  }
  function foot(x) {
    if (x.kind === "case") return x.waiting ? `<b class="is-gift">Free · ${count(x.waiting)}</b>` : x.exclusive ? `<span>Comes with a subscription</span>` : `<b class="price">${coin()}${count(x.price)}</b>`;
    if (x.owned) return `<span class="is-mine">${icon("check")}Yours</span>`;
    if (x.lent) return `<span class="is-mine">By your subscription</span>`;
    if (free(x)) return `<b class="is-gift">Free</b>`;
    if (x.exclusive) return `<span>From a chest</span>`;
    if (x.club_locked) return `<span>${x.club === "elite" ? "With Elite" : "With Premium"}</span>`;
    return `<b class="price">${x.price_was ? `<s>${count(x.price_was)}</s>` : ""}${coin()}${count(x.price)}</b>`;
  }
  const about = (x) => (x.kind === "kit" ? (x.contents || []).map(nameOf).join(", ") : x.kind === "case" ? x.summary : x.origin === "player" && x.author ? `Author: ${x.author}` : "");
  function card(x) {
    const thumb = x.kind === "case" ? chestBox(x.rarity) : still(x) + canvas(x.live) + dots(x);
    return `<button type="button" class="thing" data-thing="${Number(x.id)}" data-rarity="${e(x.rarity || "common")}" aria-pressed="${state.picked?.id === x.id}"><span class="thumb">${thumb}<span class="badges">${badges(x)}</span></span><strong>${e(whole() ? x.title : nameOf(x))}</strong>${about(x) ? `<small class="thing-about">${e(about(x))}</small>` : ""}<span class="thing-foot"><i>${rarityNames[x.rarity] || ""}</i><span>${foot(x)}</span></span></button>`;
  }

  /* ——— Colours ——— */
  // All of them are free: a thing and a set have colourings of their own, a look takes any colour.
  const paints = (x) => x.kind === "look" && !x.used && !!(x.own_colour || x.dyes);
  const dots = (x) => (x.styles?.length ? `<span class="thumb-dots">${x.styles.map((v) => `<i data-css="--c:${e(v.dot)}"></i>`).join("")}</span>` : paints(x) ? `<span class="thumb-dots"><i class="is-any"></i></span>` : "");
  const colourNow = (x) => state.paint ?? (x.styles?.length ? x.style || "0" : !x.paint ? "off" : x.paint === "rainbow" ? x.paint : `#${x.paint}`);
  const colourForm = (x) => (state.paint == null ? {} : x.styles?.length ? { style: state.paint } : { paint: state.paint });
  /** A thing as it looks in the colour picked for it. */
  function shown(x) {
    const now = colourNow(x);
    if (x.styles?.length) return x.styles.find((v) => v.key === now)?.live || x.live;
    return paints(x) && x.live ? { ...x.live, tunes: { [x.part]: `${x.own_colour ? "color" : "dye"}:${now === "off" ? "" : now.replace("#", "")}` } } : x.live;
  }
  const swatch = (attr, key, now, title, colour, more = "") => `<button type="button" class="look-swatch${more}" ${attr}="${e(key)}"${colour ? ` data-css="--c:${e(colour)}"` : ""} aria-pressed="${key === now}" aria-label="${e(title)}" title="${e(title)}">${key === "off" || key === "" ? icon("refresh") : ""}</button>`;
  const anyColour = (attr, now) => `<label class="look-swatch is-any" title="Any color">${icon("palette")}<input type="color" ${attr} value="${/^#[0-9a-f]{6}$/i.test(now) ? e(now) : "#46abff"}" aria-label="Any color"></label>`;
  function colours(x) {
    const now = colourNow(x);
    if (x.styles?.length) return `<div class="tune"><span>Color<output>${e(x.styles.find((v) => v.key === now)?.title || "")}</output></span><div class="tune-colours">${x.styles.map((v) => swatch("data-paint", v.key, now, v.title, v.dot)).join("")}</div></div>`;
    if (!paints(x)) return "";
    return `<div class="tune"><span>Color</span><div class="tune-colours">${swatch("data-paint", "off", now, x.own_colour ? "Your common color" : "As drawn", "", " is-drawn")}${state.colors.map((c) => swatch("data-paint", c, now, `Color ${c}`, c)).join("")}${x.own_colour ? swatch("data-paint", "rainbow", now, "Shimmers", "", " is-rainbow") : ""}${anyColour("data-paint-any", now)}</div></div>`;
  }
  function paint(key, redraw = true) {
    const x = state.picked;
    if (!x) return;
    state.paint = key;
    dresser.attempt(shown(x), x.id, nameOf(x));
    if (redraw) panel();
    // What is worn already changes at once.
    if (x.equipped && s.user)
      later(async () => {
        await dresser.send("/api/launcher/cosmetics/equip", { id: String(x.id), ...colourForm(x) });
        dresser.settle(x.id);
        await fill(true);
      });
  }

  // What is not for sale stands behind everything that is, whatever the order.
  const asked = (x) => (x.exclusive || x.club ? -1 : Number(x.price) || 0);
  // The forum has counted the places in the other orders; a new thing has none yet and waits at the end.
  function ordered(list) {
    const by = state.order;
    if (!by) return list;
    if (by === "cheap" || by === "dear") return list.sort((a, b) => (asked(a) < 0 || asked(b) < 0 || by === "dear" ? asked(b) - asked(a) : asked(a) - asked(b)));
    const place = (x) => x.ranks?.[by] || Infinity;
    return list.sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)));
  }
  function grid() {
    const box = $("#closet-items");
    if (!box) return;
    const list = whole() ? state.items : ordered(state.items.filter(fits));
    box.innerHTML = list.map(card).join("") || nothing();
    dresser.liven(box);
  }
  function nothing() {
    if (state.shelf === "works" && !state.items.length)
      return `<div class="empty">${icon("brush")}<h3>Players’ works will appear here</h3><p class="muted">Make an item of your own in the forum’s editor: wings, a cape, a hat or a whole 3D model. After a review others can buy it, and you get 70% of the price.</p><button type="button" class="btn primary" data-action="open-editor" data-kind="model">${icon("brush")}Open the editor</button></div>`;
    if (state.filter === "mine" && !s.user) return `<div class="empty">${art("chest")}<h3>Your items are kept in your forum account</h3><p class="muted">Link an account to get items, wear them and see them in the game.</p>${btn("go-account", icon("link") + "Link an account", "primary")}</div>`;
    return `<div class="empty">${art("chest")}<p>${state.words ? `There is nothing ${whole() ? "" : "on the shelf "}for these words.` : state.filter === "mine" ? (whole() ? "You have no items of your own yet." : "You have nothing on this shelf yet.") : "There are no such items on the shelf yet."}</p><button type="button" class="btn" data-closet-filter="">Show all</button></div>`;
  }
  /** After an action only the words on the cards change: the pictures go on moving. */
  function refresh() {
    for (const node of $$("#closet-items [data-thing]")) {
      const x = state.items.find((i) => i.id === Number(node.dataset.thing));
      if (!x) continue;
      node.setAttribute("aria-pressed", String(state.picked?.id === x.id));
      node.querySelector(".badges").innerHTML = badges(x);
      node.querySelector(".thing-foot > span").innerHTML = foot(x);
    }
  }

  /* ——— Under the player ——— */
  function panel() {
    const box = $("#closet-panel");
    if (!box) return;
    const worn = dresser.now().worn;
    if (state.tune && !worn.some((w) => w.slot === state.tune)) state.tune = "";
    // On a phone the chosen thing slides in at the bottom, over the shelf.
    box.classList.toggle("is-sheet", !!(state.tune || state.picked));
    box.classList.toggle("is-folded", !state.unfolded && !state.tune && !state.picked);
    box.innerHTML = state.tune ? tuning(worn.find((w) => w.slot === state.tune)) : state.picked ? chosen(state.picked) : wearing(worn);
    const chip = $("#try-reset"),
      names = dresser.trying();
    if (chip) {
      chip.hidden = !names.length;
      chip.querySelector("span").textContent = names.length ? `Trying on: ${names.join(", ")}` : "";
    }
  }

  function wearing(worn) {
    const { level, level_title } = dresser.now();
    // On a phone the list is folded under its title, so the shelves are seen at once.
    const fold = `<button type="button" class="worn-fold" data-closet-do="unfold" aria-expanded="${state.unfolded}"><h3>On${worn.length ? ` <small>${worn.length + 1}</small>` : ""}</h3>${icon("down")}</button>`;
    const title = `<div class="panel-title">${fold}${s.user ? (level ? `<span class="badge" data-tier="${e(level)}">${e(level_title)}</span>` : `<button type="button" class="link" data-action="open-premium">What the subscriptions give</button>`) : ""}</div>`;
    const skin = currentLook(),
      rows = [`<li><span class="worn-icon">${icon("shirt")}</span><span class="worn-name"><small>Skin</small><strong>${e(skin.title || (skin.texture ? "A skin of your own" : `By the name ${s.nick || ""}`))}</strong></span><button type="button" class="icon-btn small" data-closet="skin" aria-label="Change the skin" title="Change the skin">${icon("edit")}</button></li>`];
    if (s.user)
      for (const w of worn)
        rows.push(`<li${w.trial ? ' class="is-try"' : ""}><span class="worn-icon">${icon(w.icon)}</span><button type="button" class="worn-name" data-closet="${e(shelfOf(w))}"><small>${w.trial ? `Trial: ${left(w.trial, w.until)} more` : e(w.title)}</small><strong>${e(w.name)}</strong></button>${tunable(w) ? `<button type="button" class="icon-btn small" data-closet-tune="${e(w.slot)}" aria-label="Set up: ${e(w.title)}" title="Set up">${icon("sliders")}</button>` : ""}<button type="button" class="icon-btn small" ${w.trial ? `data-closet-stop="${Number(w.trial)}" aria-label="End the trial: ${e(w.name)}" title="End the trial"` : `data-closet-off="${e(w.slot)}" aria-label="Take off: ${e(w.title)}" title="Take off"`}>${icon("close")}</button></li>`);
    const note = s.user
      ? worn.length
        ? ""
        : `<p class="muted">Nothing is on yet. Press an item on the right to try it on.</p>`
      : `<p class="muted">You can try things on without an account. Link one to wear them: you and other players with Forum Client will see them.</p>${btn("go-account", icon("link") + "Link an account", "small primary")}`;
    return `${title}<ul class="worn-list">${rows.join("")}</ul>${note}`;
  }
  const tunable = (w) => !!(w?.tunes?.length || w?.effect || w?.dyes || w?.styles);
  const shelfOf = (w) => (w.path || "").includes("/na-spinu/") ? "back" : w.slot;

  function chosen(x) {
    const kind = x.kind === "skin" ? "Skin" : x.kind === "cloak" ? "Cape of the catalog" : x.shelf_title || "",
      balance = Number(s.account?.balance || 0),
      price = Number(x.price || 0);
    const buttons = [],
      notes = [];
    const link = (words) => buttons.push(btn("go-account", icon("link") + words, "primary"));
    if (x.kind === "skin") {
      buttons.push(`<button type="button" class="btn primary" data-choose-skin>${icon("check")}Wear the skin</button>`);
      notes.push(x.model === "slim" ? "Slim arms, 3 pixels." : "Usual arms, 4 pixels.");
    } else if (x.kind === "cloak") {
      if (!s.user) link("Link an account and wear it");
      else if (state.wears) buttons.push(`<button type="button" class="btn primary" data-closet-do="wear-cloak">${icon("check")}Wear the cape</button>`);
      else {
        notes.push("Capes of the catalog are worn with a subscription. You can try on any of them.");
        buttons.push(btn("open-premium", `Get Premium${since("premium")}`, "gold"));
      }
      if (x.living) notes.push("The picture moves. Players with Forum Client see it.");
    } else if (have(x)) {
      const row = dresser.now().worn.find((w) => w.slot === (x.part || x.kind));
      if (x.looks) notes.push(`${icon("sparkles")}<span>In the game press the right Shift, find the function and choose a look.</span>`);
      else if (x.used) {
        notes.push(`${icon(x.part === "emote" ? "emote" : "spray")}In the game ${e(kind.toLowerCase())} is opened with the ${e(x.used)} key.`);
        if (x.part === "emote") buttons.push(`<button type="button" class="btn" data-closet-do="replay">${icon("play")}Show again</button>`);
      }
      else if (!s.user) link("Link an account and wear it");
      else if (x.kind === "kit") {
        if (x.equipped) {
          notes.push(`${icon("check")}The set is on you.`);
          buttons.push(`<button type="button" class="btn" data-closet-do="off-kit">${icon("close")}Take off the set</button>`);
        } else buttons.push(`<button type="button" class="btn primary" data-closet-do="wear-kit">${icon("check")}Wear the whole set</button>`);
      } else if (x.equipped) {
        if (tunable(row)) buttons.push(`<button type="button" class="btn" data-closet-tune="${e(row.slot)}">${icon("sliders")}Set up</button>`);
        buttons.push(`<button type="button" class="btn" data-closet-do="off">${icon("close")}Take off</button>`);
      } else buttons.push(`<button type="button" class="btn primary" data-closet-do="wear">${icon("check")}Wear</button>`);
      if (x.club_soon && !x.owned) notes.push("Yours while the subscription lasts. For good once 30 days add up.");
      else if (x.lent && !x.owned && price) notes.push(`${x.kind === "kit" ? "All of this is yours" : "Yours"} while the subscription lasts. For good: ${crystals(price)}.`);
      if (x.kind === "kit" && !x.owned && !x.lent) offer(x, buttons, notes, price, balance, link);
    } else if (x.exclusive) {
      notes.push(`Not for sale: it drops from the chest that comes with ${x.exclusive === "elite" ? "Elite" : "Premium"}.`);
      buttons.push(`<button type="button" class="btn primary" data-closet="case">${icon("package-check")}To the chests</button>`);
    } else if (x.club_locked) {
      notes.push(`Part of the “${LEVELS[x.club]}” subscription, and from 30 days on it stays for good.`);
      buttons.push(btn("open-premium", `Get ${x.club === "elite" ? "Elite" : "Premium"}${since(x.club)}`, "gold"));
    } else offer(x, buttons, notes, price, balance, link);
    if (!state.sure && x.kind !== "cloak") trial(x, buttons, notes);
    // A visual is tried where it is seen: in the game's own menu.
    if (x.looks && !have(x) && !state.sure) notes.push(`${icon("clock")}<span>You can try it in the game: choose a paid look in the settings of the function.</span>`);
    const looks = x.looks ? `<ul class="picked-looks">${x.looks.map((l) => `<li>${safeImage(l.shot) ? `<img src="${safeImage(l.shot)}" alt="" loading="lazy">` : ""}<span>${e(l.title)}</span></li>`).join("")}</ul>` : "";
    const inside = x.kind === "kit" && !x.looks ? `<ul class="kit-inside">${(x.contents || []).map((c) => `<li data-rarity="${e(c.rarity)}">${e(nameOf(c))}${c.owned ? icon("check", "have it") : ""}</li>`).join("")}</ul>` : "";
    return `<div class="picked" data-rarity="${e(x.rarity || "common")}"><div class="panel-title"><div><small>${[rarityNames[x.rarity], kind].filter(Boolean).join(" · ")}</small><h3>${e(x.title)}</h3></div><button type="button" class="icon-btn small" data-closet-do="back" aria-label="To the list of what is on" title="To the list of what is on">${icon("close")}</button></div>${x.summary ? `<p class="muted">${e(x.summary)}</p>` : ""}${inside}${looks}${colours(x)}${notes.map((n) => `<p class="picked-note">${n}</p>`).join("")}<div class="actions">${buttons.join("")}</div></div>`;
  }

  function offer(x, buttons, notes, price, balance, link) {
    const short = price > balance;
    if (!s.user) link(price ? `Link an account and buy` : "Link an account");
    else if (state.sure) {
      notes.push(`We will take ${crystals(price)}, and ${count(balance - price)} will be left on your balance.`);
      buttons.push(`<button type="button" class="btn gold" data-closet-do="buy">${icon("check")}Yes, buy</button>`, `<button type="button" class="btn" data-closet-do="unsure">Cancel</button>`);
    } else if (short) {
      notes.push(`${crystals(price - balance)} short.`);
      buttons.push(btn("open-wallet", icon("plus") + "Top up the balance", "gold"));
    } else buttons.push(`<button type="button" class="btn gold" data-closet-do="${price ? "sure" : "buy"}">${price ? `${coin()}Buy for ${count(price)}` : "Claim"}</button>`);
    if (x.level && !state.sure) buttons.push(btn("open-premium", `With ${x.level === "elite" ? "Elite" : "Premium"} at no extra cost${since(x.level)}`));
    if (x.kind !== "kit") return;
    if (x.missing < (x.contents || []).length) notes.push(`You have a part of the set already, so the price is only for the other items: ${count(x.missing)}.`);
    else if (x.apart > (x.price_was ?? x.price)) notes.push(`Bought one by one these items cost ${crystals(x.apart)}.`);
  }

  /* ——— Trials ——— */
  // A thing can be worn in the game for a while before it is bought. The forum counts the
  // time and gives the former thing back; here the minutes run down wherever it is shown.
  const since = (level) => (state.from[level] ? ` , from ${String(state.from[level]).replace(/ /g, "\u00a0")}` : "");
  const clock = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const secondsTo = (until) => Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const left = (id, until) => `<b class="trial-left" data-trial="${Number(id)}" data-until="${Number(until) || 0}">${clock(secondsTo(until))}</b>`;
  const length = (secs) => (secs % 60 || secs < 60 ? `${count(secs)} ${plural(secs, "second","seconds","seconds")}` : `${count(secs / 60)} ${plural(secs / 60, "minute","minutes","minutes")}`);
  function trial(x, buttons, notes) {
    if (have(x) || !s.user) return;
    if (x.trying) {
      notes.unshift(`${icon("clock")}<span>${x.used ? "Yours" : "On you"} in the game for ${left(x.id, x.until)} more</span>`);
      buttons.push(`<button type="button" class="btn" data-closet-stop="${Number(x.id)}">${icon("close")}End the trial</button>`);
    } else if (x.trial_again) notes.push(`${icon("clock")}You have tried this today. The next trial is tomorrow.`);
    else if (x.trial_seconds && state.trials?.left > 0) {
      buttons.push(`<button type="button" class="btn" data-closet-do="try">${icon("clock")}Try it in the game: ${length(Number(x.trial_seconds))}</button>`);
      notes.push(`Trials for today: ${count(state.trials.left)}.`);
    } else if (x.trial_seconds) {
      notes.push("No trials are left for today. Daily quests give more.");
      buttons.push(btn("quests", icon("gift") + "To the quests"));
    }
  }
  let ticker = 0;
  function ticking() {
    clearInterval(ticker);
    if ($$("[data-until]").length) ticker = setInterval(tick, 1000);
  }
  function tick() {
    const nodes = $$("[data-until]");
    if (!nodes.length) return clearInterval(ticker);
    for (const node of nodes) {
      const secs = secondsTo(Number(node.dataset.until));
      node.textContent = clock(secs);
      if (secs) continue;
      clearInterval(ticker);
      // The forum gives the former thing back within the same second.
      setTimeout(() => over(Number(node.dataset.trial)), 1200);
      return;
    }
  }
  async function over(id) {
    const x = state.items.find((i) => i.id === id) || (saved("tried")?.id === id ? saved("tried") : null);
    try {
      if (here()) await fill(true);
      else await dresser.ask();
    } catch {
      return ticking();
    }
    ticking();
    if (!x || $("#dialog").open || have(state.items.find((i) => i.id === id) || x)) return;
    keep(x);
  }
  /** After a trial: the same thing for good. */
  function keep(x) {
    const price = Number(x.price || 0),
      short = price - Number(s.account?.balance || 0),
      level = x.level || x.club || "",
      buttons = [];
    if (x.exclusive) buttons.push(`<button type="button" class="btn gold" data-closet="case">${icon("package-check")}To the chests</button>`);
    else if (price) buttons.push(short > 0 ? btn("open-wallet", icon("plus") + "Top up the balance", "gold") : `<button type="button" class="btn gold" data-closet-keep="${Number(x.id)}">${coin()}Buy for ${count(price)}</button>`);
    if (level) buttons.push(btn("open-premium", `With ${level === "elite" ? "Elite" : "Premium"} at no extra cost${since(level)}`));
    buttons.push(btn("close", "Not now"));
    dialog(
      `Keep ${quoted(nameOf(x))}?`,
      `<div class="keep" data-rarity="${e(x.rarity || "common")}"><span class="thumb">${still(x)}${canvas(x.live)}</span><div class="stack"><p>${x.used ? "The trial is over." : "The trial is over, you have the previous item on again."}</p>${x.exclusive ? `<p class="muted">This item is not for sale: it drops from the chest that comes with ${x.exclusive === "elite" ? "Elite" : "Premium"}.</p>` : short > 0 && price ? `<p class="muted">The price is ${crystals(price)}, you are short of ${crystals(short)}.</p>` : ""}<div class="actions">${buttons.join("")}</div></div></div>`,
      "keep-dialog",
    );
    dresser.liven($("#dialog"));
  }
  async function buyKept(id) {
    const x = state.items.find((i) => i.id === id) || saved("tried");
    const r = await dresser.send("/api/launcher/cosmetics/buy", { id: String(id) });
    if (s.account && r.balance != null) s.account.balance = r.balance;
    identity();
    if (!x?.used) await dresser.send("/api/launcher/cosmetics/equip", { id: String(id) });
    close();
    toast(`${quoted(nameOf(x || { title: "Item" }))} is yours now`);
    if (here()) await fill(true);
  }

  /* ——— Settings of a worn thing ——— */
  function tuning(w) {
    const rows = (w.tunes || []).map((t) => {
      if (t.key !== "color") return `<label class="tune"><span>${e(t.title)}<output>${Number(t.value)} %</output></span><input type="range" data-tune-key="${e(t.key)}" min="${Number(t.min)}" max="${Number(t.max)}" step="5" value="${Number(t.value)}"></label>`;
      const now = t.value === "rainbow" ? "rainbow" : `#${t.value}`;
      return `<div class="tune"><span>${e(t.title)}</span><div class="tune-colours">${state.colors.map((c) => `<button type="button" class="look-swatch" data-tune-colour="${e(c)}" data-css="--c:${e(c)}" aria-pressed="${c === now}" aria-label="Color ${e(c)}"></button>`).join("")}<button type="button" class="look-swatch is-rainbow" data-tune-colour="rainbow" aria-pressed="${now === "rainbow"}" aria-label="Shimmers" title="Shimmers"></button><label class="look-swatch is-any" title="Any color">${icon("palette")}<input type="color" data-tune-any value="${now === "rainbow" ? "#46abff" : e(now)}" aria-label="Any color"></label></div></div>`;
    });
    if (w.dyes) rows.push(`<div class="tune"><span>Color</span><div class="tune-colours">${swatch("data-tune-dye", "", w.dye ? `#${w.dye}` : "", "As drawn", "", " is-drawn")}${state.colors.map((c) => swatch("data-tune-dye", c, `#${w.dye}`, `Color ${c}`, c)).join("")}${anyColour("data-tune-dye-any", `#${w.dye}`)}</div></div>`);
    if (w.styles) rows.push(`<div class="tune"><span>Color</span><div class="tune-colours">${w.styles.map((v) => swatch("data-worn-style", v.key, w.style || "0", v.title, v.dot)).join("")}</div></div>`);
    if (w.effect) {
      if (w.own_colour) rows.push(`<label class="tune tune-any"><span>Particle color</span><input type="color" data-effect-colour value="${/^#[0-9a-f]{6}$/i.test(w.effect.color) ? e(w.effect.color) : "#46abff"}"></label>`);
      rows.push(`<div class="tune"><span>Density</span><div class="seg" role="group" aria-label="Density">${["low", "medium", "high"].map((key) => `<button type="button" data-effect-density="${key}" aria-pressed="${w.density === key}">${e(state.densities[key] || { low: "Few", medium: "Medium", high: "Many" }[key])}</button>`).join("")}</div></div>`);
    }
    return `<div class="tuning" data-slot="${e(w.slot)}"><div class="panel-title"><div><small>${e(w.title)}</small><h3>${e(w.name)}</h3></div><button type="button" class="icon-btn small" data-closet-do="tuned" aria-label="Done" title="Done">${icon("close")}</button></div>${rows.join("")}<div class="tune-foot"><button type="button" class="btn small primary" data-closet-do="tuned">${icon("check")}Done</button>${w.tunes?.length || w.dyes ? `<button type="button" class="btn small" data-closet-do="untune">Bring back the usual ones</button>` : ""}<span id="tune-status" role="status"></span></div></div>`;
  }
  function later(task) {
    clearTimeout(saving);
    const say = (text) => {
      const node = $("#tune-status");
      if (node) node.textContent = text;
    };
    say("");
    saving = setTimeout(async () => {
      try {
        await task();
        say("Saved");
      } catch (err) {
        say(String(err?.message || err));
      }
    }, 500);
  }
  function tune(change) {
    const line = dresser.tune(state.tune, change);
    later(() => dresser.send("/api/launcher/look", { tune: line || "off" }));
  }
  function tuneEffect(change) {
    const row = dresser.now().worn.find((w) => w.slot === "effect");
    if (!row) return;
    row.effect = { ...row.effect, ...(change.color ? { color: change.color } : {}) };
    row.density = change.density || row.density;
    dresser.put({ effect: { ...row.effect, density: forumLooks.DENSITY[row.density] } });
    later(() => dresser.send("/api/launcher/cosmetics/equip", { id: String(row.id), color: row.effect.color, density: row.density }));
  }
  function wearStyle(key) {
    const row = dresser.now().worn.find((w) => w.slot === state.tune),
      live = row?.styles?.find((v) => v.key === key)?.live;
    if (!live) return;
    row.style = key;
    dresser.put(live.wear);
    later(() => dresser.send("/api/launcher/cosmetics/equip", { id: String(row.id), style: key }));
  }
  function startTuning(slot) {
    const look = dresser.outfit().look[slot];
    state.tune = slot;
    panel();
    dresser.present({ part: slot, ...(look && typeof look === "object" ? { definition: look } : { id: look }) });
  }

  /* ——— What a click does ——— */
  function pick(x) {
    if (x.kind === "skin") quests.seen("skin", x.id);
    Object.assign(state, { picked: x, tune: "", sure: false, paint: null });
    if (x.kind === "case") {
      state.picked = null;
      return chest(x);
    }
    // The second click on a thing takes it off again.
    const live = x.kind === "skin" || x.kind === "cloak" ? lookLive(x) : shown(x);
    if (live) dresser.attempt(live, x.id, nameOf(x));
    panel();
    $$("#closet-items [data-thing], #closet-items [data-skin]").forEach((n) => n.setAttribute("aria-pressed", String(Number(n.dataset.thing) === x.id || n.dataset.skin === x.id)));
  }
  function unpick() {
    Object.assign(state, { picked: null, tune: "", sure: false, paint: null });
    dresser.giveUp();
    panel();
    refresh();
    $$("#closet-items [data-skin]").forEach((n) => n.setAttribute("aria-pressed", "false"));
  }

  const actions = {
    unfold() {
      state.unfolded = !state.unfolded;
      panel();
    },
    back: unpick,
    replay: () => dresser.present(state.picked.live),
    sure() {
      state.sure = true;
      panel();
    },
    unsure() {
      state.sure = false;
      panel();
    },
    tuned() {
      state.tune = "";
      dresser.rest();
      panel();
    },
    untune() {
      tune(null);
      const row = dresser.now().worn.find((w) => w.slot === state.tune);
      for (const t of row?.tunes || []) if (t.key !== "color") t.value = "100";
      if (row) row.dye = "";
      panel();
    },
    async wear() {
      const x = state.picked;
      await dresser.send("/api/launcher/cosmetics/equip", { id: String(x.id), ...colourForm(x) });
      state.paint = null;
      dresser.settle(x.id);
      toast(`Put on: ${nameOf(x)}`);
      await fill(true);
    },
    async "wear-cloak"() {
      const x = state.picked;
      await dresser.send("/api/launcher/cosmetics/cape", { cape: x.code });
      dresser.settle(x.id);
      toast(`Put on: ${x.title}`);
      unpick();
    },
    async "wear-kit"() {
      const x = state.picked;
      await dresser.send("/api/launcher/cosmetics/equip", { id: String(x.id), ...colourForm(x) });
      state.paint = null;
      dresser.settle(x.id);
      toast(`${x.title} is on`);
      await fill(true);
    },
    async "off-kit"() {
      const x = state.picked;
      await dresser.send("/api/launcher/cosmetics/equip", { id: String(x.id), off: "1" });
      dresser.drop("kit");
      toast("The set is off");
      await fill(true);
    },
    async off() {
      const x = state.picked;
      dresser.drop(x.part || x.kind);
      await dresser.send("/api/launcher/cosmetics/equip", { slot: x.part || x.kind });
      await fill(true);
    },
    async try() {
      const x = state.picked;
      const r = await dresser.send("/api/launcher/cosmetics/try", { id: String(x.id) });
      store("tried", { ...x, definition: undefined, contents: undefined });
      dresser.settle(x.id);
      dresser.present(x.live);
      const time = length(Number(r.trial?.left || x.trial_seconds));
      toast(x.used ? `${quoted(nameOf(x))} is yours in the game for ${time}: the ${x.used} key` : `You are wearing ${quoted(nameOf(x))}: ${time} in the launcher and in the game`);
      await fill(true);
    },
    async buy() {
      const x = state.picked;
      state.sure = false;
      const r = await dresser.send("/api/launcher/cosmetics/buy", { id: String(x.id) });
      if (s.account && r.balance != null) s.account.balance = r.balance;
      identity();
      toast(`${quoted(x.title)} is yours now`);
      await fill(true);
    },
  };

  let busy = false;
  /** Tells whether the button belonged to the wardrobe. */
  async function click(b) {
    const d = b.dataset;
    if (d.closet !== undefined && !d.nav) {
      if (s.tab !== "wardrobe") {
        await navigate("wardrobe", { closet: d.closet });
        return true;
      }
      if (d.closet !== state.shelf || state.picked || state.tune) {
        // A shelf of the same group keeps what is being tried on; the catalogues have orders of their own.
        Object.assign(state, { order: !!looks() === !!LOOKS[d.closet] ? state.order : "", shelf: d.closet, picked: null, tune: "", filter: "", words: "", theme: "", sure: false, paint: null });
        panel();
        await fill();
      }
      return true;
    }
    if (d.closetFilter !== undefined) {
      state.filter = d.closetFilter;
      if (!d.closetFilter) state.words = state.theme = "";
      bar();
      sift();
      return true;
    }
    if (d.thing !== undefined) {
      const x = state.items.find((i) => i.id === Number(d.thing));
      if (x && state.picked?.id === x.id) unpick();
      else if (x) pick(x);
      return true;
    }
    if (d.skin !== undefined) {
      const x = state.skins.find((i) => i.id === d.skin);
      if (x && state.picked?.id === x.id) unpick();
      else if (x) pick({ ...x, kind: state.shelf });
      return true;
    }
    if (d.lookExample !== undefined) {
      $("#skin-search input").value = d.lookExample;
      await search(d.lookExample);
      return true;
    }
    if (d.chooseSkin !== undefined) {
      const x = state.picked;
      if (x?.kind === "skin") {
        await chooseSkin({ source: "catalog", skin: x.id }, { texture: x.image, model: x.model, skin: x.id, title: x.title });
        unpick();
      }
      return true;
    }
    if (d.skinPage) {
      await search(d.q || "", Number(d.skinPage));
      return true;
    }
    if (d.act) {
      dresser.act(d.act);
      return true;
    }
    if (d.closetTune) {
      startTuning(d.closetTune);
      return true;
    }
    if (d.closetStop) {
      await dresser.send("/api/launcher/cosmetics/stop", { id: d.closetStop });
      toast(state.items.find((x) => x.id === Number(d.closetStop))?.used ? "The trial is over" : "The trial is over, your former item is on you again");
      if (here()) await fill(true);
      return true;
    }
    if (d.closetKeep) {
      await buyKept(Number(d.closetKeep));
      return true;
    }
    if (d.closetOff) {
      dresser.drop(d.closetOff);
      await dresser.send("/api/launcher/cosmetics/equip", { slot: d.closetOff });
      if (here()) await fill(true);
      return true;
    }
    if (d.paint) {
      paint(d.paint);
      return true;
    }
    if (d.wornStyle) {
      $$("[data-worn-style]").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      wearStyle(d.wornStyle);
      return true;
    }
    if (d.tuneDye !== undefined) {
      $$("[data-tune-dye]").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      tune({ dye: d.tuneDye });
      return true;
    }
    if (d.tuneColour) {
      $$("[data-tune-colour]").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      tune({ color: d.tuneColour });
      return true;
    }
    if (d.effectDensity) {
      $$("[data-effect-density]").forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      tuneEffect({ density: d.effectDensity });
      return true;
    }
    if (d.closetDo) {
      if (busy) return true;
      busy = true;
      b.setAttribute("aria-busy", "true");
      try {
        await actions[d.closetDo]?.();
      } finally {
        busy = false;
        b.removeAttribute("aria-busy");
      }
      return true;
    }
    switch (d.action) {
      case "try-reset":
        unpick();
        return true;
      case "stage-turn":
        forumLooks.stage?.turn(Math.PI);
        return true;
      case "closet-retry":
        await fill();
        return true;
      case "closet-more":
        await further();
        return true;
      case "open-editor":
        await openSite(`/en/wardrobe/editor/${/^[a-z]+$/.test(d.kind || "") ? `?kind=${d.kind}` : ""}`);
        return true;
      case "open-premium":
        await openSite("/en/premium/");
        return true;
      case "open-case":
        await openChest(b);
        return true;
      case "chest-again":
        await again();
        return true;
      case "wear-won":
        await wearWon();
        return true;
    }
    return false;
  }
  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.id === "closet-words") {
      state.words = t.value.trim();
      sift(300);
    } else if (t.id === "closet-theme" || t.id === "closet-sort") {
      state[t.id === "closet-theme" ? "theme" : "order"] = t.value;
      sift();
    } else if (t.id === "look-sort") {
      state.order = t.value;
      search($("#skin-search input").value.trim());
    } else if (t.dataset.tuneKey) {
      t.closest("label").querySelector("output").textContent = `${t.value} %`;
      tune({ [t.dataset.tuneKey]: Number(t.value) / 100 });
    } else if (t.dataset.tuneAny !== undefined) {
      $$("[data-tune-colour]").forEach((n) => n.setAttribute("aria-pressed", "false"));
      tune({ color: t.value });
    } else if (t.dataset.tuneDyeAny !== undefined) {
      $$("[data-tune-dye]").forEach((n) => n.setAttribute("aria-pressed", "false"));
      tune({ dye: t.value });
    } else if (t.dataset.paintAny !== undefined) {
      $$("[data-paint]").forEach((n) => n.setAttribute("aria-pressed", "false"));
      paint(t.value, false);
    } else if (t.dataset.effectColour !== undefined) tuneEffect({ color: t.value });
  });

  /* ——— Chests ——— */
  let opened = null;
  const reelCard = (x) => `<span class="thing" data-rarity="${e(x.rarity || "common")}"><span class="thumb">${still(x) || art("gift")}</span><strong>${e(nameOf(x))}</strong></span>`;
  function chest(x) {
    opened = { chest: x, won: null };
    const balance = Number(s.account?.balance || 0),
      price = Number(x.price || 0),
      empty = !x.remaining && !x.exclusive && !x.waiting;
    const odds = (x.odds || []).map((o) => `<li data-rarity="${e(o.rarity)}"><span>${e(o.title || rarityNames[o.rarity])}</span><i data-css="--part:${Math.max(1, Number(o.percent) || 0)}%"></i><b class="num">${e(o.shown ?? o.percent)} %</b></li>`).join("");
    const act = !s.user
      ? btn("go-account", icon("link") + "Link an account and open", "primary")
      : x.waiting
        ? `<button type="button" class="btn gold" data-action="open-case">${icon("package-check")}Open for free · ${count(x.waiting)}</button>`
        : x.exclusive
          ? btn("open-premium", `Comes with ${x.exclusive === "elite" ? "Elite" : "Premium"}`, "gold")
        : empty
          ? ""
          : price > balance
            ? `<p class="picked-note">${crystals(price - balance)} short.</p>${btn("open-wallet", icon("plus") + "Top up the balance", "gold")}`
            : `<button type="button" class="btn gold" data-action="open-case">${coin()}Open for ${count(price)}</button>`;
    dialog(
      x.title,
      `<div class="chest-view" data-rarity="${e(x.rarity)}"><div class="chest-hero">${chestBox(x.rarity, " is-hero")}</div>
      <div class="reel" id="reel" hidden><div class="reel-track" id="reel-track"></div></div>
      <div class="chest-won" id="chest-won" hidden></div>
      <div class="chest-about"><p class="muted">${e(x.summary || "")}</p>${odds ? `<h3>Your chances${x.remaining ? ` · ${count(x.remaining)} ${plural(x.remaining, "new item", "new items", "new items")}` : ""}</h3><ul class="chest-odds">${odds}</ul>` : `<p class="picked-note">You have all the items of this chest already.${x.exclusive || x.waiting ? " You will get crystals instead of an item." : ""}</p>`}
      <details class="chest-inside"><summary>${icon("down")}What is inside · ${count(x.preview_items?.length || 0)}</summary><div class="thing-grid is-small"></div></details></div>
      <div class="actions" id="chest-actions">${act}</div></div>`,
      "wide fit",
    );
    dresser.liven($("#dialog"));
    // Hundreds of pictures are asked for only when the list is opened.
    $(".chest-inside").addEventListener(
      "toggle",
      (ev) => {
        const list = ev.target.querySelector(".thing-grid");
        if (!list.childElementCount) list.innerHTML = (x.preview_items || []).map((c) => `<span class="thing${c.owned ? " is-owned" : ""}" data-rarity="${e(c.rarity)}"><span class="thumb">${still(c) || art("gift")}</span><strong>${e(nameOf(c))}</strong>${c.owned ? `<span class="is-mine">${icon("check")}You have it</span>` : ""}</span>`).join("");
      },
      { once: true },
    );
  }
  async function openChest(button) {
    const x = opened?.chest;
    if (!x || button.disabled) return;
    button.disabled = true;
    const seq = s.dialogSeq;
    let r;
    try {
      r = await invoke("forum", { method: "POST", path: "/api/launcher/cosmetics/open", data: { id: String(x.id) } });
    } catch (err) {
      button.disabled = false;
      throw err;
    }
    if (s.account && r.balance != null) s.account.balance = r.balance;
    identity();
    if (seq !== s.dialogSeq) return here() && fill(true);
    const won = (opened.won = r.item),
      pool = x.preview_items?.length ? x.preview_items : [won],
      at = 38;
    const track = $("#reel-track"),
      reel = $("#reel"),
      hero = forumLooks.chest($("#dialog .chest-3d.is-hero"));
    $(".chest-about").hidden = $("#chest-actions").hidden = $("#chest-won").hidden = true;
    track.innerHTML = Array.from({ length: 44 }, (_, i) => reelCard(i === at ? won : pool[(i * 7 + 3) % pool.length])).join("");
    reel.hidden = false;
    hero?.show("shake");
    const card = track.children[at],
      to = card.offsetLeft + card.offsetWidth / 2 - reel.clientWidth / 2 + (Math.random() * 56 - 28);
    const spin = track.animate([{ transform: "translateX(0)" }, { transform: `translateX(${-to}px)` }], { duration: forumLooks.calm ? 1 : 4200, easing: "cubic-bezier(.12,.8,.18,1)", fill: "forwards" });
    await spin.finished.catch(() => {});
    if (seq !== s.dialogSeq) return here() && fill(true);
    card.classList.add("is-won");
    hero?.show("open", won.rarity);
    await new Promise((done) => setTimeout(done, 1100));
    if (seq !== s.dialogSeq) return here() && fill(true);
    $(".chest-view").classList.add("is-won");
    const box = $("#chest-won"),
      wearable = won.live && won.live.part !== "emote";
    box.dataset.rarity = won.rarity || "common";
    box.innerHTML = `${won.live ? `<span class="thumb live-host">${still(won)}${canvas(won.live)}</span>` : ""}<div><small>${rarityNames[won.rarity] || ""}</small><h3>${e(won.title)}</h3><p class="muted">${won.kind === "crystals" ? "You have all the items of the chest, so here are crystals instead." : e(won.summary || "The item is in your Wardrobe already.")}</p></div>`;
    box.hidden = false;
    box.querySelector("canvas")?.setAttribute("data-first", "");
    dresser.liven(box);
    const more = Math.max(0, Number(x.waiting || 0) - 1);
    $("#chest-actions").innerHTML = `${wearable ? `<button type="button" class="btn primary" data-action="wear-won">${icon("check")}Wear</button>` : ""}${more > 0 || (!x.exclusive && won.kind !== "crystals") ? `<button type="button" class="btn" data-action="chest-again">${icon("package-check")}To the chest</button>` : ""}<button type="button" class="btn" data-action="close">Close</button>${more > 0 ? `<span class="muted">Free ones left: ${count(more)}</span>` : ""}`;
    $("#chest-actions").hidden = false;
    $("#dialog-status").textContent = "";
    if (here()) fill(true);
  }
  // The same chest once more: with what is left in it now.
  async function again() {
    const id = opened?.chest.id;
    if (!state.items.some((x) => x.id === id) || state.shelf !== "case") return;
    await fill(true);
    const x = state.items.find((i) => i.id === id);
    if (x) chest(x);
  }
  async function wearWon() {
    const won = opened?.won;
    if (!won) return;
    await dresser.send("/api/launcher/cosmetics/equip", { id: String(won.id) });
    close();
    toast(`Put on: ${nameOf(won)}`);
    if (here()) {
      dresser.present(won.live);
      await fill(true);
    }
  }

  /* ——— Skins of the catalogue ——— */
  /** What a picture of a catalogue is shown on the player by. */
  function lookLive(x) {
    return x.texture ? { part: "cape", wear: { cape: x.texture } } : { part: "skin", wear: { skin: x.image, slim: x.model === "slim" } };
  }
  function lookCard(x) {
    const live = x.texture ? lookLive(x) : { part: "body", wear: { ...lookLive(x).wear, cape: null } },
      kind = x.texture ? (x.living ? "Moves" : "Does not move") : x.model === "slim" ? "Slim arms" : "Usual arms",
      note = x.drawn ? `<small class="thing-about">Drawn from your words</small>` : x.lacks?.length ? `<small class="thing-about">None: ${e(x.lacks.join(", "))}</small>` : "";
    return `<button type="button" class="thing is-skin" data-skin="${e(x.id)}" aria-pressed="${state.picked?.id === x.id}"><span class="thumb"><img class="still is-flat" loading="lazy" src="${safeImage(x.preview)}" alt="">${canvas(live)}${x.drawn ? `<span class="badges"><span class="badge is-on">${icon("brush")}For you</span></span>` : ""}</span><strong>${e(x.title)}</strong>${note}<span class="thing-foot"><i>${kind}</i></span></button>`;
  }
  /** The skins or the capes for a description: what fits it, then what lacks a part of it. */
  async function search(q, page = 1) {
    const seq = ++state.seq,
      shelf = state.shelf,
      box = $("#closet-items"),
      more = $("#closet-more");
    if (!box) return;
    if (page === 1) box.innerHTML = skeletons(12);
    // The first visit may begin here, before any shelf has told what else there is.
    if (!state.shelves.length || !state.from.premium)
      dresser.ask("all", { cards: "0" }).then((r) => {
        Object.assign(state, { shelves: r.shelves || [], from: r.club_from || {} });
        store("shelves", state.shelves);
        if (here()) head(), panel();
      }, () => {});
    try {
      const r = await invoke("browse", { section: looks().section, query: { q, page, sort: state.order } });
      if (seq !== state.seq || !here() || state.shelf !== shelf) return;
      const list = [...(r.drawn ? [{ ...r.drawn, drawn: true }] : []), ...(r.items || [])];
      state.skins = page === 1 ? list : [...state.skins, ...list];
      state.wears = !!r.wears;
      const near = list.findIndex((x) => x.lacks),
        apart = near >= 0 && !(page > 1 && near === 0) ? near : -1;
      const html = list.map((x, i) => (i === apart ? `<p class="look-near">${near > 0 ? "Similar" : "There are no exact matches, here are similar ones"}</p>` : "") + lookCard(x)).join("");
      if (page === 1) {
        box.innerHTML = html || `<div class="empty">${art("hat")}<p>${looks().none}. Describe it another way or shorter.</p></div>`;
        const examples = $("#look-examples");
        if (examples) examples.innerHTML = r.lost?.length
          ? `<span class="faint">Not understood: ${e(r.lost.join(", "))}</span>`
          : (r.examples || []).slice(0, 6).map((x) => `<button type="button" class="chip-word" data-look-example="${e(x)}">${e(x)}</button>`).join("");
      } else box.insertAdjacentHTML("beforeend", html);
      more.innerHTML = r.more ? `<button type="button" class="btn" data-skin-page="${page + 1}" data-q="${e(q)}">Show more</button>` : "";
      dresser.liven(box);
    } catch (err) {
      if (seq !== state.seq || !here()) return;
      const why = `<p class="muted">${e(String(err?.message || err))}</p><button type="button" class="btn" data-skin-page="${page}" data-q="${e(q)}">${icon("refresh")}Try again</button>`;
      // A failed "show more" keeps what is already shown.
      if (page === 1) box.innerHTML = `<div class="empty">${art("compass")}<h3>${looks().failed}</h3>${why}</div>`;
      else more.innerHTML = why;
    }
  }
  window.listLooks = (q) => search(q);

  // The panel follows what the forum answers, except under a slider being moved.
  document.addEventListener("dressed", () => {
    if (s.tab === "wardrobe" && !state.tune && !state.sure) panel();
    ticking();
  });
  // The strip of the collection follows the quests: a reward may wait in it.
  document.addEventListener("quests", () => here() && collection());

  return { open, click };
})();
