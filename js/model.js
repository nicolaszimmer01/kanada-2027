/* Reisen · abgeleitete Werte der geöffneten Reise: Reise, Geld, Lücken, Tage */
import { todayISO, dd, addDays, fDs, fD, fT, eur2, money as fmtM, BT, DEF_LISTS, isFx, tzOffsetH, FX } from "./core.js";
import { landOfTz, tripLands } from "./lands.js";
import { all, cfg, get, tripOf, allIn, S, scopes, userScope } from "./store.js";

export function trip() {
  const t = cfg("trip");
  const d0 = t.d0 || todayISO(), d1 = t.d1 || addDays(d0, 14);
  return {
    title: t.title || "Reise", d0, d1,
    depart: t.depart || d0 + "T09:00:00", departLabel: t.departLabel || "",
    lastNight: t.lastNight || addDays(d1, -2),
    persons: t.persons && Object.keys(t.persons).length ? t.persons : { N: "N", A: "A" },
    former: t.former || {},
    homeTz: t.homeTz || "Europe/Vienna", homeLabel: t.homeLabel || "Zuhause",
    awayTz: t.awayTz || "America/Edmonton", awayLabel: t.awayLabel || "Kanada",
    cur: t.cur || "CAD", country: t.country || "",
    land: t.land || landOfTz(t.awayTz || "America/Edmonton"), lands: tripLands(Object.assign({ awayTz: "America/Edmonton" }, t)), tax: t.tax != null && t.tax !== "" && !isNaN(+t.tax) ? +t.tax : null,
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
export const NAME = p => { const t = trip(); return t.persons[p] || t.former[p] || (p === "G" ? "Gemeinsam" : p) || ""; };

/* ---------- Personen ---------- */
/** Kürzel der Mitreisenden dieser Reise in fester Reihenfolge (ohne ehemalige) */
export const PERS = () => Object.keys(trip().persons);
/** Ich zuerst, dann die anderen */
export function persMe() { const me = ME(), a = PERS(); return a.includes(me) ? [me].concat(a.filter(p => p !== me)) : a; }
/** persMe() plus ehemalige Mitreisende, die in den Einträgen noch vorkommen (damit nichts verschwindet) */
export function persWith(codes) { const a = persMe(); codes.forEach(c => { if (c && c !== "B" && c !== "G" && !a.includes(c)) a.push(c); }); return a; }
/** Wen „geteilt“ (G) aus Version 1 und 2.0 meint: die Personen, die es vor dem ersten Einladen gab */
export function gp() { const g = cfg("trip").gp; return Array.isArray(g) && g.length ? g : PERS(); }
/** Für wen eine Ausgabe ist (Liste der Kürzel). split: Liste, "G" (alle von damals) oder ein Kürzel (Version 1) */
export function splitOf(x) { const s = x.split; if (Array.isArray(s)) return s.length ? s : gp(); return !s || s === "G" ? gp() : [s]; }
/** Für wen eine bezahlte Buchung ist */
export function bookParts(b) { if (b.shared === false) return [b.who]; return Array.isArray(b.split) && b.split.length ? b.split : gp(); }
/** Frist relativ zur Reise (R4): rel = Tage ab Abflugtag (negativ = davor). due bleibt als Datum gespeichert (Push-Job, Kalender). */
/* Angezeigt wird der Abstand des gespeicherten Datums zum Abflug: so passen Text und Datum immer zusammen, auch wenn rel veraltet ist. */
export const relOf = x => typeof x.rel === "number" && isFinite(x.rel) ? (/^\d{4}-\d\d-\d\d$/.test(x.due || "") ? dd(trip().d0, x.due) : x.rel) : null;
export function relText(r) { if (r == null) return ""; const a = Math.abs(r); return r === 0 ? "am Abflugtag" : (a === 1 ? "1 Tag " : a + " Tage ") + (r < 0 ? "vor Abflug" : "nach Abflug"); }
/** Für wen eine Aufgabe ist: leer heißt alle */
export const taskAs = x => Array.isArray(x.as) ? x.as.filter(Boolean) : x.as ? [x.as] : [];
export const forMe = (x, me = ME()) => { const a = taskAs(x); return !a.length || a.includes(me); };
/** Wer ein Packstück einpackt: B = jede Person ihr eigenes, G = einmal für alle (gemeinsam), sonst eine Person */
export function packFor(x) { const no = Array.isArray(x.no) ? x.no : []; return x.for === "B" ? PERS().filter(p => !no.includes(p)) : x.for === "G" ? ["G"] : [x.for]; }
/** Gehört ein Packstück auf die Liste von p? „Jede Person“ außer denen, die es für sich entfernt haben (x.no) */
export const packHas = (x, p) => p === "G" ? x.for === "G" : x.for === p || (x.for === "B" && !(Array.isArray(x.no) && x.no.includes(p)));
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
/** Länder-Infos der Reise (Abschnitte, nach ord); off = beim Ersetzen ausgeblendet */
export const lands = () => all("land").filter(x => !x.off).sort(byOrd);

export function sortTasks(a) {
  return a.slice().sort((x, y) => (!!x.done - !!y.done) || ((x.due || "9") < (y.due || "9") ? -1 : (x.due || "9") > (y.due || "9") ? 1 : 0) || (x.t || "").localeCompare(y.t || ""));
}

/* ---------- Fortschritt ---------- */
export function chk(x, p) { const r = main().round || 1; return x["c" + p] === r; }
/** [gepackt, gesamt]: für eine Person (ihre eigenen und „jede Person“), für G (gemeinsam) oder ohne p für alle */
export function packStats(p) {
  let tot = 0, ok = 0;
  packs().forEach(x => packFor(x).forEach(q => { if (p && q !== p) return; tot++; if (chk(x, q)) ok++; }));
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
/** Anzahlung in Buchungswährung (0 bis Preis), nur bei „Anzahlung“ */
export function depAmt(b) { if (!b || b.pay !== "Anzahlung" || !(+b.price)) return 0; return Math.max(0, Math.min(+b.dep || 0, +b.price)); }
/** Noch offener Betrag in Buchungswährung */
export const restAmt = b => b.pay === "bezahlt" ? 0 : Math.max(0, (+b.price || 0) - depAmt(b));
/** Schon bezahlter Teil in Euro: ganz bei „bezahlt“, anteilig bei Anzahlung */
export function bookPaidE(b) { if (b.pay === "bezahlt") return bookE(b); const d = depAmt(b); return d ? bookE(b) * d / +b.price : 0; }
/** Unterkunft-Buchungen haben feste Felder für die Infos vor Ort */
export const isStay = b => !!b && b.ty === "Hotel";
export const STAY_F = [["cin", "Check-in-Zeit", "z. B. ab 15 Uhr"], ["cout", "Check-out-Zeit", "z. B. bis 11 Uhr"], ["keys", "Schlüsselabholung", "z. B. Schlüsselbox neben der Tür"], ["door", "Türcode", ""], ["wifi", "WLAN-Name", ""], ["wifipw", "WLAN-Passwort", ""], ["parking", "Parken", "z. B. Hof, kostenlos"]];
/** Storno-Ampel: ok mehr als 14 Tage, w 4 bis 14, r 0 bis 3, x vorbei. null ohne Datum. */
export function stornoLight(b, today = todayISO()) {
  if (!b || !b.storno || b.ph || !/^\d{4}-\d\d-\d\d/.test(b.storno)) return null;
  const n = dd(today, b.storno.slice(0, 10));
  if (n < 0) return { c: "x", n, t: "Nicht mehr kostenlos stornierbar" };
  if (n > 14) return { c: "ok", n, t: "Kostenlos stornierbar bis " + fD(b.storno) };
  return { c: n <= 3 ? "r" : "w", n, t: "Kostenlos stornierbar " + (n === 0 ? "nur noch heute" : n === 1 ? "bis morgen" : "noch " + n + " Tage") + " (bis " + fDs(b.storno) + ")" };
}
export function expE(x) { if (x.ccEur) return +x.ccEur; return isFx(x.cur) ? (+x.amt) / (x.rate || rate()) : +x.amt; }
export function bookCat(b) { return BT[b.ty] ? BT[b.ty].cat : "Sonstiges"; }
export function money() {
  const cats = trip().lists.cats;
  let plan = 0, paid = 0; const byCat = {};
  cats.forEach(c => byCat[c] = { p: 0, b: 0 });
  // pv: davon schon bezahlt (Euro); Anzahlungen zählen anteilig als bezahlt
  const put = (c, v, pv) => { if (!byCat[c]) byCat[c] = { p: 0, b: 0 }; byCat[c].p += v; plan += v; if (pv) { byCat[c].b += pv; paid += pv; } };
  books().forEach(b => { if (b.ph || !b.price) return; put(bookCat(b), bookE(b), bookPaidE(b)); });
  exps().forEach(x => { const v = expE(x); put(byCat[x.cat] ? x.cat : "Sonstiges", v, v); });
  const budget = +main().budget || 0, rest = budget ? budget - plan : 0;
  const t = trip(), d = todayISO();
  let nd = days().length; if (d >= t.d0 && d <= t.d1) nd = dd(d, t.d1) + 1;
  return { plan, paid, byCat, budget, rest, daily: budget ? Math.max(rest, 0) / nd : 0, days: nd };
}
/* ---------- Prognose, Tagesbudget, Verlauf (Q13, R7, R8) ---------- */
const sumE = a => a.reduce((v, x) => v + expE(x), 0);
/** Summe aller Buchungen in Euro (ohne Platzhalter) */
export const booksE = () => books().reduce((v, b) => v + (b.ph || !b.price ? 0 : bookE(b)), 0);
/**
 * Prognose nur aus den Ausgaben hochgerechnet: Buchungen + bisherige Ausgaben + Tagesschnitt der Ausgaben
 * auf der Reise mal verbleibende Tage. Vor dem ersten Reisetag ohne Hochrechnung (pre: true).
 */
export function forecast(today = todayISO()) {
  const t = trip(), all = exps(), B = booksE(), budget = +main().budget || 0;
  const pre = all.filter(x => !x.date || x.date < t.d0), on = all.filter(x => x.date && x.date >= t.d0 && x.date <= t.d1);
  const tripDays = dd(t.d0, t.d1) + 1, spent = sumE(all);
  const o = { B, budget, spent, tripDays, pre: today < t.d0, done: today > t.d1, avg: 0, rest: 0, elapsed: 0, prog: B + spent };
  if (o.pre) return Object.assign(o, { prog: null, diff: null });
  const last = today > t.d1 ? t.d1 : today;
  o.elapsed = dd(t.d0, last) + 1;
  const sofar = on.filter(x => x.date <= last);
  o.avg = sumE(sofar) / o.elapsed;
  o.rest = Math.max(0, dd(last, t.d1));
  o.prog = B + spent + o.avg * o.rest;
  o.diff = budget ? budget - o.prog : null;
  return o;
}
/** Tagesbudget (R7): (Budget minus Buchungen) / Reisetage; ohne Budget der bisherige Tagesschnitt. ref = Vergleichswert, kind = "budget" | "avg" */
export function dayRef(today = todayISO()) {
  const f = forecast(today);
  if (f.budget) return { ref: Math.max(0, f.budget - f.B) / f.tripDays, kind: "budget" };
  return f.avg > 0 ? { ref: f.avg, kind: "avg" } : null;
}
/** Kumulierter Verlauf je Reisetag bis heute (R8): Start = Buchungen + Ausgaben vor der Reise */
export function moneyPath(today = todayISO()) {
  const t = trip(), all = exps(), ds = days();
  let cum = booksE() + sumE(all.filter(x => !x.date || x.date < t.d0));
  const start = cum, pts = [];
  ds.forEach(d => { if (d > today) return; cum += sumE(all.filter(x => x.date === d)); pts.push([d, cum]); });
  return { start, pts, days: ds };
}

/* ---------- F7: Tagesbudget je Kategorie ----------
   main().catBud = { Kategorie: Euro für die ganze Reise }. Verbraucht = Buchungen + Ausgaben der Kategorie.
   Pro Tag = (Budget − Verbrauch bis gestern) / verbleibende Tage inkl. heute; heute = was davon heute noch übrig ist. */
export function catBudgets(today = todayISO()) {
  const cb = main().catBud || {}, t = trip(), mo = money(), cats = t.lists.cats;
  const tripN = dd(t.d0, t.d1) + 1, on = today >= t.d0 && today <= t.d1, left = today < t.d0 ? tripN : on ? dd(today, t.d1) + 1 : 0;
  const catOf = x => cats.includes(x.cat) ? x.cat : "Sonstiges";
  return Object.keys(cb).filter(c => +cb[c] > 0).sort((a, b) => cats.indexOf(a) - cats.indexOf(b)).map(c => {
    const bud = +cb[c], used = (mo.byCat[c] || { p: 0 }).p;
    const td = on ? exps().filter(x => x.date === today && catOf(x) === c).reduce((v, x) => v + expE(x), 0) : 0;
    const perDay = left ? Math.max(0, bud - (used - td)) / left : 0;
    return { c, bud, used, rest: bud - used, perDay, today: td, todayLeft: perDay - td, left, on, pre: today < t.d0, tripN };
  });
}

/* ---------- Bargeld-Kasse (R11) ---------- */
export const cashs = () => all("cash").slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));
/** Betrag in die Reisewährung umrechnen (Euro über den Kurs) */
export function toFx(amt, cur) { const v = +amt || 0; if (!isFx(FX.code)) return isFx(cur) ? v / rate() : v; if (cur === FX.code) return v; return isFx(cur) ? v : v * rate(); }
/** Bestand der gemeinsamen Kasse in Reisewährung: Abhebungen minus bar bezahlte Ausgaben */
export function cashBal() {
  const inn = cashs().reduce((v, c) => v + toFx(c.amt, c.cur), 0), out = exps().filter(x => x.bar).reduce((v, x) => v + toFx(x.amt, x.cur), 0);
  return { inn, out, bal: inn - out };
}
/** Bezahlte Posten, die zwischen Personen aufgeteilt werden: v in Euro, who zahlte, parts teilen sich den Betrag */
export function costItems() {
  const out = [];
  books().forEach(b => { if (b.ph || !b.price || !b.who) return; const v = bookPaidE(b); if (!v) return; out.push({ id: b.id, kind: "book", t: b.t, amt: b.pay === "bezahlt" ? +b.price : depAmt(b), cur: b.cur, date: (b.start || "").slice(0, 10), v, who: b.who, parts: bookParts(b), dep: b.pay !== "bezahlt" }); });
  exps().forEach(x => { if (!x.who || !(+x.amt)) return; out.push({ id: x.id, kind: "exp", t: x.note || x.cat, amt: +x.amt, cur: x.cur, date: x.date || "", v: expE(x), who: x.who, parts: splitOf(x) }); });
  return out;
}
/** Ausgleichszahlungen zwischen zwei Personen (eigene Einträge): from zahlt to den Betrag amt in Euro */
export const pays = () => all("pay").slice().sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.id || "").localeCompare(b.id || ""));
/** Ausgleich aus Version 1 und 2.0 (cfg_main.settled), solange er noch nicht als Eintrag übernommen ist */
export function legacyPay() {
  const st = main().settled, a = st ? +st.amt || 0 : 0;
  return a ? { id: "pay_v1", from: a > 0 ? "A" : "N", to: a > 0 ? "N" : "A", amt: Math.round(Math.abs(a) * 100) / 100, date: st.at || "", by: st.by || "", note: "Ausgleich" } : null;
}
/** Wirkung eines Postens auf eine Person in Euro: > 0 bekommt sie Geld zurück, < 0 schuldet sie */
export function effOn(o, p) { let e = o.who === p ? o.v : 0; if (o.parts.includes(p)) e -= o.v / o.parts.length; return e; }
/** Saldo je Person in Euro: > 0 bekommt Geld zurück, < 0 muss noch zahlen */
export function nets() {
  const n = {}; PERS().forEach(p => n[p] = 0);
  const add = (p, v) => { if (p) n[p] = (n[p] || 0) + v; };
  costItems().forEach(o => { add(o.who, o.v); o.parts.forEach(p => add(p, -o.v / o.parts.length)); });
  const lp = legacyPay();
  pays().forEach(y => { if (lp && y.id === "pay_v1") return; add(y.from, +y.amt || 0); add(y.to, -(+y.amt || 0)); });
  if (lp) { add(lp.from, lp.amt); add(lp.to, -lp.amt); }
  return n;
}
/** Vorschlag mit möglichst wenigen Überweisungen: zuerst genau passende Paare, dann größter Schuldner an größten Gläubiger */
export function transfers(n = nets(), min = 0.5) {
  const cents = v => Math.round(v * 100);
  let cr = [], de = [];
  Object.entries(n).forEach(([p, v]) => { const c = cents(v); if (c > 0) cr.push({ p, c }); else if (c < 0) de.push({ p, c: -c }); });
  const out = [];
  for (const d of de) { const i = cr.findIndex(c => c.c === d.c); if (i >= 0) { out.push({ from: d.p, to: cr[i].p, c: d.c }); cr.splice(i, 1); d.c = 0; } }
  de = de.filter(d => d.c > 0);
  while (cr.length && de.length) {
    cr.sort((a, b) => b.c - a.c || a.p.localeCompare(b.p)); de.sort((a, b) => b.c - a.c || a.p.localeCompare(b.p));
    const c = cr[0], d = de[0], v = Math.min(c.c, d.c);
    out.push({ from: d.p, to: c.p, c: v });
    c.c -= v; d.c -= v;
    if (!c.c) cr.shift(); if (!d.c) de.shift();
  }
  return out.map(t => ({ from: t.from, to: t.to, amt: t.c / 100 })).filter(t => t.amt >= min);
}
/** Für zwei Personen wie bisher: > 0 heißt, die zweite Person schuldet der ersten */
export function balance() { const n = nets(), a = PERS(); return a.length ? n[a[0]] || 0 : 0; }
/** Wer wie viel bezahlt hat (Euro), je Person */
export function paidBy() {
  const r = {}; PERS().forEach(p => r[p] = 0);
  books().forEach(b => { if (!b.ph && b.who) { const v = bookPaidE(b); if (v) r[b.who] = (r[b.who] || 0) + v; } });
  exps().forEach(x => { if (x.who) r[x.who] = (r[x.who] || 0) + expE(x); });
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
    if (b.price && b.pay !== "bezahlt") {
      const dep = depAmt(b), due = b.pay === "Anzahlung" && /^\d{4}-\d\d-\d\d/.test(b.restDue || "") ? b.restDue.slice(0, 10) : "";
      const o = { r: 0, t: b.t + ": " + (b.pay === "Anzahlung" ? "Restzahlung offen" : "noch nicht bezahlt"), h: "#buchung/" + b.id,
        s: (dep ? "Rest " + fmtM(restAmt(b), b.cur) + " von " + fmtM(b.price, b.cur) : fmtM(b.price, b.cur)) + (due ? " · fällig " + fD(due) : "") + (b.vorOrt ? " · Zahlung vor Ort" : "") };
      const n = due ? dd(todayISO(), due) : null;
      if (n != null && n <= 7) { o.r = 1; o.t = b.t + ": Restzahlung " + (n < 0 ? "überfällig" : n === 0 ? "heute fällig" : n === 1 ? "morgen fällig" : "in " + n + " Tagen fällig"); L.unshift(o); }
      else L.push(o);
    }
    if (b.storno) { const n = dd(todayISO(), b.storno); if (n >= 0 && n <= 30) L.unshift({ r: 1, t: "Kostenlose Stornierung endet " + (n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen"), s: b.t + " · bis " + fD(b.storno), h: "#buchung/" + b.id }); }
  });
  /* Profil-Dokumente, die nicht bis Reiseende gelten */
  if (phase() !== "nach") tripPdocs().forEach(({ x, p, w }) => { if (w[1] === "r") L.unshift({ r: 1, t: x.t + " von " + NAME(p) + ": " + w[0], s: "Im Profil aktualisieren", h: "#dokumente" }); });
  return L;
}
/* ---------- Profil-Dokumente (Etappe 3): kind "pdoc" im Bereich u:<Konto>, einmal eintragen, jede Reise prüft ---------- */
export const PDOC_SUG = ["Reisepass", "Personalausweis", "Führerschein", "Internationaler Führerschein", "Kreditkarte", "Krankenversicherungskarte", "Reiseversicherung"];
export const pdocsIn = sc => allIn(sc, "pdoc").sort((a, b) => (a.t || "").localeCompare(b.t || ""));
/** Prüfung gegen eine Reise (d1 = Reiseende) oder ohne Reise nur gegen heute */
export function pdocCheck(x, d1) {
  if (!x.exp) return ["ohne Ablaufdatum", ""];
  const n = dd(todayISO(), x.exp);
  if (n < 0) return ["abgelaufen seit " + fD(x.exp), "r"];
  if (d1 && x.exp < d1) return ["läuft vor Reiseende ab (" + fD(x.exp) + ")", "r"];
  if (n <= 92) return ["läuft in " + n + " Tagen ab", "w"];
  return [(d1 ? "gilt über die Reise hinaus, " : "") + "bis " + fD(x.exp), "ok"];
}
/** Profil-Bereiche der Personen dieser Reise, die dieses Konto lesen darf: [Kürzel, Bereich] */
export function pdocScopes() {
  const t = tripOf(), ok = new Set(scopes());
  if (S.mode !== "cloud") return ME() ? [[ME(), userScope()]] : [];
  return ((t && t.people) || []).filter(p => p.person && p.uid && ok.has("u:" + p.uid)).map(p => [p.person, "u:" + p.uid]);
}
/** Profil-Dokumente der Reise-Personen mit Prüfung gegen diese Reise */
export function tripPdocs() { const d1 = trip().d1; return pdocScopes().flatMap(([p, sc]) => pdocsIn(sc).map(x => ({ x, p, sc, w: pdocCheck(x, d1) }))); }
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
  return { ev, night, isNight, car: carDays(d) };
}
/** D4: Mietwagen an einem Tag für den durchgehenden Balken. pos s = Abholung, m = dazwischen, e = Rückgabe; i von n wie „Mietwagen-Tag i von n“ */
export function carDays(d) {
  const out = [];
  books().forEach(b => {
    if (b.ph || b.ty !== "Mietwagen" || !b.start) return;
    const s = b.start.slice(0, 10), e = b.end ? b.end.slice(0, 10) : s;
    if (d < s || d > e) return;
    out.push({ b, pos: d === s ? "s" : d === e ? "e" : "m", i: dd(s, d) + 1, n: Math.max(1, dd(s, e)) });
  });
  return out;
}
export function nightPlace(d) {
  const b = books().find(b => b.ty === "Hotel" && !b.ph && b.start && b.end && d >= b.start.slice(0, 10) && d < b.end.slice(0, 10));
  return b && b.lat != null && b.lng != null ? { t: b.place || b.t, lat: +b.lat, lng: +b.lng } : null;
}
export function jetlagStep() { const j = trip().jetlag || {}; return j[todayISO()] || 0; }

/** Gefahrene Kilometer aller Mietwagen (km bei Rückgabe minus Abholung) */
export const kmDriven = () => books().filter(b => b.ty === "Mietwagen" && !b.ph && +b.kmA > 0 && +b.kmR > +b.kmA).reduce((a, b) => a + (+b.kmR - +b.kmA), 0);
export function stats() {
  const bn = nights().length - openNights().length;
  const car = books().filter(b => b.ty === "Mietwagen" && !b.ph && b.start && b.end).reduce((a, b) => a + dd(b.start, b.end), 0);
  return { days: days().length, nights: nights().length, booked: bn, car, exps: exps().length };
}
export { get };
