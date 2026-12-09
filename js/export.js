/* Reisen · Ausgabe: Kalender (.ics), Excel (.xlsx), PDF, Teilen, Import-Code von Claude, Sicherung */
import { fD, fT, nf, todayISO, pdt, BT, eur2, cad2, money as fmtM, isFx, FX } from "./core.js";
import { S, tempLink, cloudReady, all, get, patch, add, remove, getIn, patchIn, addIn, allIn, itemsIn, tripScope, tripOf } from "./store.js";
import { trip, NAME, PERS, persWith, books, tasks, packs, exps, soss, money, rate, bookE, expE, chk, bookCat, docs, packHas } from "./model.js";
import { toast } from "./ui.js";

/* ---------- Teilen / Öffnen ---------- */
export async function shareFile(name, blob, type) {
  const file = new File([blob], name, { type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
  } catch (e) { if (e && e.name === "AbortError") return false; }
  if (cloudReady()) { const url = await tempLink(name, blob, type); if (url) { window.open(url, "_blank"); return true; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return true;
}

/* ---------- Kalender ---------- */
const icsDate = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEsc = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
function fold(l) { const out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = " " + l.slice(74); } out.push(l); return out.join("\r\n"); }
export function ics(evs) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Reise-App//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  const now = icsDate(new Date());
  evs.forEach(e => {
    L.push("BEGIN:VEVENT", "UID:" + e.uid + "@reise-app", "DTSTAMP:" + now);
    if (e.day) {
      const n = new Date(e.day + "T12:00:00"); n.setDate(n.getDate() + 1);
      L.push("DTSTART;VALUE=DATE:" + e.day.replace(/-/g, ""), "DTEND;VALUE=DATE:" + todayISO(n).replace(/-/g, ""));
    } else {
      L.push("DTSTART:" + icsDate(e.s), "DTEND:" + icsDate(e.e || new Date(e.s.getTime() + 3600e3)));
    }
    L.push("SUMMARY:" + icsEsc(e.t));
    if (e.loc) L.push("LOCATION:" + icsEsc(e.loc));
    if (e.d) L.push("DESCRIPTION:" + icsEsc(e.d));
    ["-P7D", "-P1D"].forEach(tr => L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(e.t), "TRIGGER:" + tr, "END:VALARM"));
    L.push("END:VEVENT");
  });
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n");
}
export function bookEvents(b) {
  const ev = [], desc = [b.nr ? "Buchung " + b.nr : "", b.phone || "", b.notes || ""].filter(Boolean).join("\n");
  if (b.ty === "Flug") (b.legs || []).forEach(l => ev.push({ uid: b.id + "-" + l.nr, t: `Flug ${l.nr} ${l.f} – ${l.to}`, s: pdt(l.dep), e: pdt(l.arr), loc: l.f, d: desc }));
  else if (b.ty === "Hotel") { if (b.start) ev.push({ uid: b.id + "-in", t: "Check-in " + b.t, s: pdt(b.start), loc: b.addr, d: desc }); if (b.end) ev.push({ uid: b.id + "-out", t: "Check-out " + b.t, s: pdt(b.end), loc: b.addr, d: desc }); }
  else if (b.ty === "Mietwagen") { if (b.start) ev.push({ uid: b.id + "-ab", t: "Mietwagen abholen " + b.t, s: pdt(b.start), loc: b.addr, d: desc }); if (b.end) ev.push({ uid: b.id + "-zu", t: "Mietwagen zurückgeben " + b.t, s: pdt(b.end), loc: b.addr, d: desc }); }
  else if (b.start) ev.push({ uid: b.id, t: b.t, s: pdt(b.start), e: b.end ? pdt(b.end) : null, loc: b.addr, d: desc });
  if (b.storno) ev.push({ uid: b.id + "-st", t: "Kostenlose Stornierung endet: " + b.t, day: b.storno, d: desc });
  return ev.filter(e => e.day || e.s);
}
export async function toCalendar(name, evs) {
  if (!evs.length) return toast("Kein Termin mit Datum vorhanden");
  const text = ics(evs);
  const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
  if (cloudReady() && navigator.onLine) {
    toast("Kalender wird geöffnet …");
    const url = await tempLink(name + ".ics", blob, "text/calendar");
    if (url) { location.href = url; return; }
  }
  await shareFile(name + ".ics", blob, "text/calendar");
}

/* ---------- Excel (.xlsx, ohne Fremdbibliothek) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  files.forEach(([name, text]) => {
    const n = enc.encode(name), d = enc.encode(text), c = crc32(d);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    parts.push(new Uint8Array(h.buffer), n, d);
    const ce = new DataView(new ArrayBuffer(46));
    ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint16(8, 0x0800, true);
    ce.setUint32(16, c, true); ce.setUint32(20, d.length, true); ce.setUint32(24, d.length, true); ce.setUint16(28, n.length, true); ce.setUint32(42, off, true);
    central.push(new Uint8Array(ce.buffer), n);
    off += 30 + n.length + d.length;
  });
  const csize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
const xe = s => String(s == null ? "" : s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const colL = i => String.fromCharCode(65 + i);
function sheetXml(rows, widths) {
  const r = rows.map((row, ri) => `<row r="${ri + 1}">${row.map((v, ci) => {
    const ref = colL(ci) + (ri + 1);
    if (typeof v === "number" && isFinite(v)) return `<c r="${ref}"${ri === 0 ? ' s="1"' : ' s="2"'}><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ""}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const cols = widths ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${r}</sheetData></worksheet>`;
}
export function xlsx(sheets) {
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const wb = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`;
  const wbr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`;
  const files = [["[Content_Types].xml", ct], ["_rels/.rels", rels], ["xl/workbook.xml", wb], ["xl/_rels/workbook.xml.rels", wbr], ["xl/styles.xml", styles]];
  sheets.forEach((s, i) => files.push([`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.rows, s.widths)]));
  return zip(files);
}
export async function exportExcel() {
  const r2 = v => Math.round(v * 100) / 100;
  const A = [["Datum", "Beschreibung", "Kategorie", "Betrag", "Währung", "in Euro", "Bezahlt von", "Zahlungsmittel", "Für"]];
  exps().slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")).forEach(x => A.push([fD(x.date), x.note || "", x.cat || "", r2(+x.amt || 0), isFx(x.cur) ? x.cur : "EUR", r2(expE(x)), NAME(x.who), x.pm || "", (x.split || "G") === "G" ? "geteilt" : "nur " + NAME(x.split)]));
  const B = [["Buchung", "Art", "Beginn", "Ende", "Preis", "Währung", "in Euro", "Status", "Bezahlt von", "Nummer"]];
  books().filter(b => !b.ph).forEach(b => B.push([b.t, b.ty, fD(b.start), fD(b.end), r2(+b.price || 0), isFx(b.cur) ? b.cur : "EUR", r2(bookE(b)), b.pay || "", NAME(b.who), b.nr || ""]));
  const mo = money();
  const C = [["Kategorie", "Eingeplant in Euro", "Bezahlt in Euro"]];
  Object.keys(mo.byCat).forEach(c => { if (mo.byCat[c].p) C.push([c, r2(mo.byCat[c].p), r2(mo.byCat[c].b)]); });
  C.push(["Summe", r2(mo.plan), r2(mo.paid)]);
  const blob = xlsx([{ name: "Ausgaben", rows: A, widths: [12, 30, 20, 12, 9, 12, 14, 20, 14] }, { name: "Buchungen", rows: B, widths: [36, 14, 12, 12, 12, 9, 12, 12, 14, 14] }, { name: "Kategorien", rows: C, widths: [24, 20, 18] }]);
  await shareFile(`${trip().title.replace(/\s+/g, "-")}-Kosten.xlsx`, blob, blob.type);
}

/* ---------- PDF ---------- */
let pdfLib = null;
function loadPdf() {
  if (window.jspdf) return Promise.resolve(window.jspdf);
  if (pdfLib) return pdfLib;
  pdfLib = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "js/vendor/jspdf.umd.min.js"; s.onload = () => ok(window.jspdf); s.onerror = () => { pdfLib = null; no(new Error("PDF-Werkzeug fehlt")); }; document.head.appendChild(s); });
  return pdfLib;
}
export async function exportPdf() {
  toast("PDF wird erstellt …");
  let lib; try { lib = await loadPdf(); } catch (e) { return toast("PDF-Werkzeug nicht geladen"); }
  const T = trip(), doc = new lib.jsPDF({ unit: "mm", format: "a4" });
  let y = 18;
  const P = s => String(s == null ? "" : s).replace(/[–—]/g, "-").replace(/→/g, "->").replace(/[„“]/g, '"').replace(/[^\x00-\xFF€]/g, "");
  const line = (t, sz = 10, b = false, ind = 14) => { doc.setFont("helvetica", b ? "bold" : "normal"); doc.setFontSize(sz); doc.splitTextToSize(P(t), 196 - ind).forEach(l => { if (y > 282) { doc.addPage(); y = 18; } doc.text(l, ind, y); y += sz * 0.45; }); };
  const H = t => { y += 4; line(t, 14, true); y += 1; };
  line(T.title, 22, true); y += 1;
  line(`${fD(T.d0)} bis ${fD(T.d1)} · Stand ${fD(todayISO())} ${isFx(FX.code) ? ` · 1 € = ${nf(rate(), 4)} ${FX.sym}` : ""}`, 9);
  H("Buchungen");
  books().slice().sort((a, b) => (a.start || "z").localeCompare(b.start || "z")).forEach(b => {
    line((b.ph ? "[noch offen] " : "") + b.ty + ": " + b.t, 11, true);
    if (b.ty === "Flug" && b.legs) b.legs.forEach(l => line(`${l.nr} ${l.f} ${fD(l.dep)} ${fT(l.dep)} -> ${l.to} ${fT(l.arr)} (Ortszeit)`, 10, false, 18));
    else if (b.start) line(fD(b.start) + " " + fT(b.start) + (b.end ? " bis " + fD(b.end) + " " + fT(b.end) : ""), 10, false, 18);
    if (b.addr) line(b.addr, 10, false, 18);
    if (b.nr) line("Nummer: " + b.nr, 10, false, 18);
    if (b.phone) line("Telefon: " + b.phone, 10, false, 18);
    if (b.price) line(fmtM(b.price, b.cur) + " · " + (b.pay || "offen"), 10, false, 18);
    y += 1.5;
  });
  H("Notfall");
  soss().forEach(n => line(n.t + ": " + (n.v || "noch eintragen")));
  books().filter(b => b.ty === "Hotel" && b.phone).forEach(b => line(b.t + ": " + b.phone));
  const mo = money();
  H("Budget");
  line(`Eingeplant ${eur2(mo.plan)}${isFx(FX.code) ? ` (${cad2(mo.plan * rate())})` : ""}, bezahlt ${eur2(mo.paid)}${mo.budget ? ", Budget " + eur2(mo.budget) : ""}`);
  Object.keys(mo.byCat).filter(c => mo.byCat[c].p).forEach(c => line(`${c}: ${eur2(mo.byCat[c].b)} bezahlt von ${eur2(mo.byCat[c].p)}`, 10, false, 18));
  H("Aufgaben");
  tasks().slice().sort((a, b) => (a.due || "9").localeCompare(b.due || "9")).forEach(x => line((x.done ? "[x] " : "[  ] ") + x.t + (x.due ? " (bis " + fD(x.due) + ")" : "")));
  H("Dokumente");
  persWith(docs().map(x => x.p)).forEach(p => docs().filter(x => x.p === p).forEach(x => line(`${NAME(p)}: ${x.t} · ${x.st || "fehlt"}${x.exp ? " · gültig bis " + fD(x.exp) : ""}`)));
  H("Packliste");
  persWith(packs().map(x => x.for)).forEach(p => { line(NAME(p), 11, true); packs().filter(x => packHas(x, p) && (x.for !== "B" || PERS().includes(p))).forEach(x => line((chk(x, p) ? "[x] " : "[  ] ") + x.t + ((x.q || 1) > 1 ? " (" + x.q + ")" : "") + (x.hb ? " · Handgepäck" : ""), 10, false, 18)); });
  const blob = doc.output("blob");
  await shareFile(`${T.title.replace(/\s+/g, "-")}.pdf`, blob, "application/pdf");
}

/* ---------- Import-Code von Claude ---------- */
// Format: "K27:" + base64url(JSON {v:1, trip?: "<Reise>", items:[{id?, kind, data}]})
// Ohne trip landet alles in der gerade geöffneten Reise.
// Länder-Infos (kind "land", data {t, body, src, asof, ord}) kommen als ganzer Satz: Er ersetzt die vorhandenen der Reise.
export function parseImport(text) {
  const m = String(text || "").match(/K27:([A-Za-z0-9_\-=+/]+)/);
  if (!m) throw new Error("Kein Import-Code gefunden. Er beginnt mit K27:");
  let b = m[1].replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
  const json = new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0)));
  const o = JSON.parse(json);
  const items = Array.isArray(o) ? o : o.items || [o];
  const ok = new Set(["task", "pack", "doc", "book", "abl", "shop", "place", "memo", "exp", "sos", "cfg", "info", "land", "cash"]);
  items.forEach(it => { if (!it || !ok.has(it.kind) || !it.data || typeof it.data !== "object") throw new Error("Unbekannter Eintrag im Code"); });
  items.forEach(it => { if (it.kind === "land" && (typeof it.data.t !== "string" || !it.data.t.trim() || typeof it.data.body !== "string")) throw new Error("Länder-Info ohne Titel oder Text"); });
  const out = items.slice();
  if (o.trip && !Array.isArray(o)) {
    if (!tripOf(tripScope(o.trip))) throw new Error("Dieser Code gehört zu einer Reise, die es auf diesem Konto nicht gibt.");
    out.trip = o.trip;
  }
  return out;
}
const target = items => items.trip ? tripScope(items.trip) : S.scope;
export function describeImport(it, items) {
  const d = it.data || {}, ex = it.id && getIn(target(items || []), it.id);
  const what = { task: "Aufgabe", pack: "Packstück", doc: "Dokument", book: "Buchung", abl: "Abflug-Schritt", shop: "Einkauf", place: "Ort", memo: "Notiz", exp: "Ausgabe", sos: "Notfallnummer", cfg: "Einstellung", info: "Länder-Info", land: "Länder-Info", cash: "Bargeld-Abhebung" }[it.kind];
  return `${ex ? "Ändern" : "Neu"}: ${what}${d.t ? " · " + d.t : d.note ? " · " + d.note : ""}`;
}
const landsIn = s => allIn(s, "land").filter(x => !x.off);
/** Hinweis für die Vorschau, wenn der Code die Länder-Infos der Reise ersetzt */
export function landNote(items) {
  if (!items.some(it => it.kind === "land")) return "";
  const n = landsIn(target(items)).length;
  return n ? `Ersetzt die bisherigen Länder-Infos dieser Reise (${n === 1 ? "1 Abschnitt" : n + " Abschnitte"}).` : "";
}
export function applyImport(items) {
  const s = target(items);
  if (items.some(it => it.kind === "land")) {
    const keep = new Set(items.filter(it => it.kind === "land" && it.id).map(it => it.id));
    landsIn(s).forEach(x => { if (!keep.has(x.id)) { if (s === S.scope) remove(x.id); else patchIn(s, x.id, { off: true }, "land"); } });
    let o = 0;
    items.forEach(it => { if (it.kind === "land") it.data = Object.assign({ ord: ++o }, it.data, { off: false }); });
  }
  items.forEach(it => { if (it.id && S.items.has(s + "|" + it.id)) patchIn(s, it.id, it.data, it.kind); else addIn(s, it.kind, it.data, it.id || undefined); });
}
export function makeImportCode(items) {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, items }));
  let s = ""; bytes.forEach(b => s += String.fromCharCode(b));
  return "K27:" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* ---------- Sicherung als Datei ---------- */
export async function exportBackup() {
  const items = itemsIn(S.scope).map(x => ({ id: x.id, kind: x.kind, data: x.data }));
  const t = (getIn(S.scope, "cfg_trip") || {}).title || "Reise";
  const blob = new Blob([JSON.stringify({ v: 2, trip: S.scope.slice(2), title: t, at: new Date().toISOString(), items }, null, 1)], { type: "application/json" });
  await shareFile(`Sicherung-${t.replace(/[^\w\-]+/g, "-")}-${todayISO()}.json`, blob, "application/json");
}
export { BT, bookCat };

/* ---------- F2: Buchungsbestätigung lesen (Mail-Text oder PDF), alles auf dem Gerät ---------- */
const MON = { jan: 1, januar: 1, january: 1, jän: 1, jänner: 1, feb: 2, februar: 2, february: 2, mär: 3, märz: 3, mar: 3, march: 3, maerz: 3, apr: 4, april: 4, mai: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, dez: 12, dezember: 12, dec: 12, december: 12 };
const MONRX = "(jan(?:uar|uary)?|jän(?:ner)?|feb(?:ruar|ruary)?|m(?:ä|ae)rz|mar(?:ch)?|apr(?:il)?|mai|may|jun[ie]?|jul[iy]?|aug(?:ust)?|sep(?:t(?:ember)?)?|o[ck]t(?:ober)?|nov(?:ember)?|de[zc](?:ember)?)";
const p2 = n => String(n).padStart(2, "0");
/** Betrag aus Text: 1.234,56 · 1,234.56 · 1234 · 1 234,50 */
export function numOf(s) {
  s = String(s).replace(/[\s '’]/g, "");
  const m = s.match(/[.,](\d{1,2})$/);
  const int = (m ? s.slice(0, -m[0].length) : s).replace(/[.,]/g, "");
  const v = parseFloat(int + (m ? "." + m[1] : ""));
  return isFinite(v) ? v : 0;
}
function curOf(sym, fb) {
  const s = String(sym || "").toUpperCase();
  if (/CA\$|C\$|CAD/.test(s)) return "CAD";
  if (/US\$|USD/.test(s)) return "USD";
  if (/€|EUR/.test(s)) return "EUR";
  if (/\$/.test(s)) return fb === "USD" ? "USD" : "CAD";
  return fb || "EUR";
}
/** Alle Datumsangaben mit Position, Uhrzeit direkt dahinter (bis ca. 30 Zeichen) */
export function findDates(text, year) {
  const out = [], T = text;
  const push = (i, len, y, m, d) => {
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return;
    if (y < 100) y += 2000;
    if (!y) y = year || new Date().getFullYear();
    const iso = y + "-" + p2(m) + "-" + p2(d);
    if (out.some(o => o.i <= i && i < o.i + o.len)) return;
    const after = T.slice(i + len, i + len + 34);
    const tm = after.match(/^[^\n\d]{0,14}?(\d{1,2})[:.h](\d{2})\s*(a\.?m\.?|p\.?m\.?)?/i) || after.match(/^[^\n\d]{0,14}?(\d{1,2})\s*(?:Uhr|(a\.?m\.?|p\.?m\.?))/i);
    let time = "";
    if (tm) { let h = +tm[1]; const mi = tm[2] && /^\d+$/.test(tm[2]) ? +tm[2] : 0, ap = (tm[3] || (tm[2] && !/^\d+$/.test(tm[2]) ? tm[2] : "") || "").toLowerCase(); if (/p/.test(ap) && h < 12) h += 12; if (/a/.test(ap) && h === 12) h = 0; if (h < 24 && mi < 60) time = p2(h) + ":" + p2(mi); }
    out.push({ i, len, iso, time });
  };
  let m;
  const R1 = /\b(\d{4})-(\d{2})-(\d{2})\b/g; while ((m = R1.exec(T))) push(m.index, m[0].length, +m[1], +m[2], +m[3]);
  const R2 = /\b(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})?(?!\d)/g; while ((m = R2.exec(T))) { if (/\d[.,]$/.test(T.slice(Math.max(0, m.index - 2), m.index))) continue; push(m.index, m[0].length, +(m[3] || 0), +m[2], +m[1]); }
  const R3 = new RegExp("\\b(\\d{1,2})\\.?\\s*" + MONRX + "\\.?,?\\s*(\\d{4})?", "gi"); while ((m = R3.exec(T))) push(m.index, m[0].length, +(m[3] || 0), MON[m[2].toLowerCase().replace("ae", "ä").slice(0, m[2].length)] || MON[m[2].toLowerCase().slice(0, 3)], +m[1]);
  const R4 = new RegExp("\\b" + MONRX + "\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})?", "gi"); while ((m = R4.exec(T))) push(m.index, m[0].length, +(m[3] || 0), MON[m[1].toLowerCase()] || MON[m[1].toLowerCase().slice(0, 3)], +m[2]);
  const R5 = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g; while ((m = R5.exec(T))) { const a = +m[1], b = +m[2]; push(m.index, m[0].length, +m[3], a > 12 ? b : b > 12 ? a : b, a > 12 ? a : b > 12 ? b : a); }
  return out.sort((a, b) => a.i - b.i);
}
const BAD3 = new Set(["EUR", "CAD", "USD", "GST", "PST", "HST", "TAX", "PNR", "VAT", "MWS", "UHR", "THE", "AND", "PDF", "NOV", "DEC", "DEZ", "OCT", "OKT", "SEP", "AUG", "JUL", "JUN", "MAI", "MAY", "APR", "MAR", "FEB", "JAN", "TEL"]);
/**
 * Bestätigungstext → Vorbelegung fürs Buchungsfenster. found = Liste der erkannten Angaben (für den Hinweis).
 * Rein heuristisch: lieber etwas leer lassen als falsch füllen.
 */
export function parseBooking(raw, ctx = {}) {
  const text = String(raw || "").replace(/\r/g, "").replace(/[ \t ]+/g, " ");
  const low = text.toLowerCase(), found = [], o = {};
  const sc = {
    Flug: (low.match(/\b(flug|flight|flugnummer|boarding|abflug|departure|airline|gate|sitzplatz|seat)\b/g) || []).length * 2,
    Hotel: (low.match(/\b(hotel|check-?in|check-?out|unterkunft|zimmer|room|lodge|inn|motel|resort|nights?|nächte|nacht|übernachtung|guest)\b/g) || []).length,
    Mietwagen: (low.match(/\b(mietwagen|car rental|rental car|pick-?up|drop-?off|abholung|rückgabe|fahrzeug|vehicle|hertz|avis|enterprise|alamo|sixt|europcar|thrifty|dollar rent)\b/g) || []).length * 1.5,
    Parkplatz: (low.match(/\b(parkplatz|parken|parking)\b/g) || []).length,
    Versicherung: (low.match(/\b(versicherung|insurance|police|polizze)\b/g) || []).length * 1.5
  };
  const ty = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
  o.ty = ty[1] > 0 ? ty[0] : "Sonstiges";
  if (ty[1] > 0) found.push("Art");
  // Nummer
  const NR = /(buchungs(?:nummer|code|referenz)|best(?:ä|ae|a)tigungs(?:nummer|code)|reservierungs(?:nummer|code)|auftragsnummer|confirmation\s*(?:number|no\.?|code|#)?|booking\s*(?:number|reference|ref\.?|id|no\.?|code)|reservation\s*(?:number|no\.?|code|#)|itinerary\s*(?:number|#)|record locator|pnr|buchung\s*nr\.?)\s*[:#.]?\s*([A-Z0-9][A-Z0-9-]{3,24})/i;
  const nm = text.match(NR);
  if (nm && /\d/.test(nm[2]) || nm && /^[A-Z]{6}$/.test(nm[2])) { o.nr = nm[2]; found.push("Nummer"); }
  // Preis: zuerst Summen-Zeilen, sonst größter Betrag mit Währung
  const AM = "(CA\\$|C\\$|US\\$|CAD|USD|EUR|€|\\$)?\\s?(\\d{1,3}(?:[.,\\s'’]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)\\s?(CAD|USD|EUR|€|CA\\$|\\$)?";
  const TOT = new RegExp("(gesamt(?:preis|betrag|summe|kosten)?|endpreis|summe|zu zahlen|grand total|total(?:\\s*(?:price|cost|amount|due|charges?))?|amount (?:paid|due|charged)|reisepreis|mietpreis|preis)[^\\n\\d$€]{0,30}?" + AM, "gi");
  let best = null, m;
  while ((m = TOT.exec(text))) { if (!m[2] && !m[4]) { if (!/[.,]\d{2}$/.test(m[3])) continue; } const v = numOf(m[3]); if (v > 0 && (!best || /total|gesamt|summe|zu zahlen/i.test(m[1]) || !best.tot)) best = { v, cur: curOf(m[2] || m[4], ctx.cur), tot: /total|gesamt|summe|zu zahlen/i.test(m[1]) }; }
  if (!best) { const R = new RegExp(AM, "g"); while ((m = R.exec(text))) { if (!m[1] && !m[3]) continue; const v = numOf(m[2]); if (v > 0 && (!best || v > best.v)) best = { v, cur: curOf(m[1] || m[3], ctx.cur) }; } }
  if (best) { o.price = Math.round(best.v * 100) / 100; o.cur = best.cur; found.push("Preis"); }
  // Daten
  const D = findDates(text, ctx.year);
  const near = (d, rx, w = 60) => rx.test(low.slice(Math.max(0, d.i - w), d.i));
  const ST = /(kostenlos|kostenfrei|gebührenfrei|free(?: of charge)?|stornier|cancel)/;
  const sto = D.find(d => near(d, ST, 90) && !near(d, /(check-?in|anreise|abholung|pick-?up)/, 25));
  if (sto) { o.storno = sto.iso; found.push("Storno"); }
  const rest = D.filter(d => d !== sto && !near(d, /(gebucht am|buchungsdatum|booked on|booking date|ausgestellt|issued|datum der buchung|date of booking|rechnungsdatum|invoice date|geboren|birth)/, 40));
  const tdef = o.ty === "Hotel" ? ["15:00", "11:00"] : o.ty === "Mietwagen" ? ["10:00", "10:00"] : ["", ""];
  const at = (d, k) => d.iso + "T" + (d.time || tdef[k] || "12:00");
  if (o.ty === "Flug") {
    const legs = [], FN = /\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{2,4})\b/g, hits = [];
    while ((m = FN.exec(text))) {
      if (/^(CA|US|C\$)$/.test(m[1]) && /\$/.test(text.slice(m.index, m.index + 3))) continue;
      hits.push({ i: m.index, nr: m[1] + m[2] });
    }
    hits.forEach((h, k) => {
      const end = Math.min(text.length, k + 1 < hits.length ? Math.max(hits[k + 1].i, h.i + 40) : h.i + 300);
      const seg = text.slice(h.i + h.nr.length, end);
      const aps = (seg.match(/\b[A-Z]{3}\b/g) || []).filter(x => !BAD3.has(x));
      if (aps.length < 2) return;
      const ds = rest.filter(d => d.i >= h.i && d.i < end && d.time);
      if (!ds.length || legs.some(l => l.nr === h.nr)) return;
      const dep = ds[0], arr = ds.find(d => d !== dep) || null;
      legs.push({ nr: h.nr, f: aps[0], to: aps[1], dep: dep.iso + "T" + dep.time, arr: arr ? arr.iso + "T" + arr.time : "" });
    });
    if (legs.length) { o.legs = legs.sort((a, b) => a.dep.localeCompare(b.dep)); o.start = o.legs[0].dep; o.end = o.legs[o.legs.length - 1].arr; const L0 = o.legs[0], Lz = o.legs[o.legs.length - 1]; o.t = "Flug " + L0.f + " – " + (Lz.to === L0.f ? L0.to + " und zurück" : Lz.to); found.push(legs.length === 1 ? "Flug" : legs.length + " Teilstrecken"); }
  } else if (rest.length) {
    const S0 = /(check-?in|anreise|ankunft|abholung|pick-?up|from|von|ab|beginn|start)/, E0 = /(check-?out|abreise|rückgabe|drop-?off|return|until|bis|ende|end)/;
    let s = rest.find(d => near(d, S0, 30)), e = rest.find(d => d !== s && near(d, E0, 30) && (!s || d.iso >= s.iso));
    if (!s) s = rest[0];
    if (!e) e = rest.find(d => d.iso > s.iso) || null;
    o.start = at(s, 0); found.push("Datum");
    if (e) o.end = at(e, 1);
  }
  // Telefon
  const ph = text.match(/(?:tel(?:efon)?|phone|telephone|fon)\.?\s*[:.]?\s*(\+?\d[\d \/().-]{6,}\d)/i);
  if (ph) { o.phone = ph[1].trim(); found.push("Telefon"); }
  // Adresse: Zeile nach „Adresse“/„Address“
  const ad = text.match(/(?:adresse|anschrift|address|location|standort)\s*[:\n]\s*([^\n]{6,90})/i);
  if (ad) o.addr = ad[1].trim();
  // Name
  if (!o.t) {
    const lab = text.match(/(?:hotel|unterkunft|property|objekt|unterkunftsname|vermieter|rental company|anbieter|lodge)\s*:\s*([^\n]{3,60})/i);
    const lines = text.split("\n").map(l => l.trim()).filter(l => l.length >= 3 && l.length <= 60);
    const pick = o.ty === "Hotel" ? lines.find(l => /\b(hotel|lodge|inn|resort|motel|chalet|cabin|suites?|hostel|b&b|guesthouse|pension)\b/i.test(l) && !/(bestätig|confirm|buchung|booking|reservation)/i.test(l)) : "";
    const co = o.ty === "Mietwagen" ? (low.match(/\b(hertz|avis|enterprise|alamo|sixt|europcar|thrifty|national|budget|dollar)\b/) || [])[1] : "";
    o.t = lab ? lab[1].trim() : pick || (co ? "Mietwagen " + co[0].toUpperCase() + co.slice(1) : "");
    if (o.t) found.push("Name");
  }
  o.found = found;
  return o;
}

/* Text aus PDF (einfache, nicht verschlüsselte PDFs mit Standardschriften), .eml oder .txt */
async function inflate(bytes) {
  const ds = new DecompressionStream("deflate"), w = ds.writable.getWriter();
  w.write(bytes).catch(() => { }); w.close().catch(() => { });
  const r = ds.readable.getReader(), parts = []; let n = 0;
  // PDF-Ströme enden oft mit einem Zeilenumbruch nach den Daten: der Rest gilt als Fehler, das Gelesene zählt trotzdem
  try { for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; if (n > 8e6) break; } }
  catch (e) { if (!n) throw e; }
  const out = new Uint8Array(n); let o = 0; parts.forEach(p => { out.set(p.subarray(0, n - o), o); o += p.length; });
  return out;
}
const latin = b => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };
const W1252 = { 128: "€", 130: "‚", 132: "„", 133: "…", 145: "‘", 146: "’", 147: "“", 148: "”", 150: "–", 151: "—" };
function pdfStr(s) {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c !== "\\") { const k = c.charCodeAt(0); out += W1252[k] || c; continue; }
    const n = s[++i];
    if (/[0-7]/.test(n)) { let o = n; while (o.length < 3 && /[0-7]/.test(s[i + 1])) o += s[++i]; const k = parseInt(o, 8); out += W1252[k] || String.fromCharCode(k); }
    else out += { n: "\n", r: "", t: " ", b: "", f: "", "(": "(", ")": ")", "\\": "\\" }[n] ?? "";
  }
  return out;
}
function pdfOps(c) {
  let out = "";
  const R = /\[((?:\\.|[^\]])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*(?:Tj|'|")|(T\*|Td|TD|Tm|ET)\b/g; let m;
  while ((m = R.exec(c))) {
    if (m[3]) { out += m[3] === "Tm" || m[3] === "T*" || m[3] === "ET" || m[3] === "TD" || m[3] === "Td" ? "\n" : ""; continue; }
    if (m[2] != null) { out += pdfStr(m[2]); continue; }
    const re = /\(((?:\\.|[^\\)])*)\)|(-?\d+(?:\.\d+)?)/g; let k;
    while ((k = re.exec(m[1]))) { if (k[1] != null) out += pdfStr(k[1]); else if (+k[2] < -200) out += " "; }
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
}
function a85(b) {
  const s = latin(b).replace(/\s/g, "").replace(/^<~/, "").replace(/~>.*$/, ""), out = [];
  for (let i = 0; i < s.length;) {
    if (s[i] === "z") { out.push(0, 0, 0, 0); i++; continue; }
    let ch = s.slice(i, i + 5); i += 5; const n = ch.length; ch = ch.padEnd(5, "u");
    let v = 0; for (let k = 0; k < 5; k++) v = v * 85 + (ch.charCodeAt(k) - 33);
    const q = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; out.push(...q.slice(0, n - 1));
  }
  return Uint8Array.from(out);
}
export async function pdfText(buf) {
  const u = new Uint8Array(buf), s = latin(u);
  let out = "", i = 0;
  for (;;) {
    const a = s.indexOf("stream", i); if (a < 0) break;
    const dict = s.slice(Math.max(0, s.lastIndexOf("<<", a) - 2), a);
    let st = a + 6; if (s[st] === "\r") st++; if (s[st] === "\n") st++;
    const e = s.indexOf("endstream", st); if (e < 0) break;
    i = e + 9;
    if (/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/FontFile|\/Length1/.test(dict)) continue;
    let body = u.subarray(st, e);
    if (/ASCII85Decode/.test(dict)) body = a85(body);
    if (/FlateDecode/.test(dict)) { try { body = await inflate(body); } catch (err) { continue; } } else if (/\/Filter/.test(dict) && !/^\s*\/Filter\s*\/ASCII85Decode\s*$/m.test(dict)) continue;
    const c = latin(body);
    if (/\bBT\b/.test(c)) out += pdfOps(c) + "\n";
  }
  const t = out.trim(), ok = (t.match(/[A-Za-zÄÖÜäöüß0-9]/g) || []).length;
  return ok > 20 && ok / t.length > 0.5 ? t : "";
}
/** Mail-Datei (.eml): Text-Teil, quoted-printable und base64 entschlüsselt */
export function emlText(s) {
  const qp = x => { const b = x.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); try { return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))); } catch (e) { return b; } };
  const b64 = x => { try { return new TextDecoder().decode(Uint8Array.from(atob(x.replace(/\s/g, "")), c => c.charCodeAt(0))); } catch (e) { return ""; } };
  const parts = s.split(/\r?\n--[^\r\n]+\r?\n/);
  let best = "";
  for (const p of parts) {
    const hb = p.search(/\r?\n\r?\n/); if (hb < 0) continue;
    const h = p.slice(0, hb), body = p.slice(hb).trim();
    if (!/content-type:\s*text\/(plain|html)/i.test(h) && parts.length > 1) continue;
    let t = /base64/i.test(h) ? b64(body) : /quoted-printable/i.test(h) ? qp(body) : body;
    if (/text\/html/i.test(h)) t = t.replace(/<(br|\/p|\/div|\/tr|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&euro;/g, "€");
    if (/text\/plain/i.test(h)) return t;
    if (!best) best = t;
  }
  return best || s;
}
export async function fileText(file) {
  const n = (file.name || "").toLowerCase();
  if (/pdf/.test(file.type) || n.endsWith(".pdf")) return pdfText(await file.arrayBuffer());
  const t = await file.text();
  return /rfc822/.test(file.type) || n.endsWith(".eml") ? emlText(t) : t;
}
