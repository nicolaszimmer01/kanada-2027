/* Geld: Summen, Budget, Ausgleich, Trinkgeld, Kategorien, Ausgaben */
import { esc, ic, fD, nf, eur, eur2, cad, cad2, money as fmt, parseAmt, todayISO, wd, CAT_ICON, BT, haptic, FX, isFx, curSym, btc } from "../core.js";
import { get, patch, add, remove, restore, cfg, setCfg } from "../store.js";
import { trip, ME, NAME, PERS, persMe, gp, splitOf, money, nets, transfers, costItems, effOn, pays, legacyPay, rate, books, exps, expE, bookE, phase, main } from "../model.js";
import { A, UI, head, seg, sq, filesBlock, onUpload } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel, closeSheet, actionSheet } from "../ui.js";
import { exportExcel } from "../export.js";
import { addFile } from "../store.js";

const GV = [["ueb", "Übersicht"], ["aus", "Ausgaben"], ["bud", "Budget"]];
const CATC = { "Flüge": "#0A84FF", "Unterkunft": "#AF52DE", "Mietwagen": "#34A853", "Sprit": "#FF9500", "Essen und Trinken": "#FF2D55", "Lebensmittel": "#30B05A", "Eintritte und Parks": "#00A3B4", "Parken": "#5856D6", "Versicherung": "#FF3B30", "Souvenirs": "#E6A700", "Sonstiges": "#8E8E93" };
const catC = c => CATC[c] || "#8E8E93";
const ini = p => esc(String(NAME(p) || p || "?").slice(0, 1).toUpperCase());
export function vMoney() {
  const mo = money(), r = rate(), R = cfg("rate"), t = trip(), gv = GV.some(([k]) => k === UI.gv) ? UI.gv : "ueb";
  let h = head("Geld", isFx(FX.code) ? `1 € = ${nf(r, 4)} ${FX.sym}${R.date && (R.cur || "CAD") === FX.code ? " · EZB " + fD(R.date) : ""}` : "") + seg("gv", GV, gv);
  if (gv === "ueb") {
  const tot = Math.max(mo.plan, mo.budget || 0) || 1, open = Math.max(0, mo.plan - mo.paid), free = mo.budget ? Math.max(0, mo.budget - mo.plan) : 0;
  h += `<div class="card"><span class="sm muted">Eingeplant</span><div class="sum2"><span class="big gbig">${eur2(mo.plan)}</span>${isFx(FX.code) ? `<small>${cad2(mo.plan * r)}</small>` : ""}</div>
  <div class="stk"><i style="width:${mo.paid / tot * 100}%"></i><i style="width:${open / tot * 100}%"></i></div>
  <div class="lgd"><span><i></i>Bezahlt <b>${eur(mo.paid)}</b></span><span><i></i>Offen <b>${eur(open)}</b></span>${mo.budget ? `<span><i></i>${mo.rest >= 0 ? "Frei" : "Über Budget"} <b>${eur(mo.rest >= 0 ? free : -mo.rest)}</b></span>` : `<button class="lnk" data-a="budget">Budget festlegen</button>`}</div></div>`;
  const n = nets(), tr = transfers(n);
  h += `<div class="card"><h3>Ausgleich</h3>${!tr.length ? `<p class="bal">Ihr seid ausgeglichen.</p>` : tr.map(x => `<div class="trf"><div class="row" style="gap:12px;align-items:flex-start"><span class="avs avt"><i>${ini(x.from)}</i><i>${ini(x.to)}</i></span><p class="sp bal">${esc(NAME(x.from))} überweist ${esc(NAME(x.to))} <b>${eur2(x.amt)}</b>${isFx(FX.code) ? `<span class="sm muted" style="display:block;margin-top:2px;font-weight:500">${cad2(x.amt * r)}</span>` : ""}</p></div><button class="btn t" style="margin-top:10px" data-a="payadd" data-from="${esc(x.from)}" data-to="${esc(x.to)}" data-amt="${x.amt}">${ic("check")}Als bezahlt eintragen</button></div>`).join("")}
  ${tr.length > 1 ? `<p class="xs muted" style="margin-top:8px">So braucht es die wenigsten Überweisungen.</p>` : ""}${balDetail(n)}</div>`;
  if (TIP_CUR.has(FX.code)) h += `<div class="card"><h3>Trinkgeld-Rechner</h3><div class="inl"><input class="i" id="tipA" inputmode="decimal" placeholder="Rechnung in ${FX.sym} vor Steuer" style="font-size:20px;font-weight:650" data-live="tip"></div><div class="minis" id="tipR">${tipCells(0)}</div>
  <p class="xs muted" style="margin-top:10px">${tipTax() ? "In Alberta kommt nur die GST von 5 % dazu, keine Provinzsteuer. " : "Gesamt ohne Steuern. "}Trinkgeld rechnet man vom Betrag vor Steuer, üblich sind 15 bis 20 %.</p></div>`;
  const cats = Object.keys(mo.byCat).filter(c => mo.byCat[c].p).sort((a, b) => mo.byCat[b].p - mo.byCat[a].p);
  if (cats.length) h += `<div class="sec">Nach Kategorie</div><div class="list">${cats.map(c => { const x = mo.byCat[c]; return `<div class="cell catr" style="--c:${catC(c)}">${sq(CAT_ICON[c] || "tag", catC(c))}<span class="sp">${esc(c)}<span class="bar"><i style="width:${x.p ? Math.min(100, x.b / x.p * 100) : 0}%"></i></span></span><span class="v"><b>${eur(x.p)}</b><span class="xs muted">${eur(x.b)} bezahlt</span></span></div>`; }).join("")}</div>`;
  } else if (gv === "bud") {
  h += `<div class="card"><span class="sm muted">Eingeplant und Budget</span><div class="sum2"><span class="big">${eur2(mo.plan)}</span><small>${cad2(mo.plan * r)}</small></div>
  <div class="minis"><div><b>${eur(mo.paid)}</b><span>bezahlt</span></div><div><b>${eur(mo.plan - mo.paid)}</b><span>noch offen</span></div><button data-a="budget" style="text-align:left;background:var(--fill);border-radius:14px;padding:10px 12px"><b>${mo.budget ? eur(mo.budget) : "–"}</b><span style="font-size:12px;color:var(--mut);font-weight:600">Budget ${ic("pencil", "s")}</span></button></div>
  ${mo.budget ? `<div class="track" style="margin-top:14px"><i class="p" style="width:${Math.min(100, mo.plan / mo.budget * 100)}%"></i><i class="b" style="width:${Math.min(100, mo.paid / mo.budget * 100)}%"></i></div>
  <p class="sm" style="margin-top:10px">${mo.rest >= 0 ? `Tagesbudget <b>${eur(mo.daily)}</b> <span class="muted">${isFx(FX.code) ? `(${cad(mo.daily * r)}) ` : ""}für ${mo.days} Tage</span>` : `<span class="red">${eur(-mo.rest)} über dem Budget</span>`}</p>` : ""}</div>`;
  const bs = books().filter(b => !b.ph && b.price);
  if (bs.length) h += `<div class="sec">Buchungen</div><div class="list">${bs.map(b => `<a class="it" href="#buchung/${esc(b.id)}" style="color:inherit"><span class="badge" style="background:${btc(b.ty)}">${ic(BT[b.ty].icon)}</span><div class="tx"><div class="t">${esc(b.t)}</div><div class="s">${esc(b.pay || "offen")}${b.vorOrt && b.pay !== "bezahlt" ? " · vor Ort" : ""}${b.who && b.pay === "bezahlt" ? " · " + esc(NAME(b.who)) : ""}</div></div><div style="text-align:right"><div class="num">${fmt(b.price, b.cur)}</div>${isFx(b.cur) ? `<div class="s num">${eur2(bookE(b))}</div>` : ""}</div></a>`).join("")}</div>`;
  } else {
  const all = exps();
  h += `<div class="sec">Ausgaben <small>${all.length}</small></div>`;
  if (!all.length) h += `<div class="empty">${ic("receipt")}Noch keine Ausgaben. Mit dem Plus-Knopf geht’s los.</div>`;
  const by = {};
  all.forEach(x => (by[x.date || ""] = by[x.date || ""] || []).push(x));
  Object.keys(by).sort().reverse().forEach(d => {
    const s = by[d].reduce((a, x) => a + expE(x), 0);
    h += `<div class="gh"><b>${d ? wd(d) + " " + fD(d) : "Ohne Datum"}</b><span>${eur2(s)}</span></div><div class="list">${by[d].map(x => `<div class="it" data-a="exp" data-id="${esc(x.id)}" data-lp="exp" role="button"><span class="badge">${ic(CAT_ICON[x.cat] || "tag")}</span><div class="tx"><div class="t">${esc(x.note || x.cat)}</div><div class="s">${esc(NAME(x.who))}${x.pm ? " · " + esc(x.pm) : ""}${notAll(splitOf(x)) ? " · " + esc(forText(splitOf(x))) : ""}${(x.files || []).length ? " · Beleg" : ""}</div></div><div style="text-align:right"><div class="num" style="font-weight:600">${fmt(x.amt, x.cur)}</div>${isFx(x.cur) ? `<div class="s num">${eur2(expE(x))}${x.ccEur ? " ✓" : ""}</div>` : ""}</div></div>`).join("")}</div>`;
  });
  h += `<button class="btn g" style="margin-top:22px" data-a="xlsx">${ic("share")}Als Excel-Tabelle exportieren</button>`;

  }
  return { title: "Geld", html: h, fab: () => expSheet() };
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
    const paid = `${esc(NAME(o.who))} bezahlt ${fmt(o.amt, o.cur)}${isFx(o.cur) ? ` (${eur2(o.v)})` : ""}`;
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
function tipCells(v) { const tx = tipTax(); return [15, 18, 20].map(p => `<div><b>${nf(v * p / 100)}</b><span>${p} % · gesamt ${nf(v * (1 + p / 100) + v * tx)}</span></div>`).join(""); }
export function liveTip(inp) { const v = parseAmt(inp.value) || 0; const r = document.getElementById("tipR"); if (r) r.innerHTML = tipCells(v); }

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
  <input type="hidden" name="cur" value="${esc(x.cur)}">${isFx(FX.code) || isFx(x.cur) ? `<div class="seg" style="max-width:220px;margin:8px auto 14px">${[isFx(x.cur) ? x.cur : FX.code, "EUR"].map(c => `<button type="button" class="${x.cur === c ? "on" : ""}" data-a="pick" data-n="cur" data-v="${esc(c)}">${esc(curSym(c))}</button>`).join("")}</div>` : `<div style="height:10px"></div>`}
  <span class="f"><span>Kategorie</span></span><input type="hidden" name="cat" value="${esc(x.cat)}"><div class="catg" data-pick="cat">${cats.map(c => `<button type="button" class="${c === x.cat ? "on" : ""}" data-a="pick" data-n="cat" data-v="${esc(c)}">${ic(CAT_ICON[c] || "tag")}${esc(c)}</button>`).join("")}</div>
  <span class="f"><span>Bezahlt von</span></span>${picks("who", whoList(x.who), x.who, v => NAME(v) + (v === me ? " (ich)" : ""))}
  <span class="f"><span>Zahlungsmittel</span></span>${picks("pm", t.lists.pms, x.pm)}
  <span class="f"><span>Für wen</span></span>${splitPicks(splitOf(x))}
  <div class="two"><label class="f"><span>Datum</span><input class="i" type="date" name="date" value="${esc(x.date || todayISO())}"></label><label class="f"><span>Notiz oder Ort</span><input class="i" name="note" value="${esc(x.note || "")}" maxlength="80" placeholder="optional"></label></div>
  <label class="f" id="ccW"${isFx(x.cur) ? "" : " hidden"}><span>Echter Betrag laut Kreditkarte in €</span><input class="i" name="ccEur" inputmode="decimal" value="${x.ccEur ? nf(x.ccEur) : ""}" placeholder="optional, überschreibt den Kurs"></label>
  ${id ? `<div class="card" style="margin-top:16px;background:var(--fill)"><h3>Beleg</h3>${filesBlock(x, "Beleg hinzufügen")}</div><button type="button" class="btn d" style="margin-top:12px" data-a="expdel" data-id="${esc(id)}">${ic("trash")}Ausgabe löschen</button>`
      : `<label class="btn t" style="margin-top:16px">${ic("camera")}<span id="belegL">${photo ? "Foto ausgewählt ✓" : "Belegfoto aufnehmen"}</span><input type="file" accept="image/*" capture="environment" name="beleg" hidden></label>`}`;
  sheet({
    title: id ? "Ausgabe" : "Neue Ausgabe", body,
    onOpen: r => {
      const upd = () => { const v = parseAmt(fv(r, "amt")), cur = fv(r, "cur"); r.querySelector("#cuL").textContent = curSym(cur); r.querySelector("#ccW").hidden = !isFx(cur); r.querySelector("#conv").textContent = v > 0 && isFx(FX.code) ? (isFx(cur) ? "≈ " + eur2(v / rate()) : "≈ " + cad2(v * rate())) : ""; };
      r.addEventListener("input", upd); r.addEventListener("k27:pick", upd); upd();
      const bl = r.querySelector('[name="beleg"]'); if (bl) bl.onchange = () => { r.querySelector("#belegL").textContent = bl.files.length ? "Foto ausgewählt ✓" : "Belegfoto aufnehmen"; };
    },
    save: async r => {
      const amt = parseAmt(fv(r, "amt"));
      if (!(amt > 0)) { toast("Bitte einen Betrag eingeben"); return false; }
      const cur = fv(r, "cur");
      const parts = fv(r, "split").split(",").filter(Boolean);
      if (!parts.length) { toast("Bitte wählen, für wen die Ausgabe ist"); return false; }
      const o = { amt, cur, cat: fv(r, "cat"), who: fv(r, "who"), pm: fv(r, "pm"), split: splitVal(parts), date: fv(r, "date") || todayISO(), note: fv(r, "note") };
      if (!id || !x.rate) o.rate = rate();
      const cc = parseAmt(fv(r, "ccEur")); o.ccEur = isFx(cur) && cc > 0 ? cc : null;
      const bl = r.querySelector('[name="beleg"]');
      if (bl && bl.files.length) o.files = [await addFile(bl.files[0])];
      else if (photo && !id) o.files = [await addFile(photo)];
      if (pre.bid) o.bid = pre.bid;
      if (pre.tid) o.tid = pre.tid;
      if (id) patch(id, o); else { const nid = add("exp", o); if (pre.tid && nid) patch(pre.tid, { exp: nid }); }
      toast(id ? "Gespeichert" : "Ausgabe erfasst");
    }
  });
}
A.pick = el => {
  const r = el.closest(".sh-b") || document; const n = el.dataset.n;
  const inp = r.querySelector(`input[name="${n}"]`); if (inp) inp.value = el.dataset.v;
  el.parentElement.querySelectorAll("[data-a=pick]").forEach(b => b.classList.toggle("on", b === el));
  r.dispatchEvent(new CustomEvent("k27:pick"));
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
