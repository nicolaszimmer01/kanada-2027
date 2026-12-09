/* Start: Begrüßung, Klappzahl-Countdown, Ringe, Kacheln, Heute, Rückblick */
import { esc, ic, fD, fDs, nf, eur, cad, todayISO, dd, wd, tzTime, pdt, wmo, haptic, FX, lookGet, rel, btc } from "../core.js";
import { cfg, setCfg, S } from "../store.js";
import { trip, ME, NAME, PERS, persWith, phase, taskStats, packStats, docStats, money, rate, lucken, stats, dayEvents, exps, expE, paidBy, days, jetlagStep, main, offsetH, tasks, sortTasks, forMe } from "../model.js";
import { A, UI, head } from "./common.js";
import { BT } from "../core.js";

export const TILES = { luecken: "Offene Lücken", wetter: "Wetter", stat: "Statistik", budget: "Budget", kurs: "Wechselkurs", uhren: "Uhren" };
export function tileOrder() { const o = (main().tiles || []).filter(k => TILES[k]); Object.keys(TILES).forEach(k => { if (!o.includes(k)) o.push(k); }); return o; }

function greet() { const h = new Date().getHours(); return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend"; }

/* ---------- Klappzahl ---------- */
function cdParts() { let ms = pdt(trip().depart) - Date.now(); if (!(ms > 0)) ms = 0; const m = Math.floor(ms / 6e4); return [Math.floor(m / 1440), Math.floor(m % 1440 / 60), m % 60]; }
function digits() { const [d, h, m] = cdParts(); return { d: String(d).padStart(3, "0"), h: String(h).padStart(2, "0"), m: String(m).padStart(2, "0") }; }
const half = c => `<div class="h t"><span>${c}</span></div><div class="h b"><span>${c}</span></div>`;
function flapHTML() {
  const v = digits();
  const u = (k, l) => `<div class="fu"><div class="fd">${v[k].split("").map((c, i) => `<div class="fc" data-k="${k}${i}" data-v="${c}">${half(c)}</div>`).join("")}</div><div class="fl">${l}</div></div>`;
  return `<div class="flap" role="timer" aria-label="${+v.d} Tage, ${+v.h} Stunden, ${+v.m} Minuten bis zum Abflug">${u("d", "Tage")}${u("h", "Std.")}${u("m", "Min.")}</div>`;
}
export function tickFlap() {
  const v = digits();
  document.querySelectorAll(".fc[data-k]").forEach(el => {
    const k = el.dataset.k, c = v[k[0]][+k[1]], old = el.dataset.v;
    if (c === old) return;
    el.dataset.v = c;
    el.innerHTML = `<div class="h t"><span>${c}</span></div><div class="h b"><span>${old}</span></div><div class="ft"><span>${old}</span></div><div class="fb"><span>${c}</span></div>`;
    setTimeout(() => { if (el.dataset.v === c) el.innerHTML = half(c); }, 700);
  });
}

/* ---------- Countdown im Apple-Stil (Schlicht) ---------- */
const MONL = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
/** „11.–26. September“ bzw. „28. September – 3. Oktober“ */
function longSpan(a, b) {
  const m = s => MONL[+s.slice(5, 7) - 1], d = s => +s.slice(8, 10);
  return a.slice(0, 7) === b.slice(0, 7) ? `${d(a)}.–${d(b)}. ${m(b)}` : `${d(a)}. ${m(a)} – ${d(b)}. ${m(b)}`;
}
function countCard() {
  const t = trip(), [d, hh, mm] = cdParts();
  const [n, u] = d >= 1 ? [d, d === 1 ? "Tag" : "Tage"] : [hh, `Std. ${mm} Min.`];
  return `<div class="card cdc" role="timer"><span class="cd-l">Noch bis zum Abflug</span><div class="cd-n"><span class="rnum">${n}</span><span class="cd-u">${u}</span></div><p class="cd-s">${ic("plane", "s")}${wd(t.d0)} ${fDs(t.d0)}${t.departLabel ? " · " + esc(t.departLabel) : ""}</p></div>`;
}
/** Die nächsten offenen Aufgaben (für mich oder alle) */
function nextUp() {
  const open = sortTasks(tasks().filter(x => !x.done && forMe(x))).slice(0, 4);
  if (!open.length) return "";
  return `<div class="sec">Als Nächstes</div><div class="list">${open.map(x => { const [s, c] = rel(x.due); return `<a class="cell" href="#aufgabe/${esc(x.id)}" style="color:inherit"><span class="sq" style="--c:#FF9500">${ic("checklist")}</span><span class="sp">${esc(x.t)}${s ? `<br><span class="xs ${c === "r" ? "red" : c === "w" ? "warn" : "muted"}">${esc(s)}</span>` : ""}</span>${ic("right", "s chev")}</a>`; }).join("")}</div>`;
}

/* ---------- Ringe ---------- */
function rings(vals) {
  const R = [54, 40.5, 27], cols = ["var(--r1)", "var(--r2)", "var(--r3)"];
  let s = `<svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true" style="transform:rotate(-90deg)">`;
  vals.forEach((v, i) => {
    const r = R[i], c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, v));
    s += `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${cols[i]}" stroke-opacity=".18" stroke-width="11.5"/>`;
    s += `<circle class="rg" cx="66" cy="66" r="${r}" fill="none" stroke="${cols[i]}" stroke-width="11.5" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - p) + (p >= 1 ? 0 : 0)}"/>`;
  });
  return s + "</svg>";
}

/* ---------- Kacheln ---------- */
function clocks() {
  const t = trip(), now = new Date();
  const f = tz => new Intl.DateTimeFormat("de-AT", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(now);
  const g = tz => new Intl.DateTimeFormat("de-AT", { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit" }).format(now);
  return `<div><span class="sm muted">${esc(t.homeLabel)}</span><b>${f(t.homeTz)}</b><span class="xs muted">${g(t.homeTz)}</span></div><div><span class="sm muted">${esc(t.awayLabel)}</span><b>${f(t.awayTz)}</b><span class="xs muted">${g(t.awayTz)} · ${offTxt(offsetH(t))}</span></div>`;
}
const offTxt = o => o === 0 ? "gleiche Zeit" : (o > 0 ? "−" : "+") + String(Math.abs(o)).replace(".", ",") + " Std.";
export function tickClocks() { const c = document.getElementById("clk"); if (c) c.innerHTML = clocks(); }
function wxStrip(from) {
  const W = (cfg("weather").days) || {};
  const ks = Object.keys(W).filter(d => d >= from).sort().slice(0, 7);
  if (!ks.length) return "";
  return `<div class="wx">${ks.map(d => { const w = W[d], [i, txt] = wmo(w.code); return `<div title="${esc(txt)}"><span class="muted">${d === todayISO() ? "Heute" : wd(d) + " " + fDs(d)}</span>${ic(i)}<b>${Math.round(w.max)}°</b><span class="muted">${Math.round(w.min)}°</span></div>`; }).join("")}</div><p class="xs muted" style="margin-top:8px">${esc(W[ks[0]].place || "")} · Open-Meteo</p>`;
}
function tile(k) {
  const mo = money(), t = trip();
  if (k === "luecken") {
    const L = lucken();
    if (!L.length) return `<div class="row">${ic("check", "okc")}<span>Alles gebucht und bezahlt.</span></div>`;
    return L.slice(0, 6).map(l => `<a class="gap" href="${l.h}"><span class="dot${l.r ? " r" : ""}"></span><span class="sp">${esc(l.t)}${l.s ? `<br><span class="sm muted">${esc(l.s)}</span>` : ""}</span>${ic("right", "s faint")}</a>`).join("") + (L.length > 6 ? `<p class="sm muted" style="margin-top:6px">und ${L.length - 6} weitere</p>` : "");
  }
  if (k === "wetter") return wxStrip(todayISO()) || `<p class="sm muted">Ab ${fD(t.weatherFrom)} steht hier täglich das Wetter für euren Übernachtungsort.</p>`;
  if (k === "stat") { const s = stats(); return `<div class="minis" style="margin-top:0"><div><b>${s.days}</b><span>Reisetage</span></div><div><b>${s.booked}/${s.nights}</b><span>Nächte gebucht</span></div><div><b>${s.car}</b><span>Mietwagen-Tage</span></div></div>`; }
  if (k === "budget") return `<a href="#geld" style="color:inherit"><div class="sum2"><span class="big">${eur(mo.plan)}</span><small>${cad(mo.plan * rate())}</small></div><p class="sm muted" style="margin-top:4px">eingeplant · davon bezahlt ${eur(mo.paid)}</p>${mo.budget ? `<div class="track" style="margin-top:12px"><i class="p" style="width:${Math.min(100, mo.plan / mo.budget * 100)}%"></i><i class="b" style="width:${Math.min(100, mo.paid / mo.budget * 100)}%"></i></div><p class="sm muted" style="margin-top:6px">${mo.rest >= 0 ? "noch " + eur(mo.rest) + " frei" : eur(-mo.rest) + " über dem Budget"} von ${eur(mo.budget)}</p>` : `<p class="sm" style="margin-top:8px;color:var(--acc)">Gesamtbudget festlegen</p>`}</a>`;
  if (k === "kurs") { const r = cfg("rate"); return `<a href="#kurs" style="color:inherit"><div class="sum2"><span class="big">${nf(rate(), 4)}</span><small>${esc(FX.sym)} für 1 €</small></div><p class="sm muted" style="margin-top:4px">${r.date ? "EZB-Referenzkurs vom " + fD(r.date) : "Startwert, wird beim nächsten Öffnen mit Internet aktualisiert"}</p></a>`; }
  if (k === "uhren") return `<div class="clocks" id="clk">${clocks()}</div>`;
  return "";
}

/* ---------- Heute (während der Reise) ---------- */
function todayCard() {
  const d = todayISO(), { ev, night, isNight } = dayEvents(d);
  const ex = exps().filter(x => x.date === d), sum = ex.reduce((a, x) => a + expE(x), 0);
  const W = ((cfg("weather").days) || {})[d];
  return `<div class="card"><h3>Heute, ${wd(d)} ${fD(d)}${W ? `<span class="row sm" style="color:var(--ink)">${ic(wmo(W.code)[0], "s")}${Math.round(W.max)}° / ${Math.round(W.min)}°</span>` : ""}</h3>
  ${ev.length ? ev.map(e => `<a class="ev" style="--c:${btc(e.b.ty)};color:inherit" href="#buchung/${e.b.id}"><span class="tm">${e.tm || ""}</span><span class="tx">${esc(e.t)}${e.sub ? `<small>${esc(e.sub)}</small>` : ""}</span></a>`).join("") : `<p class="sm muted">Keine Buchungen heute.</p>`}
  ${isNight ? `<div class="night${night ? "" : " open"}">${ic("bed", "s")}${night ? esc(night.t) : "Übernachtung noch offen"}</div>` : ""}
  ${ex.length ? `<a class="night" href="#geld">${ic("wallet", "s")}${ex.length} Ausgabe${ex.length > 1 ? "n" : ""} · ${eur(sum)}</a>` : ""}</div>`;
}
function review() {
  const mo = money(), pb = paidBy(), per = {};
  days().forEach(d => per[d] = 0);
  exps().forEach(x => { if (per[x.date] != null) per[x.date] += expE(x); });
  const mx = Math.max(1, ...Object.values(per));
  const cats = Object.keys(mo.byCat).filter(c => mo.byCat[c].b).sort((a, b) => mo.byCat[b].b - mo.byCat[a].b);
  return `<div class="card"><h3>Rückblick</h3><div class="sum2"><span class="big">${eur(mo.paid)}</span><small>${cad(mo.paid * rate())}</small></div>
  <div class="minis">${persWith(Object.keys(pb)).filter(p => PERS().includes(p) || pb[p]).map(p => `<div><b>${eur(pb[p] || 0)}</b><span>${esc(NAME(p))}</span></div>`).join("")}<div><b>${eur(mo.paid / days().length)}</b><span>pro Tag</span></div></div>
  <h3 style="margin-top:16px">Ausgaben pro Tag</h3><div style="display:flex;align-items:flex-end;gap:3px;height:74px">${days().map(d => `<div title="${fDs(d)} ${eur(per[d])}" style="flex:1;background:var(--acc);border-radius:4px 4px 2px 2px;height:${Math.max(3, per[d] / mx * 100)}%;opacity:${per[d] ? 1 : .25}"></div>`).join("")}</div>
  <div class="row xs muted" style="justify-content:space-between;margin-top:4px"><span>${fDs(trip().d0)}</span><span>${fDs(trip().d1)}</span></div>
  <div class="bars">${cats.map(c => `<div class="br"><div class="bl"><span>${esc(c)}</span><b>${eur(mo.byCat[c].b)}</b></div><div class="track"><i class="b" style="width:${mo.byCat[c].b / mo.paid * 100}%"></i></div></div>`).join("")}</div></div>`;
}

export function vStart() {
  const t = trip(), ph = phase(), me = ME();
  const [td, tt] = taskStats(), [pd, pt] = packStats(), [dd2, dt] = docStats();
  const sch = lookGet().style !== "farbig";
  let h = sch ? head(t.title, `${longSpan(t.d0, t.d1)} · ${days().length} Tage${PERS().length ? " · " + esc(PERS().map(NAME).join(", ")) : ""}`) : `${head(t.title)}<p class="hello">${greet()}, ${esc(NAME(me) || "ihr zwei")}</p>`;
  if (ph === "vor") h += sch ? countCard() : `<div class="card" style="padding:20px 10px 16px">${flapHTML()}<p class="cd-sub">bis zum Abflug am ${fD(t.d0)}${t.departLabel ? ", " + esc(t.departLabel) : ""}</p></div>`;
  else if (ph === "reise") h += `<div class="card"><span class="muted sm">Reisetag</span><div class="big" style="font-size:48px">${dd(t.d0, todayISO()) + 1} <span class="muted" style="font-size:22px">von ${days().length}</span></div></div>` + todayCard();
  else h += review();
  const js = jetlagStep();
  if (js) h += `<a class="card row" href="#abflug" style="color:inherit">${ic("moon", "l")}<span class="sp"><b>Jetlag-Plan heute</b><br><span class="sm muted">${js} Std. später schlafen gehen und aufstehen</span></span>${ic("right", "s faint")}</a>`;
  h += `<div class="card rings">${rings([tt ? td / tt : 0, pt ? pd / pt : 0, dt ? dd2 / dt : 0])}<div class="leg">
   <a href="#aufgaben" style="color:inherit"><div><i style="background:var(--r1)"></i><span class="sp">Aufgaben</span><b>${td}/${tt}</b></div></a>
   <a href="#packliste" style="color:inherit"><div><i style="background:var(--r2)"></i><span class="sp">Packliste</span><b>${pt ? Math.round(pd / pt * 100) : 0} %</b></div></a>
   <a href="#dokumente" style="color:inherit"><div><i style="background:var(--r3)"></i><span class="sp">Dokumente</span><b>${dd2}/${dt}</b></div></a></div></div>`;
  if (ph !== "nach") h += nextUp();
  const hid = new Set(main().hidden || []), ord = tileOrder();
  h += `<div class="sec">Überblick <button data-a="tedit">${UI.edit ? "Fertig" : "Anpassen"}</button></div>`;
  ord.forEach((k, i) => {
    if (hid.has(k) && !UI.edit) return;
    h += `<div class="card tile${hid.has(k) ? " off" : ""}"><h3>${TILES[k]}${UI.edit ? `<span class="ed"><button class="gbtn ic" data-a="tmove" data-k="${k}" data-d="-1" aria-label="Nach oben"${i === 0 ? " disabled" : ""}>${ic("up", "s")}</button><button class="gbtn ic" data-a="tmove" data-k="${k}" data-d="1" aria-label="Nach unten"${i === ord.length - 1 ? " disabled" : ""}>${ic("down", "s")}</button><button class="gbtn ic" data-a="thide" data-k="${k}" aria-label="${hid.has(k) ? "Einblenden" : "Ausblenden"}">${ic(hid.has(k) ? "eyeoff" : "eye", "s")}</button></span>` : ""}</h3>${UI.edit && hid.has(k) ? `<p class="sm muted">Ausgeblendet</p>` : tile(k)}</div>`;
  });
  return { title: t.title, html: h, after: el => requestAnimationFrame(() => el.querySelectorAll(".rg").forEach(c => c.style.strokeDashoffset = c.dataset.off)) };
}

A.tedit = () => { UI.edit = !UI.edit; };
A.tmove = el => { const o = tileOrder(), k = el.dataset.k, i = o.indexOf(k), j = i + (+el.dataset.d); if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; setCfg("main", { tiles: o }); haptic(); };
A.thide = el => { const h = new Set(main().hidden || []), k = el.dataset.k; h.has(k) ? h.delete(k) : h.add(k); setCfg("main", { hidden: [...h] }); };
export { S };
