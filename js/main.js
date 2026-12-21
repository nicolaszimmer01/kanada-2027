/* Reisen · Start der App: Anmeldung, Übersicht der Reisen, Navigation, Ereignisse, Aktualisierung */
import { ic, esc, dev, THEMES, todayISO, haptic, parseAmt, setFx, applyLook, dd } from "./core.js";
import { logErr } from "./errlog.js";
import { S, loadLocal, seedIfEmpty, onChange, initCloud, login, logout, checkAccess, syncNow, startSync, patch, get, getIn, remove, restore, removeIn, restoreIn, addFile, cacheAllFiles, errText, useNamespace, setScope, tripScope, tripOf, cfgIn, claim, saveMeta, FIRST } from "./store.js";
import { NAME, ME, trip } from "./model.js";
import { toast, sheet, closeSheet, sheetOpen, gestures, contextMenu, actionSheet } from "./ui.js";
import { initNav, resetNav, go, goTab, back, canBack, cur, NAV } from "./nav.js";
import { refreshRate, refreshWeather } from "./live.js";
import { A, UI, saveUI, toggleClosed, hydrateThumbs, onUpload } from "./views/common.js";
import { vStart, vNews, tickFlap, tickClocks } from "./views/start.js";
import { vTask, newTask, taskMenu, relMigrate } from "./views/tasks.js";
import { vMoney, vCat, expSheet, expMenu, liveTip } from "./views/money.js";
import { packSheet, packMenu, shopMenu, shopAdd, packDel } from "./views/pack.js";
import { vLists } from "./views/lists.js";
import { pollMenu } from "./views/polls.js";
import { vHist, cmtMenu } from "./views/social.js";
import { vLook, vErrs } from "./views/look.js";
import { vTrip, vDays, vDay, vBook, bookSheet, placeMenu, hydrateMaps } from "./views/trip.js";
import { vPlan, vAbl, vInfo, vLand, vDocs, vNotf, vMemo, vRate, vSearch, sosMenu, memoMenu, memoAdd, liveConv } from "./views/more.js";
import { vTrips, vProfile, vTripSet, H, tripMenu } from "./views/home.js";
import { vWorld } from "./views/world.js";
import { pushCheck, pushRefresh } from "./push.js";

const $ = s => document.querySelector(s);
const app = document.getElementById("app");
const CONF = window.K27_CONFIG || {};

/* ---------- Routen ---------- */
const ROUTES = {
  start: { v: vStart }, plan: { v: vPlan }, geld: { v: vMoney }, listen: { v: vLists },
  aufgabe: { v: vTask, p: "#listen" }, reise: { v: vTrip, p: "#plan" }, buchung: { v: vBook, p: "#reise" },
  abflug: { v: vAbl, p: "#plan" }, infos: { v: vInfo, p: "#plan" }, land: { v: vLand, p: "#infos" }, dokumente: { v: vDocs, p: "#plan" },
  notfall: { v: vNotf, p: "#plan" }, merk: { v: vMemo, p: "#plan" },
  kurs: { v: vRate, p: "#plan" }, einstellungen: { v: vTripSet, p: "#plan" }, suche: { v: vSearch, p: "#plan" },
  verlauf: { v: vHist, p: "#plan" }, kategorie: { v: vCat, p: "#geld" }, tage: { v: vDays, p: "#plan" }, tag: { v: vDay, p: "#tage" }, neuigkeiten: { v: vNews, p: "#start" }
};
/* Adressen aus Version 2.0 (Lesezeichen, Mitteilungen, Links in Daten): Listen-Reiter wählen bzw. Reise-Übersicht */
const LISTS = { "#aufgaben": "task", "#packliste": "pack", "#einkauf": "shop" };
function alias(h) {
  if (LISTS[h]) { if (UI.lv !== LISTS[h]) { UI.lv = LISTS[h]; saveUI(); if (navReady && cur() === "#listen") setTimeout(() => render(""), 0); } return "#listen"; }
  return h === "#mehr" ? "#plan" : h;
}
/* Außerhalb der Reisen: Übersicht, Profil, Erscheinungsbild, Fehlerprotokoll (ohne Tab-Leiste) */
const HOME = { reisen: vTrips, profil: vProfile, look: vLook, fehler: vErrs, weltkarte: vWorld };
let MODE = "home", HV = "reisen";
const homeKey = h => { const k = String(h || "").replace(/^#/, "").split("/")[0]; return HOME[k] ? k : ""; };
const parse = h => { const [k, ...r] = String(h || "").replace(/^#/, "").split("/"); return [ROUTES[k] ? k : "start", decodeURIComponent(r.join("/"))]; };
const parentOf = h => { const k = String(h || "").replace(/^#/, "").split("/")[0]; return ROUTES[k] ? ROUTES[k].p || "" : ""; };
const TABDEF = [["#start", "house", "Start"], ["#plan", "map", "Reise"], ["+"], ["#geld", "wallet", "Geld"], ["#listen", "list", "Listen"]];

/* ---------- Gerüst und Zeichnen ---------- */
let shellOn = false, navReady = false, curView = null, lastKey = "", deferred = false, sig = "";
function shell() {
  app.innerHTML = `<header class="nav" id="nav"><div class="nav-in"><div class="nav-l" id="navL"></div><div class="nav-t" id="navT" aria-hidden="true"></div><div class="nav-r" id="navR"></div></div></header>
  <main class="view" id="view"></main>
  <nav class="tabs" aria-label="Bereiche"><div class="tabs-in"><div class="tabbar" id="tabbar" role="tablist"><span class="lens" id="lens"></span>${TABDEF.map(([h, i, l]) => h === "+" ? `<button class="tplus" id="fab" type="button" aria-label="Neu">${ic("plus")}</button>` : `<a href="${h}" data-tab="${h}" role="tab">${ic(i)}<span>${l}</span></a>`).join("")}</div></div></nav>`;
  shellOn = true; lastKey = "";
  $("#view").addEventListener("animationend", e => { if (e.target.id === "view") e.target.classList.remove("anim-push", "anim-pop", "anim-fade"); });
}
let pend = false;
function schedule() { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; render(""); }); }
const dataSig = () => S.items.size + "|" + S.cursor + "|" + S.outbox.length + "|" + S.rev;
function offbar() { return S.mode === "cloud" && !navigator.onLine ? `<div class="offbar">${ic("cloudoff", "s")}Offline. Änderungen werden abgeglichen, sobald wieder Netz da ist.</div>` : ""; }
function navRight(k) {
  let h = "";
  if (S.mode === "cloud" && (S.status === "error" || S.status === "offline")) h += `<button class="gbtn ic" data-a="syncinfo" aria-label="Abgleich">${ic("cloudoff", "s")}</button>`;
  if ((MODE === "home" && k === "reisen") || (MODE === "trip" && k === "start")) h += `<a class="gbtn ic avb" href="#profil" aria-label="Profil">${S.name ? esc(S.name.slice(0, 1).toUpperCase()) : ic("person", "s")}</a>`;
  return h;
}
function navLeft() {
  if (MODE === "home") return HV === "reisen" ? "" : `<button class="gbtn ic" data-a="${HV === "profil" || HV === "weltkarte" ? "gohome" : "goprofil"}" aria-label="Zurück">${ic("left")}</button>`;
  if (canBack()) return `<button class="gbtn ic" id="backBtn" aria-label="Zurück">${ic("left")}</button>`;
  return `<button class="gbtn txt" data-a="gohome" aria-label="Alle Reisen">${ic("left", "s")}Reisen</button>`;
}
function setTab() {
  const bar = $("#tabbar"); if (!bar) return;
  let on = null;
  bar.querySelectorAll("[data-tab]").forEach(a => { const x = a.dataset.tab === NAV.tab; a.classList.toggle("on", x); a.setAttribute("aria-selected", x); if (x) on = a; });
  const l = $("#lens"); if (on && l) { l.style.left = on.offsetLeft + "px"; l.style.width = on.offsetWidth + "px"; }
}
function render(dir) {
  if (!shellOn) return;
  kbFix();
  document.body.classList.toggle("home", MODE === "home");
  if (MODE === "home") return renderHome(dir);
  setFx(trip().cur);
  const h = cur(), [k, id] = parse(h), R = ROUTES[k], el = $("#view");
  const ae = document.activeElement;
  if (!dir && h === lastKey && ae && el.contains(ae) && ae.matches("input:not([type=checkbox]):not([type=file]),textarea,select")) { deferred = true; return; }
  deferred = false; sig = dataSig();
  let v;
  try { v = R.v(id); } catch (e) { console.error(e); logErr("ansicht " + k, e); v = { title: "Hoppla", html: `<div class="empty">${ic("info")}Diese Seite konnte nicht angezeigt werden.<br><span class="xs">${esc(e.message)}</span></div>` }; }
  curView = v;
  const same = h === lastKey, y = window.scrollY;
  let html = v.html || "";
  const ob = offbar();
  if (ob) html = /<\/h1>/.test(html) ? html.replace(/<\/h1>/, "</h1>" + ob) : ob + html;
  el.innerHTML = html;
  $("#navT").textContent = v.title || "";
  $("#navL").innerHTML = navLeft();
  $("#navR").innerHTML = navRight(k);
  $("#nav").classList.toggle("always", !el.querySelector(".lt"));
  setTab();
  if (!same) {
    lastKey = h;
    el.classList.remove("anim-push", "anim-pop", "anim-fade");
    if (dir) { void el.offsetWidth; el.classList.add("anim-" + dir); }
    window.scrollTo(0, dir === "pop" || dir === "fade" ? NAV.scroll[h] || 0 : 0);
  } else window.scrollTo(0, y);
  onScroll();
  if (v.after) { try { v.after(el); } catch (e) { console.error(e); logErr("nach " + k, e); } }
  hydrateThumbs(el);
  hydrateMaps(el);
  document.title = (k === "start" ? "" : (v.title || "") + " · ") + (trip().title || "Reisen");
}
let homeLast = "";
function renderHome(dir) {
  const el = $("#view"), ae = document.activeElement;
  if (!dir && homeLast === HV && ae && el.contains(ae) && ae.matches("input:not([type=checkbox]):not([type=file]),textarea,select")) { deferred = true; return; }
  deferred = false; sig = dataSig();
  let v;
  try { v = HOME[HV](); } catch (e) { console.error(e); logErr("ansicht " + HV, e); v = { title: "Hoppla", html: `<div class="empty">${ic("info")}Diese Seite konnte nicht angezeigt werden.<br><span class="xs">${esc(e.message)}</span></div>` }; }
  curView = v;
  const same = homeLast === HV && lastKey === "home", y = window.scrollY;
  el.innerHTML = (offbar() ? offbar() : "") + (v.html || "");
  $("#navT").textContent = v.title || "";
  $("#navL").innerHTML = navLeft();
  $("#navR").innerHTML = navRight(HV);
  $("#nav").classList.toggle("always", !el.querySelector(".lt"));
  if (!same) {
    homeLast = HV; lastKey = "home";
    el.classList.remove("anim-push", "anim-pop", "anim-fade");
    if (dir) { void el.offsetWidth; el.classList.add("anim-" + dir); }
    window.scrollTo(0, 0);
  } else window.scrollTo(0, y);
  onScroll();
  if (v.after) { try { v.after(el); } catch (e) { console.error(e); } }
  document.title = HV === "reisen" ? "Reisen" : (v.title || "") + " · Reisen";
}
function onScroll() { const n = $("#nav"); if (n) n.classList.toggle("s", window.scrollY > 38); }
let sT = false;
window.addEventListener("scroll", () => { if (sT) return; sT = true; requestAnimationFrame(() => { sT = false; onScroll(); }); }, { passive: true });
window.addEventListener("resize", () => setTab());

/* ---------- Neu-Menü ---------- */
const focusLater = sel => setTimeout(() => { const e = document.querySelector(sel); if (e) e.focus(); }, 420);
const NEW = {
  task: () => newTask(), exp: () => expSheet(), book: () => bookSheet(), pack: () => packSheet(),
  shop: () => { go("#einkauf"); focusLater('[name="shopt"]'); }, memo: () => { go("#merk"); focusLater('[name="memot"]'); }
};
const NEWS = [["exp", "wallet", "Ausgabe", "#30B05A"], ["book", "plane", "Buchung", "#0A84FF"], ["task", "checklist", "Aufgabe", "#FF9500"], ["pack", "suitcase", "Packstück", "#5856D6"]];
const NEWM = [["shop", "cart", "Einkauf", "#FF2D55"], ["memo", "doc", "Notiz", "#8E8E93"], ["poll", "list", "Umfrage", "#FF2D55"], ["read", "paste", "Bestätigung aus Mail oder PDF", "#32ADE6"]];
NEW.poll = () => { UI.lv = "poll"; saveUI(); go("#listen"); setTimeout(() => import("./views/polls.js").then(m => m.pollSheet()), 300); };
NEW.read = () => A.bkread();
/** Plus in der Mitte der Leiste (Design 2.3): Kamera-Feld oben, vier Kacheln, darunter der Rest.
    Seiten mit eigenem Eintrag (fabT) stehen ganz oben. */
function newMenu() {
  const f = curView && curView.fab, here = typeof f === "function" && curView.fabT;
  const el = sheet({ title: "Neu", body: `${here ? `<div class="nlist"><button type="button" class="nrow" data-new="here"><span class="sq" style="--c:var(--acc)">${ic("plus")}</span><span class="sp"><b>${esc(curView.fabT)}</b><small>auf dieser Seite</small></span></button></div>` : ""}
  <button type="button" class="camf" data-new="scan" aria-label="Beleg, Bordkarte oder PDF scannen"><span class="camf-r"></span><span class="camf-t">${ic("camera", "s")}Beleg, Bordkarte oder PDF scannen</span></button>
  <div class="ngrid4">${NEWS.map(([k, i, l, c]) => `<button type="button" data-new="${k}"><span class="sq" style="--c:${c}">${ic(i)}</span><b>${l}</b></button>`).join("")}</div>
  <div class="nlist nmore">${NEWM.map(([k, i, l, c]) => `<button type="button" class="nrow" data-new="${k}"><span class="sq" style="--c:${c}">${ic(i)}</span><span class="sp"><b>${l}</b></span>${ic("right", "s chev")}</button>`).join("")}
  <label class="nrow"><span class="sq" style="--c:#5856D6">${ic("photo")}</span><span class="sp"><b>Belegfoto aus der Mediathek</b><small>Das Foto kommt an eine neue Ausgabe</small></span><input type="file" accept="image/*" id="newCam" hidden></label></div>
` });
  el.querySelectorAll("[data-new]").forEach(b => b.onclick = () => { const k = b.dataset.new; haptic(); closeSheet(true); setTimeout(() => k === "here" ? f() : k === "scan" ? scanNew() : NEW[k](), 240); });
  const cam = el.querySelector("#newCam");
  cam.onchange = () => { const file = cam.files && cam.files[0]; if (!file) return; closeSheet(true); setTimeout(() => expSheet(null, { photo: file }), 240); };
}
/* Kamera-Feld: Scanner öffnen, danach fragen, wohin das Ergebnis gehört (Beleg → Ausgabe, Bordkarte → Buchung, Dokument → Dokumente) */
async function scanNew() {
  let file = null;
  try { file = await (await import("./scan.js")).scanDoc(); } catch (e) { logErr("scan", e); }
  if (!file) return;
  const v = await actionSheet("Wohin gehört der Scan?", [{ label: "Beleg zu einer neuen Ausgabe", value: "exp" }, { label: "Bordkarte oder Buchung", value: "book" }, { label: "Dokument (Pass, Versicherung …)", value: "doc" }]);
  if (v === "exp") return expSheet(null, { photo: file });
  if (v === "book") { const fl = await addFile(file); return bookSheet(null, { files: [fl] }); }
  if (v === "doc") return import("./views/more.js").then(m => m.docScanned(file));
}
function fabTap() { haptic(); if (MODE === "trip") newMenu(); }

/* ---------- Ereignisse ---------- */
A.gohome = () => { haptic(); openHome("reisen", "pop"); };
A.goprofil = () => { haptic(); openHome("profil", "pop"); };
A.syncinfo = () => toast(S.status === "offline" ? "Offline. Änderungen werden abgeglichen, sobald wieder Netz da ist." : "Abgleich gestört: " + (S.err || "unbekannt"));
async function runAction(el, e) {
  const n = el.dataset.a;
  if (n === "seg") { const k = el.dataset.k, v = el.dataset.v; UI[k] = v; saveUI(); haptic(); return schedule(); }
  if (n === "gtog") { toggleClosed(el.dataset.g); return schedule(); }
  const f = A[n]; if (!f) return;
  try { await f(el, el.dataset.id, e); } catch (err) { console.error(err); logErr("aktion " + n, err); toast("Das hat nicht geklappt"); }
  schedule();
}
document.addEventListener("click", e => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  const tab = t.closest("[data-tab]");
  if (tab) { e.preventDefault(); haptic(); return goTab(tab.dataset.tab); }
  if (t.closest("#backBtn")) { e.preventDefault(); return back(); }
  if (t.closest("#fab")) { e.preventDefault(); return fabTap(); }
  const a = t.closest("[data-a]");
  if (a && !a.disabled) { if (a.tagName !== "INPUT") e.preventDefault(); return runAction(a, e); }
  const g = t.closest("[data-go]");
  if (g) { e.preventDefault(); return nav(g.dataset.go); }
  const l = t.closest('a[href^="#"]');
  if (l && !l.closest(".leaflet-container")) { e.preventDefault(); if (sheetOpen()) closeSheet(true); return nav(l.getAttribute("href")); }
});
/** Link folgen: Übersicht und Profil außerhalb, alles andere in der geöffneten Reise */
function nav(h) {
  const hk = homeKey(h);
  if (hk) return openHome(hk, hk === "reisen" ? "pop" : "push");
  if (MODE === "trip") return go(h);
}
/* Felder direkt in der Ansicht (data-f): beim Tippen verzögert, beim Verlassen sofort sichern */
const fieldT = new Map();
function saveField(el) {
  clearTimeout(fieldT.get(el)); fieldT.delete(el);
  const id = el.dataset.id, f = el.dataset.f; if (!id || !f) return;
  const x = get(id); if (!x) return;
  let v = el.type === "checkbox" ? el.checked : el.value;
  if (el.dataset.num != null) v = v === "" ? "" : parseAmt(v) || 0;
  else if (typeof v === "string") v = v.trim();
  if (f === "t" && !v) return;
  if (x[f] === v || (x[f] == null && v === "")) return;
  /* Mitwandernde Frist (R4): neues Datum ergibt neuen Abstand zum Abflug */
  if (f === "due" && x._k === "task" && typeof x.rel === "number") return patch(id, { due: v, rel: v ? dd(trip().d0, v) : null });
  patch(id, { [f]: v });
}
function flushFields() { [...fieldT.keys()].forEach(saveField); }
const LIVE = { tip: liveTip, cvE: liveConv, cvC: liveConv, srch: el => { UI.q = el.value; const box = $("#srchR"); if (!box) return; const tmp = document.createElement("div"); tmp.innerHTML = vSearch().html; const r = tmp.querySelector("#srchR"); if (r) box.innerHTML = r.innerHTML; } };
const FORMS = { memo: memoAdd, shop: shopAdd };
document.addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.live) { const f = LIVE[el.dataset.live]; if (f) f(el); return; }
  if (el.dataset.f && el.matches("textarea,input:not([type=checkbox]):not([type=date]):not([type=datetime-local])")) {
    clearTimeout(fieldT.get(el)); fieldT.set(el, setTimeout(() => saveField(el), 900));
  }
});
document.addEventListener("change", e => {
  const el = e.target;
  if (el.type === "file" && el.dataset.upl) { onUpload(el).finally(() => { el.value = ""; }); return; }
  if (el.dataset.f) saveField(el);
});
document.addEventListener("submit", e => { const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault(); const h = FORMS[f.dataset.form]; if (h) h(f); });
/* Tastatur offen: Tab-Leiste ausblenden (body.kb). iOS meldet nicht immer, wenn ein Feld mitsamt Bogen verschwindet,
   darum räumt kbFix die Klasse bei jedem Zeichnen, Tippen und Zurückkehren auf, sobald kein Eingabefeld mehr aktiv ist. */
function kbFix() {
  if (!document.body.classList.contains("kb")) return;
  const a = document.activeElement;
  if (!a || a === document.body || !a.isConnected || !a.matches("input,textarea,select")) document.body.classList.remove("kb");
}
document.addEventListener("pointerdown", kbFix, true);
window.addEventListener("pageshow", kbFix);
document.addEventListener("k27:sheetclosed", () => setTimeout(kbFix, 120));
document.addEventListener("focusin", e => { if (e.target.matches && e.target.matches("input:not([type=checkbox]):not([type=file]):not([type=radio]),textarea")) document.body.classList.add("kb"); });
document.addEventListener("focusout", () => setTimeout(() => {
  const a = document.activeElement;
  if (!a || !a.matches("input,textarea,select")) { document.body.classList.remove("kb"); if (deferred) schedule(); }
}, 80));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { flushFields(); return; }
  kbFix();
  if (!shellOn) return;
  refreshRate(); refreshWeather(); schedule();
});
window.addEventListener("pagehide", flushFields);
window.addEventListener("online", () => schedule());
window.addEventListener("offline", () => schedule());

/* Langes Drücken und Wischen */
const editDel = (edit, del) => row => contextMenu(row, [{ label: "Bearbeiten", icon: "pencil", act: () => A[edit](row, row.dataset.id) }, { label: "Löschen", icon: "trash", danger: true, act: () => A[del](row, row.dataset.id) }]);
const LP = { task: taskMenu, pack: packMenu, exp: expMenu, shop: shopMenu, place: placeMenu, sos: sosMenu, memo: memoMenu, abl: editDel("abledit", "abldel"), doc: editDel("docedit", "docdel"), cash: editDel("cash", "cashdel"), pdoc: editDel("pdocedit", "pdocdel"), poll: pollMenu, cmt: cmtMenu, trip: tripMenu };
let gestOn = false;
function wireGestures() {
  if (gestOn) return; gestOn = true;
  gestures({
    canBack: () => shellOn && !sheetOpen() && (MODE === "home" ? HV !== "reisen" : true),
    view: () => $("#view"),
    back: () => { if (MODE === "home") return openHome(HV === "profil" || HV === "weltkarte" ? "reisen" : "profil", ""); if (canBack()) back(true); else openHome("reisen", ""); },
    swipe: row => { const f = A[row.dataset.sw]; if (f) { f(row, row.dataset.id); schedule(); } },
    longPress: row => { const f = LP[row.dataset.lp]; if (f) f(row); },
    canDel: row => !!(row.dataset.id && DELN[row.dataset.lp]) && !row.classList.contains("dtile"),
    del: row => { delRow(row).catch(e => logErr(e)).finally(() => schedule()); }
  });
}
/* ---------- Wischen nach links: Löschen, danach ein paar Sekunden „Rückgängig“ ---------- */
const DELN = { task: "Aufgabe", pack: "Packstück", shop: "Einkauf", exp: "Ausgabe", place: "Ort", sos: "Nummer", memo: "Notiz", abl: "Schritt", doc: "Dokument", cash: "Abhebung", pdoc: "Dokument", poll: "Umfrage", cmt: "Kommentar" };
async function delRow(row) {
  const kind = row.dataset.lp, id = row.dataset.id, sc = row.dataset.us;
  /* Einträge außerhalb der offenen Reise (Profil-Dokumente) */
  if (sc) { if (!getIn(sc, id)) return; removeIn(sc, id); return toast(DELN[kind] + " gelöscht", { undo: () => restoreIn(sc, id) }); }
  if (!get(id)) return;
  if (kind === "pack") return packDel(id);
  remove(id); toast(DELN[kind] + " gelöscht", { undo: () => restore(id) });
}

/* ---------- Anmeldung und Personenwahl ---------- */
const logo = `<img class="logo" src="icons/icon-192.png" alt="">`;
const APP = "Reisen";
function gate(html) { shellOn = false; closeSheet(true); const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur(); document.body.classList.remove("home", "kb"); app.innerHTML = `<div class="gate">${html}</div>`; window.scrollTo(0, 0); }
/** Erscheinungsbild dieses Geräts. Vorgabe je Person, solange nichts gewählt ist: Person A Beere, sonst Wald */
function themeForMe() { const d = (S.person || dev.get("me", "")) === "A" ? "beere" : "wald"; applyLook(d, d); }
H.look = () => { themeForMe(); schedule(); };
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => themeForMe()); } catch (e) { }
function showBusy(t) { gate(`${logo}<h1>${APP}</h1><p>${esc(t)}</p>`); }
function showNotConfigured() {
  gate(`${logo}<h1>${APP}</h1><p>Die App ist bereit. Die Datenbank wird gerade verbunden, danach meldet ihr euch hier an.</p>`);
}
function showLogin(msg) {
  gate(`${logo}<h1>${APP}</h1><p>Mit deinem Konto anmelden.</p>
  <form id="login" class="card" style="padding:18px" autocomplete="on"><label class="f" style="margin-top:0"><span>E-Mail</span><input class="i" type="email" name="em" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" required></label>
  <label class="f"><span>Passwort</span><input class="i" type="password" name="pw" autocomplete="current-password" required></label>
  <button class="btn" type="submit" style="margin-top:18px">Anmelden</button><p class="sm" id="lerr" style="margin:12px 0 0;color:var(--red)">${esc(msg || "")}</p></form>`);
  $("#login").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector("button");
    b.disabled = true; b.textContent = "Anmelden …"; $("#lerr").textContent = "";
    try { await login(f.querySelector('[name="em"]').value, f.querySelector('[name="pw"]').value); await enterCloud(); }
    catch (err) { b.disabled = false; b.textContent = "Anmelden"; $("#lerr").textContent = errText(err); }
  });
}
/** „Wer bist du?“ einmal pro Reise: nur Personen, die noch keinem Konto gehören */
function whoGate(id, cont) {
  const t = S.trips.find(x => x.id === id), c = cfgIn(tripScope(id), "trip"), persons = c.persons || {};
  const taken = new Set(((t && t.people) || []).filter(p => p.uid && p.uid !== S.uid && p.person).map(p => p.person));
  const free = Object.keys(persons).filter(k => !taken.has(k));
  const col = p => THEMES[p === "A" ? "beere" : "wald"][1][4];
  const backB = `<button class="btn t" type="button" id="gHome" style="margin-top:10px">${ic("left")}Zu allen Reisen</button>`;
  if (!Object.keys(persons).length) gate(`${logo}<h1>${esc(c.title || "Reise")}</h1><p>Die Reise wird noch geladen. Bitte kurz warten und erneut öffnen.</p>${backB}`);
  else if (!free.length) gate(`<h1>Wer bist du?</h1><p>In „${esc(c.title || "")}“ gehören alle Personen schon zu einem anderen Konto. Wer die Reisen verwaltet, kann das in Supabase korrigieren.</p>${backB}`);
  else gate(`<h1>Wer bist du?</h1><p>${S.mode === "cloud" ? `Einmal wählen für „${esc(c.title || "")}“, dein Konto merkt es sich.` : "Einmal wählen, dieses iPhone merkt es sich."}</p>
  <div class="who">${free.map(p => `<button type="button" data-who="${esc(p)}"><span class="av" style="background:${col(p)}">${esc(String(persons[p] || p).slice(0, 1))}</span>${esc(persons[p] || p)}</button>`).join("")}</div>${backB}`);
  $("#gHome").onclick = () => openHome("reisen", "");
  app.querySelectorAll("[data-who]").forEach(b => b.onclick = async () => {
    const p = b.dataset.who; haptic();
    try { await claim(id, p); } catch (e) { return toast("Geht gerade nicht: " + errText(e)); }
    if (!dev.get("me", "")) dev.set("me", p);
    themeForMe(); cont();
  });
}
const FIX = "insert into public.members (user_id) select id from auth.users on conflict do nothing;";
function showAccess(a) {
  const out = `<button class="btn t" type="button" id="gOut" style="margin-top:10px">${ic("logout")}Abmelden</button>`;
  const retry = `<button class="btn" type="button" id="gRetry">${ic("refresh")}Erneut prüfen</button>`;
  if (a === "setup") gate(`${logo}<h1>Datenbank einrichten</h1><p>Die Anmeldung hat geklappt, die Datenbank ist aber noch leer. In Supabase im SQL Editor die Datei kanada-2027-setup.sql ausführen, wie in der Anleitung in Teil 2, Schritt 5 beschrieben.</p>${retry}${out}`);
  else if (a === "upgrade") gate(`${logo}<h1>Datenbank-Update nötig</h1><p>Die App ist schon die neue Version „Reisen“, die Datenbank noch nicht. In Supabase im SQL Editor einmal das Update kanada-2027-update-v2.sql ausführen, dann erneut prüfen. Eure Daten bleiben dabei erhalten.</p>${retry}${out}`);
  else if (a === "member") gate(`${logo}<h1>Noch nicht freigeschaltet</h1><p>Dieses Konto ist neu. In Supabase im SQL Editor diese Zeile ausführen, dann erneut prüfen:</p><div class="card code" style="user-select:text;-webkit-user-select:text">${FIX}</div><button class="btn t" type="button" id="gCopy">${ic("copy")}Zeile kopieren</button>${retry}${out}`);
  else gate(`${logo}<h1>Keine Verbindung</h1><p>${esc(S.err || "Die Datenbank ist gerade nicht erreichbar.")}</p>${retry}${out}`);
  const c = $("#gCopy"); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(FIX); toast("Kopiert"); } catch (e) { toast("Bitte die Zeile markieren und kopieren"); } };
  $("#gRetry").onclick = () => enterCloud();
  $("#gOut").onclick = async () => { await logout(true); location.reload(); };
}

/* ---------- Übersicht und Reisen öffnen ---------- */
function ensureShell() {
  if (shellOn) return;
  shell();
  if (!navReady) { initNav(parentOf, render, hashHook, alias); navReady = true; wireGestures(); }
}
function hashHook(h) { const hk = homeKey(h); if (hk) { if (MODE !== "home" || HV !== hk) openHome(hk, ""); return true; } return MODE === "home"; }
/** Übersicht aller Reisen (oder Profil) zeigen */
function openHome(v = "reisen", dir = "fade") {
  ensureShell();
  MODE = "home"; HV = HOME[v] ? v : "reisen";
  setScope("");
  try { sessionStorage.removeItem("k27.trip"); } catch (e) { }
  try { history.replaceState(null, "", "#" + HV); } catch (e) { }
  render(dir);
}
/** Eine Reise öffnen, optional direkt auf einer Seite (z. B. #aufgabe/ID aus einer Mitteilung) */
function openTrip(id, route, dir = "push") {
  const t = S.trips.find(x => x.id === id && !x.deleted);
  if (!t) { openHome("reisen", ""); return toast("Diese Reise gibt es auf diesem Konto nicht mehr"); }
  setScope(tripScope(id));
  if (!t.person) return whoGate(id, () => openTrip(id, route, ""));
  ensureShell();
  MODE = "trip"; lastKey = "";
  UI.pv = UI.sv = UI.mv = undefined;
  resetNav(route && !homeKey(route) ? route : "#start");
  try { sessionStorage.setItem("k27.trip", id); } catch (e) { }
  setFx(trip().cur);
  render(dir);
  refreshRate(); refreshWeather();
  setTimeout(() => { try { relMigrate(); } catch (e) { logErr("fristen", e); } }, 1500);
}
H.open = id => openTrip(id);
H.home = () => openHome("reisen", "pop");

/* ---------- Start ---------- */
let syncOn = false, liveOn = false;
function startApp() {
  themeForMe();
  ensureShell();
  if (!liveOn) {
    liveOn = true;
    setInterval(() => { if (document.visibilityState === "visible" && MODE === "trip") tickFlap(); }, 4000);
    let day = todayISO();
    setInterval(() => { if (document.visibilityState !== "visible") return; if (MODE === "trip") tickClocks(); if (todayISO() !== day) { day = todayISO(); schedule(); } }, 20000);
  }
  // Start immer mit der Übersicht (Antwort 4). Ausnahmen: Tipp auf eine Mitteilung, Neuladen nach einem Update.
  const dl = deepLink();
  if (dl && S.trips.some(t => t.id === dl.trip && !t.deleted)) openTrip(dl.trip, dl.route, "");
  else openHome("reisen", "");
  pushCheck().then(() => { if (MODE === "home" && HV === "profil") schedule(); });
}
function deepLink() {
  const q = new URLSearchParams(location.search), t = q.get("t");
  if (t) { try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { } return { trip: t, route: location.hash }; }
  let r = null;
  try { const x = JSON.parse(sessionStorage.getItem("k27.reload") || "null"); sessionStorage.removeItem("k27.reload"); if (x && x.trip) r = x; } catch (e) { }
  return r;
}
function beginSync() {
  if (syncOn) return; syncOn = true;
  startSync();
  pushRefresh();
  autoCache();
}
async function enterCloud() {
  // Erster Start nach dem Umstieg ohne Internet: Daten der ersten Reise sind schon auf dem Gerät
  if (!S.trips.length && !navigator.onLine && cfgIn(tripScope(FIRST), "trip").title) {
    S.trips = [{ id: FIRST, person: dev.get("me", ""), deleted: false, mine: true, people: [] }];
    S.person = S.person || dev.get("me", "");
  }
  if (S.trips.length) {
    startApp(); beginSync();
    const a = await checkAccess();
    if (a === "member" || a === "setup" || a === "upgrade") showAccess(a);
    else if (a === "ok") dev.set("me", S.person || dev.get("me", ""));
    return;
  }
  showBusy("Daten werden geladen …");
  const a = await checkAccess();
  if (a !== "ok") return showAccess(a);
  dev.set("me", S.person || dev.get("me", ""));
  await syncNow();
  startApp(); beginSync();
}
async function enterDemo() {
  S.mode = "demo";
  const s = tripScope(FIRST);
  if (!S.trips.length) {
    try { const r = await fetch("demo-seed.json", { cache: "no-store" }); if (r.ok) seedIfEmpty(await r.json(), s); } catch (e) { /* leer starten */ }
    const c = cfgIn(s, "trip");
    S.role = "admin"; S.name = S.name || "Vorschau";
    S.trips = [{ id: FIRST, person: "", deleted: false, mine: true, people: Object.entries(c.persons || { N: "N", A: "A" }).map(([k, v]) => ({ uid: "", person: k, name: v, role: "admin" })) }];
    /* Ein erfundenes Gast-Konto, damit man „Person hinzufügen“ ausprobieren kann */
    S.people = [{ uid: "demo-gast", name: "Sam", role: "guest" }];
    saveMeta();
  }
  startApp();
}
/* Alle Anhänge automatisch auf dieses Gerät laden (Antwort 7A) */
let acT = null, acRun = false;
function autoCache() {
  if (S.mode !== "cloud") return;
  clearTimeout(acT);
  acT = setTimeout(async () => { if (acRun || !navigator.onLine) return; acRun = true; try { await cacheAllFiles(); } catch (e) { } acRun = false; }, 5000);
}

onChange(src => {
  if (src === "auth") { if (S.mode === "cloud" && !S.user) showLogin(); return; }
  if (!shellOn) return;
  if (src === "scope") return;
  if (src === "trips" && MODE === "trip") {
    const t = tripOf();
    if (!t || t.deleted) { openHome("reisen", ""); return toast(t ? "Diese Reise wurde gelöscht" : "Du bist bei dieser Reise nicht mehr dabei"); }
  }
  if (src === "status") { const r = $("#navR"); if (r) r.innerHTML = navRight(MODE === "home" ? HV : parse(cur())[0]); return; }
  if (src === "remote" && MODE === "trip") { try { relMigrate(); } catch (e) { } }
  if (src === "remote") { autoCache(); if (dataSig() === sig) { const r = $("#navR"); if (r) r.innerHTML = navRight(MODE === "home" ? HV : parse(cur())[0]); return; } }
  schedule();
});

/* ---------- Service Worker: offline und Aktualisierungen ---------- */
function updBanner(w) {
  if (document.querySelector(".upd")) return;
  const d = document.createElement("div"); d.className = "upd";
  d.innerHTML = `<button class="gbtn acc" type="button">${ic("refresh", "s")}Neue Version laden</button>`;
  d.querySelector("button").onclick = () => { d.remove(); w.postMessage({ type: "skip" }); };
  document.body.appendChild(d);
}
/** Beim Neuladen nach einem Update in der geöffneten Reise bleiben */
function markReload() { try { if (MODE === "trip" && tripOf()) sessionStorage.setItem("k27.reload", JSON.stringify({ trip: tripOf().id, route: cur() })); } catch (e) { } }
function registerSW() {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) return;
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || reloaded) return; reloaded = true; markReload(); location.reload(); });
  navigator.serviceWorker.addEventListener("message", e => {
    const d = e.data; if (!d || d.type !== "go" || !shellOn) return;
    if (d.trip && (MODE !== "trip" || !tripOf() || tripOf().id !== d.trip)) openTrip(d.trip, d.url, "");
    else if (MODE === "trip") go(d.url);
  });
  navigator.serviceWorker.register("sw.js").then(reg => {
    if (reg.waiting && had) reg.waiting.postMessage({ type: "skip" }); // beim Öffnen gleich die neue Version nehmen
    reg.addEventListener("updatefound", () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) updBanner(w); });
    });
    const check = () => reg.update().catch(() => { });
    setInterval(check, 30 * 60e3);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  }).catch(() => { });
}

/* ---------- Los ---------- */
async function boot() {
  const demo = new URLSearchParams(location.search).has("demo");
  if (demo) useNamespace("k27demo");
  loadLocal();
  themeForMe();
  registerSW();
  if (demo) return enterDemo();
  if (!CONF.url || !CONF.key) return showNotConfigured();
  if (!window.supabase) return gate(`${logo}<h1>${APP}</h1><p>Die App konnte nicht vollständig laden. Bitte mit Internet erneut öffnen.</p>`);
  try { await initCloud(CONF.url, CONF.key); } catch (e) { S.err = errText(e); }
  if (!S.user) return showLogin();
  return enterCloud();
}
boot();
