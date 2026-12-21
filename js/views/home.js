/* Reisen · Übersicht aller Reisen, neue Reise, Reise-Einstellungen, Profil */
import { esc, ic, fD, fDs, nf, todayISO, dd, addDays, wd, THEMES, applyTheme, dev, haptic, VERSION, CUR, curSym, isFx, tzOffsetH, plural, DEF_LISTS, rel } from "../core.js";
import { S, inScope, allIn, cfgIn, addIn, patch, patchIn, getIn, removeIn, restoreIn, userScope, scopes, cfg, setCfg, tripScope, tripOf, tripNew, tripSet, tripMember, setName, setNameOf, syncNow, cacheAllFiles, pendingUploads, logout } from "../store.js";
import { trip, ME, NAME, main, exps, pays, books, PDOC_SUG, pdocsIn, pdocCheck, money, nights, kmDriven } from "../model.js";
import { MAP_W, MAP_H, SHAPES, CEN } from "../worldmap.js";
import { A, UI, head, sq, filesBlock, emptyState, installBlock } from "./common.js";
import { errList } from "../errlog.js";
import { lookLabel } from "./look.js";
import { sheet, fv, toast, actionSheet, closeSheet, contextMenu } from "../ui.js";
import { exportBackup } from "../export.js";
import { refreshRate } from "../live.js";
import { pushCard } from "../push.js";
import { shiftRel } from "./tasks.js";
import { PACK_TPLS, packTpl, packTplCats } from "../packtpl.js";
import { LANDS, landSuggest, landOfTz, landListAll, landName, tripLands } from "../lands.js";
import { openNewTrip, canNewTrip, lookOf, orderTrips, NTV, arrangeLink, arrangeHtml, inviteCard, memories } from "./newtrip.js";

/** Wird von main.js gesetzt: Reise öffnen und zur Übersicht wechseln */
export const H = { open: () => { }, home: () => { } };

/* ---------- Zeitzonen der Reiseziele (Zuhause ist immer Wien) ---------- */
// [Zeitzone, Beschriftung, Währung, Kurzname für Uhren]
export const ZONES = [
  ["Europe/Vienna", "Mitteleuropa (Wien, Berlin, Paris, Rom)", "EUR", "Reiseziel"],
  ["Europe/Zurich", "Schweiz", "CHF", "Schweiz"],
  ["Europe/London", "Großbritannien, Irland", "GBP", "London"],
  ["Europe/Lisbon", "Portugal", "EUR", "Portugal"],
  ["Atlantic/Canary", "Kanaren", "EUR", "Kanaren"],
  ["Atlantic/Reykjavik", "Island", "ISK", "Island"],
  ["Europe/Oslo", "Norwegen", "NOK", "Norwegen"],
  ["Europe/Stockholm", "Schweden", "SEK", "Schweden"],
  ["Europe/Copenhagen", "Dänemark", "DKK", "Dänemark"],
  ["Europe/Prague", "Tschechien", "CZK", "Prag"],
  ["Europe/Budapest", "Ungarn", "HUF", "Budapest"],
  ["Europe/Warsaw", "Polen", "PLN", "Polen"],
  ["Europe/Helsinki", "Finnland, Baltikum", "EUR", "Helsinki"],
  ["Europe/Athens", "Griechenland, Zypern", "EUR", "Griechenland"],
  ["Europe/Bucharest", "Rumänien", "RON", "Rumänien"],
  ["Europe/Istanbul", "Türkei", "TRY", "Türkei"],
  ["Africa/Cairo", "Ägypten", "EUR", "Ägypten"],
  ["Africa/Johannesburg", "Südafrika", "ZAR", "Südafrika"],
  ["Asia/Dubai", "Dubai, Oman", "EUR", "Dubai"],
  ["Indian/Maldives", "Malediven", "USD", "Malediven"],
  ["Asia/Kolkata", "Indien", "INR", "Indien"],
  ["Asia/Bangkok", "Thailand, Vietnam", "THB", "Bangkok"],
  ["Asia/Singapore", "Singapur, Malaysia", "SGD", "Singapur"],
  ["Asia/Makassar", "Bali", "IDR", "Bali"],
  ["Asia/Hong_Kong", "Hongkong", "HKD", "Hongkong"],
  ["Asia/Shanghai", "China", "CNY", "China"],
  ["Asia/Seoul", "Südkorea", "KRW", "Seoul"],
  ["Asia/Tokyo", "Japan", "JPY", "Tokio"],
  ["Australia/Perth", "Australien West (Perth)", "AUD", "Perth"],
  ["Australia/Sydney", "Australien Ost (Sydney)", "AUD", "Sydney"],
  ["Pacific/Auckland", "Neuseeland", "NZD", "Neuseeland"],
  ["Pacific/Honolulu", "Hawaii", "USD", "Hawaii"],
  ["America/Anchorage", "Alaska", "USD", "Alaska"],
  ["America/Vancouver", "Kanada West (Vancouver)", "CAD", "Vancouver"],
  ["America/Los_Angeles", "USA West (Kalifornien, Las Vegas)", "USD", "USA West"],
  ["America/Edmonton", "Kanada Rocky Mountains (Calgary)", "CAD", "Calgary"],
  ["America/Denver", "USA Rocky Mountains (Denver)", "USD", "Denver"],
  ["America/Phoenix", "Arizona", "USD", "Arizona"],
  ["America/Chicago", "USA Mitte (Chicago, Texas)", "USD", "USA Mitte"],
  ["America/Mexico_City", "Mexiko", "MXN", "Mexiko"],
  ["America/Toronto", "Kanada Ost (Toronto, Montréal)", "CAD", "Toronto"],
  ["America/New_York", "USA Ost (New York, Florida)", "USD", "New York"],
  ["America/Halifax", "Kanada Atlantik (Halifax)", "CAD", "Halifax"],
  ["America/Santo_Domingo", "Karibik (Dominikanische Republik)", "USD", "Karibik"],
  ["America/Havana", "Kuba", "EUR", "Kuba"],
  ["America/Sao_Paulo", "Brasilien", "BRL", "Brasilien"]
];
const zoneOf = tz => ZONES.find(z => z[0] === tz);
const offStr = h => (h < 0 ? "−" : "+") + String(Math.abs(h)).replace(".", ",");
function zoneOpts(sel, d) {
  const L = LANDS[landOfTz(sel)], list = zoneOf(sel) || !sel ? ZONES : ZONES.concat([[sel, L ? `${L[0]} (${L[3]})` : sel, L ? L[2] : "EUR", L ? L[3] : sel]]);
  return list.map(z => `<option value="${esc(z[0])}"${z[0] === sel ? " selected" : ""}>${esc(z[1])} · UTC${offStr(tzOffsetH(z[0], d))}</option>`).join("");
}
// Abflug in den Einstellungen: Uhrzeit nicht doppelt zeigen, wenn der Hinweis sie schon enthält
const depTxt = (dep, lbl) => { if (!dep) return lbl ? esc(lbl) : "–"; const hm = dep.slice(11, 16), l = lbl || ""; return fD(dep.slice(0, 10)) + (l.includes(hm) ? "" : " " + esc(hm) + " Uhr") + (l ? " · " + esc(l) : ""); };
const curOpts = sel => Object.entries(CUR).map(([c, [s, n]]) => `<option value="${c}"${c === sel ? " selected" : ""}>${esc(n)}${c === "EUR" ? "" : " · " + esc(s)}</option>`).join("");

/* ---------- Länder-Vorschläge (F28): Land wählen → Zeitzone, Währung, Uhr, Notruf, Steuer ---------- */
const landOpts = (sel, first = "anderes Land") => `<option value="">${esc(first)}</option>` + landListAll().map(c => `<option value="${c}"${c === sel ? " selected" : ""}>${esc(landName(c))}</option>`).join("");
const pct = v => String(+v || 0).replace(".", ",");
function landFields(c, tz, withSos) {
  const g = landSuggest(c, tz) || { sos: "", tax: 0, hint: "" };
  return `${withSos ? `<label class="f"><span>Notruf</span><input class="i" name="sos" value="${esc(g.sos)}" inputmode="tel" maxlength="14"></label>` : ""}<label class="f"><span>Steuer auf Preise in %</span><input class="i" name="tax" value="${pct(g.tax)}" inputmode="decimal" maxlength="6"></label>`;
}
/** Land/Zeitzone im Fenster verknüpfen: Land setzt alles, Zeitzone verfeinert die Steuer */
function wireLand(r, d) {
  const q = n => r.querySelector(`[name="${n}"]`), hint = r.querySelector(".lhint");
  const put = (g, full) => {
    if (!g) return;
    if (full) {
      const tz = q("tz"); if (![...tz.options].some(o => o.value === g.tz)) tz.insertAdjacentHTML("beforeend", zoneOpts(g.tz, d).split("</option>").find(o => o.includes(`value="${g.tz}"`)) + "</option>");
      tz.value = g.tz; q("cur").value = g.cur; q("awayLabel").value = g.clock;
      if (q("sos")) q("sos").value = g.sos;
    }
    q("tax").value = pct(g.tax); if (hint) hint.textContent = g.hint || "";
  };
  q("land").addEventListener("change", () => put(landSuggest(q("land").value), true));
  q("tz").addEventListener("change", () => { const c = landOfTz(q("tz").value); if (c && c !== q("land").value) q("land").value = c; put(landSuggest(q("land").value, q("tz").value), false); });
}
const taxOf = r => { const v = parseFloat(String(fv(r, "tax")).replace(",", ".")); return isNaN(v) ? null : Math.max(0, Math.min(40, v)); };

/* Weitere Länder einer Reise (Rundreisen, Weltkarte): Chips zum Entfernen und eine Auswahl zum Hinzufügen */
function moreLandsField(a) {
  return `<div class="f"><span id="mlL">Weitere Länder</span><input type="hidden" name="lands" value="${esc(a.join(","))}">
  <div class="chips mlx" role="list" aria-labelledby="mlL" style="margin:0 0 8px">${a.map(mlChip).join("")}</div>
  <select class="i" name="landadd" aria-label="Weiteres Land hinzufügen">${landOpts("", "Land hinzufügen, z. B. bei Rundreisen")}</select></div>`;
}
const mlChip = c => `<button type="button" class="chip mlc" role="listitem" data-c="${esc(c)}" aria-label="${esc(landName(c))} entfernen">${esc(landName(c))}${ic("x", "s")}</button>`;
function wireMoreLands(r) {
  const hid = r.querySelector('[name="lands"]'), box = r.querySelector(".mlx"), add = r.querySelector('[name="landadd"]');
  const get = () => hid.value ? hid.value.split(",") : [];
  const put = a => { hid.value = a.join(","); box.innerHTML = a.map(mlChip).join(""); };
  add.addEventListener("change", () => { const c = add.value; add.value = ""; if (!c) return; const main = r.querySelector('[name="land"]').value; if (c !== main && !get().includes(c)) put(get().concat(c)); haptic(); });
  box.addEventListener("click", e => { const b = e.target.closest(".mlc"); if (!b) return; e.preventDefault(); put(get().filter(x => x !== b.dataset.c)); haptic(); add.focus(); });
}

/* ---------- Helfer ---------- */
const isAdmin = () => S.role === "admin";
export function tripInfo(t) {
  const c = cfgIn(tripScope(t.id), "trip");
  return { t, c, id: t.id, title: c.title || "", d0: c.d0 || "", d1: c.d1 || "", loading: !c.title };
}
function when(x) {
  const d = todayISO();
  if (!x.d0) return "";
  if (d < x.d0) { const n = dd(d, x.d0); return n === 1 ? "morgen" : "in " + nf(n, 0) + " Tagen"; }
  if (d <= x.d1) return "unterwegs · Tag " + (dd(x.d0, d) + 1) + " von " + (dd(x.d0, x.d1) + 1);
  const m = Math.round(dd(x.d1, d) / 30.4);
  return m < 1 ? "gerade zurück" : m < 12 ? "vor " + plural(m, "Monat", "Monaten") : "vor " + plural(Math.round(m / 12), "Jahr", "Jahren");
}
const span = x => x.d0 ? `${wd(x.d0)} ${fDs(x.d0)} – ${wd(x.d1)} ${fD(x.d1)} · ${dd(x.d0, x.d1) + 1} Tage` : "";
const initial = s => esc(String(s || "?").trim().slice(0, 1).toUpperCase());
function avatars(t) {
  const ppl = (t.people || []).filter(p => p.person);
  return ppl.length ? `<span class="avs">${ppl.map(p => `<i title="${esc(p.name || p.person)}">${initial(p.name || p.person)}</i>`).join("")}</span>` : "";
}

/* ---------- Statistik über alle Reisen (F27): Länder, Nächte, Ausgaben, Weltkarte ---------- */
/** Länder aller Reisen mit Stand: u = gerade unterwegs, b = bereist, p = geplant (u vor b vor p) */
export function landStates(list) {
  const d = todayISO(), st = {};
  list.filter(x => x.d0 && !x.loading).forEach(x => {
    const s = x.d0 > d ? "p" : x.d1 && x.d1 < d ? "b" : "u";
    tripLands(x.c).forEach(c => { const o = st[c]; if (!o || "pbu".indexOf(s) > "pbu".indexOf(o)) st[c] = s; });
  });
  return st;
}
const ST_TXT = { u: "unterwegs", b: "bereist", p: "geplant" };
function worldSvg(st) {
  const ls = s => Object.keys(st).filter(c => st[c] === s).map(landName).join(", ");
  const lbl = ["b", "u", "p"].filter(s => ls(s)).map(s => ST_TXT[s] + ": " + ls(s)).join("; ");
  let s = `<svg class="wmap" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="Weltkarte${lbl ? ", " + esc(lbl) : ""}">`;
  for (const [c, d] of Object.entries(SHAPES)) s += `<path d="${d}"${st[c] ? ` class="${st[c]}"` : ""}/>`;
  // kleine Länder bekommen einen Punkt, damit man sie auf der Weltkarte sieht
  Object.keys(st).forEach(c => { const p = CEN[c]; if (p && p[2]) s += `<circle cx="${p[0]}" cy="${p[1]}" r="3.4" class="${st[c]}"/>`; });
  return s + "</svg>";
}
function statCard(list) {
  const d = todayISO();
  const rows = list.filter(x => x.d0 && !x.loading).map(x => Object.assign(inScope(tripScope(x.id), () => {
    return { nights: nights().length, cost: money().plan, km: kmDriven() };
  }), { x, lands: tripLands(x.c), done: x.d0 <= d }));
  if (!rows.length) return "";
  const been = rows.filter(r => r.done), st = landStates(list);
  const lb = Object.keys(st).filter(c => st[c] !== "p"), lp = Object.keys(st).filter(c => st[c] === "p");
  const use = been.length ? been : rows.filter(r => !r.done), sum = k => use.reduce((v, r) => v + (r[k] || 0), 0), km = sum("km");
  const nL = (been.length ? lb : lp).length;
  const by = a => a.map(landName).sort((x, y) => x.localeCompare(y, "de")).join(", ");
  return `<div class="sec">Statistik</div><div class="card stat"><a class="wmlink" href="#weltkarte" aria-label="Weltkarte öffnen: Länder antippen und Reisen sehen">${worldSvg(st)}<span class="wmgo" aria-hidden="true">${ic("globe")}Weltkarte öffnen</span></a>
  <div class="row xs muted" style="gap:16px;margin:8px 2px 2px;flex-wrap:wrap">${Object.values(st).includes("b") ? `<span class="row" style="gap:6px"><i class="lg b"></i>bereist</span>` : ""}${Object.values(st).includes("u") ? `<span class="row" style="gap:6px"><i class="lg u"></i>unterwegs</span>` : ""}${lp.length ? `<span class="row" style="gap:6px"><i class="lg p"></i>geplant</span>` : ""}</div>
  ${been.length ? "" : `<p class="sm muted" style="margin:6px 2px 0">Noch keine Reise unterwegs gewesen. Das ist geplant:</p>`}
  <div class="minis"><div><b>${nL}</b><span>${nL === 1 ? "Land" : "Länder"}</span></div><div><b>${use.length}</b><span>${use.length === 1 ? "Reise" : "Reisen"}</span></div><div><b>${nf(sum("nights"), 0)}</b><span>Nächte</span></div></div>
  <div class="minis" style="margin-top:8px"><div><b>${nf(sum("cost"), 0)} €</b><span>${been.length ? "Ausgaben" : "eingeplant"}</span></div>${km ? `<div><b>${nf(km, 0)}</b><span>Kilometer</span></div>` : ""}</div>
  ${(lb.length || lp.length) ? `<p class="sm" style="margin:12px 2px 0">${lb.length ? esc(by(lb)) : ""}${lb.length && lp.length ? '<span class="muted"> · geplant: </span>' : lp.length ? '<span class="muted">Geplant: </span>' : ""}${lp.length ? esc(by(lp)) : ""}</p>` : ""}</div>`;
}

/* ---------- Übersicht ---------- */
export function vTrips() {
  const d = todayISO();
  const list = S.trips.filter(t => !t.deleted).map(tripInfo);
  const now = orderTrips(list.filter(x => !x.d1 || x.d1 >= d).sort((a, b) => (a.d0 || "9").localeCompare(b.d0 || "9"))); // C3: eigene Reihenfolge
  const past = list.filter(x => x.d1 && x.d1 < d).sort((a, b) => b.d0.localeCompare(a.d0));
  const gone = S.trips.filter(t => t.deleted).map(tripInfo);
  let h = head("Reisen", S.name ? `Hallo ${esc(S.name)}` : "");
  if (!list.length) h += canNewTrip() ? emptyState("suitcase", "Noch keine Reise", "Jede Reise bekommt ihre eigenen Buchungen, Listen und Ausgaben. Mitreisende ladet ihr pro Reise ein.", "Erste Reise anlegen", "tnew") : emptyState("suitcase", "Noch keine Reise", "Sobald du zu einer Reise eingeladen wirst, erscheint sie hier.", "", "");
  // Design 2.3: die nächste Reise als große grüne Karte mit Tageszahl, Vorbereitung und nächster Aufgabe
  if (now.length > 1 && NTV.arr) h += arrangeHtml(now);
  else if (now.length) h += now.map((x, i) => {
    if (i || x.loading || !x.d0) return "";
    const L = lookOf(x.c); // C2: Farbe und Symbol der Reise
    const tk = allIn(tripScope(x.id), "task"), dn = tk.filter(q => q.done).length, pc = tk.length ? Math.round(dn / tk.length * 100) : 0;
    const d = todayISO(), n = Math.max(0, dd(d, x.d0)), away = d >= x.d0, np = Object.keys(x.c.persons || {}).length;
    const nx = tk.filter(q => !q.done && q.due).sort((a, b) => a.due.localeCompare(b.due))[0], [rs, rc] = nx ? rel(nx.due) : ["", ""];
    return `<button class="pass nxt" data-a="topen" data-id="${esc(x.id)}" data-lp="trip" aria-label="${esc(x.title)} öffnen">
      <span class="nx-h"${L.bg}><span class="nx-k">${away ? "Unterwegs" : "Nächste Reise"}</span>${ic(L.icn, "nx-ic")}<span class="nx-t">${esc(x.title || "Neue Reise")}</span><span class="nx-s">ab ${esc(fD(x.d0))}${np ? " · " + plural(np, "Person", "Personen") : ""}</span>
      <span class="nx-n"><b class="cnt" data-n="${away ? dd(x.d0, d) + 1 : n}">${away ? dd(x.d0, d) + 1 : n}</b><span>${away ? "Reisetag" : n === 1 ? "Tag" : "Tage"}</span></span></span>
      <span class="nx-f">${!x.t.person ? `<span class="warn sm" style="font-weight:600">Wer bist du?</span>` : tk.length ? `<span class="nx-p"><span><span>Vorbereitung</span><span>${pc} %</span></span><span class="bar"><i style="width:${pc}%"></i></span></span>${nx ? `<span class="nx-q"><em class="${rc === "r" ? "r" : ""}">${esc(rs.replace(" fällig", ""))}</em>${esc(nx.t)}</span>` : ""}` : `<span class="sm muted">Noch keine Aufgaben</span>`}</span>
    </button>`;
  }).join("") + (now.length > 1 || now[0].loading || !now[0].d0 ? `<div class="sec nt-sech">Bevorstehend${arrangeLink(now.length)}</div>` : "") + now.map((x, i) => {
    if (!i && !x.loading && x.d0) return "";
    const L = lookOf(x.c);
    const tk = allIn(tripScope(x.id), "task"), dn = tk.filter(q => q.done).length, need = !x.t.person, pc = tk.length ? Math.round(dn / tk.length * 100) : 0;
    return `<button class="pass" data-a="topen" data-id="${esc(x.id)}" data-lp="trip">
      <span class="ps-h"${L.bg}>${ic(L.icn, "ps-ic")}<span class="ps-b">${x.loading ? "wird geladen …" : esc(when(x))}</span><span class="ps-t">${esc(x.title || "Neue Reise")}</span><span class="ps-s">${esc(span(x))}</span></span>
      <span class="ps-f">${avatars(x.t)}${need ? `<span class="warn sm" style="font-weight:600">Wer bist du?</span>` : tk.length ? `<span class="ps-p"><span>Vorbereitung ${pc} %</span><span class="bar"><i style="width:${pc}%"></i></span></span>` : ""}${ic("right", "s chev")}</span>
    </button>`;
  }).join("");
  if (canNewTrip() && list.length) h += inviteCard(); // C1: Einladungskarte am Ende des Stapels (Plus-Knopf bleibt)
  h += memories(list, past); // C4: Erinnerungen
  h += statCard(list);
  if (gone.length && isAdmin()) h += `<div class="sec">Gelöscht</div><div class="list">${gone.map(x => `<div class="cell plain"><span class="sp">${esc(x.title || x.id)}<br><span class="xs muted">${esc(span(x))}</span></span><button class="gbtn" data-a="trestore" data-id="${esc(x.id)}">Wiederherstellen</button></div>`).join("")}</div>`;
  return { title: "Reisen", html: h, fab: canNewTrip() ? () => openNewTrip() : null };
}
A.topen = (el, id) => { haptic(); H.open(id); };
A.tnew = () => openNewTrip();
A.trestore = async (el, id) => { try { await tripSet(id, false); toast("Reise wiederhergestellt"); } catch (e) { toast("Geht gerade nicht: " + (e.message || e)); } };

/* ---------- Neue Reise ---------- */
const TPL = [["pack", "Packliste (ohne Häkchen)", true], ["task", "Aufgaben (offen, Fristen passend verschoben)", true], ["abl", "Ablauf am Abflugtag", true], ["sos", "Notfallnummern", false], ["lists", "Kategorien und Zahlungsmittel", true]];
export function newTripSheet() {
  if (!isAdmin()) return toast("Neue Reisen legt an, wer die Reisen verwaltet");
  const d0 = addDays(todayISO(), 60), others = S.people.filter(p => p.uid !== S.uid && p.role === "admin");
  const src = S.trips.filter(t => !t.deleted).map(tripInfo).filter(x => !x.loading);
  const body = `<label class="f" style="margin-top:0"><span>Name der Reise</span><input class="i" name="title" placeholder="z. B. Island 2028" autofocus maxlength="60"></label>
  <div class="two"><label class="f"><span>Anreise</span><input class="i" type="date" name="d0" value="${d0}"></label><label class="f"><span>Abreise</span><input class="i" type="date" name="d1" value="${addDays(d0, 13)}"></label></div>
  <label class="f"><span>Land</span><select class="i" name="land">${landOpts("CA")}</select></label>
  <label class="f"><span>Reiseziel (Zeitzone)</span><select class="i" name="tz">${zoneOpts("America/Edmonton", d0)}</select></label>
  <div class="two"><label class="f"><span>Name für die Uhr</span><input class="i" name="awayLabel" value="Calgary" maxlength="24"></label><label class="f"><span>Währung</span><select class="i" name="cur">${curOpts("CAD")}</select></label></div>
  <div class="two">${landFields("CA", "America/Edmonton", true)}</div>
  <p class="xs muted lhint" style="margin:6px 4px 0">${esc(landSuggest("CA", "America/Edmonton").hint)}</p>
  ${others.length ? `<span class="f"><span>Mitreisende</span></span><div class="list" style="background:var(--fill)">${others.map(p => `<label class="cell plain" style="background:none"><span class="sp">${esc(p.name || p.email || "Konto")}</span><input type="checkbox" name="with_${esc(p.uid)}" checked style="width:22px;height:22px;accent-color:var(--acc)"></label>`).join("")}</div><p class="xs muted" style="margin:6px 4px 0">Weitere Mitreisende fügst du danach in den Reise-Einstellungen hinzu.</p>` : ""}
  <span class="f"><span>Inhalt</span></span><input type="hidden" name="tpl" value="${src.length ? "copy" : "empty"}">
  <div class="seg" style="margin-bottom:10px"><button type="button" class="${src.length ? "" : "on"}" data-a="tplmode" data-v="empty">Leer starten</button><button type="button" class="${src.length ? "on" : ""}" data-a="tplmode" data-v="copy"${src.length ? "" : " disabled"}>Vorlage übernehmen</button></div>
  <label class="f" id="tplPack"${src.length ? " hidden" : ""} style="margin-top:0"><span>Packliste</span><select class="i" name="packtpl"><option value="">keine</option>${PACK_TPLS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select></label>
  <div id="tplBox"${src.length ? "" : " hidden"}><label class="f" style="margin-top:0"><span>Aus der Reise</span><select class="i" name="src">${src.map(x => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join("")}</select></label>
  <div class="list" style="background:var(--fill);margin-top:8px">${TPL.map(([k, l, on]) => `<label class="cell plain" style="background:none"><span class="sp sm">${esc(l)}</span><input type="checkbox" name="tpl_${k}"${on ? " checked" : ""} style="width:22px;height:22px;accent-color:var(--acc)"></label>`).join("")}</div>
  <p class="xs muted" style="margin:6px 4px 0">Buchungen, Ausgaben, Dokumente und Notizen werden nie übernommen.</p></div>`;
  sheet({
    title: "Neue Reise", body, saveIcon: "check",
    onOpen: r => {
      const tz = r.querySelector('[name="tz"]');
      tz.addEventListener("change", () => { const z = zoneOf(tz.value); if (!z) return; r.querySelector('[name="cur"]').value = z[2]; r.querySelector('[name="awayLabel"]').value = z[3]; });
      wireLand(r, d0);
      r.querySelector('[name="d0"]').addEventListener("change", e => { const d1 = r.querySelector('[name="d1"]'); if (d1.value < e.target.value) d1.value = addDays(e.target.value, 13); });
    },
    save: async r => {
      const title = fv(r, "title"), d0v = fv(r, "d0"), d1v = fv(r, "d1");
      if (!title) { toast("Bitte einen Namen eingeben"); return false; }
      if (!d0v || !d1v || d1v < d0v) { toast("Bitte Anreise und Abreise prüfen"); return false; }
      if (S.mode === "cloud" && !navigator.onLine) { toast("Für eine neue Reise braucht es Internet"); return false; }
      const withU = others.filter(p => r.querySelector(`[name="with_${p.uid}"]`).checked).map(p => p.uid);
      const o = { title, d0: d0v, d1: d1v, awayTz: fv(r, "tz"), awayLabel: fv(r, "awayLabel") || "Reiseziel", cur: fv(r, "cur"), land: fv(r, "land"), tax: taxOf(r), sos: fv(r, "sos") };
      const tpl = fv(r, "tpl") === "copy" ? { src: fv(r, "src"), pick: Object.fromEntries(TPL.map(([k]) => [k, fv(r, "tpl_" + k)])) } : fv(r, "packtpl") ? { pack: fv(r, "packtpl") } : null;
      try { const id = await createTrip(o, withU, tpl); toast("Reise angelegt"); setTimeout(() => H.open(id), 300); }
      catch (e) { toast("Anlegen fehlgeschlagen: " + (e.message || e)); return false; }
    }
  });
}
A.tplmode = el => {
  const r = el.closest(".sh-b"); r.querySelector('[name="tpl"]').value = el.dataset.v;
  r.querySelectorAll('[data-a="tplmode"]').forEach(b => b.classList.toggle("on", b === el));
  r.querySelector("#tplBox").hidden = el.dataset.v !== "copy"; r.querySelector("#tplPack").hidden = el.dataset.v === "copy"; haptic();
};
const newTripId = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const homeOff = d => { const h = tzOffsetH("Europe/Vienna", d), a = Math.abs(h); return (h < 0 ? "-" : "+") + String(Math.floor(a)).padStart(2, "0") + ":" + (a % 1 ? "30" : "00"); };
/** Reise anlegen, Grundeinstellungen schreiben, Vorlage kopieren. Gibt die id zurück. */
export async function createTrip(o, withU, tpl, tasks) {
  const id = newTripId(), s = tripScope(id);
  const people = await tripNew(id, withU);
  const persons = {}; (people || []).forEach(p => { if (p.person) persons[p.person] = p.name || p.person; });
  const sym = curSym(o.cur);
  const c = {
    title: o.title, d0: o.d0, d1: o.d1, lastNight: addDays(o.d1, -1), depart: o.d0 + "T09:00:00" + homeOff(o.d0), departLabel: "",
    persons, homeTz: "Europe/Vienna", homeLabel: "Wien", awayTz: o.awayTz, awayLabel: o.awayLabel, cur: o.cur,
    land: o.land || "", tax: o.tax == null ? null : o.tax,
    color: o.color || "", icon: o.icon || "",
    lists: { pms: isFx(o.cur) ? ["Karte", "Bar " + sym, "Bar €"] : ["Karte", "Bar"] }
  };
  if (tpl && tpl.src) {
    const ss = tripScope(tpl.src), sc = cfgIn(ss, "trip"), P = tpl.pick, shift = sc.d0 ? dd(sc.d0, o.d0) : 0;
    const strip = (x, extra = []) => { const y = Object.assign({}, x); ["id", "files", ...extra].forEach(k => delete y[k]); Object.keys(y).forEach(k => { if (/^c[A-Z]/.test(k)) delete y[k]; }); return y; };
    if (P.lists && sc.lists) {
      const L = JSON.parse(JSON.stringify(sc.lists)), oldSym = curSym(sc.cur || "CAD");
      if (Array.isArray(L.pms)) L.pms = L.pms.map(p => p === "Bar " + oldSym ? (isFx(o.cur) ? "Bar " + sym : "Bar") : p).filter((p, i, a) => a.indexOf(p) === i);
      c.lists = L;
      if (sc.pmDefault) c.pmDefault = sc.pmDefault;
    }
    addIn(s, "cfg", c, "cfg_trip");
    if (P.pack) allIn(ss, "pack").forEach(x => addIn(s, "pack", Object.assign(strip(x), { buy: false })));
    if (P.task) allIn(ss, "task").forEach(x => { const y = strip(x, ["by", "at"]); y.done = false; if (y.due && /^\d{4}-\d\d-\d\d$/.test(y.due)) y.due = addDays(y.due, shift); addIn(s, "task", y); });
    if (P.abl) allIn(ss, "abl").forEach(x => addIn(s, "abl", Object.assign(strip(x), { done: false })));
    if (P.sos) allIn(ss, "sos").forEach(x => addIn(s, "sos", strip(x)));
  } else {
    // Leer starten, wahlweise mit einer Packliste nach Reiseart
    if (tpl && tpl.packItems) { const items = tpl.packItems; c.lists.packcats = [...new Set(DEF_LISTS.packcats.concat(items.map(x => x.cat)))]; items.forEach(x => addIn(s, "pack", x)); }
    else if (tpl && tpl.pack) { const items = packTpl(tpl.pack); c.lists.packcats = [...new Set(DEF_LISTS.packcats.concat(packTplCats(tpl.pack)))]; items.forEach(x => addIn(s, "pack", x)); }
    addIn(s, "cfg", c, "cfg_trip");
  }
  // F28: Notrufnummer des Landes gleich in die Notfall-Liste (ganz oben), wenn sie dort noch fehlt
  if (o.sos && !allIn(s, "sos").some(x => String(x.v || "").replace(/\D/g, "") === o.sos.replace(/\D/g, ""))) {
    const g = landSuggest(o.land) || {};
    addIn(s, "sos", { t: "Notruf" + (g.n ? " " + g.n : ""), v: o.sos, s: g.sosx || "Polizei, Rettung, Feuerwehr", ord: -1 });
  }
  // Start-Checkliste je Land (neuer Assistent): [Text, Tage vor Anreise, Gruppe], Fristen wandern mit der Reise
  (tasks || []).forEach(([t, rel, g]) => { if (!allIn(s, "task").some(x => x.t === t)) addIn(s, "task", { t, g: g || "", due: addDays(o.d0, rel), rel, star: false, cost: "", as: [], note: "", link: "", done: false }); });
  addIn(s, "cfg", { round: 1 }, "cfg_main");
  return id;
}

/* ---------- Reise-Einstellungen (Reiter „Reise“, ganz unten) ---------- */
export function vTripSet() {
  const t = trip(), c = cfg("trip"), z = zoneOf(t.awayTz), me = tripOf();
  const ppl = (me && me.people) || [];
  let h = `${head("Reise-Einstellungen", esc(t.title))}
  <div class="card"><h3>Reise</h3><dl class="kv"><dt>Zeitraum</dt><dd>${fD(t.d0)} – ${fD(t.d1)}</dd><dt>Letzte Nacht</dt><dd>${fD(t.lastNight)}</dd><dt>Abflug</dt><dd>${depTxt(c.depart, t.departLabel)}</dd>
  <dt>Reiseziel</dt><dd>${esc(t.awayLabel)} · ${esc(z ? z[1] : t.awayTz)}</dd>${t.lands.length ? `<dt>${t.lands.length > 1 ? "Länder" : "Land"}</dt><dd>${esc(t.lands.map(landName).join(", "))}</dd>` : ""}<dt>Währung</dt><dd>${esc((CUR[t.cur] || ["", t.cur])[1])}</dd>
  <dt>Steuer</dt><dd>${(() => { const tx = t.tax != null ? t.tax : (landSuggest(t.land, t.awayTz) || { tax: 0 }).tax; return tx ? `${pct(tx)} % kommen auf Preise dazu` : "im Preis enthalten"; })()}</dd></dl>
  <button class="btn t" style="margin-top:12px" data-a="tripedit">${ic("pencil")}Bearbeiten</button></div>
  ${pplCard(t, ppl)}
  <div class="list"><button class="cell" data-a="budget" style="width:100%;text-align:left"><span class="badge">${ic("wallet")}</span><span class="sp">Gesamtbudget</span><span class="v">${main().budget ? nf(main().budget, 0) + " €" : "festlegen"}</span></button><button class="cell" data-a="startedit" style="width:100%;text-align:left"><span class="badge">${ic("house")}</span><span class="sp">Startseite anpassen</span><span class="v"></span></button><a class="cell" href="#verlauf" style="color:inherit"><span class="badge">${ic("timeline")}</span><span class="sp">Änderungsverlauf</span><span class="v"></span></a><button class="cell" data-a="backup" style="width:100%;text-align:left"><span class="badge">${ic("download")}</span><span class="sp">Sicherung dieser Reise</span><span class="v"></span></button></div>`;
  if (isAdmin()) h += `<button class="btn d" style="margin-top:8px" data-a="tripdel">${ic("trash")}Reise löschen</button>`;
  h += `<p class="foot" style="text-align:center;margin-top:16px">Erscheinungsbild, Mitteilungen und Abmelden findest du im Profil (Übersicht der Reisen, oben rechts).</p>`;
  return { title: "Reise-Einstellungen", html: h };
}
/* ---------- Mitreisende verwalten: Konten hinzufügen, umbenennen, entfernen (Etappe 2) ---------- */
const isMe = p => S.mode === "cloud" ? p.uid === S.uid : !!p.person && p.person === ME();
function pplCard(t, ppl) {
  const adm = isAdmin();
  const row = p => `<div class="cell plain" style="background:none"><span class="av sm">${initial(p.name || p.person)}</span><span class="sp">${esc(p.name || NAME(p.person) || "Konto")}${isMe(p) ? " (ich)" : ""}<br><span class="xs muted">${p.role === "admin" ? "Verwaltet" : "Mitreisend"}${p.person ? "" : " · noch nicht zugeordnet"}</span></span>${adm && !isMe(p) && p.uid ? `<button type="button" class="gbtn ic" data-a="tmopt" data-u="${esc(p.uid)}" aria-label="Optionen für ${esc(p.name || "Konto")}" style="width:36px;height:36px">${ic("more")}</button>` : ""}</div>`;
  return `<div class="card"><h3>Mitreisende</h3>${ppl.length ? `<div class="list" style="background:var(--fill)">${ppl.map(row).join("")}</div>` : `<p class="sm muted">${Object.values(t.persons).map(esc).join(", ")}</p>`}
  ${adm ? `<button class="btn t" style="margin-top:12px" data-a="tminv">${ic("plus")}Person hinzufügen</button>` : ""}
  <p class="xs muted" style="margin-top:8px">${adm ? "Mitreisende sehen nur die Reisen, zu denen ihr sie hinzufügt, und tragen dort selbst Ausgaben, Packliste und Aufgaben ein." : "Personen hinzufügen kann, wer die Reisen verwaltet."}</p></div>`;
}
/** Freies Kürzel in der Reise (wie k27_free_code in der Datenbank), nur für die Vorschau */
function freeCode(name) {
  const used = new Set(Object.keys(trip().persons).concat(Object.keys(trip().former || {})));
  const base = (String(name || "").replace(/[^A-Za-z]/g, "").slice(0, 1) || "P").toUpperCase();
  let c = base, i = 1; while (used.has(c)) c = base + (++i);
  return c;
}
function addPerson(code, name) {
  const c = cfg("trip"), persons = Object.assign({}, c.persons || {}), former = Object.assign({}, c.former || {});
  persons[code] = name || code; delete former[code];
  const o = { persons, former };
  if (Array.isArray(c.gp) && c.gp.length && !c.gp.includes(code)) o.gp = c.gp.concat(code);
  setCfg("trip", o);
}
/** Hat die Person Geld-Einträge? Dann bleibt sie in der Abrechnung, sonst wandert sie zu den ehemaligen Mitreisenden */
const inMoney = k => exps().some(x => x.who === k || (Array.isArray(x.split) && x.split.includes(k))) || pays().some(y => y.from === k || y.to === k) || books().some(b => b.who === k || (Array.isArray(b.split) && b.split.includes(k)));
function dropPerson(code, name) {
  if (inMoney(code)) return false;
  const c = cfg("trip"), persons = Object.assign({}, c.persons || {}), former = Object.assign({}, c.former || {});
  former[code] = persons[code] || name || code; delete persons[code];
  const o = { persons, former };
  if (Array.isArray(c.gp) && c.gp.includes(code)) o.gp = c.gp.filter(k => k !== code);
  setCfg("trip", o); return true;
}
const NEWSQL = "insert into public.members (user_id, name)\nselect id, 'Vorname' from auth.users where email = 'name@beispiel.at'\non conflict (user_id) do nothing;";
A.tminv = () => {
  const t = tripOf(); if (!t || !isAdmin()) return;
  const inTrip = new Set((t.people || []).map(p => p.uid).filter(Boolean));
  const cand = S.people.filter(p => p.uid && !inTrip.has(p.uid));
  const body = `${cand.length ? `<span class="f" style="margin-top:0"><span>Vorhandene Konten</span></span><div class="list" style="background:var(--fill)">${cand.map(p => `<div class="cell plain" style="background:none"><span class="av sm">${initial(p.name)}</span><span class="sp">${esc(p.name || "Konto ohne Namen")}<br><span class="xs muted">${p.role === "admin" ? "Verwaltet die Reisen" : "Gast"}</span></span><button type="button" class="gbtn" data-a="tmadd" data-u="${esc(p.uid)}" style="height:34px;font-size:15px;padding:0 14px">Hinzufügen</button></div>`).join("")}</div>` : `<p class="sm muted" style="margin-top:0">Alle vorhandenen Konten reisen schon mit.</p>`}
  <span class="f"><span>Neues Konto für Freunde</span></span>
  <ol class="steps"><li>Im Supabase-Dashboard unter Authentication, Users auf „Add user“ tippen. E-Mail und ein Passwort eintragen, „Auto Confirm User“ eingeschaltet lassen.</li>
  <li>Im SQL Editor diesen Befehl ausführen, vorher Vorname und E-Mail anpassen:<pre class="card code inv">${esc(NEWSQL)}</pre><button type="button" class="btn t" data-a="copy" data-v="${esc(NEWSQL)}">${ic("copy")}Befehl kopieren</button></li>
  <li>App neu öffnen. Das Konto steht dann oben unter „Vorhandene Konten“.</li>
  <li>Die Person meldet sich mit E-Mail und Passwort an. Sie ist Gast: Sie sieht nur Reisen, zu denen ihr sie hinzufügt, und kann keine Reisen anlegen oder Leute einladen.</li>
  <li>Danach legt sie die App auf den Home-Bildschirm:${installBlock()}</li></ol>`;
  sheet({ title: "Person hinzufügen", body });
};
A.tmadd = async el => {
  const t = tripOf(), uid = el.dataset.u, a = S.people.find(p => p.uid === uid); if (!t || !a) return;
  el.disabled = true;
  try {
    const people = await tripMember(t.id, uid, S.mode === "cloud" ? null : freeCode(a.name), false);
    const np = people.find(p => p.uid === uid);
    if (np && np.person) addPerson(np.person, np.name || a.name);
    closeSheet(true); haptic(); toast(`${a.name || "Konto"} reist jetzt mit`);
  } catch (e) { el.disabled = false; toast("Geht gerade nicht: " + (e.message || e)); }
};
A.tmopt = async el => {
  const t = tripOf(), uid = el.dataset.u, p = ((t && t.people) || []).find(x => x.uid === uid); if (!p) return;
  const nm = p.name || NAME(p.person) || "Konto";
  const v = await actionSheet(nm, [{ label: "Namen ändern", value: "name" }, { label: "Aus der Reise entfernen", danger: true, value: "rem" }]);
  if (v === "name") return sheet({
    title: "Name", body: `<label class="f" style="margin-top:0"><span>Name</span><input class="i" name="n" value="${esc(p.name || "")}" maxlength="60" autofocus></label>`,
    save: async r => {
      const n = fv(r, "n"); if (!n) { toast("Bitte einen Namen eingeben"); return false; }
      try { await setNameOf(uid, n); if (p.person && trip().persons[p.person]) addPerson(p.person, n); toast("Name geändert"); }
      catch (e) { toast("Geht gerade nicht: " + (e.message || e)); return false; }
    }
  });
  if (v !== "rem") return;
  const keep = p.person && inMoney(p.person);
  const ok = await actionSheet(`${nm} aus „${trip().title}“ entfernen? Die Person sieht die Reise danach nicht mehr.${keep ? " Ihre Ausgaben bleiben in der Abrechnung." : ""}`, [{ label: "Entfernen", danger: true, value: true }]);
  if (!ok) return;
  try { await tripMember(t.id, uid, null, true); if (p.person) dropPerson(p.person, p.name); toast(`${nm} entfernt`); }
  catch (e) { toast("Geht gerade nicht: " + (e.message || e)); }
};
A.tripedit = () => tripSheet();
A.backup = () => exportBackup();
/** Reise löschen nur mit zwei Bestätigungen (Nicolas, 10.12.) */
async function askTripDel(title) {
  if (!(await actionSheet(`„${title}“ löschen? Buchungen, Listen, Ausgaben und Dateien der Reise sind dann für alle Mitreisenden weg.`, [{ label: "Weiter", danger: true, value: true }]))) return false;
  return !!(await actionSheet(`Wirklich „${title}“ löschen? Das ist die zweite Bestätigung. Danach steht die Reise in der Übersicht unter „Gelöscht“ und lässt sich dort noch wiederherstellen.`, [{ label: "Ja, Reise löschen", danger: true, value: true }]));
}
/** Lange drücken auf eine Reise in der Übersicht: öffnen oder löschen (auch Test-Reisen, ohne sie erst zu öffnen) */
export function tripMenu(row) {
  const id = row.dataset.id, x = S.trips.find(t => t.id === id); if (!x) return;
  const title = tripInfo(x).title || "Neue Reise";
  const items = [{ label: "Öffnen", icon: "right", act: () => H.open(id) }];
  if (isAdmin()) items.push({ label: "Reise löschen", icon: "trash", danger: true, act: async () => {
    if (!(await askTripDel(title))) return;
    try { await tripSet(id, true); toast("Reise gelöscht"); } catch (e) { toast("Geht gerade nicht: " + (e.message || e)); }
  } });
  contextMenu(row, items);
}
A.tripdel = async () => {
  const t = tripOf(); if (!t) return;
  if (!(await askTripDel(trip().title))) return;
  try { await tripSet(t.id, true); toast("Reise gelöscht"); H.home(); } catch (e) { toast("Geht gerade nicht: " + (e.message || e)); }
};
function tripSheet() {
  const t = trip(), c = cfg("trip");
  const dep = (c.depart || t.d0 + "T09:00").slice(0, 16);
  const body = `<label class="f" style="margin-top:0"><span>Name der Reise</span><input class="i" name="title" value="${esc(t.title)}" maxlength="60"></label>
  <div class="two"><label class="f"><span>Anreise</span><input class="i" type="date" name="d0" value="${esc(t.d0)}"></label><label class="f"><span>Abreise</span><input class="i" type="date" name="d1" value="${esc(t.d1)}"></label></div>
  <label class="f"><span>Letzte Übernachtung</span><input class="i" type="date" name="lastNight" value="${esc(t.lastNight)}"></label>
  <div class="two"><label class="f"><span>Abflug (Wiener Zeit)</span><input class="i" type="datetime-local" name="depart" value="${esc(dep)}"></label><label class="f"><span>Abflug-Hinweis</span><input class="i" name="departLabel" value="${esc(t.departLabel)}" placeholder="z. B. ab München" maxlength="40"></label></div>
  <label class="f"><span>Land</span><select class="i" name="land">${landOpts(t.land)}</select></label>
  ${moreLandsField(t.lands.filter(x => x !== t.land))}
  <label class="f"><span>Reiseziel (Zeitzone)</span><select class="i" name="tz">${zoneOpts(t.awayTz, t.d0)}</select></label>
  <div class="two"><label class="f"><span>Name für die Uhr</span><input class="i" name="awayLabel" value="${esc(t.awayLabel)}" maxlength="24"></label><label class="f"><span>Währung</span><select class="i" name="cur">${curOpts(t.cur)}</select></label></div>
  <label class="f"><span>Steuer auf Preise in %</span><input class="i" name="tax" value="${pct(t.tax != null ? t.tax : (landSuggest(t.land, t.awayTz) || { tax: 0 }).tax)}" inputmode="decimal" maxlength="6"></label>
  <p class="xs muted lhint" style="margin:6px 4px 0">${esc((landSuggest(t.land, t.awayTz) || { hint: "" }).hint)}</p>
  <p class="xs muted" style="margin:8px 4px 0">Zuhause ist immer Wien. Schon erfasste Beträge behalten ihre Währung.</p>`;
  sheet({
    title: "Reise bearbeiten", body,
    onOpen: r => { const tz = r.querySelector('[name="tz"]'); tz.addEventListener("change", () => { const z = zoneOf(tz.value); if (z) r.querySelector('[name="awayLabel"]').value = z[3]; }); wireLand(r, t.d0); wireMoreLands(r); },
    save: r => {
      const o = { title: fv(r, "title"), d0: fv(r, "d0"), d1: fv(r, "d1"), lastNight: fv(r, "lastNight"), departLabel: fv(r, "departLabel"), awayTz: fv(r, "tz"), awayLabel: fv(r, "awayLabel"), cur: fv(r, "cur"), land: fv(r, "land"), tax: taxOf(r) };
      o.lands = String(fv(r, "lands") || "").split(",").filter(c => /^[A-Z]{2}$/.test(c) && c !== o.land).slice(0, 30);
      if (!o.title) { toast("Bitte einen Namen eingeben"); return false; }
      if (!o.d0 || !o.d1 || o.d1 < o.d0) { toast("Bitte Anreise und Abreise prüfen"); return false; }
      if (!o.lastNight || o.lastNight < o.d0 || o.lastNight > o.d1) o.lastNight = addDays(o.d1, -1);
      const dv = fv(r, "depart"); if (dv) o.depart = dv.slice(0, 16) + ":00" + homeOff(dv.slice(0, 10));
      const curChanged = o.cur !== t.cur;
      const oldD0 = trip().d0;
      patch("cfg_trip", o, "cfg");
      if (o.d0 !== oldD0) shiftRel(o.d0, oldD0);
      if (curChanged) refreshRate(true);
      toast("Gespeichert");
    }
  });
}

/* ---------- Profil ---------- */
/* ---------- Persönliche Dokumente im Profil (Etappe 3, Antwort 9 und 14 B) ---------- */
const pdocIcon = t => /pass|ausweis/i.test(t) ? "idcard" : /führer/i.test(t) ? "car" : /kredit/i.test(t) ? "wallet" : /versich|kranken/i.test(t) ? "shield" : "doc";
/** Nächste Reise dieses Kontos, gegen deren Ende geprüft wird */
function nextTrip() {
  const today = todayISO();
  return S.trips.filter(t => !t.deleted).map(t => cfgIn(tripScope(t.id), "trip")).filter(c => c.d1 && c.d1 >= today).sort((a, b) => a.d0.localeCompare(b.d0))[0] || null;
}
export function pdocRows(sc, nt) {
  const a = pdocsIn(sc);
  return `${a.map(x => { const w = pdocCheck(x, nt && nt.d1); return `<div class="it" data-lp="pdoc" data-us="${esc(sc)}" data-id="${esc(x.id)}"><span class="badge">${ic(pdocIcon(x.t))}</span><div class="tx" data-a="pdocedit" data-us="${esc(sc)}" data-id="${esc(x.id)}"><div class="t">${esc(x.t)}</div><div class="s"><span class="${w[1] === "r" ? "red" : w[1] === "w" ? "warn" : ""}">${esc(w[0])}</span>${(x.files || []).length ? " · " + ic("clip", "s") : ""}</div></div>${ic("right", "s chev")}</div>`; }).join("")}
  <button type="button" class="cell addrow" data-a="pdocnew" data-us="${esc(sc)}"><span class="badge">${ic("plus")}</span><span class="sp">Dokument hinzufügen</span></button>`;
}
function pdocCard() {
  const nt = nextTrip(), mine = userScope(), ok = new Set(scopes());
  const others = S.mode === "cloud" && S.role === "admin" ? S.people.filter(p => p.role === "admin" && p.uid && p.uid !== S.uid && ok.has("u:" + p.uid)) : [];
  let h = `<div class="card"><h3>Meine Dokumente</h3><div class="list" style="background:var(--fill)">${pdocRows(mine, nt)}</div>
  <p class="xs muted" style="margin-top:8px">Einmal eintragen, jede Reise prüft das Ablaufdatum${nt ? ` (nächste: „${esc(nt.title || "Reise")}“ bis ${fD(nt.d1)})` : ""}. Nur Name, Ablaufdatum und auf Wunsch ein Scan, keine Nummern. ${S.role === "admin" ? "Sehen können das du und wer die Reisen mit dir verwaltet, mitreisende Freunde nicht." : "Sehen kannst nur du das."}</p></div>`;
  others.forEach(p => { h += `<div class="card"><h3>Dokumente von ${esc(p.name || "Konto")}</h3><div class="list" style="background:var(--fill)">${pdocRows("u:" + p.uid, nt)}</div></div>`; });
  return h;
}
A.pdocnew = el => pdocSheet(el.dataset.us, null);
A.pdocedit = (el, id) => pdocSheet(el.dataset.us, id);
export function pdocSheet(sc, id) {
  const x = id ? getIn(sc, id) : { t: "", exp: "" };
  if (!x) return;
  sheet({
    title: id ? "Dokument" : "Neues Dokument",
    body: `<label class="f" style="margin-top:0"><span>Dokument</span><input class="i" name="t" value="${esc(x.t || "")}" maxlength="60"${id ? "" : " autofocus"}></label>
    ${id ? "" : `<div class="chips" style="margin:8px 0 0">${PDOC_SUG.map(t => `<button type="button" class="chip" data-a="pdocsug" data-v="${esc(t)}">${esc(t)}</button>`).join("")}</div>`}
    <label class="f"><span>Gültig bis</span><input class="i" type="date" name="exp" value="${esc(x.exp || "")}"></label>
    ${id ? `<div class="card" style="margin-top:16px;background:var(--fill)"><h3>Scan oder Foto</h3>${filesBlock(x, "Datei hinzufügen", sc)}</div><button type="button" class="btn d" style="margin-top:12px" data-a="pdocdel" data-us="${esc(sc)}" data-id="${esc(id)}">${ic("trash")}Dokument löschen</button>` : ""}`,
    save: r => {
      const t = fv(r, "t"), exp = fv(r, "exp");
      if (!t) { toast("Bitte einen Namen eingeben"); return false; }
      if (id) patchIn(sc, id, { t, exp }); else addIn(sc, "pdoc", { t, exp });
    }
  });
}
A.pdocsug = el => { const i = el.closest(".sh-b").querySelector('[name="t"]'); i.value = el.dataset.v; haptic(); };
A.pdocdel = async (el, id) => { const sc = el.dataset.us; closeSheet(true); if (!(await actionSheet("Dieses Dokument löschen?", [{ label: "Löschen", danger: true, value: true }]))) return; removeIn(sc, id); toast("Dokument gelöscht", { undo: () => restoreIn(sc, id) }); };
export function vProfile() {
  const mine = S.trips.filter(t => !t.deleted).map(tripInfo);
  let h = `${head("Profil")}
  <div class="card prof"><span class="av lg">${initial(S.name || (S.user && S.user.email))}</span><div class="sp"><b>${esc(S.name || "Ohne Namen")}</b><span class="sm muted">${S.mode === "cloud" ? esc(S.user ? S.user.email : "") : "Vorschau ohne Datenbank"}</span><span class="xs muted">${isAdmin() ? "Verwaltet Reisen und lädt ein" : "Mitreisend"}</span></div><button class="gbtn" data-a="pname">${ic("pencil", "s")}Name</button></div>`;
  h += pdocCard();
  if (mine.length) h += `<div class="card"><h3>In deinen Reisen</h3><div class="list" style="background:var(--fill)">${mine.map(x => { const p = x.t.person, nm = p ? ((x.c.persons || {})[p] || p) : ""; return `<button class="cell" data-a="topen" data-id="${esc(x.id)}" style="width:100%;text-align:left;background:none"><span class="sp">${esc(x.title || x.id)}<br><span class="xs muted">${p ? "Du bist " + esc(nm) : "Noch nicht zugeordnet"}</span></span>${ic("right", "s chev")}</button>`; }).join("")}</div></div>`;
  const ne = errList().length;
  h += `<div class="list"><a class="cell" href="#look" style="color:inherit">${sq("palette", "var(--acc)")}<span class="sp kf">Erscheinungsbild</span><span class="v vt">${esc(lookLabel())}</span>${ic("right", "s chev")}</a><a class="cell" href="#fehler" style="color:inherit">${sq("bug", "#8E8E93")}<span class="sp">Fehlerprotokoll</span><span class="v">${ne || ""}</span>${ic("right", "s chev")}</a></div>`;
  if (S.mode === "cloud") {
    const pu = pendingUploads();
    h += `<div class="card"><h3>Daten</h3><p class="sm">${syncText()}</p>${pu ? `<p class="sm warn" style="margin-top:6px">${pu} Datei${pu > 1 ? "en warten" : " wartet"} auf das Hochladen.</p>` : ""}<div class="btns"><button class="btn t" data-a="syncnow">${ic("refresh")}Abgleichen</button><button class="btn t" data-a="cacheall">${ic("download")}Dateien offline</button></div></div>`;
  }
  h += pushCard();
  h += `<div class="card"><h3>App auf den Home-Bildschirm</h3>${installBlock()}</div>
  ${S.mode === "cloud" ? `<button class="btn d" data-a="logout">${ic("logout")}Abmelden</button>` : ""}
  <p class="foot" style="text-align:center;margin-top:16px">Reisen · Version ${VERSION}</p>`;
  return { title: "Profil", html: h };
}
export function syncText() {
  if (S.mode === "demo") return "Vorschau ohne Datenbank: Änderungen bleiben auf diesem Gerät.";
  if (S.mode !== "cloud") return "";
  const t = S.lastSync ? new Date(S.lastSync) : null;
  const w = t ? new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t) : "noch nie";
  if (S.status === "offline") return `Offline · Stand vom ${w}${S.outbox.length ? ` · ${S.outbox.length} Änderung${S.outbox.length > 1 ? "en" : ""} warten` : ""}`;
  if (S.status === "error") return `Abgleich gestört: ${esc(S.err)}`;
  if (S.status === "sync") return "Wird abgeglichen …";
  return `Abgeglichen ${w}`;
}
A.pname = () => {
  sheet({
    title: "Dein Name", body: `<label class="f" style="margin-top:0"><span>So sehen dich die anderen</span><input class="i" name="n" value="${esc(S.name)}" maxlength="40" autofocus></label>`,
    save: async r => {
      const n = fv(r, "n"); if (!n) { toast("Bitte einen Namen eingeben"); return false; }
      try { await setName(n); toast("Gespeichert"); } catch (e) { toast("Geht gerade nicht: " + (e.message || e)); return false; }
    }
  });
};
A.syncnow = async () => { await syncNow(); toast(S.status === "online" ? "Abgeglichen" : "Abgleich gerade nicht möglich"); };
A.cacheall = async () => { toast("Dateien werden geladen …"); const n = await cacheAllFiles(); toast(n ? `${n} Datei${n > 1 ? "en" : ""} offline verfügbar` : "Noch keine Dateien"); };
A.logout = async () => {
  const c = await actionSheet(S.outbox.length ? `${S.outbox.length} Änderungen sind noch nicht abgeglichen. Trotzdem abmelden?` : "Von diesem iPhone abmelden? Die Daten bleiben in der Datenbank.", [{ label: "Abmelden", danger: true, value: true }]);
  if (c) { await logout(true); location.reload(); }
};
