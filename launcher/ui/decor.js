"use strict";
/* ——— The look shared by the site and the launcher ———
   One table of colours and places, and one arithmetic of colour. The launcher reads this file
   as it is, the site builds its page "Оформление" from it (frontend/decor.js), and the server
   checks a choice against internal/app/decor.json, which frontend/decor-table.mjs writes from
   here. A choice belongs to the account, so both must know the same names. */
globalThis.forumDecor = (() => {
  /* A theme names two colours: the accent, and the tone the panels take. tint is how strongly
     they take it, depth how dark they are. "backdrop" takes its colour from the place and
     "outfit" from what the player wears. */
  const THEMES = [
    { id: "diamond", title: "Алмаз", hint: "Синий mcDev", accent: "#46abff", tone: "#2f6fd0" },
    { id: "backdrop", title: "Под фон", hint: "Цвет берётся от выбранного места" },
    { id: "outfit", title: "Под наряд", hint: "Цвет ваших вещей из гардероба" },
    { id: "emerald", title: "Изумруд", hint: "Зелёный и глубокая хвоя", accent: "#3fd98a", tone: "#1f9a6a" },
    { id: "amethyst", title: "Аметист", hint: "Сиреневый, как жеода", accent: "#b48cff", tone: "#7a4fe0", tint: 1.15 },
    { id: "sakura", title: "Сакура", hint: "Розовый и вечерние вишни", accent: "#ff93c4", tone: "#c2528e", tint: 1.05 },
    { id: "nether", title: "Незер", hint: "Лава и тёмный кирпич", accent: "#ff7a45", tone: "#b23a22", tint: 1.1 },
    { id: "redstone", title: "Редстоун", hint: "Красный на чёрном камне", accent: "#ff5a5a", tone: "#8a5a5a", tint: 0.35, depth: 0.86 },
    { id: "gold", title: "Золото", hint: "Тёплый металл и дуб", accent: "#ffc83d", tone: "#a8752a", tint: 0.9 },
    { id: "lagoon", title: "Лагуна", hint: "Бирюза и морская глубина", accent: "#31d6cf", tone: "#1c8fa6", tint: 1.1 },
    { id: "end", title: "Край", hint: "Эндерняк в пустоте", accent: "#dfe08a", tone: "#6a4bb0", tint: 1.2, depth: 0.9 },
    { id: "ice", title: "Лёд", hint: "Бледный иней", accent: "#a9ddff", tone: "#6b8fb0", tint: 0.6 },
    { id: "obsidian", title: "Обсидиан", hint: "Почти чёрный, бережёт экран OLED", accent: "#a99bff", tone: "#5b4c9a", tint: 0.45, depth: 0.5 },
    { id: "own", title: "Свои цвета", hint: "Два цвета, глубина и сочность" },
  ];

  /* Places photographed in the game itself, all round, and the skies of mcDev Visuals over the
     same shore. light is the hour for the player and for the land under a sky; from is where
     the turn begins, in degrees; falls is what the game lets fall or fly there; tone is the
     colour taken from the place; stand is the platform that suits it. swing: the view goes there
     and back and never as far as the seam of the picture, a quarter of the turn from its edge.
     live: the view of mcDev itself, drawn as it goes (frontend/scene-live.mjs) by night or by day. */
  const PLACES = [
    { id: "mcdev", tone: "#46abff", title: "Ночь mcDev", hint: "Знак над морем облаков, падают звёзды", scene: "mcdev-night", live: "night", light: "night", from: 0, stand: "quartz" },
    { id: "mcdev-day", tone: "#5aa9ff", title: "День mcDev", hint: "Знак в утренних облаках, птицы и блики на воде", scene: "mcdev-day", live: "day", light: "day", from: 0, stand: "quartz" },
    { id: "dusk", tone: "#ff9d5c", title: "Закат у озера", hint: "Солнце ушло за холм, на пасеке горят фонари", scene: "lake-evening", light: "evening", from: 34, falls: "petals", stand: "grass" },
    { id: "dawn", tone: "#ffb38a", title: "Утро у озера", hint: "Первые лучи над вишнёвым холмом", scene: "lake-dawn", light: "dawn", from: 196, falls: "petals", stand: "grass" },
    { id: "hills", tone: "#63c3ff", title: "День у озера", hint: "Вишни в цвету и водопад на горе", scene: "lake-day", light: "day", from: 186, falls: "petals", stand: "grass" },
    { id: "night", tone: "#8aa8ff", title: "Ночь у озера", hint: "Луна над вишнями, свет в окнах, светлячки", scene: "lake-night", light: "night", from: 206, falls: "fireflies", stand: "grass" },
    { id: "cherry", tone: "#ff9fcb", title: "Вишнёвая роща", hint: "Поляна в лепестках и река внизу", scene: "cherry-day", light: "day", from: 95, swing: true, falls: "petals", stand: "blossom" },
    { id: "cherry-dusk", tone: "#ff9a6b", title: "Роща на закате", hint: "Последний свет между стволами", scene: "cherry-evening", light: "evening", from: 95, swing: true, falls: "petals", stand: "blossom" },
    { id: "winter", tone: "#9fc6ff", title: "Зимняя деревня", hint: "Снежные холмы и тихая река", scene: "winter-day", light: "day", from: 0, falls: "snow", stand: "snow" },
    { id: "winter-dusk", tone: "#ffb071", title: "Зимний закат", hint: "Солнце садится за белую гору", scene: "winter-evening", light: "evening", from: 0, falls: "snow", stand: "snow" },
    { id: "winter-night", tone: "#a9b4ff", title: "Зимняя ночь", hint: "Синий снег и редкие огни", scene: "winter-night", light: "night", from: 0, falls: "snow", stand: "snow" },
    { id: "nether", tone: "#ff7a3c", title: "Незер", hint: "Лавопад и искажённый лес", scene: "nether-night", light: "night", from: 0, falls: "embers", stand: "magma" },
    { id: "end", tone: "#c9a2ff", title: "Город Края", hint: "Башни над бледным камнем", scene: "end-night", light: "night", from: 0, stand: "end" },
    { id: "sky:animedusk", tone: "#ff8fc7", title: "Аниме-вечер", hint: "Розовые облака над берегом", light: "evening", from: 180, falls: "petals", stand: "blossom" },
    { id: "sky:anime", tone: "#58b8ff", title: "Аниме-лето", hint: "Кучевые облака и яркое солнце", light: "day", from: 85, falls: "petals", stand: "isle" },
    { id: "sky:pastel", tone: "#ffa9c9", title: "Пастельный день", hint: "Нежное небо с розовым горизонтом", light: "day", from: 90, falls: "petals", stand: "cloud" },
    { id: "sky:lagoon", tone: "#2fd5dc", title: "Лазурная лагуна", hint: "Чистая лазурь и лёгкие облака", light: "day", from: 180, falls: "petals", stand: "sand" },
    { id: "sky:sunset", tone: "#ffb13d", title: "Золотой закат", hint: "Облака в золоте", light: "evening", from: 200, falls: "petals", stand: "planks" },
    { id: "sky:sakura", tone: "#ff94b8", title: "Сакура на рассвете", hint: "Розовое утро над вишнями", light: "dawn", from: 190, falls: "petals", stand: "blossom" },
    { id: "sky:pixel", tone: "#ff9a5a", title: "Пиксельный закат", hint: "Закат крупными пикселями", light: "evening", from: 200, falls: "petals", stand: "grass" },
    { id: "sky:synthwave", tone: "#ff5fd0", title: "Синтвейв", hint: "Ретро-солнце в неоновом небе", light: "night", from: 210, falls: "fireflies", stand: "neon" },
    { id: "sky:inferno", tone: "#ff6534", title: "Пекло", hint: "Огненные тучи и искры", light: "night", from: 120, falls: "embers", stand: "magma" },
    { id: "sky:aurora", tone: "#4fe39a", title: "Северное сияние", hint: "Зелёные волны над горой", light: "night", from: 200, falls: "fireflies", stand: "snow" },
    { id: "sky:milky", tone: "#a9b6ff", title: "Млечный путь", hint: "Звёздная дуга над озером", light: "night", from: 150, falls: "fireflies", stand: "ice" },
    { id: "sky:nebula", tone: "#d07cff", title: "Туманность", hint: "Облака газа и яркие звёзды", light: "night", from: 110, falls: "fireflies", stand: "amethyst" },
    { id: "sky:void", tone: "#b98cff", title: "Пустота", hint: "Сиреневая бездна Края", light: "night", from: 190, stand: "end" },
    { id: "sky:orbit", tone: "#7fb4ff", title: "Орбита", hint: "Планета с кольцами на полнеба", light: "night", from: 150, falls: "fireflies", stand: "moon" },
  ];
  /** The picture of a place in /static/looks/scene/, without its ending. */
  const picture = (place) => place.scene || place.id.replace(":", "-");

  const between = (v, a, b) => Math.min(b, Math.max(a, v));
  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const isColour = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

  // OKLCH: lightness, strength and hue as the eye tells them apart.
  function parts(hex) {
    const [r, g, b] = channels(hex).map(linear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
      m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
      s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: Math.atan2(y, x) };
  }
  // A colour that no screen can show gives way in its strength, not in its hue.
  function hex({ l: L, c, h }) {
    for (let k = c; ; k *= 0.95) {
      const x = k * Math.cos(h),
        y = k * Math.sin(h);
      const l = (L + 0.3963377774 * x + 0.2158037573 * y) ** 3,
        m = (L - 0.1055613458 * x - 0.0638541728 * y) ** 3,
        s = (L - 0.0894841775 * x - 1.291485548 * y) ** 3;
      const rgb = [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
      ];
      if (k < 0.002 || rgb.every((v) => v > -0.0005 && v < 1.0005))
        return `#${rgb
          .map((v) => between(v, 0, 1))
          .map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0"))
          .join("")}`;
    }
  }
  const glow = (h) => {
    const [r, g, b] = channels(h).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [x, y] = [glow(a), glow(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  /** Two colours of the player's own, put right where they cannot be used. */
  function own(x) {
    const out = { accent: "#46abff", tone: "#2f6fd0", tint: 1, depth: 1 };
    for (const k of ["accent", "tone"]) if (isColour(x?.[k])) out[k] = x[k].toLowerCase();
    for (const [k, a, b] of [["tint", 0, 2], ["depth", 0.4, 1.3]]) if (Number.isFinite(x?.[k])) out[k] = between(x[k], a, b);
    return out;
  }
  const place = (id) => PLACES.find((p) => p.id === id);
  /** The colours of a choice. tone stands for a picture of one's own, outfit for the worn things. */
  function colours({ theme, own: mixed, place: at, tone } = {}, outfit) {
    if (theme === "own") return own(mixed);
    if (theme === "backdrop" || theme === "outfit") {
      const c = theme === "outfit" ? outfit : at === "own" ? tone : place(at)?.tone;
      return isColour(c) ? { accent: c, tone: c } : THEMES[0];
    }
    return THEMES.find((t) => t.id === theme) || THEMES[0];
  }
  /** The six numbers the site's colours are worked out from (frontend/css/app/decor.css). */
  function numbers({ accent, tone, tint = 1, depth = 1 }) {
    const a = parts(accent),
      t = parts(tone),
      turn = (h) => (((h * 180) / Math.PI) % 360 + 360) % 360,
      round = (v, n) => Number(v.toFixed(n));
    const h = turn(a.h),
      th = turn(t.h),
      apart = Math.abs(((th - h + 540) % 360) - 180);
    return {
      h: round(h, 1),
      // The other end of a gradient: the tone where it is a neighbour of the accent.
      h2: round(apart > 12 && apart < 75 ? th : (h + 24) % 360, 1),
      s: round(Math.min(a.c, 0.19), 3),
      th: round(th, 1),
      t: round(tint * between(t.c / 0.1, 0, 1), 2),
      deep: round(depth, 2),
    };
  }
  /** The same numbers as they stand in the style of the page. */
  const style = (n) => Object.entries(n).map(([k, v]) => `--${k}:${v}`).join(";");

  return { THEMES, PLACES, picture, place, between, channels, isColour, parts, hex, glow, contrast, own, colours, numbers, style };
})();
