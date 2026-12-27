// Pictures drawn in code from the real ingredient list (FoodArt.kt), so a new pizza in menu.json gets one for free.
// Coordinates: centre 0,0 and edge at r. The same random numbers as Kotlin, so each dish looks as it does in the app.
import { Ingredients } from "./core.js";

const TAU = 2 * Math.PI;

/** Java's String.hashCode and Kotlin's Random(seed). */
function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h;
}
class Random {
  constructor(seed) {
    const high = seed >> 31;
    [this.x, this.y, this.z, this.w, this.v, this.add] = [seed, high, 0, 0, ~seed, (seed << 10) ^ (high >>> 4)];
    for (let i = 0; i < 64; i++) this.int();
  }
  int() {
    let t = this.x;
    t ^= t >>> 2;
    [this.x, this.y, this.z] = [this.y, this.z, this.w];
    const v = this.v;
    this.w = v;
    t = t ^ (t << 1) ^ v ^ (v << 4);
    this.v = t;
    this.add = (this.add + 362437) | 0;
    return (t + this.add) | 0;
  }
  float() { return (this.int() >>> 8) / 2 ** 24; }
  boolean() { return this.int() < 0; }
  below(n) {
    if ((n & -n) === n) return n === 1 ? (this.int(), 0) : this.int() >>> (32 - Math.log2(n));
    let bits, value;
    do { bits = this.int() >>> 1; value = bits % n; } while (bits - value + (n - 1) > 0x7fffffff);
    return value;
  }
  shuffle(all) {
    for (let i = all.length - 1; i > 0; i--) {
      const j = this.below(i + 1);
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  }
}

/** A canvas with the few shapes the drawings need. */
class Pen {
  constructor(ctx) { this.c = ctx; ctx.lineJoin = "round"; }
  at(x, y, degrees, draw) {
    this.c.save();
    this.c.translate(x, y);
    this.c.rotate((degrees * Math.PI) / 180);
    draw();
    this.c.restore();
  }
  clip(path, draw) { this.c.save(); this.c.clip(path); draw(); this.c.restore(); }
  fill(path, color) { this.c.fillStyle = color; this.c.fill(path); }
  stroke(path, color, width, cap = "butt") {
    Object.assign(this.c, { strokeStyle: color, lineWidth: width, lineCap: cap });
    this.c.stroke(path);
  }
  circle(color, radius, x = 0, y = 0) { this.fill(oval(x, y, radius, radius), color); }
  ring(color, radius, width, x = 0, y = 0) { this.stroke(oval(x, y, radius, radius), color, width); }
  oval(color, x, y, w, h) { this.fill(oval(x + w / 2, y + h / 2, w / 2, h / 2), color); }
  box(color, x, y, w, h, corner) { this.fill(box(x, y, w, h, corner), color); }
  line(color, x1, y1, x2, y2, width, cap = "round") {
    const p = new Path2D();
    p.moveTo(x1, y1);
    p.lineTo(x2, y2);
    this.stroke(p, color, width, cap);
  }
  arc(color, x, y, w, h, start, sweep, width, cap) {
    const p = new Path2D();
    p.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, (start * Math.PI) / 180, ((start + sweep) * Math.PI) / 180);
    this.stroke(p, color, width, cap);
  }
  vertical(from, to) {
    const g = this.c.createLinearGradient(0, from, 0, to);
    g.addColorStop(0, crustLight);
    g.addColorStop(1, crustDark);
    return g;
  }
}
function oval(x, y, rx, ry) { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU); return p; }
/** Written out: roundRect is missing on older iPhones. */
function box(x, y, w, h, corner) {
  const p = new Path2D(), k = Math.min(corner, w / 2, h / 2);
  p.moveTo(x + k, y);
  p.arcTo(x + w, y, x + w, y + h, k);
  p.arcTo(x + w, y + h, x, y + h, k);
  p.arcTo(x, y + h, x, y, k);
  p.arcTo(x, y, x + w, y, k);
  p.closePath();
  return p;
}

const crustLight = "#E9B567", crustDark = "#B8732C";
const char = (alpha) => `rgba(107,58,23,${alpha})`;

/** Draws a dish on a square canvas, without the ingredients taken off. */
export function drawDish(canvas, item, removed = []) {
  const { pen, r } = prepare(canvas);
  const pieces = layOut(item, removed);
  ({
    PIZZA: () => pizza(pen, r * 0.96, item, removed, pieces),
    CALZONE: () => calzone(pen, r, pieces),
    BAGUETTE: () => bread(pen, r, 1.9, 0.78, 0.39, pieces),
    TOAST: () => bread(pen, r, 1.65, 1.2, 0.28, pieces),
    SLICE: () => bread(pen, r, 1.5, 1.5, 0.1, pieces, true),
    PIADINA: () => piadina(pen, r, pieces),
    BURGER: () => burger(pen, r, item),
    FRIED: () => fried(pen, r, item),
  })[item.shape]();
}

const lookalike = {
  "#CARNE": "salamino", "#PESCE": "gamberi", "#FORMAGGI": "gorgonzola", "#VERDURE": "pomodorini", pomodoro: "pomodorini",
  "#FUNGHI": "funghi", funghi_misti: "funghi", mozzarella: "bufala", sette_formaggi: "formaggio", crema_radicchio: "radicchio",
  verdure_miste: "zucchine", verdure_griglia: "melanzane",
};
/** One ingredient by itself, for the filter. The key can also be a whole kind. */
export function drawIngredient(canvas, key) {
  const { pen, r } = prepare(canvas), id = lookalike[key] ?? key;
  topping(pen, id, r * 0.52, new Random(hash(id)));
}

function prepare(canvas) {
  const size = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 3));
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.translate(size / 2, size / 2);
  return { pen: new Pen(ctx), r: size / 2 };
}

const background = ["pomodoro", "mozzarella", "crema_radicchio", "farcitura", "ripieno_ascolana"];
const mixes = {
  verdure_miste: ["zucchine", "melanzane", "peperoni"], verdure_griglia: ["zucchine", "melanzane", "peperoni"],
  sette_formaggi: ["gorgonzola", "brie", "grana", "ricotta"], funghi_misti: ["champignon", "porcini", "chiodini"],
};
const onTop = ["rucola", "origano", "pepe", "salsa_rosa", "grana"];

/** Points of a sunflower: evenly spread, never on top of each other. */
function layOut(item, removed) {
  const random = new Random(hash(item.id));
  const toppings = item.everything.filter((id) => !background.includes(id) && !removed.includes(id)).flatMap((id) => mixes[id] ?? [id]);
  if (!toppings.length) {
    if (item.shape !== "PIZZA") return [];
    return [0, 1, 2, 3, 4].map((i) => {
      const a = (i * TAU) / 5;
      return { id: "basilico", x: 0.42 * Math.cos(a), y: 0.42 * Math.sin(a), angle: random.float() * 360, scale: 1, seed: i };
    });
  }
  const total = Math.min(Math.max(Math.round(toppings.length * 4.2), 7), 18); // pieces in the picture: at least 7, at most 18
  const points = random.shuffle(Array.from({ length: total }, (_, i) => sunflower(0.74, i, total)));
  const pieces = points.map(([x, y], i) => ({
    id: toppings[i % toppings.length], x: x + random.float() * 0.05, y: y + random.float() * 0.05,
    angle: random.float() * 360, scale: 0.9 + random.float() * 0.25, seed: random.int(),
  }));
  // Leaves go on last, as in the kitchen.
  return pieces.sort((a, b) => onTop.includes(a.id) - onTop.includes(b.id));
}
function sunflower(radius, i, total, turn = 0) {
  const d = radius * Math.sqrt((i + 0.5) / total), a = i * 2.39996 + turn;
  return [d * Math.cos(a), d * Math.sin(a)];
}

function pizza(pen, r, item, removed, pieces) {
  const random = new Random(hash(item.id));
  const crust = pen.c.createRadialGradient(0, 0, 0, 0, 0, r);
  crust.addColorStop(0.5, crustLight);
  crust.addColorStop(1, crustDark);
  pen.circle(crust, r);
  for (let i = 0; i < 16; i++) {
    const a = random.float() * TAU, d = r * (0.9 + random.float() * 0.06);
    pen.circle(char(0.25 + random.float() * 0.35), r * (0.02 + random.float() * 0.035), d * Math.cos(a), d * Math.sin(a));
  }
  const has = (id) => item.everything.includes(id) && !removed.includes(id);
  pen.circle(has("pomodoro") ? "#CF3A1E" : has("crema_radicchio") ? "#A0587A" : "#F6E3B4", r * 0.84);
  pen.ring("rgba(0,0,0,.1)", r * 0.84, r * 0.03);
  if (has("mozzarella") || has("bufala")) {
    const plain = has("mozzarella"), count = plain ? 26 : 9;
    for (let i = 0; i < count; i++) {
      const [x, y] = sunflower(r * 0.72, i, count, 1);
      const s = r * (0.09 + random.float() * 0.08) * (plain ? 1 : 1.35);
      pen.oval("rgba(255,243,210,.93)", x - s * 1.25, y - s, s * 2.5, s * 2);
      if (i % 4 === 0) pen.circle("rgba(221,162,76,.45)", s * 0.4, x, y);
    }
  }
  pieces.forEach((p) => piece(pen, p, r));
}

const piece = (pen, p, r, wide = 1, high = 1) =>
  pen.at(p.x * r * wide, p.y * r * high, p.angle, () => topping(pen, p.id, r * 0.135 * p.scale, new Random(p.seed)));

function bread(pen, r, wide, high, corner, pieces, sauce = false) {
  const [w, h] = [wide * r, high * r], inset = r * 0.09;
  pen.at(0, 0, wide > high ? -12 : 0, () => {
    pen.box(pen.vertical(-h / 2, h / 2), -w / 2, -h / 2, w, h, corner * r);
    pen.clip(box(-w / 2 + inset, -h / 2 + inset, w - 2 * inset, h - 2 * inset, Math.max(corner * r - inset, r * 0.05)), () => {
      pen.box(sauce ? "#CF3A1E" : "#F8E3B0", -w / 2, -h / 2, w, h, 0);
      for (let i = 0; i < 14; i++) {
        const [x, y] = sunflower(0.8, i, 14);
        pen.circle("#FFF6DC", r * 0.13, (x * w) / 2, (y * h) / 2);
      }
      pieces.forEach((p) => piece(pen, p, r, wide / 2, high / 2));
    });
  });
}

function halfMoon(r) {
  const p = new Path2D();
  p.ellipse(0, r * 0.2, r * 0.95, r * 0.95, 0, Math.PI, TAU);
  p.quadraticCurveTo(r * 0.95, r * 0.42, r * 0.7, r * 0.42);
  p.lineTo(-r * 0.7, r * 0.42);
  p.quadraticCurveTo(-r * 0.95, r * 0.42, -r * 0.95, r * 0.2);
  p.closePath();
  return p;
}

function calzone(pen, r, pieces) {
  pieces.filter((p) => p.y > 0).forEach((p) =>
    pen.at(p.x * r * 0.95, r * 0.42, p.angle, () => topping(pen, p.id, r * 0.13, new Random(p.seed))));
  const body = halfMoon(r);
  pen.fill(body, pen.vertical(-r * 0.7, r * 0.5));
  pen.clip(body, () => {
    const random = new Random(7);
    for (let i = 0; i < 12; i++) pen.circle(char(0.3), r * (0.02 + random.float() * 0.05), (random.float() - 0.5) * 1.6 * r, (random.float() - 0.6) * r);
    pen.oval("rgba(207,58,30,.85)", -r * 0.45, -r * 0.35, r * 0.9, r * 0.3);
  });
  for (let i = 0; i < 11; i++) pen.arc(char(0.45), -r * 0.85 + i * r * 0.155, r * 0.24, r * 0.15, r * 0.2, 200, 140, r * 0.02);
}

function piadina(pen, r, pieces) {
  pen.at(0, 0, -10, () => {
    const top = halfMoon(r);
    pen.at(0, r * 0.12, 0, () => pen.fill(top, "#D9AE6B"));
    pieces.filter((p) => p.y > 0).forEach((p) =>
      pen.at(p.x * r * 1.05, r * 0.46, p.angle, () => topping(pen, p.id, r * 0.15, new Random(p.seed))));
    pen.fill(top, "#F3DBA9");
    pen.clip(top, () => {
      const random = new Random(3);
      for (let i = 0; i < 20; i++) pen.circle("rgba(176,122,60,.4)", r * (0.02 + random.float() * 0.04), (random.float() - 0.5) * 1.8 * r, (random.float() - 0.6) * 1.2 * r);
    });
  });
}

function burger(pen, r, item) {
  const fill = (...ids) => ids.some((id) => item.everything.includes(id));
  const layer = (color, y, h, w) => pen.box(color, -w * r, y * r, 2 * w * r, h * r, (h * r) / 2);
  // fries behind
  for (let i = 0; i < 7; i++) {
    const x = (0.38 + i * 0.07) * r;
    pen.line("#F9C846", x, r * 0.55, x + (i - 3) * 0.05 * r, -r * (0.35 + (i % 3) * 0.12), r * 0.07);
  }
  pen.at(-r * 0.14, 0, 0, () => {
    layer(crustDark, 0.38, 0.28, 0.72);
    layer(fill("hamburger_vegetale") ? "#7D8B3F" : fill("cotoletta") ? "#D08B34" : fill("porchetta") ? "#C08A62" : "#6B3A24", 0.16, 0.24, 0.76);
    layer("#FFCB45", 0.08, 0.12, 0.78);
    if (fill("pomodori", "peperoni")) layer("#E8402A", 0, 0.11, 0.72);
    if (fill("lattuga", "zucchine")) layer("#6FAE3E", -0.08, 0.11, 0.82);
    const bun = new Path2D();
    bun.ellipse(0, -r * 0.07, r * 0.74, r * 0.65, 0, Math.PI, TAU);
    bun.closePath();
    pen.fill(bun, pen.vertical(-r * 0.72, 0));
    [[-0.4, -0.35], [-0.15, -0.55], [0.1, -0.4], [0.35, -0.5], [0.5, -0.25], [-0.55, -0.18]]
      .forEach(([x, y]) => pen.oval("#FFF2D0", x * r, y * r, r * 0.09, r * 0.05));
  });
}

function fried(pen, r, item) {
  const random = new Random(hash(item.id));
  const golden = "#E0A03A", top = "#F4C360", edge = "#B97A22";
  if (item.everything.includes("patatine_fritte")) {
    for (let i = 0; i < 15; i++) {
      const x = ((i % 5) - 2) * 0.25 * r + (random.float() - 0.5) * r * 0.08;
      const y = (-0.55 + Math.floor(i / 5) * 0.22) * r + Math.abs((i % 5) - 2) * 0.06 * r;
      pen.at(x, y, 80 + random.float() * 25, () => {
        pen.box("#F9C846", -r * 0.34, -r * 0.05, r * 0.75, r * 0.1, r * 0.02);
        pen.box("#FFE08A", -r * 0.34, -r * 0.05, r * 0.75, r * 0.035, r * 0.02);
      });
    }
  } else {
    // Few and large: never more than the 8 or 10 pieces of a real portion.
    [[-0.24, -0.5], [0.2, -0.53], [-0.46, -0.2], [0.44, -0.22], [-0.01, -0.2]].forEach(([x, y]) => {
      const long = item.name.startsWith("Crocchette");
      pen.at(x * r, y * r, long ? -35 + random.float() * 70 : 0, () => {
        if (item.name.startsWith("Anelli")) {
          pen.ring(golden, r * 0.22, r * 0.13);
          pen.ring(top, r * 0.235, r * 0.04);
        } else if (long) {
          pen.box(edge, -r * 0.3, -r * 0.16, r * 0.6, r * 0.32, r * 0.16);
          pen.box(golden, -r * 0.28, -r * 0.14, r * 0.56, r * 0.28, r * 0.14);
          pen.box(top, -r * 0.2, -r * 0.1, r * 0.36, r * 0.08, r * 0.04);
        } else {
          pen.circle(edge, r * 0.25);
          pen.circle(golden, r * 0.23);
          pen.circle(top, r * 0.1, -r * 0.07, -r * 0.08);
        }
      });
    });
  }
  const cone = new Path2D();
  cone.moveTo(-r * 0.74, -r * 0.08);
  cone.quadraticCurveTo(0, r * 0.22, r * 0.74, -r * 0.08);
  cone.lineTo(r * 0.46, r * 0.9);
  cone.lineTo(-r * 0.46, r * 0.9);
  cone.closePath();
  pen.fill(cone, "#F7EFE2");
  pen.clip(cone, () => {
    for (let i = -3; i <= 3; i++) pen.line("#D7141A", i * 0.24 * r, -r * 0.1, i * 0.155 * r, r * 0.9, r * 0.07, "butt");
  });
}

// --- Toppings: u is about half their width ---

const smokedOr = (id, smoked, plain) => (id.endsWith("affumicata") ? smoked : plain);

function topping(pen, id, u, random) {
  const { looksLike } = Ingredients.get(id);
  if (looksLike) return topping(pen, looksLike, u, random);

  const disc = (color, size, edge) => { pen.circle(color, size * u); if (edge) pen.ring(edge, size * u, size * u * 0.2); };
  const dots = (color, count, size, spread = 1) => {
    for (let i = 0; i < count; i++) pen.circle(color, u * spread * size, (random.float() - 0.5) * u * spread * 1.3, (random.float() - 0.5) * u * spread * 1.3);
  };
  /** Thin sliced ham: a wavy ribbon with a paler fat line. */
  const ribbon = (color, fat) => {
    const p = new Path2D();
    p.moveTo(-1.3 * u, 0);
    p.bezierCurveTo(-0.7 * u, -1.1 * u, -0.3 * u, u, 0.3 * u, -0.1 * u);
    p.bezierCurveTo(0.6 * u, -0.7 * u, u, 0.5 * u, 1.3 * u, 0);
    pen.stroke(p, color, u * 0.85, "round");
    pen.stroke(p, fat, u * 0.16, "round");
  };
  const bar = (color, length, width, y = 0) => pen.line(color, (-length * u) / 2, y * u, (length * u) / 2, y * u, width * u);
  const chunk = (color, size = 1) => {
    const p = new Path2D();
    for (let i = 0; i < 7; i++) {
      const a = (i * TAU) / 7, d = u * size * (0.65 + random.float() * 0.4);
      p.lineTo(d * Math.cos(a), d * Math.sin(a));
    }
    p.closePath();
    pen.fill(p, color);
    pen.stroke(p, "rgba(0,0,0,.14)", u * size * 0.12);
  };
  const leaf = (color, vein, size, width = 0.6) => {
    const s = u * size, p = new Path2D();
    p.moveTo(-1.2 * s, 0);
    p.quadraticCurveTo(0, -width * 2 * s, 1.2 * s, 0);
    p.quadraticCurveTo(0, width * 2 * s, -1.2 * s, 0);
    pen.fill(p, color);
    pen.line(vein, -1.3 * s, 0, 0.8 * s, 0, s * 0.1);
  };
  const mushroom = (cap, stem, size = 1) => {
    const s = u * size, p = new Path2D();
    pen.box(stem, -0.28 * s, -0.1 * s, 0.56 * s, s, 0.2 * s);
    p.ellipse(0, -0.05 * s, s, 0.85 * s, 0, Math.PI, TAU);
    p.closePath();
    pen.fill(p, cap);
    pen.arc("rgba(0,0,0,.15)", -0.65 * s, -0.55 * s, 1.3 * s, 1.1 * s, 180, 180, s * 0.1);
  };
  const arc = (color, size, width, sweep = 200) =>
    pen.arc(color, -0.85 * u * size, -0.85 * u * size, 1.7 * u * size, 1.7 * u * size, 0, sweep, width * u * size, "round");

  switch (id) {
    case "basilico": return leaf("#3E8E2F", "#2C6B21", 1.15);
    case "salamino": case "salamino_piccante": case "spianata": case "soppressa":
      disc(id === "soppressa" ? "#B4504A" : "#B5261E", 1.1, "#8A1712");
      return dots("#F0B9A2", 6, 0.11);
    case "cotto": return ribbon("#F2A3A0", "#FBD5CF");
    case "crudo": case "culatello": return ribbon("#C2474A", "#F6D3C8");
    case "speck": case "bresaola": case "cavallo": return ribbon("#7E1F28", "#B45A57");
    case "pancetta": case "pancetta_affumicata": case "pancetta_arrotolata": case "bacon": case "guanciale":
      bar("#C4544A", 1.9, 0.85);
      bar("#F7DCC6", 1.8, 0.2, -0.12);
      return bar("#F7DCC6", 1.6, 0.14, 0.22);
    case "salsiccia": case "porchetta": case "hamburger": case "cotoletta": case "pollo":
      chunk(id === "porchetta" ? "#C08A62" : "#9A5638");
      return dots("#6F3520", 4, 0.09);
    case "wurstel": return disc("#EE8F78", 0.85, "#C9573F");
    case "acciughe":
      bar("#6E5A4E", 2.4, 0.5);
      return bar("#B9A89A", 2.1, 0.14, -0.05);
    case "tonno": return chunk("#D9A98C", 0.95);
    case "salmone": return ribbon("#F58A5B", "#FFC9AC");
    case "gamberi": case "gamberetti": case "gamberoni":
      arc("#F47C50", 1, 0.55, 230);
      return arc("#FFC2A3", 1, 0.14, 230);
    case "gorgonzola":
      chunk("#FBF3D9");
      return dots("#5C8397", 5, 0.13);
    case "grana": case "pecorino": return leaf("#FBE7A6", "#E2C265", 0.95, 0.3);
    case "burrata": case "ricotta": case "stracchino": case "robiola": case "bufala":
      return disc("#FFFDF6", id === "burrata" ? 1.35 : 1, "#EDE3CC");
    case "brie": case "asiago": case "emmenthal": case "fontina": case "scamorza": case "scamorza_affumicata":
    case "provola": case "provola_affumicata": case "formaggio":
      pen.box(smokedOr(id, "#E3A44A", "#FBDD85"), -u * 0.9, -u * 0.7, u * 1.8, u * 1.4, u * 0.3);
      return dots("#E0B14C", 3, 0.16, 0.8);
    case "pomodorini": case "pomodorini_gialli": case "pomodori": {
      const yellow = id === "pomodorini_gialli";
      disc(yellow ? "#FFCB3B" : "#E8402A", id === "pomodori" ? 1.25 : 0.95, yellow ? "#E59E12" : "#B31F12");
      for (const a of [0, 120, 240]) pen.at(0, 0, a, () => pen.oval(yellow ? "#FFE795" : "#FF9A7A", u * 0.15, -u * 0.2, u * 0.5, u * 0.4));
      return;
    }
    case "pomodori_secchi": return chunk("#9E2318", 0.85);
    case "cipolla": case "cipolla_tropea":
      arc("#A4487E", 1.15, 0.2);
      return arc("#EBC3DC", 0.8, 0.2);
    case "olive": case "olive_nere":
      disc("#8A3B22", 0.42);
      return pen.ring(id === "olive_nere" ? "#2B2230" : "#55682A", u * 0.58, u * 0.38);
    case "capperi": return dots("#6B7F35", 4, 0.2, 1.2);
    case "fagioli": return dots("#8E3B2C", 4, 0.32, 1.2);
    case "aglio": return dots("#FFF4DC", 4, 0.2, 1.3);
    case "peperoni": case "peperoni_fritti": return arc(random.boolean() ? "#E3261B" : "#FFC21F", 1.2, 0.36, 160);
    case "melanzane": case "melanzane_fritte":
      disc("#D9BE8A", 1.15, "#4B2647");
      return dots("#A98555", 5, 0.08);
    case "zucchine":
      disc("#DDE7A5", 1, "#4F7D2B");
      return dots("#B4C770", 4, 0.09, 0.8);
    case "radicchio": return leaf("#7F1D47", "#F3D9E2", 1.1, 0.4);
    case "rucola": case "lattuga":
      leaf("#4E9A33", "#8CC46A", 1.15, 0.28);
      return pen.at(0, 0, 55, () => leaf("#3F8529", "#8CC46A", 0.7, 0.35));
    case "spinaci": case "friarielli": return leaf("#2F6B2A", "#6FA35B", 1.15, 0.5);
    case "carciofi": return artichokeWedge(pen, u * 1.2);
    case "asparagi":
      bar("#6B9A3C", 2.4, 0.34);
      return pen.circle("#4A7526", u * 0.28, 1.2 * u, 0);
    case "patate": case "patate_bollite": return disc("#F7DD8B", 1.05, "#E2BC5B");
    case "patatine_fritte":
      bar("#F9C846", 2.2, 0.42);
      return bar("#FFE08A", 2, 0.12, -0.08);
    case "funghi": case "champignon": return mushroom("#E9D9C3", "#FBF3E6");
    case "porcini": return mushroom("#8B5A33", "#EAD3AE", 1.1);
    case "chiodini": return mushroom("#C88945", "#F1DDB5", 0.8);
    case "uovo":
      disc("#FFFDF5", 1.15);
      return pen.circle("#FFB81C", u * 0.5);
    case "noci": return chunk("#B07A45", 0.7);
    case "mandorle": return leaf("#F3DDB8", "#C59A60", 0.6, 0.45);
    case "origano": case "rosmarino": return dots("#4F6B2A", 8, 0.08, 1.8);
    case "pepe": return dots("#2E2622", 8, 0.07, 1.8);
    case "salsa_rosa": return bar("#FFA38C", 2.6, 0.3);
    case "hamburger_vegetale": return chunk("#7D8B3F");
    default: return dots("#B8893F", 3, 0.15);
  }
}

/** A marinated wedge, as it goes on a pizza: pale heart below, thin yellow leaves opening above it. */
function artichokeWedge(pen, u) {
  pen.at(0, 0.85 * u, 0, () => {
    // From the outer leaves to the middle ones, each pair over the one before.
    for (const [tilt, length, color] of [[34, 1.6, "#B79A35"], [24, 1.8, "#CDB045"], [15, 1.75, "#DBC35C"], [6, 1.85, "#E6D37A"]]) {
      for (const side of [-1, 1]) {
        pen.at(0, 0, side * tilt, () => {
          const p = new Path2D();
          p.moveTo(0, 0);
          p.bezierCurveTo(-0.62 * u, -0.35 * length * u, -0.34 * u, -0.8 * length * u, -0.1 * u, -length * u);
          p.lineTo(0.1 * u, -0.95 * length * u);
          p.bezierCurveTo(0.34 * u, -0.8 * length * u, 0.62 * u, -0.35 * length * u, 0, 0);
          pen.fill(p, color);
          pen.stroke(p, "#8F7426", u * 0.06);
        });
      }
    }
    const heart = new Path2D();
    heart.moveTo(-0.3 * u, 0.22 * u);
    heart.bezierCurveTo(-0.75 * u, -0.3 * u, -0.45 * u, -0.75 * u, 0, -0.95 * u);
    heart.bezierCurveTo(0.45 * u, -0.75 * u, 0.75 * u, -0.3 * u, 0.3 * u, 0.22 * u);
    heart.closePath();
    pen.fill(heart, "#F6EFC4");
    pen.stroke(heart, "#E0D08C", u * 0.05);
    for (const x of [-0.2, 0, 0.2]) pen.line("#DCCB86", x * 0.6 * u, -0.25 * u, x * 1.3 * u, -0.65 * u, u * 0.05);
  });
}
