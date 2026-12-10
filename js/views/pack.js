/* Packliste und Einkaufsliste */
import { esc, ic, haptic } from "../core.js";
import { get, patch, add, remove, restore, setCfg, cfg } from "../store.js";
import { PACK_TPLS, packTpl, packTplCats } from "../packtpl.js";
import { trip, ME, NAME, PERS, persWith, packs, chk, packStats, shops, main, packHas, packFor } from "../model.js";
import { A, UI, chips, prog, ck, swRow, groupHead, isClosed, saveUI, emptyState } from "./common.js";
import { sheet, fv, toast, contextMenu, actionSheet, celebrate } from "../ui.js";
import { expSheet } from "./money.js";

const who = () => UI.pv || ME() || PERS()[0];
/** Reiter je Person: ich zuerst, dazu ehemalige Mitreisende, für die noch etwas eingetragen ist */
const order = list => persWith(list.map(x => x.for)).concat("G");

function packRow(x, p) {
  const on = chk(x, p), q = x.q || 1;
  const sub = [x.for === "B" ? "jede Person" : "", x.buy ? "noch kaufen" : ""].filter(Boolean).join(" · ");
  return swRow(`<div class="it${on ? " dn" : ""}" data-k="${esc(x.id)}" data-id="${esc(x.id)}" data-sw="pchk" data-lp="pack">${ck(on, "pchk", x.id)}<div class="tx" data-a="pedit" data-id="${esc(x.id)}"><div class="t">${esc(x.t)}</div>${x.hb || sub ? `<div class="s">${x.hb ? `<span class="tag">${ic("backpack", "s")}Handgepäck</span>` : ""}${x.buy ? `<span class="warn">${esc(sub)}</span>` : esc(sub)}</div>` : ""}</div><div class="stepper" aria-label="Menge"><button data-a="pq" data-id="${esc(x.id)}" data-d="-1" aria-label="Weniger">${ic("minus", "s")}</button><b>${q}</b><button data-a="pq" data-id="${esc(x.id)}" data-d="1" aria-label="Mehr">${ic("plus", "s")}</button></div></div>`);
}
export function vPack() {
  const p = who(), me = ME();
  const all = packs(), mine = all.filter(x => packHas(x, p));
  const [pd, pt] = packStats(p);
  const hb = mine.filter(x => x.hb), hbd = hb.filter(x => chk(x, p)).length;
  let h = chips("pv", order(all).map(k => [k, NAME(k) + (k === me ? " (ich)" : "")]), p);
  if (p === "G") h += `<p class="sm muted" style="margin:-4px 4px 12px">Gemeinsame Sachen packt einer für alle, z. B. Reiseapotheke oder Ladegeräte. Ein Häkchen reicht.</p>`;
  h += prog(pd, pt, "gepackt", hb.length ? `<p class="pg-s">${ic("backpack", "s")}Handgepäck ${hbd} von ${hb.length}</p>` : "");
  const buy = all.filter(x => x.buy && packHas(x, p));
  if (buy.length) h += `<a class="card row" href="#einkauf" data-lv="shop" style="color:inherit">${ic("cart", "warn")}<span class="sp">${buy.length} Teil${buy.length > 1 ? "e" : ""} noch kaufen</span>${ic("right", "s faint")}</a>`;
  const cats = trip().lists.packcats.slice();
  mine.forEach(x => { if (!cats.includes(x.cat)) cats.push(x.cat); });
  cats.forEach(c => {
    const a = mine.filter(x => x.cat === c).sort((x, y) => (chk(x, p) - chk(y, p)) || (x.ord ?? 0) - (y.ord ?? 0));
    if (!a.length) return;
    const dn = a.filter(x => chk(x, p)).length;
    h += groupHead("p" + c, c, `${dn}/${a.length}`) + (isClosed("p" + c) ? "" : `<div class="list">${a.map(x => packRow(x, p)).join("")}</div>`);
  });
  if (!all.length) h += `<div class="empty">${ic("suitcase")}Noch nichts auf der Liste.<br><span class="sm">Eine Vorlage nach Reiseart füllt sie mit üblichen Packstücken. Danach könnt ihr alles ändern.</span></div><button class="btn" data-a="ptpl">${ic("list")}Aus Vorlage füllen</button>`;
  else if (!mine.length) h += emptyState("suitcase", "Diese Liste ist noch leer", "Hier steht, was eingepackt wird. Gemeinsames wie Ladekabel oder Reiseapotheke kommt in die gemeinsame Liste.", "Erstes Packstück anlegen", "packnew");
  if (all.length) h += `<button class="btn t" style="margin-top:22px" data-a="ptpl">${ic("list")}Vorlage ergänzen</button><p class="foot">Fügt aus einer Vorlage nur Packstücke hinzu, die noch fehlen.</p>`;
  if (all.length) h += `<button class="btn g" style="margin-top:22px" data-a="preset">${ic("refresh")}Fürs Rückpacken zurücksetzen</button><p class="foot">Entfernt nur die Häkchen bei beiden, die Liste bleibt.</p>`;
  return { title: "Packliste", html: h, fab: () => packSheet() };
}
export function togglePack(id, el) {
  const x = get(id), p = who(); if (!x) return;
  const v = !chk(x, p), r = main().round || 1;
  if (el) { el.classList.toggle("on", v); el.classList.add("pop"); }
  haptic();
  const [ok0, tot0] = packStats(p), done = v && tot0 > 0 && ok0 + 1 === tot0 && packFor(x).includes(p);
  setTimeout(() => { patch(id, { ["c" + p]: v ? r : 0 }); if (done) celebrate(p === "G" ? "Gemeinsames ist komplett gepackt" : "Alles gepackt!"); }, v ? 360 : 0);
}
A.pchk = (el, id) => togglePack(id, el.classList.contains("ck") ? el : el.querySelector(".ck"));
A.pq = (el, id) => { const x = get(id); const q = Math.max(1, (x.q || 1) + (+el.dataset.d)); if (q !== (x.q || 1)) { patch(id, { q }); haptic(); } };
A.pedit = (el, id) => packSheet(id);
/** Vorlage nach Reiseart: fügt nur Packstücke hinzu, deren Titel noch fehlt */
export function applyPackTpl(key, addFn = add, existing = packs(), lists = trip().lists, saveCats = c => setCfg("trip", { lists: Object.assign({}, cfg("trip").lists || {}, { packcats: c }) })) {
  const have = new Set(existing.map(x => String(x.t || "").trim().toLowerCase()));
  const items = packTpl(key).filter(x => !have.has(x.t.toLowerCase()));
  const base = existing.reduce((m, x) => Math.max(m, x.ord ?? 0), 0);
  items.forEach((x, i) => addFn("pack", Object.assign({}, x, { ord: base + 1 + i })));
  const cats = (lists.packcats || []).slice();
  packTplCats(key).forEach(c => { if (!cats.includes(c)) cats.push(c); });
  if (cats.length !== (lists.packcats || []).length) saveCats(cats);
  return items.length;
}
A.ptpl = async () => {
  const empty = !packs().length;
  const key = await actionSheet(empty ? "Packliste aus einer Vorlage füllen" : "Fehlende Packstücke aus einer Vorlage ergänzen", PACK_TPLS.map(([k, l]) => ({ label: l, value: k })));
  if (!key) return;
  const n = applyPackTpl(key);
  haptic();
  toast(n ? (n === 1 ? "1 Packstück hinzugefügt" : n + " Packstücke hinzugefügt") : "Alles aus der Vorlage ist schon auf der Liste");
};
A.preset = async () => {
  const ok = await actionSheet("Alle Häkchen in der Packliste entfernen?", [{ label: "Zurücksetzen", danger: true, value: true }]);
  if (!ok) return;
  setCfg("main", { round: (main().round || 1) + 1 });
  toast("Packliste zurückgesetzt");
};
export function packSheet(id) {
  const x = id ? get(id) : { t: "", cat: trip().lists.packcats[1], for: UI.pv === "G" ? "G" : ME() || "B", q: 1, hb: false, buy: false };
  if (!x) return;
  const cats = trip().lists.packcats.concat(trip().lists.packcats.includes(x.cat) ? [] : [x.cat]);
  sheet({
    title: id ? "Packstück" : "Neues Packstück",
    body: `<label class="f" style="margin-top:0"><span>Was</span><input class="i" name="t" value="${esc(x.t)}" maxlength="80" ${id ? "" : "autofocus"} placeholder="z. B. Wanderschuhe"></label>
    <label class="f"><span>Kategorie</span><select class="i" name="cat">${cats.map(c => `<option${c === x.cat ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
    <span class="f"><span>Für</span></span><input type="hidden" name="for" value="${esc(x.for)}"><div class="seg">${[["B", "Jede Person"]].concat(persWith([x.for]).filter(k => k !== "G").map(k => [k, NAME(k)])).concat([["G", "Gemeinsam"]]).map(([v, l]) => `<button type="button" class="${x.for === v ? "on" : ""}" data-a="pick" data-n="for" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>
    <span class="f"><span>Wo</span></span><input type="hidden" name="hb" value="${x.hb ? 1 : 0}"><div class="seg">${[["0", "Koffer"], ["1", "Handgepäck"]].map(([v, l]) => `<button type="button" class="${String(x.hb ? 1 : 0) === v ? "on" : ""}" data-a="pick" data-n="hb" data-v="${v}">${l}</button>`).join("")}</div>
    <div class="row" style="margin-top:6px"><span class="sp">Menge</span><div class="stepper"><button type="button" data-a="sq" data-d="-1" aria-label="Weniger">${ic("minus", "s")}</button><b id="sqv">${x.q || 1}</b><button type="button" data-a="sq" data-d="1" aria-label="Mehr">${ic("plus", "s")}</button></div><input type="hidden" name="q" value="${x.q || 1}"></div>
    <label class="row" style="margin-top:16px"><span class="sp">Noch kaufen</span><input type="checkbox" name="buy" ${x.buy ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--acc)"></label>
    ${id ? `<button type="button" class="btn d" style="margin-top:20px" data-a="pdel" data-id="${esc(id)}">${ic("trash")}Packstück löschen</button>` : ""}`,
    save: r => {
      const t = fv(r, "t"); if (!t) { toast("Bitte eine Bezeichnung eingeben"); return false; }
      const o = { t, cat: fv(r, "cat"), for: fv(r, "for"), hb: fv(r, "hb") === "1", q: +fv(r, "q") || 1, buy: fv(r, "buy") };
      if (id) patch(id, o); else add("pack", o);
      toast(id ? "Gespeichert" : "Packstück angelegt");
    }
  });
}
A.sq = el => { const r = el.closest(".sh-b"); const i = r.querySelector('[name="q"]'); const v = Math.max(1, (+i.value || 1) + (+el.dataset.d)); i.value = v; r.querySelector("#sqv").textContent = v; haptic(); };
/** Löschen: „Jede Person“-Stücke wahlweise nur bei der gerade gezeigten Person entfernen (x.no) */
export async function packDel(id) {
  const x = get(id); if (!x) return;
  if (x.for === "B" && PERS().length > 1) {
    const p = who() === "G" ? ME() || PERS()[0] : who();
    const v = await actionSheet(`„${x.t}“ steht bei jeder Person auf der Liste.`, [{ label: `Nur bei ${NAME(p)} entfernen`, value: "me" }, { label: "Bei allen löschen", danger: true, value: "all" }]);
    if (!v) return;
    if (v === "me") {
      const was = Array.isArray(x.no) ? x.no : [], no = was.filter(q => q !== p).concat(p);
      patch(id, { no }); toast(`Bei ${NAME(p)} entfernt`, { undo: () => patch(id, { no: was }) }); return;
    }
  }
  remove(id); toast("Packstück gelöscht", { undo: () => restore(id) });
}
A.pdel = (el, id) => { document.querySelector(".sheet [data-sh=x]")?.click(); setTimeout(() => packDel(id), 200); };
export function packMenu(row) {
  const id = row.dataset.id, x = get(id); if (!x) return;
  contextMenu(row, [
    { label: "Bearbeiten", icon: "pencil", act: () => packSheet(id) },
    { label: x.hb ? "In den Koffer" : "Ins Handgepäck", icon: "backpack", act: () => patch(id, { hb: !x.hb }) },
    { label: x.buy ? "Gekauft" : "Noch kaufen", icon: "cart", act: () => patch(id, { buy: !x.buy }) },
    { label: "Löschen", icon: "trash", danger: true, act: () => packDel(id) }
  ]);
}

/* ---------- Einkaufsliste ---------- */
export function vShop() {
  const me = ME(), p = UI.sv || me || PERS()[0];
  const own = shops().filter(x => x.for === p), fromP = packs().filter(x => x.buy && packHas(x, p));
  const open = own.filter(x => !x.done), dn = own.filter(x => x.done);
  let h = chips("sv", order(shops()).map(k => [k, NAME(k) + (k === me ? " (ich)" : "")]), p);
  h += `<form class="srch" data-form="shop" style="padding-right:4px">${ic("plus", "s muted")}<input class="i" name="shopt" placeholder="Was muss ${p === me ? "ich" : esc(NAME(p))} kaufen?" maxlength="80" autocomplete="off" enterkeyhint="done"><button class="gbtn ic acc" type="submit" aria-label="Hinzufügen" style="height:36px;min-width:36px;width:36px">${ic("check", "s")}</button></form>`;
  if (!open.length && !fromP.length && !dn.length) h += emptyState("cart", "Noch nichts zu kaufen", "Was ihr vor der Reise oder vor Ort noch besorgen wollt. Packstücke mit „noch kaufen“ erscheinen hier von selbst.", "Ersten Einkauf eintragen", "shopfocus");
  if (open.length || fromP.length) h += `<div class="list">${open.map(x => swRow(`<div class="it" data-k="${esc(x.id)}" data-id="${esc(x.id)}" data-sw="shopdone" data-lp="shop">${ck(false, "shopdone", x.id)}<div class="tx"><div class="t">${esc(x.t)}</div></div></div>`)).join("")}${fromP.map(x => swRow(`<div class="it" data-k="${esc(x.id)}" data-id="${esc(x.id)}" data-sw="bought">${ck(false, "bought", x.id)}<div class="tx"><div class="t">${esc(x.t)}</div><div class="s">aus der Packliste · ${esc(x.cat)}</div></div></div>`)).join("")}</div>`;
  if (dn.length) h += `<div class="gh"><b>Gekauft</b><span style="display:flex;gap:4px"><button class="sm" style="color:var(--acc);font-weight:600;min-height:44px;padding:0 8px" data-a="shopexp" data-p="${esc(p)}">Abschließen</button><button class="sm" style="color:var(--acc);font-weight:600;min-height:44px;padding:0 8px" data-a="shopclear" data-p="${esc(p)}">Entfernen</button></span></div><div class="list">${dn.map(x => `<div class="it dn" data-k="${esc(x.id)}">${ck(true, "shopdone", x.id)}<div class="tx"><div class="t">${esc(x.t)}</div></div></div>`).join("")}</div>`;
  return { title: "Einkaufsliste", html: h, fab: () => document.querySelector('[name="shopt"]')?.focus() };
}
export function shopAdd(form) {
  const i = form.querySelector('[name="shopt"]'), t = i.value.trim(); if (!t) return;
  add("shop", { t, for: UI.sv || ME() || PERS()[0], done: false }); i.value = ""; haptic();
  setTimeout(() => document.querySelector('[name="shopt"]')?.focus(), 50);
}
A.shopdone = (el, id) => { const x = get(id); const c = el.classList.contains("ck") ? el : el.querySelector(".ck"); if (c) { c.classList.toggle("on", !x.done); c.classList.add("pop"); } haptic(); setTimeout(() => patch(id, { done: !x.done }), 320); };
A.bought = (el, id) => { const c = el.classList.contains("ck") ? el : el.querySelector(".ck"); if (c) { c.classList.add("on", "pop"); } haptic(); setTimeout(() => patch(id, { buy: false }), 320); };
A.shopclear = el => { const p = el.dataset.p, ids = shops().filter(x => x.for === p && x.done).map(x => x.id); ids.forEach(remove); toast(ids.length === 1 ? "1 Eintrag entfernt" : ids.length + " Einträge entfernt", { undo: () => ids.forEach(restore) }); };
export function shopMenu(row) {
  const id = row.dataset.id;
  contextMenu(row, [{ label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Einkauf gelöscht", { undo: () => restore(id) }); } }]);
}
export { saveUI };
A.packnew = () => packSheet();
A.shopfocus = () => { const t = document.querySelector('[name="shopt"]'); if (t) t.focus(); };

/* R21: „Abschließen“ fragt nach der Summe, legt die Ausgabe an und räumt die gekauften Einträge weg */
A.shopexp = el => {
  const p = el.dataset.p, dn = shops().filter(x => x.for === p && x.done), ids = dn.map(x => x.id);
  if (!ids.length) return;
  let note = "Einkauf: " + dn.map(x => x.t).join(", "); if (note.length > 80) note = note.slice(0, 79) + "…";
  const cats = trip().lists.cats || [];
  expSheet(null, { title: "Einkauf abschließen", note, who: p, cat: cats.includes("Lebensmittel") ? "Lebensmittel" : (cats.includes("Sonstiges") ? "Sonstiges" : cats[0]),
    after: nid => { ids.forEach(remove); toast("Ausgabe erfasst, Einkauf abgeschlossen", { undo: () => { ids.forEach(restore); if (nid) remove(nid); } }); } });
};
