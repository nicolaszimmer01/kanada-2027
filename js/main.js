/* Kanada 2027 · Start der App: Anmeldung, Navigation, Ereignisse, Aktualisierung */
import { ic, esc, dev, applyTheme, THEMES, todayISO, haptic, parseAmt } from "./core.js";
import { S, loadLocal, seedIfEmpty, onChange, initCloud, login, logout, checkAccess, syncNow, startSync, setPerson, patch, get, cacheAllFiles, errText, useNamespace } from "./store.js";
import { NAME, ME } from "./model.js";
import { toast, sheet, closeSheet, sheetOpen, gestures, contextMenu } from "./ui.js";
import { initNav, go, goTab, back, canBack, cur, NAV } from "./nav.js";
import { refreshRate, refreshWeather } from "./live.js";
import { A, UI, saveUI, toggleClosed, hydrateThumbs, onUpload } from "./views/common.js";
import { vStart, tickFlap, tickClocks } from "./views/start.js";
import { vTasks, vTask, newTask, taskMenu } from "./views/tasks.js";
import { vMoney, expSheet, expMenu, liveTip } from "./views/money.js";
import { vPack, vShop, packSheet, packMenu, shopMenu, shopAdd } from "./views/pack.js";
import { vTrip, vBook, bookSheet, placeMenu } from "./views/trip.js";
import { vMore, vAbl, vInfo, vDocs, vNotf, vMemo, vRate, vSet, vSearch, sosMenu, memoMenu, memoAdd, liveConv } from "./views/more.js";
import { pushCheck, pushRefresh } from "./push.js";

const $ = s => document.querySelector(s);
const app = document.getElementById("app");
const CONF = window.K27_CONFIG || {};

/* ---------- Routen ---------- */
const ROUTES = {
  start: { v: vStart }, aufgaben: { v: vTasks }, geld: { v: vMoney }, packliste: { v: vPack }, mehr: { v: vMore },
  aufgabe: { v: vTask, p: "#aufgaben" }, reise: { v: vTrip, p: "#mehr" }, buchung: { v: vBook, p: "#reise" },
  abflug: { v: vAbl, p: "#mehr" }, infos: { v: vInfo, p: "#mehr" }, dokumente: { v: vDocs, p: "#mehr" },
  notfall: { v: vNotf, p: "#mehr" }, einkauf: { v: vShop, p: "#mehr" }, merk: { v: vMemo, p: "#mehr" },
  kurs: { v: vRate, p: "#mehr" }, einstellungen: { v: vSet, p: "#mehr" }, suche: { v: vSearch, p: "#mehr" }
};
const parse = h => { const [k, ...r] = String(h || "").replace(/^#/, "").split("/"); return [ROUTES[k] ? k : "start", decodeURIComponent(r.join("/"))]; };
const parentOf = h => { const k = String(h || "").replace(/^#/, "").split("/")[0]; return ROUTES[k] ? ROUTES[k].p || "" : ""; };
const TABDEF = [["#start", "house", "Start"], ["#aufgaben", "checklist", "Aufgaben"], ["#geld", "wallet", "Geld"], ["#packliste", "suitcase", "Packen"], ["#mehr", "more", "Mehr"]];

/* ---------- Gerüst und Zeichnen ---------- */
let shellOn = false, navReady = false, curView = null, lastKey = "", deferred = false, sig = "";
function shell() {
  app.innerHTML = `<header class="nav" id="nav"><div class="nav-in"><div class="nav-l" id="navL"></div><div class="nav-t" id="navT" aria-hidden="true"></div><div class="nav-r" id="navR"></div></div></header>
  <main class="view" id="view"></main>
  <nav class="tabs" aria-label="Bereiche"><div class="tabs-in"><div class="tabbar" id="tabbar" role="tablist"><span class="lens" id="lens"></span>${TABDEF.map(([h, i, l]) => `<a href="${h}" data-tab="${h}" role="tab">${ic(i)}<span>${l}</span></a>`).join("")}</div><button class="fab" id="fab" aria-label="Neu">${ic("plus")}</button></div></nav>`;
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
  if (k === "start") { const me = ME(); h += `<a class="gbtn ic" href="#einstellungen" aria-label="Einstellungen" style="font-weight:750">${me ? esc((NAME(me) || me).slice(0, 1)) : ic("gear", "s")}</a>`; }
  return h;
}
function setTab() {
  const bar = $("#tabbar"); if (!bar) return;
  let on = null;
  bar.querySelectorAll("[data-tab]").forEach(a => { const x = a.dataset.tab === NAV.tab; a.classList.toggle("on", x); a.setAttribute("aria-selected", x); if (x) on = a; });
  const l = $("#lens"); if (on && l) { l.style.left = on.offsetLeft + "px"; l.style.width = on.offsetWidth + "px"; }
}
function render(dir) {
  if (!shellOn) return;
  const h = cur(), [k, id] = parse(h), R = ROUTES[k], el = $("#view");
  const ae = document.activeElement;
  if (!dir && h === lastKey && ae && el.contains(ae) && ae.matches("input:not([type=checkbox]):not([type=file]),textarea,select")) { deferred = true; return; }
  deferred = false; sig = dataSig();
  let v;
  try { v = R.v(id); } catch (e) { console.error(e); v = { title: "Hoppla", html: `<div class="empty">${ic("info")}Diese Seite konnte nicht angezeigt werden.<br><span class="xs">${esc(e.message)}</span></div>` }; }
  curView = v;
  const same = h === lastKey, y = window.scrollY;
  let html = v.html || "";
  const ob = offbar();
  if (ob) html = /<\/h1>/.test(html) ? html.replace(/<\/h1>/, "</h1>" + ob) : ob + html;
  el.innerHTML = html;
  $("#navT").textContent = v.title || "";
  $("#navL").innerHTML = canBack() ? `<button class="gbtn ic" id="backBtn" aria-label="Zurück">${ic("left")}</button>` : "";
  $("#navR").innerHTML = navRight(k);
  $("#nav").classList.toggle("always", !el.querySelector(".lt"));
  $("#fab").classList.toggle("hide", !v.fab);
  setTab();
  if (!same) {
    lastKey = h;
    el.classList.remove("anim-push", "anim-pop", "anim-fade");
    if (dir) { void el.offsetWidth; el.classList.add("anim-" + dir); }
    window.scrollTo(0, dir === "pop" || dir === "fade" ? NAV.scroll[h] || 0 : 0);
  } else window.scrollTo(0, y);
  onScroll();
  if (v.after) { try { v.after(el); } catch (e) { console.error(e); } }
  hydrateThumbs(el);
  document.title = (k === "start" ? "" : (v.title || "") + " · ") + "Kanada 2027";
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
function newMenu() {
  const items = [["task", "checklist", "Aufgabe"], ["exp", "wallet", "Ausgabe"], ["book", "plane", "Buchung"], ["pack", "suitcase", "Packstück"], ["shop", "cart", "Einkauf"], ["memo", "doc", "Notiz"]];
  const el = sheet({ title: "Neu", body: `<div class="catg" style="grid-template-columns:repeat(3,1fr);margin-top:0">${items.map(([k, i, l]) => `<button type="button" data-new="${k}">${ic(i, "l")}<span>${l}</span></button>`).join("")}</div>` });
  el.querySelectorAll("[data-new]").forEach(b => b.onclick = () => { const k = b.dataset.new; haptic(); closeSheet(true); setTimeout(() => NEW[k](), 240); });
}
function fabTap() { const f = curView && curView.fab; haptic(); if (typeof f === "function") f(); else if (f === "menu") newMenu(); }

/* ---------- Ereignisse ---------- */
function setMe(p) {
  if (!p) return;
  dev.set("me", p);
  if (S.mode === "cloud") setPerson(p);
  themeForMe(); haptic(); schedule();
}
A.syncinfo = () => toast(S.status === "offline" ? "Offline. Änderungen werden abgeglichen, sobald wieder Netz da ist." : "Abgleich gestört: " + (S.err || "unbekannt"));
async function runAction(el, e) {
  const n = el.dataset.a;
  if (n === "seg") { const k = el.dataset.k, v = el.dataset.v; if (k === "me") return setMe(v); UI[k] = v; saveUI(); haptic(); return schedule(); }
  if (n === "gtog") { toggleClosed(el.dataset.g); return schedule(); }
  const f = A[n]; if (!f) return;
  try { await f(el, el.dataset.id, e); } catch (err) { console.error(err); toast("Das hat nicht geklappt"); }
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
  if (g) { e.preventDefault(); return go(g.dataset.go); }
  const l = t.closest('a[href^="#"]');
  if (l && !l.closest(".leaflet-container")) { e.preventDefault(); if (sheetOpen()) closeSheet(true); return go(l.getAttribute("href")); }
});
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
document.addEventListener("focusin", e => { if (e.target.matches && e.target.matches("input:not([type=checkbox]):not([type=file]):not([type=radio]),textarea")) document.body.classList.add("kb"); });
document.addEventListener("focusout", () => setTimeout(() => {
  const a = document.activeElement;
  if (!a || !a.matches("input,textarea,select")) { document.body.classList.remove("kb"); if (deferred) schedule(); }
}, 80));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { flushFields(); return; }
  if (!shellOn) return;
  refreshRate(); refreshWeather(); schedule();
});
window.addEventListener("pagehide", flushFields);
window.addEventListener("online", () => schedule());
window.addEventListener("offline", () => schedule());

/* Langes Drücken und Wischen */
const editDel = (edit, del) => row => contextMenu(row, [{ label: "Bearbeiten", icon: "pencil", act: () => A[edit](row, row.dataset.id) }, { label: "Löschen", icon: "trash", danger: true, act: () => A[del](row, row.dataset.id) }]);
const LP = { task: taskMenu, pack: packMenu, exp: expMenu, shop: shopMenu, place: placeMenu, sos: sosMenu, memo: memoMenu, abl: editDel("abledit", "abldel"), doc: editDel("docedit", "docdel") };
let gestOn = false;
function wireGestures() {
  if (gestOn) return; gestOn = true;
  gestures({
    canBack: () => shellOn && canBack() && !sheetOpen(),
    view: () => $("#view"),
    back: () => back(true),
    swipe: row => { const f = A[row.dataset.sw]; if (f) { f(row, row.dataset.id); schedule(); } },
    longPress: row => { const f = LP[row.dataset.lp]; if (f) f(row); }
  });
}

/* ---------- Anmeldung und Personenwahl ---------- */
const logo = `<img class="logo" src="icons/icon-192.png" alt="">`;
function gate(html) { shellOn = false; closeSheet(true); app.innerHTML = `<div class="gate">${html}</div>`; window.scrollTo(0, 0); }
function themeForMe() { const me = ME(); let t = dev.get("theme", null); if (!THEMES[t]) t = me === "A" ? "beere" : "wald"; applyTheme(t); }
function showBusy(t) { gate(`${logo}<h1>Kanada 2027</h1><p>${esc(t)}</p>`); }
function showNotConfigured() {
  gate(`${logo}<h1>Kanada 2027</h1><p>Die App ist bereit. Die Datenbank wird gerade verbunden, danach meldet ihr euch hier an.</p>`);
}
function showLogin(msg) {
  gate(`${logo}<h1>Kanada 2027</h1><p>Mit deinem Konto anmelden.</p>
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
function whoGate(cont) {
  const col = p => THEMES[p === "A" ? "beere" : "wald"][1][4], init = p => esc((NAME(p) || p).slice(0, 1));
  gate(`<h1>Wer bist du?</h1><p>${S.mode === "cloud" ? "Einmal wählen, dein Konto merkt es sich." : "Einmal wählen, dieses iPhone merkt es sich."}</p>
  <div class="who">${["N", "A"].map(p => `<button type="button" data-who="${p}"><span class="av" style="background:${col(p)}">${init(p)}</span>${esc(NAME(p))}</button>`).join("")}</div>`);
  app.querySelectorAll("[data-who]").forEach(b => b.onclick = () => {
    const p = b.dataset.who; haptic(); dev.set("me", p); UI.pv = p; UI.sv = p; UI.mv = p; saveUI();
    if (S.mode === "cloud") setPerson(p);
    themeForMe(); cont();
  });
}
const FIX = "insert into public.members (user_id) select id from auth.users on conflict do nothing;";
function showAccess(a) {
  const out = `<button class="btn t" type="button" id="gOut" style="margin-top:10px">${ic("logout")}Abmelden</button>`;
  const retry = `<button class="btn" type="button" id="gRetry">${ic("refresh")}Erneut prüfen</button>`;
  if (a === "setup") gate(`${logo}<h1>Datenbank einrichten</h1><p>Die Anmeldung hat geklappt, die Datenbank ist aber noch leer. In Supabase im SQL Editor die Datei kanada-2027-setup.sql ausführen, wie in der Anleitung in Teil 2, Schritt 5 beschrieben.</p>${retry}${out}`);
  else if (a === "member") gate(`${logo}<h1>Noch nicht freigeschaltet</h1><p>Dieses Konto wurde nach dem SQL-Skript angelegt. In Supabase im SQL Editor diese Zeile ausführen, dann erneut prüfen:</p><div class="card code" style="user-select:text;-webkit-user-select:text">${FIX}</div><button class="btn t" type="button" id="gCopy">${ic("copy")}Zeile kopieren</button>${retry}${out}`);
  else gate(`${logo}<h1>Keine Verbindung</h1><p>${esc(S.err || "Die Datenbank ist gerade nicht erreichbar.")}</p>${retry}${out}`);
  const c = $("#gCopy"); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(FIX); toast("Kopiert"); } catch (e) { toast("Bitte die Zeile markieren und kopieren"); } };
  $("#gRetry").onclick = () => enterCloud();
  $("#gOut").onclick = async () => { await logout(true); location.reload(); };
}

/* ---------- Start ---------- */
let syncOn = false, liveOn = false;
function startApp() {
  themeForMe();
  shell();
  if (!navReady) { initNav(parentOf, render); navReady = true; wireGestures(); }
  render("");
  if (!liveOn) {
    liveOn = true;
    refreshRate(); refreshWeather();
    setInterval(() => { if (document.visibilityState === "visible") tickFlap(); }, 4000);
    let day = todayISO();
    setInterval(() => { if (document.visibilityState !== "visible") return; tickClocks(); if (todayISO() !== day) { day = todayISO(); schedule(); } }, 20000);
  }
  pushCheck().then(() => { if (parse(cur())[0] === "einstellungen") schedule(); });
}
function beginSync() {
  if (syncOn) return; syncOn = true;
  startSync();
  pushRefresh();
  autoCache();
}
function applyPerson() {
  if (S.person && S.person !== ME()) { dev.set("me", S.person); themeForMe(); schedule(); }
  else if (!S.person && ME()) setPerson(ME());
}
async function enterCloud() {
  if (S.items.size) {
    if (!ME()) return whoGate(enterCloud);
    startApp(); beginSync();
    const a = await checkAccess();
    if (a === "ok") applyPerson();
    else if (a === "member" || a === "setup") showAccess(a);
    return;
  }
  showBusy("Daten werden geladen …");
  const a = await checkAccess();
  if (a !== "ok") return showAccess(a);
  await syncNow();
  if (!S.items.size) return showAccess(S.status === "online" ? "setup" : "error");
  applyPerson();
  if (!ME()) return whoGate(enterCloud);
  startApp(); beginSync();
}
async function enterDemo() {
  S.mode = "demo";
  if (!S.items.size) { try { const r = await fetch("demo-seed.json", { cache: "no-store" }); if (r.ok) seedIfEmpty(await r.json()); } catch (e) { /* leer starten */ } }
  if (!ME()) return whoGate(enterDemo);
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
  if (src === "status") { const r = $("#navR"); if (r) r.innerHTML = navRight(parse(cur())[0]); return; }
  if (src === "remote") { autoCache(); if (dataSig() === sig) { const r = $("#navR"); if (r) r.innerHTML = navRight(parse(cur())[0]); return; } }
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
function registerSW() {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) return;
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had || reloaded) return; reloaded = true; location.reload(); });
  navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.type === "go" && shellOn) go(e.data.url); });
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
  if (!window.supabase) return gate(`${logo}<h1>Kanada 2027</h1><p>Die App konnte nicht vollständig laden. Bitte mit Internet erneut öffnen.</p>`);
  try { await initCloud(CONF.url, CONF.key); } catch (e) { S.err = errText(e); }
  if (!S.user) return showLogin();
  return enterCloud();
}
boot();
