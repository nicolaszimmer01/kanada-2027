/* Gemeinsame Bausteine der Ansichten */
import { esc, ic, CK, dev } from "../core.js";
import { addFile, fileBlob, patch, get, deleteFile, S, getIn, patchIn } from "../store.js";
import { toast, viewImage, actionSheet } from "../ui.js";
import { shareFile } from "../export.js";
import { scanDoc } from "../scan.js";

/** Aktionen: data-a="name" → A.name(el, id, event) */
export const A = {};
/** flüchtiger Zustand pro Gerät (Filter, zugeklappte Gruppen) */
export const UI = Object.assign({ tf: "alle", closed: [], rv: "zeit", edit: false, q: "", iv: "ein", lv: "pack" }, dev.get("ui", {}));
export function saveUI() { dev.set("ui", { tf: UI.tf, closed: UI.closed, rv: UI.rv, iv: UI.iv, pv: UI.pv, sv: UI.sv, mv: UI.mv, lv: UI.lv, gv: UI.gv }); }
export const isClosed = k => UI.closed.includes(k);
export function toggleClosed(k) { UI.closed = isClosed(k) ? UI.closed.filter(x => x !== k) : UI.closed.concat(k); saveUI(); }

export const head = (t, sub) => `<h1 class="lt">${esc(t)}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}`;
export const seg = (k, opts, val) => `<div class="seg" role="tablist">${opts.map(([v, l]) => `<button class="${v === val ? "on" : ""}" data-a="seg" data-k="${k}" data-v="${esc(v)}" role="tab" aria-selected="${v === val}">${esc(l)}</button>`).join("")}</div>`;
/** Auswahl als Chips (gleiche Aktion wie seg) */
export const chips = (k, opts, val) => `<div class="chips" role="tablist">${opts.map(([v, l]) => `<button class="chip${v === val ? " on" : ""}" data-a="seg" data-k="${k}" data-v="${esc(v)}" role="tab" aria-selected="${v === val}">${esc(l)}</button>`).join("")}</div>`;
/** Fortschritt als Karte: „12 von 44 gepackt“ mit Balken */
export const prog = (d, t, label, extra = "") => `<div class="card prog"><div class="pg-t"><span><b>${d} von ${t}</b> ${label}</span><span class="pc">${t ? Math.round(d / t * 100) : 0} %</span></div><div class="bar"><i style="width:${t ? Math.round(d / t * 1000) / 10 : 0}%"></i></div>${extra}</div>`;
/** Farbiges Symbol-Quadrat (Apple-Stil, bei „Farbig“ wie die alten Abzeichen) */
export const sq = (i, c) => `<span class="sq" style="--c:${c}">${ic(i)}</span>`;
export const ck = (on, act, id, extra = "") => `<button class="ck${on ? " on" : ""}${extra}" data-a="${act}" data-id="${esc(id)}" aria-label="${on ? "Erledigt, zurücksetzen" : "Abhaken"}" aria-pressed="${on}">${CK}</button>`;
export const swRow = (html) => `<div class="swr"><div class="swbg">${ic("check", "l")}</div>${html}</div>`;
export const chev = () => ic("right", "s chev");
export function groupHead(key, title, right) {
  const cl = isClosed(key);
  return `<div class="gh${cl ? " cl" : ""}" data-a="gtog" data-g="${esc(key)}" role="button" aria-expanded="${!cl}"><b>${esc(title)}</b><span class="tog">${right || ""}${ic("down", "s")}</span></div>`;
}

/* ---------- Dateien ---------- */
/** Dateien eines Eintrags; scope nur für Einträge außerhalb der offenen Reise (z. B. Profil-Dokumente u:…) */
export function filesBlock(item, label = "Datei hinzufügen", scope = "") {
  const fs = item.files || [], us = scope ? ` data-us="${esc(scope)}"` : "";
  return `<div class="files" data-files="${esc(item.id)}">${fs.map(f => `<button class="fi" data-a="fopen"${us} data-id="${esc(item.id)}" data-fid="${esc(f.id)}" data-fp="${esc(f.path)}" data-ft="${esc(f.type || "")}" aria-label="${esc(f.name)}">${/^image\//.test(f.type) ? "" : ic(/pdf/.test(f.type) ? "doc" : "clip", "l")}<span>${esc(f.name)}</span></button>`).join("")}<label class="fi add" aria-label="${esc(label)}">${ic("plus", "l")}<input type="file" accept="image/*,application/pdf" multiple hidden data-upl="${esc(item.id)}"${us}></label><button type="button" class="fi add" data-a="fscan" data-id="${esc(item.id)}"${us} aria-label="Dokument scannen">${ic("scan", "l")}<span>Scannen</span></button></div>`;
}
/** Vorschaubilder nach dem Zeichnen laden */
export async function hydrateThumbs(root) {
  const els = root.querySelectorAll('.fi[data-fp][data-ft^="image/"]');
  for (const el of els) {
    if (el.dataset.done) continue; el.dataset.done = "1";
    const b = await fileBlob({ path: el.dataset.fp, type: el.dataset.ft });
    if (b) { const im = document.createElement("img"); im.alt = ""; im.src = URL.createObjectURL(b); el.prepend(im); }
  }
}
export async function onUpload(input) {
  const id = input.dataset.upl, sc = input.dataset.us || S.scope, files = [...input.files];
  if (!files.length) return;
  toast(files.length > 1 ? files.length + " Dateien werden gesichert …" : "Datei wird gesichert …");
  const metas = [];
  for (const f of files) { if (f.size > 45e6) { toast("Datei zu groß (max. 45 MB)"); continue; } metas.push(await addFile(f, sc)); }
  const x = getIn(sc, id); if (!x) return;
  patchIn(sc, id, { files: (x.files || []).concat(metas) });
  toast(metas.length > 1 ? "Dateien gesichert" : "Datei gesichert");
}
/** Leerer Bereich (D9): Symbol, kurzer Satz, was hierher gehört, und ein Knopf für den ersten Eintrag */
export const emptyState = (icon, title, text, btn, act) => `<div class="empty2">${ic(icon, "l")}<b>${title}</b><p>${text}</p>${btn ? `<button class="btn" data-a="${act}">${ic("plus")}${btn}</button>` : ""}</div>`;
/* F21: Scannen öffnet sofort die Kamera (kein await davor), das PDF kommt wie ein Upload dazu */
A.fscan = (el, id) => {
  const sc = el.dataset.us || S.scope;
  scanDoc().then(async f => {
    if (!f) return;
    toast("Scan wird gesichert …");
    const meta = await addFile(f, sc), x = getIn(sc, id); if (!x) return;
    patchIn(sc, id, { files: (x.files || []).concat([meta]) }); toast("Scan gesichert");
  }).catch(e => toast("Scannen ging nicht: " + (e.message || e)));
};
A.fopen = async (el, id) => {
  const sc = el.dataset.us || S.scope, x = getIn(sc, id); const f = x && (x.files || []).find(q => q.id === el.dataset.fid); if (!f) return;
  const choice = await actionSheet(f.name, [{ label: "Öffnen", value: "open" }, { label: "Teilen oder sichern", value: "share" }, { label: "Entfernen", value: "del", danger: true }]);
  if (!choice) return;
  if (choice === "del") { patchIn(sc, id, { files: (x.files || []).filter(q => q.id !== f.id) }); deleteFile(f); return toast("Datei entfernt"); }
  const b = await fileBlob(f);
  if (!b) return toast("Datei ist offline nicht verfügbar");
  if (choice === "share") return shareFile(f.name, b, f.type || b.type);
  if (/^image\//.test(f.type)) return viewImage(URL.createObjectURL(b), f.name, () => shareFile(f.name, b, f.type));
  const sb = safeBlob(b, f); if (!sb) return shareFile(f.name, b, "application/octet-stream");
  const u = URL.createObjectURL(sb); const w = window.open(u, "_blank"); if (!w) shareFile(f.name, b, f.type || b.type);
};
/* Dateien von Mitreisenden nur als harmlose Typen in einem neuen Fenster öffnen. Eine Blob-Adresse gehört zur App:
   HTML, SVG oder XML könnten dort Skripte mit Zugriff auf die Anmeldung ausführen. Der Typ kommt aus einer festen Liste
   (nicht aus der Datei), alles andere geht über das Teilen-Menü. */
const OPEN_OK = { "application/pdf": 1, "text/plain": 1, "image/jpeg": 1, "image/png": 1, "image/gif": 1, "image/webp": 1, "image/heic": 1, "image/heif": 1 };
export function safeBlob(b, f) {
  const t = String((f && f.type) || (b && b.type) || "").toLowerCase().split(";")[0].trim();
  return b && OPEN_OK[t] ? new Blob([b], { type: t }) : null;
}
export { esc, ic };

/* F16: Anleitung „App auf den Home-Bildschirm“ für iPhone und Android, startet mit dem eigenen Gerät */
const INST = {
  ios: ["Die Adresse der App in Safari öffnen.", "Auf „…“ neben der Adressleiste tippen, dann „Teilen“.", "„Zum Home-Bildschirm“ wählen.", "„Als Web-App öffnen“ eingeschaltet lassen und „Hinzufügen“."],
  and: ["Die Adresse der App in Chrome öffnen.", "Oben rechts auf „⋮“ tippen.", "„Zum Startbildschirm hinzufügen“ wählen, dann „Installieren“. Heißt der Eintrag „App installieren“, diesen nehmen.", "Die App danach immer über das neue Symbol öffnen."]
};
export function installBlock() {
  const a = UI.inst ? UI.inst === "and" : /Android/i.test(navigator.userAgent || "");
  const ol = k => `<ol class="steps" data-inst="${k}"${(k === "and") === a ? "" : " hidden"} style="margin-top:0">${INST[k].map(t => `<li>${esc(t)}</li>`).join("")}</ol>`;
  return `<div class="seg" role="tablist" style="max-width:260px">${[["ios", "iPhone"], ["and", "Android"]].map(([k, l]) => `<button type="button" role="tab" aria-selected="${(k === "and") === a}" class="${(k === "and") === a ? "on" : ""}" data-a="instos" data-v="${k}" style="min-height:36px">${l}</button>`).join("")}</div>${ol("ios")}${ol("and")}`;
}
A.instos = el => {
  UI.inst = el.dataset.v;
  const r = el.closest(".card, .sh-b") || document;
  r.querySelectorAll("[data-a=instos]").forEach(b => { const on = b === el; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  r.querySelectorAll("[data-inst]").forEach(o => { o.hidden = o.dataset.inst !== el.dataset.v; });
};
