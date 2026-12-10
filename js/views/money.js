/* Geld: Summen, Budget, Ausgleich, Trinkgeld, Kategorien, Ausgaben */
import { esc, ic, fD, fDs, nf, eur, eur2, cad, cad2, money as fmt, parseAmt, todayISO, wd, dd, CAT_ICON, BT, haptic, FX, isFx, curSym, btc } from "../core.js";
import { get, patch, add, remove, restore, cfg, setCfg } from "../store.js";
import { trip, ME, NAME, PERS, persMe, gp, splitOf, money, nets, transfers, costItems, effOn, pays, legacyPay, rate, books, exps, expE, bookE, phase, main, depAmt, restAmt, forecast, dayRef, moneyPath, cashs, cashBal, catBudgets, bookCat } from "../model.js";
import { A, UI, head, seg, sq, filesBlock, onUpload, saveUI, emptyState } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel, closeSheet, actionSheet, celebrate } from "../ui.js";
import { exportExcel, findDates } from "../export.js";
import { addFile } from "../store.js";

const GV = [["ueb", "Übersicht"], ["aus", "Ausgaben"], ["bud", "Budget"]];
const CATC = { "Flüge": "#0A84FF", "Unterkunft": "#AF52DE", "Mietwagen": "#34A853", "Sprit": "#FF9500", "Essen und Trinken": "#FF2D55", "Lebensmittel": "#30B05A", "Eintritte und Parks": "#00A3B4", "Parken": "#5856D6", "Versicherung": "#FF3B30", "Souvenirs": "#E6A700", "Sonstiges": "#8E8E93" };
const catC = c => CATC[c] || "#8E8E93";
const ini = p => esc(String(NAME(p) || p || "?").slice(0, 1).toUpperCase());
export function vMoney() {
  const mo = money(), r = rate(), R = cfg("rate"), t = trip(), gv = GV.some(([k]) => k === UI.gv) ? UI.gv : "ueb";
  let h = head("Geld", isFx(FX.code) ? `1 € = ${nf(r, 4)} ${FX.sym}${R.date && (R.cur || "CAD") === FX.code ? " · EZB " + fD(R.date) : ""}` : "") + seg("gv", GV, gv);
  if (gv === "ueb") {
  /* Design 2.3: Karte „Ausgegeben“ mit Budget, Prognose und Wochenbalken */
  const f = forecast(), bud = mo.budget, spent = mo.paid, open = Math.max(0, mo.plan - mo.paid);
  const over = bud ? (f.pre ? mo.plan > bud : f.diff < 0) : false;
  const today = todayISO(), wk = weekDays(today), wv = wk.map(d => exps().filter(x => x.date === d).reduce((a, x) => a + expE(x), 0)), wmax = Math.max(...wv, 1), wsum = wv.reduce((a, v) => a + v, 0);
  h += `<div class="card g23"><div class="g23h"><div><span class="sm muted">Ausgegeben</span><div class="sum2"><span class="big gbig">${eur2(spent)}</span>${isFx(FX.code) ? `<small>${cad2(spent * r)}</small>` : ""}</div></div>${bud ? `<span class="pill ${over ? "r" : "ok"}">${over ? "über Budget" : "im Rahmen"}</span>` : ""}</div>
  <div class="g23bar"><i style="width:${bud ? Math.min(100, spent / bud * 100) : (mo.plan ? spent / mo.plan * 100 : 0)}%"></i>${open && (bud || mo.plan) ? `<i class="o" style="width:${Math.min(100, open / (bud || mo.plan) * 100)}%"></i>` : ""}</div>
  <div class="g23r sm muted">${bud ? `<button class="lnk" data-a="budget">Budget ${eur(bud)}</button>` : `<button class="lnk" data-a="budget">Budget festlegen</button>`}<span>${f.pre ? "Eingeplant " + eur(mo.plan) : (f.done ? "Endstand " : "Prognose ") + eur(f.prog)}</span></div>
  <p class="xs muted g23o">Eingeplant ${eur(mo.plan)}${open ? " · noch offen " + eur(open) : ""}${bud ? ` · ${mo.rest >= 0 ? "frei " + eur(mo.rest) : eur(-mo.rest) + " über Budget"}` : ""}${f.pre ? " · Prognose ab dem ersten Reisetag" : bud && f.diff != null ? " · Prognose " + budTxt(f.diff) : ""}</p>
  <div class="g23w"><span class="xs muted">Diese Woche · ${eur(wsum)}</span><div class="wbars" role="img" aria-label="Ausgaben dieser Woche, ${eur(wsum)}">${wk.map((d, i) => `<span><span class="wb"><i class="${d === today ? "on" : ""}" style="height:${Math.max(4, Math.round(wv[i] / wmax * 64))}px"></i></span><small>${"MDMDFSS"[i]}</small></span>`).join("")}</div></div></div>`;
  const cats = Object.keys(mo.byCat).filter(c => mo.byCat[c].p).sort((a, b) => mo.byCat[b].p - mo.byCat[a].p);
  if (cats.length) h += `<div class="sec">Nach Kategorie</div>${ringCard(cats.map(c => [c, mo.byCat[c].p]), mo.plan, true)}`;
  const n = nets(), tr = transfers(n);
  h += `<div class="card setl">${!tr.length ? `<div class="setr">${sq("people", "#30B05A")}<span class="sp"><b>Ausgleich</b><span class="sm muted">Ihr seid ausgeglichen.</span></span></div>` : tr.map(x => `<div class="setr">${sq("people", "#30B05A")}<span class="sp"><b>Ausgleich</b><span class="sm muted">${esc(NAME(x.from))} überweist ${esc(NAME(x.to))}</span><span class="setamt"><b class="num">${eur2(x.amt)}</b>${isFx(FX.code) ? ` <small>${cad2(x.amt * r)}</small>` : ""}</span></span><button class="btn sbtn" data-a="payadd" data-from="${esc(x.from)}" data-to="${esc(x.to)}" data-amt="${x.amt}">Erledigen</button></div>`).join("")}
  ${tr.length > 1 ? `<p class="xs muted" style="margin-top:8px">So braucht es die wenigsten Überweisungen.</p>` : ""}${balDetail(n)}</div>`;
  h += `<div class="sec">Bargeld</div>${UI.cashOpen ? cashCard(true) : cashCard(false)}`;
  if (phase() === "reise") h += catDayCard(true);
  if (TIP_CUR.has(FX.code)) h += `<div class="card pcalc"><h3>Preis- und Trinkgeld-Rechner</h3><div class="inl"><input class="i" id="tipA" inputmode="decimal" placeholder="Preis in ${FX.sym} ohne Steuer" style="font-size:20px;font-weight:650" data-live="tip"></div>
  <label class="f"><span>Steuer</span><select class="i" id="tipX" data-live="tip">${taxOpts().map(([v, l], i) => `<option value="${v}"${i === 0 ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
  <div id="tipS">${taxLine(0, taxOpts()[0][0])}</div><div class="minis" id="tipR">${tipCells(0, taxOpts()[0][0])}</div>
  <p class="xs muted" style="margin-top:10px">${tipTax() ? "In Alberta kommt nur die GST von 5 % dazu, keine Provinzsteuer. " : FX.code === "CAD" ? "" : "Gesamt ohne Steuern, wenn du keine Steuer wählst. "}Trinkgeld rechnet man vom Betrag vor Steuer, üblich sind 15 bis 20 %. Im Laden ohne Trinkgeld: Zeile „Preis mit Steuer“.</p></div>`;
  } else if (gv === "bud") {
  h += cashCard(false);
  h += `<div class="card"><span class="sm muted">Eingeplant und Budget</span><div class="sum2"><span class="big">${eur2(mo.plan)}</span><small>${cad2(mo.plan * r)}</small></div>
  <div class="minis"><div><b>${eur(mo.paid)}</b><span>bezahlt</span></div><div><b>${eur(mo.plan - mo.paid)}</b><span>noch offen</span></div><button data-a="budget" style="text-align:left;background:var(--fill);border-radius:14px;padding:10px 12px"><b>${mo.budget ? eur(mo.budget) : "–"}</b><span style="font-size:12px;color:var(--mut);font-weight:600">Budget ${ic("pencil", "s")}</span></button></div>
  ${mo.budget ? `<div class="track" style="margin-top:14px"><i class="p" style="width:${Math.min(100, mo.plan / mo.budget * 100)}%"></i><i class="b" style="width:${Math.min(100, mo.paid / mo.budget * 100)}%"></i></div>
  <p class="sm" style="margin-top:10px">${mo.rest >= 0 ? `Tagesbudget <b>${eur(mo.daily)}</b> <span class="muted">${isFx(FX.code) ? `(${cad(mo.daily * r)}) ` : ""}für ${mo.days} Tage</span>` : `<span class="red">${eur(-mo.rest)} über dem Budget</span>`}</p>` : ""}</div>`;
  h += catDayCard(false) + fcCard(forecast()) + pathCard();
  const bs = books().filter(b => !b.ph && b.price);
  if (bs.length) h += `<div class="sec">Buchungen</div><div class="list">${bs.map(b => `<a class="it" href="#buchung/${esc(b.id)}" style="color:inherit"><span class="badge" style="background:${btc(b.ty)}">${ic(BT[b.ty].icon)}</span><div class="tx"><div class="t">${esc(b.t)}</div><div class="s">${esc(b.pay || "offen")}${b.pay === "Anzahlung" && depAmt(b) ? " · Rest " + fmt(restAmt(b), b.cur) + (b.restDue ? " bis " + fDs(b.restDue) : "") : ""}${b.vorOrt && b.pay !== "bezahlt" ? " · vor Ort" : ""}${b.who && (b.pay === "bezahlt" || depAmt(b)) ? " · " + esc(NAME(b.who)) : ""}</div></div><div style="text-align:right"><div class="num">${fmt(b.price, b.cur)}</div>${isFx(b.cur) ? `<div class="s num">${eur2(bookE(b))}</div>` : ""}</div></a>`).join("")}</div>`;
  } else {
  const all = exps(), t0 = trip(), dr = dayRef();
  h += cashCard(false) + `<div class="sec">Ausgaben <small>${all.length}</small></div>`;
  if (!all.length) h += emptyState("receipt", "Noch keine Ausgaben", "Hier landet, was ihr unterwegs bezahlt, vom Kaffee bis zum Tanken. Wer was teilt und wer wem etwas schuldet, rechnet die App.", "Erste Ausgabe erfassen", "expnew");
  const by = {};
  all.forEach(x => (by[x.date || ""] = by[x.date || ""] || []).push(x));
  Object.keys(by).sort().reverse().forEach(d => {
    const s = by[d].reduce((a, x) => a + expE(x), 0);
    const cmp = dr && d && d >= t0.d0 && d <= t0.d1 ? `<small class="dref${s > dr.ref + 0.005 ? " over" : ""}">${dr.kind === "budget" ? "von " + eur(dr.ref) : "Ø " + eur(dr.ref)}</small>` : "";
    h += `<div class="gh"><b>${d ? wd(d) + " " + fD(d) : "Ohne Datum"}</b><span class="ghv">${eur2(s)}${cmp}</span></div><div class="list">${by[d].map(x => `<div class="it" data-a="exp" data-id="${esc(x.id)}" data-lp="exp" role="button"><span class="badge">${ic(CAT_ICON[x.cat] || "tag")}</span><div class="tx"><div class="t">${esc(x.note || x.cat)}</div><div class="s">${esc(NAME(x.who))}${x.pm ? " · " + esc(x.pm) : ""}${notAll(splitOf(x)) ? " · " + esc(forText(splitOf(x))) : ""}${x.bar ? " · bar" : ""}${(x.files || []).length ? " · Beleg" : ""}</div></div><div style="text-align:right"><div class="num" style="font-weight:600">${fmt(x.amt, x.cur)}</div>${isFx(x.cur) ? `<div class="s num">${eur2(expE(x))}${x.ccEur ? " ✓" : ""}</div>` : ""}</div></div>`).join("")}</div>`;
  });
  h += `<button class="btn g" style="margin-top:22px" data-a="xlsx">${ic("share")}Als Excel-Tabelle exportieren</button>`;

  }
  return { title: "Geld", html: h, fab: () => expSheet() };
}
/** Montag bis Sonntag der Woche von d (ISO-Daten) */
function weekDays(d) { const x = new Date(d + "T12:00:00"), k = (x.getDay() + 6) % 7, out = []; for (let i = 0; i < 7; i++) { const y = new Date(x); y.setDate(x.getDate() - k + i); out.push(todayISO(y)); } return out; }
A.catgo = el => { haptic(); location.hash = "#kategorie/" + encodeURIComponent(el.dataset.c || ""); };
/* ---------- Kategorie (Design 2.3): Ring mit Anteil, Budget der Kategorie, alle Posten ---------- */
export function vCat(c) {
  const mo = money(), x = mo.byCat[c] || { p: 0, b: 0 }, share = mo.plan ? x.p / mo.plan : 0, cb = +(main().catBud || {})[c] || 0, R0 = 44, C = 2 * Math.PI * R0;
  const cats = trip().lists.cats, catOf = e => cats.includes(e.cat) ? e.cat : "Sonstiges";
  const ex = exps().filter(e => catOf(e) === c).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const bs = books().filter(b => !b.ph && b.price && bookCat(b) === c);
  let h = head(c) + `<div class="card catc"><svg class="ring" viewBox="0 0 120 120" role="img" aria-label="${esc(c)}: ${Math.round(share * 100)} Prozent aller Kosten"><circle cx="60" cy="60" r="${R0}" fill="none" class="rtrk" stroke-width="14"/><circle cx="60" cy="60" r="${R0}" fill="none" stroke="${catC(c)}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(C * share).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/><text x="60" y="67" text-anchor="middle" class="rv">${Math.round(share * 100)} %</text></svg>
  <div class="sp"><div class="big">${eur(x.p)}</div><div class="sm muted">${cb ? `von ${eur(cb)} Budget` : `<button class="lnk" data-a="catbud">Budget festlegen</button>`}</div><div class="xs muted" style="margin-top:4px">Anteil an allen Kosten · ${eur(x.b)} bezahlt</div>${cb ? `<div class="g23bar" style="margin-top:8px"><i style="width:${Math.min(100, x.p / cb * 100)}%${x.p > cb ? ";background:var(--red)" : ""}"></i></div>` : ""}</div></div>`;
  if (bs.length) h += `<div class="sec">Buchungen</div><div class="list">${bs.map(b => `<a class="it" href="#buchung/${esc(b.id)}" style="color:inherit"><span class="badge" style="background:${btc(b.ty)}">${ic(BT[b.ty].icon)}</span><div class="tx"><div class="t">${esc(b.t)}</div><div class="s">${esc(b.pay || "offen")}</div></div><span class="amt">${eur(bookE(b))}</span></a>`).join("")}</div>`;
  if (ex.length) h += `<div class="sec">Ausgaben <small>${ex.length}</small></div><div class="list">${ex.map(e => `<div class="it" data-a="exp" data-id="${esc(e.id)}" data-lp="exp" role="button"><span class="badge" style="background:${catC(c)}">${ic(CAT_ICON[c] || "tag")}</span><div class="tx"><div class="t">${esc(e.note || c)}</div><div class="s">${e.date ? fD(e.date) : "ohne Datum"}${e.who ? " · " + esc(NAME(e.who)) : ""}</div></div><span class="amt">${eur2(expE(e))}</span></div>`).join("")}</div>`;
  if (!bs.length && !ex.length) h += `<div class="empty">${ic(CAT_ICON[c] || "tag", "l")}<br>Noch nichts in dieser Kategorie.</div>`;
  return { title: c, html: h, fab: () => expSheet(null, { cat: c }), fabT: "Ausgabe in " + c };
}
/* ---------- Prognose (Q13): nur aus den Ausgaben hochgerechnet ---------- */
const budTxt = d => d < 0 ? `<span class="warn">${eur(-d)} über dem Budget</span>` : `<span class="okc">${eur(d)} unter dem Budget</span>`;
function fcLine(f) {
  if (f.pre) return `<p class="fcl sm muted">${ic("timeline", "s")}Prognose ab dem ersten Reisetag</p>`;
  return `<p class="fcl sm">${ic("timeline", "s")}<span>${f.done ? "Endstand" : "Prognose"} <b>${eur(f.prog)}</b>${f.budget ? " · " + budTxt(f.diff) : ""}</span></p>`;
}
function fcCard(f) {
  if (f.pre) return `<div class="card fcc"><h3>Prognose</h3><p class="sm muted" style="margin:0">Prognose ab dem ersten Reisetag. Dann rechnet die App aus euren Ausgaben vor Ort hoch: Buchungen plus bisherige Ausgaben plus Tagesschnitt mal verbleibende Tage.</p>
  <div class="minis" style="margin-top:12px"><div><b>${eur(f.B)}</b><span>Buchungen</span></div><div><b>${eur(f.spent)}</b><span>Ausgaben bisher</span></div><div><b>${f.tripDays}</b><span>Reisetage</span></div></div></div>`;
  return `<div class="card fcc"><h3>${f.done ? "Endstand" : "Prognose"}</h3><div class="sum2"><span class="big">${eur(f.prog)}</span>${isFx(FX.code) ? `<small>${cad(f.prog * rate())}</small>` : ""}</div>
  ${f.budget ? `<p class="sm" style="margin:4px 0 0">Budget ${eur(f.budget)} · ${budTxt(f.diff)}</p>` : ""}
  <div class="minis" style="margin-top:12px"><div><b>${eur(f.B)}</b><span>Buchungen</span></div><div><b>${eur(f.spent)}</b><span>Ausgaben bisher</span></div><div><b>${eur(f.avg)}</b><span>Ø pro Tag</span></div></div>
  <p class="xs muted" style="margin-top:10px">Nur aus den Ausgaben hochgerechnet: Tagesschnitt der ersten ${f.elapsed} ${f.elapsed === 1 ? "Tags" : "Tage"} mal ${f.rest} verbleibende ${f.rest === 1 ? "Tag" : "Tage"}.</p></div>`;
}

/* ---------- Diagramme (R8): eigenes SVG, Farben aus dem Erscheinungsbild ---------- */
function ringCard(parts, total, tap) {
  const R0 = 62, C = 2 * Math.PI * R0, sum = parts.reduce((a, [, v]) => a + v, 0) || 1, gap = parts.length > 1 ? 2.2 : 0;
  let off = 0;
  const segs = parts.map(([c, v]) => { const L = Math.max(0, v / sum * C - gap); const el = `<circle r="${R0}" cx="80" cy="80" fill="none" stroke="${catC(c)}" stroke-width="20" stroke-dasharray="${L.toFixed(2)} ${(C - L).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"${tap ? ` data-a="catgo" data-c="${esc(c)}" class="rseg"` : ""}><title>${esc(c)}: ${eur(v)}</title></circle>`; off += v / sum * C; return el; }).join("");
  return `<div class="card ringc"><svg class="ring" viewBox="0 0 160 160" role="img" aria-label="Kosten nach Kategorie, gesamt ${eur(total)}"><circle r="${R0}" cx="80" cy="80" fill="none" class="rtrk" stroke-width="20"/><g transform="rotate(-90 80 80)">${segs}</g><text x="80" y="78" text-anchor="middle" class="rv">${eur(total)}</text><text x="80" y="98" text-anchor="middle" class="rl">eingeplant</text></svg>
  ${tap ? `<div class="rleg rtap">${parts.map(([c, v]) => `<button type="button" data-a="catgo" data-c="${esc(c)}"><i style="background:${catC(c)}"></i><span class="sp">${esc(c)}</span><b>${eur(v)}</b></button>`).join("")}</div>`
    : `<div class="rleg">${parts.slice(0, 6).map(([c, v]) => `<span><i style="background:${catC(c)}"></i>${esc(c)}<b>${Math.round(v / sum * 100)} %</b></span>`).join("")}</div>`}</div>`;
}
function pathCard() {
  const f = forecast(), P = moneyPath(), t = trip(), N = P.days.length;
  if (f.pre || !P.pts.length) return "";
  const W = 320, H = 150, L = 8, Rr = 8, T = 14, B = 22;
  const top = Math.max(f.budget || 0, f.prog || 0, P.pts[P.pts.length - 1][1]) * 1.08 || 1;
  const x = i => L + (N > 1 ? i / (N - 1) : 0) * (W - L - Rr), y = v => T + (1 - v / top) * (H - T - B);
  const pts = P.pts.map(([, v], i) => [x(i), y(v)]);
  const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const area = line + ` L${pts[pts.length - 1][0].toFixed(1)} ${H - B} L${pts[0][0].toFixed(1)} ${H - B} Z`;
  const last = pts[pts.length - 1];
  const fc = !f.done && f.rest ? `<path d="M${last[0].toFixed(1)} ${last[1].toFixed(1)} L${x(N - 1).toFixed(1)} ${y(f.prog).toFixed(1)}" class="pfc"/>` : "";
  const bud = f.budget ? `<line x1="${L}" x2="${W - Rr}" y1="${y(f.budget).toFixed(1)}" y2="${y(f.budget).toFixed(1)}" class="pbud"/><text x="${W - Rr}" y="${(y(f.budget) - 5).toFixed(1)}" text-anchor="end" class="pbt">Budget ${eur(f.budget)}</text>` : "";
  return `<div class="card pathc"><h3>Verlauf<span class="sm">${eur(last ? P.pts[P.pts.length - 1][1] : 0)}</span></h3>
  <svg class="path" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kosten kumuliert über die Reisetage"><defs><linearGradient id="pg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pgs0"/><stop offset="1" class="pgs1"/></linearGradient></defs>
  <line x1="${L}" x2="${W - Rr}" y1="${H - B}" y2="${H - B}" class="pax"/>${bud}<path d="${area}" fill="url(#pg1)"/><path d="${line}" class="pln"/>${fc}<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4" class="pdot"/>
  <text x="${L}" y="${H - 6}" class="ptx">${fDs(t.d0)}</text><text x="${W - Rr}" y="${H - 6}" text-anchor="end" class="ptx">${fDs(t.d1)}</text></svg>
  <p class="xs muted" style="margin-top:6px">Buchungen und Ausgaben zusammengezählt, Tag für Tag.${fc ? " Gestrichelt: Prognose bis Reiseende." : ""}</p></div>`;
}

/* ---------- Bargeld-Kasse (R11): eine gemeinsame Kasse in Reisewährung ---------- */
const fxc = () => isFx(FX.code) ? FX.code : "EUR";
function cashCard(full) {
  const c = cashBal(), bal = `<b class="num${c.bal < -0.005 ? " red" : ""}">${fmt(c.bal, fxc())}</b>`;
  if (!full) return `<button class="cashbar" data-a="gvcash">${sq("wallet", "#30B05A")}<span class="sp">Bargeld-Kasse</span>${bal}${ic("right", "s chev")}</button>`;
  const L = cashs();
  return `<div class="card cashc" id="cashC"><h3>Bargeld-Kasse</h3><div class="sum2"><span class="big">${fmt(c.bal, fxc())}</span><small>Bestand</small></div>
  <p class="xs muted" style="margin:2px 0 10px">${fmt(c.inn, fxc())} abgehoben · ${fmt(c.out, fxc())} bar ausgegeben</p>
  ${L.length ? `<div class="list" style="background:var(--fill)">${L.slice(0, UI.cashAll ? 999 : 4).map(x => `<div class="it" style="background:none" data-a="cash" data-id="${esc(x.id)}" data-lp="cash" role="button"><span class="badge">${ic("wallet")}</span><div class="tx"><div class="t">${esc(x.note || "Abhebung")}</div><div class="s">${x.date ? fD(x.date) : "ohne Datum"}${x.who ? " · " + esc(NAME(x.who)) : ""}</div></div><b class="num">${fmt(x.amt, x.cur)}</b></div>`).join("")}</div>${L.length > 4 ? `<button class="lnk" data-a="cashall" style="margin-top:8px">${UI.cashAll ? "Weniger zeigen" : "Alle " + L.length + " Abhebungen"}</button>` : ""}` : `<p class="sm muted" style="margin:0">Noch keine Abhebung. Ausgaben mit „Bar bezahlt“ werden vom Bestand abgezogen.</p>`}
  <button class="btn t" style="margin-top:12px" data-a="cashadd">${ic("plus")}Abhebung eintragen</button></div>`;
}
A.gvcash = () => { UI.gv = "ueb"; UI.cashOpen = 1; haptic(); setTimeout(() => document.getElementById("cashC")?.scrollIntoView({ block: "center", behavior: "smooth" }), 120); };
A.cashall = () => { UI.cashAll = !UI.cashAll; haptic(); };
A.cashadd = () => cashSheet();
A.cash = (el, id) => cashSheet(id);
A.cashdel = async (el, id) => { closeSheet(true); if (!(await confirmDel("Diese Abhebung löschen?"))) return; remove(id); toast("Abhebung gelöscht", { undo: () => restore(id) }); };
export function cashSheet(id) {
  const me = ME() || PERS()[0];
  const x = id ? get(id) : { amt: "", cur: fxc(), date: todayISO(), who: me, note: "" };
  if (!x) return;
  const curs = [...new Set([fxc(), isFx(x.cur) ? x.cur : "EUR", "EUR"])];
  sheet({
    title: id ? "Abhebung" : "Bargeld abgehoben",
    body: `<div class="amt"><input name="amt" inputmode="decimal" placeholder="0" value="${id ? nf(x.amt) : ""}" autofocus aria-label="Betrag" autocomplete="off"><span class="cu" id="cuC">${esc(curSym(x.cur))}</span></div>
    <input type="hidden" name="cur" value="${esc(x.cur)}">${curs.length > 1 ? `<div class="seg" style="max-width:220px;margin:8px auto 14px">${curs.map(c => `<button type="button" class="${x.cur === c ? "on" : ""}" data-a="pick" data-n="cur" data-v="${esc(c)}">${esc(curSym(c))}</button>`).join("")}</div>` : ""}
    <span class="f"><span>Abgehoben von</span></span>${picks("who", whoList(x.who), x.who, v => NAME(v) + (v === me ? " (ich)" : ""))}
    <div class="two"><label class="f"><span>Datum</span><input class="i" type="date" name="date" value="${esc(x.date || todayISO())}"></label><label class="f"><span>Notiz oder Ort</span><input class="i" name="note" value="${esc(x.note || "")}" maxlength="60" placeholder="z. B. Automat Banff"></label></div>
    <p class="xs muted" style="margin:10px 4px 0">Das Geld kommt in die gemeinsame Kasse. Ausgaben mit „Bar bezahlt“ werden davon abgezogen.</p>
    ${id ? `<button type="button" class="btn d" style="margin-top:16px" data-a="cashdel" data-id="${esc(id)}">${ic("trash")}Abhebung löschen</button>` : ""}`,
    onOpen: r => r.addEventListener("k27:pick", () => { r.querySelector("#cuC").textContent = curSym(fv(r, "cur")); }),
    save: r => {
      const amt = parseAmt(fv(r, "amt"));
      if (!(amt > 0)) { toast("Bitte einen Betrag eingeben"); return false; }
      const o = { amt, cur: fv(r, "cur"), who: fv(r, "who"), date: fv(r, "date") || todayISO(), note: fv(r, "note") };
      if (id) patch(id, o); else add("cash", o);
      toast(id ? "Gespeichert" : "Abhebung eingetragen");
    }
  });
}

/** Für wen ein Posten ist, als Text */
const notAll = parts => { const ps = PERS(); return parts.length !== ps.length || !ps.every(q => parts.includes(q)); };
function forText(parts) {
  if (!notAll(parts)) return PERS().length === 2 ? "geteilt" : "für alle";
  return (parts.length === 1 ? "nur für " : "für ") + parts.map(NAME).join(", ");
}
/** Aufschlüsselung: welche Posten den Ausgleich ergeben, rechts die Wirkung für mich. Antippen öffnet den Posten. */
function balDetail(n) {
  const me = PERS().includes(ME()) ? ME() : PERS()[0], lp = legacyPay();
  const items = costItems().filter(o => !(o.parts.length === 1 && o.parts[0] === o.who)), ps = pays().filter(y => !(lp && y.id === "pay_v1"));
  if (!items.length && !ps.length && !lp) return "";
  let h = `<button type="button" class="lnk bdtog" data-a="baltog" aria-expanded="${!!UI.balOpen}">${UI.balOpen ? "Aufschlüsselung ausblenden" : "Woraus sich das ergibt"}${ic(UI.balOpen ? "up" : "down", "s")}</button>`;
  if (!UI.balOpen) return h;
  const sg = v => Math.abs(v) < 0.005 ? "0,00 €" : (v > 0 ? "+ " : "− ") + eur2(Math.abs(v));
  const you = me === ME() ? "dich" : NAME(me);
  h += `<div class="bdet"><p class="xs muted" style="padding:8px 0 4px">Rechts steht, was der Posten für ${esc(you)} bedeutet: + bekommst du zurück, − zahlst du.</p>`;
  items.sort((x, y) => (x.date || "").localeCompare(y.date || "")).forEach(o => {
    const paid = `${esc(NAME(o.who))} ${o.dep ? "Anzahlung" : "bezahlt"} ${fmt(o.amt, o.cur)}${isFx(o.cur) ? ` (${eur2(o.v)})` : ""}`;
    const inner = `<div class="tx"><div class="t">${esc(o.t || (o.kind === "book" ? "Buchung" : "Ausgabe"))}</div><div class="s">${paid} · ${esc(forText(o.parts))}</div></div><div class="v"><b>${sg(effOn(o, me))}</b></div>`;
    h += o.kind === "book" ? `<a class="bi" href="#buchung/${esc(o.id)}">${inner}</a>` : `<div class="bi" data-a="exp" data-id="${esc(o.id)}" role="button">${inner}</div>`;
  });
  const payRow = (y, act) => { const e = y.from === me ? y.amt : y.to === me ? -y.amt : 0; return `<div class="bi" ${act} role="button"><div class="tx"><div class="t">Ausgleich${y.date ? " am " + fD(y.date) : ""}</div><div class="s">${esc(NAME(y.from))} an ${esc(NAME(y.to))} ${eur2(y.amt)} · antippen zum Zurücknehmen</div></div><div class="v"><b>${sg(e)}</b></div></div>`; };
  if (lp) h += payRow(lp, `data-a="unsettle"`);
  ps.forEach(y => { h += payRow({ from: y.from, to: y.to, amt: +y.amt || 0, date: y.date }, `data-a="paydel" data-id="${esc(y.id)}"`); });
  h += Object.keys(n).filter(q => PERS().includes(q) || Math.abs(n[q]) >= 0.005).map(q => `<div class="bi tot"><div class="tx"><div class="t">${esc(NAME(q))}</div></div><div class="v"><b>${Math.abs(n[q]) < 0.5 ? "ausgeglichen" : (n[q] > 0 ? "bekommt " : "zahlt ") + eur2(Math.abs(n[q]))}</b></div></div>`).join("");
  return h + `</div>`;
}
A.baltog = () => { UI.balOpen = !UI.balOpen; haptic(); };
/* Trinkgeld-Rechner nur, wo Trinkgeld vom Betrag vor Steuer üblich ist; Steuer nur für Alberta bekannt (5 % GST) */
const TIP_CUR = new Set(["CAD", "USD"]);
const tipTax = () => FX.code === "CAD" && trip().awayTz === "America/Edmonton" ? 0.05 : 0;
/* F19: Steuersätze zur Auswahl (Kanada nach Provinz, USA je nach Ort), Standard aus der Zeitzone des Reiseziels */
function taxOpts() {
  const L = FX.code === "CAD"
    ? [["5", "5 % GST (Alberta)"], ["5", "5 % GST (BC im Restaurant)"], ["12", "12 % GST + PST (BC im Laden)"], ["13", "13 % HST (Ontario)"], ["14", "14 % HST (Nova Scotia)"], ["15", "15 % HST (NB, NL, PEI)"], ["14.975", "14,975 % (Québec)"], ["0", "Keine Steuer"]]
    : [["0", "Keine Steuer"], ["6", "6 %"], ["7", "7 %"], ["8", "8 %"], ["9", "9 %"], ["10", "10 %"]];
  // F28: Steuer aus den Reise-Einstellungen zuerst
  const tx = trip().tax;
  if (tx != null) { const i = L.findIndex(([v]) => +v === tx); if (i > 0) L.unshift(L.splice(i, 1)[0]); else if (i < 0) L.unshift([String(tx), String(tx).replace(".", ",") + " % (Reise)"]); }
  return L;
}
const eurOf = v => isFx(FX.code) ? v / rate() : v;
function taxLine(v, tx) { const t = v * (+tx || 0) / 100; return `<p class="sm pcl"><span>Preis mit Steuer</span><b class="num">${nf(v + t)} ${esc(FX.sym)}</b><span class="muted">≈ ${eur2(eurOf(v + t))}</span></p>`; }
function tipCells(v, tx = tipTax() * 100) { const t = v * (+tx || 0) / 100; return [15, 18, 20].map(p => `<div><b>${nf(v * (1 + p / 100) + t)}</b><span>≈ ${eur(eurOf(v * (1 + p / 100) + t))}</span><span class="tipd">${p} % = ${nf(v * p / 100)}</span></div>`).join(""); }
export function liveTip(inp) {
  const box = inp.closest(".card") || document, a = box.querySelector("#tipA"), x = box.querySelector("#tipX");
  const v = parseAmt(a ? a.value : "") || 0, tx = x ? x.value : tipTax() * 100;
  const r = box.querySelector("#tipR"), s0 = box.querySelector("#tipS");
  if (r) r.innerHTML = tipCells(v, tx); if (s0) s0.innerHTML = taxLine(v, tx);
}

/* ---------- F6: Betrag und Datum vom Beleg lesen (Texterkennung auf dem Gerät) ----------
   tesseract.js liegt selbst gehostet unter js/vendor/tesseract/ (ca. 6 MB, Englisch) und wird erst beim ersten
   „Beleg lesen“ geladen, nicht in SHELL. Ergebnis ist nur ein Vorschlag: Betrag und Datum werden eingetragen und markiert. */
const TV = "js/vendor/tesseract/";
let tessP = null, tessW = null;
function loadTess() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return tessP || (tessP = new Promise((res, rej) => { const s = document.createElement("script"); s.src = TV + "tesseract.min.js"; s.onload = () => res(window.Tesseract); s.onerror = () => { tessP = null; rej(new Error("laden")); }; document.head.appendChild(s); }));
}
async function ocrWorker(onP) {
  if (tessW) return tessW;
  const T = await loadTess(), base = new URL(TV, location.href).href;
  tessW = await T.createWorker("eng", 1, { workerPath: base + "worker.min.js", corePath: base + "tesseract-core-simd-lstm.js", langPath: base.replace(/\/$/, ""), workerBlobURL: false, gzip: true, logger: m => onP && onP(m) });
  return tessW;
}
/** Bild für die Erkennung: verkleinern, Graustufen, Kontrast hoch */
async function prepImg(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const v = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114, w = Math.max(0, Math.min(255, (v - 128) * 1.5 + 140)); p[i] = p[i + 1] = p[i + 2] = w; }
    g.putImageData(d, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
/** Summe und Datum aus dem erkannten Text. Summen-Zeile (Total, Summe …, nicht Subtotal) vor größtem Betrag. */
export function parseReceipt(text, year) {
  const lines = String(text || "").split(/\n/).map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const AM = /(?:^|[^\d])(\d{1,4}(?:[.,\s]\d{3})*[.,]\s?\d{2})(?!\d)/g;
  const amts = l => { const o = []; let m; AM.lastIndex = 0; while ((m = AM.exec(l))) { const v = parseAmt(m[1].replace(/\s/g, "").replace(/^(\d+)[.,](\d{3})[.,](\d{2})$/, "$1$2.$3")); if (v > 0 && v < 100000) o.push(v); } return o; };
  const TOT = /\b(grand total|total|amount due|amount|balance due|balance|summe|gesamt(?:betrag)?|zu zahlen|betrag|bar|visa|mastercard|debit)\b/i, NOT = /(sub-?\s?total|zwischensumme|tax|gst|pst|hst|mwst|tip|change|rückgeld|cash back|saved|savings|discount)/i;
  let amt = null, how = "";
  for (const pri of [/\b(grand total|total|amount due|balance due|summe|gesamtbetrag|gesamt|zu zahlen)\b/i, TOT]) {
    const cand = lines.filter(l => pri.test(l) && !NOT.test(l)).map(l => amts(l)).filter(a => a.length).map(a => a[a.length - 1]);
    if (cand.length) { amt = Math.max(...cand); how = "Summe"; break; }
  }
  if (amt == null) { const all = lines.flatMap(l => NOT.test(l) ? [] : amts(l)); if (all.length) { amt = Math.max(...all); how = "größter Betrag"; } }
  const D = findDates(lines.join("\n"), year).filter(d => d.iso >= (year - 1) + "-01-01" && d.iso <= (year + 1) + "-12-31");
  const curm = (lines.join(" ").match(/\b(CAD|USD|EUR)\b|€|CA\$|C\$|US\$/) || [])[0] || "";
  return { amt, date: D.length ? D[0].iso : "", how, cur: /€|EUR/.test(curm) ? "EUR" : /CAD|CA\$|C\$/.test(curm) ? "CAD" : /USD|US\$/.test(curm) ? "USD" : "" };
}
A.rcpt = el => {
  const r = el.closest(".sh-b"), f = r._rcptPhoto && r._rcptPhoto();
  if (f) return rcptRun(r, f);
  r.querySelector("[data-rcpt]").click();
};
async function rcptRun(r, file) {
  const btn = r.querySelector("#rcptB"), lab = btn.querySelector("span"), set = t => { lab.textContent = t; };
  if (btn.disabled) return;
  btn.disabled = true; set("Lese Beleg …");
  try {
    const w = await ocrWorker(m => { if (m.status === "recognizing text") set("Lese Beleg … " + Math.round((m.progress || 0) * 100) + " %"); else if (/load|initializ/.test(m.status || "")) set("Lade Texterkennung …"); });
    const img = await prepImg(file), { data } = await w.recognize(img);
    const t = trip(), res = parseReceipt(data.text, +t.d0.slice(0, 4));
    if (res.amt == null) { set("Beleg lesen"); toast("Kein Betrag erkannt. Bitte von Hand eintragen."); return; }
    const a = r.querySelector('[name="amt"]'); a.value = nf(res.amt); a.classList.add("sugg"); a.dispatchEvent(new Event("input", { bubbles: true }));
    if (res.cur && r.querySelector(`[data-a="pick"][data-n="cur"][data-v="${CSS.escape(String(res.cur))}"]`) && fv(r, "cur") !== res.cur) r.querySelector(`[data-a="pick"][data-n="cur"][data-v="${CSS.escape(String(res.cur))}"]`).click();
    if (res.date) { const d = r.querySelector('[name="date"]'); if (d) { d.value = res.date; d.classList.add("sugg"); d.dispatchEvent(new Event("change", { bubbles: true })); } }
    set("Vorschlag: " + nf(res.amt) + (res.date ? " · " + fD(res.date) : ""));
    haptic(); toast("Vorschlag vom Beleg (" + res.how + "). Bitte prüfen.");
  } catch (e) { set("Beleg lesen"); toast(navigator.onLine ? "Texterkennung gerade nicht möglich" : "Texterkennung braucht beim ersten Mal Internet"); }
  finally { btn.disabled = false; }
}

/* ---------- F7: Tagesbudget je Kategorie ---------- */
function catDayCard(compact) {
  const L = catBudgets();
  if (!L.length) return compact ? "" : `<div class="card cbc"><h3>Tagesbudget nach Kategorie</h3><p class="sm muted" style="margin:0">Lege für Kategorien wie Essen oder Sprit ein Budget fest. Unterwegs zeigt die App dann, wie viel pro Tag noch übrig ist.</p><button class="btn t" style="margin-top:12px" data-a="catbud">${ic("pencil")}Kategorie-Budgets festlegen</button></div>`;
  const row = x => {
    const pct = x.bud ? Math.min(100, Math.max(0, x.used / x.bud * 100)) : 0, over = x.rest < -0.005, tl = x.todayLeft;
    const main = x.on ? `<b class="num${tl < -0.005 ? " red" : ""}">${tl < -0.005 ? "−" + eur(-tl) : eur(tl)}</b><span class="xs muted">heute noch · von ${eur(x.perDay)}</span>` : x.left ? `<b class="num">${eur(x.perDay)}</b><span class="xs muted">pro Tag</span>` : `<b class="num${over ? " red" : ""}">${eur(Math.abs(x.rest))}</b><span class="xs muted">${over ? "drüber" : "übrig"}</span>`;
    return `<div class="cell catr cbr" style="--c:${catC(x.c)}">${sq(CAT_ICON[x.c] || "tag", catC(x.c))}<span class="sp">${esc(x.c)}<span class="bar"><i style="width:${pct}%${over ? ";background:var(--red)" : ""}"></i></span><span class="xs muted">${eur(x.used)} von ${eur(x.bud)}${over ? " · " + eur(-x.rest) + " drüber" : ""}</span></span><span class="v">${main}</span></div>`;
  };
  return `<div class="sec">${compact ? "Heute nach Kategorie" : "Tagesbudget nach Kategorie"}${compact ? "" : `<button class="lnk" data-a="catbud" style="margin-left:auto">Bearbeiten</button>`}</div><div class="list cbl">${L.map(row).join("")}</div>
  ${compact ? "" : `<p class="foot">Pro Tag = Rest des Kategorie-Budgets durch die verbleibenden Reisetage${L[0].on ? " (mit heute)" : ""}. Buchungen zählen mit.</p>`}`;
}
A.catbud = () => {
  const cats = trip().lists.cats, cb = main().catBud || {}, n = dd(trip().d0, trip().d1) + 1;
  sheet({
    title: "Budget je Kategorie",
    body: `<p class="sm muted" style="margin:0 4px 12px">Betrag in Euro für die ganze Reise (${n} Tage). Leer lassen heißt: kein eigenes Budget.</p>
    <div class="list" style="background:var(--fill)">${cats.map(c => `<label class="cell" style="background:none">${sq(CAT_ICON[c] || "tag", catC(c))}<span class="sp">${esc(c)}</span><input class="i" style="width:110px;text-align:right" inputmode="decimal" name="cb_${esc(c)}" value="${+cb[c] ? nf(cb[c], 0) : ""}" placeholder="€"></label>`).join("")}</div>`,
    save: r => {
      const o = {};
      cats.forEach(c => { const v = parseAmt(fv(r, "cb_" + c)); if (v > 0) o[c] = Math.round(v * 100) / 100; });
      setCfg("main", { catBud: o });
      toast(Object.keys(o).length ? "Kategorie-Budgets gespeichert" : "Kategorie-Budgets entfernt");
    }
  });
};

/* ---------- Ausgabe erfassen (wie Apple Cash) ---------- */
const picks = (n, arr, val, lab) => `<input type="hidden" name="${n}" value="${esc(val)}"><div class="chips" data-pick="${n}">${arr.map(v => `<button type="button" class="chip${v === val ? " on" : ""}" data-a="pick" data-n="${n}" data-v="${esc(v)}">${esc(lab ? lab(v) : v)}</button>`).join("")}</div>`;
export function expSheet(id, pre = {}) {
  const photo = pre.photo || null; pre = Object.assign({}, pre); delete pre.photo;
  const t = trip(), me = ME() || PERS()[0];
  const x = id ? get(id) : Object.assign({ cur: phase() === "vor" || !isFx(FX.code) ? "EUR" : FX.code, cat: "Essen und Trinken", who: me, pm: (t.pmDefault || {})[me] || t.lists.pms[0], split: PERS(), date: todayISO() }, pre);
  if (!x) return;
  const cats = t.lists.cats;
  const body = `<div class="amt"><input name="amt" inputmode="decimal" placeholder="0" value="${id ? nf(x.amt) : ""}" autofocus aria-label="Betrag" autocomplete="off"><span class="cu" id="cuL">${esc(curSym(x.cur))}</span></div>
  <p class="sm muted" id="conv" style="text-align:center;min-height:20px"></p>
  <div class="rcpt"><button type="button" class="gbtn" data-a="rcpt" id="rcptB">${ic("receipt", "s")}<span>Beleg lesen</span></button><input type="file" accept="image/*" capture="environment" hidden data-rcpt="1"></div>
  <input type="hidden" name="cur" value="${esc(x.cur)}">${isFx(FX.code) || isFx(x.cur) ? `<div class="seg" style="max-width:220px;margin:8px auto 14px">${[isFx(x.cur) ? x.cur : FX.code, "EUR"].map(c => `<button type="button" class="${x.cur === c ? "on" : ""}" data-a="pick" data-n="cur" data-v="${esc(c)}">${esc(curSym(c))}</button>`).join("")}</div>` : `<div style="height:10px"></div>`}
  <span class="f"><span>Kategorie</span></span><input type="hidden" name="cat" value="${esc(x.cat)}"><div class="catg" data-pick="cat">${cats.map(c => `<button type="button" class="${c === x.cat ? "on" : ""}" data-a="pick" data-n="cat" data-v="${esc(c)}">${ic(CAT_ICON[c] || "tag")}${esc(c)}</button>`).join("")}</div>
  <span class="f"><span>Bezahlt von</span></span>${picks("who", whoList(x.who), x.who, v => NAME(v) + (v === me ? " (ich)" : ""))}
  <span class="f"><span>Zahlungsmittel</span></span>${picks("pm", t.lists.pms, x.pm)}
  <label class="row" style="margin-top:14px"><span class="sp">Bar bezahlt <span class="xs muted">(aus der Bargeld-Kasse)</span></span><input type="checkbox" name="bar" ${(x.bar != null ? x.bar : /^bar\b/i.test(x.pm || "")) ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--acc)"></label>
  <span class="f"><span>Für wen</span></span>${splitPicks(splitOf(x))}
  <div class="two"><label class="f"><span>Datum</span><input class="i" type="date" name="date" value="${esc(x.date || todayISO())}"></label><label class="f"><span>Notiz oder Ort</span><input class="i" name="note" value="${esc(x.note || "")}" maxlength="80" placeholder="optional"></label></div>
  <label class="f" id="ccW"${isFx(x.cur) ? "" : " hidden"}><span>Echter Betrag laut Kreditkarte in €</span><input class="i" name="ccEur" inputmode="decimal" value="${x.ccEur ? nf(x.ccEur) : ""}" placeholder="optional, überschreibt den Kurs"></label>
  ${id ? `<div class="card" style="margin-top:16px;background:var(--fill)"><h3>Beleg</h3>${filesBlock(x, "Beleg hinzufügen")}</div><button type="button" class="btn d" style="margin-top:12px" data-a="expdel" data-id="${esc(id)}">${ic("trash")}Ausgabe löschen</button>`
      : `<label class="btn t" style="margin-top:16px">${ic("camera")}<span id="belegL">${photo ? "Foto ausgewählt ✓" : "Belegfoto aufnehmen"}</span><input type="file" accept="image/*" capture="environment" name="beleg" hidden></label>`}`;
  sheet({
    title: id ? "Ausgabe" : (pre.title || "Neue Ausgabe"), body,
    onOpen: r => {
      const upd = () => { const v = parseAmt(fv(r, "amt")), cur = fv(r, "cur"); r.querySelector("#cuL").textContent = curSym(cur); r.querySelector("#ccW").hidden = !isFx(cur); r.querySelector("#conv").textContent = v > 0 && isFx(FX.code) ? (isFx(cur) ? "≈ " + eur2(v / rate()) : "≈ " + cad2(v * rate())) : ""; };
      r.addEventListener("input", upd); r.addEventListener("k27:pick", upd); upd();
      // Zahlungsmittel „Bar …“ schaltet „Bar bezahlt“ mit um
      r.addEventListener("k27:pick", e => { if (e.detail && e.detail.n === "pm") { const c = r.querySelector('[name="bar"]'); if (c) c.checked = /^bar\b/i.test(e.detail.v || ""); } });
      const bl = r.querySelector('[name="beleg"]'); if (bl) bl.onchange = () => { r.querySelector("#belegL").textContent = bl.files.length ? "Foto ausgewählt ✓" : "Belegfoto aufnehmen"; };
      // F6: Beleg lesen. Vorhandenes Foto (Kamera-Knopf oder Belegfeld) zuerst, sonst neues Foto
      r._rcptPhoto = () => (bl && bl.files[0]) || photo || null;
      const ri = r.querySelector("[data-rcpt]"); ri.onchange = () => { const f = ri.files[0]; ri.value = ""; if (f) { if (bl && !bl.files.length) { try { const dt = new DataTransfer(); dt.items.add(f); bl.files = dt.files; bl.onchange(); } catch (e) { } } rcptRun(r, f); } };
    },
    save: async r => {
      const amt = parseAmt(fv(r, "amt"));
      if (!(amt > 0)) { toast("Bitte einen Betrag eingeben"); return false; }
      const cur = fv(r, "cur");
      const parts = fv(r, "split").split(",").filter(Boolean);
      if (!parts.length) { toast("Bitte wählen, für wen die Ausgabe ist"); return false; }
      const o = { amt, cur, cat: fv(r, "cat"), who: fv(r, "who"), pm: fv(r, "pm"), split: splitVal(parts), date: fv(r, "date") || todayISO(), note: fv(r, "note"), bar: !!fv(r, "bar") };
      if (!id || !x.rate) o.rate = rate();
      const cc = parseAmt(fv(r, "ccEur")); o.ccEur = isFx(cur) && cc > 0 ? cc : null;
      const bl = r.querySelector('[name="beleg"]');
      if (bl && bl.files.length) o.files = [await addFile(bl.files[0])];
      else if (photo && !id) o.files = [await addFile(photo)];
      if (pre.bid) o.bid = pre.bid;
      if (pre.tid) o.tid = pre.tid;
      if (id) patch(id, o); else { const nid = add("exp", o); if (pre.tid && nid) patch(pre.tid, { exp: nid }); if (pre.after) return void pre.after(nid); }
      toast(id ? "Gespeichert" : "Ausgabe erfasst");
    }
  });
}
A.pick = el => {
  const r = el.closest(".sh-b") || document; const n = el.dataset.n;
  const inp = r.querySelector(`input[name="${n}"]`); if (inp) inp.value = el.dataset.v;
  el.parentElement.querySelectorAll("[data-a=pick]").forEach(b => b.classList.toggle("on", b === el));
  r.dispatchEvent(new CustomEvent("k27:pick", { detail: { n, v: el.dataset.v } }));
  haptic();
};
/** Wer bezahlt haben kann: ich zuerst, dazu eine ehemalige Person, falls sie schon eingetragen ist */
const whoList = cur => { const a = persMe(); return cur && !a.includes(cur) ? a.concat(cur) : a; };
/** Für wen: jede Person einzeln an- und abwählbar, Standard alle */
function splitPicks(sel) {
  const a = persMe().concat(sel.filter(q => !PERS().includes(q)));
  return `<input type="hidden" name="split" value="${esc(sel.join(","))}"><div class="chips" data-multi="split">${a.map(q => `<button type="button" class="chip${sel.includes(q) ? " on" : ""}" data-a="splitpick" data-v="${esc(q)}" aria-pressed="${sel.includes(q)}">${esc(NAME(q))}</button>`).join("")}</div>`;
}
/** Speicherform: "G" = alle von damals (lesen auch ältere Versionen), ein Kürzel = nur diese Person, sonst die Liste */
function splitVal(parts) {
  const g = gp(), same = (x, y) => x.length === y.length && x.every(q => y.includes(q));
  if (same(parts, g)) return "G";
  return parts.length === 1 ? parts[0] : parts;
}
A.splitpick = el => {
  const box = el.parentElement, inp = box.previousElementSibling;
  el.classList.toggle("on"); el.setAttribute("aria-pressed", el.classList.contains("on"));
  inp.value = [...box.querySelectorAll(".chip.on")].map(b => b.dataset.v).join(",");
  haptic();
};
A.payadd = el => {
  const from = el.dataset.from, to = el.dataset.to, amt = Math.round(+el.dataset.amt * 100) / 100;
  if (!from || !to || !(amt > 0)) return;
  const id = add("pay", { from, to, amt, date: todayISO(), by: ME(), note: "Ausgleich" });
  haptic(); toast("Als bezahlt eingetragen", { undo: () => remove(id) });
  if (!transfers().length) setTimeout(() => celebrate(), 450);
};
A.paydel = async (el, id) => {
  const y = get(id); if (!y) return;
  if (!(await actionSheet(`Ausgleich ${NAME(y.from)} an ${NAME(y.to)} über ${eur2(+y.amt || 0)} zurücknehmen?`, [{ label: "Zurücknehmen", danger: true, value: true }]))) return;
  remove(id); haptic(); toast("Ausgleich zurückgenommen", { undo: () => restore(id) });
};
A.exp = (el, id) => expSheet(id);
A.expdel = async (el, id) => { closeSheet(true); if (!(await confirmDel("Diese Ausgabe löschen?"))) return; remove(id); toast("Ausgabe gelöscht", { undo: () => restore(id) }); };
A.unsettle = async () => {
  const st = main().settled; if (!st) return;
  if (!(await actionSheet(`Ausgleich vom ${fD(st.at)} zurücknehmen? Danach zeigt die App wieder, wer wem wie viel schuldet.`, [{ label: "Zurücknehmen", danger: true, value: true }]))) return;
  setCfg("main", { settled: st.prev || null });
  haptic(); toast("Ausgleich zurückgenommen");
};
A.xlsx = () => exportExcel();
A.budget = () => {
  sheet({
    title: "Gesamtbudget",
    body: `<div class="amt"><input name="b" inputmode="decimal" placeholder="0" value="${main().budget ? nf(main().budget, 0) : ""}" autofocus aria-label="Budget in Euro"><span class="cu">€</span></div><p class="foot" style="text-align:center">Das Tagesbudget ist der Rest durch die Reisetage, während der Reise durch die verbleibenden Tage.</p>`,
    save: r => { const v = parseAmt(fv(r, "b")); setCfg("main", { budget: v > 0 ? v : 0 }); toast("Budget gespeichert"); }
  });
};
export function expMenu(row) {
  const id = row.dataset.id;
  contextMenu(row, [
    { label: "Bearbeiten", icon: "pencil", act: () => expSheet(id) },
    { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Ausgabe gelöscht", { undo: () => restore(id) }); } }
  ]);
}
export { onUpload };
A.expnew = () => expSheet();
