// Kanada 2027 · täglicher Job auf GitHub Actions
// 1. Hält die kostenlose Supabase-Datenbank wach.
// 2. Schickt Push-Erinnerungen an Fristen der Aufgaben (7 Tage vorher, am Vortag, am Tag selbst),
//    um 8 Uhr Wiener Zeit, während der Reise um 8 Uhr Ortszeit.
// Die Protokolle sind öffentlich sichtbar: Dieser Job gibt deshalb nur Zahlen aus, nie Inhalte.
import fs from "node:fs";

const src = fs.readFileSync(new URL("../../config.js", import.meta.url), "utf8");
const C = Function("window", src + "\nreturn window.K27_CONFIG;")({});
const TOKEN = process.env.K27_PUSH_TOKEN || "";
const FORCE = process.env.K27_FORCE === "1";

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

/** Welche Erinnerung ist heute fällig? Gibt null zurück, wenn nichts ansteht. */
export function reminder(tasks, today) {
  const open = tasks.filter(x => !x.done && /^\d{4}-\d{2}-\d{2}$/.test(x.due || ""));
  const due = open.map(x => ({ x, n: dd(today, x.due) })).filter(o => o.n === 0 || o.n === 1 || o.n === 7)
    .sort((a, b) => a.n - b.n || String(a.x.t).localeCompare(String(b.x.t)));
  const badge = open.filter(x => dd(today, x.due) <= 0).length;
  if (!due.length) return null;
  if (due.length === 1) {
    const { x, n } = due[0];
    return { title: n === 7 ? "In 7 Tagen fällig" : label(n) + " fällig", body: String(x.t || "Aufgabe"), url: "#aufgabe/" + encodeURIComponent(x.id), tag: "k27-frist", badge };
  }
  const groups = [0, 1, 7].map(n => [n, due.filter(o => o.n === n).map(o => String(o.x.t || "Aufgabe"))]).filter(([, a]) => a.length);
  return { title: `${due.length} Fristen`, body: groups.map(([n, a]) => `${label(n)}: ${a.join(", ")}`).join(" · "), url: "#aufgaben", tag: "k27-frist", badge };
}

async function main() {
  if (!C.url || !C.key) { console.log("Datenbank noch nicht eingetragen, nichts zu tun."); return; }
  await rpc("k27_ping");
  if (!TOKEN) { console.log("Datenbank wach gehalten. Ohne Push-Schlüssel keine Erinnerungen."); return; }
  const job = await rpc("k27_push_job", { p_token: TOKEN });
  const trip = job.trip || {};
  const homeTz = trip.homeTz || "Europe/Vienna", awayTz = trip.awayTz || "America/Edmonton";
  const homeDay = ymd(homeTz);
  const onTrip = !!(trip.d0 && trip.d1 && homeDay >= trip.d0 && homeDay <= trip.d1);
  const tz = onTrip ? awayTz : homeTz, today = ymd(tz), h = hourIn(tz);
  console.log(`Datenbank wach gehalten. Ortszeit ${String(h).padStart(2, "0")} Uhr.`);
  if (h < 8 && !FORCE) { console.log("Vor 8 Uhr, Erinnerungen kommen beim nächsten Lauf."); return; }
  if ((job.sent || []).includes(today) && !FORCE) { console.log("Heute schon erinnert."); return; }
  if (!job.subs || !job.subs.length) { console.log("Noch kein iPhone für Mitteilungen angemeldet."); return; }
  const msg = reminder(job.tasks || [], today);
  if (!msg) { await rpc("k27_push_done", { p_token: TOKEN, p_day: today, p_gone: [] }); console.log("Heute keine Fristen."); return; }
  const { default: webpush } = await import("web-push");
  const v = job.vapid || {};
  webpush.setVapidDetails(v.vapid_subject || "https://github.com", v.vapid_public, v.vapid_private);
  let sent = 0, failed = 0; const gone = [];
  for (const s of job.subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 8 * 3600, urgency: "normal" });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.endpoint); else { failed++; console.log("Senden fehlgeschlagen, Status", e.statusCode || "unbekannt"); }
    }
  }
  if (sent || gone.length) await rpc("k27_push_done", { p_token: TOKEN, p_day: today, p_gone: gone });
  console.log(`Erinnerungen: ${sent} gesendet, ${failed} fehlgeschlagen, ${gone.length} abgemeldet.`);
  if (failed && !sent) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  main().catch(e => { console.log("Fehler:", e.message); process.exitCode = 1; });
}
