// The rules of the app, without anything on screen: menu, tastes, order, friends, hours.
// The same rules as the Kotlin files named in each title: change both, or phones will disagree.
import { Pizzeria } from "./pizzeria.js";

// --- Kinds of ingredient (Ingredients.kt) ---

export const Kinds = {
  CARNE: { label: "Carne", allLabel: "Tutta la carne" },
  PESCE: { label: "Pesce", allLabel: "Tutto il pesce" },
  FORMAGGI: { label: "Formaggi", allLabel: "Tutti i formaggi" },
  VERDURE: { label: "Verdure", allLabel: "Tutte le verdure" },
  FUNGHI: { label: "Funghi", allLabel: "Tutti i funghi" },
  ALTRO: { label: "Altro", allLabel: "Altro" },
};

const cheeses = "asiago emmenthal gorgonzola fontina brie stracchino robiola scamorza provola pecorino grana ricotta".split(" ");
const vegetables = "melanzane zucchine peperoni radicchio cipolla carciofi spinaci asparagi funghi pomodorini olive".split(" ");
const mushrooms = ["champignon", "porcini", "chiodini"];

// [id, label, kindOf, may]
// kindOf: a variety of another ingredient, so avoiding "funghi" also avoids porcini.
// may: the flyer is vague here and the ingredient could contain these ("7 formaggi").
const list = {
  CARNE: [
    ["cotto", "Prosciutto cotto"], ["crudo", "Prosciutto crudo"], ["salamino", "Salamino", null, ["salamino_piccante"]],
    ["salamino_piccante", "Salamino piccante", "salamino"], ["salsiccia", "Salsiccia"], ["wurstel", "Würstel"], ["speck", "Speck"],
    ["porchetta", "Porchetta"], ["bresaola", "Bresaola"], ["guanciale", "Guanciale"],
    ["pancetta", "Pancetta", null, ["pancetta_affumicata", "pancetta_arrotolata"]],
    ["pancetta_affumicata", "Pancetta affumicata", "pancetta"], ["pancetta_arrotolata", "Pancetta arrotolata", "pancetta"],
    ["bacon", "Bacon"], ["soppressa", "Soppressa"], ["spianata", "Spianata"], ["culatello", "Culatello"],
    ["cavallo", "Sfilacci di cavallo"], ["hamburger", "Hamburger"], ["cotoletta", "Cotoletta"], ["pollo", "Pollo"],
  ],
  PESCE: [
    ["acciughe", "Acciughe"], ["tonno", "Tonno"], ["salmone", "Salmone"], ["gamberi", "Gamberi"],
    ["gamberetti", "Gamberetti", "gamberi"], ["gamberoni", "Gamberoni", "gamberi"],
  ],
  FORMAGGI: [
    ["mozzarella", "Mozzarella"], ["bufala", "Mozzarella di bufala", "mozzarella"], ["burrata", "Burrata"],
    ["gorgonzola", "Gorgonzola"], ["grana", "Grana"], ["pecorino", "Pecorino"], ["ricotta", "Ricotta"],
    ["stracchino", "Stracchino"], ["brie", "Brie"], ["asiago", "Asiago"], ["emmenthal", "Emmenthal"], ["fontina", "Fontina"],
    ["robiola", "Robiola"], ["scamorza", "Scamorza"], ["scamorza_affumicata", "Scamorza affumicata", "scamorza"],
    ["provola", "Provola"], ["provola_affumicata", "Provola affumicata", "provola"],
    ["sette_formaggi", "7 formaggi", null, cheeses], ["formaggio", "Formaggio", null, cheeses],
  ],
  VERDURE: [
    ["pomodoro", "Pomodoro"], ["pomodorini", "Pomodorini"], ["pomodorini_gialli", "Pomodorini gialli", "pomodorini"],
    ["pomodori", "Pomodori a fette"], ["pomodori_secchi", "Pomodori secchi"], ["cipolla", "Cipolla"],
    ["cipolla_tropea", "Cipolla di Tropea", "cipolla"], ["olive", "Olive", null, ["olive_nere"]], ["olive_nere", "Olive nere", "olive"],
    ["capperi", "Capperi"], ["aglio", "Aglio"], ["peperoni", "Peperoni"], ["peperoni_fritti", "Peperoni fritti", "peperoni"],
    ["melanzane", "Melanzane"], ["melanzane_fritte", "Melanzane fritte", "melanzane"], ["zucchine", "Zucchine"],
    ["radicchio", "Radicchio"], ["crema_radicchio", "Crema di radicchio", "radicchio"], ["rucola", "Rucola"],
    ["carciofi", "Carciofi"], ["asparagi", "Asparagi"], ["spinaci", "Spinaci"], ["friarielli", "Friarielli"], ["fagioli", "Fagioli"],
    ["lattuga", "Lattuga"], ["patate", "Patate", null, ["patate_bollite", "patatine_fritte"]],
    ["patate_bollite", "Patate bollite", "patate"], ["patatine_fritte", "Patatine fritte", "patate"],
    ["verdure_miste", "Verdure miste", null, vegetables], ["verdure_griglia", "Verdure alla griglia", null, vegetables],
  ],
  FUNGHI: [
    ["funghi", "Funghi", null, mushrooms], ["champignon", "Champignon", "funghi"], ["porcini", "Porcini", "funghi"],
    ["chiodini", "Chiodini", "funghi"], ["funghi_misti", "Funghi misti", "funghi", mushrooms],
  ],
  ALTRO: [
    ["uovo", "Uovo"], ["noci", "Noci"], ["mandorle", "Mandorle"], ["origano", "Origano"], ["rosmarino", "Rosmarino"], ["pepe", "Pepe"],
    ["salsa_rosa", "Salsa rosa"], ["hamburger_vegetale", "Hamburger vegetale"],
  ],
};

const specific = Object.entries(list).flatMap(([kind, all]) =>
  all.map(([id, label, kindOf = null, may = []]) => ({ id, label, kind, kindOf, may, inFilter: true })));

/** Fillings the flyer does not spell out. Never offered in the filter. */
const unknown = (all) => [
  { id: "farcitura", label: "Farcitura a scelta", kind: "ALTRO", kindOf: null, may: all.map((i) => i.id), inFilter: false },
  {
    id: "ripieno_ascolana", label: "Ripieno all'ascolana", kind: "ALTRO", kindOf: null, inFilter: false,
    may: [...all.filter((i) => i.kind === "CARNE").map((i) => i.id), ...cheeses],
  },
];
const builtInIds = new Set([...specific, ...unknown(specific)].map((i) => i.id));

export const Ingredients = {
  all: [],
  byId: new Map(),
  /** The ones that only the menu in use has. They replace those of the previous menu. */
  addNew(more) {
    const now = [...specific, ...more];
    this.all = [...now, ...unknown(now)];
    this.byId = new Map(this.all.map((i) => [i.id, i]));
  },
  get(id) {
    return this.byId.get(id) ?? { id, label: id.replaceAll("_", " "), kind: "ALTRO", kindOf: null, may: [], inFilter: true };
  },
  exists(id) { return this.byId.has(id); },
};
Ingredients.addNew([]);

// --- The menu (Menu.kt, MenuFile.kt) ---

/** search: other words that find the dish. */
export const Sections = {
  MESE: { label: "Pizza del mese", shape: "PIZZA" },
  CLASSICHE: { label: "Classiche", shape: "PIZZA" },
  SPECIALI: { label: "Speciali", shape: "PIZZA" },
  BIANCHE: { label: "Bianche", shape: "PIZZA" },
  MARE: { label: "Di mare", shape: "PIZZA" },
  PATATOSE: { label: "Patatose", shape: "PIZZA" },
  CALZONI: { label: "Calzoni", shape: "CALZONE" },
  BAGUETTE: { label: "Baguette", shape: "BAGUETTE" },
  PIADINE: { label: "Piadine e crostoni", shape: "PIADINA" },
  PANINI: { label: "Panini + patatine", shape: "BURGER" },
  FRITTI: { label: "Fritti", shape: "FRIED" },
  TRANCIO: { label: "Al trancio", shape: "SLICE" },
};
const sectionOrder = Object.keys(Sections);
const shapeWords = {
  PIZZA: "pizza", CALZONE: "calzone", BAGUETTE: "baguette", PIADINA: "piadina", TOAST: "crostone toast",
  BURGER: "panino burger", FRIED: "fritto", SLICE: "pizza trancio",
};
/** As JavaScript counts them: Sunday is 0. */
const dayNames = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];

function check(ok, message) { if (!ok) throw new Error(message); }
const isDay = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && plusDays(s, 0) === s;
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Reads menu.json. Any mistake throws, with the reason: half a menu would be worse than the previous one. */
export function parseMenu(text) {
  const o = JSON.parse(text);
  check(o.format === 1, "This app reads format 1 only");
  check(isDay(o.updated), "Wrong date in updated");
  check(/^\d{4}-(0[1-9]|1[0-2])$/.test(o.pizzaOfTheMonth), "Wrong pizzaOfTheMonth");

  const { opens, closes, closedDays, closures = [] } = o.hours;
  check(isTime(opens) && isTime(closes), "Wrong hours");
  check(opens < closes, "It closes before it opens");
  const closed = new Set(closedDays.map((name) => {
    const day = dayNames.findIndex((d) => forSearch(d) === forSearch(name));
    check(day >= 0, `Unknown day: ${name}`);
    return day;
  }));
  check(closed.size < 7, "Closed every day");

  const newOnes = newIngredients(o.newIngredients ?? []);
  const known = new Set([...builtInIds, ...newOnes.map((i) => i.id)]);
  Object.keys(o.dishes).forEach((s) => check(Object.hasOwn(Sections, s), `Unknown section: ${s}`));
  const dishes = sectionOrder.flatMap((s) => (o.dishes[s] ?? []).map((d) => dish(d, s, known)));
  check(dishes.length > 0, "No dishes");
  const ids = new Set();
  dishes.forEach((d) => { check(!ids.has(d.id), `Twice in the same section: ${d.name}`); ids.add(d.id); });

  return { updated: o.updated, opens, closes, closedDays: closed, closures: closures.map(closure), pizzaOfTheMonth: o.pizzaOfTheMonth, newIngredients: newOnes, dishes };
}

/** "2027-01-06" or "2027-08-09/2027-08-22". */
function closure(s) {
  const days = s.split("/").map((d) => d.trim());
  const [first, last] = [days[0], days.at(-1)];
  check(days.length <= 2 && days.every(isDay) && first <= last && last <= plusDays(first, 366), `Wrong closure: ${s}`);
  return [first, last];
}

function dish(o, section, known) {
  check(typeof o.name === "string", "A dish has no name");
  const name = o.name.trim();
  const ids = (s = "") => s.split(" ").filter(Boolean).map((id) => { check(known.has(id), `${name}: unknown ingredient ${id}`); return id; });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  check(slug, "A dish has no name");
  check("price" in o, `${name}: no price. Write null if it is only known at the desk`);
  const cents = o.price === null ? null : Math.round(o.price * 100);
  check(cents === null || (cents >= 50 && cents <= 10000), `${name}: strange price`);
  const ingredients = ids(o.ingredients), afterBake = ids(o.afterBake);
  check(ingredients.length > 0, `${name}: no ingredients`);
  const shape = o.shape ?? Sections[section].shape;
  check(Object.hasOwn(shapeWords, shape), `${name}: unknown shape ${shape}`);
  return { id: `${section.toLowerCase()}/${slug}`, name, section, cents, ingredients, afterBake, everything: [...ingredients, ...afterBake], detail: o.detail?.trim() || null, shape };
}

function newIngredients(all) {
  const mine = all.filter((i) => !builtInIds.has(i.id));
  check(new Set(mine.map((i) => i.id)).size === mine.length, "The same new ingredient twice");
  return mine.map(({ id, label, kind, kindOf, looksLike }) => {
    check(/^[a-z0-9_]+$/.test(id), `${id}: only small letters without accents, digits and _`);
    check(Object.hasOwn(Kinds, kind) && typeof label === "string", `${id}: wrong kind or label`);
    // Without this, avoiding "funghi" would let a new mushroom through.
    kindOf = kindOf || (kind === "FUNGHI" ? "funghi" : null);
    [kindOf, looksLike].filter(Boolean).forEach((i) => check(builtInIds.has(i), `${id}: unknown ingredient ${i}`));
    return { id, label, kind, kindOf, may: [], inFilter: true, looksLike: looksLike || null };
  });
}

/** The menu in use. */
export const Menu = {
  data: null,
  /** Without the pizza of the month, once that month is over. */
  dishes: [],
  /** Ingredients that appear in the menu, most used first. */
  filterable: [],
  byId: new Map(),
  use(data, month = nowIso().slice(0, 7)) {
    Ingredients.addNew(data.newIngredients);
    this.data = data;
    this.byId = new Map(data.dishes.map((d) => [d.id, d]));
    this.dishes = data.dishes.filter((d) => d.section !== "MESE" || month === data.pizzaOfTheMonth);
    this.filterable = Ingredients.all.filter((i) => i.inFilter)
      .map((i) => [i, data.dishes.filter((d) => has(d, i.id)).length])
      .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([i]) => i);
  },
  find(id) { return this.byId.get(id); },
};

export const isPizza = (item) => item.shape === "PIZZA";

/** "Da mercoledì a domenica", or the single days when they do not follow each other. */
export function openDaysLabel() {
  const { closedDays } = Menu.data;
  const open = [1, 2, 3, 4, 5, 6, 0].filter((d) => !closedDays.has(d));
  if (open.length === 7) return "Tutti i giorni";
  const first = open.filter((d) => closedDays.has((d + 6) % 7));
  const label = first.length === 1 && open.length > 2
    ? `da ${dayNames[first[0]]} a ${dayNames[(first[0] + open.length - 1) % 7]}`
    : open.map((d) => dayNames[d]).join(", ");
  return capital(label);
}

export const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// --- Tastes and search (Filter.kt) ---
// A key is an ingredient id, or a whole kind written as "#CARNE". A filter is { without: [keys], with: [keys] }.

export const noFilter = Object.freeze({ without: [], with: [] });
export const kindKey = (kind) => `#${kind}`;
export const keyLabel = (key) => (key.startsWith("#") ? Kinds[key.slice(1)].allLabel : Ingredients.get(key).label);

/** Every other ingredient of its kind is a variety of this one: "funghi" and "#FUNGHI" are the same choice. */
export const isWholeKind = (ing) => Ingredients.all.filter((i) => i.kind === ing.kind).every((i) => i.id === ing.id || i.kindOf === ing.id);

const isA = (id, key) => {
  const i = Ingredients.get(id);
  return key.startsWith("#") ? kindKey(i.kind) === key : i.id === key || i.kindOf === key;
};
export const has = (item, key) => item.everything.some((id) => isA(id, key));
/** The flyer is too vague to rule the key out. */
export const mayHave = (item, key) => !has(item, key) && item.everything.some((id) => Ingredients.get(id).may.some((m) => isA(m, key)));

export const isActive = (f) => f.without.length + f.with.length > 0;
const toggled = (keys, key) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]);
/** A key is wanted, unwanted or neither: never both. */
export const toggleWithout = (f, key) => ({ without: toggled(f.without, key), with: f.with.filter((k) => k !== key) });
export const toggleWith = (f, key) => ({ without: f.without.filter((k) => k !== key), with: toggled(f.with, key) });
export const wants = (f, id) => f.with.some((key) => isA(id, key));
/** The ingredients of the dish the customer does not want. */
export const unwantedIn = (f, item) => item.everything.filter((id) => f.without.some((key) => isA(id, key)));

/** "senza acciughe, cipolla · con funghi" */
export const filterSummary = (f) => [["senza", f.without], ["con", f.with]].filter(([, keys]) => keys.length)
  .map(([word, keys]) => `${word} ${keys.map((k) => keyLabel(k).toLowerCase()).join(", ")}`).join(" · ");

/** What the customer now avoids and this line of the order has, or might have. */
export function unwantedInLine(f, line) {
  const left = without(itemOf(line), line.removed);
  return f.without.filter((k) => has(left, k) || mayHave(left, k)).map((k) => keyLabel(k).toLowerCase());
}

function without(item, off) {
  const keep = (ids) => ids.filter((id) => !off.includes(id));
  return { ...item, ingredients: keep(item.ingredients), afterBake: keep(item.afterBake), everything: keep(item.everything) };
}

/** Case, accents and the kind of apostrophe do not matter. Würstel is also found as wurstel, wuerstel and wrustel. */
export function forSearch(s) {
  return s.replace(/[’‘`´]/g, "'").toLowerCase().normalize("NFD").replace(/\p{Mn}+/gu, "").replaceAll("wue", "wu").replaceAll("wru", "wur");
}

function searchText(item) {
  return (item.searchText ??= forSearch([
    item.name, Sections[item.section].label, shapeWords[item.shape],
    ...item.everything.flatMap((id) => [id, Ingredients.get(id).kindOf].filter(Boolean).map((i) => Ingredients.get(i).label)),
  ].join("\n")));
}

/** Two dishes with the same recipe are the same food, whatever their name. */
const recipe = (item) => [item.shape, [...item.ingredients].sort().join(" "), [...item.afterBake].sort().join(" ")].join("|");

/**
 * unsure: dishes hidden only because they might contain something unwanted.
 * fixable: dishes that would be fine once the unwanted ingredients are taken off.
 */
export function applyFilter(f, dishes, query = "") {
  const words = forSearch(query).split(" ").filter(Boolean);
  const wanted = dishes.filter((d) => words.every((w) => searchText(d).includes(w)) && f.with.every((k) => has(d, k)));
  const clean = wanted.filter((d) => !f.without.some((k) => has(d, k)));
  const unsure = clean.filter((d) => f.without.some((k) => mayHave(d, k)));
  const items = clean.filter((d) => !unsure.includes(d));

  // Many end up the same (a Diavola without salamino is a Margherita): skip those already on the
  // list, and of several alike keep the cheapest. Fewest ingredients to take off first.
  const onList = new Set(items.map(recipe));
  const cheapest = new Map();
  for (const d of wanted.filter((d) => !clean.includes(d))) {
    const left = without(d, unwantedIn(f, d));
    // What is left must still be a dish, have what the customer wants, and hide nothing unwanted.
    if (left.everything.length < 2 || !f.with.every((k) => has(left, k)) || f.without.some((k) => mayHave(left, k))) continue;
    const key = recipe(left), before = cheapest.get(key);
    if (!onList.has(key) && (!before || (d.cents ?? Infinity) < (before.cents ?? Infinity))) cheapest.set(key, d);
  }
  const fixable = [...cheapest.values()].sort((a, b) => unwantedIn(f, a).length - unwantedIn(f, b).length);
  return { items, unsure, fixable };
}

/** What "Sorprendimi" picks from. Dishes that might hide something unwanted are never in it. */
export function surprisePool(f, dishes) {
  const { items, fixable } = applyFilter(f, dishes.filter(isPizza));
  return items.length ? items : fixable;
}

/** A random pizza that fits. Not one already seen, until all have been; never the same twice in a row. */
export function surprise(f, dishes, seen = [], random = Math.random) {
  const pizzas = surprisePool(f, dishes);
  let fresh = pizzas.filter((p) => !seen.includes(p.id));
  if (!fresh.length) fresh = pizzas.filter((p) => p.id !== seen.at(-1));
  if (!fresh.length) fresh = pizzas;
  return fresh[Math.floor(random() * fresh.length)];
}

// --- The order (Order.kt) ---

export const Formats = {
  CLASSICO: { label: "Classica", hint: "", price: (c) => c },
  NAPOLI: { label: "Napoli", hint: "", price: (c) => c },
  CALZONE_FRITTO: { label: "Calzone fritto", hint: "", price: (c) => c },
  MIGNON: { label: "Mignon, piccola", hint: "−1 €", price: (c) => c - 100 },
  FAMIGLIA: { label: "Famiglia", hint: "doppia", price: (c) => c * 2 },
  MINIMAX: { label: "Minimax", hint: "+3 €", price: (c) => c + 300 },
};
/** fixedFormat: pala and the frozen gluten-free base come in one size only. */
export const Doughs = {
  CLASSICO: { label: "Classico", extra: 0 },
  INTEGRALE: { label: "Integrale", extra: 0 },
  PALA: { label: "Alla pala", extra: 200, fixedFormat: true },
  SENZA_GLUTINE: { label: "Senza glutine (surgelata)", extra: 250, fixedFormat: true },
};

export const MAX_NOTE = 120;
export const MAX_QUANTITY = 30;
export const MAX_NAME = 40;

/** friend: null for the owner of this phone, otherwise { id, name, at }. */
export const newLine = (itemId, more = {}) =>
  ({ itemId, format: "CLASSICO", dough: "CLASSICO", removed: [], lactoseFree: false, note: "", quantity: 1, friend: null, ...more });

export const itemOf = (line) => Menu.find(line.itemId);
export function unitCents(line) {
  const { cents } = itemOf(line);
  return cents === null ? null : Formats[line.format].price(cents) + Doughs[line.dough].extra;
}
export const totalCents = (line) => (unitCents(line) === null ? null : unitCents(line) * line.quantity);

/** The same for two lines when only the quantity differs. */
const lineKey = (l) => JSON.stringify([l.itemId, l.format, l.dough, [...l.removed].sort(), l.lactoseFree, l.note, l.friend && [l.friend.id, l.friend.name, l.friend.at]]);

export function details(line) {
  const all = [];
  if (line.format !== "CLASSICO") all.push(Formats[line.format].label);
  if (line.dough !== "CLASSICO") all.push(line.dough === "INTEGRALE" ? "Impasto integrale" : Doughs[line.dough].label);
  line.removed.forEach((id) => all.push(`SENZA ${Ingredients.get(id).label.toLowerCase()}`));
  if (line.lactoseFree) all.push("Mozzarella senza lattosio");
  if (line.note.trim()) all.push(`Nota: ${line.note.trim()}`);
  return all;
}

export function plusLine(lines, line) {
  const i = lines.findIndex((l) => lineKey(l) === lineKey(line));
  return i < 0 ? [...lines, line] : lines.map((l, j) => (j === i ? { ...l, quantity: l.quantity + line.quantity } : l));
}
/** Like plusLine, but no line goes over the limit. Not for the kitchen, which must see everything in full. */
export const addToCart = (lines, line) => plusLine(lines, line).map((l) => ({ ...l, quantity: Math.min(l.quantity, MAX_QUANTITY) }));

/** Only the plain mozzarella comes lactose-free, and only if it stays on. */
export const canBeLactoseFree = (item, removed) => item.everything.includes("mozzarella") && !removed.includes("mozzarella");

export const euro = (cents) => `€ ${(cents / 100).toFixed(2).replace(".", ",")}`;

/** Unpublished prices are settled at the desk, so the label says so. */
export function total(lines) {
  const cents = lines.reduce((sum, l) => sum + (totalCents(l) ?? 0), 0);
  const partial = lines.some((l) => unitCents(l) === null);
  return { cents, label: !partial ? euro(cents) : cents === 0 ? "prezzo al banco" : `da ${euro(cents)}` };
}
export const count = (lines) => lines.reduce((sum, l) => sum + l.quantity, 0);

export function lineText(line) {
  const cents = totalCents(line);
  return [`${line.quantity} x ${itemOf(line).name}  ${cents === null ? "(prezzo al banco)" : euro(cents)}`, ...details(line).map((d) => `   - ${d}`)].join("\n");
}

/** Lines by person, the phone's owner first: [name, lines]. */
export function byPerson(lines, myName) {
  const people = new Map();
  lines.forEach((l) => { const id = l.friend?.id ?? null; people.set(id, [...(people.get(id) ?? []), l]); });
  return [...people].sort(([a], [b]) => (a !== null) - (b !== null)).map(([, own]) => [own[0].friend?.name ?? (myName.trim() || "Io"), own]);
}

/** Equal dishes from different people become one line, and variants of a dish follow each other, by section and name. */
export function forKitchen(lines) {
  const order = (l) => sectionOrder.indexOf(itemOf(l).section);
  return lines.map((l) => ({ ...l, friend: null })).reduce(plusLine, [])
    .sort((a, b) => order(a) - order(b) || (itemOf(a).name < itemOf(b).name ? -1 : itemOf(a).name > itemOf(b).name ? 1 : 0));
}

/** For chats among friends: it also says who ordered what. */
export function orderText(lines, name, pickup, today) {
  const text = [`Ordine per ${Pizzeria.name}`];
  if (name.trim()) text.push(`Nome: ${name.trim()}`);
  text.push(`Ritiro: ${Hours.pickupLabel(pickup, today)}`, "", ...forKitchen(lines).map(lineText), "", `Totale: ${total(lines).label} - pago al banco`);
  if (lines.some((l) => l.friend)) {
    text.push("", "Per persona", ...byPerson(lines, name).map(([who, own]) =>
      `${who} (${total(own).label}): ${own.map((l) => `${l.quantity} ${itemOf(l).name}`).join(", ")}`));
  }
  return text.join("\n");
}

/** The message sent to the pizzeria: the date in full, because it may be read the next day, and no names of friends. */
export function whatsAppText(lines, name, pickup) {
  const text = ["Salve, vorrei ordinare da asporto."];
  if (name.trim()) text.push(`Nome: ${name.trim()}`);
  text.push(`Ritiro: ${Hours.pickupLabel(pickup, "")}`, "", ...forKitchen(lines).map(lineText), "",
    `Totale: ${total(lines).label} - pago al banco`, "Mi confermate l'ordine e l'orario? Grazie!");
  return text.join("\n");
}
export const whatsAppLink = (number, text) => `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

// --- Dates: text such as "2026-12-27T19:30:00", in the phone's own time. They compare and sort like numbers. ---

const two = (n) => String(n).padStart(2, "0");
export const toIso = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
export const nowIso = () => toIso(new Date());
const utc = (day) => new Date(`${day}T12:00:00Z`);
export function plusDays(day, n) {
  const d = utc(day);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Opening hours and pickup times (Hours in Order.kt). A pickup of null means as soon as possible. */
export const Hours = {
  opensOn(day) {
    return !Menu.data.closedDays.has(utc(day).getUTCDay()) && !Menu.data.closures.some(([a, b]) => day >= a && day <= b);
  },
  isOpen(now) {
    const time = now.slice(11, 16);
    return this.opensOn(now.slice(0, 10)) && time >= Menu.data.opens && time < Menu.data.closes;
  },
  /** Pickup times on the first day that still has any: every 10 minutes, at least 20 from now. */
  slots(now) {
    const today = now.slice(0, 10);
    // In seconds, so that 18:10:01 is already too late for 18:30.
    const earliest = minutes(now.slice(11)) * 60 + Number(now.slice(17, 19)) + 20 * 60;
    // Closures last a year at most, but there may be several in a row.
    for (let day = today, i = 0; i < 2000; day = plusDays(day, 1), i++) {
      if (!this.opensOn(day)) continue;
      const slots = [];
      for (let m = minutes(Menu.data.opens); m <= minutes(Menu.data.closes); m += 10) {
        if (i * 86400 + m * 60 >= earliest) slots.push(`${day}T${two(Math.floor(m / 60))}:${two(m % 60)}:00`);
      }
      if (slots.length) return slots;
    }
    return [];
  },
  /** The chosen time until it has passed, unless the pizzeria has meanwhile closed; otherwise as soon as possible or at opening. */
  effectivePickup(chosen, now) {
    if (chosen && chosen >= now && this.opensOn(chosen.slice(0, 10)) && chosen.slice(11, 16) >= Menu.data.opens && chosen.slice(11, 16) <= Menu.data.closes) return chosen;
    return this.isOpen(now) ? null : this.slots(now)[0] ?? null;
  },
  dayLabel(day, today) {
    if (day === today) return "oggi";
    if (today && day === plusDays(today, 1)) return "domani";
    return new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(utc(day));
  },
  timeLabel: (t) => t.slice(11, 16),
  pickupLabel(pickup, today) {
    return pickup ? `${this.dayLabel(pickup.slice(0, 10), today)} alle ${this.timeLabel(pickup)}` : "appena possibile";
  },
};

// --- Lines as JSON, for saving and for friends' codes (Group.kt) ---

export function lineToJson(l) {
  const o = { id: l.itemId };
  if (l.format !== "CLASSICO") o.format = l.format;
  if (l.dough !== "CLASSICO") o.dough = l.dough;
  if (l.removed.length) o.removed = l.removed;
  if (l.lactoseFree) o.lactoseFree = true;
  if (l.note.trim()) o.note = l.note;
  if (l.quantity !== 1) o.quantity = l.quantity;
  return o;
}

/** The dish may not exist. Messages are untrusted: keep values sane. */
export function uncheckedLine(o) {
  const quantity = Math.trunc(Number(o.quantity ?? 1)) || 1;
  return newLine(String(o.id), {
    format: Object.hasOwn(Formats, o.format) ? o.format : "CLASSICO",
    dough: Object.hasOwn(Doughs, o.dough) ? o.dough : "CLASSICO",
    removed: Array.isArray(o.removed) ? [...new Set(o.removed.map(String))] : [],
    lactoseFree: o.lactoseFree === true,
    note: String(o.note ?? "").slice(0, MAX_NOTE),
    quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY),
  });
}

/** The menu may have changed since this line was written: keep only what the dish still has. */
export function checkedAgainst(line, item) {
  const removed = line.removed.filter((id) => item.everything.includes(id));
  return { ...line, removed, lactoseFree: line.lactoseFree && canBeLactoseFree(item, removed) };
}

/** Null when the dish is not on the menu. */
export function lineFromJson(o) {
  const line = uncheckedLine(o), item = Menu.find(line.itemId);
  return item ? checkedAgainst(line, item) : null;
}

// --- Friends' codes (GroupCode in Group.kt): JSON, zlib, then letters and digits only ---

const CODE = "[#/]MP1\\.([0-9a-z]{10,8000})";
const MAX_JSON = 40_000;

/** order: { friend: { id, name, at }, lines } */
export async function encodeOrder({ friend, lines }) {
  const json = JSON.stringify({ by: friend.id, name: friend.name, at: friend.at, lines: lines.map(lineToJson) });
  const bytes = await pipe(new TextEncoder().encode(json), new CompressionStream("deflate"));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `#MP1.${BigInt(`0x${hex}`).toString(36)}`;
}

/** Every order in a text, which may be a whole stretch of chat copied at once. */
export async function findOrders(text) {
  const found = await Promise.all([...text.matchAll(new RegExp(CODE, "gi"))].map((m) => decodeOrder(m[1]).catch(() => null)));
  return found.filter(Boolean);
}

async function decodeOrder(code) {
  let n = 0n;
  for (const digits of code.toLowerCase().match(/.{1,10}/g)) n = n * 36n ** BigInt(digits.length) + BigInt(parseInt(digits, 36));
  const hex = n.toString(16);
  const bytes = Uint8Array.from(hex.padStart(hex.length + (hex.length % 2), "0").match(/../g), (h) => parseInt(h, 16));
  // zlib checks its own checksum, so a truncated or altered code fails here.
  const o = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate"), MAX_JSON)));
  check(typeof o.by === "string" && typeof o.name === "string" && Number.isFinite(o.at) && Array.isArray(o.lines), "Not an order");
  const lines = o.lines.slice(0, 50).map(lineFromJson);
  return {
    friend: { id: o.by.slice(0, 20), name: o.name.trim().slice(0, MAX_NAME) || "Amico", at: o.at },
    lines: lines.filter(Boolean),
    unknownDishes: lines.filter((l) => !l).length,
  };
}

async function pipe(bytes, stream, max = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    check(size <= max, "Too large");
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** A new message from a friend replaces the previous one; the same or an older one changes nothing. */
export function mergeOrders(cart, orders, myId, now) {
  if (!orders.length) return { cart, message: "Nessun ordine trovato. Copia i messaggi degli amici e riprova." };
  const newest = new Map();
  orders.forEach((o) => { if (!(newest.get(o.friend.id)?.friend.at >= o.friend.at)) newest.set(o.friend.id, o); });
  const notes = [];
  for (const { friend, lines, unknownDishes } of newest.values()) {
    const previous = cart.find((l) => l.friend?.id === friend.id)?.friend;
    if (friend.id === myId) notes.push("Il tuo ordine c'è già");
    else if (now - friend.at > 24 * 3600 * 1000) notes.push(`${friend.name}: messaggio vecchio, ignorato`);
    else if (previous && previous.at >= friend.at) notes.push(`${friend.name}: già presente`);
    else {
      cart = [...cart.filter((l) => l.friend?.id !== friend.id), ...lines.map((l) => ({ ...l, friend }))];
      notes.push(`${friend.name}: ${previous ? "aggiornato" : "aggiunto"}`);
    }
    if (unknownDishes) notes.push(`${friend.name}: ${unknownDishes} piatti non riconosciuti, chiedi quali`);
  }
  return { cart, message: notes.join("\n") };
}

export const inviteText = (name) => [
  `${name.trim() ? `${name.trim()} raccoglie` : "Raccolgo"} l'ordine per ${Pizzeria.name}! 🍕`,
  `1. Apri l'app o ${Pizzeria.webUrl} e scegli`,
  "2. Tocca l'icona Amici, poi \"Manda la mia scelta\"",
  "3. Inviala in questa chat",
].join("\n");

export const friendMessage = async (order) => [
  `Per me da ${Pizzeria.name} (${order.friend.name}):`, ...order.lines.map(lineText), "",
  "Chi raccoglie: tocca il link per aggiungerlo, oppure copia il messaggio e incollalo nell'app.",
  Pizzeria.webUrl + (await encodeOrder(order)),
].join("\n");

// --- Past orders and "Il solito" (PastOrders.kt) ---
// { at, cents, times, lines: [{ name, line }] }, newest first. The name is kept because the dish may leave the menu.

const sameOrder = (a, b) => {
  const keys = (o) => [...new Set(o.lines.map(({ line }) => lineKey(line) + line.quantity))].sort().join();
  return keys(a) === keys(b);
};

/** The same order again only counts one more time. */
export function plusOrder(orders, lines, at) {
  if (!lines.length) return orders;
  const order = { at, cents: total(lines).cents, times: 1, lines: lines.map((line) => ({ name: itemOf(line).name, line })) };
  const before = orders.find((o) => sameOrder(o, order));
  return [{ ...order, times: 1 + (before?.times ?? 0) }, ...orders.filter((o) => o !== before)].slice(0, 20);
}

/** The order made most often, the latest one when several are equal. */
export const usualOrder = (orders) => orders.reduce((best, o) => (!best || o.times > best.times ? o : best), null);

/** Null when the dish is not on today's menu. */
export function lineToday({ line }) {
  const item = Menu.dishes.find((d) => d.id === line.itemId);
  return item ? checkedAgainst(line, item) : null;
}
export const available = (order) => order.lines.map(lineToday).filter(Boolean);

export const pastOrdersToJson = (orders) => orders.map(({ lines, ...o }) => ({ ...o, lines: lines.map(({ name, line }) => ({ ...lineToJson(line), name })) }));
/** An order that can't be read is skipped, the others are kept. */
export const pastOrdersFromJson = (all) => (Array.isArray(all) ? all : []).flatMap((o) => {
  try {
    check([o.at, o.cents, o.times].every(Number.isFinite), "Not an order");
    return [{ at: o.at, cents: o.cents, times: o.times, lines: o.lines.map((l) => ({ name: String(l.name), line: uncheckedLine(l) })) }];
  } catch { return []; }
});
