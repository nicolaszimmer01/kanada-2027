/* Start: Begrüßung, Klappzahl-Countdown, Ringe, Kacheln, Heute, Rückblick */
import { esc, ic, fD, fDs, nf, eur, cad, todayISO, dd, wd, tzTime, pdt, wmo, haptic, FX, isFx, lookGet, rel, btc, dev } from "../core.js";
import { cfg, setCfg, S, changedIn, tripOf } from "../store.js";
import { trip, ME, NAME, PERS, persWith, phase, taskStats, packStats, docStats, money, rate, lucken, stats, dayEvents, exps, expE, paidBy, days, jetlagStep, main, offsetH, tasks, sortTasks, forMe, kmDriven, books } from "../model.js";
import { A, UI, head } from "./common.js";
import { BT } from "../core.js";
import { bpToday, ticket } from "./trip.js";
import { setupCard, welcomeCard, milestoneCard, startAfter } from "./newtrip.js";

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

/* ---------- Fortschritt (D3): drei kleine Ringe, jeder mit seiner Zahl ---------- */
function ring1(v, col) {
  const r = 29, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, v));
  return `<svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="36" cy="36" r="${r}" fill="none" stroke="${col}" stroke-opacity=".2" stroke-width="7.5"/><circle class="rg" cx="36" cy="36" r="${r}" fill="none" stroke="${col}" stroke-width="7.5" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - p)}"/></svg>`;
}
function progCard(td, tt, pd, pt, dd2, dt) {
  const one = (href, lab, a, b, col, pct) => {
    const v = b ? a / b : 0, n = !b ? "–" : pct ? `${Math.round(v * 100)}<small>%</small>` : `${a}<small>/${b}</small>`;
    const sub = !b ? "noch leer" : a >= b ? "fertig" : pct ? `${b - a} fehlen` : `${b - a} offen`;
    return `<a class="pr3" href="${href}" aria-label="${lab}: ${!b ? "noch keine Einträge" : `${a} von ${b} erledigt`}"><span class="pr3r">${ring1(v, col)}<b>${n}</b></span><span class="pr3l">${lab}</span><span class="pr3s${b && a >= b ? " ok" : ""}">${sub}</span></a>`;
  };
  return `<div class="card prog3">${one("#aufgaben", "Aufgaben", td, tt, "var(--r1)")}${one("#packliste", "Packliste", pd, pt, "var(--r2)", true)}${one("#dokumente", "Dokumente", dd2, dt, "var(--r3)")}</div>`;
}


/* ---------- Design 2.3: Widgets, Aktivitätsringe, Neuigkeiten-Zeile, Zeitleiste, nächste Buchung ---------- */
function arc(v, col, r = 17, w = 5) {
  const c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, v)), s = (r + w) * 2;
  return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="${col}" stroke-opacity=".18" stroke-width="${w}"/><circle class="rg" cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - p)}"/></svg>`;
}
function widgets() {
  const t = trip(), d = Math.max(0, dd(todayISO(), t.d0)), mo = money();
  const tv = Math.max(0.04, 1 - d / 365);
  const bv = mo.budget ? mo.plan / mo.budget : 0;
  return `<div class="wg2"><a class="wg" href="#tage" aria-label="Noch ${d} Tage bis zum Abflug, zu den Tagen">${arc(tv, "var(--acc)")}${ic("right", "s wg-c")}<b class="cnt" data-n="${d}">${d}</b><span class="wg-l">${d === 1 ? "Tag" : "Tage"}</span><span class="wg-s">Abflug ${wd(t.d0)}, ${fDs(t.d0)}</span></a>
  <a class="wg" href="#geld" aria-label="Budget, zum Geld">${`<span class="sq" style="--c:#30B05A">${ic("wallet")}</span>`}${ic("right", "s wg-c")}${mo.budget ? `<b><span class="cnt" data-n="${Math.round(bv * 100)}">${Math.round(bv * 100)}</span> %</b><span class="wg-l">Budget</span><span class="wg-s">${esc(eur(mo.plan))} von ${esc(eur(mo.budget))}</span>` : `<b>${esc(eur(mo.plan))}</b><span class="wg-l">eingeplant</span><span class="wg-s">noch kein Budget</span>`}</a></div>`;
}
function rings(td, tt, pd, pt, dd2, dt) {
  const R = [["Aufgaben", td, tt, "var(--r1)", "#aufgaben"], ["Packliste", pd, pt, "var(--r2)", "#packliste"], ["Dokumente", dd2, dt, "var(--r3)", "#dokumente"]];
  const S0 = 132, W = 12;
  const svg = `<svg width="${S0}" height="${S0}" viewBox="0 0 ${S0} ${S0}" aria-hidden="true" style="transform:rotate(-90deg)">${R.map(([, a, b, col], i) => { const r = S0 / 2 - W / 2 - i * (W + 3), c = 2 * Math.PI * r, v = b ? a / b : 0; return `<circle cx="${S0 / 2}" cy="${S0 / 2}" r="${r}" fill="none" stroke="${col}" stroke-opacity=".2" stroke-width="${W}"/><circle class="rg" cx="${S0 / 2}" cy="${S0 / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${W}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c * (1 - Math.min(1, v))}"/>`; }).join("")}</svg>`;
  return `<div class="card rings3">${svg}<div class="rg-l">${R.map(([l, a, b, col, h]) => `<a href="${h}" aria-label="${l}: ${b ? `${a} von ${b} erledigt` : "noch keine Einträge"}"><i style="background:${col}"></i><span>${l}</span><b>${b ? `${a}/${b}` : "–"}</b></a>`).join("")}</div></div>`;
}
function newsLine() {
  const t = tripOf(); if (!t) return "";
  const seen = dev.get("news." + t.id, "");
  if (!seen) { dev.set("news." + t.id, new Date().toISOString()); return ""; }
  const ch = changedIn(S.scope, seen).filter(x => NK[x.kind]).sort((a, b) => b.u.localeCompare(a.u));
  if (!ch.length) return "";
  const x = ch[0], who = newsWho(t), d = NK[x.kind];
  return `<a class="card nwl" href="#neuigkeiten" style="color:inherit"><span class="sq" style="--c:#FF9500">${ic("bell")}</span><span class="sp"><b>${ch.length === 1 ? "1 Neuigkeit" : ch.length + " Neuigkeiten"}</b><br><span class="sm muted">${esc(who(x.b))} · ${esc(d[0])}${x.del ? " gelöscht" : ""} · ${esc(ago(x.u))}</span></span>${ic("right", "s chev")}</a>`;
}
const newsWho = t => uid => { const p = (t.people || []).find(q => q.uid === uid); return p ? p.name || NAME(p.person) : "Jemand"; };
function nextLine() {
  const open = sortTasks(tasks().filter(x => !x.done && forMe(x))).slice(0, 3);
  if (!open.length) return "";
  return `<div class="sec">Als Nächstes</div><div class="card tl">${open.map(x => { const [s, c] = rel(x.due); return `<a class="tl-i" href="#aufgabe/${esc(x.id)}"><i class="${c === "r" ? "r" : c === "w" ? "w" : ""}"></i><span class="sp">${s ? `<em class="${c === "r" ? "red" : c === "w" ? "warn" : "muted"}">${esc(s)}</em>` : ""}<b>${esc(x.t)}</b>${x.note ? `<span class="sm muted">${esc(String(x.note).slice(0, 60))}</span>` : ""}</span>${ic("right", "s chev")}</a>`; }).join("")}</div>`;
}
function nextBook() {
  const now = todayISO(), b = books().filter(x => !x.ph && x.start && x.start.slice(0, 10) >= now).sort((a, c) => a.start.localeCompare(c.start))[0];
  return b ? `<div class="sec">Nächste Buchung</div>${ticket(b)}` : "";
}
/** Zahlen zählen hoch (m5), außer bei reduzierter Bewegung */
export function countUp(el) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  el.querySelectorAll(".cnt[data-n]").forEach(c => {
    const n = +c.dataset.n; if (!(n > 0)) return;
    const t0 = performance.now(), T = 700, k = "cnt:" + (c.closest("[href],[data-id]")?.getAttribute("href") || c.closest("[data-id]")?.dataset.id || "");
    if (countUp.done.has(k)) return; countUp.done.add(k);
    const step = t => { const p = Math.min(1, (t - t0) / T), e = 1 - Math.pow(1 - p, 3); c.textContent = Math.round(n * e); if (p < 1) requestAnimationFrame(step); };
    c.textContent = "0"; requestAnimationFrame(step);
  });
}
countUp.done = new Set();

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
    return L.slice(0, 6).map(l => `<a class="gap" href="${esc(l.h)}"><span class="dot${l.r ? " r" : ""}"></span><span class="sp">${esc(l.t)}${l.s ? `<br><span class="sm muted">${esc(l.s)}</span>` : ""}</span>${ic("right", "s faint")}</a>`).join("") + (L.length > 6 ? `<p class="sm muted" style="margin-top:6px">und ${L.length - 6} weitere</p>` : "");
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
/* ---------- Rückblick nach der Reise (F12): Ausgaben gegen Budget, Kilometer, Nächte ---------- */
function review() {
  const mo = money(), pb = paidBy(), per = {}, s = stats(), km = kmDriven(), tot = mo.plan;
  days().forEach(d => per[d] = 0);
  exps().forEach(x => { if (per[x.date] != null) per[x.date] += expE(x); });
  const mx = Math.max(1, ...Object.values(per)), anyDay = Object.values(per).some(v => v > 0);
  const cats = Object.keys(mo.byCat).filter(c => mo.byCat[c].p).sort((a, b) => mo.byCat[b].p - mo.byCat[a].p);
  const stay = (mo.byCat["Unterkunft"] || { p: 0 }).p, who = persWith(Object.keys(pb)).filter(p => PERS().includes(p) || pb[p]);
  const paid = Object.values(pb).reduce((a, v) => a + (v || 0), 0);
  const bud = mo.budget ? `<div class="track" style="margin-top:12px"><i class="b" style="width:${Math.min(100, tot / mo.budget * 100)}%"></i></div><p class="sm" style="margin-top:8px">${tot <= mo.budget ? `<b class="okc">${eur(mo.budget - tot)} unter dem Budget</b>` : `<b class="red">${eur(tot - mo.budget)} über dem Budget</b>`}<span class="muted"> · Budget ${eur(mo.budget)}</span></p>` : `<p class="xs muted" style="margin-top:6px">Kein Budget festgelegt.</p>`;
  return `<div class="card rvw"><h3>Rückblick</h3><span class="sm muted">Gesamtkosten</span><div class="sum2"><span class="big">${eur(tot)}</span>${isFx(FX.code) ? `<small>${cad(tot * rate())}</small>` : ""}</div>${bud}
  <div class="minis"><div><b>${s.nights}</b><span>Nächte</span></div><div><b>${km ? nf(km, 0) : "–"}</b><span>Kilometer</span></div><div><b>${eur(tot / Math.max(1, s.days))}</b><span>pro Tag</span></div></div>
  ${stay && s.booked ? `<p class="sm muted" style="margin-top:10px">Unterkunft im Schnitt <b style="color:var(--ink)">${eur(stay / s.booked)}</b> pro Nacht${s.car ? ` · ${s.car} Tage Mietwagen` : ""}</p>` : ""}
  ${who.length ? `<h3 style="margin-top:16px">Bezahlt von</h3><div class="minis" style="margin-top:6px">${who.map(p => `<div><b>${eur(pb[p] || 0)}</b><span>${esc(NAME(p))}</span></div>`).join("")}</div>${tot - paid > 1 ? `<p class="xs muted" style="margin-top:6px">Noch offen oder ohne Angabe, wer bezahlt hat: <b style="white-space:nowrap">${eur(tot - paid)}</b></p>` : ""}` : ""}
  <h3 style="margin-top:16px">Ausgaben pro Tag</h3>${anyDay ? `<div style="display:flex;align-items:flex-end;gap:3px;height:74px">${days().map(d => `<div title="${fDs(d)} ${eur(per[d])}" style="flex:1;background:var(--acc);border-radius:4px 4px 2px 2px;height:${Math.max(3, per[d] / mx * 100)}%;opacity:${per[d] ? 1 : .25}"></div>`).join("")}</div>
  <div class="row xs muted" style="justify-content:space-between;margin-top:4px"><span>${fDs(trip().d0)}</span><span>${fDs(trip().d1)}</span></div>` : `<p class="sm muted" style="margin-top:4px">Unterwegs wurden keine Ausgaben erfasst. Buchungen zählen oben bei den Gesamtkosten.</p>`}
  ${cats.length ? `<h3 style="margin-top:16px">Nach Kategorie</h3><div class="bars">${cats.map(c => `<div class="br"><div class="bl"><span>${esc(c)}</span><b>${eur(mo.byCat[c].p)}</b></div><div class="track"><i class="b" style="width:${mo.byCat[c].p / Math.max(1, tot) * 100}%"></i></div></div>`).join("")}</div>` : ""}</div>`;
}

/* ---------- Neuigkeiten (R2): was die anderen seit deinem letzten Blick geändert haben ---------- */
const NK = {
  exp: ["Ausgabe", "Ausgaben", "wallet", "#30B05A", "#geld"], book: ["Buchung", "Buchungen", "plane", "#0A84FF", "#buchung/"],
  task: ["Aufgabe", "Aufgaben", "checklist", "#FF9500", "#aufgabe/"], pack: ["Packstück", "Packstücke", "suitcase", "#AF52DE", "#packliste"],
  shop: ["Einkauf", "Einkäufe", "cart", "#FF2D55", "#einkauf"], doc: ["Dokument", "Dokumente", "idcard", "#8E8E93", "#dokumente"],
  memo: ["Notiz", "Notizen", "doc", "#E6A700", "#merk"], cash: ["Abhebung", "Abhebungen", "wallet", "#30B05A", "#geld"],
  pay: ["Ausgleich", "Ausgleiche", "wallet", "#30B05A", "#geld"], sos: ["Notfallnummer", "Notfallnummern", "phone", "#FF3B30", "#notfall"],
  abl: ["Schritt am Abflugtag", "Schritte am Abflugtag", "plane", "#5856D6", "#abflug"], place: ["Ort", "Orte", "pin", "#34C759", "#reise"],
  cmt: ["Kommentar", "Kommentare", "bubble", "#5856D6", ""], poll: ["Umfrage", "Umfragen", "list", "#FF9F0A", "#listen"]
};
const ago = u => { const m = Math.round((Date.now() - Date.parse(u)) / 60000); return m < 2 ? "gerade eben" : m < 60 ? `vor ${m} Min.` : m < 24 * 60 ? `vor ${Math.round(m / 60)} Std.` : fD(u.slice(0, 10)); };
function newsCard() {
  const t = tripOf(); if (!t) return "";
  const k = "news." + t.id, seen = dev.get(k, "");
  if (!seen) { dev.set(k, new Date().toISOString()); return ""; }
  const ch = changedIn(S.scope, seen).filter(x => NK[x.kind]).sort((a, b) => b.u.localeCompare(a.u));
  if (!ch.length) return "";
  const who = uid => { const p = (t.people || []).find(q => q.uid === uid); return p ? p.name || NAME(p.person) : "Jemand"; };
  const by = new Map();
  ch.forEach(x => { const w = who(x.b); if (!by.has(w)) by.set(w, new Map()); const m = by.get(w); m.set(x.kind, (m.get(x.kind) || 0) + 1); });
  const lines = [...by].map(([w, m]) => `<p class="nw-l"><b>${esc(w)}</b> · ${[...m].map(([kd, n]) => n + " " + (n === 1 ? NK[kd][0] : NK[kd][1])).join(", ")}</p>`).join("");
  const rows = ch.slice(0, 3).map(x => {
    const d = NK[x.kind], cm = x.kind === "cmt";
    const href = cm ? (x.data.k === "task" ? "#aufgabe/" : "#buchung/") + encodeURIComponent(x.data.ref || "") : d[4].endsWith("/") ? d[4] + encodeURIComponent(x.id) : d[4];
    const ttl = cm ? "„" + (x.data.txt || "") + "“" : x.data.t || x.data.note || x.data.q || d[0];
    return `<a class="cell" href="${esc(href)}" style="color:inherit"><span class="sq" style="--c:${d[3]}">${ic(d[2])}</span><span class="sp">${esc(String(ttl).slice(0, 60))}${x.del ? " (gelöscht)" : ""}<br><span class="xs muted">${esc(d[0])} · ${esc(who(x.b))} · ${esc(ago(x.u))}</span></span>${ic("right", "s chev")}</a>`;
  }).join("");
  return `<div class="card news"><div class="row" style="margin-bottom:6px"><h3 style="margin:0;flex:1">Neuigkeiten</h3><button class="gbtn" data-a="newsok" style="height:32px;font-size:15px;padding:0 12px">Gesehen</button></div>${lines}<div class="list" style="background:var(--fill);margin-top:10px">${rows}</div><div class="row" style="justify-content:space-between;margin-top:6px"><span class="xs muted">${ch.length > 3 ? `und ${ch.length - 3} weitere Änderungen` : ""}</span><a class="xs" href="#verlauf">Ganzer Verlauf</a></div></div>`;
}
A.newsok = () => { const t = tripOf(); if (t) dev.set("news." + t.id, new Date().toISOString()); haptic(); };
export function vStart() {
  const t = trip(), ph = phase(), me = ME();
  const [td, tt] = taskStats(), [pd, pt] = packStats(), [dd2, dt] = docStats();
  const sch = lookGet().style !== "farbig";
  let h = sch ? head(t.title, `${longSpan(t.d0, t.d1)} · ${days().length} Tage${PERS().length ? " · " + esc(PERS().map(NAME).join(", ")) : ""}`) : `${head(t.title)}<p class="hello">${greet()}, ${esc(NAME(me) || "ihr zwei")}</p>`;
  h += bpToday(); // F8: am Reisetag liegt die Bordkarte ganz oben
  h += welcomeCard(); // C6: Begrüßung für neu Hinzugefügte
  if (ph === "vor") h += milestoneCard(); // C8: Countdown-Meilensteine
  if (ph === "vor") h += sch ? widgets() : `<div class="card" style="padding:20px 10px 16px">${flapHTML()}<p class="cd-sub">bis zum Abflug am ${fD(t.d0)}${t.departLabel ? ", " + esc(t.departLabel) : ""}</p></div>`;
  else if (ph === "reise") h += `<div class="card"><span class="muted sm">Reisetag</span><div class="big" style="font-size:48px">${dd(t.d0, todayISO()) + 1} <span class="muted" style="font-size:22px">von ${days().length}</span></div></div>` + todayCard();
  else h += review();
  h += sch ? "" : newsCard();
  const js = jetlagStep();
  if (js) h += `<a class="card row" href="#abflug" style="color:inherit">${ic("moon", "l")}<span class="sp"><b>Jetlag-Plan heute</b><br><span class="sm muted">${js} Std. später schlafen gehen und aufstehen</span></span>${ic("right", "s faint")}</a>`;
  if (ph === "vor") h += setupCard(); // C5: Einrichten bis 100 %
  if (sch) { h += rings(td, tt, pd, pt, dd2, dt) + newsLine(); if (ph !== "nach") h += nextLine() + nextBook(); }
  else { h += progCard(td, tt, pd, pt, dd2, dt); if (ph !== "nach") h += nextUp(); }
  const hid = new Set(main().hidden || []), ord = tileOrder();
  h += `<div class="sec">Überblick <button data-a="tedit">${UI.edit ? "Fertig" : "Anpassen"}</button></div>`;
  ord.forEach((k, i) => {
    if (hid.has(k) && !UI.edit) return;
    h += `<div class="card tile${hid.has(k) ? " off" : ""}"><h3>${TILES[k]}${UI.edit ? `<span class="ed"><button class="gbtn ic" data-a="tmove" data-k="${k}" data-d="-1" aria-label="Nach oben"${i === 0 ? " disabled" : ""}>${ic("up", "s")}</button><button class="gbtn ic" data-a="tmove" data-k="${k}" data-d="1" aria-label="Nach unten"${i === ord.length - 1 ? " disabled" : ""}>${ic("down", "s")}</button><button class="gbtn ic" data-a="thide" data-k="${k}" aria-label="${hid.has(k) ? "Einblenden" : "Ausblenden"}">${ic(hid.has(k) ? "eyeoff" : "eye", "s")}</button></span>` : ""}</h3>${UI.edit && hid.has(k) ? `<p class="sm muted">Ausgeblendet</p>` : tile(k)}</div>`;
  });
  return { title: t.title, html: h, after: el => { requestAnimationFrame(() => el.querySelectorAll(".rg").forEach(c => c.style.strokeDashoffset = c.dataset.off)); countUp(el); startAfter(el); } };
}

A.tedit = () => { UI.edit = !UI.edit; };
A.tmove = el => { const o = tileOrder(), k = el.dataset.k, i = o.indexOf(k), j = i + (+el.dataset.d); if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; setCfg("main", { tiles: o }); haptic(); };
A.thide = el => { const h = new Set(main().hidden || []), k = el.dataset.k; h.has(k) ? h.delete(k) : h.add(k); setCfg("main", { hidden: [...h] }); };
export { S };

/* ---------- Neuigkeiten (Design 2.3): alle Änderungen der anderen als Zeitleiste, Heute / Diese Woche / Früher ---------- */
export function vNews() {
  const t = tripOf(); let h = head("Neuigkeiten");
  if (!t) return { title: "Neuigkeiten", html: h };
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  // „neu“ bezieht sich auf den Stand beim Öffnen der Seite, auch wenn sie danach neu gezeichnet wird
  const c = vNews.c, seen = c && c[0] === t.id && Date.now() - c[2] < 120000 ? c[1] : dev.get("news." + t.id, "");
  vNews.c = [t.id, seen, Date.now()];
  const ch = changedIn(S.scope, since).filter(x => NK[x.kind]).sort((a, b) => b.u.localeCompare(a.u)).slice(0, 80), who = newsWho(t);
  if (!ch.length) return { title: "Neuigkeiten", html: h + `<div class="card pastE">${ic("bell")}<p>Hier erscheint, was die anderen Mitreisenden eintragen oder ändern.</p></div><a class="btn t" href="#verlauf" style="margin-top:12px">${ic("timeline")}Ganzer Verlauf</a>` };
  const td = todayISO(), wk = new Date(Date.now() - 7 * 864e5).toISOString();
  const grp = x => x.u.slice(0, 10) === td ? "Heute" : x.u >= wk ? "Diese Woche" : "Früher";
  let last = "";
  ch.forEach(x => {
    const g = grp(x); if (g !== last) { h += `${last ? "</div>" : ""}<div class="sec">${g}</div><div class="card tl">`; last = g; }
    const d = NK[x.kind], cm = x.kind === "cmt";
    const href = cm ? (x.data.k === "task" ? "#aufgabe/" : "#buchung/") + encodeURIComponent(x.data.ref || "") : d[4].endsWith("/") ? d[4] + encodeURIComponent(x.id) : d[4];
    const ttl = cm ? "„" + (x.data.txt || "") + "“" : x.data.t || x.data.note || x.data.q || d[0];
    h += `<a class="tl-i" href="${esc(href)}"><i style="background:${d[3]}"></i><span class="sp"><em style="color:${d[3]}">${esc(ago(x.u))} · ${esc(who(x.b))}${seen && x.u > seen ? " · neu" : ""}</em><b>${esc(String(ttl).slice(0, 70))}${x.del ? " (gelöscht)" : ""}</b><span class="sm muted">${esc(d[0])}</span></span>${ic("right", "s chev")}</a>`;
  });
  h += `</div><a class="btn t" href="#verlauf" style="margin-top:12px">${ic("timeline")}Ganzer Verlauf</a>`;
  dev.set("news." + t.id, new Date().toISOString());
  return { title: "Neuigkeiten", html: h };
}
