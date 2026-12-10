// Reisen · täglicher Job auf GitHub Actions (läuft stündlich, erinnert pro Reise einmal am Tag)
// 1. Hält die kostenlose Supabase-Datenbank wach.
// 2. Schickt Push-Erinnerungen an Fristen der Aufgaben (7 Tage vorher, am Vortag, am Tag selbst),
//    ab 8 Uhr Wiener Zeit, während einer Reise ab 8 Uhr Ortszeit dieser Reise. Nach 22 Uhr kommt nichts mehr.
//    Jede Reise erinnert nur die Konten, die bei ihr dabei sind. Ist eine Aufgabe Personen zugewiesen
//    (Liste von Kürzeln in task.as), bekommen nur diese die Erinnerung; ohne Zuweisung alle Mitreisenden.
// 3. Sonntagabend ab 18 Uhr (Ortszeit der Reise) ein Wochenüberblick: was nächste Woche (Mo bis So) fällig ist,
//    ebenfalls nur an die Zugewiesenen.
// 4. Neue Kommentare (F22) an die anderen Mitreisenden, gebündelt je Lauf (8 bis 22 Uhr Ortszeit, nachts gesammelt).
//    Merker 'c:<Reise>' in push_log (Zeit des letzten gemeldeten Kommentars, Serverzeit). Ohne SQL-Update
//    (k27_push_job liefert kein 'cmts') läuft der Job wie bisher, nur ohne Kommentar-Push.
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

/** Kürzel, denen eine Aufgabe zugewiesen ist (leer = alle Mitreisenden) */
export const assignees = x => (Array.isArray(x.as) ? x.as : typeof x.as === "string" ? x.as.split(",") : [])
  .map(v => String(v || "").trim()).filter(Boolean);
/** Aufgaben, die eine Person betreffen: ihr zugewiesen oder niemandem zugewiesen */
export const forPerson = (tasks, person) => tasks.filter(x => { const a = assignees(x); return !a.length || (!!person && a.includes(person)); });
const wday = day => new Date(day + "T12:00:00Z").getUTCDay(); // 0 = Sonntag
const shortDay = day => ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][wday(day)] + " " + day.slice(8, 10) + "." + day.slice(5, 7) + ".";

/** Wochenüberblick am Sonntag: offene Aufgaben mit Frist Montag bis Sonntag der nächsten Woche */
export function weekly(tasks, today) {
  const next = tasks.filter(x => !x.done && /^\d{4}-\d{2}-\d{2}$/.test(x.due || ""))
    .map(x => ({ x, n: dd(today, x.due) })).filter(o => o.n >= 1 && o.n <= 7)
    .sort((a, b) => a.n - b.n || String(a.x.t).localeCompare(String(b.x.t)));
  if (!next.length) return null;
  const body = next.slice(0, 6).map(o => `${shortDay(o.x.due)} ${String(o.x.t || "Aufgabe")}`).join(" · ")
    + (next.length > 6 ? ` · und ${next.length - 6} weitere` : "");
  return { title: next.length === 1 ? "Nächste Woche: 1 Frist" : `Nächste Woche: ${next.length} Fristen`, body, url: "#aufgaben", tag: "k27-woche" };
}

/** Offene Aufgaben, die heute oder früher fällig sind (für die Zahl am App-Symbol) */
export const overdue = (tasks, today) => tasks.filter(x => !x.done && /^\d{4}-\d{2}-\d{2}$/.test(x.due || "") && dd(today, x.due) <= 0).length;

/** Welche Erinnerung ist heute fällig? Gibt null zurück, wenn nichts ansteht. */
/** C8: Meilenstein vor der Abreise (100, 30, 7 Tage), sonst null. Zählt nach Heimat-Kalendertag. */
export const MILESTONES = [100, 30, 7];
export function milestone(cfg, today) {
  if (!cfg || !/^\d{4}-\d{2}-\d{2}$/.test(cfg.d0 || "")) return null;
  const n = dd(today, cfg.d0);
  if (!MILESTONES.includes(n)) return null;
  const t = String(cfg.title || "die Reise").slice(0, 40);
  return { title: `Noch ${n} Tage!`, body: n === 7 ? `In einer Woche geht's los: ${t}` : `${n} Tage bis ${t}`, url: "#start", tag: "k27-meilenstein" };
}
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

/* ---------- Kommentare ---------- */
const clip = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
/** Wer einen Kommentar geschrieben hat: Konto laut Server (updated_by), sonst laut App (uid) */
export const cmtAuthor = c => String(c.author || c.uid || "");
/** Name des Schreibers: Name aus den Reise-Einstellungen zum Kürzel, sonst das Kürzel */
const cmtName = (c, cfg) => { const p = (cfg.persons || {})[c.by] || (cfg.former || {})[c.by]; return String(p || c.by || "Jemand"); };
const cmtUrl = c => (c.k === "task" ? "#aufgabe/" : "#buchung/") + encodeURIComponent(String(c.ref || ""));
/**
 * Mitteilung für eine Person aus den Kommentaren der anderen. cmts nach Zeit sortiert.
 * Einer: „<Name>: „<Text>““ · <Titel der Buchung>. Mehrere: „3 neue Kommentare“ mit den letzten drei.
 */
export function cmtMsg(cmts, cfg = {}) {
  if (!cmts.length) return null;
  if (cmts.length === 1) {
    const c = cmts[0];
    return { title: cmtName(c, cfg) + (c.rt ? " · " + clip(c.rt, 40) : ""), body: "„" + clip(c.txt, 140) + "“", url: cmtUrl(c), tag: "k27-cmt" };
  }
  const refs = new Set(cmts.map(c => c.ref));
  const body = cmts.slice(-3).map(c => `${cmtName(c, cfg)}${c.rt && refs.size > 1 ? " zu " + clip(c.rt, 24) : ""}: „${clip(c.txt, 60)}“`).join(" · ") + (cmts.length > 3 ? ` · und ${cmts.length - 3} weitere` : "");
  const one = refs.size === 1 ? cmts[0] : null;
  return { title: `${cmts.length} neue Kommentare` + (one && one.rt ? " · " + clip(one.rt, 30) : ""), body, url: one ? cmtUrl(one) : "#start", tag: "k27-cmt" };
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
 * Gibt zurück: { sends: [{sub, msg, key, day}], done: [{key, day}], info: {...Zahlen} }
 * Schlüssel im Protokoll: 't:<Reise>' tägliche Fristen, 'w:<Reise>' Wochenüberblick, '*' Datenbank Version 1.
 */
export function plan(job, now = new Date(), force = false) {
  const subs = job.subs || [];
  const v2 = !!(job.trips && job.trips.length);
  const trips = v2 ? job.trips
    : [{ id: FIRST, trip: job.trip || {}, tasks: job.tasks || [], members: null, sent: [] }]; // Datenbank noch Version 1
  const info = { trips: trips.length, night: 0, already: 0, nosubs: 0, quiet: 0, due: 0, week: 0, cmts: 0, cmtTrips: 0 };
  const sends = [], done = [];
  const ctx = trips.map(t => {
    const cfg = t.trip || {}, clk = tripClock(cfg, t.id, now);
    // Kürzel je Konto in dieser Reise
    const who = t.members ? new Map(t.members.map(m => [m.user_id, m.person || ""])) : null;
    return { t, cfg, clk, who };
  });
  // Wer bekommt was? Alte Anmeldungen ohne Konto gehören zur ersten Reise und behalten ihr Kürzel.
  const mineOf = ({ t, who }) => subs.filter(s => who ? (s.user_id ? who.has(s.user_id) : t.id === FIRST) : true)
    .map(s => ({ s, person: who && s.user_id ? who.get(s.user_id) : (s.person || "") }));
  // Zahl am App-Symbol: überfällige Aufgaben aller Reisen des Kontos, nur die, die das Konto betreffen
  const badgeOf = new Map();
  for (const c of ctx) {
    if (!c.who) continue;
    for (const [u, p] of c.who) badgeOf.set(u, (badgeOf.get(u) || 0) + overdue(forPerson(c.t.tasks || [], p), c.clk.today));
  }
  const many = trips.length > 1;
  const dress = (msg, c, s, tag) => {
    const m = Object.assign({}, msg, { trip: c.t.id, tag: tag + "-" + c.t.id });
    const title = String(c.cfg.title || "").slice(0, 40);
    if (many && title) m.title = title + " · " + msg.title;
    if (s.user_id && badgeOf.has(s.user_id)) m.badge = badgeOf.get(s.user_id);
    return m;
  };
  for (const c of ctx) {
    const { t, clk } = c;
    if ((clk.h < 8 || clk.h >= 22) && !force) { info.night++; continue; } // Nachtruhe
    const mine = mineOf(c);
    // 4. Kommentare (nur wenn die Datenbank 'cmts' liefert): an alle Mitreisenden außer dem Schreiber
    if (v2 && Array.isArray(t.cmts) && t.cmts.length) {
      const L = t.cmts.filter(x => x && x.ts && String(x.txt || "").trim()).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
      if (L.length) {
        const ckey = "c:" + t.id, last = L[L.length - 1].ts;
        let any = false;
        for (const { s, person } of mine) {
          const others = L.filter(x => s.user_id ? cmtAuthor(x) !== s.user_id && x.uid !== s.user_id : !(person && x.by === person));
          const msg = cmtMsg(others, c.cfg);
          if (!msg) continue;
          any = true;
          sends.push({ sub: s, msg: dress(msg, c, s, "k27-cmt"), key: ckey, day: clk.today, at: last });
        }
        info.cmts += L.length; if (any) info.cmtTrips++;
        else done.push({ key: ckey, day: clk.today, at: last });
      }
    }
    const tasks = t.tasks || [];
    // 1. Tägliche Fristen
    const sent = new Set([...(t.sent || []), ...(t.id === FIRST ? job.sent || [] : [])]);
    const key = v2 ? "t:" + t.id : "*";
    if (sent.has(clk.today) && !force) info.already++;
    else if (!mine.length) info.nosubs++;
    else {
      let any = false;
      const ms = milestone(c.cfg, clk.today);
      for (const { s, person } of mine) {
        let msg = reminder(forPerson(tasks, person), clk.today);
        // C8: Countdown-Meilenstein (100, 30, 7 Tage) einmal am Tag zusammen mit den Fristen bzw. allein
        if (ms) msg = msg ? Object.assign({}, msg, { title: ms.title + " · " + msg.title }) : Object.assign({}, ms);
        if (!msg) continue;
        any = true;
        const m = dress(msg, c, s, "k27-frist");
        sends.push({ sub: s, msg: m, key, day: clk.today });
      }
      if (any) info.due++;
      else { info.quiet++; done.push({ key, day: clk.today }); }
    }
    // 2. Wochenüberblick: Sonntag ab 18 Uhr Ortszeit, einmal pro Sonntag (erst wenn die Datenbank 'wsent' liefert)
    if (v2 && Array.isArray(t.wsent) && wday(clk.today) === 0 && (clk.h >= 18 || force) && mine.length) {
      const wkey = "w:" + t.id;
      if ((t.wsent || []).includes(clk.today) && !force) continue;
      let any = false;
      for (const { s, person } of mine) {
        const msg = weekly(forPerson(tasks, person), clk.today);
        if (!msg) continue;
        any = true;
        sends.push({ sub: s, msg: dress(msg, c, s, "k27-woche"), key: wkey, day: clk.today });
      }
      if (any) info.week++;
      else done.push({ key: wkey, day: clk.today });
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
  console.log(`Datenbank wach gehalten. Reisen: ${info.trips}, Nachtruhe: ${info.night}, schon erinnert: ${info.already}, ohne iPhone: ${info.nosubs}, ohne Fristen: ${info.quiet}, mit Fristen: ${info.due}, Wochenüberblick: ${info.week}, Kommentare: ${info.cmts} in ${info.cmtTrips} Reisen.`);
  let sent = 0, failed = 0; const gone = new Set(), okKeys = new Map(), okAt = new Map();
  if (sends.length) {
    const { default: webpush } = await import("web-push");
    const v = job.vapid || {};
    webpush.setVapidDetails(v.vapid_subject || "https://github.com", v.vapid_public, v.vapid_private);
    for (const { sub: s, msg, key, day, at } of sends) {
      if (gone.has(s.endpoint)) continue;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 8 * 3600, urgency: "normal" });
        sent++; okKeys.set(key, day); if (at) okAt.set(key, at);
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) { gone.add(s.endpoint); okKeys.set(key, day); if (at) okAt.set(key, at); }
        else { failed++; console.log("Senden fehlgeschlagen, Status", e.statusCode || "unbekannt"); }
      }
    }
  }
  // Tag als erledigt merken: Reisen ohne Fristen und Reisen, bei denen mindestens eine Mitteilung ankam
  // Kommentare: Merker auf die Zeit des letzten gemeldeten Kommentars (eigene Funktion, nicht pro Tag)
  const cmarks = done.filter(m => m.at).concat([...okAt].map(([key, at]) => ({ key, at })));
  let goneArr = [...gone];
  for (const m of cmarks) { await rpc("k27_push_mark", { p_token: TOKEN, p_key: m.key, p_at: m.at, p_gone: goneArr }); goneArr = []; }
  const marks = done.filter(m => !m.at).concat([...okKeys].filter(([key]) => !okAt.has(key)).map(([key, day]) => ({ key, day })));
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
