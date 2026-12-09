// Reisen · täglicher Job auf GitHub Actions (läuft stündlich, erinnert pro Reise einmal am Tag)
// 1. Hält die kostenlose Supabase-Datenbank wach.
// 2. Schickt Push-Erinnerungen an Fristen der Aufgaben (7 Tage vorher, am Vortag, am Tag selbst),
//    ab 8 Uhr Wiener Zeit, während einer Reise ab 8 Uhr Ortszeit dieser Reise. Nach 22 Uhr kommt nichts mehr.
//    Jede Reise erinnert nur die Konten, die bei ihr dabei sind.
// Die Protokolle sind öffentlich sichtbar: Dieser Job gibt deshalb nur Zahlen aus, nie Inhalte oder Namen.
import fs from "node:fs";

const src = fs.readFileSync(new URL("../../config.js", import.meta.url), "utf8");
const C = Function("window", src + "\nreturn window.K27_CONFIG;")({});
const TOKEN = process.env.K27_PUSH_TOKEN || "";
const FORCE = process.env.K27_FORCE === "1";
export const FIRST = "kanada27";

async function rpc(fn, body) {
  const r = await fetch(`${C.url.replace(/\/$/, "")}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: C.key, "Content-Type": "application/json" },
    body: JSON.stringify(body || {})
  });
  if (!r.ok) throw new Error(`${fn}: HTTP ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export const ymd = (tz, d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
export const hourIn = (tz, d = new Date()) => +new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(d);
const dd = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
const label = n => (n === 0 ? "Heute" : n === 1 ? "Morgen" : "In 7 Tagen");
const okTz = tz => { if (typeof tz !== "string" || !tz) return false; try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch (e) { return false; } };

/** Offene Aufgaben, die heute oder früher fällig sind (für die Zahl am App-Symbol) */
export const overdue = (tasks, today) => tasks.filter(x => !x.done && /^\d{4}-\d{2}-\d{2}$/.test(x.due || "") && dd(today, x.due) <= 0).length;

/** Welche Erinnerung ist heute fällig? Gibt null zurück, wenn nichts ansteht. */
export function reminder(tasks, today) {
  const open = tasks.filter(x => !x.done && /^\d{4}-\d{2}-\d{2}$/.test(x.due || ""));
  const due = open.map(x => ({ x, n: dd(today, x.due) })).filter(o => o.n === 0 || o.n === 1 || o.n === 7)
    .sort((a, b) => a.n - b.n || String(a.x.t).localeCompare(String(b.x.t)));
  const badge = overdue(tasks, today);
  if (!due.length) return null;
  if (due.length === 1) {
    const { x, n } = due[0];
    return { title: n === 7 ? "In 7 Tagen fällig" : label(n) + " fällig", body: String(x.t || "Aufgabe"), url: "#aufgabe/" + encodeURIComponent(x.id), tag: "k27-frist", badge };
  }
  const groups = [0, 1, 7].map(n => [n, due.filter(o => o.n === n).map(o => String(o.x.t || "Aufgabe"))]).filter(([, a]) => a.length);
  return { title: `${due.length} Fristen`, body: groups.map(([n, a]) => `${label(n)}: ${a.join(", ")}`).join(" · "), url: "#aufgaben", tag: "k27-frist", badge };
}

/** Ortszeit einer Reise: vor und nach der Reise Wien (Heimat), während der Reise das Reiseziel */
export function tripClock(cfg, id, now = new Date()) {
  const homeTz = okTz(cfg.homeTz) ? cfg.homeTz : "Europe/Vienna";
  const awayTz = okTz(cfg.awayTz) ? cfg.awayTz : (id === FIRST ? "America/Edmonton" : homeTz);
  const homeDay = ymd(homeTz, now);
  const onTrip = !!(cfg.d0 && cfg.d1 && homeDay >= cfg.d0 && homeDay <= cfg.d1);
  const tz = onTrip ? awayTz : homeTz;
  return { tz, today: ymd(tz, now), h: hourIn(tz, now) };
}

/**
 * Plant die Mitteilungen dieses Laufs. Reine Funktion (ohne Netz), damit sie sich testen lässt.
 * Gibt zurück: { sends: [{sub, msg}], done: [{key, day}], info: {...Zahlen} }
 */
export function plan(job, now = new Date(), force = false) {
  const subs = job.subs || [];
  const trips = (job.trips && job.trips.length) ? job.trips
    : [{ id: FIRST, trip: job.trip || {}, tasks: job.tasks || [], members: null, sent: [] }]; // Datenbank noch Version 1
  const info = { trips: trips.length, night: 0, already: 0, nosubs: 0, quiet: 0, due: 0 };
  const sends = [], done = [];
  // Zahl am App-Symbol: alle überfälligen Aufgaben aller Reisen des Kontos
  const badgeOf = new Map();
  const ctx = trips.map(t => {
    const cfg = t.trip || {}, clk = tripClock(cfg, t.id, now);
    const uids = t.members ? new Set(t.members.map(m => m.user_id)) : null;
    const n = overdue(t.tasks || [], clk.today);
    if (uids) for (const u of uids) badgeOf.set(u, (badgeOf.get(u) || 0) + n);
    return { t, cfg, clk, uids };
  });
  for (const { t, cfg, clk, uids } of ctx) {
    const sent = new Set([...(t.sent || []), ...(t.id === FIRST ? job.sent || [] : [])]);
    if ((clk.h < 8 || clk.h >= 22) && !force) { info.night++; continue; } // Nachtruhe
    if (sent.has(clk.today) && !force) { info.already++; continue; }
    // Wer ist bei dieser Reise dabei? Alte Anmeldungen ohne Konto gehören zur ersten Reise.
    const mine = subs.filter(s => uids ? (s.user_id ? uids.has(s.user_id) : t.id === FIRST) : true);
    if (!mine.length) { info.nosubs++; continue; }
    const key = job.trips && job.trips.length ? "t:" + t.id : "*";
    const msg = reminder(t.tasks || [], clk.today);
    if (!msg) { info.quiet++; done.push({ key, day: clk.today }); continue; }
    info.due++;
    const many = trips.length > 1, title = String(cfg.title || "").slice(0, 40);
    for (const s of mine) {
      const m = Object.assign({}, msg, { trip: t.id, tag: "k27-frist-" + t.id });
      if (many && title) m.title = title + " · " + msg.title;
      if (s.user_id && badgeOf.has(s.user_id)) m.badge = badgeOf.get(s.user_id);
      sends.push({ sub: s, msg: m, key, day: clk.today });
    }
  }
  return { sends, done, info };
}

async function main() {
  if (!C.url || !C.key) { console.log("Datenbank noch nicht eingetragen, nichts zu tun."); return; }
  await rpc("k27_ping");
  if (!TOKEN) { console.log("Datenbank wach gehalten. Ohne Push-Schlüssel keine Erinnerungen."); return; }
  const job = await rpc("k27_push_job", { p_token: TOKEN });
  const { sends, done, info } = plan(job, new Date(), FORCE);
  console.log(`Datenbank wach gehalten. Reisen: ${info.trips}, Nachtruhe: ${info.night}, schon erinnert: ${info.already}, ohne iPhone: ${info.nosubs}, ohne Fristen: ${info.quiet}, mit Fristen: ${info.due}.`);
  let sent = 0, failed = 0; const gone = new Set(), okKeys = new Map();
  if (sends.length) {
    const { default: webpush } = await import("web-push");
    const v = job.vapid || {};
    webpush.setVapidDetails(v.vapid_subject || "https://github.com", v.vapid_public, v.vapid_private);
    for (const { sub: s, msg, key, day } of sends) {
      if (gone.has(s.endpoint)) continue;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 8 * 3600, urgency: "normal" });
        sent++; okKeys.set(key, day);
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) { gone.add(s.endpoint); okKeys.set(key, day); }
        else { failed++; console.log("Senden fehlgeschlagen, Status", e.statusCode || "unbekannt"); }
      }
    }
  }
  // Tag als erledigt merken: Reisen ohne Fristen und Reisen, bei denen mindestens eine Mitteilung ankam
  const marks = done.concat([...okKeys].map(([key, day]) => ({ key, day })));
  const goneArr = [...gone];
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const body = { p_token: TOKEN, p_day: m.day, p_gone: i === 0 ? goneArr : [] };
    if (m.key !== "*") body.p_key = m.key;
    await rpc("k27_push_done", body);
  }
  if (sends.length) console.log(`Erinnerungen: ${sent} gesendet, ${failed} fehlgeschlagen, ${gone.size} abgemeldet.`);
  if (failed && !sent) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  main().catch(e => { console.log("Fehler:", e.message); process.exitCode = 1; });
}
