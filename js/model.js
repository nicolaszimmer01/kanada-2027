/* Reisen · abgeleitete Werte der geöffneten Reise: Reise, Geld, Lücken, Tage */
import { todayISO, dd, addDays, fDs, fD, fT, eur2, money as fmtM, BT, DEF_LISTS, isFx, tzOffsetH } from "./core.js";
import { all, cfg, get, tripOf } from "./store.js";

export function trip() {
  const t = cfg("trip");
  const d0 = t.d0 || todayISO(), d1 = t.d1 || addDays(d0, 14);
  return {
    title: t.title || "Reise", d0, d1,
    depart: t.depart || d0 + "T09:00:00", departLabel: t.departLabel || "",
    lastNight: t.lastNight || addDays(d1, -2),
    persons: t.persons && Object.keys(t.persons).length ? t.persons : { N: "N", A: "A" },
    homeTz: t.homeTz || "Europe/Vienna", homeLabel: t.homeLabel || "Zuhause",
    awayTz: t.awayTz || "America/Edmonton", awayLabel: t.awayLabel || "Kanada",
    cur: t.cur || "CAD", country: t.country || "",
    jetlag: t.jetlag || {},
    weatherFrom: t.weatherFrom || addDays(d0, -7),
    lists: Object.assign({}, DEF_LISTS, t.lists || {}),
    pmDefault: t.pmDefault || {}
  };
}
/** Stunden, die das Reiseziel hinter zuhause liegt (z. B. 8), bei Zielen weiter östlich negativ */
export function offsetH(t = trip()) { return tzOffsetH(t.homeTz, t.d0) - tzOffsetH(t.awayTz, t.d0); }
/** Mein Kürzel in der geöffneten Reise (z. B. N) */
export const ME = () => { const t = tripOf(); return (t && t.person) || ""; };
export const NAME = p => trip().persons[p] || p || "";
export const other = p => (p === "N" ? "A" : "N");
export function days() { const t = trip(), a = []; for (let d = t.d0; d <= t.d1; d = addDays(d, 1)) a.push(d); return a; }
export function nights() { const t = trip(), a = []; for (let d = t.d0; d <= t.lastNight; d = addDays(d, 1)) a.push(d); return a; }
export function phase() { const t = trip(), d = todayISO(); return d < t.d0 ? "vor" : d > t.d1 ? "nach" : "reise"; }
/** Kurs: Fremdwährung für 1 € (bei Euro-Reisen 1) */
export function rate() {
  const c = trip().cur, r = cfg("rate");
  if (!isFx(c)) return 1;
  if (+r.v && (r.cur || "CAD") === c) return +r.v;
  return c === "CAD" ? 1.55 : 1;
}
export const main = () => cfg("main");

/* ---------- Listen ---------- */
const byOrd = (a, b) => (a.ord ?? 999) - (b.ord ?? 999);
export const tasks = () => all("task");
export const packs = () => all("pack");
export const docs = () => all("doc");
export const books = () => all("book");
export const abl = () => all("abl").slice().sort((a, b) => (a.tm || "").localeCompare(b.tm || "") || byOrd(a, b));
export const shops = () => all("shop");
export const places = () => all("place");
export const memos = () => all("memo");
export const exps = () => all("exp");
export const soss = () => all("sos").slice().sort(byOrd);

export function sortTasks(a) {
  return a.slice().sort((x, y) => (!!x.done - !!y.done) || ((x.due || "9") < (y.due || "9") ? -1 : (x.due || "9") > (y.due || "9") ? 1 : 0) || (x.t || "").localeCompare(y.t || ""));
}

/* ---------- Fortschritt ---------- */
export function chk(x, p) { const r = main().round || 1; return x["c" + p] === r; }
export function packStats(p) {
  let tot = 0, ok = 0;
  packs().forEach(x => { const ps = x.for === "B" ? ["N", "A"] : [x.for]; ps.forEach(q => { if (p && q !== p) return; tot++; if (chk(x, q)) ok++; }); });
  return [ok, tot];
}
export function taskStats() { const t = tasks(); return [t.filter(x => x.done).length, t.length]; }
export function docStats() { const d = docs(); return [d.filter(x => x.st === "vorhanden").length, d.length]; }

/* ---------- Geld ---------- */
export function bookE(b) {
  if (!b.price) return 0;
  if (b.ccEur) return +b.ccEur;
  if (!isFx(b.cur)) return +b.price;
  return +b.price / ((b.pay === "bezahlt" && b.payRate) ? b.payRate : rate());
}
export function expE(x) { if (x.ccEur) return +x.ccEur; return isFx(x.cur) ? (+x.amt) / (x.rate || rate()) : +x.amt; }
export function bookCat(b) { return BT[b.ty] ? BT[b.ty].cat : "Sonstiges"; }
export function money() {
  const cats = trip().lists.cats;
  let plan = 0, paid = 0; const byCat = {};
  cats.forEach(c => byCat[c] = { p: 0, b: 0 });
  const put = (c, v, isPaid) => { if (!byCat[c]) byCat[c] = { p: 0, b: 0 }; byCat[c].p += v; plan += v; if (isPaid) { byCat[c].b += v; paid += v; } };
  books().forEach(b => { if (b.ph || !b.price) return; put(bookCat(b), bookE(b), b.pay === "bezahlt"); });
  exps().forEach(x => put(byCat[x.cat] ? x.cat : "Sonstiges", expE(x), true));
  const budget = +main().budget || 0, rest = budget ? budget - plan : 0;
  const t = trip(), d = todayISO();
  let nd = days().length; if (d >= t.d0 && d <= t.d1) nd = dd(d, t.d1) + 1;
  return { plan, paid, byCat, budget, rest, daily: budget ? Math.max(rest, 0) / nd : 0, days: nd };
}
/** Posten, die den Ausgleich bewegen. eff > 0: Person A schuldet Person N, eff < 0: umgekehrt. */
export function balanceItems() {
  const out = [];
  const add = (o, v, who, split) => {
    if (!who || !v) return;
    const sign = who === "N" ? 1 : -1;
    let eff = 0;
    if (split === "G") eff = sign * v / 2; else if (split && split !== who) eff = sign * v;
    if (eff) out.push(Object.assign(o, { v, who, split, eff }));
  };
  books().forEach(b => { if (b.ph || b.pay !== "bezahlt" || !b.price) return; add({ id: b.id, kind: "book", t: b.t, amt: +b.price, cur: b.cur, date: (b.start || "").slice(0, 10) }, bookE(b), b.who, b.shared === false ? b.who : "G"); });
  exps().forEach(x => add({ id: x.id, kind: "exp", t: x.note || x.cat, amt: +x.amt, cur: x.cur, date: x.date || "" }, expE(x), x.who, x.split || "G"));
  return out;
}
/** > 0: Person A schuldet Person N, < 0: Person N schuldet Person A (nur geteilte Posten) */
export function balance() {
  const st = main().settled;
  return balanceItems().reduce((s, o) => s + o.eff, 0) - (st ? +st.amt || 0 : 0);
}
export function paidBy() {
  const r = { N: 0, A: 0 };
  books().forEach(b => { if (!b.ph && b.pay === "bezahlt" && b.who) r[b.who] += bookE(b); });
  exps().forEach(x => { if (x.who) r[x.who] += expE(x); });
  return r;
}

/* ---------- Lücken ---------- */
export function hotelNights() {
  const s = new Set();
  books().forEach(b => { if (b.ty !== "Hotel" || b.ph || !b.start || !b.end) return; nights().forEach(n => { if (n >= b.start.slice(0, 10) && n < b.end.slice(0, 10)) s.add(n); }); });
  return s;
}
export function openNights() { const h = hotelNights(); return nights().filter(n => !h.has(n)); }
export function ranges(list) {
  const out = []; let a = null, p = null;
  list.forEach(d => { if (p && dd(p, d) === 1) p = d; else { if (a) out.push([a, p]); a = d; p = d; } });
  if (a) out.push([a, p]);
  return out;
}
export const rangeText = list => ranges(list).map(([a, b]) => fDs(a) + (a === b ? "" : "–" + fDs(b))).join(", ");
export function lucken() {
  const L = [], on = openNights();
  if (on.length) L.push({ r: 0, t: on.length + (on.length === 1 ? " Nacht" : " Nächte") + " ohne Unterkunft", s: rangeText(on), h: "#reise" });
  books().forEach(b => {
    if (b.ph) { L.push({ r: 0, t: b.t + ": noch nicht gebucht", s: "", h: "#buchung/" + b.id }); return; }
    if (b.price && b.pay !== "bezahlt") L.push({ r: 0, t: b.t + ": " + (b.pay === "Anzahlung" ? "Restzahlung offen" : "noch nicht bezahlt"), s: fmtM(b.price, b.cur) + (b.vorOrt ? " · Zahlung vor Ort" : ""), h: "#buchung/" + b.id });
    if (b.storno) { const n = dd(todayISO(), b.storno); if (n >= 0 && n <= 30) L.unshift({ r: 1, t: "Kostenlose Stornierung endet " + (n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen"), s: b.t + " · bis " + fD(b.storno), h: "#buchung/" + b.id }); }
  });
  return L;
}
export function docWarn(x) {
  if (!x.exp) return null;
  const t = trip();
  if (x.exp < t.d1) return ["läuft vor Reiseende ab (" + fD(x.exp) + ")", "r"];
  const n = dd(todayISO(), x.exp);
  if (n < 0) return ["abgelaufen seit " + fD(x.exp), "r"];
  if (n <= 92) return ["läuft in " + n + " Tagen ab", "w"];
  return ["gültig bis " + fD(x.exp), ""];
}

/* ---------- Tage ---------- */
export function dayEvents(d) {
  const ev = [];
  books().forEach(b => {
    if (b.ph || !b.start) return;
    const s = b.start.slice(0, 10), e = b.end ? b.end.slice(0, 10) : s;
    if (b.ty === "Flug") (b.legs || []).forEach(l => { if (l.dep.slice(0, 10) === d) ev.push({ tm: fT(l.dep), t: `${l.f} → ${l.to}`, sub: l.nr + " · an " + fT(l.arr) + (l.arr.slice(0, 10) !== d ? " (+1)" : ""), b, k: "fl" }); });
    else if (b.ty === "Hotel") { if (s === d) ev.push({ tm: fT(b.start), t: "Check-in · " + b.t, b }); if (e === d) ev.push({ tm: fT(b.end), t: "Check-out · " + b.t, b }); }
    else if (b.ty === "Mietwagen") {
      const n = dd(s, e);
      if (s === d) ev.push({ tm: fT(b.start), t: "Mietwagen abholen", sub: b.t, b });
      else if (e === d) ev.push({ tm: fT(b.end), t: "Mietwagen zurückgeben", sub: b.t, b });
      else if (d > s && d < e) ev.push({ tm: "", t: "Mietwagen-Tag " + (dd(s, d) + 1) + " von " + n, b, k: "car" });
    }
    else if (b.ty === "Parkplatz") { if (s === d) ev.push({ tm: fT(b.start), t: "Parkplatz · " + b.t, b }); if (e === d && e !== s) ev.push({ tm: fT(b.end), t: "Parkplatz abholen", b }); }
    else { if (s === d) ev.push({ tm: fT(b.start), t: b.t, b }); if (e === d && e !== s) ev.push({ tm: fT(b.end), t: b.t + " (Ende)", b }); }
  });
  ev.sort((a, b) => (a.tm || "99").localeCompare(b.tm || "99"));
  const night = books().find(b => b.ty === "Hotel" && !b.ph && b.start && b.end && d >= b.start.slice(0, 10) && d < b.end.slice(0, 10));
  const isNight = nights().includes(d);
  return { ev, night, isNight };
}
export function nightPlace(d) {
  const b = books().find(b => b.ty === "Hotel" && !b.ph && b.start && b.end && d >= b.start.slice(0, 10) && d < b.end.slice(0, 10));
  return b && b.lat != null && b.lng != null ? { t: b.place || b.t, lat: +b.lat, lng: +b.lng } : null;
}
export function jetlagStep() { const j = trip().jetlag || {}; return j[todayISO()] || 0; }

export function stats() {
  const bn = nights().length - openNights().length;
  const car = books().filter(b => b.ty === "Mietwagen" && !b.ph && b.start && b.end).reduce((a, b) => a + dd(b.start, b.end), 0);
  return { days: days().length, nights: nights().length, booked: bn, car, exps: exps().length };
}
export { get };
