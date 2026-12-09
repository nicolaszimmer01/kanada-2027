/* Reisen · Fehlerprotokoll (nur auf diesem Gerät).
   Fängt unerwartete Fehler ab und merkt sich die letzten 50 in localStorage. Es wird nichts gesendet:
   Wer helfen will, kopiert oder teilt den Text aus dem Profil selbst.
   Vor dem Speichern wird bereinigt: keine E-Mail-Adressen, Schlüssel, Tokens, langen Zahlen oder URL-Parameter. */
import { VERSION } from "./core.js";

const KEY = "k27.v2.err";
const MAX = 50;
// Erwartbare Meldungen, die nichts über einen Fehler der App sagen (offline, fremde Skripte, Browser-Rauschen)
const IGNORE = /Failed to fetch|Load failed|NetworkError|^Script error\.?$|ResizeObserver/i;

/** Entfernt alles Persönliche oder Geheime aus einem Text. */
export function scrub(s) {
  return String(s == null ? "" : s)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[E-Mail]")
    .replace(/eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]*)?/g, "[Token]")
    .replace(/((?:https?|wss?):\/\/[^\s?#'"()<>]*)[?#][^\s'"()<>]*/gi, "$1")
    .replace(/\b(Bearer\s+|(?:apikey|token|key|secret|password|passwort)\s*[=:]\s*)[^\s,;"')]+/gi, "$1[Token]")
    // lange Base64-/Hex-Folgen; reine Wörter und snake_case-Namen (z. B. k27_push_sub) bleiben stehen
    .replace(/[A-Za-z0-9+_=-]{24,}/g, m => (/^[a-z]+$/i.test(m) || (/_/.test(m) && /^[a-z0-9_]+$/.test(m)) ? m : "[Token]"))
    .replace(/[A-Za-z0-9+/=]{24,}/g, m => (/[a-z]/.test(m) && /[A-Z]/.test(m) && /\d/.test(m) ? "[Token]" : m))
    .replace(/\d{7,}/g, "[Zahl]");
}

/** Nur Dateiname:Zeile:Spalte, ohne Adresse davor, höchstens 5 Zeilen. */
export function shortStack(stack) {
  const out = [];
  for (const line of String(stack || "").split("\n")) {
    const m = line.match(/([\w.-]+\.m?js)(?:\?[^\s:)]*)?:(\d+):(\d+)/);
    if (m) out.push(`${m[1]}:${m[2]}:${m[3]}`);
    if (out.length >= 5) break;
  }
  return out;
}

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function write(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch (e) { /* Speicher voll: Protokoll ist unwichtiger als Daten */ }
}

function message(err) {
  if (err == null) return "Unbekannter Fehler";
  if (typeof err === "string") return err;
  const m = err.message || err.error_description || err.msg || (err.reason && err.reason.message) || "";
  const code = err.code || err.status || "";
  const name = err.name && err.name !== "Error" ? err.name + ": " : "";
  if (m) return name + m + (code ? ` (${code})` : "");
  try { return JSON.stringify(err).slice(0, 300); } catch (e) { return String(err); }
}

let busy = false;
/** Einen Fehler ins Protokoll schreiben. where: kurze Angabe, wo es passiert ist (z. B. "sync"). */
export function logErr(where, err, extraStack) {
  if (busy) return;
  busy = true;
  try {
    const raw = message(err);
    if (IGNORE.test(raw)) return;
    const m = scrub(raw).slice(0, 300);
    const w = scrub(where || "").slice(0, 40);
    const s = shortStack((err && err.stack) || extraStack || "");
    const list = read();
    const last = list[list.length - 1];
    const t = new Date().toISOString();
    if (last && last.w === w && last.m === m) { last.n = (last.n || 1) + 1; last.t = t; last.v = VERSION; }
    else list.push({ t, v: VERSION, w, m, s, n: 1 });
    write(list);
  } catch (e) { /* das Protokoll darf nie selbst stören */ }
  finally { busy = false; }
}

export function errList() { return read(); }
export function errClear() { try { localStorage.removeItem(KEY); } catch (e) { } }

function iosVersion() {
  const ua = navigator.userAgent || "";
  const m = ua.match(/OS (\d+)[_.](\d+)(?:[_.](\d+))? like Mac OS X/);
  if (m) return "iOS " + [m[1], m[2], m[3]].filter(Boolean).join(".");
  const v = ua.match(/Version\/(\d+(?:\.\d+)*)/);
  return /Macintosh/.test(ua) ? "macOS/iPadOS (Safari " + (v ? v[1] : "?") + ")" : "kein iOS";
}
function standalone() {
  try { return !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches); } catch (e) { return false; }
}
const when = iso => { try { return new Date(iso).toLocaleString("de-AT", { timeZone: "Europe/Vienna", dateStyle: "short", timeStyle: "medium" }); } catch (e) { return iso; } };

/** Klartext zum Kopieren oder Teilen. */
export function errText() {
  const list = read();
  const head = [`Reisen ${VERSION}`, iosVersion(), standalone() ? "App vom Home-Bildschirm" : "im Browser", `${list.length} Einträge`].join(" · ");
  if (!list.length) return head + "\nKeine Fehler gespeichert.";
  const lines = list.slice().reverse().map(e =>
    `${when(e.t)} · ${e.v} · ${e.w}${e.n > 1 ? ` · ${e.n}×` : ""}\n  ${e.m}` + (e.s && e.s.length ? "\n  " + e.s.join(" < ") : ""));
  return head + "\n\n" + lines.join("\n\n");
}

// Unerwartete Fehler abfangen (einmal, auch wenn das Modul mehrfach geladen wird)
if (typeof window !== "undefined" && !window.__k27errlog) {
  window.__k27errlog = true;
  window.addEventListener("error", ev => {
    if (ev.target && ev.target !== window) return; // fehlende Bilder o. Ä.
    const at = ev.filename ? `${ev.filename}:${ev.lineno || 0}:${ev.colno || 0}` : "";
    logErr("fenster", ev.error || ev.message || "Fehler", at);
  }, true);
  window.addEventListener("unhandledrejection", ev => logErr("promise", ev.reason));
}
