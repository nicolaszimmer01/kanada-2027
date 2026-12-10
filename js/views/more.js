/* Mehr: Abflugtag, Einreise, Dokumente, Notfall, Merkzettel, Kurs, Einstellungen, Suche, Import */
import { esc, ic, fD, fDs, nf, parseAmt, todayISO, btc, THEMES, applyTheme, dev, haptic, VERSION, wd, FX, CUR, isFx, dd, plural } from "../core.js";
import { S, get, patch, add, remove, restore, cfg, setCfg, FIRST, tripScope, addFile } from "../store.js";
import { trip, ME, NAME, PERS, persWith, lands, abl, docs, docWarn, docStats, tripPdocs, pdocScopes, soss, memos, shops, packs, openNights, nights, rate, tasks, books, exps, main, offsetH, places, stornoLight } from "../model.js";
import { A, UI, head, seg, sq, ck, swRow, filesBlock, groupHead, isClosed, saveUI, emptyState } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel, actionSheet, closeSheet } from "../ui.js";
import { exportPdf, exportBackup, parseImport, describeImport, applyImport, landNote } from "../export.js";
import { refreshRate } from "../live.js";
import { INFO } from "../content.js";
import { go } from "../nav.js";
import { syncText } from "./home.js";

export function syncLine() { const t = syncText(); return S.mode === "cloud" && S.status === "online" ? t + " · für alle Mitreisenden sichtbar" : t; }

/* ---------- Reise-Übersicht (Reiter „Reise“, Design 2.1) ---------- */
const pcell = (h, i, c, t, v) => `<a class="cell" href="${h}" style="color:inherit">${sq(i, c)}<span class="sp">${t}</span><span class="v">${v == null ? "" : v}</span>${ic("right", "s chev")}</a>`;
const pbtn = (a, i, c, t, v, x = "") => `<button class="cell" data-a="${a}"${x} style="width:100%;text-align:left">${sq(i, c)}<span class="sp">${t}</span><span class="v">${v || ""}</span>${ic("right", "s chev")}</button>`;
/** „11.–26.09.“ bzw. „28.09.–03.10.“ */
function shortSpan(a, b) { return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}.–${fDs(b)}` : `${fDs(a)}–${fDs(b)}`; }
export function vPlan() {
  const t = trip(), ns = nights(), on = openNights().length, [d, dt] = docStats(), A2 = abl(), bs = books(), so = soss().length;
  // Design 2.3: Wallet-Stapel je Buchungsart (Unterkünfte, Mietwagen, Flüge), Antippen öffnet alle Buchungen
  const now = todayISO(), real = bs.filter(b => !b.ph), up = ty => real.filter(b => b.ty === ty).sort((a, c) => (a.start || "z").localeCompare(c.start || "z")), nx = a => a.find(b => (b.start || "").slice(0, 10) >= now) || a[0];
  const stack = [];
  const hs = up("Hotel"); if (hs.length || ns.length) stack.push(["Hotel", "Unterkünfte", `${plural(hs.length, "Unterkunft", "Unterkünfte")} · ${ns.length - on} von ${ns.length} Nächten`, on ? `${on} offen` : ""]);
  const cs = up("Mietwagen"); if (cs.length) { const c = nx(cs), sl = stornoLight(c); stack.push(["Mietwagen", "Mietwagen", c.start ? `Abholung ${fDs(c.start.slice(0, 10))}${c.start.length > 10 ? ", " + c.start.slice(11, 16) : ""}` : esc(c.t), sl && (sl.c === "w" || sl.c === "r") ? "Storno-Frist" : ""]); }
  const fs = up("Flug"); if (fs.length) { const f = nx(fs), lg = (f.legs || [])[0]; stack.push(["Flug", "Flüge", lg && lg.from ? `${esc(lg.from)} → ${esc((f.legs[f.legs.length - 1] || {}).to || "")} · ${wd(f.start.slice(0, 10))}, ${fDs(f.start.slice(0, 10))}` : esc(f.t), ""]); }
  // Änderung Design (2.5): statt Wallet-Stapel eine ruhige Liste, Farbe nur im Symbol, Status als Pille rechts
  const BI = { Hotel: "bed", Mietwagen: "car", Flug: "plane" };
  const W = stack.length ? `<div class="sec">Buchungen</div><div class="list bkl">${stack.map(([ty, l, sub, tag]) => `<button class="cell" data-a="rvgo" data-v="liste" data-t="${ty}" style="width:100%;text-align:left">${sq(BI[ty], btc(ty))}<span class="sp"><span class="bt">${l}</span><span class="bs">${sub}</span></span>${tag ? `<span class="pill w">${tag}</span>` : ""}${ic("right", "s chev")}</button>`).join("")}</div><div class="ws-more"><button data-a="rvgo" data-v="liste">Alle Buchungen${bs.length ? " (" + bs.length + ")" : ""}</button></div>` : "";
  let h = `${head("Reise")}<a class="srch" href="#suche">${ic("search", "s")}<span>Buchungen, Orte, Dateien</span></a>${W}
  <div class="ptiles"><a class="ptile" href="#tage" style="color:inherit">${sq("cal", "#FF3B30")}<b>Tage</b><span>${dd(t.d0, t.d1) + 1} Tage${on ? " · " + on + (on === 1 ? " Lücke" : " Lücken") : ""}</span></a><button class="ptile" data-a="rvgo" data-v="karte">${sq("pin", "#34A853")}<b>Karte</b><span>${places().length ? plural(places().length, "Ort", "Orte") : "Orte und Unterkünfte"}</span></button></div>
  <div class="sec">Planung</div><div class="list">${stack.length ? "" : pbtn("rvgo", "plane", "#0A84FF", "Buchungen", "", ' data-v="liste"')}${pcell("#abflug", "clock", "#FF9500", "Abflugtag", A2.length ? `${A2.filter(x => x.done).length} von ${A2.length}` : "")}</div>
  <div class="sec">Unterwegs</div><div class="list">${pcell("#infos", "globe", "#30B05A", "Länder-Infos", lands().length || "")}${pcell("#notfall", "sos", "#FF3B30", "Notfall", so ? plural(so, "Nummer", "Nummern") : "")}${isFx(FX.code) ? pcell("#kurs", "fx", "#00A3B4", "Wechselkurs", `1 € = ${nf(rate(), 2)} ${esc(FX.sym)}`) : ""}</div>
  <div class="sec">Ablage</div><div class="list">${pcell("#dokumente", "idcard", "#8E8E93", "Dokumente", dt ? `<span class="${d < dt ? "warn" : ""}">${d} von ${dt}</span>` : "")}${pcell("#merk", "doc", "#E6A700", "Merkzettel", memos().length || "")}</div>
  <div class="sec">Mehr</div><div class="list">${pbtn("pdf", "share", "#5E5CE6", "Als PDF exportieren")}${pbtn("import", "paste", "#32ADE6", "Von Claude einfügen")}${pcell("#einstellungen", "gear", "#8E8E93", "Reise-Einstellungen", "")}${pbtn("gohome", "suitcase", "#636366", "Alle Reisen und Profil")}</div>
  <p class="foot" style="text-align:center">${syncLine()}</p>`;
  return { title: "Reise", html: h };
}
A.rvgo = el => { UI.rv = el.dataset.v; UI.bt = el.dataset.t || ""; saveUI(); go("#reise"); };

/* ---------- Abflugtag ---------- */
export function vAbl() {
  const a = abl(), t = trip(), dn = a.filter(x => x.done).length, j = t.jetlag || {};
  const jl = Object.keys(j).sort();
  let h = head("Abflugtag", `${wd(t.d0)} ${fD(t.d0)} · ${dn} von ${a.length} erledigt`);
  if (jl.length) h += `<div class="card"><h3>Jetlag-Plan</h3><p class="sm" style="line-height:1.5">${esc(t.awayLabel)} ist ${Math.abs(offsetH(t))} Stunden ${offsetH(t) >= 0 ? "hinter" : "vor"} ${esc(t.homeLabel)}. Schrittweise später schlafen gehen und aufstehen:</p><div class="minis">${jl.map(d => `<div><b>+${j[d]} Std.</b><span>${wd(d)} ${fDs(d)}</span></div>`).join("")}</div><p class="xs muted" style="margin-top:10px">Ab dem Umstieg gilt ${esc(t.awayLabel)}-Zeit. Am besten bis zum Abend wach bleiben.</p></div>`;
  h += `<div class="list">${a.map(x => swRow(`<div class="it${x.done ? " dn" : ""}" data-k="${esc(x.id)}" data-id="${esc(x.id)}" data-sw="abldone" data-lp="abl">${ck(x.done, "abldone", x.id)}<span class="tm">${esc(x.tm || "")}</span><div class="tx" data-a="abledit" data-id="${esc(x.id)}"><div class="t">${esc(x.t)}</div>${x.d ? `<div class="s">${esc(x.d)}</div>` : ""}</div></div>`)).join("")}</div>
  <p class="foot">Die Uhrzeiten sind ein Vorschlag, antippen zum Ändern. Nach dem Umstieg gilt ${esc(t.awayLabel)}-Ortszeit.</p>
  ${dn ? `<button class="btn g" style="margin-top:14px" data-a="ablreset">${ic("refresh")}Alle Häkchen entfernen</button>` : ""}`;
  return { title: "Abflugtag", html: h, fab: () => ablSheet(), fabT: "Schritt am Abflugtag" };
}
function ablSheet(id) {
  const x = id ? get(id) : { tm: "", t: "", d: "" };
  sheet({
    title: id ? "Schritt bearbeiten" : "Neuer Schritt",
    body: `<div class="two"><label class="f" style="margin-top:0"><span>Uhrzeit</span><input class="i" type="time" name="tm" value="${esc(x.tm)}"></label><label class="f" style="margin-top:0"><span>Schritt</span><input class="i" name="t" value="${esc(x.t)}" ${id ? "" : "autofocus"}></label></div><label class="f"><span>Hinweis</span><textarea class="i" name="d">${esc(x.d || "")}</textarea></label>${id ? `<button type="button" class="btn d" style="margin-top:16px" data-a="abldel" data-id="${esc(id)}">${ic("trash")}Schritt löschen</button>` : ""}`,
    save: r => { const t = fv(r, "t"); if (!t) { toast("Bitte einen Schritt eingeben"); return false; } const o = { tm: fv(r, "tm"), t, d: fv(r, "d") }; if (id) patch(id, o); else add("abl", Object.assign({ done: false }, o)); }
  });
}
A.abldone = (el, id) => { const x = get(id); const c = el.classList.contains("ck") ? el : el.querySelector(".ck"); if (c) { c.classList.toggle("on", !x.done); c.classList.add("pop"); } haptic(); setTimeout(() => patch(id, { done: !x.done }), 300); };
A.abledit = (el, id) => ablSheet(id);
A.abldel = (el, id) => { closeSheet(true); remove(id); toast("Schritt gelöscht", { undo: () => restore(id) }); };
A.ablreset = async () => { if (!(await actionSheet("Alle Häkchen beim Abflugtag entfernen?", [{ label: "Entfernen", danger: true, value: true }]))) return; abl().forEach(x => { if (x.done) patch(x.id, { done: false }); }); };

/* ---------- Länder-Infos ---------- */
// Symbol und Farbe je Abschnitt, nach Stichwort im Titel
const LANDI = [[/einreise|visum|eta/i, "idcard", "#0A84FF"], [/zoll/i, "shield", "#8E8E93"], [/trinkgeld/i, "percent", "#FF9500"], [/geld|steuer|währung/i, "wallet", "#30B05A"], [/zeit/i, "clock", "#5856D6"], [/strom|stecker/i, "bolt", "#E6A700"], [/auto|verkehr|fahren/i, "car", "#FF3B30"], [/park/i, "mountain", "#2F9A4D"], [/tier/i, "leaf", "#A2845E"], [/wetter|klima/i, "cloudsun", "#32ADE6"], [/notfall|vertretung|botschaft/i, "sos", "#FF2D55"], [/gesund|impf/i, "shield", "#00A3B4"], [/sprache/i, "bubble", "#AF52DE"], [/internet|handy|sim/i, "wifi", "#5E5CE6"]];
const landIcon = t => { const m = LANDI.find(([r]) => r.test(t || "")); return m ? [m[1], m[2]] : ["info", "#8E8E93"]; };
export function vLand(id) {
  const x = lands().find(v => v.id === id);
  if (!x) return { title: "Länder-Infos", html: head("Länder-Infos") + `<div class="empty">${ic("globe", "l")}<br>Diesen Abschnitt gibt es nicht mehr.</div>` };
  const [i, c] = landIcon(x.t), srcs = String(x.src || "").split(/\r?\n/).map(v => v.trim()).filter(Boolean);
  let h = `<div class="lhead"><span class="lt-i big" style="--c:${c}">${ic(i)}</span><h1 class="lt">${esc(x.t || "")}</h1></div><div class="card info land">${landHtml(x.body)}</div>`;
  if (srcs.length) h += `<div class="sec">${srcs.length > 1 ? "Quellen" : "Quelle"}</div><div class="card info landsrc"><ul>${srcs.map(s => `<li>${srcLink(s)}</li>`).join("")}</ul></div>`;
  h += `<p class="foot">${x.asof ? "Stand " + fD(x.asof) + ". " : ""}Nur Fakten, ohne Gewähr.</p>`;
  return { title: x.t || "Länder-Infos", html: h };
}
// Text eines Abschnitts: Zeilen mit "- " werden zur Liste, **fett**, Adressen mit https:// werden zu Links.
const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/https:\/\/[^\s<>"']+[^\s<>"'.,;:)]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https:\/\/(www\.)?/, "").split(/[/?#]/)[0]}</a>`);
// Quelle „Name: https://…“ wird zu einem Link mit dem Namen, sonst wie normaler Text
const srcLink = s => { const m = s.match(/^(.+?):\s*(https:\/\/[^\s<>"']+)$/); return m ? `<a href="${esc(m[2])}" target="_blank" rel="noopener">${esc(m[1])}</a>` : inl(s); };
export function landHtml(body) {
  let h = "", ul = false;
  for (const raw of String(body || "").split(/\r?\n/)) {
    const l = raw.trim();
    const li = l.match(/^[-•*]\s+(.*)$/);
    if (li) { if (!ul) { h += "<ul>"; ul = true; } h += `<li>${inl(li[1])}</li>`; continue; }
    if (ul) { h += "</ul>"; ul = false; }
    if (l) h += `<p>${inl(l)}</p>`;
  }
  return h + (ul ? "</ul>" : "");
}
export function vInfo() {
  const L = lands(), T = "Länder-Infos";
  if (L.length) {
    const srcs = [...new Set(L.flatMap(x => String(x.src || "").split(/\r?\n/)).map(v => v.trim()).filter(Boolean))];
    const asof = L.map(x => x.asof || "").filter(Boolean).sort().pop();
    let h = head(T, asof ? "Stand " + fD(asof) : "");
    // Änderung Design (2.5): Kacheln wie bei Listen, Antippen öffnet den Abschnitt (#land/ID)
    h += `<div class="ltiles">${L.map(x => { const [i, c] = landIcon(x.t); return `<a class="ltile" href="#land/${encodeURIComponent(x.id)}"><span class="lt-h"><span class="lt-i" style="--c:${c}">${ic(i)}</span>${x.kurz ? `<b class="num lk">${esc(String(x.kurz).slice(0, 12))}</b>` : ""}</span><span class="lt-l">${esc(x.t || "")}</span></a>`; }).join("")}</div>`;
    h += `<p class="foot">${asof ? "Stand " + fD(asof) + ". " : ""}Nur Fakten, ohne Gewähr. Vor der Reise auf den offiziellen Seiten prüfen.</p>`;
    return { title: T, html: h };
  }
  if (S.scope === tripScope(FIRST)) {
    const v = UI.iv || "ein";
    return { title: T, html: head(T) + seg("iv", [["ein", "Einreise"], ["ver", "Verkehr"]], v) + `<div class="card info">${INFO[v]}</div>` };
  }
  return { title: T, html: head(T) + `<div class="empty">${ic("globe", "l")}<br>Noch keine Länder-Infos für diese Reise.<br><span class="sm">Claude stellt sie zusammen: den Code aus dem Chat über „Von Claude einfügen“ übernehmen.</span></div>
  <button class="btn t" data-a="import">${ic("paste")}Von Claude einfügen</button>` };
}

/* ---------- Dokumente ---------- */
const stPill = st => `<span class="pill ${st === "vorhanden" ? "ok" : st === "beantragt" ? "w" : "r"}">${esc(st)}</span>`;
const docIcon = t => /pass|ausweis/i.test(t) ? "idcard" : /eta/i.test(t) ? "globe" : /führer/i.test(t) ? "car" : /kredit/i.test(t) ? "wallet" : /versich|kranken/i.test(t) ? "shield" : "doc";
const DOCC = { idcard: "#0A84FF", globe: "#30B05A", car: "#FF9500", wallet: "#5856D6", shield: "#00A3B4", doc: "#8E8E93" };
/* Dokumente (Design 2.3): Kamera-Feld zum Scannen, darunter je Person Kacheln mit Status und Ablauf */
export function vDocs() {
  const all = docs(), nOk = all.filter(x => x.st === "vorhanden").length;
  let h = head("Dokumente", all.length ? `${nOk} von ${all.length} vorhanden · gewarnt wird 3 Monate vor Ablauf oder wenn ein Dokument nicht bis Reiseende gilt` : "Pass, eTA, Führerschein, Versicherung: Status und Ablauf für alle im Blick.");
  h += `<button type="button" class="camf sm2" data-a="docscan" aria-label="Dokument scannen"><span class="camf-r"></span><span class="camf-t">${ic("camera", "s")}Dokument scannen</span></button>`;
  const ps = persWith(all.map(x => x.p));
  ps.forEach(p => {
    const a = all.filter(x => x.p === p);
    h += groupHead("d" + p, NAME(p), `${a.filter(x => x.st === "vorhanden").length}/${a.length}`);
    if (isClosed("d" + p)) return;
    h += `<div class="dtiles">${a.map(x => { const s = x.st || "fehlt", w = docWarn(x), i = docIcon(x.t || ""), nf = (x.files || []).length;
      return `<div class="dtile" data-a="docedit" data-id="${esc(x.id)}" data-lp="doc" role="button" tabindex="0"><span class="dt-h"><span class="dt-i" style="--c:${DOCC[i]}">${ic(i)}</span><button type="button" class="dt-st" data-a="docst" data-id="${esc(x.id)}" aria-label="Status: ${esc(s)}, antippen zum Ändern">${stPill(s)}</button></span><span class="dt-t">${esc(x.t)}</span><span class="dt-s">${w ? `<span class="${w[1] === "r" ? "red" : w[1] === "w" ? "warn" : ""}">${esc(w[0])}</span>` : "ohne Ablaufdatum"}${nf ? " · " + ic("clip", "s") + nf : ""}</span></div>`; }).join("")}
    <button type="button" class="dtile dadd" data-a="docnew" data-p="${esc(p)}"><span class="dt-i" style="--c:var(--acc)">${ic("plus")}</span><span class="dt-t">Dokument für ${esc(NAME(p))}</span></button></div>`;
  });
  if (!ps.length) h += `<div class="dtiles"><button type="button" class="dtile dadd" data-a="docnew"><span class="dt-i" style="--c:var(--acc)">${ic("plus")}</span><span class="dt-t">Erstes Dokument</span></button></div>`;
  h += pdocTripCard();
  h += `<p class="foot">Lange drücken zum Bearbeiten oder Löschen, Status antippen zum Ändern. Hier stehen bewusst keine Dokumentnummern, nur Status und Ablaufdatum.</p>`;
  return { title: "Dokumente", html: h, fab: () => docSheet(), fabT: "Dokument" };
}
A.docscan = async () => { let f = null; try { f = await (await import("../scan.js")).scanDoc(); } catch (e) { } if (f) docScanned(f); };
/** Gescanntes Dokument: als Datei an ein neues Dokument der eigenen Person, dann bearbeiten */
export async function docScanned(file) {
  const fl = await addFile(file), p = ME() || PERS()[0] || "";
  const id = add("doc", { t: "Dokument", p, st: "vorhanden", files: [fl] });
  toast("Scan gespeichert"); setTimeout(() => docSheet(id), 200);
}
/** Profil-Dokumente der Mitreisenden, geprüft gegen diese Reise (Etappe 3, Antwort 4) */
function pdocTripCard() {
  const a = tripPdocs(), sc = pdocScopes();
  if (!a.length) return `<div class="card"><h3>Aus dem Profil</h3><p class="sm">Pass, Führerschein und Co. tragt ihr einmal im Profil ein. Jede Reise prüft dann, ob sie bis Reiseende gelten.</p><button class="btn t" style="margin-top:10px" data-a="goprofil">${ic("idcard")}Zum Profil</button></div>`;
  return `<div class="card"><h3>Aus dem Profil</h3><div class="list" style="background:var(--fill)">${a.map(({ x, p, sc: s, w }) => `<div class="it" data-lp="pdoc" data-us="${esc(s)}" data-id="${esc(x.id)}"><span class="badge">${ic(/pass|ausweis/i.test(x.t) ? "idcard" : /führer/i.test(x.t) ? "car" : /kredit/i.test(x.t) ? "wallet" : /versich|kranken/i.test(x.t) ? "shield" : "doc")}</span><div class="tx" data-a="pdocedit" data-us="${esc(s)}" data-id="${esc(x.id)}"><div class="t">${esc(x.t)}${sc.length > 1 ? ` · ${esc(NAME(p))}` : ""}</div><div class="s"><span class="${w[1] === "r" ? "red" : w[1] === "w" ? "warn" : ""}">${esc(w[0])}</span></div></div>${w[1] === "ok" ? `<span class="pill ok">passt</span>` : w[1] === "r" ? `<span class="pill r">prüfen</span>` : ""}</div>`).join("")}</div>
  <p class="xs muted" style="margin-top:8px">Ändern im Profil oder hier antippen.</p></div>`;
}
A.docst = (el, id) => { const x = get(id), o = ["fehlt", "beantragt", "vorhanden"]; patch(id, { st: o[(o.indexOf(x.st || "fehlt") + 1) % 3] }); haptic(); };
A.docedit = (el, id) => docSheet(id);
A.docnew = el => docSheet(null, el.dataset.p);
function docSheet(id, forP) {
  const x = id ? get(id) : { t: "", p: forP || ME() || PERS()[0], st: "fehlt", exp: "" };
  if (!x) return;
  sheet({
    title: id ? "Dokument" : "Neues Dokument",
    body: `<label class="f" style="margin-top:0"><span>Dokument</span><input class="i" name="t" value="${esc(x.t || "")}"${id ? "" : " autofocus"}></label><span class="f"><span>Für</span></span><input type="hidden" name="p" value="${esc(x.p)}"><div class="seg">${persWith([x.p]).map(k => `<button type="button" class="${x.p === k ? "on" : ""}" data-a="pick" data-n="p" data-v="${esc(k)}">${esc(NAME(k))}</button>`).join("")}</div>
    <span class="f"><span>Status</span></span><input type="hidden" name="st" value="${esc(x.st || "fehlt")}"><div class="seg">${["fehlt", "beantragt", "vorhanden"].map(s => `<button type="button" class="${(x.st || "fehlt") === s ? "on" : ""}" data-a="pick" data-n="st" data-v="${s}">${s}</button>`).join("")}</div>
    <label class="f"><span>Gültig bis</span><input class="i" type="date" name="exp" value="${esc(x.exp || "")}"></label>
    ${id ? `<div class="card" style="margin-top:16px;background:var(--fill)"><h3>Dateien</h3>${filesBlock(x)}</div><button type="button" class="btn d" style="margin-top:12px" data-a="docdel" data-id="${esc(id)}">${ic("trash")}Dokument löschen</button>` : ""}`,
    save: r => {
      const t = fv(r, "t"), p = fv(r, "p"), o = { st: fv(r, "st"), exp: fv(r, "exp") };
      if (!t) { toast("Bitte einen Namen eingeben"); return false; }
      if (id) { patch(id, Object.assign({ t, p }, o)); if (p !== x.p) toast(`Jetzt bei ${NAME(p)}`); }
      else add("doc", Object.assign({ t, p }, o));
    }
  });
}
A.docdel = async (el, id) => { closeSheet(true); if (!(await confirmDel("Dieses Dokument löschen?"))) return; remove(id); toast("Dokument gelöscht", { undo: () => restore(id) }); };

/* ---------- Notfall ---------- */
export function vNotf() {
  const list = soss(), hotels = books().filter(b => b.ty === "Hotel" && b.phone && !b.ph);
  let h = head("Notfall", "Antippen zum Anrufen");
  if (!list.length) h += emptyState("sos", "Noch keine Notfallnummern", "Notruf, Versicherung, Kartensperre und Botschaft gehören hierher, damit ihr sie im Ernstfall ohne Suchen anruft.", "Erste Nummer anlegen", "sosnew");
  h += `<div class="list">${list.map(n => n.v ? `<a class="cell" href="tel:${esc(n.v.replace(/[^\d+]/g, ""))}" style="color:inherit" data-lp="sos" data-id="${esc(n.id)}"><span class="badge" style="background:${n.v === "911" ? "var(--red)" : "var(--acc)"}">${ic("phone")}</span><span class="sp"><b>${esc(n.t)}</b><br><span class="sm muted">${esc(n.v)}${n.s ? " · " + esc(n.s) : ""}</span></span></a>` : `<div class="cell" data-lp="sos" data-id="${esc(n.id)}"><span class="badge" style="background:var(--fill2);color:var(--mut)">${ic("phone")}</span><span class="sp"><b>${esc(n.t)}</b><br><span class="sm muted">${esc(n.s || "Nummer noch eintragen")}</span></span><button class="gbtn" data-a="sosedit" data-id="${esc(n.id)}" style="height:34px;font-size:14px">Eintragen</button></div>`).join("")}</div>`;
  if (hotels.length) h += `<div class="gh"><b>Unterkünfte</b></div><div class="list">${hotels.map(b => `<a class="cell" href="tel:${esc(b.phone.replace(/[^\d+]/g, ""))}" style="color:inherit"><span class="badge">${ic("bed")}</span><span class="sp"><b>${esc(b.t)}</b><br><span class="sm muted">${esc(b.phone)}</span></span></a>`).join("")}</div>`;
  h += `<p class="foot">Kreditkarte verloren: sofort sperren lassen und bei der Polizei melden. Versicherungsfall: zuerst die 24-Stunden-Nummer anrufen. Lange drücken zum Bearbeiten.</p>`;
  return { title: "Notfall", html: h, fab: () => sosSheet(), fabT: "Notfallnummer" };
}
function sosSheet(id) {
  const x = id ? get(id) : { t: "", v: "", s: "" };
  sheet({
    title: id ? x.t : "Neue Nummer",
    body: `<label class="f" style="margin-top:0"><span>Name</span><input class="i" name="t" value="${esc(x.t)}"></label><label class="f"><span>Telefonnummer</span><input class="i" type="tel" name="v" value="${esc(x.v || "")}" ${id ? "autofocus" : ""} placeholder="+1 …"></label><label class="f"><span>Hinweis</span><input class="i" name="s" value="${esc(x.s || "")}"></label>`,
    save: r => { const t = fv(r, "t"); if (!t) { toast("Bitte einen Namen eingeben"); return false; } const o = { t, v: fv(r, "v"), s: fv(r, "s") }; if (id) patch(id, o); else add("sos", Object.assign({ ord: 50 }, o)); }
  });
}
A.sosedit = (el, id) => sosSheet(id);
export function sosMenu(row) { const id = row.dataset.id; contextMenu(row, [{ label: "Bearbeiten", icon: "pencil", act: () => sosSheet(id) }, { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Gelöscht", { undo: () => restore(id) }); } }]); }

/* ---------- Merkzettel ---------- */
export function vMemo() {
  const me = ME(), p = UI.mv || me || PERS()[0];
  const a = memos().filter(x => x.for === p).sort((x, y) => (y.at || "").localeCompare(x.at || ""));
  const h = `${head("Merkzettel", "Für eure eigenen Ideen und Notizen")}${seg("mv", persWith(memos().map(x => x.for)).map(k => [k, NAME(k) + (k === me ? " (ich)" : "")]), p)}
  <form data-form="memo" class="card" style="padding:10px"><textarea class="i" name="memot" placeholder="Neue Notiz" maxlength="1000" style="min-height:70px;background:none"></textarea><button class="btn" type="submit" style="margin-top:8px;min-height:44px">${ic("plus")}Notiz sichern</button></form>
  ${a.length ? `<div class="list">${a.map(x => `<div class="it" data-lp="memo" data-id="${esc(x.id)}" data-a="memoedit"><div class="tx"><div class="t" style="white-space:pre-wrap">${esc(x.t)}</div><div class="s">${x.at ? fD(x.at) : ""}</div></div></div>`).join("")}</div>` : emptyState("doc", "Noch keine Notizen", "Für alles, was sonst auf Zetteln landet: Restaurant-Tipps, Adressen, Fragen an die Vermieter.", "Erste Notiz schreiben", "memofocus")}`;
  return { title: "Merkzettel", html: h, fab: () => document.querySelector('[name="memot"]')?.focus() };
}
export function memoAdd(form) { const i = form.querySelector('[name="memot"]'), t = i.value.trim(); if (!t) return; add("memo", { t, for: UI.mv || ME() || PERS()[0], at: todayISO() }); i.value = ""; haptic(); toast("Notiz gesichert"); }
A.memoedit = (el, id) => { const x = get(id); sheet({ title: "Notiz", body: `<textarea class="i" name="t" style="min-height:180px">${esc(x.t)}</textarea><button type="button" class="btn d" style="margin-top:14px" data-a="memodel" data-id="${esc(id)}">${ic("trash")}Notiz löschen</button>`, save: r => { const t = fv(r, "t"); if (t) patch(id, { t }); } }); };
A.memodel = (el, id) => { closeSheet(true); remove(id); toast("Notiz gelöscht", { undo: () => restore(id) }); };
export function memoMenu(row) { const id = row.dataset.id; contextMenu(row, [{ label: "Bearbeiten", icon: "pencil", act: () => A.memoedit(row, id) }, { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Notiz gelöscht", { undo: () => restore(id) }); } }]); }

/* ---------- Wechselkurs ---------- */
export function vRate() {
  const r = rate(), R = cfg("rate"), hist = R.hist || {}, ks = Object.keys(hist).sort().slice(-60);
  let spark = "";
  if (ks.length > 2) {
    const vs = ks.map(k => hist[k]), mn = Math.min(...vs), mx = Math.max(...vs), W = 300, H = 60;
    const pts = vs.map((v, i) => `${(i / (vs.length - 1) * W).toFixed(1)},${(H - (mx === mn ? .5 : (v - mn) / (mx - mn)) * H).toFixed(1)}`).join(" ");
    spark = `<svg viewBox="0 -4 300 68" style="width:100%;height:64px;margin-top:12px" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg><div class="row xs muted" style="justify-content:space-between"><span>${fD(ks[0])} · ${nf(hist[ks[0]], 4)}</span><span>${nf(mn, 4)} bis ${nf(mx, 4)}</span></div>`;
  }
  const h = `${head("Wechselkurs", R.date ? "EZB-Referenzkurs vom " + fD(R.date) : "Startwert, wird mit Internet automatisch aktualisiert")}
  <div class="card"><div class="big" style="font-size:46px">${nf(r, 4)}</div><p class="muted">${esc(FX.sym)} für 1 €</p>${spark}</div>
  <div class="card"><label class="f" style="margin-top:0"><span>Euro</span><input class="i" inputmode="decimal" id="cvE" value="100" data-live="cvE" style="font-size:24px;font-weight:700"></label><label class="f"><span>${esc((CUR[FX.code] || ["", FX.code])[1])}</span><input class="i" inputmode="decimal" id="cvC" value="${nf(100 * r)}" data-live="cvC" style="font-size:24px;font-weight:700"></label></div>
  <button class="btn g" data-a="rateNow">${ic("refresh")}Jetzt aktualisieren</button>
  <p class="foot">Bezahlte Posten behalten den Kurs vom Zahltag. Den echten Betrag laut Kreditkarte könnt ihr bei jeder Buchung und Ausgabe eintragen, er hat Vorrang.</p>`;
  return { title: "Wechselkurs", html: h };
}
export function liveConv(inp) {
  const r = rate(), v = parseAmt(inp.value);
  if (inp.id === "cvE") document.getElementById("cvC").value = isFinite(v) ? nf(v * r) : "";
  else document.getElementById("cvE").value = isFinite(v) ? nf(v / r) : "";
}
A.rateNow = async () => { const ok = await refreshRate(true); toast(ok ? "Kurs aktualisiert" : "Kurs gerade nicht erreichbar"); };

/* ---------- Einstellungen: siehe home.js (Reise-Einstellungen und Profil) ---------- */
A.startedit = () => { UI.edit = true; go("#start"); };
A.pdf = () => exportPdf();

/* ---------- Suche ---------- */
export function vSearch() {
  const q = UI.q.trim().toLowerCase(), hit = s => String(s || "").toLowerCase().includes(q);
  const r = [];
  if (q) {
    tasks().forEach(x => { if (hit(x.t) || hit(x.note)) r.push(["Aufgabe", x.t, "#aufgabe/" + x.id, "checklist"]); });
    books().forEach(x => { if (hit(x.t) || hit(x.nr) || hit(x.addr) || hit(x.place) || hit(x.notes)) r.push(["Buchung", x.t, "#buchung/" + x.id, "plane"]); });
    packs().forEach(x => { if (hit(x.t)) r.push(["Packliste", x.t, "#packliste", "suitcase"]); });
    docs().forEach(x => { if (hit(x.t)) r.push(["Dokument", x.t + " · " + NAME(x.p), "#dokumente", "idcard"]); });
    exps().forEach(x => { if (hit(x.note) || hit(x.cat)) r.push(["Ausgabe", (x.note || x.cat) + " · " + fD(x.date), "#geld", "wallet"]); });
    memos().forEach(x => { if (hit(x.t)) r.push(["Merkzettel", x.t.slice(0, 60), "#merk", "doc"]); });
    shops().forEach(x => { if (hit(x.t)) r.push(["Einkauf", x.t, "#einkauf", "cart"]); });
    soss().forEach(x => { if (hit(x.t) || hit(x.v)) r.push(["Notfall", x.t, "#notfall", "phone"]); });
  }
  const h = `${head("Suche")}<label class="srch">${ic("search", "s muted")}<input class="i" placeholder="In allem suchen" data-live="srch" value="${esc(UI.q)}" enterkeyhint="search" autofocus autocomplete="off"></label>
  <div id="srchR">${q ? (r.length ? `<div class="list">${r.slice(0, 80).map(([k, t, href, i]) => `<a class="cell" href="${esc(href)}" style="color:inherit"><span class="badge">${ic(i)}</span><span class="sp">${esc(t)}<br><span class="xs muted">${k}</span></span>${ic("right", "s chev")}</a>`).join("")}</div>` : `<div class="empty">Nichts gefunden.</div>`) : `<p class="foot">Aufgaben, Buchungen, Packliste, Dokumente, Ausgaben, Notizen und Notfallnummern.</p>`}</div>`;
  return { title: "Suche", html: h };
}

/* ---------- Von Claude einfügen ---------- */
A.import = () => {
  sheet({
    title: "Von Claude einfügen",
    body: `<p class="sm muted" style="margin:0 4px 10px">Claude schickt euch im Chat einen Code, der mit K27: beginnt. Kopieren und hier einfügen.</p>
    <button type="button" class="btn t" data-a="impclip">${ic("paste")}Aus der Zwischenablage</button>
    <label class="f"><span>Code</span><textarea class="i code" name="code" placeholder="K27:…" style="min-height:110px"></textarea></label>
    <div id="impP"></div>`,
    onOpen: r => r.querySelector('[name="code"]').addEventListener("input", () => impPreview(r)),
    saveIcon: "check",
    save: r => { try { const items = parseImport(fv(r, "code")); applyImport(items); toast(items.length === 1 ? "1 Eintrag übernommen" : items.length + " Einträge übernommen"); } catch (e) { toast(e.message); return false; } }
  });
};
function impPreview(r) {
  const box = r.querySelector("#impP");
  try { const items = parseImport(fv(r, "code")), note = landNote(items); box.innerHTML = `${note ? `<p class="sm muted" style="margin:12px 4px 0">${esc(note)}</p>` : ""}<div class="list" style="margin-top:12px;background:var(--fill)">${items.map(it => `<div class="cell plain" style="background:none">${ic("plus", "s okc")}<span class="sp sm">${esc(describeImport(it, items))}</span></div>`).join("")}</div><p class="foot">Mit dem Häkchen oben rechts übernehmen.</p>`; }
  catch (e) { box.innerHTML = fv(r, "code") ? `<p class="sm red" style="margin:10px 4px">${esc(e.message)}</p>` : ""; }
}
A.impclip = async el => {
  const r = el.closest(".sh-b");
  try { const t = await navigator.clipboard.readText(); r.querySelector('[name="code"]').value = t; impPreview(r); }
  catch (e) { toast("Bitte den Code unten einfügen"); r.querySelector('[name="code"]').focus(); }
};
export { saveUI };
A.memofocus = () => { const t = document.querySelector('[name="memot"]'); if (t) t.focus(); };
A.sosnew = () => sosSheet();
