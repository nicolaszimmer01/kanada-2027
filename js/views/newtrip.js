/* Reisen · Neue Reise anlegen als Assistent (Fragebogen „Neue Reise anlegen“, 10.12.2026)
   Start-Auswahl (neu, wie eine frühere Reise, aus einer Buchung) → 1 Wohin und wann → 2 Wer → 3 Inhalt → Fertig-Karte.
   Ziel-Stadt suchen setzt Land, Zeitzone, Uhr, Währung, Notruf und Steuer; Feinheiten unter „Mehr“.
   Entwurf bleibt auf dem Gerät, bis die Reise angelegt ist. CSS kommt aus dieser Datei (Präfix .nt-). */
import { esc, ic, fD, fDs, todayISO, dd, addDays, dev, haptic, CUR, tzOffsetH, plural } from "../core.js";
import { S, allIn, cfgIn, addIn, tripScope, userScope } from "../store.js";
import { A } from "./common.js";
import { sheet, toast, closeSheet, celebrate, actionSheet } from "../ui.js";
import { fileText, parseBooking } from "../export.js";
import { PACK_TPLS, packTpl } from "../packtpl.js";
import { LANDS, landSuggest, landOfTz, landName, landListAll } from "../lands.js";
import { ZONES, H, createTrip, tripInfo } from "./home.js";
import * as TV from "./trip.js";
import { trip, PERS, books, packs, lands } from "../model.js";

/* ---------- Ziele zum Suchen: Stadt|Land|Zeitzone|Flughafen ---------- */
const CITY = `Wien|AT|Europe/Vienna|VIE;Salzburg|AT|Europe/Vienna|SZG;Innsbruck|AT|Europe/Vienna|INN;Graz|AT|Europe/Vienna|GRZ;Berlin|DE|Europe/Berlin|BER;München|DE|Europe/Berlin|MUC;Hamburg|DE|Europe/Berlin|HAM;Frankfurt|DE|Europe/Berlin|FRA;Zürich|CH|Europe/Zurich|ZRH;Genf|CH|Europe/Zurich|GVA;Rom|IT|Europe/Rome|FCO;Mailand|IT|Europe/Rome|MXP;Venedig|IT|Europe/Rome|VCE;Florenz|IT|Europe/Rome|FLR;Neapel|IT|Europe/Rome|NAP;Sizilien|IT|Europe/Rome|CTA;Sardinien|IT|Europe/Rome|OLB;Paris|FR|Europe/Paris|CDG;Nizza|FR|Europe/Paris|NCE;Korsika|FR|Europe/Paris|AJA;Barcelona|ES|Europe/Madrid|BCN;Madrid|ES|Europe/Madrid|MAD;Mallorca|ES|Europe/Madrid|PMI;Ibiza|ES|Europe/Madrid|IBZ;Málaga|ES|Europe/Madrid|AGP;Teneriffa|ES|Atlantic/Canary|TFS;Gran Canaria|ES|Atlantic/Canary|LPA;Lanzarote|ES|Atlantic/Canary|ACE;Fuerteventura|ES|Atlantic/Canary|FUE;Lissabon|PT|Europe/Lisbon|LIS;Porto|PT|Europe/Lisbon|OPO;Faro|PT|Europe/Lisbon|FAO;Madeira|PT|Atlantic/Madeira|FNC;Azoren|PT|Atlantic/Azores|PDL;Athen|GR|Europe/Athens|ATH;Kreta|GR|Europe/Athens|HER;Rhodos|GR|Europe/Athens|RHO;Korfu|GR|Europe/Athens|CFU;Santorini|GR|Europe/Athens|JTR;Split|HR|Europe/Zagreb|SPU;Dubrovnik|HR|Europe/Zagreb|DBV;Zagreb|HR|Europe/Zagreb|ZAG;Ljubljana|SI|Europe/Ljubljana|LJU;Budapest|HU|Europe/Budapest|BUD;Prag|CZ|Europe/Prague|PRG;Bratislava|SK|Europe/Bratislava|BTS;Krakau|PL|Europe/Warsaw|KRK;Warschau|PL|Europe/Warsaw|WAW;Amsterdam|NL|Europe/Amsterdam|AMS;Brüssel|BE|Europe/Brussels|BRU;Kopenhagen|DK|Europe/Copenhagen|CPH;Stockholm|SE|Europe/Stockholm|ARN;Oslo|NO|Europe/Oslo|OSL;Bergen|NO|Europe/Oslo|BGO;Tromsø|NO|Europe/Oslo|TOS;Helsinki|FI|Europe/Helsinki|HEL;Lappland|FI|Europe/Helsinki|RVN;Tallinn|EE|Europe/Tallinn|TLL;Riga|LV|Europe/Riga|RIX;Vilnius|LT|Europe/Vilnius|VNO;Reykjavík|IS|Atlantic/Reykjavik|KEF;Dublin|IE|Europe/Dublin|DUB;London|GB|Europe/London|LHR;Edinburgh|GB|Europe/London|EDI;Schottland|GB|Europe/London|GLA;Malta|MT|Europe/Malta|MLA;Zypern|CY|Asia/Nicosia|LCA;Bukarest|RO|Europe/Bucharest|OTP;Sofia|BG|Europe/Sofia|SOF;Kotor|ME|Europe/Podgorica|TGD;Istanbul|TR|Europe/Istanbul|IST;Antalya|TR|Europe/Istanbul|AYT;New York|US|America/New_York|JFK;Boston|US|America/New_York|BOS;Washington|US|America/New_York|IAD;Miami|US|America/New_York|MIA;Orlando|US|America/New_York|MCO;Chicago|US|America/Chicago|ORD;New Orleans|US|America/Chicago|MSY;Texas|US|America/Chicago|DFW;Denver|US|America/Denver|DEN;Las Vegas|US|America/Los_Angeles|LAS;Phoenix|US|America/Phoenix|PHX;Los Angeles|US|America/Los_Angeles|LAX;San Francisco|US|America/Los_Angeles|SFO;Seattle|US|America/Los_Angeles|SEA;Kalifornien|US|America/Los_Angeles|LAX;Alaska|US|America/Anchorage|ANC;Hawaii|US|Pacific/Honolulu|HNL;Calgary|CA|America/Edmonton|YYC;Banff|CA|America/Edmonton|YYC;Jasper|CA|America/Edmonton|YEG;Edmonton|CA|America/Edmonton|YEG;Vancouver|CA|America/Vancouver|YVR;Victoria|CA|America/Vancouver|YYJ;Whistler|CA|America/Vancouver|YVR;Kelowna|CA|America/Vancouver|YLW;Toronto|CA|America/Toronto|YYZ;Montréal|CA|America/Toronto|YUL;Québec|CA|America/Toronto|YQB;Ottawa|CA|America/Toronto|YOW;Halifax|CA|America/Halifax|YHZ;Mexiko-Stadt|MX|America/Mexico_City|MEX;Cancún|MX|America/Cancun|CUN;Havanna|CU|America/Havana|HAV;Punta Cana|DO|America/Santo_Domingo|PUJ;San José|CR|America/Costa_Rica|SJO;Rio de Janeiro|BR|America/Sao_Paulo|GIG;São Paulo|BR|America/Sao_Paulo|GRU;Buenos Aires|AR|America/Argentina/Buenos_Aires|EZE;Santiago de Chile|CL|America/Santiago|SCL;Lima|PE|America/Lima|LIM;Cusco|PE|America/Lima|CUZ;Tokio|JP|Asia/Tokyo|HND;Osaka|JP|Asia/Tokyo|KIX;Kyoto|JP|Asia/Tokyo|KIX;Seoul|KR|Asia/Seoul|ICN;Peking|CN|Asia/Shanghai|PEK;Shanghai|CN|Asia/Shanghai|PVG;Hongkong|HK|Asia/Hong_Kong|HKG;Taipeh|TW|Asia/Taipei|TPE;Singapur|SG|Asia/Singapore|SIN;Kuala Lumpur|MY|Asia/Kuala_Lumpur|KUL;Bangkok|TH|Asia/Bangkok|BKK;Phuket|TH|Asia/Bangkok|HKT;Koh Samui|TH|Asia/Bangkok|USM;Hanoi|VN|Asia/Ho_Chi_Minh|HAN;Saigon|VN|Asia/Ho_Chi_Minh|SGN;Bali|ID|Asia/Makassar|DPS;Manila|PH|Asia/Manila|MNL;Delhi|IN|Asia/Kolkata|DEL;Mumbai|IN|Asia/Kolkata|BOM;Goa|IN|Asia/Kolkata|GOI;Colombo|LK|Asia/Colombo|CMB;Malé|MV|Indian/Maldives|MLE;Dubai|AE|Asia/Dubai|DXB;Abu Dhabi|AE|Asia/Dubai|AUH;Maskat|OM|Asia/Muscat|MCT;Tel Aviv|IL|Asia/Jerusalem|TLV;Amman|JO|Asia/Amman|AMM;Hurghada|EG|Africa/Cairo|HRG;Kairo|EG|Africa/Cairo|CAI;Marrakesch|MA|Africa/Casablanca|RAK;Tunis|TN|Africa/Tunis|TUN;Djerba|TN|Africa/Tunis|DJE;Kapstadt|ZA|Africa/Johannesburg|CPT;Johannesburg|ZA|Africa/Johannesburg|JNB;Windhoek|NA|Africa/Windhoek|WDH;Nairobi|KE|Africa/Nairobi|NBO;Sansibar|TZ|Africa/Dar_es_Salaam|ZNZ;Mauritius|MU|Indian/Mauritius|MRU;Seychellen|SC|Indian/Mahe|SEZ;Sydney|AU|Australia/Sydney|SYD;Melbourne|AU|Australia/Melbourne|MEL;Brisbane|AU|Australia/Brisbane|BNE;Cairns|AU|Australia/Brisbane|CNS;Perth|AU|Australia/Perth|PER;Auckland|NZ|Pacific/Auckland|AKL;Christchurch|NZ|Pacific/Auckland|CHC;Queenstown|NZ|Pacific/Auckland|ZQN`
  .split(";").map(s => s.split("|"));
const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");
/** Treffer für die Suche: Städte und Länder, beste zuerst. [Anzeige, Land, Zeitzone, Uhr-Name] */
export function findDest(q) {
  const f = fold(q).trim(); if (f.length < 2) return [];
  const out = [], seen = new Set();
  const add = (name, c, tz, clock, rank, any) => { const k = name + "|" + c; if (seen.has(k) || (!LANDS[c] && !any)) return; seen.add(k); out.push({ name, c, tz, clock, rank }); };
  CITY.forEach(([n, c, tz, ap]) => { const fn = fold(n); if (fn.startsWith(f)) add(n, c, tz, n, 0); else if (fn.includes(f)) add(n, c, tz, n, 2); else if (f.length === 3 && fold(ap) === f) add(n, c, tz, n, 1); });
  Object.keys(LANDS).forEach(c => { const L = LANDS[c], fn = fold(L[0]); if (fn.startsWith(f)) add(L[0], c, L[1], L[3], 0.5); else if (fn.includes(f)) add(L[0], c, L[1], L[3], 2.5); });
  // alle übrigen Länder der Welt (ohne Vorschläge für Zeitzone, Währung und Notruf)
  landListAll().forEach(c => { if (LANDS[c]) return; const n = landName(c), fn = fold(n); if (fn.startsWith(f)) add(n, c, "", n, 0.6, true); else if (fn.includes(f)) add(n, c, "", n, 2.6, true); });
  return out.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "de")).slice(0, 6);
}
const byAirport = code => { const c = CITY.find(x => x[3] === String(code || "").toUpperCase()); return c ? { name: c[0], c: c[1], tz: c[2], clock: c[0] } : null; };

/* ---------- Start-Checkliste je Land (A13): [Text, Tage vor Anreise] ---------- */
const EU = new Set("AT DE IT FR ES PT GR HR SI HU CZ SK PL NL BE LU DK SE FI EE LV LT IE MT CY RO BG".split(" "));
const SCHENGEN_PLUS = new Set(["CH", "NO", "IS"]);
const ENTRY = { CA: "eTA für Kanada beantragen", US: "ESTA für die USA beantragen", GB: "ETA für Großbritannien beantragen", AU: "ETA für Australien beantragen", NZ: "NZeTA für Neuseeland beantragen" };
/** Aufgaben für ein Land; Fristen relativ zur Anreise (wandern mit der Reise mit) */
export function startTasks(c, kinds = []) {
  const near = EU.has(c) || SCHENGEN_PLUS.has(c) || c === "AT";
  const L = [[near ? "Ausweis oder Reisepass gültig?" : "Reisepass prüfen: lange genug gültig?", near ? -30 : -120, "Dokumente"]];
  if (ENTRY[c]) L.push([ENTRY[c], -60, "Dokumente"]);
  else if (!near && c) L.push(["Einreisebestimmungen prüfen (Visum, Impfungen)", -90, "Dokumente"]);
  L.push(["Auslandskrankenversicherung prüfen", -45, "Versicherung"]);
  if (!near && kinds.includes("road")) L.push(["Internationalen Führerschein besorgen", -45, "Auto und Anreise"]);
  if (!near) L.push(["Kreditkarte fürs Ausland prüfen (Limit, Gebühren)", -21, "Geld"]);
  L.push(["Reisewarnungen und Hinweise des Außenministeriums lesen", -14, "Dokumente"]);
  return L;
}

/* ---------- Aussehen (A12): Farbe und Symbol, kein Foto ---------- */
export const NT_COLORS = ["#2F7D57", "#2A6FB0", "#C2502F", "#B8860B", "#7A4FB4", "#C0396B", "#1F8A8A", "#55606E"];
export const NT_ICONS = ["plane", "car", "mountain", "sun", "snow", "suitcase", "globe", "leaf", "backpack", "camera", "coffee", "bed"];

/* ---------- Zustand und Entwurf (A15) ---------- */
const DK = () => "ntdraft." + (S.uid || "local");
let D = null;
const fresh = () => ({ step: 0, mode: "new", q: "", dest: null, land: "", tz: "", clock: "", cur: "EUR", tax: null, sos: "", d0: "", d1: "", title: "", titleAuto: true, with: [], kinds: [], src: "", pick: { pack: true, task: true, abl: true, sos: false, lists: true }, checklist: true, color: NT_COLORS[0], icon: "plane", book: null, more: false });
const saveDraft = () => { if (D && D.step > 0 && D.step < 4) dev.set(DK(), Object.assign({}, D, { book: D.book ? { txt: D.book.txt } : null, at: Date.now() })); };
const dropDraft = () => dev.set(DK(), null);
const draft = () => { const d = dev.get(DK(), null); return d && d.at && Date.now() - d.at < 30 * 864e5 ? d : null; };

/** Wer darf anlegen: Verwalter immer, alle anderen ab SQL v4 (B6), im Probebetrieb alle */
export const canNewTrip = () => S.role === "admin" || S.mode !== "cloud" || !!S.tripNewAll;
/** Konten, die man mitnehmen kann: Verwalter sehen alle Verwalter (wie bisher, Gäste kommen über die Reise-Einstellungen dazu), alle anderen nur Leute aus gemeinsamen Reisen */
function companions() {
  if (S.role === "admin" && S.people.length) return S.people.filter(p => p.uid && p.uid !== S.uid && p.role === "admin").map(p => ({ uid: p.uid, name: p.name || p.email || "Konto" }));
  const m = new Map();
  S.trips.filter(t => !t.deleted).forEach(t => (t.people || []).forEach(p => { if (p.uid && p.uid !== S.uid && !m.has(p.uid)) m.set(p.uid, { uid: p.uid, name: p.name || p.person || "Konto" }); }));
  return [...m.values()];
}
const sources = () => S.trips.filter(t => !t.deleted).map(tripInfo).filter(x => !x.loading);

/** Einstieg: Plus-Knopf und „Neue Reise“ */
export function openNewTrip(land) {
  if (!canNewTrip()) return toast("Neue Reisen legt an, wer die Reisen verwaltet");
  D = fresh();
  // Weltkarte: „Reise hierhin anlegen“ startet gleich bei „Wohin und wann“ mit dem Land
  if (typeof land === "string" && /^[A-Z]{2}$/.test(land)) { const L = LANDS[land]; setDest({ name: landName(land), c: land, tz: L ? L[1] : "", clock: L ? L[3] : landName(land) }); D.step = 1; }
  sheet({ title: "Neue Reise", body: `<div class="nt" id="ntBox"></div>`, onOpen: () => { css(); draw(); }, onClose: () => { saveDraft(); } });
}
const box = () => document.getElementById("ntBox");
const STEPS = ["Start", "Wohin und wann", "Wer", "Inhalt"];
function dots() { return `<div class="nt-dots" aria-label="Schritt ${D.step} von 3">${[1, 2, 3].map(i => `<i class="${i === D.step ? "on" : i < D.step ? "ok" : ""}"></i>`).join("")}</div>`; }
function foot(next, nextLbl = "Weiter") { return `<div class="nt-foot"><button type="button" class="btn t" data-a="ntback">${ic("left")}Zurück</button><button type="button" class="btn p" data-a="${next}"${D.busy ? " disabled" : ""}>${esc(nextLbl)}</button></div>`; }
function draw(dir) {
  const b = box(); if (!b || !D) return;
  const h = [s0, s1, s2, s3, s4][D.step]();
  b.innerHTML = h;
  b.classList.remove("nt-in", "nt-back"); void b.offsetWidth; b.classList.add(dir === "back" ? "nt-back" : "nt-in");
  const t = b.closest(".sheet") && b.closest(".sheet").querySelector(".sh-h h2"); if (t) t.textContent = D.step === 4 ? "Fertig" : D.step ? STEPS[D.step] : "Neue Reise";
  wire(b);
}
const go = (n, dir) => { D.step = n; haptic(); draw(dir); saveDraft(); };

/* ----- Schritt 0: Start-Auswahl (A2/B2) ----- */
function s0() {
  const dr = draft(), src = sources();
  const tile = (m, icn, t, s, off) => `<button type="button" class="nt-tile" data-a="ntmode" data-v="${m}"${off ? " disabled" : ""}><span class="sq">${ic(icn)}</span><b>${esc(t)}</b><span>${esc(s)}</span></button>`;
  return `${dr ? `<div class="card nt-draft"><div class="row" style="gap:12px"><span class="sq">${ic("pencil")}</span><span class="sp"><b>${esc(dr.title || (dr.dest && dr.dest.name) || "Angefangene Reise")}</b><br><span class="xs muted">Entwurf, ${esc(STEPS[dr.step] || "")}</span></span></div><div class="row" style="gap:8px;margin-top:12px"><button type="button" class="btn t" data-a="ntdrop">Verwerfen</button><button type="button" class="btn p" data-a="ntresume">Weitermachen</button></div></div>` : ""}
  <p class="nt-lead">Wie möchtest du starten?</p>
  <div class="nt-tiles">${tile("new", "sparkle", "Neu", "Ziel suchen, wir füllen den Rest")}${tile("copy", "copy", "Wie eine frühere Reise", src.length ? "Listen übernehmen, Fristen wandern mit" : "Noch keine Reise zum Übernehmen", !src.length)}${tile("book", "ticket", "Aus einer Buchung", "Bestätigung einfügen, Zeitraum und Ziel kommen mit")}</div>`;
}
/* Aus einer Buchung (A9): Text oder Datei, Lesen bleibt auf dem Gerät */
function sBook() {
  return `<p class="nt-lead">Bestätigung von Flug oder Unterkunft</p>
  <label class="f" style="margin-top:0"><span>Text der Mail</span><textarea class="i" name="nt_txt" rows="7" placeholder="Hier einfügen …" style="min-height:140px">${esc(D.book && D.book.txt || "")}</textarea></label>
  <label class="btn t" style="margin-top:10px">${ic("doc")}<span id="ntF">PDF oder Mail-Datei wählen</span><input type="file" hidden accept="application/pdf,.pdf,.eml,message/rfc822,text/plain,.txt" data-ntf="1"></label>
  <p class="xs muted" style="margin:10px 4px 0">Alles bleibt auf deinem Gerät. Die Buchung prüfst du am Ende noch einmal, bevor sie gesichert wird.</p>
  <div class="nt-foot"><button type="button" class="btn t" data-a="ntback0">${ic("left")}Zurück</button><button type="button" class="btn p" data-a="ntread">Lesen</button></div>`;
}

/* ----- Schritt 1: Wohin und wann (A3 Datum von/bis, A4 Suche, A5 Mehr, A6 Name) ----- */
function s1() {
  if (D.mode === "book" && !D.bookRead) return sBook();
  const n = D.d0 && D.d1 && D.d1 >= D.d0 ? dd(D.d0, D.d1) : -1;
  const z = ZONES.some(x => x[0] === D.tz) ? ZONES : D.tz ? ZONES.concat([[D.tz, landName(D.land) || D.tz, D.cur, D.clock]]) : ZONES;
  return `${dots()}<p class="nt-lead">Wohin geht's?</p>
  <div class="nt-search"><label class="f" style="margin-top:0"><span>Ziel</span><input class="i" name="nt_q" value="${esc(D.dest ? D.dest.name : D.q)}" placeholder="Stadt oder Land, z. B. Reykjavík" autocomplete="off" autocapitalize="words" spellcheck="false"${D.dest ? "" : " autofocus"}></label><div class="list nt-hits" id="ntHits"></div></div>
  ${D.dest ? `<p class="xs muted nt-set">${ic("check", "s")} ${esc(landName(D.land))}${LANDS[D.land] ? ` · ${esc(CUR[D.cur] ? CUR[D.cur][1] : D.cur)} · Notruf ${esc(D.sos || "–")}` : " · Zeitzone, Währung und Notruf bitte unter „Mehr“ prüfen"}</p>` : ""}
  <div class="two"><label class="f"><span>Datum von</span><input class="i" type="date" name="nt_d0" value="${esc(D.d0)}"></label><label class="f"><span>Datum bis</span><input class="i" type="date" name="nt_d1" value="${esc(D.d1)}"${D.d0 ? ` min="${esc(D.d0)}"` : ""}></label></div>
  <p class="sm muted nt-len" id="ntLen">${n >= 0 ? `${plural(n + 1, "Tag", "Tage")} · ${plural(n, "Nacht", "Nächte")}` : "&nbsp;"}</p>
  <label class="f"><span>Name der Reise</span><input class="i" name="nt_title" value="${esc(D.title)}" placeholder="z. B. Island 2028" maxlength="60"></label>
  <details class="nt-more"${D.more ? " open" : ""}><summary>Mehr: Zeitzone, Währung, Steuer, Notruf</summary>
    <label class="f"><span>Zeitzone</span><select class="i" name="nt_tz">${z.map(x => `<option value="${esc(x[0])}"${x[0] === D.tz ? " selected" : ""}>${esc(x[1])}</option>`).join("")}</select></label>
    <div class="two"><label class="f"><span>Name für die Uhr</span><input class="i" name="nt_clock" value="${esc(D.clock)}" maxlength="24"></label><label class="f"><span>Währung</span><select class="i" name="nt_cur">${Object.entries(CUR).map(([c, [s, nm]]) => `<option value="${c}"${c === D.cur ? " selected" : ""}>${esc(nm)}</option>`).join("")}</select></label></div>
    <div class="two"><label class="f"><span>Notruf</span><input class="i" name="nt_sos" value="${esc(D.sos)}" inputmode="tel" maxlength="14"></label><label class="f"><span>Steuer auf Preise in %</span><input class="i" name="nt_tax" value="${D.tax == null ? "" : esc(String(D.tax).replace(".", ","))}" inputmode="decimal" maxlength="6"></label></div>
  </details>${foot("ntnext1")}`;
}
function setDest(x) {
  const g = landSuggest(x.c, x.tz) || {};
  Object.assign(D, { dest: { name: x.name, c: x.c }, q: x.name, land: x.c, tz: x.tz || g.tz || "", clock: x.clock || g.clock, cur: g.cur || "EUR", tax: g.tax == null ? null : g.tax, sos: g.sos || "" });
  if (!D.tz) D.more = true; // Land ohne Vorschläge: Zeitzone und Währung gleich zeigen
  autoTitle();
}
function autoTitle() { if (!D.titleAuto) return; const nm = D.land ? landName(D.land) : D.dest ? D.dest.name : ""; D.title = nm ? nm + (D.d0 ? " " + D.d0.slice(0, 4) : "") : ""; }

/* ----- Schritt 2: Wer (A11) ----- */
function s2() {
  const c = companions();
  return `${dots()}<p class="nt-lead">Wer reist mit?</p>
  ${c.length ? `<div class="nt-ppl">${c.map(p => `<button type="button" class="nt-pp${D.with.includes(p.uid) ? " on" : ""}" data-a="ntwho" data-id="${esc(p.uid)}" aria-pressed="${D.with.includes(p.uid)}"><span class="av">${esc(String(p.name).trim().slice(0, 1).toUpperCase() || "?")}</span><span>${esc(p.name)}</span></button>`).join("")}</div>
  <p class="xs muted" style="margin:10px 4px 0">${S.role === "admin" ? "Neue Personen fügst du danach in den Reise-Einstellungen hinzu." : "Du kannst Personen mitnehmen, mit denen du schon eine Reise teilst. Neue Konten richtet die Verwaltung ein."}</p>`
    : `<div class="card pastE">${ic("people")}<p>Du startest allein. ${S.role === "admin" ? "Mitreisende fügst du danach in den Reise-Einstellungen hinzu." : "Mitreisende kann die Verwaltung später hinzufügen."}</p></div>`}${foot("ntnext2")}`;
}

/* ----- Schritt 3: Inhalt (A7 Reiseart, A8 Kopie mit Vorschau, A12 Aussehen, A13 Checkliste) ----- */
const PICK = [["pack", "Packliste", "Packstücke", "pack"], ["task", "Aufgaben", "Aufgaben", "task"], ["abl", "Ablauf am Abflugtag", "Schritte", "abl"], ["sos", "Notfallnummern", "Nummern", "sos"], ["lists", "Kategorien und Zahlungsmittel", "", ""]];
function s3() {
  let h = `${dots()}`;
  if (D.mode === "copy") {
    const src = sources(); if (!D.src && src[0]) D.src = src[0].id;
    const ss = tripScope(D.src), shift = (() => { const c = cfgIn(ss, "trip"); return c.d0 && D.d0 ? dd(c.d0, D.d0) : 0; })();
    h += `<p class="nt-lead">Was kommt mit?</p><label class="f" style="margin-top:0"><span>Aus der Reise</span><select class="i" name="nt_src">${src.map(x => `<option value="${esc(x.id)}"${x.id === D.src ? " selected" : ""}>${esc(x.title)}</option>`).join("")}</select></label>
    <div class="list nt-pick">${PICK.map(([k, l, unit, kind]) => { const n = kind ? allIn(ss, kind).length : 0; return `<label class="cell plain"><span class="sp">${esc(l)}${unit ? `<br><span class="xs muted">${n ? plural(n, unit.replace(/e$/, "").replace(/stücke$/, "stück").replace(/Aufgaben$/, "Aufgabe").replace(/Schritte$/, "Schritt").replace(/Nummern$/, "Nummer"), unit) : "leer"}</span>` : ""}</span><input type="checkbox" name="nt_p_${k}"${D.pick[k] ? " checked" : ""}></label>`; }).join("")}</div>
    <p class="xs muted" style="margin:6px 4px 0">Abgehakte Packstücke und Aufgaben starten offen${shift ? `, Fristen wandern ${shift > 0 ? plural(shift, "Tag", "Tage") + " nach hinten" : plural(-shift, "Tag", "Tage") + " nach vorne"}` : ""}. Buchungen, Ausgaben, Dokumente und Notizen bleiben in der alten Reise.</p>`;
  } else {
    h += `<p class="nt-lead">Was für eine Reise?</p><div class="chips nt-kinds">${PACK_TPLS.map(([k, l]) => `<button type="button" class="chip${D.kinds.includes(k) ? " on" : ""}" data-a="ntkind" data-v="${k}" aria-pressed="${D.kinds.includes(k)}">${esc(l)}</button>`).join("")}</div>
    <p class="xs muted" style="margin:-6px 4px 0">${D.kinds.length ? `Packliste mit ${plural(mixPack(D.kinds).length, "Packstück", "Packstücken")}` : "Mehrere wählbar, die Packliste wird ohne Doppelte gemischt. Ohne Auswahl startet sie leer."}</p>`;
  }
  const tl = startTasks(D.land, D.kinds);
  h += `<div class="list nt-pick" style="margin-top:14px"><label class="cell plain"><span class="sp">Start-Checkliste${D.land ? " für " + esc(landName(D.land)) : ""}<br><span class="xs muted">${esc(tl.map(x => x[0].replace(/ \(.*\)$/, "").replace(/\?$/, "")).slice(0, 3).join(" · "))}${tl.length > 3 ? " …" : ""}</span></span><input type="checkbox" name="nt_chk"${D.checklist ? " checked" : ""}></label></div>
  <span class="f"><span>Aussehen</span></span>
  <div class="nt-look"><div class="nt-prev" style="--c:${esc(D.color)}"><span class="nt-pi">${ic(D.icon)}</span><b>${esc(D.title || "Neue Reise")}</b><span>${D.d0 ? esc(fD(D.d0)) : ""}</span></div>
  <div class="nt-cols" role="radiogroup" aria-label="Farbe">${NT_COLORS.map(c => `<button type="button" class="nt-col${c === D.color ? " on" : ""}" style="--c:${c}" data-a="ntcol" data-v="${c}" role="radio" aria-checked="${c === D.color}" aria-label="Farbe ${c}"></button>`).join("")}</div>
  <div class="nt-ics" role="radiogroup" aria-label="Symbol">${NT_ICONS.map(n => `<button type="button" class="nt-ic${n === D.icon ? " on" : ""}" data-a="ntico" data-v="${n}" role="radio" aria-checked="${n === D.icon}" aria-label="Symbol ${n}">${ic(n)}</button>`).join("")}</div></div>
  ${foot("ntmake", "Reise anlegen")}`;
  return h;
}
/** Gemischte Packliste aus mehreren Reisearten, ohne Doppelte (A7) */
export function mixPack(kinds) {
  const seen = new Set(), out = [];
  kinds.forEach(k => packTpl(k).forEach(x => { const key = fold(x.t); if (seen.has(key)) return; seen.add(key); out.push(Object.assign({}, x, { ord: out.length })); }));
  return out;
}

/* ----- Fertig (A14/B4): Karte dreht sich um, dann die nächsten 3 Schritte ----- */
function s4() {
  const n = D.d0 ? Math.max(0, dd(todayISO(), D.d0)) : 0;
  const next = [
    D.book ? ["ntgo", "ticket", "Buchung prüfen und sichern", "Aus deiner Bestätigung vorausgefüllt", "book"] : ["ntgo", "ticket", "Erste Buchung eintragen", "Flug, Unterkunft oder Mietwagen", "#reise"],
    D.madeTasks ? ["ntgo", "checklist", "Start-Checkliste ansehen", plural(D.madeTasks, "Aufgabe", "Aufgaben") + " vor der Abreise", "#aufgaben"] : ["ntgo", "checklist", "Erste Aufgabe anlegen", "Was vor der Reise zu tun ist", "#aufgaben"],
    ["ntgo", "suitcase", "Packliste ansehen", D.madePack ? plural(D.madePack, "Packstück", "Packstücke") : "Noch leer, mit Vorlagen füllbar", "#packliste"]
  ];
  return `<div class="nt-flip"><div class="nt-card" style="--c:${esc(D.color)}"><span class="nt-pi">${ic(D.icon)}</span><span class="nt-k">${esc(landName(D.land) || "Neue Reise")}</span><b>${esc(D.title)}</b><span>${esc(fD(D.d0))} – ${esc(fD(D.d1))}</span><span class="nt-n"><b>${n}</b> ${n === 1 ? "Tag" : "Tage"} bis zur Abreise</span></div></div>
  <div class="sec">Die nächsten 3 Schritte</div><div class="list">${next.map(([a, icn, t, s, v]) => `<button type="button" class="cell" data-a="${a}" data-v="${esc(v)}" style="width:100%;text-align:left"><span class="sq">${ic(icn)}</span><span class="sp">${esc(t)}<br><span class="xs muted">${esc(s)}</span></span>${ic("right", "s chev")}</button>`).join("")}</div>
  <button type="button" class="btn p" style="margin-top:14px" data-a="ntgo" data-v="#start">Zur Reise</button>`;
}

/* ---------- Eingaben verdrahten ---------- */
function wire(b) {
  const q = n => b.querySelector(`[name="${n}"]`);
  if (D.step === 1 && D.mode === "book" && !D.bookRead) {
    const f = b.querySelector("[data-ntf]");
    f && f.addEventListener("change", async e => {
      const file = e.target.files[0]; if (!file) return;
      b.querySelector("#ntF").textContent = file.name;
      try { const t = await fileText(file); if (t && !q("nt_txt").value.trim()) q("nt_txt").value = t.slice(0, 20000); if (!t) toast("Aus dieser Datei ließ sich kein Text lesen. Bitte den Text einfügen."); }
      catch (err) { toast("Datei konnte nicht gelesen werden"); }
    });
    return;
  }
  if (D.step === 1) {
    const inp = q("nt_q"), hits = b.querySelector("#ntHits");
    const show = () => {
      const r = D.dest && inp.value === D.dest.name ? [] : findDest(inp.value);
      hits.innerHTML = r.map((x, i) => `<button type="button" class="cell" data-a="ntpick" data-id="${i}" style="width:100%;text-align:left"><span class="sq">${ic(x.name === landName(x.c) ? "globe" : "pin")}</span><span class="sp">${esc(x.name)}<br><span class="xs muted">${esc(landName(x.c))}</span></span></button>`).join("");
      hits.hidden = !r.length; hits._r = r;
    };
    inp.addEventListener("input", () => { D.q = inp.value; if (D.dest && inp.value !== D.dest.name) D.dest = null; show(); });
    show();
    const d0 = q("nt_d0"), d1 = q("nt_d1");
    const upd = () => {
      D.d0 = d0.value; D.d1 = d1.value;
      if (D.d0) d1.min = D.d0;
      if (D.d0 && D.d1 && D.d1 < D.d0) { D.d1 = ""; d1.value = ""; }
      const n = D.d0 && D.d1 ? dd(D.d0, D.d1) : -1;
      b.querySelector("#ntLen").innerHTML = n >= 0 ? esc(`${plural(n + 1, "Tag", "Tage")} · ${plural(n, "Nacht", "Nächte")}`) : "&nbsp;";
      if (D.titleAuto) { autoTitle(); q("nt_title").value = D.title; }
      saveDraft();
    };
    d0.addEventListener("change", () => { upd(); if (D.d0 && !D.d1) setTimeout(() => { const k = d1.previousElementSibling; if (k && k.classList.contains("dpk")) k.click(); }, 250); });
    d1.addEventListener("change", upd);
    q("nt_title").addEventListener("input", e => { D.title = e.target.value; D.titleAuto = !D.title.trim(); });
    b.querySelector(".nt-more").addEventListener("toggle", e => { D.more = e.target.open; });
    q("nt_tz").addEventListener("change", e => { D.tz = e.target.value; const c = landOfTz(D.tz); const z = ZONES.find(x => x[0] === D.tz); if (z) { D.cur = z[2]; D.clock = z[3]; q("nt_cur").value = D.cur; q("nt_clock").value = D.clock; } if (c) D.land = c; const g = landSuggest(D.land, D.tz); if (g) { D.tax = g.tax; q("nt_tax").value = String(g.tax).replace(".", ","); } });
    q("nt_clock").addEventListener("input", e => { D.clock = e.target.value.trim(); });
    q("nt_cur").addEventListener("change", e => { D.cur = e.target.value; });
    q("nt_sos").addEventListener("input", e => { D.sos = e.target.value.trim(); });
    q("nt_tax").addEventListener("input", e => { const v = parseFloat(e.target.value.replace(",", ".")); D.tax = isNaN(v) ? null : Math.max(0, Math.min(40, v)); });
  }
  if (D.step === 3) {
    const s = q("nt_src"); s && s.addEventListener("change", e => { D.src = e.target.value; draw(); });
    PICK.forEach(([k]) => { const c = q("nt_p_" + k); c && c.addEventListener("change", () => { D.pick[k] = c.checked; }); });
    q("nt_chk").addEventListener("change", e => { D.checklist = e.target.checked; });
  }
  if (D.step === 4) {
    const card = b.querySelector(".nt-card");
    if (card && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) card.classList.add("nt-spin");
  }
}

/* ---------- Aktionen ---------- */
A.ntmode = el => { D = fresh(); D.mode = el.dataset.v; go(1); };
A.ntresume = () => { const d = draft(); if (!d) return; D = Object.assign(fresh(), d); if (D.book && D.book.txt) D.book = { txt: D.book.txt, pre: parseBooking(D.book.txt, { year: +(D.d0 || todayISO()).slice(0, 4), cur: D.cur }) }; go(Math.max(1, Math.min(3, d.step))); };
A.ntdrop = () => { dropDraft(); haptic(); draw(); };
A.ntback = () => { if (D.step === 1 && D.mode === "book") { D.bookRead = false; return draw("back"); } go(Math.max(0, D.step - 1), "back"); };
A.ntback0 = () => go(0, "back");
A.ntread = () => {
  const txt = (box().querySelector('[name="nt_txt"]').value || "").trim();
  if (!txt) return toast("Bitte Text einfügen oder eine Datei wählen");
  const pre = parseBooking(txt, { year: new Date().getFullYear(), cur: "EUR" });
  if (!pre.found.length) toast("Nichts erkannt. Bitte Ziel und Datum selbst eintragen.");
  D.book = { txt, pre }; D.bookRead = true;
  // Zeitraum aus der Buchung, Ziel aus dem Flughafen der ersten Strecke
  const s = String(pre.start || "").slice(0, 10), e = String(pre.end || "").slice(0, 10);
  if (/^\d{4}-\d\d-\d\d$/.test(s)) D.d0 = s;
  if (/^\d{4}-\d\d-\d\d$/.test(e) && e >= D.d0) D.d1 = e;
  if (pre.legs && pre.legs.length) {
    const ret = pre.legs[pre.legs.length - 1], home = pre.legs[0].f;
    const out = pre.legs.filter(l => l.to !== home);
    const far = byAirport((out[out.length - 1] || pre.legs[0]).to);
    if (far) setDest(far);
    if (ret.to === home && /^\d{4}-\d\d-\d\d/.test(ret.dep || "")) D.d1 = ret.dep.slice(0, 10);
  }
  autoTitle(); haptic(); draw();
};
A.ntpick = (el, i) => { const r = box().querySelector("#ntHits")._r || []; const x = r[+i]; if (!x) return; setDest(x); haptic(); draw(); if (!D.d0) setTimeout(() => { const k = box() && box().querySelector('[name="nt_d0"]'); const btn = k && k.previousElementSibling; if (btn && btn.classList.contains("dpk")) btn.click(); }, 300); };
A.ntnext1 = () => {
  if (!D.land && !D.tz) { toast("Bitte ein Ziel wählen"); return; }
  if (!D.d0 || !D.d1) { toast("Bitte Datum von und bis wählen"); return; }
  if (D.d1 < D.d0) { toast("Das Ende liegt vor dem Anfang"); return; }
  if (!D.title.trim()) { autoTitle(); if (!D.title) { toast("Bitte einen Namen eingeben"); return; } }
  if (!D.tz) D.tz = (landSuggest(D.land) || {}).tz || "Europe/Vienna";
  go(2);
};
A.ntwho = (el, uid) => { D.with = D.with.includes(uid) ? D.with.filter(u => u !== uid) : D.with.concat(uid); el.classList.toggle("on"); el.setAttribute("aria-pressed", D.with.includes(uid)); haptic(); saveDraft(); };
A.ntnext2 = () => go(3);
A.ntkind = el => { const k = el.dataset.v; D.kinds = D.kinds.includes(k) ? D.kinds.filter(x => x !== k) : D.kinds.concat(k); haptic(); draw(); };
A.ntcol = el => { D.color = NT_COLORS.includes(el.dataset.v) ? el.dataset.v : NT_COLORS[0]; haptic(); draw(); };
A.ntico = el => { D.icon = NT_ICONS.includes(el.dataset.v) ? el.dataset.v : "plane"; haptic(); draw(); };
A.ntmake = async () => {
  if (D.busy) return;
  if (S.mode === "cloud" && !navigator.onLine) return toast("Für eine neue Reise braucht es Internet");
  const sos = D.sos, g = landSuggest(D.land, D.tz) || {};
  const o = { title: D.title.trim().slice(0, 60), d0: D.d0, d1: D.d1, awayTz: D.tz, awayLabel: (D.clock || g.clock || "Reiseziel").slice(0, 24), cur: D.cur, land: D.land, tax: D.tax, sos, color: D.color, icon: D.icon };
  const tpl = D.mode === "copy" && D.src ? { src: D.src, pick: Object.assign({}, D.pick) } : D.kinds.length ? { packItems: mixPack(D.kinds), kinds: D.kinds.slice() } : null;
  const tasks = D.checklist ? startTasks(D.land, D.kinds) : [];
  D.busy = true;
  const btn = box().querySelector('[data-a="ntmake"]'); if (btn) btn.disabled = true;
  try {
    const id = await createTrip(o, D.with.slice(), tpl, tasks);
    D.id = id; D.busy = false; markSeen(id);
    D.madeTasks = tasks.length + (tpl && tpl.src && D.pick.task ? allIn(tripScope(D.src), "task").length : 0);
    D.madePack = allIn(tripScope(id), "pack").length;
    dropDraft(); D.step = 4; draw(); celebrate();
  } catch (e) {
    D.busy = false; if (btn) btn.disabled = false;
    const m = String(e && e.message || e);
    toast(/Verwalter/.test(m) ? "Neue Reisen gehen für dich nach dem nächsten Datenbank-Update" : "Anlegen fehlgeschlagen: " + m);
  }
};
A.ntgo = el => {
  const v = el.dataset.v, id = D && D.id, pre = D && D.book && D.book.pre;
  if (!id) return;
  closeSheet(true); D = null;
  H.open(id);
  if (v === "book") setTimeout(() => { if (typeof TV.bookSheet === "function") TV.bookSheet(null, pre); else location.hash = "#reise"; }, 450);
  else if (v && v !== "#start") setTimeout(() => { location.hash = v; }, 350);
};


/* ---------- Teil C1–C4: Reisen-Übersicht (Einladungskarte, Farbe, selbst anordnen, Erinnerungen) ---------- */
/** C2: Farbe und Symbol einer Reise. Nur Werte aus der Auswahl, sonst Standard (kein freies CSS aus den Daten). */
export function lookOf(c) {
  const col = NT_COLORS.includes(c && c.color) ? c.color : "", icn = NT_ICONS.includes(c && c.icon) ? c.icon : "plane";
  return { icn, col, bg: col ? ` style="background:linear-gradient(160deg,${col},color-mix(in srgb,${col} 62%,#000));color:#fff"` : "" };
}
/** C3: eigene Reihenfolge der bevorstehenden Reisen (je Konto, wird mit abgeglichen). Unbekannte kommen nach Datum dahinter. */
const ordIds = () => { const o = cfgIn(userScope(), "tord").ids; return Array.isArray(o) ? o : []; };
export function orderTrips(now) {
  const o = ordIds(); if (!o.length) return now;
  const pos = id => { const i = o.indexOf(id); return i < 0 ? 1e6 : i; };
  return now.slice().sort((a, b) => pos(a.id) - pos(b.id));
}
const saveOrd = ids => addIn(userScope(), "cfg", { ids }, "cfg_tord");
export const NTV = { arr: false, now: [] };
export function arrangeLink(n) { return n > 1 ? `<button type="button" class="lnk nt-arrl" data-a="ntarr">${NTV.arr ? "Fertig" : "Anordnen"}</button>` : ""; }
/** Anordnen-Modus: Liste mit Pfeilen (gut zu treffen, auch ohne Ziehen) */
export function arrangeHtml(now) {
  css(); NTV.now = now.map(x => x.id);
  return `<div class="sec nt-sech">Reihenfolge${arrangeLink(now.length)}</div><div class="list nt-arr">${now.map((x, i) => { const L = lookOf(x.c); return `<div class="cell plain"><span class="sq" style="--c:${L.col || "var(--acc)"}">${ic(L.icn)}</span><span class="sp">${esc(x.title || "Neue Reise")}<br><span class="xs muted">${esc(x.d0 ? fD(x.d0) : "")}</span></span><button type="button" class="gbtn ic" data-a="ntup" data-id="${esc(x.id)}" aria-label="${esc(x.title)} nach oben"${i ? "" : " disabled"}>${ic("left", "nt-up")}</button><button type="button" class="gbtn ic" data-a="ntdn" data-id="${esc(x.id)}" aria-label="${esc(x.title)} nach unten"${i < now.length - 1 ? "" : " disabled"}>${ic("left", "nt-dn")}</button></div>`; }).join("")}</div>
  <p class="xs muted" style="margin:8px 4px 0">Die oberste Reise erscheint als große Karte. Gilt nur für dich.</p>
  <button type="button" class="btn t" style="margin-top:10px" data-a="ntordreset">Wieder nach Datum</button>`;
}
const move = (id, d) => { const a = NTV.now.slice(), i = a.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; saveOrd(a); haptic(); };
A.ntarr = () => { NTV.arr = !NTV.arr; haptic(); };
A.ntup = (el, id) => move(id, -1);
A.ntdn = (el, id) => move(id, 1);
A.ntordreset = () => { saveOrd([]); NTV.arr = false; haptic(); toast("Wieder nach Datum sortiert"); };
/** C1: leere Einladungskarte am Ende des Stapels */
export function inviteCard() { css(); return `<button type="button" class="nt-inv" data-a="tnew"><span class="nt-invp">${ic("plus")}</span><b>Wohin geht's als Nächstes?</b><span>Neue Reise anlegen</span></button>`; }
/** C4: vergangene Reisen als „Erinnerungen“, eingeklappt, je Reise Jahr, Tage und Land */
export function memories(list, past) {
  css();
  if (!past.length) return list.length ? `<div class="sec">Erinnerungen</div><div class="card pastE">${ic("globe")}<p>Abgeschlossene Reisen erscheinen hier als Erinnerungen, mit Jahr, Tagen und Land.</p></div>` : "";
  return `<details class="nt-mem"><summary><span class="sec">Erinnerungen</span><span class="nt-memn">${past.length}</span>${ic("down", "s nt-memc")}</summary><div class="list">${past.map(x => { const L = lookOf(x.c), n = dd(x.d0, x.d1) + 1; return `<button class="cell" data-a="topen" data-id="${esc(x.id)}" data-lp="trip" style="width:100%;text-align:left"><span class="sq" style="--c:${L.col || "var(--acc)"}">${ic(L.icn)}</span><span class="sp">${esc(x.title)}<br><span class="xs muted">${esc([x.d0.slice(0, 4), plural(n, "Tag", "Tage"), x.c.land ? landName(x.c.land) : ""].filter(Boolean).join(" · "))}</span></span>${ic("right", "s chev")}</button>`; }).join("")}</div></details>`;
}


/* ---------- Teil C5–C8: Startseite (Einrichten-Ring, Begrüßung, Reisewechsel, Countdown) ---------- */
/** C5: Einrichten bis 100 %: Mitreisende, Buchungen, Länder-Infos, Packliste. Verschwindet, wenn alles da ist. */
export function setupSteps() {
  return [
    ["people", "Mitreisende", PERS().length > 1, "#einstellungen"],
    ["ticket", "Erste Buchung", books().length > 0, "#reise"],
    ["globe", "Länder-Infos", lands().length > 0, "#infos"],
    ["suitcase", "Packliste", packs().length > 0, "#packliste"]
  ];
}
export function setupCard() {
  css();
  const st = setupSteps(), n = st.filter(x => x[2]).length, pc = Math.round(n / st.length * 100);
  if (n === st.length) return "";
  const R = 26, C = 2 * Math.PI * R;
  return `<div class="card nt-setup"><div class="row" style="gap:14px"><svg class="nt-ring" viewBox="0 0 64 64" role="img" aria-label="Eingerichtet ${pc} %"><circle cx="32" cy="32" r="${R}" class="bg"/><circle cx="32" cy="32" r="${R}" class="rg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C * (1 - n / st.length)).toFixed(1)}"/><text x="32" y="37" text-anchor="middle">${pc}%</text></svg><span class="sp"><b>Reise einrichten</b><br><span class="sm muted">${plural(st.length - n, "Schritt fehlt", "Schritte fehlen")} noch</span></span></div>
  <div class="list nt-steps">${st.map(([icn, l, done, href]) => done ? `<div class="cell plain on"><span class="nt-ck">${ic("check", "s")}</span><span class="sp">${esc(l)}</span></div>` : `<a class="cell" href="${href}" style="color:inherit"><span class="sq">${ic(icn)}</span><span class="sp">${esc(l)}</span>${ic("right", "s chev")}</a>`).join("")}</div></div>`;
}
/** C6: Begrüßung einmal pro Reise, wenn jemand anderes dich hinzugefügt hat. Reisen beim ersten Start gelten als bekannt. */
const seenTrips = () => {
  let v = dev.get("ntseen", null);
  if (!v && (S.mode !== "cloud" || S.statusAt)) { v = S.trips.map(t => t.id); dev.set("ntseen", v); }
  return v;
};
export function welcomeCard() {
  css();
  const t = S.trips.find(x => tripScope(x.id) === S.scope), v = seenTrips();
  if (!t || !v || v.includes(t.id) || t.mine) return "";
  const c = trip(), L = lookOf(c), others = (t.people || []).filter(p => p.uid !== S.uid).map(p => p.name || p.person).filter(Boolean);
  return `<div class="nt-hi"${L.bg}><span class="nt-pi">${ic(L.icn)}</span><span class="nt-k">Du bist dabei</span><b>${esc(c.title || "Neue Reise")}</b><span>${others.length ? "mit " + esc(others.join(", ")) : ""}${c.d0 ? (others.length ? " · " : "") + "ab " + esc(fD(c.d0)) : ""}</span><button type="button" class="btn" data-a="nthi" data-id="${esc(t.id)}">Los geht's</button></div>`;
}
A.nthi = (el, id) => { const v = seenTrips() || []; if (!v.includes(id)) dev.set("ntseen", v.concat(id)); haptic(); celebrate(); };
/** Selbst angelegte Reisen gelten sofort als bekannt */
export function markSeen(id) { const v = seenTrips(); if (v && !v.includes(id)) dev.set("ntseen", v.concat(id)); }
/** C8: Countdown-Meilensteine 100, 30, 7 Tage: einmal feiern, Karte bleibt für diesen Tag */
const MS = [100, 30, 7];
export function milestoneCard() {
  css();
  const c = trip(), t = S.trips.find(x => tripScope(x.id) === S.scope); if (!t || !c.d0) return "";
  const n = dd(todayISO(), c.d0); if (n <= 0) return "";
  const m = MS.filter(x => n <= x).pop(); if (!m) return "";
  const k = "ms." + t.id + "." + m, seen = dev.get(k, "");
  if (seen && seen !== todayISO()) return "";
  if (!seen) { dev.set(k, todayISO()); setTimeout(() => celebrate(), 500); }
  return `<div class="card nt-ms"><span class="nt-msn">${n}</span><span class="sp"><b>${n === 1 ? "Morgen geht's los!" : `Nur noch ${n} Tage!`}</b><br><span class="sm muted">${m === 7 ? "Die letzte Woche vor der Abreise" : m === 30 ? "Ein Monat bis zur Abreise" : "Der Countdown läuft"}</span></span></div>`;
}
/** C7: Reisenamen auf Start antippen → kleine Liste aller Reisen */
export function startAfter(el) {
  const h = el && el.querySelector("h1.lt"); const list = S.trips.filter(t => !t.deleted);
  if (!h || list.length < 2 || h.dataset.a) return;
  h.dataset.a = "ntswitch"; h.setAttribute("role", "button"); h.setAttribute("tabindex", "0"); h.setAttribute("aria-label", h.textContent + ", Reise wechseln");
  h.classList.add("nt-sw"); h.insertAdjacentHTML("beforeend", ic("down", "s nt-swc"));
}
A.ntswitch = async () => {
  const L = S.trips.filter(t => !t.deleted).map(tripInfo).filter(x => !x.loading);
  const cur = S.trips.find(x => tripScope(x.id) === S.scope);
  const v = await actionSheet("Reise wechseln", L.map(x => ({ label: (cur && x.id === cur.id ? "✓ " : "") + x.title, value: x.id })).concat([{ label: "Alle Reisen", value: "*" }]));
  if (!v || (cur && v === cur.id)) return;
  if (v === "*") return H.home();
  H.open(v);
};

/* ---------- Aussehen (nur in dieser Datei, damit app.css unberührt bleibt) ---------- */
function css() {
  if (document.getElementById("nt-css")) return;
  const s = document.createElement("style"); s.id = "nt-css";
  s.textContent = `
.nt{min-height:320px}
.nt-in{animation:ntIn .32s var(--ease) both}.nt-back{animation:ntBack .32s var(--ease) both}
@keyframes ntIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
@keyframes ntBack{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
.nt-lead{font-size:22px;font-weight:700;letter-spacing:-.3px;margin:4px 4px 14px}
.nt-dots{display:flex;gap:6px;justify-content:center;margin:0 0 10px}
.nt-dots i{width:8px;height:8px;border-radius:4px;background:var(--fill);transition:width .25s var(--ease),background .25s}
.nt-dots i.on{width:22px;background:var(--acc)}.nt-dots i.ok{background:color-mix(in srgb,var(--acc) 55%,transparent)}
.nt-tiles{display:grid;gap:10px}
.nt-tile{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:14px;align-items:center;text-align:left;background:var(--card);border-radius:var(--rad-s,16px);padding:16px;min-height:72px;color:inherit;transition:transform .18s var(--ease)}
.nt-tile .sq{grid-row:1/3;width:40px;height:40px;border-radius:11px}
.nt-tile b{font-size:17px}.nt-tile span:last-child{font-size:13px;color:var(--mut)}
.nt-tile:active{transform:scale(.97)}.nt-tile[disabled]{opacity:.45}
.nt-draft{margin-bottom:14px}
.nt-hits{margin-top:6px}.nt-hits[hidden]{display:none}
.nt-set{margin:8px 4px 0;display:flex;align-items:center;gap:6px}.nt-set .ico{color:var(--acc)}
.nt-len{margin:6px 4px 0;min-height:20px}
.nt-more{margin-top:14px}.nt-more summary{cursor:pointer;color:var(--acc);font-weight:600;font-size:15px;padding:10px 4px;min-height:44px;list-style:none}
.nt-more summary::-webkit-details-marker{display:none}
.nt-foot{display:grid;grid-template-columns:1fr 1.6fr;gap:10px;margin-top:20px;position:sticky;bottom:0;padding:10px 0 4px;background:linear-gradient(transparent,var(--sheet) 30%)}
.nt-foot .btn{margin:0}
.nt-ppl{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:10px}
.nt-pp{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 4px;border-radius:16px;color:inherit;min-height:44px;font-size:14px;font-weight:550}
.nt-pp .av{width:56px;height:56px;font-size:22px;display:grid;place-items:center;border-radius:50%;background:var(--fill);transition:transform .2s var(--ease),background .2s,box-shadow .2s}
.nt-pp.on .av{background:var(--acc);color:var(--onacc);box-shadow:0 0 0 3px var(--sheet),0 0 0 5px var(--acc)}
.nt-pp:active .av{transform:scale(.92)}
.nt-pick{background:var(--fill)}.nt-pick .cell{background:none}
.nt-pick input[type=checkbox]{width:22px;height:22px;accent-color:var(--acc);flex:none}
.nt-look{display:grid;gap:12px}
.nt-prev,.nt-card{--c:#2F7D57;position:relative;border-radius:var(--rad,24px);padding:18px;color:#fff;background:linear-gradient(145deg,var(--c),color-mix(in srgb,var(--c) 70%,#000));display:flex;flex-direction:column;gap:2px;overflow:hidden}
.nt-prev b{font-size:20px}.nt-prev span{font-size:13px;opacity:.85}
.nt-pi{position:absolute;right:16px;top:16px;opacity:.9}.nt-pi .ico{width:26px;height:26px}
.nt-cols,.nt-ics{display:flex;flex-wrap:wrap;gap:8px}
.nt-col{width:44px;height:44px;border-radius:50%;background:var(--c);transition:transform .18s var(--ease),box-shadow .2s}
.nt-col.on{box-shadow:0 0 0 3px var(--sheet),0 0 0 5px var(--c)}
.nt-ic{width:44px;height:44px;border-radius:12px;background:var(--fill);display:grid;place-items:center;color:inherit;transition:transform .18s var(--ease)}
.nt-ic.on{background:var(--acc);color:var(--onacc)}
.nt-col:active,.nt-ic:active{transform:scale(.9)}
.nt-flip{perspective:900px;margin:6px 0 4px}
.nt-card{min-height:170px;justify-content:flex-end}
.nt-card .nt-k{font-size:13px;font-weight:600;opacity:.85;text-transform:uppercase;letter-spacing:.5px}
.nt-card>b{font-size:26px;letter-spacing:-.4px}.nt-card>span{opacity:.9}
.nt-card .nt-n{margin-top:10px;font-size:14px}.nt-card .nt-n b{font-size:20px}
.nt-spin{animation:ntSpin .9s cubic-bezier(.2,1.1,.3,1) both}
@keyframes ntSpin{from{transform:rotateY(-180deg) scale(.85);opacity:.2}60%{opacity:1}to{transform:none}}
.nt-inv{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;min-height:120px;margin:0 0 12px;border-radius:var(--rad,24px);border:2px dashed var(--faint);color:var(--mut);text-align:center;transition:transform .18s var(--ease),border-color .2s}
.nt-inv b{font-size:17px;color:var(--ink)}.nt-inv span:last-child{font-size:14px}
.nt-invp{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--fill);color:var(--acc);margin-bottom:4px}
.nt-inv:active{transform:scale(.97);border-color:var(--acc)}
.nt-sech{display:flex;align-items:center;justify-content:space-between}
.sec .nt-arrl,.nt-arrl{font-size:15px;font-weight:600;color:var(--acc);text-transform:none;letter-spacing:0;min-height:44px;padding:0 4px}
.nt-arr .sq{background:var(--c)}.nt-arr .gbtn{width:44px;height:44px}
.nt-arr .gbtn[disabled]{opacity:.3}
.nt-up{transform:rotate(90deg)}.nt-dn{transform:rotate(-90deg)}
.nt-mem{margin-top:4px}
.nt-mem summary{display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none;min-height:44px}
.nt-mem summary::-webkit-details-marker{display:none}
.nt-mem summary .sec{margin:0;flex:1}
.nt-memn{font-size:13px;font-weight:650;padding:2px 9px;border-radius:10px;background:var(--fill);color:var(--mut)}
.nt-memc{color:var(--faint);transition:transform .25s var(--ease)}.nt-mem[open] .nt-memc{transform:rotate(180deg)}
.nt-mem .sq{background:var(--c)}
:root:not(.schlicht) .nt-mem .sq,:root:not(.schlicht) .nt-arr .sq{background:var(--c);color:#fff}
@media (prefers-reduced-motion:reduce){.nt-memc,.nt-inv{transition:none}}
.nt-setup .nt-ring{width:64px;height:64px;flex:none}
.nt-ring circle{fill:none;stroke-width:7}.nt-ring .bg{stroke:var(--fill)}.nt-ring .rg{stroke:var(--acc);stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%;transition:stroke-dashoffset .9s var(--ease)}
.nt-ring text{font-size:15px;font-weight:700;fill:var(--ink)}
.nt-steps{margin-top:12px;background:var(--fill)}.nt-steps .cell{background:none}
.nt-steps .on{color:var(--mut)}.nt-ck{width:29px;height:29px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--acc) 25%,transparent);color:var(--acc);flex:none}
.nt-hi{position:relative;display:flex;flex-direction:column;gap:2px;padding:18px;margin-bottom:12px;border-radius:var(--rad,24px);color:#fff;background:linear-gradient(160deg,#2E8B57,#1B5E3B);animation:ntIn .5s var(--ease) both}
.nt-hi .nt-k{font-size:13px;font-weight:650;letter-spacing:.6px;text-transform:uppercase;opacity:.9}
.nt-hi b{font-size:24px}.nt-hi>span:not(.nt-pi):not(.nt-k){opacity:.9;font-size:15px}
.nt-hi .btn{margin-top:12px;background:rgba(255,255,255,.22);color:#fff}
.nt-ms{display:flex;align-items:center;gap:14px}
.nt-msn{min-width:56px;height:56px;padding:0 8px;border-radius:16px;display:grid;place-items:center;background:var(--acc);color:var(--onacc);font-size:24px;font-weight:700;font-variant-numeric:tabular-nums}
.nt-sw{cursor:pointer;display:flex;align-items:center;gap:6px}.nt-swc{color:var(--faint);flex:none}
@media (prefers-reduced-motion:reduce){.nt-hi{animation:none}.nt-ring .rg{transition:none}}
@media (prefers-reduced-motion:reduce){.nt-in,.nt-back,.nt-spin{animation:none}.nt-dots i,.nt-pp .av{transition:none}}`;
  document.head.appendChild(s);
}
