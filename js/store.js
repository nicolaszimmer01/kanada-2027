/* Reisen · Daten: lokaler Speicher, Abgleich mit Supabase, Dateien.
   Jeder Eintrag ist ein "item" {s, id, kind, data, deleted, updated_at}. s ist der Bereich:
   't:<Reise>' für die Einträge einer Reise, 'u:<Konto>' für persönliche Einträge (Profil).
   Die Ansichten arbeiten immer in der gerade geöffneten Reise (S.scope) und nutzen kurze ids wie cfg_trip.
   Änderungen sind flache Patches (data || patch), dadurch überschreiben sich
   gleichzeitige Änderungen verschiedener Felder nicht. */
import { todayISO, pdt, dev } from "./core.js";
import { logErr } from "./errlog.js";

export const FIRST = "kanada27"; // erste Reise (aus Version 1)
const K = { items: "k27.v2.items", out: "k27.v2.outbox", cur: "k27.v2.cursor", meta: "k27.v2.meta", rej: "k27.v2.rejected", sync: "k27.synced", fout: "k27.fileout", seq: "k27.seq" };
const LEG = { items: "k27.items", out: "k27.outbox", cur: "k27.cursor" };
/** Eigener Speicherbereich, z. B. für die Vorschau (?demo), damit sich nichts mit echten Daten mischt. */
export function useNamespace(ns) { for (const o of [K, LEG]) for (const k in o) o[k] = o[k].replace(/^k27[a-z]*\./, ns + "."); }
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};

export const S = {
  items: new Map(), outbox: [], cursor: "", mode: "none", sb: null, user: null,
  status: "offline", err: "", access: "", rev: 0, rt: "", lastSync: ls.get(K.sync, ""),
  // aus k27_status (offline gemerkt): Rolle, Konto, Name, eigenes Kürzel, Reisen, Konten (nur Verwalter)
  role: "", uid: "", name: "", person: "", trips: [], people: [], known: [], statusAt: 0,
  scope: "" // gerade geöffnete Reise, z. B. 't:kanada27'
};
const META = ["role", "uid", "name", "person", "trips", "people", "known"];
let seq = ls.get(K.seq, 0);
const subs = new Set();
export function onChange(f) { subs.add(f); return () => subs.delete(f); }
const memo = new Map();
export function emit(src) { S.rev++; memo.clear(); subs.forEach(f => { try { f(src); } catch (e) { console.error(e); logErr("anzeige", e); } }); }
const key = (s, id) => s + "|" + id;
export const tripScope = id => "t:" + id;
export const tripIdOf = s => String(s || "").startsWith("t:") ? s.slice(2) : "";
export const userScope = () => "u:" + (S.uid || "lokal");
/** Die Reise (aus der Liste der Reisen), die zum Bereich gehört */
export const tripOf = (s = S.scope) => S.trips.find(t => tripScope(t.id) === s) || null;
/** Reise öffnen: alle Ansichten lesen und schreiben ab jetzt dort */
export function setScope(s) { if (S.scope === s) return; S.scope = s; memo.clear(); emit("scope"); }
/** Kurz in einer anderen Reise rechnen (Statistik über alle Reisen), ohne sie zu öffnen */
export function inScope(s, fn) { const o = S.scope; S.scope = s; try { return fn(); } finally { S.scope = o; } }

/* ---------- Laden und Speichern ---------- */
/** Buchungsnummern liegen nie in der App (Nicolas, 12.12.2026): Feld nr und alte Verlaufs-Einträge dazu entfernen */
function noNr(x) {
  const d = x && x.kind === "book" && x.data; if (!d) return x;
  const h = Array.isArray(d._h) && d._h.some(e => e && e.c && "nr" in e.c);
  if (!("nr" in d) && !h) return x;
  const nd = Object.assign({}, d); delete nd.nr;
  if (h) nd._h = d._h.map(e => { if (!e || !e.c || !("nr" in e.c)) return e; const c = Object.assign({}, e.c); delete c.nr; return Object.assign({}, e, { c }); }).filter(e => !e || !e.c || Object.keys(e.c).length);
  return Object.assign({}, x, { data: nd });
}
export function loadLocal() {
  let arr = ls.get(K.items, null), out = ls.get(K.out, null);
  if (arr == null) {
    // Version 1 → 2: Daten auf diesem Gerät gehören zur ersten Reise
    const old = ls.get(LEG.items, null);
    arr = old ? old.map(x => Object.assign({}, x, { s: tripScope(FIRST) })) : [];
    out = ls.get(LEG.out, []).map(o => Object.assign({}, o, { s: tripScope(FIRST) }));
    if (old && ls.set(K.items, arr) && ls.set(K.out, out)) [LEG.items, LEG.out, LEG.cur].forEach(ls.del);
  }
  S.items = new Map(arr.map(x => [key(x.s, x.id), noNr(x)]));
  S.outbox = (out || []).map(o => { if (o.p && "nr" in o.p) { o.p = Object.assign({}, o.p); delete o.p.nr; } return o; });
  S.cursor = ls.get(K.cur, "");
  const m = ls.get(K.meta, {});
  META.forEach(k => { if (m[k] != null) S[k] = m[k]; });
}
let saveT = null;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
export function saveNow() {
  clearTimeout(saveT);
  ls.set(K.items, [...S.items.values()]);
  ls.set(K.out, S.outbox);
  ls.set(K.cur, S.cursor);
  ls.set(K.seq, seq);
  saveMeta();
}
export function saveMeta() { const m = {}; META.forEach(k => m[k] = S[k]); ls.set(K.meta, m); }
window.addEventListener("pagehide", saveNow);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });

/** Vorschau: Startinhalte in eine Reise legen */
export function seedIfEmpty(items, s) {
  if ([...S.items.values()].some(x => x.s === s)) return false;
  items.forEach(it => S.items.set(key(s, it.id), noNr({ s, id: it.id, kind: it.kind, data: it.data, del: false, u: "" })));
  saveNow(); emit("seed");
  return true;
}

/* ---------- Lesen ---------- */
export function allIn(s, kind) {
  const mk = s + "|" + kind;
  if (memo.has(mk)) return memo.get(mk);
  const a = [];
  for (const x of S.items.values()) if (x.s === s && x.kind === kind && !x.del) a.push(Object.assign({ id: x.id }, x.data));
  memo.set(mk, a);
  return a;
}
export const all = kind => allIn(S.scope, kind);
export function getIn(s, id) { const x = S.items.get(key(s, id)); return x && !x.del ? Object.assign({ id: x.id, _k: x.kind }, x.data) : null; }
export const get = id => getIn(S.scope, id);
export const has = id => S.items.has(key(S.scope, id));
export function cfgIn(s, k) { const x = S.items.get(key(s, "cfg_" + k)); return x && !x.del ? x.data : {}; }
export const cfg = k => cfgIn(S.scope, k);
export function setCfg(k, p) { patch("cfg_" + k, p, "cfg"); }
/** Neuigkeiten (R2): Einträge, die andere Konten seit „since“ geändert haben (u = Zeitpunkt auf dem Server, b = Konto) */
export const changedIn = (s, since) => [...S.items.values()].filter(x => x.s === s && x.u && x.u > since && x.b && x.b !== S.uid);
/** Alle Einträge eines Bereichs (für Sicherung und Vorlagen) */
export const itemsIn = s => [...S.items.values()].filter(x => x.s === s && !x.del);

/* ---------- Schreiben ---------- */
function queue(o) { o.seq = ++seq; S.outbox.push(o); saveSoon(); flushSoon(); }
/* F23 Änderungsverlauf: je Eintrag die letzten 12 Änderungen in data._h (Zeit, Konto, Person, alt → neu).
   Ohne Einstellungen, Kommentare und Umfragen; ohne interne Felder. Große Werte (Listen) nur als „…“, die lassen sich nicht zurücknehmen. */
const H_KIND = new Set(["cfg", "cmt", "poll", "err"]), H_FIELD = new Set(["_h", "files", "ord", "at", "by", "rel", "seen", "nr"]);
let histWho = () => "";
/** Main setzt hier, wie das Kürzel der eigenen Person gefunden wird */
export function setHistWho(f) { histWho = f; }
function histEntry(cur, p) {
  if (!cur || cur.del || H_KIND.has(cur.kind)) return null;
  const c = {}, big = v => v != null && typeof v === "object" && JSON.stringify(v).length > 240;
  for (const k of Object.keys(p)) {
    if (H_FIELD.has(k) || k.startsWith("v_")) continue;
    const o = cur.data[k] === undefined ? null : cur.data[k], n = p[k] === undefined ? null : p[k];
    if (JSON.stringify(o) === JSON.stringify(n)) continue;
    c[k] = [big(o) ? "…" : o, big(n) ? "…" : n];
  }
  return Object.keys(c).length ? { t: new Date().toISOString(), u: S.uid || "", w: histWho() || "", c } : null;
}
export function patchIn(s, id, p, kind) {
  if (!s) return;
  if (p && "nr" in p && (kind === "book" || (S.items.get(key(s, id)) || {}).kind === "book")) { p = Object.assign({}, p); delete p.nr; }
  const k0 = key(s, id), cur = S.items.get(k0);
  const he = histEntry(cur, p);
  if (he) p = Object.assign({}, p, { _h: (cur.data._h || []).concat([he]).slice(-12) });
  const k = kind || (cur && cur.kind);
  if (!k) return;
  S.items.set(k0, { s, id, kind: k, data: Object.assign({}, cur ? cur.data : {}, p), del: cur ? cur.del : false, u: cur ? cur.u : "", b: S.uid || "" });
  queue({ s, id, kind: k, p, del: null });
  emit("local");
}
export const patch = (id, p, kind) => patchIn(S.scope, id, p, kind);
export const newId = kind => kind.slice(0, 1) + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export function addIn(s, kind, data, id) { const nid = id || newId(kind); patchIn(s, nid, data, kind); return nid; }
export const add = (kind, data, id) => addIn(S.scope, kind, data, id);
function setDel(s, id, del) {
  const cur = S.items.get(key(s, id)); if (!cur) return;
  cur.del = del; cur.b = S.uid || ""; queue({ s, id, kind: cur.kind, p: {}, del }); emit("local");
}
export const remove = id => setDel(S.scope, id, true);
export const restore = id => setDel(S.scope, id, false);
export const removeIn = (s, id) => setDel(s, id, true);
export const restoreIn = (s, id) => setDel(s, id, false);

/* ---------- Abgleich mit Supabase ---------- */
function tsISO(s) { const d = pdt(s); return d ? d.toISOString() : ""; }
function applyRemote(r, keepCursor) {
  if (!r || !r.id || !r.scope) return;
  const s = r.scope;
  let data = r.data || {}, del = !!r.deleted;
  for (const o of S.outbox) if (o.s === s && o.id === r.id) { data = Object.assign({}, data, o.p); if (o.del != null) del = o.del; }
  const u = tsISO(r.updated_at);
  S.items.set(key(s, r.id), noNr({ s, id: r.id, kind: r.kind, data, del, u, b: r.updated_by || "" }));
  if (!keepCursor && u && (!S.cursor || u > S.cursor)) S.cursor = u;
}

export function cloudReady() { return !!(S.sb && S.user); }
export async function initCloud(url, key) {
  S.mode = "cloud";
  S.sb = window.supabase.createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "k27-auth", detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 10 } }
  });
  let sess = null;
  try { const { data } = await S.sb.auth.getSession(); sess = data && data.session; } catch (e) { }
  if (sess) S.user = sess.user;
  else {
    // Offline mit abgelaufenem Zugang: gespeicherte Anmeldung weiter nutzen, Erneuerung folgt mit Netz
    const raw = ls.get("k27-auth", null);
    S.user = raw && raw.user && raw.refresh_token ? raw.user : null;
    S.authStale = !!S.user;
  }
  S.sb.auth.onAuthStateChange((ev, session) => {
    if (session) { S.user = session.user; S.authStale = false; }
    else if (ev === "SIGNED_OUT") { S.user = null; emit("auth"); }
  });
  return S.user;
}
async function freshAuth() {
  if (!S.authStale) return;
  const { data } = await S.sb.auth.getSession();
  if (data && data.session) { S.user = data.session.user; S.authStale = false; return; }
  if (!ls.get("k27-auth", null)) { S.user = null; emit("auth"); throw new Error("Bitte neu anmelden."); }
  throw new Error("offline");
}
export async function login(email, password) {
  const { data, error } = await S.sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  S.user = data.user;
  return data.user;
}
export async function logout(wipe) {
  try { if (S.ch) { await S.sb.removeChannel(S.ch); S.ch = null; } await S.sb.auth.signOut(); } catch (e) { }
  S.user = null;
  if (wipe) {
    [K.items, K.out, K.cur, K.meta, K.rej, K.sync, K.fout, LEG.items, LEG.out, LEG.cur].forEach(ls.del);
    S.items = new Map(); S.outbox = []; S.cursor = ""; S.trips = []; S.known = []; S.people = [];
    try { await caches.delete(FC); } catch (e) { }
  }
  emit("auth");
}

let flushT = null;
function flushSoon() { if (!cloudReady()) return; clearTimeout(flushT); flushT = setTimeout(() => syncNow(true), 600); }

const denied = e => e && (e.code === "42501" || /row-level security|permission denied|Kein Zugriff/i.test(e.message || ""));
async function flush() {
  while (S.outbox.length) {
    const byKey = new Map();
    for (const o of S.outbox) {
      const k = key(o.s, o.id);
      const g = byKey.get(k) || { s: o.s, id: o.id, kind: o.kind, p: {}, del: null, seqs: [] };
      Object.assign(g.p, o.p); if (o.del != null) g.del = o.del; g.kind = o.kind; g.seqs.push(o.seq);
      byKey.set(k, g);
    }
    for (const g of byKey.values()) {
      const { data, error } = await S.sb.rpc("k27_put", { p_scope: g.s, p_id: g.id, p_kind: g.kind, p_patch: g.p, p_deleted: g.del });
      const done = new Set(g.seqs);
      if (error) {
        // Kein Schreibrecht mehr (Reise gelöscht oder nicht mehr dabei): beiseitelegen statt alles zu blockieren
        if (denied(error) && S.access === "ok" && g.s && !writable(g.s)) {
          const rej = ls.get(K.rej, []); rej.push(...S.outbox.filter(o => done.has(o.seq))); ls.set(K.rej, rej.slice(-200));
          S.outbox = S.outbox.filter(o => !done.has(o.seq)); saveSoon(); continue;
        }
        throw error;
      }
      S.outbox = S.outbox.filter(o => !done.has(o.seq));
      applyRemote(Array.isArray(data) ? data[0] : data);
      saveSoon();
    }
  }
}
/** Darf dieses Konto laut letzter Abfrage dort schreiben? */
function writable(s) {
  if (s.startsWith("u:")) return s === userScope() || (S.role === "admin" && S.people.some(p => p.role === "admin" && "u:" + p.uid === s));
  const t = tripOf(s); return !!(t && !t.deleted);
}
const SEL = "scope,id,kind,data,deleted,updated_at,updated_by";
/** Einen neu sichtbaren Bereich vollständig laden (der Cursor bleibt, damit nichts anderes übersprungen wird) */
async function pullAll(s) {
  let from = 0; const seen = new Set();
  for (;;) {
    const { data, error } = await S.sb.from("items").select(SEL).eq("scope", s).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    data.forEach(r => { seen.add(r.id); applyRemote(r, true); });
    if (data.length < 1000) break;
    from += 1000;
  }
  // Was die Datenbank in diesem Bereich nicht kennt und nicht noch hochgeladen werden muss, ist veraltet
  // (z. B. Reste aus Version 1, die eine alte App aus einer anderen Reise geholt hat)
  const pend = new Set(S.outbox.filter(o => o.s === s).map(o => o.id));
  for (const [k, x] of S.items) if (x.s === s && !seen.has(x.id) && !pend.has(x.id)) S.items.delete(k);
  memo.clear();
}
/** Bereiche, die dieses Konto sehen darf: eigene Reisen und das eigene Profil */
export function scopes() {
  const a = S.trips.map(t => tripScope(t.id)); if (S.uid) a.push(userScope());
  /* Verwalter sehen die Profil-Dokumente der anderen Verwalter (Antwort 14 B) */
  if (S.uid && S.role === "admin") S.people.forEach(p => { if (p.role === "admin" && p.uid && p.uid !== S.uid) a.push("u:" + p.uid); });
  return a;
}
async function pull() {
  for (const s of scopes()) if (!S.known.includes(s)) { await pullAll(s); S.known = S.known.concat(s); saveMeta(); }
  const since = S.cursor ? new Date(Date.parse(S.cursor) - 120000).toISOString() : "1970-01-01T00:00:00Z";
  let from = 0, n = 0;
  for (;;) {
    const { data, error } = await S.sb.from("items").select(SEL)
      .gt("updated_at", since).order("updated_at", { ascending: true }).order("scope", { ascending: true }).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    data.forEach(r => applyRemote(r)); n += data.length;
    if (data.length < 1000) break;
    from += 1000;
  }
  saveSoon();
  return n;
}
function subscribe() {
  if (S.ch || !cloudReady()) return;
  S.ch = S.sb.channel("k27-items")
    .on("postgres_changes", { event: "*", schema: "public", table: "items" }, pl => {
      const r = pl.new;
      if (r && r.id && r.scope) { applyRemote(r); saveSoon(); emit("remote"); }
    })
    .subscribe(st => { S.rt = st; });
}
/** Daten von Reisen entfernen, zu denen dieses Konto nicht mehr gehört */
function purge() {
  const ok = new Set(scopes());
  let n = 0;
  for (const [k, x] of S.items) if (x.s.startsWith("t:") && !ok.has(x.s) && !S.outbox.some(o => o.s === x.s)) { S.items.delete(k); n++; }
  S.known = S.known.filter(s => ok.has(s) || s.startsWith("u:"));
  if (n) { saveSoon(); }
}
function applyStatus(d) {
  S.role = d.role || "guest"; S.uid = d.uid || ""; S.name = d.name || ""; S.person = d.person || "";
  S.trips = Array.isArray(d.trips) ? d.trips : []; S.people = Array.isArray(d.people) ? d.people : [];
  S.tripNewAll = d.tripnew === "all"; // SQL v4: alle Konten dürfen Reisen anlegen
  S.statusAt = Date.now();
  if (S.uid) setTimeout(() => cleanTmp(), 4000);
  purge(); saveMeta(); emit("trips");
}
export async function checkAccess() {
  try {
    await freshAuth();
    const { data, error } = await S.sb.rpc("k27_status");
    if (error) {
      if (/k27_status|function|schema cache/i.test(error.message || "") || error.code === "PGRST202" || error.code === "42883") S.access = "setup";
      else throw error;
    } else if (!data || !data.member) S.access = "member";
    else if ((+data.version || 1) < 2) S.access = "upgrade";
    else { S.access = "ok"; applyStatus(data); }
  } catch (e) { S.access = navigator.onLine ? "error" : "offline"; S.err = errText(e); if (navigator.onLine) logErr("zugriff", e); }
  return S.access;
}
async function rpc(fn, args) {
  const { data, error } = await S.sb.rpc(fn, args);
  if (error) throw error;
  return data;
}
/** „Wer bist du?“ in einer Reise festlegen */
export async function claim(tripId, p) {
  if (S.mode === "cloud") await rpc("k27_claim", { p_trip: tripId, p_person: p });
  S.trips = S.trips.map(t => t.id === tripId ? Object.assign({}, t, { person: p }) : t);
  if (!S.person) S.person = p;
  saveMeta(); emit("trips");
}
/** Neue Reise anlegen (nur Verwalter, braucht Internet). Gibt die Mitreisenden zurück. */
export async function tripNew(id, withUids) {
  if (S.mode !== "cloud") {
    const people = [{ uid: "", person: S.person || "N", name: S.name || "" }].concat(withUids.map(u => S.people.find(p => p.uid === u)).filter(Boolean));
    S.trips = S.trips.concat({ id, person: S.person || "N", deleted: false, mine: true, people });
    saveMeta(); emit("trips");
    return people;
  }
  const people = await rpc("k27_trip_new", { p_trip: id, p_with: withUids });
  await checkAccess();
  if (!S.known.includes(tripScope(id))) S.known = S.known.concat(tripScope(id));
  return people;
}
/** Konto zur Reise hinzufügen (person leer: Kürzel vergibt die Datenbank) oder entfernen. Gibt die Mitreisenden zurück. */
export async function tripMember(tripId, uid, person, remove) {
  let people;
  if (S.mode === "cloud") people = await rpc("k27_trip_member", { p_trip: tripId, p_user: uid, p_person: person || null, p_remove: !!remove });
  else {
    const t = S.trips.find(x => x.id === tripId), cur = ((t && t.people) || []).filter(p => p.uid !== uid);
    const a = S.people.find(p => p.uid === uid) || { uid, name: "" };
    people = remove ? cur : cur.concat(Object.assign({}, a, { person }));
  }
  if (Array.isArray(people)) S.trips = S.trips.map(t => t.id === tripId ? Object.assign({}, t, { people }) : t);
  saveMeta(); emit("trips");
  return people || [];
}
/** Reise löschen oder wiederherstellen */
export async function tripSet(id, deleted) {
  if (S.mode === "cloud") await rpc("k27_trip_set", { p_trip: id, p_deleted: deleted });
  S.trips = S.trips.map(t => t.id === id ? Object.assign({}, t, { deleted }) : t);
  saveMeta(); emit("trips");
}
/** Eigenen Namen im Profil ändern */
export async function setName(name) {
  if (S.mode === "cloud") await rpc("k27_profile", { p_name: name });
  S.name = name;
  S.trips.forEach(t => (t.people || []).forEach(p => { if (p.uid === S.uid) p.name = name; }));
  saveMeta(); emit("trips");
}
/** Namen eines anderen Kontos ändern (nur Verwalter) */
export async function setNameOf(uid, name) {
  if (S.mode === "cloud") await rpc("k27_profile", { p_name: name, p_user: uid });
  S.people = S.people.map(p => p.uid === uid ? Object.assign({}, p, { name }) : p);
  S.trips.forEach(t => (t.people || []).forEach(p => { if (p.uid === uid) p.name = name; }));
  saveMeta(); emit("trips");
}
let syncing = null;
export function syncNow(quiet) {
  if (!cloudReady()) return Promise.resolve();
  if (syncing) return syncing;
  // .finally erst nach der Zuweisung anhängen: sonst bleibt ein sofort fehlgeschlagener Lauf (offline) für immer hängen
  syncing = runSync(quiet).finally(() => { syncing = null; emit("remote"); });
  return syncing;
}
async function runSync(quiet) {
  try {
    if (!navigator.onLine) throw new Error("offline");
    await freshAuth();
    if (!quiet) { S.status = "sync"; emit("status"); }
    if (Date.now() - S.statusAt > 60000) { await checkAccess(); if (S.access !== "ok") throw new Error(S.err || "Kein Zugriff"); }
    await flush();
    await pull();
    await uploadPending();
    subscribe();
    S.status = "online"; S.err = "";
    S.lastSync = new Date().toISOString(); ls.set(K.sync, S.lastSync);
  } catch (e) {
    S.status = navigator.onLine ? "error" : "offline";
    S.err = errText(e);
    if (navigator.onLine && !(e && e.message === "offline")) logErr("abgleich", e);
    if (e && (e.code === "42501" || /row-level security|permission denied/i.test(e.message || ""))) S.access = "member";
  }
}
export function startSync() {
  syncNow();
  let tick = 0;
  // alle 30 s nachfassen, wenn noch Änderungen offen sind; sonst alle 2 Minuten abgleichen
  setInterval(() => { tick++; if (document.visibilityState === "visible" && (S.outbox.length || tick % 4 === 0)) syncNow(true); }, 30000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(true); });
  window.addEventListener("online", () => syncNow());
  window.addEventListener("offline", () => { S.status = "offline"; emit("status"); });
}
export function errText(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e || "");
  if (/invalid login credentials/i.test(m)) return "E-Mail oder Passwort stimmt nicht.";
  if (/email not confirmed/i.test(m)) return "Die E-Mail ist noch nicht bestätigt. In Supabase beim Anlegen „Auto Confirm User“ einschalten.";
  if (/failed to fetch|network|offline|load failed/i.test(m)) return "Keine Verbindung zum Internet.";
  if (/relation .*items.* does not exist|k27_put|k27_patch|column .*scope/i.test(m)) return "Die Datenbank braucht noch das SQL-Update auf Version 2.";
  return m || "Unbekannter Fehler";
}

/* ---------- Dateien (Supabase Storage, offline im Cache) ---------- */
const FC = "k27-files-v1";
const BUCKET = "k27";
const fkey = p => new Request(location.origin + "/__k27file/" + encodeURIComponent(p));
async function cachePut(path, blob, type) {
  try { const c = await caches.open(FC); await c.put(fkey(path), new Response(blob, { headers: { "content-type": type || blob.type || "application/octet-stream" } })); } catch (e) { }
}
async function cacheGet(path) {
  try { const c = await caches.open(FC); const r = await c.match(fkey(path)); return r ? await r.blob() : null; } catch (e) { return null; }
}
function loadImg(file) {
  return new Promise((ok, no) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => ok([im, u]); im.onerror = no; im.src = u; });
}
async function shrink(file, max, q) {
  const [im, u] = await loadImg(file);
  let w = im.naturalWidth, h = im.naturalHeight; const s = Math.min(1, max / Math.max(w, h));
  w = Math.round(w * s); h = Math.round(h * s);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  cv.getContext("2d").drawImage(im, 0, 0, w, h); URL.revokeObjectURL(u);
  return await new Promise(ok => cv.toBlob(ok, "image/jpeg", q));
}
const safeName = n => String(n || "Datei").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-60);
export async function addFile(file, s = S.scope) {
  let blob = file, name = file.name || "Datei", type = file.type || "application/octet-stream";
  if (/^image\//.test(type) && !/gif|svg/.test(type)) {
    try { const b = await shrink(file, 2000, 0.82); if (b) { blob = b; type = "image/jpeg"; name = name.replace(/\.[^.]+$/, "") + ".jpg"; } } catch (e) { }
  }
  const id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const path = s.startsWith("u:") ? `u/${S.uid || "lokal"}/${id}/${safeName(name)}` : `t/${tripIdOf(s)}/${id}/${safeName(name)}`;
  await cachePut(path, blob, type);
  if (S.mode === "cloud") { const q = ls.get(K.fout, []); q.push(path); ls.set(K.fout, q); uploadPending(); }
  return { id, name, type, size: blob.size, path, at: todayISO() };
}
let uploading = false;
async function uploadPending() {
  if (!cloudReady() || !navigator.onLine || uploading) return;
  uploading = true;
  try {
    let q = ls.get(K.fout, []);
    for (const p of q.slice()) {
      const b = await cacheGet(p);
      if (!b) { q = q.filter(x => x !== p); ls.set(K.fout, q); continue; }
      const { error } = await S.sb.storage.from(BUCKET).upload(p, b, { contentType: b.type || undefined, upsert: true });
      if (error) break;
      q = q.filter(x => x !== p); ls.set(K.fout, q);
    }
  } finally { uploading = false; }
}
export function pendingUploads() { return ls.get(K.fout, []).length; }
export async function fileBlob(f) {
  const c = await cacheGet(f.path);
  if (c) return c;
  if (cloudReady() && navigator.onLine) {
    const { data, error } = await S.sb.storage.from(BUCKET).download(f.path);
    if (!error && data) { await cachePut(f.path, data, f.type); return data; }
  }
  return null;
}
export async function isCached(f) { return !!(await cacheGet(f.path)); }
export async function deleteFile(f) {
  try { const c = await caches.open(FC); await c.delete(fkey(f.path)); } catch (e) { }
  if (cloudReady()) { try { await S.sb.storage.from(BUCKET).remove([f.path]); } catch (e) { } }
}
/** Lädt alle Anhänge auf dieses Gerät (für offline). */
export async function cacheAllFiles(onStep) {
  const files = [];
  for (const x of S.items.values()) if (!x.del && Array.isArray(x.data.files)) files.push(...x.data.files);
  let n = 0;
  for (const f of files) { if (!(await cacheGet(f.path))) await fileBlob(f); n++; onStep && onStep(n, files.length); }
  return files.length;
}
/** Legt eine Datei kurz in den Speicher und gibt einen Link zurück, den Safari selbst öffnet (Kalender, PDF). */
export async function tempLink(name, blob, type) {
  if (!cloudReady() || !navigator.onLine) return null;
  cleanTmp(true);
  const path = `tmp/${S.uid}/${Date.now().toString(36)}-${safeName(name)}`;
  const { error } = await S.sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: true });
  if (error) return null;
  const { data, error: e2 } = await S.sb.storage.from(BUCKET).createSignedUrl(path, 600);
  return e2 ? null : data.signedUrl;
}
/** Räumt alte Kurz-Links auf: Kopien unter tmp/<Konto>/ werden nach 15 Minuten gelöscht (der Link gilt nur 10 Minuten). */
let tmpCleaned = false;
export async function cleanTmp(force) {
  if ((tmpCleaned && !force) || !S.uid || !cloudReady() || !navigator.onLine) return;
  tmpCleaned = true;
  try {
    const dir = `tmp/${S.uid}`, { data } = await S.sb.storage.from(BUCKET).list(dir, { limit: 100 });
    const old = Date.now() - 15 * 60 * 1000;
    const gone = (data || []).filter(f => { const t = parseInt(String(f.name).split("-")[0], 36); return f.id && !(t > old); }).map(f => `${dir}/${f.name}`);
    if (gone.length) await S.sb.storage.from(BUCKET).remove(gone);
  } catch (e) { }
}
export { ls, dev };
