/* Reisen · Bedienelemente: Bögen, Kontextmenü, Wischen, Hinweise, Betrachter */
import { esc, ic, haptic } from "./core.js";

/* ---------- Hinweis unten ---------- */
let toastT = null;
export function toast(text, opt = {}) {
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const d = document.createElement("div");
  d.className = "toast"; d.setAttribute("role", "status");
  d.innerHTML = `<span>${esc(text)}</span>${opt.undo ? `<button type="button">Rückgängig</button>` : ""}`;
  document.body.appendChild(d);
  if (opt.undo) d.querySelector("button").onclick = () => { opt.undo(); d.remove(); };
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("in")));
  clearTimeout(toastT);
  toastT = setTimeout(() => { d.classList.remove("in"); setTimeout(() => d.remove(), 450); }, opt.undo ? 4200 : 2300);
  return false;
}

/* ---------- Bogen (Sheet) mit Wisch-zum-Schließen ---------- */
let current = null;
export function sheetOpen() { return !!current; }
export function closeSheet(force) {
  const c = current; if (!c) return;
  if (!force && c.onClose && c.onClose() === false) return;
  current = null;
  /* Offene Datumsauswahl gehört zum Fenster: mit schließen (z. B. Zurück-Wischen, Mitteilung öffnet eine andere Seite) */
  document.querySelectorAll(".dpop, .dp-scrim").forEach(e => e.remove());
  const ae = document.activeElement; if (ae && c.el.contains(ae) && ae.blur) ae.blur();
  c.el.classList.remove("in"); c.scrim.classList.remove("in");
  window.visualViewport && window.visualViewport.removeEventListener("resize", c.vv);
  setTimeout(() => { c.el.remove(); c.scrim.remove(); }, 420);
  document.dispatchEvent(new CustomEvent("k27:sheetclosed"));
}
/**
 * opt: {title, body (html), save: fn(root) → false bleibt offen, saveIcon, onOpen(root), onClose, wide}
 */
export function sheet(opt) {
  if (current) closeSheet(true);
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const el = document.createElement("section"); el.className = "sheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = `<div class="grab"></div><header class="sh-h"><button class="gbtn ic" data-sh="x" aria-label="Schließen">${ic("x")}</button><h2>${esc(opt.title || "")}</h2>${opt.save ? `<button class="gbtn ic acc" data-sh="ok" aria-label="Sichern">${ic(opt.saveIcon || "check")}</button>` : `<span style="width:44px"></span>`}</header><div class="sh-b">${opt.body || ""}</div>`;
  document.body.append(scrim, el);
  const c = { el, scrim, onClose: opt.onClose };
  current = c;
  requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add("in"); scrim.classList.add("in"); }));
  scrim.onclick = () => closeSheet();
  el.querySelector('[data-sh="x"]').onclick = () => closeSheet();
  const ok = el.querySelector('[data-sh="ok"]');
  if (ok) ok.onclick = async () => { const r = await opt.save(el.querySelector(".sh-b")); if (r !== false) { haptic(); closeSheet(true); } };
  // Tastatur: Bogen über der Tastatur halten
  c.vv = () => { const vv = window.visualViewport; if (!vv) return; const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); el.style.bottom = kb + "px"; el.style.maxHeight = `calc(${vv.height}px - 12px)`; };
  window.visualViewport && window.visualViewport.addEventListener("resize", c.vv);
  // Wischen nach unten am Kopf schließt
  dragClose(el, el.querySelector(".sh-h"), el.querySelector(".grab"));
  if (opt.onOpen) opt.onOpen(el.querySelector(".sh-b"), el);
  const af = el.querySelector("[autofocus]");
  if (af && opt.focus !== false) setTimeout(() => af.focus(), 380);
  return el;
}
function dragClose(el, ...handles) {
  // m1: Blatt folgt dem Finger, nach oben gummiartig gebremst; schnelles Wischen oder weites Ziehen schließt, sonst federt es zurück
  let y0 = null, dy = 0, t0 = 0, vy = 0, ly = 0, lt = 0;
  const start = e => { y0 = ly = e.touches[0].clientY; dy = 0; vy = 0; t0 = lt = performance.now(); el.style.transition = "none"; };
  const move = e => {
    if (y0 == null) return;
    const y = e.touches[0].clientY, now = performance.now(), raw = y - y0;
    if (now > lt) { vy = (y - ly) / (now - lt); ly = y; lt = now; }
    dy = raw >= 0 ? raw : -Math.sqrt(-raw) * 2.2; el.style.transform = `translateY(${dy}px)`; e.preventDefault();
  };
  const end = () => {
    if (y0 == null) return; y0 = null;
    const flick = vy > 0.55 && dy > 24;
    el.style.transition = "transform .42s cubic-bezier(.2,1.25,.35,1)"; el.style.transform = "";
    setTimeout(() => { el.style.transition = ""; }, 430);
    if (dy > 110 || flick) closeSheet();
  };
  handles.forEach(h => { if (!h) return; h.addEventListener("touchstart", start, { passive: true }); h.addEventListener("touchmove", move, { passive: false }); h.addEventListener("touchend", end); });
}
/** Werte aus einem Bogen lesen */
export const fv = (root, n) => { const e = root.querySelector(`[name="${n}"]`); return e ? (e.type === "checkbox" ? e.checked : e.value.trim()) : ""; };

/* ---------- Auswahlliste von unten (Bestätigen) ---------- */
export function actionSheet(title, items) {
  return new Promise(res => {
    const body = `${title ? `<p class="muted sm" style="text-align:center;margin:0 0 12px">${esc(title)}</p>` : ""}<div class="list">${items.map((it, i) => `<button class="cell plain" data-i="${i}" style="justify-content:center;width:100%;${it.danger ? "color:var(--red);" : ""}font-weight:600">${esc(it.label)}</button>`).join("")}</div>`;
    const el = sheet({ title: "", body, onClose: () => { res(null); } });
    el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { const it = items[+b.dataset.i]; closeSheet(true); res(it.value ?? true); });
  });
}
export function confirmDel(what) { return actionSheet(what, [{ label: "Löschen", danger: true, value: true }]); }

/* ---------- Kontextmenü (langes Drücken) ---------- */
export function contextMenu(row, items) {
  haptic();
  const r = row.getBoundingClientRect();
  const scrim = document.createElement("div"); scrim.className = "cm-scrim";
  const lift = row.cloneNode(true); lift.classList.add("cm-lift");
  Object.assign(lift.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: 0 });
  const m = document.createElement("div"); m.className = "cm"; m.setAttribute("role", "menu");
  m.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.danger ? "d" : ""}" role="menuitem"><span>${esc(it.label)}</span>${ic(it.icon || "right")}</button>`).join("");
  document.body.append(scrim, lift, m);
  const mh = items.length * 50 + 4, vh = window.innerHeight;
  let top = r.bottom + 10, origin = "top";
  if (top + mh > vh - 100) { top = Math.max(60, r.top - mh - 10); origin = "bottom"; }
  const left = Math.min(Math.max(12, r.left + 8), window.innerWidth - 252);
  Object.assign(m.style, { top: top + "px", left: left + "px", transformOrigin: origin + " left" });
  requestAnimationFrame(() => { scrim.classList.add("in"); m.classList.add("in"); lift.style.transform = "scale(1.03)"; });
  const close = () => { scrim.classList.remove("in"); m.classList.remove("in"); lift.style.transform = ""; setTimeout(() => { scrim.remove(); m.remove(); lift.remove(); }, 260); };
  scrim.onclick = close;
  m.querySelectorAll("button").forEach(b => b.onclick = () => { close(); setTimeout(() => items[+b.dataset.i].act(), 120); });
}

/* ---------- Gesten: Wischen zum Abhaken, langes Drücken, Rand-Wischen zurück ---------- */
export function gestures(opts) {
  let st = null, openRow = null, swallow = false;
  const TH = () => Math.min(120, window.innerWidth * 0.32);
  /* Wischen nach links: ab OPEN bleibt „Löschen“ offen stehen, ab TD wird sofort gelöscht (wie in iOS) */
  const OPEN = 92, TD = () => Math.min(200, window.innerWidth * 0.5);
  const shut = (r, now) => { if (!r) return; r.style.transition = now ? "none" : "transform .3s cubic-bezier(.32,.72,0,1)"; r.style.transform = ""; r.classList.remove("open", "arm"); setTimeout(() => { r.classList.remove("dlg"); r.style.transition = ""; }, now ? 0 : 320); if (openRow === r) openRow = null; };
  const kill = r => { r.style.transition = "transform .22s ease-in"; r.style.transform = "translateX(-100%)"; if (openRow === r) openRow = null; haptic(); setTimeout(() => opts.del(r), 200); };
  /* Ist ein „Löschen“ offen, schließt der nächste Tipp es; ein Tipp auf das Rote löscht */
  document.addEventListener("click", e => {
    if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); return; }
    if (!openRow) return;
    if (!openRow.isConnected) { openRow = null; return; }
    const r = openRow, b = r.getBoundingClientRect(), hit = r.contains(e.target) && e.clientX > b.right;
    e.preventDefault(); e.stopPropagation();
    if (hit) kill(r); else shut(r);
  }, true);
  document.addEventListener("touchstart", e => {
    swallow = false;
    if (openRow && openRow.isConnected && !openRow.contains(e.target)) { shut(openRow); swallow = true; }
    if (e.touches.length !== 1) { st = null; return; }
    const t = e.touches[0];
    const row = e.target.closest("[data-sw],[data-lp]");
    st = { x: t.clientX, y: t.clientY, row, mode: null, lp: null, dx: 0 };
    if (t.clientX < 22 && opts.canBack() && !e.target.closest(".wm")) st.edge = true;
    if (row && row.dataset.lp && !e.target.closest("input,textarea,select,button.ck")) {
      st.lp = setTimeout(() => { if (!st || st.mode) return; st.mode = "lp"; st.fired = true; opts.longPress(row); }, 480);
    }
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (!st) return;
    const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (!st.mode) {
      if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
      clearTimeout(st.lp);
      if (st.edge && dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.3) st.mode = "back";
      else if (st.row && st.row.dataset.sw && dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.4 && !st.row.classList.contains("open")) { st.mode = "sw"; st.wrap = st.row.parentElement.classList.contains("swr") ? st.row.parentElement : null; }
      else if (st.row && opts.canDel && opts.canDel(st.row) && Math.abs(dx) > Math.abs(dy) * 1.4 && (dx < 0 || st.row.classList.contains("open"))) { st.mode = "dl"; st.base = st.row.classList.contains("open") ? -OPEN : 0; st.row.classList.add("dlg"); }
      else { st.mode = "scroll"; return; }
    }
    if (st.mode === "dl") {
      e.preventDefault();
      const a = Math.max(0, -(st.base + dx)), T = TD(), d = a > T ? T + (a - T) * 0.6 : a;
      st.dx = a; st.row.style.transition = "none"; st.row.style.transform = `translateX(${-d}px)`;
      const arm = a > T; if (arm !== st.armed) { st.armed = arm; st.row.classList.toggle("arm", arm); if (arm) haptic(); }
      return;
    }
    if (st.mode === "sw") {
      e.preventDefault();
      st.dx = Math.max(0, dx);
      const d = st.dx > TH() ? TH() + (st.dx - TH()) * 0.35 : st.dx;
      st.row.style.transition = "none"; st.row.style.transform = `translateX(${d}px)`;
      if (st.wrap) { const bg = st.wrap.querySelector(".swbg"); if (bg) bg.style.opacity = Math.min(1, st.dx / 50); const arm = st.dx > TH(); if (arm !== st.armed) { st.armed = arm; st.wrap.classList.toggle("arm", arm); if (arm) haptic(); } }
    } else if (st.mode === "back") {
      e.preventDefault();
      st.dx = Math.max(0, dx);
      const v = opts.view(); v.style.transition = "none"; v.style.transform = `translateX(${st.dx}px)`; v.style.opacity = String(1 - st.dx / window.innerWidth * 0.4);
    }
  }, { passive: false });
  document.addEventListener("touchend", e => {
    if (!st) return;
    clearTimeout(st.lp);
    const s = st; st = null;
    if (s.fired) { e.preventDefault(); return; }
    if (s.mode === "dl") {
      const row = s.row;
      if (s.armed) kill(row);
      else if (s.dx > OPEN * 0.6) { if (openRow && openRow !== row) shut(openRow); row.style.transition = "transform .3s cubic-bezier(.32,.72,0,1)"; row.style.transform = `translateX(${-OPEN}px)`; row.classList.add("open"); openRow = row; }
      else shut(row);
      return;
    }
    if (s.mode === "sw") {
      const row = s.row;
      row.style.transition = "transform .3s cubic-bezier(.32,.72,0,1)";
      if (s.armed) { row.style.transform = "translateX(0)"; setTimeout(() => opts.swipe(row), 120); }
      else row.style.transform = "";
      if (s.wrap) { s.wrap.classList.remove("arm"); const bg = s.wrap.querySelector(".swbg"); if (bg) { bg.style.transition = "opacity .3s"; bg.style.opacity = 0; } }
      setTimeout(() => { row.style.transition = ""; row.style.transform = ""; }, 320);
    } else if (s.mode === "back") {
      const v = opts.view();
      v.style.transition = "transform .3s cubic-bezier(.32,.72,0,1),opacity .3s";
      if (s.dx > window.innerWidth * 0.3) { v.style.transform = `translateX(${window.innerWidth}px)`; setTimeout(() => { v.style.transition = ""; v.style.transform = ""; v.style.opacity = ""; opts.back(true); }, 260); }
      else { v.style.transform = ""; v.style.opacity = ""; setTimeout(() => { v.style.transition = ""; }, 320); }
    }
  });
  document.addEventListener("touchcancel", () => { if (st) { clearTimeout(st.lp); if (st.mode === "dl") shut(st.row); } st = null; });
  document.addEventListener("contextmenu", e => { const row = e.target.closest("[data-lp]"); if (row) { e.preventDefault(); opts.longPress(row); } });
  /* Neu gezeichnete Ansicht: offene Zeile vergessen */
  return { reset: () => { openRow = null; } };
}

/* ---------- FLIP: abgehakte Zeilen gleiten ans Ende ---------- */
export function flip(root, update) {
  const before = new Map();
  root.querySelectorAll("[data-k]").forEach(el => before.set(el.dataset.k, el.getBoundingClientRect().top));
  update();
  root.querySelectorAll("[data-k]").forEach(el => {
    const t0 = before.get(el.dataset.k); if (t0 == null) return;
    const d = t0 - el.getBoundingClientRect().top;
    if (Math.abs(d) > 2 && el.animate) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.32,.72,0,1)" });
  });
}

/* ---------- Betrachter für Bilder ---------- */
export function viewImage(url, name, onShare) {
  const v = document.createElement("div"); v.className = "viewer";
  v.innerHTML = `<div class="vh"><button class="gbtn ic" aria-label="Schließen">${ic("x")}</button><span class="sm" style="align-self:center;max-width:60vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff">${esc(name || "")}</span><button class="gbtn ic" aria-label="Teilen">${ic("share")}</button></div><div class="vb"><img alt=""></div>`;
  v.querySelector("img").src = url;
  document.body.appendChild(v);
  requestAnimationFrame(() => v.classList.add("in"));
  const [x, sh] = v.querySelectorAll(".vh .gbtn");
  x.onclick = () => { v.classList.remove("in"); setTimeout(() => v.remove(), 260); };
  sh.onclick = () => onShare && onShare();
}

/* ---------- D17: kleine Feier (Packliste komplett, alles ausgeglichen, alle Aufgaben erledigt) ----------
   Dezent: ein kurzer Konfetti-Bogen von unten, gut eine Sekunde, nimmt nichts weg und blockiert keine Tipps.
   Bei „Bewegung reduzieren“ nur die Meldung und ein Tipp-Feedback. */
let celeBusy = false;
export function celebrate(msg) {
  if (celeBusy) return; celeBusy = true; setTimeout(() => { celeBusy = false; }, 1500);
  haptic();
  if (msg) toast(msg);
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !document.body.animate) return;
  const box = document.createElement("div"); box.className = "cele"; box.setAttribute("aria-hidden", "true");
  const C = ["var(--acc)", "#FF9F0A", "#30D158", "#0A84FF", "#FF375F", "#FFD60A"], N = 26, W = window.innerWidth, H = window.innerHeight;
  for (let i = 0; i < N; i++) {
    const p = document.createElement("i"), a = (-90 + (Math.random() - .5) * 110) * Math.PI / 180, v = H * (.38 + Math.random() * .3);
    p.style.background = C[i % C.length];
    if (i % 3 === 0) p.style.borderRadius = "50%";
    box.appendChild(p);
    const dx = Math.cos(a) * v * .7, dy = Math.sin(a) * v, r = (Math.random() - .5) * 720;
    p.animate([
      { transform: "translate(0,0) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * .8}px,${dy}px) rotate(${r / 2}deg)`, opacity: 1, offset: .55 },
      { transform: `translate(${dx}px,${dy + H * .22}px) rotate(${r}deg)`, opacity: 0 }
    ], { duration: 1000 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" });
  }
  box.style.left = W / 2 + "px";
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1600);
}

/* ---------- D10: eigener Kalender für alle Datumsfelder ----------
   Jedes input[type=date] bleibt im Formular (value ISO, input/change wie bisher), wird aber unsichtbar.
   Davor steht ein Knopf im gleichen Aussehen mit „31.01.2027“; Tippen öffnet den Kalender von unten.
   Wird value per Skript gesetzt, zieht die Anzeige mit (eigener value-Setter). Gilt auch in Fenstern. */
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const WDS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const p2 = n => String(n).padStart(2, "0");
const isoOf = (y, m, d) => y + "-" + p2(m + 1) + "-" + p2(d);
export const dmy = iso => /^\d{4}-\d\d-\d\d$/.test(iso || "") ? iso.slice(8, 10) + "." + iso.slice(5, 7) + "." + iso.slice(0, 4) : "";
const todayIso = () => { const d = new Date(); return isoOf(d.getFullYear(), d.getMonth(), d.getDate()); };
const VDESC = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
function dpLabel(inp) {
  const b = inp._dpBtn; if (!b) return;
  const v = VDESC.get.call(inp);
  b.querySelector("span").textContent = v ? dmy(v) : (inp.getAttribute("placeholder") || "Datum wählen");
  b.classList.toggle("dpk-e", !v); // nicht „empty“: das ist die Klasse für leere Bereiche
}
function upgradeDate(inp) {
  if (inp._dpBtn || inp.dataset.native != null) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = (inp.className || "i") + " dpk"; b.setAttribute("aria-haspopup", "dialog");
  b.innerHTML = `<span></span>${ic("cal", "s")}`;
  const lab = inp.closest("label"); if (lab && lab.querySelector("span")) b.setAttribute("aria-label", lab.querySelector("span").textContent + ": Datum wählen");
  if (inp.disabled) b.disabled = true;
  inp._dpBtn = b; inp.classList.add("dp-in"); inp.tabIndex = -1; inp.setAttribute("aria-hidden", "true");
  inp.after(b);
  Object.defineProperty(inp, "value", { configurable: true, get() { return VDESC.get.call(this); }, set(v) { VDESC.set.call(this, v); dpLabel(this); } });
  inp.addEventListener("input", () => dpLabel(inp)); inp.addEventListener("change", () => dpLabel(inp));
  b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); openCal(inp); });
  dpLabel(inp);
}
function setDate(inp, v) {
  inp.value = v;
  inp.dispatchEvent(new Event("input", { bubbles: true }));
  inp.dispatchEvent(new Event("change", { bubbles: true }));
}
function openCal(inp) {
  haptic();
  const min = inp.min || "", max = inp.max || "", cur = VDESC.get.call(inp), t = todayIso();
  let base = cur || (min && t < min ? min : max && t > max ? max : t), y = +base.slice(0, 4), m = +base.slice(5, 7) - 1, yearMode = false;
  const scrim = document.createElement("div"); scrim.className = "dp-scrim";
  const pop = document.createElement("div"); pop.className = "dpop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Datum wählen");
  document.body.append(scrim, pop);
  const ok = d => (!min || d >= min) && (!max || d <= max);
  function draw() {
    let g = "";
    if (yearMode) {
      const y0 = y - 5;
      g = `<div class="dp-yrs">${Array.from({ length: 12 }, (_, i) => y0 + i).map(Y => `<button type="button" data-y="${Y}" class="${Y === y ? "on" : ""}">${Y}</button>`).join("")}</div>`;
    } else {
      const first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
      g = `<div class="dp-wd">${WDS.map(w => `<span>${w}</span>`).join("")}</div><div class="dp-g">${"<span></span>".repeat(first)}${Array.from({ length: n }, (_, i) => { const d = isoOf(y, m, i + 1); return `<button type="button" data-d="${d}" class="${d === cur ? "on" : ""}${d === t ? " td" : ""}"${ok(d) ? "" : " disabled"} aria-label="${i + 1}. ${MONTHS[m]} ${y}">${i + 1}</button>`; }).join("")}</div>`;
    }
    pop.innerHTML = `<div class="dp-h"><button type="button" class="dp-t" data-dp="yr" aria-label="Jahr wählen">${yearMode ? `${y - 5} – ${y + 6}` : `${MONTHS[m]} ${y}`} ${ic("down", "s" + (yearMode ? " dp-up" : ""))}</button><span class="sp"></span><button type="button" class="gbtn ic" data-dp="prev" aria-label="${yearMode ? "Frühere Jahre" : "Voriger Monat"}">${ic("left")}</button><button type="button" class="gbtn ic dp-nx" data-dp="next" aria-label="${yearMode ? "Spätere Jahre" : "Nächster Monat"}">${ic("left")}</button></div>${g}
    <div class="dp-f">${inp.required ? "" : `<button type="button" class="lnk" data-dp="clr">Löschen</button>`}<span class="sp"></span>${ok(t) ? `<button type="button" class="lnk" data-dp="today">Heute</button>` : ""}</div>`;
  }
  const close = () => { pop.classList.remove("in"); scrim.classList.remove("in"); setTimeout(() => { pop.remove(); scrim.remove(); }, 260); document.removeEventListener("keydown", key, true); try { inp._dpBtn && inp._dpBtn.focus({ preventScroll: true }); } catch (e) { } };
  const key = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", key, true);
  scrim.addEventListener("click", close);
  pop.addEventListener("click", e => {
    e.stopPropagation();
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    if (b.dataset.d) { setDate(inp, b.dataset.d); haptic(); return close(); }
    if (b.dataset.y) { y = +b.dataset.y; yearMode = false; return draw(); }
    const a = b.dataset.dp;
    if (a === "yr") { yearMode = !yearMode; return draw(); }
    if (a === "prev" || a === "next") { const s = a === "next" ? 1 : -1; if (yearMode) y += 12 * s; else { m += s; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } } return draw(); }
    if (a === "today") { setDate(inp, t); return close(); }
    if (a === "clr") { setDate(inp, ""); return close(); }
  });
  // Wischen links/rechts blättert
  let sx = null;
  pop.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
  pop.addEventListener("touchend", e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50 && !yearMode) { m += dx < 0 ? 1 : -1; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); } });
  draw();
  requestAnimationFrame(() => { pop.classList.add("in"); scrim.classList.add("in"); const f = pop.querySelector(".dp-g .on, .dp-g .td") || pop.querySelector(".dp-g button"); if (f) f.focus({ preventScroll: true }); });
}
function scanDates(root) { (root.querySelectorAll ? root.querySelectorAll('input[type="date"]') : []).forEach(upgradeDate); if (root.matches && root.matches('input[type="date"]')) upgradeDate(root); }
if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
  const start = () => { scanDates(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scanDates(n); }))).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
}
