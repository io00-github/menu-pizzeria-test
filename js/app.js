// What is on the screen. The rules are in core.js, the pictures in art.js.
import * as c from "./core.js";
import { drawDish, drawIngredient } from "./art.js";
import { icons } from "./icons.js";
import { Pizzeria, logoSvg } from "./pizzeria.js";

const { Menu, Ingredients, Hours } = c;
const $ = (selector) => document.querySelector(selector);

// --- HTML from text. Everything put in with ${} is made harmless, because names and notes come from friends. ---

class Html { constructor(text) { this.text = text; } }
const toHtml = (v) => {
  if (v instanceof Html) return v.text;
  if (Array.isArray(v)) return v.map(toHtml).join("");
  if (v === null || v === undefined || v === false) return "";
  return String(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
};
const html = (parts, ...values) => new Html(parts.reduce((all, part, i) => all + toHtml(values[i - 1]) + part));
const icon = (name, label) => new Html(toHtml(html`<svg class="icon" viewBox="0 0 24 24" ${new Html(label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"')}><path d="${icons[name]}"/></svg>`));
const logo = new Html(logoSvg);

/** A button that runs actions[action](arg). */
const button = (action, arg, cls, content, more = "") =>
  html`<button type="button" class="${cls}" data-do="${action}" data-arg="${arg ?? ""}" ${new Html(more)}>${content}</button>`;
const chip = (on, action, arg, label) => button(action, arg, `chip${on ? " on" : ""}`, label, `aria-pressed="${on}"`);
const art = (id, cls, removed = []) => html`<canvas class="art ${cls}" data-dish="${id}" data-removed="${removed.join(" ")}" aria-hidden="true"></canvas>`;

/** Replaces the content of an element, only if it changed, keeping scroll positions and focus. */
const shown = new WeakMap();
function put(el, content, drawNow = true) {
  const text = toHtml(content);
  if (shown.get(el) === text) return;
  shown.set(el, text);
  const scrolls = [...el.querySelectorAll("[data-scroll]")].map((s) => [s.dataset.scroll, s.scrollTop, s.scrollLeft]);
  const focus = el.contains(document.activeElement) ? document.activeElement : null;
  el.innerHTML = text;
  for (const [name, top, left] of scrolls) el.querySelector(`[data-scroll="${name}"]`)?.scrollTo(left, top);
  if (focus?.dataset.do) {
    [...el.querySelectorAll("[data-do]")].find((b) => b.dataset.do === focus.dataset.do && b.dataset.arg === focus.dataset.arg)?.focus({ preventScroll: true });
  }
  el.querySelectorAll("canvas").forEach((canvas) => (drawNow ? draw(canvas) : nearScreen.observe(canvas)));
}
function draw(canvas) {
  if (canvas.dataset.key) drawIngredient(canvas, canvas.dataset.key);
  else if (Menu.find(canvas.dataset.dish)) drawDish(canvas, Menu.find(canvas.dataset.dish), canvas.dataset.removed.split(" "));
}
/** The menu has over 100 pictures: each is drawn when it is about to be seen. */
const nearScreen = new IntersectionObserver((entries) => entries.filter((e) => e.isIntersecting).forEach((e) => {
  nearScreen.unobserve(e.target);
  draw(e.target);
}), { rootMargin: "800px" });

// --- What is saved on this phone (AppModel.kt). Some browsers refuse to save: then it lasts until the page is closed. ---

const PREFIX = "menupizzeria.";
function load(key, otherwise) {
  try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? otherwise; } catch { return otherwise; }
}
function save(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* see above */ }
}

const state = {
  theme: load("theme", "AUTO"), filter: c.noFilter, cart: [], name: String(load("name", "")), pickup: load("pickup", null),
  pastOrders: c.pastOrdersFromJson(load("pastOrders", [])), favourites: load("favourites", []), hideTip: load("hideTip", false),
  query: "", searching: false, kind: "", friendsMessage: "", perPerson: false, reordered: false,
  /** The dish being changed in its sheet, and the pizzas "Sorprendimi" has shown. */
  draft: null, surprises: [],
};
let myId = load("myId", null);
if (!myId) save("myId", (myId = Math.random().toString(36).slice(2, 10)));

/** Changes something and remembers it. */
function set(key, value) { state[key] = value; save(key, value); }

function setCart(lines) {
  state.cart = lines;
  save("cart", lines.map((l) => ({ ...c.lineToJson(l), friend: l.friend })));
  if (!lines.length) set("pickup", null); // the next order starts fresh
}
function setPastOrders(orders) {
  state.pastOrders = orders;
  save("pastOrders", c.pastOrdersToJson(orders));
}
const myLines = () => state.cart.filter((l) => !l.friend);

/** The menu can change: skip anything saved that no longer exists. */
function loadWhatNeedsTheMenu() {
  const saved = load("filter", c.noFilter);
  const known = (keys) => (Array.isArray(keys) ? keys : []).filter((k) => Object.keys(c.Kinds).map(c.kindKey).includes(k) || Ingredients.exists(k));
  const without = known(saved.without);
  state.filter = { without, with: known(saved.with).filter((k) => !without.includes(k)) };
  state.cart = load("cart", []).map((o) => { const line = c.lineFromJson(o); return line && { ...line, friend: o.friend ?? null }; }).filter(Boolean);
}

// --- The menu: online, or the last good copy ---

let checkedAt = 0;
async function refreshMenu() {
  if (Date.now() - checkedAt < 10 * 60 * 1000) return;
  let text, menu;
  try {
    const answer = await fetch("menu.json", { cache: "no-cache" });
    if (!answer.ok) throw new Error(`Answer ${answer.status}`);
    text = await answer.text();
    menu = c.parseMenu(text);
  } catch (e) {
    console.warn("Online menu not used:", e.message);
    return;
  }
  checkedAt = Date.now();
  if (text === load("menu", "")) return;
  save("menu", text);
  useMenu(menu);
}
function useMenu(menu) {
  const first = !Menu.data;
  const prices = () => JSON.stringify(state.cart.map((l) => [l, c.unitCents(l)]));
  const before = first ? null : prices(), lines = state.cart.length;
  Menu.use(menu);
  loadWhatNeedsTheMenu();
  setCart(state.cart);
  if (first) return;
  state.draft = null;
  const gone = lines - state.cart.length;
  if (gone === 1) toast("Il menù è cambiato: un piatto del tuo ordine non c'è più.");
  else if (gone > 1) toast(`Il menù è cambiato: ${gone} piatti del tuo ordine non ci sono più.`);
  else if (before !== prices()) toast("Il menù è cambiato: ricontrolla il tuo ordine.");
}

// --- Going around. Each screen and sheet is a step in the browser's history, so the back swipe works. ---

let nav = { screen: "home" };
/** opening: { screen: "home" | "friends" | "cart" | "ticket", sheet: { type, ... } } */
function go(next) { history.pushState(next, ""); show(next); }
function replace(next) { history.replaceState(next, ""); show(next); }
const back = () => history.back();
const openSheet = (type, more) => go({ screen: nav.screen, sheet: { type, ...more } });

function show(next) {
  const screen = next?.screen ?? "home";
  // Emptying the order from the cart or the ticket goes back to the menu.
  if (!state.cart.length && ["cart", "ticket"].includes(screen)) return replace({ screen: "home" });
  if (screen !== "friends") state.friendsMessage = "";
  if (screen !== nav.screen) { state.reordered = false; $("#page").scrollTop = 0; shown.delete($("#page")); }
  if (next?.sheet?.type !== "dish") state.draft = null;
  if (next?.sheet?.type !== "surprise") state.surprises = [];
  nav = { screen, sheet: next?.sheet };
  render();
}
window.addEventListener("popstate", (e) => { if (Menu.data) show(e.state); });

const wideScreen = matchMedia("(min-width: 600px)");
const darkSystem = matchMedia("(prefers-color-scheme: dark)");
wideScreen.addEventListener("change", render);
darkSystem.addEventListener("change", render);

function render() {
  const dark = state.theme === "DARK" || (state.theme === "AUTO" && darkSystem.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("meta[name=theme-color]").content = dark ? "#16110F" : "#FFFBF5";
  if (!Menu.data) return;

  renderHome();
  const page = { friends: friendsPage, cart: cartPage, ticket: ticketPage }[nav.screen];
  $("#page").hidden = !page;
  $("#home").inert = Boolean(page);
  if (page) put($("#page"), page());

  const sheet = $("#sheet"), content = nav.sheet && sheets[nav.sheet.type]?.(nav.sheet);
  if (content) {
    if (!sheet.open) { shown.delete(sheet); sheet.innerHTML = ""; sheet.showModal(); }
    put(sheet, content);
  } else if (sheet.open) sheet.close();
}

let toastTimer;
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("on"), 4500);
}

// --- Pieces used in several places ---

const dishCount = (n) => (n === 1 ? "1 piatto" : `${n} piatti`);
const priceLabel = (item) => (item.cents === null ? "prezzo al banco" : c.euro(item.cents));

/** The ingredients as a sentence, with the ones asked for in green and the unwanted ones struck out in red. */
function ingredientText(item) {
  const off = c.unwantedIn(state.filter, item);
  return item.everything.map((id, i) => {
    const name = Ingredients.get(id).label.toLowerCase();
    const cls = off.includes(id) ? "unwanted" : c.wants(state.filter, id) ? "wanted" : "";
    const before = i === 0 ? "" : i === item.ingredients.length ? ". A fine cottura: " : ", ";
    return html`${before}${cls ? html`<b class="${cls}">${i ? name : c.capital(name)}</b>` : i ? name : c.capital(name)}`;
  });
}
const stepper = (action, arg, quantity) => html`<div class="stepper">
  ${button(action, `${arg} -1`, "round", icon("remove", "Uno in meno"))}<span>${quantity}</span>${button(action, `${arg} 1`, "round", icon("add", "Uno in più"))}</div>`;
const big = (action, iconName, label, cls = "filled", more = "") => button(action, "", `wide-button ${cls}`, html`${icon(iconName)}${label}`, more);
const detailLines = (line, cls = "small muted") => c.details(line).map((d) => html`<div class="${cls}">${d}</div>`);

function openStatus() {
  const now = c.nowIso();
  if (Hours.isOpen(now)) return `Aperto fino alle ${Menu.data.closes}`;
  const next = Hours.slots(now)[0];
  return next ? `Chiuso · ritiro ${Hours.dayLabel(next.slice(0, 10), now.slice(0, 10))} dalle ${Hours.timeLabel(next)}` : "Chiuso";
}

// --- The menu screen (Home.kt) ---

const homeParts = html`<aside class="filter" id="aside"></aside>
  <div class="column"><header id="top"></header><div id="tastes"></div><nav id="tabs" data-scroll="tabs" aria-label="Sezioni del menù"></nav>
  <main id="list" data-scroll="list"></main><footer id="bottom"></footer></div>`;
let listAsked = null;

function renderHome() {
  const { filter, query, cart, pastOrders } = state;
  const wide = wideScreen.matches;
  const result = c.applyFilter(filter, Menu.dishes, query);
  const surprise = c.surprisePool(filter, Menu.dishes).length > 0;
  put($("#home"), homeParts);
  put($("#aside"), wide && filterPanel());
  put($("#top"), topBar(wide));
  put($("#tastes"), !wide && tasteBar(result.items.length, surprise));
  put($("#bottom"), !wide && cart.length > 0 && button("cart", "", "cart-bar", html`${icon("bag")}<span class="grow">Vedi ordine (${c.count(cart)})</span><span>${c.total(cart).label}</span>`));

  // Name of the section, its short name for the tabs, what is in it.
  const groups = [];
  Object.entries(c.Sections).forEach(([id, { label }]) => {
    const dishes = result.items.filter((d) => d.section === id);
    if (dishes.length) groups.push([label, label, dishes.map(dishCard)]);
  });
  if (result.fixable.length) groups.push(["Non perfette, ma togliendo qualche ingrediente…", "Quasi perfette", result.fixable.map(dishCard)]);
  if (groups.length) { // with no dish to show, the list must stay empty to say so
    const favourites = result.items.filter((d) => state.favourites.includes(d.id));
    if (favourites.length) groups.unshift(["Preferiti", "Preferiti", favourites.map(dishCard)]);
    const usual = c.usualOrder(pastOrders);
    if (usual && !query.trim()) groups.unshift(["Il solito", "Il solito", [usualCard(usual)]]);
  }
  put($("#tabs"), html`${groups.map(([, tab], i) => button("tab", i, "tab", html`<span>${tab}</span>`))}
    ${wide && surprise && button("surprise", "", "text-button end", html`${icon("dice")}Sorprendimi`)}`);
  put($("#list"), groups.length ? html`${homeScreenTip()}
    ${groups.map(([title, , cards]) => html`<section><h2>${title}</h2><div class="cards">${cards}</div></section>`)}
    <div class="small muted end-notes">${unsureNote(result.unsure)}<p>Alcuni prodotti sono surgelati.<br>Menù aggiornato il ${Menu.data.updated.split("-").reverse().map(Number).join("/")}.</p></div>`
    : html`<div class="empty">${logo}<b>Nessun piatto con questi gusti</b>${button("reset", "", "filled", "Azzera filtri")}<div class="small muted">${unsureNote(result.unsure)}</div></div>`, false);

  // Different tastes or search, or a new "Il solito": start again from the top.
  const asked = JSON.stringify([filter, query, c.usualOrder(pastOrders)?.at]);
  if (listAsked !== null && listAsked !== asked) $("#list").scrollTop = 0;
  listAsked = asked;

  // Red only once it is in the order, with how many. Apart from the rest, so that adding a dish does not redraw the menu.
  const inOrder = new Map();
  myLines().forEach((l) => inOrder.set(l.itemId, (inOrder.get(l.itemId) ?? 0) + l.quantity));
  document.querySelectorAll("#list [data-do=add]").forEach((b) => {
    const n = inOrder.get(b.dataset.arg) ?? 0, { name } = Menu.find(b.dataset.arg);
    b.classList.toggle("in-order", n > 0);
    b.setAttribute("aria-label", n ? `Aggiungi ${name}, già ${n} nell'ordine` : `Aggiungi ${name}`);
    put(b, n || icon("add"));
  });
  markTab();
}

/** Underlines the tab of the section at the top of the list, and brings it into view. */
let markedTab = null;
function markTab() {
  const list = $("#list"), tabs = [...document.querySelectorAll("#tabs .tab")];
  if (!list || !tabs.length) return;
  const sections = [...list.querySelectorAll("section")];
  // At the very end the last sections may be too short to reach the top.
  const atEnd = list.scrollTop > 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 2;
  const current = atEnd ? tabs.length - 1 : Math.max(sections.findLastIndex((s) => s.offsetTop - list.offsetTop <= list.scrollTop + 12), 0);
  const tab = tabs[current];
  if (tab === markedTab) return;
  markedTab = tab;
  tabs.forEach((t) => t.toggleAttribute("aria-current", t === tab));
  $("#tabs").scrollTo({ left: tab.offsetLeft - $("#tabs").offsetLeft - 8, behavior: "smooth" });
}
document.addEventListener("scroll", (e) => { if (e.target.id === "list") markTab(); }, { capture: true, passive: true });

const themeNames = { AUTO: "Automatico", LIGHT: "Chiaro", DARK: "Scuro" };
function topBar(wide) {
  if (state.searching) {
    return html`${logo}<input id="search" class="search grow" type="search" data-input="query" placeholder="Pizza o ingrediente" aria-label="Pizza o ingrediente" autocomplete="off" enterkeyhint="search">
      ${button("stopSearch", "", "round", icon("close", "Chiudi ricerca"))}`;
  }
  const { cart } = state;
  return html`${logo}<div class="grow"><div class="brand">${Pizzeria.shortName}</div>${!wide && html`<div class="status">${openStatus()}</div>`}</div>
    ${button("search", "", "round", icon("search", "Cerca"))}${button("friends", "", "round", icon("friends", "Amici"))}
    <label class="round">${icon("theme")}<select data-input="theme" aria-label="Tema chiaro o scuro">${Object.entries(themeNames).map(([id, name]) =>
      html`<option value="${id}" ${new Html(id === state.theme ? "selected" : "")}>${name}</option>`)}</select></label>
    ${wide && cart.length > 0 && button("cart", "", "filled cart-pill", html`${icon("bag", "Vedi ordine")}${c.count(cart)} · ${c.total(cart).label}`)}`;
}

function tasteBar(count, surprise) {
  const { filter } = state, active = c.isActive(filter);
  return html`<div class="taste-bar">
    ${button("filter", "", "tastes", html`${icon("tune")}<span class="grow"><b>${active ? `${dishCount(count)} per te` : "I tuoi gusti"}</b>
      <span class="small one-line">${active ? c.filterSummary(filter) : "Scegli cosa evitare o cosa vuoi"}</span></span>`)}
    ${active && button("clearFilter", "", "round", icon("close", "Azzera i gusti"))}
    ${surprise && button("surprise", "", "dice", html`${icon("dice")}<span>Sorprendimi</span>`)}</div>`;
}

function dishCard(item) {
  // The + is a button inside a tappable card: the card itself opens with its name, a real button for screen readers.
  return html`<div class="card dish ${item.section === "MESE" ? "month" : ""}" data-do="dish" data-arg="${item.id}">
    ${art(item.id, "", c.unwantedIn(state.filter, item))}
    <div class="grow">${button("dish", item.id, "name", item.name)}
      <div class="small muted">${ingredientText(item)}</div>${item.detail && html`<div class="small muted">${item.detail}</div>`}
      <div class="price">${priceLabel(item)}</div></div>
    ${button("add", item.id, "add", "")}</div>`;
}

/** Dishes left out only because the flyer is vague. Said out loud, never hidden silently. */
const unsureNote = (unsure) => unsure.length > 0 && html`<p>Nascosti per prudenza, perché potrebbero contenere ciò che eviti:
  ${unsure.slice(0, 4).map((d) => d.name).join(", ")}${unsure.length > 4 && ` e altri ${unsure.length - 4}`}. Chiedi in pizzeria.</p>`;

/** Safari forgets what a site saved after 7 days without a visit, unless it is on the Home screen. Only iPhones have navigator.standalone. */
const homeScreenTip = () => navigator.standalone === false && !state.hideTip && html`<div class="card tip"><span class="grow">Per ritrovare preferiti e ordini passati,
  tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>.</span>${button("hideTip", "", "round", icon("close", "Nascondi"))}</div>`;

// --- The filter (FilterPanel.kt) ---

/** What people most often leave off a pizza: the first thing the filter shows. */
const mostAvoided = ["#CARNE", "#PESCE", "#FUNGHI", "cipolla", "olive", "peperoni", "gorgonzola", "capperi", "acciughe"];

function filterPanel() {
  const { kind, filter } = state;
  const keys = !kind ? mostAvoided : [...(kind === "ALTRO" ? [] : [c.kindKey(kind)]), ...Menu.filterable.filter((i) => i.kind === kind && !c.isWholeKind(i)).map((i) => i.id)];
  const toggle = (on, action, key, iconName, word) =>
    button(action, key, `toggle ${action}`, icon(iconName, `${word}: ${toHtml(c.keyLabel(key))}`), `aria-pressed="${on}"`);
  return html`<div class="filter-head"><h1 class="grow">I tuoi gusti</h1>${c.isActive(filter) && button("clearFilter", "", "text-button", "Azzera")}</div>
    <div class="hints"><span class="without">${icon("close")}= Non mi piace!</span><span class="with">${icon("check")}= Lo voglio!</span></div>
    <div class="chips one-row" data-scroll="kinds">${[["", { label: "Più frequenti" }], ...Object.entries(c.Kinds)].map(([id, k]) => chip(kind === id, "kind", id, k.label))}</div>
    <div class="tastes-list" data-scroll="tastes-${kind}">${keys.map((key) => html`<div class="taste-row"><canvas class="art ingredient" data-key="${key}" aria-hidden="true"></canvas>
      <div class="grow"><b>${c.keyLabel(key)}</b><div class="small muted">in ${dishCount(Menu.dishes.filter((d) => c.has(d, key)).length)}</div></div>
      ${toggle(filter.without.includes(key), "without", key, "close", "Senza")}${toggle(filter.with.includes(key), "with", key, "check", "Con")}</div>`)}
      <p class="small muted">In caso di allergie avvisa sempre la pizzeria!</p></div>`;
}

// --- Past orders (PastOrdersView.kt) ---

function orderLines(order, max = Infinity) {
  const today = c.available(order), hidden = order.lines.length - max;
  return html`${order.lines.slice(0, max).map((past) => {
    const line = c.lineToday(past);
    if (!line) return html`<div class="small red">${past.name}: non è più nel menù</div>`;
    const unwanted = c.unwantedInLine(state.filter, line);
    return html`<div class="row">${art(line.itemId, "small-art", line.removed)}<div class="grow"><b>${line.quantity} × ${c.itemOf(line).name}</b>${detailLines(line)}
      ${unwanted.length > 0 && html`<b class="small red">Contiene o può contenere: ${unwanted.join(", ")}</b>`}</div></div>`;
  })}
  ${hidden > 0 && html`<div class="small muted">${hidden === 1 ? "e un altro piatto" : `e altri ${hidden} piatti`}</div>`}
  ${today.length === order.lines.length && c.total(today).cents !== order.cents && html`<div class="small muted">Prezzi aggiornati: l'ultima volta ${c.euro(order.cents)}</div>`}`;
}
function reorderButton(label, order) {
  const today = c.available(order);
  return button("reorder", order.at, "filled wide-button", today.length ? `${label} · ${c.total(today).label}` : "Non più disponibile", today.length ? "" : "disabled");
}
const usualCard = (order) => html`<div class="card block whole">${orderLines(order, 4)}${reorderButton("Ordina il solito", order)}
  ${state.pastOrders.length > 1 && button("past", "", "text-button", `Tutti gli ordini passati (${state.pastOrders.length})`)}</div>`;

// --- Sheets ---

const closeBar = () => html`<div class="sheet-top">${button("back", "", "round", icon("close", "Chiudi"))}</div>`;
const question = (title, text, yes, action, arg) => html`<div class="sheet-body question"><h1>${title}</h1><p>${text}</p>
  <div class="actions">${button("back", "", "text-button", "Annulla")}${button(action, arg, "filled", yes)}</div></div>`;

const quickNotes = ["Ben cotta", "Tagliata a spicchi", "Poca mozzarella"];

const sheets = {
  filter() {
    const n = c.applyFilter(state.filter, Menu.dishes, state.query).items.length;
    return !wideScreen.matches && html`<div class="filter in-sheet">${filterPanel()}</div>
      <div class="sheet-bottom">${button("back", "", "filled grow", n ? `Mostra ${dishCount(n)}` : "Nessun piatto")}</div>`;
  },

  /** DishSheet.kt: remove ingredients, pick format and dough, attach a note. index: the line of the order to change. */
  dish({ id, index }) {
    const item = Menu.find(id), editing = index !== undefined;
    if (!item || (editing && !state.cart[index])) return null;
    const line = (state.draft ??= editing ? { ...state.cart[index] } : c.newLine(id, { removed: c.unwantedIn(state.filter, item) }));
    const removable = item.everything.filter((i) => Ingredients.get(i).inFilter);
    const favourite = state.favourites.includes(id), cents = c.totalCents(line);
    const free = c.canBeLactoseFree(item, line.removed);
    return html`${closeBar()}<div class="sheet-body" data-scroll="dish">
      <div class="row dish-head">${art(id, "big-art", line.removed)}<div class="grow"><h1>${item.name}</h1><div class="price red">${priceLabel(item)}</div>${item.detail && html`<div class="muted">${item.detail}</div>`}</div>
        ${button("favourite", id, "round red", icon(favourite ? "heart" : "heartEmpty", favourite ? "Togli dai preferiti" : "Aggiungi ai preferiti"))}</div>
      ${removable.length > 1 && html`<h3>Tocca per togliere un ingrediente</h3><div class="chips">${removable.map((i) => {
        const off = line.removed.includes(i);
        return button("remove", i, `chip${off ? " off" : ""}`, html`${off && icon("close")}${Ingredients.get(i).label}`, `aria-pressed="${off}"`);
      })}</div>`}
      ${c.isPizza(item) && html`<h3>Impasto</h3><div class="chips">${Object.entries(c.Doughs).map(([d, { label, extra }]) =>
        chip(line.dough === d, "dough", d, `${label}${extra ? ` +${c.euro(extra).slice(2)} €` : ""}`))}</div>
        ${!c.Doughs[line.dough].fixedFormat && html`<h3>Formato</h3><div class="chips">${Object.entries(c.Formats).map(([f, { label, hint }]) =>
          chip(line.format === f, "format", f, hint ? `${label} (${hint})` : label))}</div>`}`}
      ${free && html`<div class="chips">${chip(line.lactoseFree, "lactoseFree", "", "Mozzarella senza lattosio")}</div>`}
      <label class="field"><span>Nota: un nome, un'aggiunta, una richiesta</span><input data-input="note" maxlength="${c.MAX_NOTE}" value="${line.note}" autocomplete="off"></label>
      <div class="small muted">Le aggiunte costano da € 0,50 a € 2,00, prezzo al banco</div>
      <div class="chips">${quickNotes.filter((q) => !line.note.toLowerCase().includes(q.toLowerCase())).map((q) => button("quickNote", q, "chip", q))}</div>
    </div><div class="sheet-bottom">${stepper("draftQuantity", "", line.quantity)}
      ${button("saveDraft", index, "filled grow", `${editing ? "Salva" : "Aggiungi"}${cents === null ? "" : ` · ${c.euro(cents)}`}`)}</div>`;
  },

  /** SurpriseSheet.kt */
  surprise() {
    const id = state.surprises.at(-1), item = id && Menu.find(id);
    if (!item) return null;
    return html`${closeBar()}<div class="sheet-body surprise">${art(id, "huge-art", c.unwantedIn(state.filter, item))}<div>
        <h1>${item.name}</h1><div class="price red">${priceLabel(item)}</div><p>${ingredientText(item)}</p>${item.detail && html`<div class="muted">${item.detail}</div>`}
        ${button("customize", id, "text-button", "Personalizza")}</div></div>
      <div class="sheet-bottom">${c.surprisePool(state.filter, Menu.dishes).length > 1 && button("another", "", "outlined", html`${icon("dice")}Un'altra`)}
        ${button("takeSurprise", id, "filled grow", "Aggiungi")}</div>`;
  },

  past() {
    if (!state.pastOrders.length) return null;
    const today = c.nowIso().slice(0, 10);
    return html`${closeBar()}<div class="sheet-body" data-scroll="past"><h1>Ordini passati</h1>${state.pastOrders.map((o) => html`<div class="card block">
      <div class="row"><b class="grow">${c.capital(Hours.dayLabel(c.toIso(new Date(o.at)).slice(0, 10), today))}${o.times > 1 && ` · ${o.times} volte`}</b>
        ${button("askForget", o.at, "round", icon("close", "Cancella questo ordine"))}</div>
      ${orderLines(o)}${reorderButton("Ordina di nuovo", o)}</div>`)}</div>`;
  },
  forget: ({ at }) => question("Cancellare questo ordine?", "Non lo vedrai più tra gli ordini passati.", "Cancella", "forget", at),

  done: () => question("Svuotare l'ordine?", state.cart.some((l) => l.friend)
    ? "I tuoi piatti restano salvati in \"Il solito\", quelli degli amici no." : "Lo ritrovi in cima al menù, tra gli ordini passati.", "Svuota", "done"),

  /** When the browser does not let the page read what was copied. */
  paste: () => html`${closeBar()}<div class="sheet-body"><h1>Incolla qui i messaggi</h1><textarea id="pasted" rows="6" aria-label="Messaggi degli amici"></textarea></div>
    <div class="sheet-bottom">${button("pasteTyped", "", "filled grow", "Aggiungi all'ordine")}</div>`,

  /** Android opens friends' links here even when the app is installed. */
  link: ({ code }) => html`<div class="sheet-body question"><h1>Ordine di un amico</h1><p>Dove vuoi aggiungerlo?</p>
    <a class="filled wide-button" href="${appLink(code)}">Apri nell'app</a>${button("linkHere", code, "outlined wide-button", "Continua qui")}</div>`,
};

// --- The other screens (FriendsScreen.kt, OrderScreens.kt) ---

const twoPane = (title, first, second) => html`<header class="page-top">${button("back", "", "round", icon("back", "Indietro"))}<h1>${title}</h1></header>
  <div class="panes"><div>${first}</div><div>${second}</div></div>`;
const nameField = (label) => html`<label class="field"><span>${label}</span><input data-input="name" maxlength="${c.MAX_NAME}" value="${state.name}" autocomplete="given-name"></label>`;

function friendsPage() {
  const mine = c.count(myLines()), { cart, name } = state;
  return twoPane("Ordina con gli amici", html`${nameField("Il tuo nome")}
    <div class="card block"><b>Raccolgo io l'ordine</b><div class="muted">${navigator.standalone
      ? "Invita gli amici, poi copia i loro messaggi dalla chat, anche tutti insieme, e incollali qui. I link si aprono in Safari, non in questa app."
      : "Invita gli amici, poi tocca il link di ognuno nella chat. Oppure copia i loro messaggi, anche tutti insieme, e incollali qui."}</div>
      ${big("invite", "share", "Invita nella chat", "outlined")}${big("paste", "add", "Incolla gli ordini")}
      ${state.friendsMessage && html`<b class="green lines" role="status">${state.friendsMessage}</b>`}</div>`,
  html`<div class="card block"><b>Raccoglie un amico</b><div class="muted" id="send-step">${sendStep()}</div>
      ${big("send", "share", `Manda la mia scelta (${mine})`, "filled", mine && name.trim() ? "" : "disabled")}</div>
    ${cart.length > 0 && html`<h2>Finora</h2>${c.byPerson(cart, name).map(([who, lines]) => html`<div class="row"><div class="grow"><b>${who}</b>
        <div class="small muted">${lines.map((l) => `${l.quantity} ${c.itemOf(l).name}`).join(", ")}</div></div><b class="red">${c.total(lines).label}</b>
        ${lines[0].friend && button("removeFriend", lines[0].friend.id, "round", icon("close", `Togli l'ordine di ${toHtml(who)}`))}</div>`)}
      ${button("cart", "", "outlined wide-button", `Vedi ordine · ${c.total(cart).label}`)}`}`);
}
const sendStep = () => (!myLines().length ? "Prima scegli dal menù, poi torna qui e manda la tua scelta."
  : !state.name.trim() ? "Scrivi il tuo nome qui sopra, così sa di chi è."
    : "Se cambi idea, mandala di nuovo: sostituisce la precedente.");

function cartPage() {
  const { cart } = state, now = c.nowIso(), today = now.slice(0, 10), open = Hours.isOpen(now);
  const pickup = Hours.effectivePickup(state.pickup, now), slots = Hours.slots(now);
  // A time chosen earlier stays on the list even when it is now too close to be offered.
  const times = !pickup || slots.includes(pickup) ? slots : [pickup, ...slots];
  // Shortly before closing the only times left are on another day: say which.
  const day = (t) => (open && t.slice(0, 10) !== today ? `${Hours.dayLabel(t.slice(0, 10), today)} ` : "");
  return twoPane("Il tuo ordine", html`${cart.map((line, i) => {
    const cents = c.totalCents(line);
    return html`<div class="row cart-line">${art(line.itemId, "small-art", line.removed)}
      <button type="button" class="plain grow" data-do="edit" data-arg="${i}">${line.friend && html`<span class="pill">${line.friend.name}</span>`}
        <b>${c.itemOf(line).name}</b>${detailLines(line)}<b class="red">${cents === null ? "prezzo al banco" : c.euro(cents)}</b>
        <span class="green small">${line.note.trim() ? "Modifica" : "Modifica o aggiungi nota"}</span></button>
      ${stepper("quantity", i, line.quantity)}</div>`;
  })}${button("menu", "", "text-button", "+ Aggiungi altro")}${big("friends", "friends", "Ordina con gli amici", "outlined")}`,
  html`${nameField("Nome per il ritiro")}<b>Ritiro ${Hours.pickupLabel(pickup, today)}</b>
    <div class="chips one-row" data-scroll="times">${open && chip(!pickup, "pickup", "", "Appena possibile")}${times.map((t) => chip(pickup === t, "pickup", t, day(t) + Hours.timeLabel(t)))}</div>
    <div class="row total"><div class="grow"><span>Totale</span><div class="muted">Paghi al banco, al ritiro</div></div><b>${c.total(cart).label}</b></div>
    ${cart.some((l) => l.note.trim()) && html`<div class="small muted">Le aggiunte scritte nelle note non sono nel totale.</div>`}
    ${big("ticket", "check", "Prepara l'ordine")}`);
}

/**
 * The page never sends the order by itself: this shows a ticket to read out during a call or,
 * if the pizzeria has a WhatsApp number, to send in a chat. Either way the pizzeria has to confirm.
 */
function ticketPage() {
  const { cart, name, perPerson } = state, now = c.nowIso(), { whatsApp } = Pizzeria;
  const isGroup = cart.some((l) => l.friend), data = Menu.data;
  const line = (l) => html`<div><b class="ticket-dish">${l.quantity} × ${c.itemOf(l).name}</b>${detailLines(l, "red")}</div>`;
  const call = (cls) => html`<a class="wide-button ${cls}" href="tel:${Pizzeria.phone}">${icon("call")}Chiama ${Pizzeria.phoneLabel}</a>`;
  return twoPane(whatsApp ? "Invia l'ordine" : "Ordina per telefono", html`<div class="card month block"><b>${whatsApp
      ? "Non è ancora prenotato: manda l'ordine su WhatsApp e aspetta la conferma, oppure chiama." : "Non è ancora prenotato: chiama e leggi questo ordine."}</b></div>
    ${isGroup && html`<div class="chips">${chip(!perPerson, "perPerson", "", whatsApp ? "Per la pizzeria" : "Da leggere al telefono")}${chip(perPerson, "perPerson", "1", "Per persona")}</div>`}
    <div class="card block ticket">${name.trim() && html`<b>Nome: ${name.trim()}</b>`}<b>Ritiro: ${Hours.pickupLabel(Hours.effectivePickup(state.pickup, now), now.slice(0, 10))}</b><hr>
      ${isGroup && perPerson ? c.byPerson(cart, name).map(([who, lines]) => html`<div class="row who"><b class="red grow">${who}</b><span>${c.total(lines).label}</span></div>${lines.map(line)}`)
        : c.forKitchen(cart).map(line)}<hr><span class="ticket-total">Totale ${c.total(cart).label}</span></div>`,
  html`${whatsApp ? html`${big("whatsApp", "share", "Invia su WhatsApp", "filled", name.trim() ? "" : "disabled")}
      <div class="muted">${name.trim() ? "Si apre la chat con l'ordine già scritto: premi invia." : "Per usare WhatsApp torna indietro e scrivi il nome per il ritiro."}</div>${call("outlined")}` : call("filled")}
    ${big("shareOrder", "share", "Condividi l'ordine", "outlined")}
    <div class="muted">${Pizzeria.address}<br>${c.openDaysLabel()}, ${data.opens}-${data.closes}. Nei festivi chiedi conferma.</div>
    ${button("askDone", "", "text-button wide-button", "Ho ordinato, svuota")}`);
}

// --- What the buttons do ---

const setFilter = (f) => set("filter", f);
const draft = (change) => { if (state.draft) Object.assign(state.draft, change); };
function draftRemove(id) {
  const { removed } = state.draft;
  draft({ removed: removed.includes(id) ? removed.filter((r) => r !== id) : [...removed, id] });
}
function nextSurprise() {
  const pizza = c.surprise(state.filter, Menu.dishes, state.surprises);
  if (pizza) state.surprises = [...state.surprises, pizza.id];
}
const add = (line) => setCart(c.addToCart(state.cart, line));
const asWanted = (id) => c.newLine(id, { removed: c.unwantedIn(state.filter, Menu.find(id)) });

const actions = {
  back,
  menu: () => (history.state?.screen === "cart" ? back() : replace({ screen: "home" })),
  cart: () => go({ screen: "cart" }),
  friends: () => go({ screen: "friends" }),
  ticket: () => go({ screen: "ticket" }),

  search() { state.searching = true; render(); $("#search").value = state.query; $("#search").focus(); },
  stopSearch() { state.searching = false; state.query = ""; },
  tab(i) { const s = document.querySelectorAll("#list section")[i], list = $("#list"); list.scrollTop = i === "0" ? 0 : s.offsetTop - list.offsetTop; },
  hideTip: () => set("hideTip", true),

  filter: () => openSheet("filter"),
  kind(k) { state.kind = k; },
  without: (key) => setFilter(c.toggleWithout(state.filter, key)),
  with: (key) => setFilter(c.toggleWith(state.filter, key)),
  clearFilter: () => setFilter(c.noFilter),
  reset() { setFilter(c.noFilter); state.query = ""; state.searching = false; },

  dish: (id) => openSheet("dish", { id }),
  add: (id) => add(asWanted(id)),
  edit: (i) => openSheet("dish", { id: state.cart[i].itemId, index: Number(i) }),
  quantity(arg) {
    const [i, by] = arg.split(" ").map(Number);
    setCart(state.cart.map((l, j) => (j === i ? { ...l, quantity: Math.min(l.quantity + by, c.MAX_QUANTITY) } : l)).filter((l) => l.quantity > 0));
    if (!state.cart.length) show(nav);
  },

  favourite: (id) => set("favourites", state.favourites.includes(id) ? state.favourites.filter((f) => f !== id) : [...state.favourites, id]),
  remove: (id) => draftRemove(id),
  dough(d) { draft({ dough: d, ...(c.Doughs[d].fixedFormat && { format: "CLASSICO" }) }); },
  format: (f) => draft({ format: f }),
  lactoseFree: () => draft({ lactoseFree: !state.draft.lactoseFree }),
  quickNote(q) {
    const note = state.draft.note.trim();
    draft({ note: (note ? `${note}, ${q.toLowerCase()}` : q).slice(0, c.MAX_NOTE) });
  },
  draftQuantity: (arg) => draft({ quantity: Math.min(Math.max(state.draft.quantity + Number(arg), 1), c.MAX_QUANTITY) }),
  saveDraft(index) {
    const { draft: d } = state;
    if (!d) return false; // a second tap
    state.draft = null;
    const line = { ...d, note: d.note.trim(), lactoseFree: d.lactoseFree && c.canBeLactoseFree(c.itemOf(d), d.removed) };
    if (index === "") add(line);
    else setCart(state.cart.map((l, i) => (i === Number(index) ? line : l)));
    back();
    return false; // drawn when the sheet has closed
  },

  surprise() { nextSurprise(); if (state.surprises.length) { history.pushState({ screen: "home", sheet: { type: "surprise" } }, ""); nav = history.state; } },
  another: () => nextSurprise(),
  takeSurprise(id) {
    if (!state.surprises.length) return false; // a second tap
    state.surprises = [];
    add(asWanted(id));
    back();
    return false;
  },
  customize: (id) => replace({ screen: "home", sheet: { type: "dish", id } }),

  past: () => openSheet("past"),
  askForget: (at) => openSheet("forget", { at: Number(at) }),
  forget(at) { setPastOrders(state.pastOrders.filter((o) => o.at !== Number(at))); back(); return false; },
  reorder(at) {
    if (state.reordered) return; // a second tap must not add the order again
    state.reordered = true;
    c.available(state.pastOrders.find((o) => o.at === Number(at))).forEach(add);
    (nav.sheet ? replace : go)({ screen: "cart" });
    state.reordered = false;
  },

  pickup: (t) => set("pickup", t || null),
  perPerson(on) { state.perPerson = Boolean(on); },
  whatsApp() {
    // The time is checked again: this screen may have been open for a while.
    location.href = c.whatsAppLink(Pizzeria.whatsApp, c.whatsAppText(state.cart, state.name, Hours.effectivePickup(state.pickup, c.nowIso())));
  },
  shareOrder() { const now = c.nowIso(); share(c.orderText(state.cart, state.name, Hours.effectivePickup(state.pickup, now), now.slice(0, 10))); },
  askDone: () => openSheet("done"),
  /** The order was made: remember this phone's part of it, the friends have their own. */
  done() {
    setPastOrders(c.plusOrder(state.pastOrders, myLines(), Date.now()));
    setCart([]);
    replace({ screen: "home" });
  },

  invite: () => share(c.inviteText(state.name)),
  async send() {
    if (!canReadCodes) return toast("Per gli ordini di gruppo aggiorna il telefono.");
    share(await c.friendMessage({ friend: { id: myId, name: state.name.trim(), at: Date.now() }, lines: myLines() }));
  },
  async paste() {
    let text;
    try { text = await navigator.clipboard.readText(); } catch { return openSheet("paste"); }
    await addFriends(text);
  },
  async pasteTyped() { await addFriends($("#pasted").value); back(); },
  removeFriend(id) { setCart(state.cart.filter((l) => l.friend?.id !== id)); state.friendsMessage = ""; },
  linkHere: (code) => useLink(code),
};

async function share(text) {
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    toast("Copiato: ora incollalo nella chat.");
  } catch (e) {
    if (e.name !== "AbortError") toast("Non riesco ad aprire la condivisione.");
  }
}

// --- Friends' orders: links and pasted messages ---

const canReadCodes = "DecompressionStream" in window;
async function addFriends(text, nothing) {
  const orders = canReadCodes ? await c.findOrders(text) : [];
  const { cart, message } = c.mergeOrders(state.cart, orders, myId, Date.now());
  setCart(cart);
  state.friendsMessage = !canReadCodes ? "Per gli ordini di gruppo aggiorna il telefono." : !orders.length && nothing ? nothing : message;
}
const appLink = (code) => `intent://ordine/${code}#Intent;scheme=it.menupizzeria;package=it.menupizzeria;S.browser_fallback_url=${encodeURIComponent(`${Pizzeria.webUrl}#${code}`)};end`;

/** The page was opened with a friend's link. The order leaves the address at once, so a reload does not add it again. */
async function readLink() {
  const code = location.hash.match(/^#(MP1\.[0-9a-z]*)/i)?.[1];
  if (!code) return;
  history.replaceState({ screen: "home" }, "", location.pathname + location.search);
  show(history.state);
  if (/Android/.test(navigator.userAgent)) openSheet("link", { code });
  else await useLink(code);
}
async function useLink(code) {
  await addFriends(`#${code}`, "Il link è incompleto: fattelo rimandare, o copia il messaggio e incollalo qui.");
  (nav.sheet ? replace : go)({ screen: "friends" });
}
window.addEventListener("hashchange", () => { if (Menu.data) readLink(); });

// --- Taps and typing ---

document.addEventListener("click", async (e) => {
  if (e.target.id === "sheet") return back(); // outside the sheet
  const el = e.target.closest("[data-do]");
  if (!el || el.disabled) return;
  if ((await actions[el.dataset.do](el.dataset.arg)) !== false) render();
});
$("#sheet").addEventListener("cancel", (e) => { e.preventDefault(); back(); });

const inputs = {
  query(v) { state.query = v; render(); },
  theme(v) { set("theme", v); render(); },
  note(v) { draft({ note: v }); },
  name(v) {
    set("name", v);
    // Not the whole page: redrawing the field while typing would close the keyboard.
    if (nav.screen !== "friends") return;
    $("#send-step").textContent = sendStep();
    $("[data-do=send]").disabled = !v.trim() || !myLines().length;
  },
};
document.addEventListener("input", (e) => inputs[e.target.dataset.input]?.(e.target.value));
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("input")) e.target.blur(); });

/** Also when coming back to the page, which can stay open for days. */
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !Menu.data) return;
  Menu.use(Menu.data); // the month may have changed
  render();
  await refreshMenu();
  render();
});

// --- Start ---

async function start() {
  document.title = Pizzeria.name;
  $("#splash-logo").innerHTML = toHtml(html`${logo}<div class="brand">${Pizzeria.shortName}</div><div class="tagline">${Pizzeria.tagline}</div>`);
  render(); // the colours
  const logoSeen = new Promise((done) => { setTimeout(done, 600); });
  try { useMenu(c.parseMenu(load("menu", ""))); } catch { /* first visit */ }
  const online = refreshMenu();
  if (!Menu.data) await online;
  if (!Menu.data) {
    $("#splash-help").classList.add("now");
    $("#splash-help").firstChild.textContent = "Il menù non è disponibile in questo momento. Riprova tra poco, oppure chiama ";
    return;
  }
  show(history.state);
  await readLink();
  await logoSeen;
  $("#splash").remove();
  await online;
  render();
}
start();
if (location.protocol === "https:") navigator.serviceWorker?.register("sw.js").catch(() => {});
