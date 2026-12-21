/* Weltkarte (ab 2.6.0): bereiste, laufende und geplante Länder aller Reisen.
   Zoomen (zwei Finger, Mausrad, Knöpfe), verschieben, Land antippen: Sprechblase mit den Reisen dort
   (ab 4 Reisen ein Blatt von unten), jede Reise lässt sich öffnen. Unter der Karte dieselben Länder als Liste.
   Die feine Karte (worldmap-fein.js) wird erst hier geladen. */
import { esc, ic, fD, todayISO, dd, plural, haptic, nf } from "../core.js";
import { S } from "../store.js";
import { landName, tripLands } from "../lands.js";
import { A, head, emptyState } from "./common.js";
import { sheet, closeSheet } from "../ui.js";
import { tripInfo, landStates } from "./home.js";
import { lookOf, canNewTrip, openNewTrip } from "./newtrip.js";

const WORLD = 195; // Staaten der Welt (UN-Mitglieder und zwei Beobachter)
const ST = { u: "gerade unterwegs", b: "bereist", p: "geplant" };
const ORD = { u: 0, p: 1, b: 2 };
let M = null, loading = null, failed = false;
/* Ausschnitt in Kartenpunkten (x, y, Breite) und gewähltes Land; bleiben beim Neuzeichnen erhalten */
const V = { x: 0, y: 0, w: 0, sel: "", init: false };
const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

/** Reisen je Land und Stand je Land */
function data() {
  const d = todayISO();
  const list = S.trips.filter(t => !t.deleted).map(tripInfo).filter(x => !x.loading && x.d0);
  const by = {};
  list.forEach(x => { const s = x.d0 > d ? "p" : x.d1 && x.d1 < d ? "b" : "u"; tripLands(x.c).forEach(c => (by[c] = by[c] || []).push(Object.assign({ s }, x))); });
  // Reihenfolge (9A): unterwegs, dann geplante (nächste zuerst), dann vergangene (neueste zuerst)
  Object.values(by).forEach(a => a.sort((p, q) => ORD[p.s] - ORD[q.s] || (p.s === "b" ? q.d0.localeCompare(p.d0) : p.d0.localeCompare(q.d0))));
  return { list, by, st: landStates(list) };
}
function relTxt(x) {
  const d = todayISO();
  if (x.s === "u") return "gerade unterwegs";
  if (x.s === "p") { const n = dd(d, x.d0); return n === 1 ? "morgen" : "in " + nf(n, 0) + " Tagen"; }
  const m = Math.round(dd(x.d1, d) / 30.4);
  return m < 1 ? "gerade zurück" : m < 12 ? "vor " + plural(m, "Monat", "Monaten") : "vor " + plural(Math.round(m / 12), "Jahr", "Jahren");
}
const tripRow = x => {
  const L = lookOf(x.c);
  return `<button type="button" class="cell wmt" data-a="topen" data-id="${esc(x.id)}" data-lp="trip"><span class="sq" style="--c:${L.col || "var(--acc)"}">${ic(L.icn)}</span><span class="sp"><b>${esc(x.title || "Reise")}</b><span class="xs muted">${esc(fD(x.d0))} – ${esc(fD(x.d1))} · ${esc(relTxt(x))}</span></span>${ic("right", "s chev")}</button>`;
};
const noTrip = c => `<p class="sm muted wmb-none">Noch keine Reise nach ${esc(landName(c))}.</p>${canNewTrip() ? `<button type="button" class="btn t wmb-new" data-a="wmnew" data-id="${esc(c)}">${ic("plus")}Reise hierhin anlegen</button>` : ""}`;

/* ---------- Seite ---------- */
export function vWorld() {
  const { list, by, st } = data();
  const been = Object.keys(st).filter(c => st[c] !== "p"), plan = Object.keys(st).filter(c => st[c] === "p");
  const pc = Math.round(been.length / WORLD * 100);
  let h = head("Weltkarte", been.length ? `${plural(been.length, "Land", "Länder")} bereist · ${pc < 1 && been.length ? "unter 1" : pc} % der Welt${plan.length ? " · " + plan.length + " geplant" : ""}` : plan.length ? plural(plan.length, "Land", "Länder") + " geplant" : "Tippe ein Land an");
  h += `<div class="wmw" id="wmw"><div class="wm" id="wm" role="img" aria-label="Weltkarte zum Zoomen und Antippen. Alle Länder stehen auch in der Liste unter der Karte.">${M ? "" : `<div class="wm-load">${failed ? `${ic("cloudoff")}<span>Die Karte konnte nicht geladen werden. Die Liste unten funktioniert trotzdem.</span><button type="button" class="btn t" data-a="wmretry">Nochmal versuchen</button>` : `${ic("globe")}<span>Karte wird geladen …</span>`}</div>`}</div>
  <div class="wmz"><button type="button" data-a="wmzoom" data-id="in" aria-label="Hineinzoomen">${ic("plus")}</button><button type="button" data-a="wmzoom" data-id="out" aria-label="Herauszoomen">${ic("minus")}</button><button type="button" data-a="wmzoom" data-id="all" aria-label="Ganze Welt zeigen">${ic("globe")}</button></div>
  <span class="wm-att">Karte: Natural Earth</span><div class="wmb" id="wmb" hidden></div></div>
  <div class="row xs muted wm-lg">${["b", "u", "p"].map(s => `<span class="row"><i class="lg ${s}"></i>${s === "u" ? "unterwegs" : ST[s]}</span>`).join("")}<span class="row"><i class="lg"></i>noch nicht</span></div>`;
  if (!list.length) h += emptyState("globe", "Noch keine Reise", "Sobald es Reisen gibt, färben sich ihre Länder hier ein. Tippe ein Land an, um gleich eine Reise dorthin anzulegen.", "", "");
  for (const s of ["u", "b", "p"]) {
    const cs = Object.keys(st).filter(c => st[c] === s).sort((a, b) => landName(a).localeCompare(landName(b), "de"));
    if (!cs.length) continue;
    h += `<div class="sec">${s === "u" ? "Gerade unterwegs" : s === "b" ? "Bereist" : "Geplant"}</div><div class="list">${cs.map(c => `<button type="button" class="cell" data-a="wmland" data-id="${esc(c)}" style="width:100%;text-align:left"><i class="lg ${s}" aria-hidden="true"></i><span class="sp">${esc(landName(c))}<br><span class="xs muted">${esc(by[c].map(x => x.title).join(", "))}</span></span><span class="v">${by[c].length}</span>${ic("right", "s chev")}</button>`).join("")}</div>`;
  }
  return { title: "Weltkarte", html: h, after: el => { if (M) mount(el); else load(el); } };
}

function load(el) {
  if (loading) return;
  failed = false;
  loading = import("../worldmap-fein.js").then(m => { M = m; }).catch(() => { failed = true; }).finally(() => {
    loading = null;
    const box = document.getElementById("wm"); if (!box || !box.isConnected) return;
    if (M) { box.innerHTML = ""; mount(document.getElementById("view")); }
    else box.innerHTML = `<div class="wm-load">${ic("cloudoff")}<span>Die Karte konnte nicht geladen werden. Die Liste unten funktioniert trotzdem.</span><button type="button" class="btn t" data-a="wmretry">Nochmal versuchen</button></div>`;
  });
}
A.wmretry = () => { failed = false; const b = document.getElementById("wm"); if (b) b.innerHTML = `<div class="wm-load">${ic("globe")}<span>Karte wird geladen …</span></div>`; load(); };

/* ---------- Karte zeichnen und bedienen ---------- */
let D = null; // aktuelle Daten für Antippen
function svgHtml(st) {
  let s = `<svg viewBox="0 0 ${M.W} ${M.H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`;
  for (const [c, d] of Object.entries(M.SHAPES)) s += `<path data-c="${c}" d="${d}"${st[c] ? ` class="${st[c]}"` : ""}/>`;
  // kleine Länder: sichtbarer Punkt und ein größerer, unsichtbarer Tippbereich
  for (const [c, p] of Object.entries(M.CEN)) if (p[2]) s += `<circle class="dot${st[c] ? " " + st[c] : ""}" data-c="${c}" cx="${p[0]}" cy="${p[1]}" r="3"/>`;
  for (const [c, p] of Object.entries(M.CEN)) if (p[2]) s += `<circle class="hit" data-c="${c}" cx="${p[0]}" cy="${p[1]}" r="10"/>`;
  return s + "</svg>";
}
function size() { const b = document.getElementById("wm"); return b ? [b.clientWidth || 1, b.clientHeight || 1] : [1, 1]; }
function whole() { const [cw, ch] = size(), w = M.W, h = w * ch / cw; V.x = 0; V.w = w; V.y = M.H * 0.46 - h / 2; }
function clamp() {
  const [cw, ch] = size();
  V.w = Math.max(M.W / 40, Math.min(M.W * 1.05, V.w));
  const h = V.w * ch / cw, cx = Math.max(0, Math.min(M.W, V.x + V.w / 2)), cy = Math.max(-M.H * 0.3, Math.min(M.H * 1.1, V.y + h / 2));
  V.x = cx - V.w / 2; V.y = cy - h / 2;
}
function apply() {
  const svg = document.querySelector("#wm svg"); if (!svg) return;
  clamp();
  const [cw, ch] = size(), k = V.w / cw;
  svg.setAttribute("viewBox", `${V.x.toFixed(2)} ${V.y.toFixed(2)} ${V.w.toFixed(2)} ${(V.w * ch / cw).toFixed(2)}`);
  // Punkte und Tippbereiche bleiben auf dem Bildschirm gleich groß (Punkt 4 px, Tippbereich 44 px)
  svg.querySelectorAll("circle.dot").forEach(c => c.setAttribute("r", ((c.classList.length > 1 ? 4.5 : 2.5) * k).toFixed(2)));
  svg.querySelectorAll("circle.hit").forEach(c => c.setAttribute("r", (Math.min(22, 8 + 14 * Math.min(1, M.W / V.w / 4)) * k).toFixed(2)));
  place();
}
const toScreen = (x, y) => { const [cw] = size(), k = cw / V.w; return [(x - V.x) * k, (y - V.y) * k]; };

function mount(el) {
  const box = document.getElementById("wm"); if (!box || !M) return;
  D = data();
  box.innerHTML = svgHtml(D.st);
  if (!V.init) { whole(); V.init = true; }
  if (V.sel) { const p = box.querySelectorAll(`[data-c="${V.sel}"]`); p.forEach(x => x.classList.add("sel")); }
  apply();
  if (V.sel) bubble(V.sel, false);
  wire(box);
}

/* Gesten: ein Finger verschiebt, zwei Finger zoomen, kurzes Tippen wählt ein Land */
function wire(box) {
  if (box._w) return; box._w = true;
  const pts = new Map(); let g = null;
  const rel = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener("pointerdown", e => {
    if (!M) return;
    try { box.setPointerCapture(e.pointerId); } catch (x) { }
    pts.set(e.pointerId, rel(e));
    const a = [...pts.values()];
    if (a.length === 1) g = { m: "tap", p0: a[0], v0: [V.x, V.y, V.w], el: e.target };
    else if (a.length === 2) g = { m: "pinch", d0: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, c0: [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], v0: [V.x, V.y, V.w] };
  });
  box.addEventListener("pointermove", e => {
    if (!g || !pts.has(e.pointerId)) return;
    pts.set(e.pointerId, rel(e));
    const a = [...pts.values()], [cw] = size();
    if (g.m !== "pinch" && a.length === 1) {
      const dx = a[0][0] - g.p0[0], dy = a[0][1] - g.p0[1];
      if (g.m === "tap" && Math.hypot(dx, dy) < 6) return;
      g.m = "pan"; box.classList.add("drag");
      const k = g.v0[2] / cw; V.x = g.v0[0] - dx * k; V.y = g.v0[1] - dy * k; apply();
    } else if (g.m === "pinch" && a.length === 2) {
      const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, c = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2];
      const k0 = g.v0[2] / cw, mx = g.v0[0] + g.c0[0] * k0, my = g.v0[1] + g.c0[1] * k0;
      V.w = g.v0[2] * g.d0 / d; clampW(); const k = V.w / cw; V.x = mx - c[0] * k; V.y = my - c[1] * k; apply();
    }
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId); box.classList.remove("drag");
    if (g && g.m === "tap" && !pts.size && e.type === "pointerup") {
      const t = g.el && g.el.closest ? g.el.closest("[data-c]") : null;
      if (t) select(t.dataset.c, false); else unselect();
    }
    if (!pts.size) g = null;
    else if (g && g.m === "pinch") { const a = [...pts.values()]; g = { m: "pan", p0: a[0], v0: [V.x, V.y, V.w] }; }
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  box.addEventListener("wheel", e => { if (!M) return; e.preventDefault(); const [x, y] = rel(e); zoomAt(x, y, Math.exp(e.deltaY * 0.0022)); }, { passive: false });
  box.addEventListener("dblclick", e => { const [x, y] = rel(e); zoomAt(x, y, 0.5); });
}
function clampW() { V.w = Math.max(M.W / 40, Math.min(M.W * 1.05, V.w)); }
function zoomAt(sx, sy, f) {
  const [cw] = size(), k0 = V.w / cw, mx = V.x + sx * k0, my = V.y + sy * k0;
  V.w *= f; clampW(); const k = V.w / cw; V.x = mx - sx * k; V.y = my - sy * k; apply();
}
/* Sanft zu einem Ausschnitt fahren (ohne Bewegung bei „Bewegung reduzieren“) */
let anim = 0;
function flyTo(x, y, w) {
  cancelAnimationFrame(anim);
  if (reduced()) { V.x = x; V.y = y; V.w = w; return apply(); }
  const s = [V.x, V.y, V.w], t0 = performance.now(), T = 380;
  const step = t => { const p = Math.min(1, (t - t0) / T), e = 1 - Math.pow(1 - p, 3); V.x = s[0] + (x - s[0]) * e; V.y = s[1] + (y - s[1]) * e; V.w = s[2] + (w - s[2]) * e; apply(); if (p < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
}
A.wmzoom = (el, id) => {
  if (!M) return; haptic();
  const [cw, ch] = size();
  if (id === "all") { const o = [V.x, V.y, V.w]; whole(); const n = [V.x, V.y, V.w]; V.x = o[0]; V.y = o[1]; V.w = o[2]; return flyTo(...n); }
  const f = id === "in" ? 0.5 : 2, w = Math.max(M.W / 40, Math.min(M.W * 1.05, V.w * f)), cx = V.x + V.w / 2, cy = V.y + V.w * ch / cw / 2;
  flyTo(cx - w / 2, cy - w * ch / cw / 2, w);
};
/** Zu einem Land fahren (aus der Liste) */
function focusLand(c) {
  const b = M.BOX[c], p = M.CEN[c]; if (!p) return;
  const [cw, ch] = size();
  let w = M.W / 12, cx = p[0], cy = p[1];
  if (b) { const bw = b[2] - b[0], bh = b[3] - b[1]; if (bw < M.W * 0.6) { w = Math.max(M.W / 16, bw * 2.4, bh * 2.4 * cw / ch); cx = (b[0] + b[2]) / 2; cy = (b[1] + b[3]) / 2; } else w = M.W * 0.5; }
  w = Math.min(M.W, w);
  // Land etwas unter die Mitte, damit die Sprechblase darüber Platz hat
  flyTo(cx - w / 2, cy - w * ch / cw * 0.62, w);
}

/* ---------- Auswahl und Sprechblase ---------- */
function mark(c) {
  document.querySelectorAll("#wm .sel").forEach(x => x.classList.remove("sel"));
  if (c) document.querySelectorAll(`#wm [data-c="${c}"]`).forEach(x => { x.classList.add("sel"); if (x.tagName === "path") x.parentNode.appendChild(x); });
  // Punkte und Tippbereiche bleiben über den Flächen
  const svg = document.querySelector("#wm svg"); if (svg) svg.querySelectorAll("circle").forEach(x => svg.appendChild(x));
}
function select(c, fly) {
  if (!M || !c) return;
  haptic();
  D = data();
  const trips = D.by[c] || [];
  V.sel = c; mark(c);
  // 7C: ab 4 Reisen ein Blatt von unten statt der Sprechblase
  if (trips.length >= 4) {
    hideBubble();
    sheet({ title: landName(c), body: `<p class="sm muted" style="margin:0 4px 12px">${plural(trips.length, "Reise", "Reisen")} · ${esc(ST[D.st[c]] || "")}</p><div class="list">${trips.map(tripRow).join("")}</div>`, onClose: () => { V.sel = ""; mark(""); } });
    if (fly) focusLand(c);
    return;
  }
  if (fly) focusLand(c);
  bubble(c, true);
  if (!fly) roomAbove();
}
/** Passt die Sprechblase weder über noch unter das Land (z. B. Kanada ganz oben), die Karte sanft nach unten schieben */
function roomAbove() {
  const b = document.getElementById("wmb"), box = document.getElementById("wm"), p = M.CEN[V.sel];
  if (!b || b.hidden || !box || !p) return;
  const [, sy] = toScreen(p[0], p[1]), bh = b.offsetHeight, ch = box.clientHeight, minY = Math.min(8, 72 - box.getBoundingClientRect().top);
  if (sy - bh - 14 >= minY || sy + 14 + bh <= ch - 8) return;
  const want = minY + bh + 14 + 4;
  if (want > ch - 24) return;
  flyTo(V.x, V.y - (want - sy) * V.w / box.clientWidth, V.w);
}
function unselect() { V.sel = ""; mark(""); hideBubble(); }
function hideBubble() { const b = document.getElementById("wmb"); if (b) { b.hidden = true; b.innerHTML = ""; } }
function bubble(c, focus) {
  const b = document.getElementById("wmb"); if (!b || !D) return;
  const trips = D.by[c] || [];
  if (trips.length >= 4) return hideBubble();
  const s = D.st[c];
  b.innerHTML = `<div class="wmb-h"><span class="sp"><b tabindex="-1">${esc(landName(c))}</b>${s ? `<span class="xs muted">${trips.length > 1 ? plural(trips.length, "Reise", "Reisen") + " · " : ""}${esc(ST[s])}</span>` : ""}</span><button type="button" class="gbtn ic" data-a="wmclose" aria-label="Schließen">${ic("x", "s")}</button></div>${trips.length ? `<div class="list">${trips.map(tripRow).join("")}</div>` : noTrip(c)}<i class="wmb-ar" aria-hidden="true"></i>`;
  b.hidden = false; b._t = Date.now();
  // Der Klick, der nach dem Antippen der Karte folgt, darf nicht auf der eben erschienenen Blase landen
  if (!b._g) { b._g = true; b.addEventListener("click", e => { if (Date.now() - b._t < 450) { e.stopPropagation(); e.preventDefault(); } }, true); }
  b.setAttribute("role", "dialog"); b.setAttribute("aria-label", landName(c));
  place();
  if (focus) { const h = b.querySelector("b[tabindex]"); if (h) h.focus({ preventScroll: true }); }
}
/** Sprechblase über das Land setzen (darunter, wenn oben kein Platz ist), seitlich im Kartenfeld halten */
function place() {
  const b = document.getElementById("wmb"), box = document.getElementById("wm");
  if (!b || b.hidden || !V.sel || !M || !box) return;
  const p = M.CEN[V.sel]; if (!p) return;
  const [sx, sy] = toScreen(p[0], p[1]), cw = box.clientWidth, ch = box.clientHeight;
  const bw = b.offsetWidth, bh = b.offsetHeight, gap = 14;
  const x = Math.max(8, Math.min(cw - bw - 60, sx - bw / 2)); // rechts bleiben die Zoom-Knöpfe frei
  // nach oben darf sie über den Titel ragen, aber nicht unter die Navigationsleiste
  const minY = Math.min(8, 72 - box.getBoundingClientRect().top);
  let y = sy - bh - gap, below = false;
  if (y < minY) { y = sy + gap; below = true; }
  if (below && y + bh > ch - 8) { y = Math.max(8, ch - bh - 8); }
  const off = sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20;
  b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  b.classList.toggle("below", below); b.classList.toggle("off", off);
  b.style.setProperty("--ax", Math.max(18, Math.min(bw - 18, sx - x)) + "px");
}
A.wmclose = () => { unselect(); };
A.wmland = (el, c) => {
  const w = document.getElementById("wmw");
  if (w) w.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
  if (M) select(c, true);
};
A.wmnew = (el, c) => { closeSheet(true); openNewTrip(c); };
window.addEventListener("resize", () => { if (M && document.getElementById("wm")) apply(); });
