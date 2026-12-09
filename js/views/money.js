/* Geld: Summen, Budget, Ausgleich, Trinkgeld, Kategorien, Ausgaben */
import { esc, ic, fD, nf, eur, eur2, cad, cad2, money as fmt, parseAmt, todayISO, wd, CAT_ICON, BT, haptic, FX, isFx, curSym } from "../core.js";
import { get, patch, add, remove, restore, cfg, setCfg } from "../store.js";
import { trip, ME, NAME, other, money, balance, balanceItems, rate, books, exps, expE, bookE, phase, main } from "../model.js";
import { A, UI, head, filesBlock, onUpload } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel, closeSheet, actionSheet } from "../ui.js";
import { exportExcel } from "../export.js";
import { addFile } from "../store.js";

export function vMoney() {
  const mo = money(), bal = balance(), r = rate(), R = cfg("rate"), t = trip();
  let h = head("Geld", isFx(FX.code) ? `1 € = ${nf(r, 4)} ${FX.sym}${R.date && (R.cur || "CAD") === FX.code ? " · EZB " + fD(R.date) : ""}` : "");
  h += `<div class="card"><span class="sm muted">Eingeplant</span><div class="sum2"><span class="big">${eur2(mo.plan)}</span><small>${cad2(mo.plan * r)}</small></div>
  <div class="minis"><div><b>${eur(mo.paid)}</b><span>bezahlt</span></div><div><b>${eur(mo.plan - mo.paid)}</b><span>noch offen</span></div><button data-a="budget" style="text-align:left;background:var(--fill);border-radius:14px;padding:10px 12px"><b>${mo.budget ? eur(mo.budget) : "–"}</b><span style="font-size:12px;color:var(--mut);font-weight:600">Budget ${ic("pencil", "s")}</span></button></div>
  ${mo.budget ? `<div class="track" style="margin-top:14px"><i class="p" style="width:${Math.min(100, mo.plan / mo.budget * 100)}%"></i><i class="b" style="width:${Math.min(100, mo.paid / mo.budget * 100)}%"></i></div>
  <p class="sm" style="margin-top:10px">${mo.rest >= 0 ? `Tagesbudget <b>${eur(mo.daily)}</b> <span class="muted">${isFx(FX.code) ? `(${cad(mo.daily * r)}) ` : ""}für ${mo.days} Tage</span>` : `<span class="red">${eur(-mo.rest)} über dem Budget</span>`}</p>` : ""}</div>`;
  h += `<div class="card"><h3>Ausgleich (nur geteilte Posten)</h3><p class="bal">${Math.abs(bal) < 0.5 ? "Ihr seid ausgeglichen." : bal > 0 ? `${esc(NAME("A"))} schuldet ${esc(NAME("N"))} <b>${eur2(bal)}</b>` : `${esc(NAME("N"))} schuldet ${esc(NAME("A"))} <b>${eur2(-bal)}</b>`}</p>
  ${Math.abs(bal) >= 0.5 ? `<p class="sm muted" style="margin-top:2px">${cad2(Math.abs(bal) * r)}</p><button class="btn t" style="margin-top:12px" data-a="settle">${ic("check")}Als ausgeglichen markieren</button>` : ""}
  ${main().settled ? `<p class="xs muted" style="margin-top:8px">Zuletzt ausgeglichen am ${fD(main().settled.at)} · <button type="button" class="lnk" data-a="unsettle">Rückgängig</button></p>` : ""}${balDetail(bal)}</div>`;
  h += `<div class="card"><h3>Trinkgeld-Rechner</h3><div class="inl"><input class="i" id="tipA" inputmode="decimal" placeholder="Rechnung in ${FX.sym} vor Steuer" style="font-size:20px;font-weight:650" data-live="tip"></div><div class="minis" id="tipR">${tipCells(0)}</div>
  <p class="xs muted" style="margin-top:10px">In Alberta kommt nur die GST von 5 % dazu, keine Provinzsteuer. Trinkgeld rechnet man vom Betrag vor Steuer, üblich sind 15 bis 20 %.</p></div>`;
  const cats = Object.keys(mo.byCat).filter(c => mo.byCat[c].p);
  if (cats.length) {
    const mx = Math.max(...cats.map(c => mo.byCat[c].p));
    h += `<div class="sec">Geplant und bezahlt</div><div class="card bars" style="padding-top:4px">${cats.map(c => { const x = mo.byCat[c]; return `<div class="br"><div class="bl"><span class="row" style="gap:8px">${ic(CAT_ICON[c] || "tag", "s muted")}${esc(c)}</span><b>${eur(x.b)} <span class="muted" style="font-weight:500">/ ${eur(x.p)}</span></b></div><div class="track"><i class="p" style="width:${x.p / mx * 100}%"></i><i class="b" style="width:${x.b / mx * 100}%"></i></div></div>`; }).join("")}<p class="xs muted">Heller Balken: eingeplant, dunkler: bezahlt.</p></div>`;
  }
  const bs = books().filter(b => !b.ph && b.price);
  if (bs.length) h += `<div class="sec">Buchungen</div><div class="list">${bs.map(b => `<a class="it" href="#buchung/${esc(b.id)}" style="color:inherit"><span class="badge" style="background:${BT[b.ty].c}">${ic(BT[b.ty].icon)}</span><div class="tx"><div class="t">${esc(b.t)}</div><div class="s">${esc(b.pay || "offen")}${b.vorOrt && b.pay !== "bezahlt" ? " · vor Ort" : ""}${b.who && b.pay === "bezahlt" ? " · " + esc(NAME(b.who)) : ""}</div></div><div style="text-align:right"><div class="num">${fmt(b.price, b.cur)}</div>${isFx(b.cur) ? `<div class="s num">${eur2(bookE(b))}</div>` : ""}</div></a>`).join("")}</div>`;
  const all = exps();
  h += `<div class="sec">Ausgaben <small>${all.length}</small></div>`;
  if (!all.length) h += `<div class="empty">${ic("receipt")}Noch keine Ausgaben. Mit dem Plus-Knopf geht’s los.</div>`;
  const by = {};
  all.forEach(x => (by[x.date || ""] = by[x.date || ""] || []).push(x));
  Object.keys(by).sort().reverse().forEach(d => {
    const s = by[d].reduce((a, x) => a + expE(x), 0);
    h += `<div class="gh"><b>${d ? wd(d) + " " + fD(d) : "Ohne Datum"}</b><span>${eur2(s)}</span></div><div class="list">${by[d].map(x => `<div class="it" data-a="exp" data-id="${esc(x.id)}" data-lp="exp" role="button"><span class="badge">${ic(CAT_ICON[x.cat] || "tag")}</span><div class="tx"><div class="t">${esc(x.note || x.cat)}</div><div class="s">${esc(NAME(x.who))}${x.pm ? " · " + esc(x.pm) : ""}${(x.split || "G") !== "G" ? " · nur " + esc(NAME(x.split)) : ""}${(x.files || []).length ? " · Beleg" : ""}</div></div><div style="text-align:right"><div class="num" style="font-weight:600">${fmt(x.amt, x.cur)}</div>${isFx(x.cur) ? `<div class="s num">${eur2(expE(x))}${x.ccEur ? " ✓" : ""}</div>` : ""}</div></div>`).join("")}</div>`;
  });
  h += `<button class="btn g" style="margin-top:22px" data-a="xlsx">${ic("share")}Als Excel-Tabelle exportieren</button>`;
  return { title: "Geld", html: h, fab: () => expSheet() };
}
/** Aufschlüsselung: welche Posten den Ausgleich ergeben, antippen öffnet den Posten. */
function balDetail(bal) {
  const items = balanceItems(), st = main().settled;
  if (!items.length && !st) return "";
  const dir = e => e > 0 ? `${esc(NAME("A"))} an ${esc(NAME("N"))}` : `${esc(NAME("N"))} an ${esc(NAME("A"))}`;
  let h = `<button type="button" class="lnk bdtog" data-a="baltog" aria-expanded="${!!UI.balOpen}">${UI.balOpen ? "Aufschlüsselung ausblenden" : "Woraus sich das ergibt"}${ic(UI.balOpen ? "up" : "down", "s")}</button>`;
  if (!UI.balOpen) return h;
  h += `<div class="bdet">`;
  items.slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")).forEach(o => {
    const paid = `${esc(NAME(o.who))} bezahlt ${fmt(o.amt, o.cur)}${isFx(o.cur) ? ` (${eur2(o.v)})` : ""}`;
    const how = o.split === "G" ? "geteilt" : "nur für " + esc(NAME(o.split));
    const inner = `<div class="tx"><div class="t">${esc(o.t || (o.kind === "book" ? "Buchung" : "Ausgabe"))}</div><div class="s">${paid} · ${how}</div></div><div class="v"><b>${eur2(Math.abs(o.eff))}</b><span>${dir(o.eff)}</span></div>`;
    h += o.kind === "book" ? `<a class="bi" href="#buchung/${esc(o.id)}">${inner}</a>` : `<div class="bi" data-a="exp" data-id="${esc(o.id)}" role="button">${inner}</div>`;
  });
  if (st && +st.amt) h += `<div class="bi"><div class="tx"><div class="t">Ausgleich am ${fD(st.at)}</div><div class="s">schon beglichen</div></div><div class="v"><b>− ${eur2(Math.abs(+st.amt))}</b><span>${dir(+st.amt)}</span></div></div>`;
  h += `<div class="bi tot"><div class="tx"><div class="t">Ergebnis</div></div><div class="v"><b>${Math.abs(bal) < 0.5 ? "ausgeglichen" : eur2(Math.abs(bal))}</b>${Math.abs(bal) < 0.5 ? "" : `<span>${dir(bal)}</span>`}</div></div></div>`;
  return h;
}
A.baltog = () => { UI.balOpen = !UI.balOpen; haptic(); };
function tipCells(v) { return [15, 18, 20].map(p => `<div><b>${nf(v * p / 100)}</b><span>${p} % · gesamt ${nf(v * (1 + p / 100) + v * 0.05)}</span></div>`).join(""); }
export function liveTip(inp) { const v = parseAmt(inp.value) || 0; const r = document.getElementById("tipR"); if (r) r.innerHTML = tipCells(v); }

/* ---------- Ausgabe erfassen (wie Apple Cash) ---------- */
const picks = (n, arr, val, lab) => `<input type="hidden" name="${n}" value="${esc(val)}"><div class="chips" data-pick="${n}">${arr.map(v => `<button type="button" class="chip${v === val ? " on" : ""}" data-a="pick" data-n="${n}" data-v="${esc(v)}">${esc(lab ? lab(v) : v)}</button>`).join("")}</div>`;
export function expSheet(id, pre = {}) {
  const t = trip(), me = ME() || "N";
  const x = id ? get(id) : Object.assign({ cur: phase() === "vor" || !isFx(FX.code) ? "EUR" : FX.code, cat: "Essen und Trinken", who: me, pm: (t.pmDefault || {})[me] || t.lists.pms[0], split: "G", date: todayISO() }, pre);
  if (!x) return;
  const cats = t.lists.cats;
  const body = `<div class="amt"><input name="amt" inputmode="decimal" placeholder="0" value="${id ? nf(x.amt) : ""}" autofocus aria-label="Betrag" autocomplete="off"><span class="cu" id="cuL">${esc(curSym(x.cur))}</span></div>
  <p class="sm muted" id="conv" style="text-align:center;min-height:20px"></p>
  <input type="hidden" name="cur" value="${esc(x.cur)}">${isFx(FX.code) || isFx(x.cur) ? `<div class="seg" style="max-width:220px;margin:8px auto 14px">${[isFx(x.cur) ? x.cur : FX.code, "EUR"].map(c => `<button type="button" class="${x.cur === c ? "on" : ""}" data-a="pick" data-n="cur" data-v="${esc(c)}">${esc(curSym(c))}</button>`).join("")}</div>` : `<div style="height:10px"></div>`}
  <span class="f"><span>Kategorie</span></span><input type="hidden" name="cat" value="${esc(x.cat)}"><div class="catg" data-pick="cat">${cats.map(c => `<button type="button" class="${c === x.cat ? "on" : ""}" data-a="pick" data-n="cat" data-v="${esc(c)}">${ic(CAT_ICON[c] || "tag")}${esc(c)}</button>`).join("")}</div>
  <span class="f"><span>Bezahlt von</span></span>${picks("who", ["N", "A"], x.who, v => NAME(v) + (v === me ? " (ich)" : ""))}
  <span class="f"><span>Zahlungsmittel</span></span>${picks("pm", t.lists.pms, x.pm)}
  <span class="f"><span>Für wen</span></span>${picks("split", ["G", "N", "A"], x.split || "G", v => v === "G" ? "Geteilt" : "Nur " + NAME(v))}
  <div class="two"><label class="f"><span>Datum</span><input class="i" type="date" name="date" value="${esc(x.date || todayISO())}"></label><label class="f"><span>Notiz oder Ort</span><input class="i" name="note" value="${esc(x.note || "")}" maxlength="80" placeholder="optional"></label></div>
  <label class="f" id="ccW"${isFx(x.cur) ? "" : " hidden"}><span>Echter Betrag laut Kreditkarte in €</span><input class="i" name="ccEur" inputmode="decimal" value="${x.ccEur ? nf(x.ccEur) : ""}" placeholder="optional, überschreibt den Kurs"></label>
  ${id ? `<div class="card" style="margin-top:16px;background:var(--fill)"><h3>Beleg</h3>${filesBlock(x, "Beleg hinzufügen")}</div><button type="button" class="btn d" style="margin-top:12px" data-a="expdel" data-id="${esc(id)}">${ic("trash")}Ausgabe löschen</button>`
      : `<label class="btn t" style="margin-top:16px">${ic("camera")}<span id="belegL">Belegfoto aufnehmen</span><input type="file" accept="image/*" capture="environment" name="beleg" hidden></label>`}`;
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
      const o = { amt, cur, cat: fv(r, "cat"), who: fv(r, "who"), pm: fv(r, "pm"), split: fv(r, "split"), date: fv(r, "date") || todayISO(), note: fv(r, "note") };
      if (!id || !x.rate) o.rate = rate();
      const cc = parseAmt(fv(r, "ccEur")); o.ccEur = isFx(cur) && cc > 0 ? cc : null;
      const bl = r.querySelector('[name="beleg"]');
      if (bl && bl.files.length) o.files = [await addFile(bl.files[0])];
      if (pre.bid) o.bid = pre.bid;
      if (id) patch(id, o); else add("exp", o);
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
A.exp = (el, id) => expSheet(id);
A.expdel = async (el, id) => { closeSheet(true); if (!(await confirmDel("Diese Ausgabe löschen?"))) return; remove(id); toast("Ausgabe gelöscht", { undo: () => restore(id) }); };
A.settle = async () => {
  const prev = main().settled || null;
  const raw = balance() + (+(prev || {}).amt || 0);
  // Der vorige Ausgleich bleibt eine Stufe tief gespeichert, damit „Rückgängig“ ihn wiederherstellen kann
  setCfg("main", { settled: { amt: raw, at: todayISO(), by: ME(), prev: prev ? { amt: prev.amt, at: prev.at, by: prev.by } : null } });
  haptic(); toast("Als ausgeglichen markiert", { undo: () => setCfg("main", { settled: prev }) });
};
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
