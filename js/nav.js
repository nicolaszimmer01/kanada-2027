/* Reisen · Navigation innerhalb einer Reise: ein Verlauf pro Tab, Zurück, Übergänge.
   Routen sind Hash-Adressen (#start, #buchung/ID). Jeder Tab merkt sich seinen eigenen Stapel,
   die Adresszeile zeigt immer die oberste Seite des aktiven Tabs. Die Übersicht der Reisen und
   das Profil liegen außerhalb der Tabs (main.js, hashHook). */
export const TABS = ["#start", "#plan", "#geld", "#listen"];
export const NAV = { tab: "#start", stacks: {}, dir: "", scroll: {} };
let parentOf = () => "", renderFn = () => {}, hashHook = () => false, aliasFn = h => h;

/* Alte Adressen (#aufgaben, #packliste, #einkauf, #mehr aus Version 2.0 und Mitteilungen) führen über aliasFn zur neuen Seite */
const norm = h => { h = String(h || "").split("?")[0]; return aliasFn(!h || h === "#" ? "#start" : (h[0] === "#" ? h : "#" + h)); };
export const isTab = h => TABS.includes(h);
export function cur() { const s = NAV.stacks[NAV.tab]; return s[s.length - 1]; }
function chainTo(h) { const c = [h]; let p = parentOf(h), n = 0; while (p && n++ < 6) { c.unshift(p); p = parentOf(p); } return c; }

export function initNav(parent, render, hook, alias) {
  parentOf = parent; renderFn = render; if (hook) hashHook = hook; if (alias) aliasFn = alias;
  resetNav("");
  window.addEventListener("hashchange", () => { const h = norm(location.hash); if (hashHook(h)) return; if (h !== cur()) go(h); });
}
/** Neue Reise geöffnet: alle Tabs zurück auf Anfang, optional direkt zu einer Seite */
export function resetNav(h) {
  TABS.forEach(t => NAV.stacks[t] = [t]);
  NAV.tab = "#start"; NAV.scroll = {};
  if (h) { const c = chainTo(norm(h)); if (isTab(c[0])) { NAV.tab = c[0]; NAV.stacks[c[0]] = c; } }
}
function show(dir) {
  NAV.dir = dir;
  const h = cur();
  if (location.hash !== h) { try { history.replaceState(null, "", h); } catch (e) { location.hash = h; } }
  renderFn(dir);
}
function remember() { NAV.scroll[cur()] = window.scrollY; }

/** Zu einer Seite wechseln. Links auf einen Tab setzen dessen Stapel zurück. */
export function go(h, opt = {}) {
  h = norm(h);
  const st = NAV.stacks[NAV.tab];
  if (h === cur()) { renderFn(""); return; }
  remember();
  if (isTab(h)) { NAV.tab = h; NAV.stacks[h] = [h]; return show(h === st[0] ? "pop" : "fade"); }
  const i = st.indexOf(h);
  if (i >= 0) { st.length = i + 1; return show("pop"); }
  if (parentOf(cur()) === h) { st[st.length - 1] = h; return show("pop"); }
  if (opt.replace) { st[st.length - 1] = h; return show(""); }
  st.push(h); show("push");
}
/** Tipp auf die Tab-Leiste: Tab wechseln und dort weitermachen, zweiter Tipp springt zur Wurzel. */
export function goTab(t) {
  if (t === NAV.tab) {
    const st = NAV.stacks[t];
    if (st.length > 1) { remember(); st.length = 1; return show("pop"); }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  remember();
  NAV.tab = t;
  show("fade");
}
export function canBack() { return NAV.stacks[NAV.tab].length > 1 || !!parentOf(cur()); }
export function back(instant) {
  const st = NAV.stacks[NAV.tab];
  if (st.length > 1) { remember(); st.pop(); return show(instant ? "" : "pop"); }
  const p = parentOf(cur());
  if (p) { remember(); NAV.stacks[NAV.tab] = chainTo(p); return show(instant ? "" : "pop"); }
}
/** Titel der Seite, zu der „Zurück“ führt (für die Beschriftung). */
export function backTarget() { const st = NAV.stacks[NAV.tab]; return st.length > 1 ? st[st.length - 2] : parentOf(cur()); }
