/* Kanada 2027 · Daten: lokaler Speicher, Abgleich mit Supabase, Dateien.
   Jeder Eintrag ist ein "item" {id, kind, data, deleted, updated_at}.
   Änderungen sind flache Patches (data || patch), dadurch überschreiben sich
   gleichzeitige Änderungen verschiedener Felder nicht. */
import { todayISO, pdt, dev } from "./core.js";

const K = { items: "k27.items", out: "k27.outbox", cur: "k27.cursor", sync: "k27.synced", fout: "k27.fileout", seq: "k27.seq" };
/** Eigener Speicherbereich, z. B. für die Vorschau (?demo), damit sich nichts mit echten Daten mischt. */
export function useNamespace(ns) { for (const k in K) K[k] = K[k].replace(/^k27[a-z]*\./, ns + "."); }
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};

export const S = {
  items: new Map(), outbox: [], cursor: "", mode: "none", sb: null, user: null,
  status: "offline", err: "", access: "", person: "", lastSync: ls.get(K.sync, ""), rev: 0, rt: ""
};
let seq = ls.get(K.seq, 0);
const subs = new Set();
export function onChange(f) { subs.add(f); return () => subs.delete(f); }
const memo = new Map();
function emit(src) { S.rev++; memo.clear(); subs.forEach(f => { try { f(src); } catch (e) { console.error(e); } }); }

/* ---------- Laden und Speichern ---------- */
export function loadLocal() {
  const arr = ls.get(K.items, []);
  S.items = new Map(arr.map(x => [x.id, x]));
  S.outbox = ls.get(K.out, []);
  S.cursor = ls.get(K.cur, "");
}
let saveT = null;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
export function saveNow() {
  clearTimeout(saveT);
  ls.set(K.items, [...S.items.values()]);
  ls.set(K.out, S.outbox);
  ls.set(K.cur, S.cursor);
  ls.set(K.seq, seq);
}
window.addEventListener("pagehide", saveNow);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });

export function seedIfEmpty(items) {
  if (S.items.size) return false;
  items.forEach(it => S.items.set(it.id, { id: it.id, kind: it.kind, data: it.data, del: false, u: "" }));
  saveNow(); emit("seed");
  return true;
}

/* ---------- Lesen ---------- */
export function all(kind) {
  if (memo.has(kind)) return memo.get(kind);
  const a = [];
  for (const x of S.items.values()) if (x.kind === kind && !x.del) a.push(Object.assign({ id: x.id }, x.data));
  memo.set(kind, a);
  return a;
}
export function get(id) { const x = S.items.get(id); return x && !x.del ? Object.assign({ id: x.id, _k: x.kind }, x.data) : null; }
export function cfg(key) { const x = S.items.get("cfg_" + key); return x && !x.del ? x.data : {}; }
export function setCfg(key, p) { patch("cfg_" + key, p, "cfg"); }

/* ---------- Schreiben ---------- */
function queue(o) { o.seq = ++seq; S.outbox.push(o); saveSoon(); flushSoon(); }
export function patch(id, p, kind) {
  const cur = S.items.get(id);
  const k = kind || (cur && cur.kind);
  if (!k) return;
  S.items.set(id, { id, kind: k, data: Object.assign({}, cur ? cur.data : {}, p), del: cur ? cur.del : false, u: cur ? cur.u : "" });
  queue({ id, kind: k, p, del: null });
  emit("local");
}
export function add(kind, data, id) {
  const nid = id || (kind.slice(0, 1) + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  patch(nid, data, kind);
  return nid;
}
export function remove(id) {
  const cur = S.items.get(id); if (!cur) return;
  cur.del = true; queue({ id, kind: cur.kind, p: {}, del: true }); emit("local");
}
export function restore(id) {
  const cur = S.items.get(id); if (!cur) return;
  cur.del = false; queue({ id, kind: cur.kind, p: {}, del: false }); emit("local");
}

/* ---------- Abgleich mit Supabase ---------- */
function tsISO(s) { const d = pdt(s); return d ? d.toISOString() : ""; }
function applyRemote(r) {
  if (!r || !r.id) return;
  let data = r.data || {}, del = !!r.deleted;
  for (const o of S.outbox) if (o.id === r.id) { data = Object.assign({}, data, o.p); if (o.del != null) del = o.del; }
  const u = tsISO(r.updated_at);
  S.items.set(r.id, { id: r.id, kind: r.kind, data, del, u });
  if (u && (!S.cursor || u > S.cursor)) S.cursor = u;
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
    [K.items, K.out, K.cur, K.sync, K.fout].forEach(ls.del);
    S.items = new Map(); S.outbox = []; S.cursor = "";
    try { await caches.delete(FC); } catch (e) { }
  }
  emit("auth");
}

let flushT = null;
function flushSoon() { if (!cloudReady()) return; clearTimeout(flushT); flushT = setTimeout(() => syncNow(true), 600); }

async function flush() {
  while (S.outbox.length) {
    const byId = new Map();
    for (const o of S.outbox) {
      const g = byId.get(o.id) || { id: o.id, kind: o.kind, p: {}, del: null, seqs: [] };
      Object.assign(g.p, o.p); if (o.del != null) g.del = o.del; g.kind = o.kind; g.seqs.push(o.seq);
      byId.set(o.id, g);
    }
    for (const g of byId.values()) {
      const { data, error } = await S.sb.rpc("k27_patch", { p_id: g.id, p_kind: g.kind, p_patch: g.p, p_deleted: g.del });
      if (error) throw error;
      const done = new Set(g.seqs);
      S.outbox = S.outbox.filter(o => !done.has(o.seq));
      applyRemote(Array.isArray(data) ? data[0] : data);
      saveSoon();
    }
  }
}
async function pull() {
  const since = S.cursor ? new Date(Date.parse(S.cursor) - 120000).toISOString() : "1970-01-01T00:00:00Z";
  let from = 0, n = 0;
  for (;;) {
    const { data, error } = await S.sb.from("items").select("id,kind,data,deleted,updated_at")
      .gt("updated_at", since).order("updated_at", { ascending: true }).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    data.forEach(applyRemote); n += data.length;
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
      if (r && r.id) { applyRemote(r); saveSoon(); emit("remote"); }
    })
    .subscribe(st => { S.rt = st; });
}
export async function checkAccess() {
  try {
    await freshAuth();
    const { data, error } = await S.sb.rpc("k27_status");
    if (error) {
      if (/k27_status|function|schema cache/i.test(error.message || "") || error.code === "PGRST202" || error.code === "42883") S.access = "setup";
      else throw error;
    } else { S.access = data && data.member ? "ok" : "member"; S.person = (data && data.person) || ""; }
  } catch (e) { S.access = navigator.onLine ? "error" : "offline"; S.err = errText(e); }
  return S.access;
}
/** Merkt sich im Konto, welche Person (N oder A) es ist. */
export async function setPerson(p) {
  if (!cloudReady()) return false;
  const { error } = await S.sb.rpc("k27_set_person", { p_person: p });
  if (!error) S.person = p;
  return !error;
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
    await flush();
    await pull();
    await uploadPending();
    subscribe();
    S.status = "online"; S.err = "";
    S.lastSync = new Date().toISOString(); ls.set(K.sync, S.lastSync);
  } catch (e) {
    S.status = navigator.onLine ? "error" : "offline";
    S.err = errText(e);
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
  if (/relation .*items.* does not exist|k27_patch/i.test(m)) return "Die Datenbank ist noch nicht eingerichtet (SQL-Skript fehlt).";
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
export async function addFile(file) {
  let blob = file, name = file.name || "Datei", type = file.type || "application/octet-stream";
  if (/^image\//.test(type) && !/gif|svg/.test(type)) {
    try { const b = await shrink(file, 2000, 0.82); if (b) { blob = b; type = "image/jpeg"; name = name.replace(/\.[^.]+$/, "") + ".jpg"; } } catch (e) { }
  }
  const id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const path = `f/${id}/${safeName(name)}`;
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
  const path = `tmp/${Date.now().toString(36)}-${safeName(name)}`;
  const { error } = await S.sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: true });
  if (error) return null;
  const { data, error: e2 } = await S.sb.storage.from(BUCKET).createSignedUrl(path, 3600);
  return e2 ? null : data.signedUrl;
}
export { ls, dev };
