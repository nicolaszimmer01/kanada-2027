/* Kommentare an Einträgen (F22) und Änderungsverlauf mit Rückgängig (F23) */
import { esc, ic, fD, nf, haptic, dd } from "../core.js";
import { S, all, add, get, patch, remove, restore, tripOf, setHistWho } from "../store.js";
import { ME, NAME, trip } from "../model.js";
import { A, head } from "./common.js";
import { toast, contextMenu } from "../ui.js";

setHistWho(() => ME());

/* ---------- gemeinsame Helfer ---------- */
const ago = u => { if (!u) return ""; const m = Math.round((Date.now() - Date.parse(u)) / 60000); return m < 2 ? "gerade eben" : m < 60 ? `vor ${m} Min.` : m < 24 * 60 ? `vor ${Math.round(m / 60)} Std.` : fD(u.slice(0, 10)); };
/** Name zu Kürzel oder Konto; in der Vorschau ohne Konto „Du“ */
function whoName(w, uid) {
  if (w && NAME(w)) return NAME(w);
  const t = tripOf(), p = t && (t.people || []).find(q => uid && q.uid === uid);
  if (p) return p.name || NAME(p.person) || "Jemand";
  return (uid && uid === S.uid) || (!uid && S.mode !== "cloud") ? "Du" : "Jemand";
}
const ini = s => esc(String(s || "?").trim().slice(0, 1).toUpperCase());

/* ---------- Kommentare (F22) ---------- */
export const cmtsOf = id => all("cmt").filter(c => c.ref === id).sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
const mineC = c => S.mode === "cloud" ? c.uid === S.uid : !!c.by && c.by === ME();
/** Kommentar-Karte unter einem Eintrag (Buchung, Aufgabe). kind = Art des Eintrags für den Link in den Neuigkeiten. */
export function cmtBlock(x, kind) {
  const L = cmtsOf(x.id);
  return `<div class="card cmts"><h3>Kommentare${L.length ? `<span class="sm">${L.length}</span>` : ""}</h3>
  ${L.length ? `<div class="cmtl">${L.map(c => { const n = whoName(c.by, c.uid); return `<div class="cmt"${mineC(c) || S.role === "admin" ? ` data-lp="cmt" data-id="${esc(c.id)}"` : ""}><span class="cav">${ini(n)}</span><div class="cbd"><div class="chd"><b>${esc(n)}</b><span>${esc(ago(c.at))}</span></div><p>${esc(c.txt)}</p></div></div>`; }).join("")}</div>`
    : `<p class="sm muted" style="margin:0 2px 10px">Absprachen direkt hier festhalten, z. B. „Zimmer mit Blick angefragt“. Die anderen sehen es in den Neuigkeiten.</p>`}
  <div class="cmtin"><input class="i" data-cmt="${esc(x.id)}" data-k="${esc(kind)}" placeholder="Kommentar schreiben" maxlength="500" enterkeyhint="send" autocomplete="off" aria-label="Kommentar schreiben"><button class="gbtn ic" data-a="cmtsend" data-id="${esc(x.id)}" data-k="${esc(kind)}" aria-label="Kommentar senden">${ic("up", "s")}</button></div></div>`;
}
function sendCmt(inp) {
  const txt = String(inp.value || "").trim(); if (!txt) return;
  add("cmt", { ref: inp.dataset.cmt, k: inp.dataset.k || "", txt: txt.slice(0, 500), at: new Date().toISOString(), by: ME() || "", uid: S.uid || "" });
  inp.value = ""; haptic(); toast("Kommentar gespeichert");
}
A.cmtsend = el => { const inp = el.parentElement.querySelector("[data-cmt]"); if (inp) sendCmt(inp); };
document.addEventListener("keydown", e => { const t = e.target; if (e.key === "Enter" && t && t.dataset && t.dataset.cmt) { e.preventDefault(); sendCmt(t); } });
export function cmtMenu(row) {
  const id = row.dataset.id, c = get(id); if (!c) return;
  contextMenu(row, [
    { label: "Kopieren", icon: "copy", act: async () => { try { await navigator.clipboard.writeText(c.txt || ""); toast("Kopiert"); } catch (e) { toast(c.txt || ""); } } },
    { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Kommentar gelöscht", { undo: () => restore(id) }); } }
  ]);
}

/* ---------- Änderungsverlauf (F23) ---------- */
const FL = {
  t: "Titel", price: "Preis", cur: "Währung", amt: "Betrag", date: "Datum", start: "Beginn", end: "Ende", due: "Frist", done: "Erledigt",
  as: "Zuständig", note: "Notiz", pay: "Bezahlung", who: "Bezahlt von", cat: "Kategorie", nr: "Buchungsnummer", conf: "Bestätigung", addr: "Adresse",
  phone: "Telefon", star: "Markiert", p: "Person", ty: "Art", split: "Geteilt", for: "Für wen", link: "Link", v: "Nummer", s: "Hinweis", exp: "Ablauf",
  buy: "Zu kaufen", cnt: "Anzahl", g: "Gruppe", ph: "Platzhalter", cost: "Kosten", dep: "Anzahlung", restDue: "Rest fällig", cin: "Check-in", cout: "Check-out",
  ccEur: "Abgebucht in €", payRate: "Kurs", keys: "Schlüssel", door: "Türcode", wifi: "WLAN", wifipw: "WLAN-Passwort", parking: "Parken", kmA: "km bei Abholung", kmR: "km bei Rückgabe", body: "Text", q: "Frage"
};
const fl = k => FL[k] || k;
function val(v) {
  if (v == null || v === "") return "leer";
  if (v === true) return "ja"; if (v === false) return "nein"; if (v === "…") return "…";
  if (typeof v === "number") return nf(v, v % 1 ? 2 : 0);
  if (typeof v === "string") { if (/^\d{4}-\d\d-\d\d$/.test(v)) return fD(v); if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)) return fD(v.slice(0, 10)) + " " + v.slice(11, 16); return "„" + (v.length > 36 ? v.slice(0, 35) + "…" : v) + "“"; }
  return "geändert";
}
const canUndo = e => Object.values(e.c || {}).some(([o]) => o !== "…");
function line(e) { return Object.entries(e.c || {}).map(([k, [o, n]]) => k === "done" ? (n ? "abgehakt" : "wieder offen") : `${esc(fl(k))}: ${esc(val(o))} → ${esc(val(n))}`).join(" · "); }
function entryRow(x, e, i, withTitle, href) {
  const n = whoName(e.w, e.u), tg = href ? "a" : "div", at = href ? ` href="${esc(href)}" style="color:inherit"` : "";
  return `<div class="hrow"><${tg} class="sp"${at}><div class="sm">${withTitle ? `<b>${esc(String(x.t || x.note || x.q || "Eintrag").slice(0, 48))}</b><br>` : ""}${line(e)}</div><div class="xs muted">${esc(n)} · ${esc(ago(e.t))}</div></${tg}>${canUndo(e) ? `<button class="gbtn" data-a="hundo" data-id="${esc(x.id)}" data-i="${i}">Rückgängig</button>` : ""}</div>`;
}
/** Verlauf-Karte unter einem Eintrag (zugeklappt, die letzten Änderungen) */
export function histBlock(x) {
  const H = (x._h || []).map((e, i) => [e, i]).reverse();
  if (!H.length) return "";
  return `<details class="card hist"><summary><h3 style="margin:0">Verlauf<span class="sm">${H.length}</span></h3></summary>${H.slice(0, 8).map(([e, i]) => entryRow(x, e, i)).join("")}</details>`;
}
A.hundo = (el, id) => {
  const x = get(id), e = x && (x._h || [])[+el.dataset.i]; if (!e) return;
  const p = {}; Object.entries(e.c || {}).forEach(([k, [o]]) => { if (o !== "…") p[k] = o; });
  if (!Object.keys(p).length) return;
  /* Mitwandernde Frist: rel passend zum zurückgeholten Datum (ohne Datum wandert nichts mehr) */
  if ("due" in p && typeof x.rel === "number") p.rel = /^\d{4}-\d\d-\d\d$/.test(p.due || "") ? dd(trip().d0, p.due) : null;
  patch(id, p); haptic(); toast("Änderung zurückgenommen");
};
/* Ganze Reise: was zuletzt geändert und gelöscht wurde (Seite #verlauf) */
const HREF = { book: "#buchung/", task: "#aufgabe/" };
export function vHist() {
  const sc = S.scope, ent = [], gone = [];
  for (const it of S.items.values()) {
    if (it.s !== sc || it.kind === "cfg") continue;
    if (it.del) { gone.push(it); continue; }
    if (it.kind === "cmt") continue;
    (it.data._h || []).forEach((e, i) => ent.push([Object.assign({ id: it.id, _k: it.kind }, it.data), e, i]));
  }
  ent.sort((a, b) => String(b[1].t).localeCompare(String(a[1].t)));
  gone.sort((a, b) => String(b.u).localeCompare(String(a.u)));
  let h = head("Änderungsverlauf", "Wer hat wann was geändert");
  if (!ent.length && !gone.length) h += `<div class="empty">${ic("timeline", "l")}<br>Noch keine Änderungen. Sobald jemand etwas bearbeitet, steht es hier, mit Rückgängig.</div>`;
  if (ent.length) h += `<div class="list hlist">${ent.slice(0, 60).map(([x, e, i]) => entryRow(x, e, i, true, HREF[x._k] ? HREF[x._k] + encodeURIComponent(x.id) : "")).join("")}</div>`;
  if (gone.length) h += `<div class="sec">Gelöscht</div><div class="list hlist">${gone.slice(0, 25).map(it => `<div class="hrow"><div class="sp"><div class="sm"><b>${esc(it.kind === "cmt" ? "Kommentar „" + String(it.data.txt || "").slice(0, 40) + "“" : String(it.data.t || it.data.note || it.data.q || "Eintrag").slice(0, 48))}</b></div><div class="xs muted">${esc(whoName("", it.b))} · ${esc(ago(it.u))}</div></div><button class="gbtn" data-a="hrestore" data-id="${esc(it.id)}">Wiederherstellen</button></div>`).join("")}</div>`;
  return { title: "Änderungsverlauf", html: h };
}
A.hrestore = (el, id) => { restore(id); haptic(); toast("Wiederhergestellt"); };
