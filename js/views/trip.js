/* Reise: Zeitstrahl, Liste, Karte; Buchungen als Wallet-Tickets */
import { esc, ic, fD, fDs, fT, wd, dd, nf, eur2, cad2, money as fmt, parseAmt, todayISO, tzTime, wmo, BT, BTO, CARPH, haptic, FX, isFx, curSym, tzOffsetH, btc, plural } from "../core.js";
import { get, patch, add, remove, restore, cfg, S, FIRST, tripScope, addFile, fileBlob, tempLink } from "../store.js";
import { trip, NAME, ME, PERS, persWith, gp, books, days, nights, openNights, rangeText, ranges, dayEvents, exps, expE, bookE, rate, places, isStay, STAY_F, stornoLight, depAmt, restAmt } from "../model.js";
import { A, UI, head, seg, filesBlock, saveUI, safeBlob } from "./common.js";
import { sheet, fv, toast, confirmDel, contextMenu, closeSheet, viewImage } from "../ui.js";
import { bookEvents, toCalendar, shareFile, parseBooking, fileText } from "../export.js";
import { geocode, loadLeaflet, loadMapLibre } from "../live.js";
import { expSheet } from "./money.js";
import { go } from "../nav.js";
import { cmtBlock, histBlock } from "./social.js";

const AIRPORTS = { YYC: [51.1315, -114.0106, "Flughafen Calgary (YYC)"], YEG: [53.3097, -113.58, "Flughafen Edmonton (YEG)"], YVR: [49.1947, -123.1792, "Flughafen Vancouver (YVR)"] };
const TZK = [["+02:00", "Mitteleuropa (Sommerzeit)"], ["-06:00", "Calgary (Alberta)"], ["-07:00", "Vancouver (BC)"]];
const offStr = h => (h < 0 ? "-" : "+") + String(Math.floor(Math.abs(h))).padStart(2, "0") + ":" + (Math.abs(h) % 1 ? "30" : "00");
/** Zeitzonen zur Auswahl: Kanada wie bisher, sonst Zuhause und Reiseziel der Reise */
function tzList(cur) {
  const t = trip();
  let L = S.scope === tripScope(FIRST) ? TZK.slice() : [[offStr(tzOffsetH(t.awayTz, t.d0)), t.awayLabel], [offStr(tzOffsetH(t.homeTz, t.d0)), t.homeLabel]];
  L = L.filter((x, i) => L.findIndex(y => y[0] === x[0]) === i);
  if (cur && !L.some(x => x[0] === cur)) L.push([cur, "UTC " + cur]);
  return L;
}
const awayOff = d => offStr(tzOffsetH(trip().awayTz, d || trip().d0));
const offOf = s => { const m = String(s || "").match(/([+-]\d\d:\d\d)$/); return m ? m[1] : awayOff(); };
const mapsUrl = b => b.addr ? "https://maps.apple.com/?q=" + encodeURIComponent(b.addr) : b.lat != null ? `https://maps.apple.com/?ll=${b.lat},${b.lng}&q=${encodeURIComponent(b.t)}` : "";
const nightsOf = b => b.ty === "Hotel" && b.start && b.end ? dd(b.start, b.end) : 0;
const payPill = b => { const st = b.pay === "bezahlt" ? "ok" : b.pay === "Anzahlung" ? "w" : "r"; return `<span class="pill ${st}">${esc(b.pay || "offen")}${b.vorOrt && b.pay !== "bezahlt" ? " · vor Ort" : ""}</span>`; };

/* ---------- Wallet-Ticket ---------- */
export function ticket(b, link = true) {
  const c = btc(b.ty);
  const tag = link ? `a href="#buchung/${esc(b.id)}"` : "div";
  const close = link ? "a" : "div";
  if (b.ph) return `<${tag} class="ticket ph" style="--c:${c};color:inherit"><div class="tk-mini"><span class="badge" style="background:color-mix(in srgb,var(--warn) 25%,transparent);color:var(--warn)">${ic(BT[b.ty].icon)}</span><div class="sp"><div class="warn sm" style="font-weight:700">${esc(b.ty)} · noch nicht gebucht</div><div style="font-weight:650">${esc(b.t)}</div>${b.start ? `<div class="sm muted">${fD(b.start)}${b.end ? " – " + fD(b.end) : ""}</div>` : ""}</div>${ic("right", "s faint")}</div></${close}>`;
  let inner = "";
  if (b.ty === "Flug" && b.legs && b.legs.length) {
    const a = b.legs[0], z = b.legs[b.legs.length - 1];
    inner = `<div class="tk-r"><div><b>${esc(a.f)}</b><small>${fT(a.dep)} · ${fDs(a.dep)}</small></div><div class="mid"><i></i>${ic("plane")}<i></i></div><div style="text-align:right"><b>${esc(z.to)}</b><small>${fT(z.arr)} · ${fDs(z.arr)}</small></div></div>
    <div class="perf"><i></i></div><div class="tk-g"><div><span>Flüge</span><b>${b.legs.map(l => esc(l.nr)).join(" · ")}</b></div><div><span>Buchung</span><b>${esc(b.nr || "–")}</b></div>${b.legs.length > 1 ? `<div><span>Umstieg</span><b>${esc(b.legs.slice(0, -1).map(l => l.to).join(", "))}</b></div>` : ""}<div><span>Status</span><b>${payPill(b)}</b></div></div>`;
  } else {
    const n = nightsOf(b);
    const l1 = b.ty === "Mietwagen" ? "Abholung" : b.ty === "Hotel" ? "Check-in" : "Beginn", l2 = b.ty === "Mietwagen" ? "Rückgabe" : b.ty === "Hotel" ? "Check-out" : "Ende";
    inner = `<div class="tk-t">${esc(b.t)}</div>${b.place ? `<p class="sm muted" style="padding:2px 16px 0">${esc(b.place)}${n ? " · " + n + (n === 1 ? " Nacht" : " Nächte") : ""}</p>` : ""}<div class="perf" style="margin-top:10px"><i></i></div>
    <div class="tk-g">${b.start ? `<div><span>${l1}</span><b>${wd(b.start)} ${fDs(b.start)}</b><br><span style="text-transform:none;font-size:14px;letter-spacing:0">${fT(b.start)} Uhr</span></div>` : ""}${b.end ? `<div><span>${l2}</span><b>${wd(b.end)} ${fDs(b.end)}</b><br><span style="text-transform:none;font-size:14px;letter-spacing:0">${fT(b.end)} Uhr</span></div>` : ""}<div><span>Nummer</span><b>${esc(b.nr || "–")}</b></div><div><span>Status</span><b>${payPill(b)}</b></div></div>`;
  }
  const st = stornoLight(b), hero = tkHero(b);
  return `<${tag} class="ticket${hero ? " hh" : ""}" style="--c:${c};color:inherit">${hero}<div class="tk-h"><span class="row" style="gap:6px">${ic(BT[b.ty].icon, "s")}${esc(b.ty)}</span><span>${b.price ? fmt(b.price, b.cur, 0) : ""}</span></div>${inner}${st ? `<div class="tk-st ${st.c}"><i></i>${esc(st.t)}</div>` : ""}</${close}>`;
}

/* ---------- D8: Foto oder Kartenausschnitt oben im Ticket (Unterkunft, Mietwagen) ----------
   Foto = erstes Bild in den Dateien der Buchung (lädt hydrateThumbs, auch offline aus dem Speicher).
   Sonst Kartenausschnitt aus OpenStreetMap-Kacheln (wie die Karte), ohne Netz bleibt der Verlauf mit Nadel. */
const HERO_TY = { Hotel: 1, Mietwagen: 1 };
export const heroImg = b => (b.files || []).find(f => /^image\//.test(f.type || "") && !f.bp);
export function tileStrip(lat, lng, z = 14, H = 120, HW = 230) {
  const n = 2 ** z, px = (lng + 180) / 360 * n * 256, r = lat * Math.PI / 180;
  const py = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n * 256;
  let im = "";
  for (let tx = Math.floor((px - HW) / 256); tx <= Math.floor((px + HW) / 256); tx++)
    for (let ty = Math.floor((py - H / 2) / 256); ty <= Math.floor((py + H / 2) / 256); ty++)
      if (ty >= 0 && ty < n) im += `<img alt="" loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin" src="https://tile.openstreetmap.org/${z}/${((tx % n) + n) % n}/${ty}.png" style="left:${Math.round(tx * 256 - px)}px;top:${Math.round(ty * 256 - py)}px">`;
  return im;
}
/* Kachel ohne Netz: ausblenden, dann bleibt der Verlauf mit Nadel (CSP erlaubt kein onerror im HTML) */
document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains("tk-tiles")) t.style.visibility = "hidden"; }, true);
function tkHero(b) {
  if (b.ph || !HERO_TY[b.ty]) return "";
  const f = heroImg(b), ll = b.lat != null && b.lat !== "" && isFinite(+b.lat) && isFinite(+b.lng);
  if (!f && !ll) return "";
  const map = ll ? `<div class="tk-map" aria-hidden="true" data-ll="${+b.lat},${+b.lng}"><div class="tk-tiles">${tileStrip(+b.lat, +b.lng)}</div><span class="tk-pin">${ic(BT[b.ty].icon, "s")}</span></div>` : "";
  return `<div class="tk-hero${f ? " ph" : ""}">${map}${f ? `<span class="fi tk-ph" data-fp="${esc(f.path)}" data-ft="${esc(f.type)}"></span>` : ""}</div>`;
}

/* 2.5.3: Kartenausschnitt im Ticket aus der neuen Karte (OpenFreeMap). Eine unsichtbare Karte macht nacheinander
   Bilder je Ort; bis dahin (und ohne Netz/WebGL) bleiben die OSM-Kacheln. Bilder nur im Speicher dieser Sitzung. */
const SNAP = new Map(); let snapQ = Promise.resolve(), snapM = null;
async function snapOne(lng, lat) {
  const ml = await loadMapLibre();
  if (!snapM) {
    const d = document.createElement("div"); d.style.cssText = "position:fixed;left:-10000px;top:0;width:460px;height:150px;pointer-events:none"; d.setAttribute("aria-hidden", "true"); document.body.appendChild(d);
    const m = new ml.Map({ container: d, style: "https://tiles.openfreemap.org/styles/positron", center: [lng, lat], zoom: 13, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: 2, canvasContextAttributes: { preserveDrawingBuffer: true } });
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error("Zeit")), 15000); m.once("load", () => { clearTimeout(t); ok(); }); m.once("error", e => { clearTimeout(t); no(e.error || e); }); });
    snapM = m;
  }
  snapM.jumpTo({ center: [lng, lat], zoom: 13 });
  await new Promise(ok => { const t = setTimeout(ok, 8000); snapM.once("idle", () => { clearTimeout(t); ok(); }); });
  return snapM.getCanvas().toDataURL("image/jpeg", .82);
}
export function hydrateMaps(root) {
  if (!navigator.onLine) return;
  root.querySelectorAll(".tk-map[data-ll]:not([data-snap])").forEach(el => {
    el.dataset.snap = "1";
    const k = el.dataset.ll, [lat, lng] = k.split(",").map(Number);
    const put = u => { if (!u || !el.isConnected) return; const im = document.createElement("img"); im.className = "tk-snap"; im.alt = ""; im.src = u; const t = el.querySelector(".tk-tiles"); if (t) t.remove(); el.prepend(im); };
    if (SNAP.has(k)) return put(SNAP.get(k));
    snapQ = snapQ.then(() => snapOne(lng, lat)).then(u => { SNAP.set(k, u); put(u); }).catch(e => { console.warn("Kartenbild", e); });
  });
}

/* ---------- F8: Bordkarten griffbereit ----------
   Bordkarte = Datei an einer Flugbuchung, die als Bordkarte hochgeladen wurde (bp), eine Wallet-Datei (.pkpass)
   oder deren Name nach Bordkarte klingt. Am Abflugtag zeigt der Zeitstrahl sie direkt; bpToday() ist für den Start. */
const isPk = f => /pkpass/i.test((f.type || "") + " " + (f.name || ""));
export const isBP = f => !!f && (f.bp || isPk(f) || /bord|boarding/i.test(f.name || ""));
/** Bordkarten einer Flugbuchung für einen Tag: [{ b, f, leg }] */
export function bpOfDay(d, list = books()) {
  const out = [];
  list.forEach(b => {
    if (b.ty !== "Flug" || b.ph) return;
    const legs = (b.legs || []).filter(l => (l.dep || "").slice(0, 10) === d);
    if (!legs.length) return;
    (b.files || []).filter(isBP).forEach((f, i) => out.push({ b, f, leg: legs[Math.min(i, legs.length - 1)] }));
  });
  return out;
}
/** Wallet-Karte einer Bordkarte (Bild groß zum Scannen, Knopf „In Wallet“ bei .pkpass) */
export function bpCard(b, f, leg) {
  const l = leg || (b.legs || [])[0] || {}, img = /^image\//.test(f.type || "");
  return `<div class="bpc" style="--pc:${btc("Flug")}"><div class="bpc-h"><span class="row" style="gap:6px">${ic("plane", "s")}Bordkarte</span><span>${esc(l.nr || b.nr || "")}</span></div>
  <div class="bpc-r"><div><b>${esc(l.f || "")}</b><small>${l.dep ? fT(l.dep) + " · " + fDs(l.dep) : ""}</small></div><div class="mid"><i></i>${ic("plane")}<i></i></div><div style="text-align:right"><b>${esc(l.to || "")}</b><small>${l.arr ? fT(l.arr) + " · " + fDs(l.arr) : ""}</small></div></div>
  ${img ? `<div class="files bpc-img"><span class="fi" data-fp="${esc(f.path)}" data-ft="${esc(f.type)}"></span></div>` : ""}
  <div class="bpc-a">${isPk(f) ? `<button class="wbtn" data-a="wallet" data-id="${esc(b.id)}" data-fid="${esc(f.id)}">${ic("wallet")}In Wallet</button>` : ""}<button class="gbtn" data-a="bpopen" data-id="${esc(b.id)}" data-fid="${esc(f.id)}">${ic(img ? "eye" : "doc", "s")}${img ? "Groß zeigen" : "Öffnen"}</button></div></div>`;
}
/** Für den Start-Bildschirm: Bordkarten von heute als fertige Karten ("" wenn keine) */
export function bpToday(d = todayISO()) { return bpOfDay(d).map(x => bpCard(x.b, x.f, x.leg)).join(""); }
const fileOf = (id, fid) => { const x = get(id); return x && (x.files || []).find(q => q.id === fid); };
A.bpopen = async el => {
  const f = fileOf(el.dataset.id, el.dataset.fid); if (!f) return;
  const b = await fileBlob(f);
  if (!b) return toast("Datei ist offline nicht verfügbar");
  if (/^image\//.test(f.type)) return viewImage(URL.createObjectURL(b), f.name, () => shareFile(f.name, b, f.type));
  if (isPk(f)) return A.wallet(el);
  const sb = safeBlob(b, f); if (!sb) return shareFile(f.name, b, "application/octet-stream");
  const u = URL.createObjectURL(sb); if (!window.open(u, "_blank")) shareFile(f.name, b, f.type || b.type);
};
/* Wallet: iOS fügt eine .pkpass-Datei hinzu, wenn sie mit dem richtigen Typ geöffnet wird. Online über einen kurzen
   Link aus dem Speicher (zuverlässig auch in der App vom Home-Bildschirm), sonst direkt aus dem Gerät. */
A.wallet = async el => {
  const f = fileOf(el.dataset.id, el.dataset.fid); if (!f) return;
  const b0 = await fileBlob(f);
  if (!b0) return toast("Datei ist offline nicht verfügbar");
  const PK = "application/vnd.apple.pkpass", b = b0.type === PK ? b0 : new Blob([b0], { type: PK });
  haptic();
  const url = await tempLink(f.name || "bordkarte.pkpass", b, PK);
  location.href = url || URL.createObjectURL(b);
};
/* Bordkarte hochladen: eigenes Feld (data-bpupl), damit die Datei als Bordkarte markiert ist und .pkpass erlaubt */
document.addEventListener("change", async e => {
  const el = e.target; if (!el || el.type !== "file" || !el.dataset.bpupl) return;
  const id = el.dataset.bpupl, files = [...el.files]; el.value = "";
  if (!files.length) return;
  toast("Bordkarte wird gesichert …");
  const metas = [];
  for (let f of files) {
    if (f.size > 45e6) { toast("Datei zu groß (max. 45 MB)"); continue; }
    if (/\.pkpass$/i.test(f.name) && !/pkpass/.test(f.type)) f = new File([f], f.name, { type: "application/vnd.apple.pkpass" });
    metas.push(Object.assign(await addFile(f), { bp: true }));
  }
  const x = get(id); if (!x || !metas.length) return;
  patch(id, { files: (x.files || []).concat(metas) });
  toast("Bordkarte gesichert");
});
function bpSection(b) {
  const L = (b.files || []).filter(isBP);
  return `<div class="sec">Bordkarten</div>${L.map((f, i) => bpCard(b, f, (b.legs || [])[Math.min(i, (b.legs || []).length - 1)])).join("")}
  <label class="btn t" style="margin-bottom:12px">${ic("ticket")}Bordkarte hinzufügen<input type="file" hidden accept=".pkpass,application/vnd.apple.pkpass,image/*,application/pdf" data-bpupl="${esc(b.id)}"></label>
  ${L.length ? "" : `<p class="xs muted" style="margin:-4px 4px 14px">Am Abflugtag zeigt die App sie direkt im Zeitstrahl. Liefert die Airline eine Wallet-Datei (.pkpass), gibt es den Knopf „In Wallet“.</p>`}`;
}

/* ---------- Reise-Übersicht ---------- */
export function vTrip() {
  if (UI.rv !== "liste" && UI.rv !== "karte") return vDays();
  const on = openNights(), ns = nights();
  // 2.5.1: Antippen einer Buchungsart in der Reise-Übersicht zeigt nur diese Art (UI.bt)
  const BTN = { Hotel: "Unterkünfte", Flug: "Flüge" }, bt = UI.rv === "liste" && BTO.includes(UI.bt) ? UI.bt : "";
  const tt = bt ? BTN[bt] || bt : { liste: "Buchungen", karte: "Karte" }[UI.rv];
  if (bt) {
    const n = books().filter(b => b.ty === bt).length;
    let h = head(tt, bt === "Hotel" ? `${ns.length - on.length} von ${ns.length} Nächten gebucht` : plural(n, "Buchung", "Buchungen")), a = books().filter(b => b.ty === bt).sort((x, y) => (x.start || "z").localeCompare(y.start || "z"));
    h += a.map(b => ticket(b)).join("");
    if (bt === "Hotel" && on.length) h += `<button class="btn g" data-a="newhotel" data-d="${on[0]}">${ic("plus")}${plural(on.length, "Nacht", "Nächte")} ohne Unterkunft</button>`;
    if (!a.length && !(bt === "Hotel" && on.length)) h += `<div class="empty">${ic("info")}Noch keine ${esc(tt)}.</div>`;
    h += `<div class="ws-more"><button data-a="rvgo" data-v="liste">Alle Buchungen (${books().length})</button></div>`;
    return { title: tt, html: h, fab: () => bookSheet(null, { ty: bt }) };
  }
  let h = head(tt, UI.rv === "liste" ? `${books().length} Buchungen · ${ns.length - on.length} von ${ns.length} Nächten gebucht` : "Orte und Unterkünfte");
  if (UI.rv === "karte") return { title: tt, html: h + mapView(), fab: () => placeSheet(), fabT: "Ort auf der Karte", after: initMap };
  if (UI.rv === "liste") {
    const bs = books().slice().sort((a, b) => BTO.indexOf(a.ty) - BTO.indexOf(b.ty) || (a.start || "z").localeCompare(b.start || "z"));
    BTO.forEach(ty => {
      const a = bs.filter(b => b.ty === ty);
      if (ty === "Hotel" && on.length) a.push(null);
      if (!a.length) return;
      h += `<div class="gh"><b>${ty === "Hotel" ? "Unterkünfte" : ty === "Flug" ? "Flüge" : ty}</b><span>${a.filter(Boolean).length}</span></div>` + a.map(b => b ? ticket(b) : `<button class="ticket ph" data-a="newhotel" data-d="${on[0]}" style="width:100%;text-align:left;color:inherit"><div class="tk-mini"><span class="badge" style="background:color-mix(in srgb,var(--warn) 25%,transparent);color:var(--warn)">${ic("bed")}</span><div class="sp"><div class="warn sm" style="font-weight:700">${on.length} ${on.length === 1 ? "Nacht" : "Nächte"} noch offen</div><div class="sm muted">${esc(rangeText(on))}</div></div>${ic("plus", "s")}</div></button>`).join("");
    });
    return { title: tt, html: h, fab: () => bookSheet() };
  }
  return vDays();
}

/** Inhalt eines Tages: Buchungen mit Uhrzeit, Bordkarten, Unterkunft, Ausgaben, Wetter */
function dayInner(d, W = cfg("weather").days || {}) {
  let h = ""; const today = todayISO();
    const { ev: ev0, night, isNight, car } = dayEvents(d), ev = ev0.filter(e => e.k !== "car");
    const cr = car[0], bp = bpOfDay(d);
    const ex = exps().filter(x => x.date === d), s = ex.reduce((a, x) => a + expE(x), 0), w = W[d];
    const crCls = cr ? ` cr cr-${cr.pos}` : "", crSt = cr ? ` style="--cc:${btc("Mietwagen")}"` : "";
    const crLbl = cr && cr.pos === "m" ? `<em class="cday" title="Mietwagen-Tag ${cr.i} von ${cr.n}">${ic("car", "s")}${cr.i}/${cr.n}</em>` : "";
    h += `<div class="day${d === today ? " now" : ""}${crCls}${isNight && !night ? " nopen" : ""}" id="d${d}"${crSt}><div class="dl" data-go="#tag/${d}" role="link" aria-label="Tag ${dd(trip().d0, d) + 1} öffnen"><b>${d.slice(8)}</b><span>${wd(d)}</span>${crLbl}</div><div class="dc">
      ${ev.map(e => `<a class="ev" style="--c:${btc(e.b.ty)};color:inherit" href="#buchung/${esc(e.b.id)}"><span class="tm">${e.tm || ic("clock", "s faint")}</span><span class="tx">${esc(e.t)}${e.sub ? `<small>${esc(e.sub)}</small>` : ""}</span></a>`).join("")}
      ${bp.map(x => `<button class="night bpl" data-a="bpopen" data-id="${esc(x.b.id)}" data-fid="${esc(x.f.id)}">${ic("ticket", "s")}Bordkarte ${esc(x.leg ? x.leg.nr : "")} öffnen</button>`).join("")}
      ${isNight && night ? `<a class="night" href="#buchung/${esc(night.id)}">${ic("bed", "s")}${esc(night.t)}</a>` : ""}
      ${ex.length ? `<a class="night" href="#geld">${ic("wallet", "s")}${ex.length} Ausgabe${ex.length > 1 ? "n" : ""} · ${eur2(s)}</a>` : ""}
      ${w ? `<div class="night">${ic(wmo(w.code)[0], "s")}${Math.round(w.max)}° / ${Math.round(w.min)}° · ${esc(wmo(w.code)[1])}${w.place ? " · " + esc(w.place) : ""}</div>` : ""}
      ${!ev.length && !(isNight && night) && !ex.length && !w ? `<div class="night">${cr ? `${ic("car", "s")}Mietwagen-Tag ${cr.i} von ${cr.n}` : "Reisetag " + (dd(trip().d0, d) + 1)}</div>` : ""}
    </div></div>`;
  return h;
}
/** Kurzbeschreibung eines Tages für Kalender und Liste */
function daySum(d, on) {
  const t = trip(), { ev, night, isNight } = dayEvents(d), n = dd(t.d0, d) + 1;
  const ar = ev.filter(e => e.k !== "car").map(e => e.t).slice(0, 2);
  const gap = isNight && !night && on.includes(d);
  return { n, gap, any: ar.length > 0 || !!night, txt: [d === t.d0 ? "Anreise" : d === t.d1 ? "Abreise" : "", ...ar].filter(Boolean).join(" · ") || (night ? night.t : "") };
}
const WD = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
/* Design 2.3: Tage als Kalender plus Liste aller Tage, Tag-Detail mit Zeitleiste */
export function vDays() {
  const t = trip(), on = openNights(), ds = days(), today = todayISO();
  let h = head("Tage", `${ds.length} Tage${on.length ? " · " + on.length + (on.length === 1 ? " Nacht" : " Nächte") + " ohne Unterkunft" : ""}`);
  if (on.length) h += `<div class="card ohint">${ic("bed", "s")}<div class="sp"><b>${on.length} ${on.length === 1 ? "Nacht" : "Nächte"} noch ohne Unterkunft</b><div class="chips" style="margin:8px 0 0">${ranges(on).map(([a, z]) => `<button class="chip" data-a="newhotel" data-d="${a}">${ic("plus", "s")}${fDs(a)}${a === z ? "" : "–" + fDs(z)}</button>`).join("")}</div></div></div>`;
  const MON = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  let mo = "";
  ds.forEach(d => {
    if (d.slice(0, 7) !== mo) {
      if (mo) h += `</div></div>`;
      mo = d.slice(0, 7);
      const wi = (new Date(d + "T12:00:00").getDay() + 6) % 7;
      h += `<div class="card cal"><div class="cal-m">${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}</div><div class="cal-g">${WD.map(w => `<span class="cal-w">${w}</span>`).join("")}${"<span></span>".repeat(wi)}`;
    }
    const s = daySum(d, on);
    h += `<a class="cal-d${d === today ? " now" : ""}" href="#tag/${d}" aria-label="${wd(d)} ${fD(d)}, Tag ${s.n}${s.gap ? ", Unterkunft fehlt" : ""}"><b>${+d.slice(8)}</b><i class="${s.gap ? "gap" : s.any ? "ev" : ""}"></i></a>`;
  });
  if (mo) h += `</div></div>`;
  h += `<p class="cal-k"><span><i class="ev"></i>mit Buchung</span><span><i class="gap"></i>Unterkunft fehlt</span></p>`;
  // Liste aller Tage bleibt wie bisher (Zeitstrahl mit Mietwagen-Balken, Wetter, Ausgaben), Datum öffnet das Tag-Detail
  const W = cfg("weather").days || {};
  h += `<div class="sec">Alle Tage</div>` + ds.map(d => dayInner(d, W)).join("");
  return { title: "Tage", html: h, fab: () => bookSheet(), after: () => { if (today >= t.d0 && today <= t.d1 && !vDays.scrolled) { vDays.scrolled = true; document.getElementById("d" + today)?.scrollIntoView({ block: "center" }); } } };
}
export function vDay(d) {
  const t = trip(), ds = days();
  if (!ds.includes(d)) return vDays();
  const s = daySum(d, openNights()), i = ds.indexOf(d);
  let h = head(`Tag ${s.n}`, `${wd(d)} ${fD(d)}${d === t.d0 ? " · Anreise" : d === t.d1 ? " · Abreise" : ""}`);
  const inner = dayInner(d);
  const empty = !s.any && !/class="ev"|bpl|wallet/.test(inner);
  if (empty) h += `<div class="card pastE">${ic("cal")}<p>Für diesen Tag ist noch nichts eingetragen.</p><button class="btn t" data-a="dayadd" data-d="${d}">${ic("plus")}Eintrag hinzufügen</button></div>`;
  h += `<div class="dayone">${inner}</div>`;
  h += `<div class="daynav">${i > 0 ? `<a class="gbtn" href="#tag/${ds[i - 1]}">${ic("left", "s")}Tag ${s.n - 1}</a>` : "<span></span>"}${i < ds.length - 1 ? `<a class="gbtn" href="#tag/${ds[i + 1]}">Tag ${s.n + 1}${ic("right", "s")}</a>` : ""}</div>`;
  return { title: `Tag ${s.n}`, html: h, fab: () => bookSheet() };
}
A.dayadd = el => bookSheet(null, { start: el.dataset.d });

/* ---------- Karte ---------- */
function mapPts() {
  const t = trip(), P = [], day = s => s ? dd(t.d0, s.slice(0, 10)) + 1 : 0, seen = new Set();
  books().forEach(b => (b.legs || []).forEach(l => [[l.to, l.arr], [l.f, l.dep]].forEach(([code, time]) => { const a = AIRPORTS[code]; if (a && !seen.has(code)) { seen.add(code); P.push({ t: a[2], lat: a[0], lng: a[1], day: day(time), h: "#buchung/" + b.id, ty: "Flug" }); } })));
  books().forEach(b => { if (!b.ph && b.lat != null && b.lng != null && b.lat !== "") P.push({ t: b.t, lat: +b.lat, lng: +b.lng, day: day(b.start), h: "#buchung/" + b.id, q: b.addr || b.t, ty: b.ty }); });
  places().forEach(x => P.push({ t: x.t, lat: +x.lat, lng: +x.lng, day: x.date ? day(x.date) : 0, id: x.id, q: x.t }));
  return P.filter(x => isFinite(x.lat) && isFinite(x.lng));
}
// Änderung Design (2.5): Nadeln mit Symbol und Farbe der Buchungsart, Tag als kleine Zahl
const pinOf = p => p.ty ? [(BT[p.ty] || BT.Sonstiges).icon, btc(p.ty)] : ["pin", "#34A853"];
function mapView() {
  const P = mapPts().sort((a, b) => (a.day || 99) - (b.day || 99));
  const online = navigator.onLine;
  const list = P.map(p => `<div class="it"${p.id ? ` data-lp="place" data-id="${esc(p.id)}"` : ""}><span class="sq" style="--c:${pinOf(p)[1]}">${ic(pinOf(p)[0])}</span><div class="tx"${p.h ? ` data-go="${esc(p.h)}"` : ""}><div class="t">${esc(p.t)}</div><div class="s">${p.day ? "Tag " + p.day : "ohne Tag"}</div></div><a class="gbtn ic" href="https://maps.apple.com/?ll=${p.lat},${p.lng}&q=${encodeURIComponent(p.q || p.t)}" target="_blank" rel="noopener" aria-label="In Apple Karten öffnen">${ic("map", "s")}</a></div>`).join("");
  return `${online ? `<div id="lmap" role="application" aria-label="Karte mit euren Orten"></div>` : drawnMap(P)}
  <p class="foot" style="margin-bottom:12px">Kleine Zahl an der Nadel = Reisetag.${online ? "" : " Ohne Netz siehst du die gezeichnete Karte."}</p>
  ${P.length ? `<div class="list">${list}</div>` : `<div class="empty">${ic("pin")}Noch keine Orte mit Koordinaten.</div>`}
  <button class="btn g" data-a="addplace">${ic("pin")}Eigenen Ort hinzufügen</button>`;
}
const BORDER = [[49, -114.06], [49.6, -114.4], [50.2, -114.9], [50.8, -115.5], [51.4, -116.3], [52, -117], [52.5, -117.7], [52.9, -118.4], [53.4, -119.2], [53.8, -119.9], [54, -120], [55, -120]];
function drawnMap(P) {
  let la0 = 48.6, la1 = 54.2, lo0 = -121.5, lo1 = -111;
  P.forEach(x => { la0 = Math.min(la0, x.lat - .3); la1 = Math.max(la1, x.lat + .3); lo0 = Math.min(lo0, x.lng - .4); lo1 = Math.max(lo1, x.lng + .4); });
  const kx = Math.cos((la0 + la1) / 2 * Math.PI / 180), W = 600, sc = W / ((lo1 - lo0) * kx), H = Math.round((la1 - la0) * sc);
  const X = lo => (lo - lo0) * kx * sc, Y = la => (la1 - la) * sc;
  let g = "";
  for (let la = Math.ceil(la0); la <= la1; la++) g += `<line x1="0" x2="${W}" y1="${Y(la)}" y2="${Y(la)}" stroke="var(--ink)" stroke-opacity=".06"/>`;
  for (let lo = Math.ceil(lo0); lo <= lo1; lo++) g += `<line y1="0" y2="${H}" x1="${X(lo)}" x2="${X(lo)}" stroke="var(--ink)" stroke-opacity=".06"/>`;
  const bp = BORDER.map(([a, b]) => X(b).toFixed(1) + "," + Y(a).toFixed(1)).join(" ");
  const mtn = BORDER.map(([a, b]) => X(b - .55).toFixed(1) + "," + Y(a + .1).toFixed(1)).join(" ");
  const lab = (t, la, lo) => `<text x="${X(lo)}" y="${Y(la)}" fill="var(--ink)" fill-opacity=".3" font-size="18" font-weight="700" text-anchor="middle" letter-spacing="3">${t}</text>`;
  const C = [];
  P.forEach(p => { const x = X(p.lng), y = Y(p.lat); const c = C.find(c => Math.hypot(c.x - x, c.y - y) < 26); if (c) c.p.push(p); else C.push({ x, y, p: [p] }); });
  const pins = C.map(c => `<g><circle cx="${c.x}" cy="${c.y}" r="15" fill="var(--acc)" stroke="var(--card)" stroke-width="3"/><text x="${c.x}" y="${c.y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="var(--onacc)">${c.p.length > 1 ? c.p.length : (c.p[0].day || "•")}</text></g>`).join("");
  return `<div class="map"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gezeichnete Karte">${g}<polyline points="${mtn}" fill="none" stroke="var(--sand)" stroke-opacity=".18" stroke-width="34" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${bp}" fill="none" stroke="var(--ink)" stroke-opacity=".25" stroke-width="1.5" stroke-dasharray="5 5"/>${lab("BRITISH COLUMBIA", 52.6, -119.6)}${lab("ALBERTA", 52.6, -113.6)}${pins}</svg></div>`;
}
let lmap = null, gmap = null, noGL = false;
const pinHtml = p => { const [pi, pc] = pinOf(p); return `<div class="lpin2" style="--c:${pc}">${ic(pi)}${p.day ? `<i>${p.day}</i>` : ""}</div>`; };
const popHtml = p => `<b>${esc(p.t)}</b><br><a href="https://maps.apple.com/?ll=${p.lat},${p.lng}&q=${encodeURIComponent(p.q || p.t)}" target="_blank" rel="noopener">In Apple Karten öffnen</a>`;
/* 2.5.2: Vektorkarte von OpenFreeMap (kostenlos, ohne Schlüssel), Stil „Positron“; dunkel per Filter auf der Leinwand.
   Klappt MapLibre nicht (kein WebGL, Fehler), bleibt die bisherige Leaflet-Karte als Rückfall. */
async function initGL(el, root) {
  const ml = await loadMapLibre();
  if (!document.body.contains(el)) return true;
  const light = document.documentElement.classList.contains("light");
  el.classList.toggle("lmdark", !light); el.classList.add("glmap");
  const map = new ml.Map({ container: el, style: "https://tiles.openfreemap.org/styles/positron", center: [-115.6, 51.2], zoom: 6, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
  map.touchZoomRotate.disableRotation();
  gmap = map;
  // Lädt der Kartenstil nicht (Dienst gestört), einmal auf die bisherige Karte wechseln
  let ready = false; map.once("load", () => { ready = true; });
  map.on("error", e => { if (ready || gmap !== map || !/style|fetch|load/i.test(String(e && e.error && e.error.message))) return; console.warn("Vektorkarte", e.error); noGL = true; gmap = null; try { map.remove(); } catch (x) { } el.classList.remove("glmap", "lmdark"); el.innerHTML = ""; initMap(root); });
  const P = mapPts(), B = new ml.LngLatBounds();
  P.forEach(p => {
    const d = document.createElement("div"); d.innerHTML = pinHtml(p);
    new ml.Marker({ element: d.firstChild, anchor: "bottom" }).setLngLat([p.lng, p.lat]).setPopup(new ml.Popup({ offset: 44, closeButton: false }).setHTML(popHtml(p))).addTo(map);
    B.extend([p.lng, p.lat]);
  });
  if (P.length > 1) map.fitBounds(B, { padding: { top: 64, bottom: 40, left: 40, right: 60 }, maxZoom: 11, duration: 0 }); else if (P.length) map.jumpTo({ center: [P[0].lng, P[0].lat], zoom: 10 });
  const wp = P.filter(p => p.day).map(p => [p.lng, p.lat]), acc = getComputedStyle(el).getPropertyValue("--acc").trim() || "#1f7a4d";
  map.on("load", () => { if (wp.length > 1) { map.addSource("weg", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: wp } } }); map.addLayer({ id: "weg", type: "line", source: "weg", layout: { "line-cap": "round" }, paint: { "line-color": acc, "line-width": 3, "line-opacity": .85, "line-dasharray": [0.1, 2.5] } }); } });
  const btn = document.createElement("button"); btn.className = "gbtn ic glloc"; btn.innerHTML = ic("locate"); btn.setAttribute("aria-label", "Mein Standort");
  btn.onclick = e => { e.stopPropagation(); if (!navigator.geolocation) return toast("Standort nicht verfügbar"); navigator.geolocation.getCurrentPosition(pos => { if (gmap !== map) return; const ll = [pos.coords.longitude, pos.coords.latitude]; if (locate.g) locate.g.remove(); const m = document.createElement("div"); m.className = "lme"; locate.g = new ml.Marker({ element: m }).setLngLat(ll).addTo(map); map.jumpTo({ center: ll, zoom: 12 }); }, () => toast("Standort nicht freigegeben"), { enableHighAccuracy: true, timeout: 10000 }); };
  el.appendChild(btn);
  return true;
}
async function initMap(root) {
  const el0 = root.querySelector("#lmap");
  if (gmap) { try { gmap.remove(); } catch (e) { } gmap = null; }
  if (el0 && !noGL) { try { if (await initGL(el0, root)) return; } catch (e) { console.warn("Vektorkarte", e); el0.classList.remove("glmap", "lmdark"); el0.innerHTML = ""; } }
  const el = root.querySelector("#lmap");
  if (lmap) { try { lmap.remove(); } catch (e) { } lmap = null; }
  if (!el) return;
  let L;
  try { L = await loadLeaflet(); } catch (e) { el.outerHTML = drawnMap(mapPts()); return; }
  if (!document.body.contains(el)) return;
  const light = document.documentElement.classList.contains("light");
  lmap = L.map(el, { zoomControl: false, attributionControl: true }).setView([51.2, -115.6], 7);
  lmap.attributionControl.setPrefix(false);
  // OpenStreetMap-Kacheln (CARTO verlangt seit 25.09.2026 einen Schlüssel). OSM braucht die Herkunft als Referer,
  // deshalb hier strict-origin-when-cross-origin, obwohl die App sonst keinen Referer schickt. Dunkle Themes: Kacheln per Filter abdunkeln.
  el.classList.toggle("lmdark", !light);
  el.classList.toggle("lmlight", light);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, referrerPolicy: "strict-origin-when-cross-origin", attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende' }).addTo(lmap);
  const P = mapPts(), b = [];
  P.forEach(p => {
    const [pi, pc] = pinOf(p);
    const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "", html: `<div class="lpin2" style="--c:${pc}">${ic(pi)}${p.day ? `<i>${p.day}</i>` : ""}</div>`, iconSize: [36, 44], iconAnchor: [18, 44], popupAnchor: [0, -40] }) }).addTo(lmap);
    m.bindPopup(`<b>${esc(p.t)}</b><br><a href="https://maps.apple.com/?ll=${p.lat},${p.lng}&q=${encodeURIComponent(p.q || p.t)}" target="_blank" rel="noopener">In Apple Karten öffnen</a>`);
    b.push([p.lat, p.lng]);
  });
  // Weg nach Reisetagen, gestrichelt in der Akzentfarbe
  const wp = P.filter(p => p.day).map(p => [p.lat, p.lng]);
  if (wp.length > 1) L.polyline(wp, { color: getComputedStyle(el).getPropertyValue("--acc").trim() || "#1f7a4d", weight: 3, opacity: .8, dashArray: "2 8", lineCap: "round", interactive: false }).addTo(lmap);
  if (b.length > 1) lmap.fitBounds(b, { padding: [40, 40], maxZoom: 11 }); else if (b.length) lmap.setView(b[0], 10);
  const loc = L.control({ position: "topright" });
  loc.onAdd = () => { const d = L.DomUtil.create("button", "gbtn ic"); d.innerHTML = ic("locate"); d.setAttribute("aria-label", "Mein Standort"); d.onclick = e => { e.stopPropagation(); locate(L); }; return d; };
  loc.addTo(lmap);
}
function locate(L) {
  if (!navigator.geolocation) return toast("Standort nicht verfügbar");
  navigator.geolocation.getCurrentPosition(pos => {
    const ll = [pos.coords.latitude, pos.coords.longitude];
    if (!lmap) return;
    if (locate.m) locate.m.remove();
    locate.m = L.marker(ll, { icon: L.divIcon({ className: "", html: '<div class="lme"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(lmap);
    lmap.setView(ll, 12);
  }, () => toast("Standort nicht freigegeben"), { enableHighAccuracy: true, timeout: 10000 });
}
function placeSheet() {
  const t = trip();
  sheet({
    title: "Ort hinzufügen",
    body: `<label class="f" style="margin-top:0"><span>Name</span><input class="i" name="t" maxlength="80" autofocus placeholder="z. B. Moraine Lake"></label>
    <button type="button" class="btn t" style="margin-top:10px" data-a="geo">${ic("search")}Ort suchen</button><div id="geoR"></div>
    <label class="f"><span>Koordinaten</span><input class="i" name="ll" placeholder="51.32, -116.18" inputmode="decimal"></label>
    <label class="f"><span>Reisetag (optional)</span><input class="i" type="date" name="date" min="${t.d0}" max="${t.d1}"></label>`,
    save: r => {
      const n = fv(r, "t"), m = fv(r, "ll").match(/(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)/);
      if (!n) { toast("Bitte einen Namen eingeben"); return false; }
      if (!m) { toast("Bitte Ort suchen oder Koordinaten eingeben"); return false; }
      add("place", { t: n, lat: +m[1].replace(",", "."), lng: +m[2].replace(",", "."), date: fv(r, "date") });
      toast("Ort hinzugefügt");
    }
  });
}
A.addplace = () => placeSheet();
A.geo = async el => {
  const r = el.closest(".sh-b"), q = fv(r, "place") || fv(r, "t");
  if (!q) return toast("Bitte zuerst einen Namen eingeben");
  const box = r.querySelector("#geoR"); box.innerHTML = `<p class="sm muted" style="margin:10px 4px">Suche …</p>`;
  try {
    const res = await geocode(q);
    box.innerHTML = res.length ? `<div class="list" style="margin-top:10px;background:var(--fill)">${res.map((x, i) => `<button type="button" class="cell plain" style="width:100%;text-align:left;background:none" data-a="geopick" data-ll="${+x.lat}, ${+x.lng}"><span class="sp"><b>${esc(x.t)}</b><br><span class="sm muted">${esc(x.sub)}</span></span>${ic("plus", "s")}</button>`).join("")}</div>` : `<p class="sm muted" style="margin:10px 4px">Nichts gefunden.</p>`;
  } catch (e) { box.innerHTML = `<p class="sm red" style="margin:10px 4px">Suche gerade nicht möglich.</p>`; }
};
A.geopick = el => { const r = el.closest(".sh-b"); r.querySelector('[name="ll"]').value = el.dataset.ll; r.querySelector("#geoR").innerHTML = `<p class="sm okc" style="margin:10px 4px">Koordinaten übernommen.</p>`; haptic(); };
export function placeMenu(row) { const id = row.dataset.id; contextMenu(row, [{ label: "Ort löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Ort gelöscht", { undo: () => restore(id) }); } }]); }

/* ---------- Buchung im Detail ---------- */
export function vBook(id) {
  const b = get(id);
  if (!b) return { title: "Buchung", html: `<div class="empty">Diese Buchung gibt es nicht mehr.</div>` };
  if (b.ph) return { title: b.t, html: `${ticket(b, false)}<p class="sub">Noch nicht gebucht. Sobald es eine Buchung gibt, hier eintragen oder Claude die Bestätigung schicken.</p><button class="btn" data-a="bedit" data-id="${esc(id)}">${ic("pencil")}Buchung eintragen</button><button class="btn d" style="margin-top:12px" data-a="bdel" data-id="${esc(id)}">${ic("trash")}Platzhalter löschen</button>` };
  const r = rate(), t = trip(), e = bookE(b), maps = mapsUrl(b), f0 = (b.files || [])[0];
  let h = ticket(b, false).replace(/class="ticket( hh)?"/, (m, hh) => `class="ticket bp${hh || ""}" data-ty="${esc(b.ty)}"`);
  h += `<div class="acts">${maps ? `<a href="${esc(maps)}" target="_blank" rel="noopener">${ic("map")}Karten</a>` : `<button disabled>${ic("map")}Karten</button>`}<button data-a="copy" data-v="${esc(b.nr || "")}"${b.nr ? "" : " disabled"}>${ic("copy")}Nummer</button><button data-a="fopen" data-id="${esc(id)}" data-fid="${f0 ? esc(f0.id) : ""}"${f0 ? "" : " disabled"}>${ic("doc")}Bestätigung</button><button data-a="icsB" data-id="${esc(id)}">${ic("calplus")}Kalender</button></div>`;
  if (b.ty === "Flug") h += bpSection(b);
  if (b.ty === "Flug" && b.legs) h += `<div class="sec">Flugabschnitte</div><div class="list">${b.legs.map(l => `<div class="it"><span class="badge" style="background:${btc("Flug")}">${ic("plane")}</span><div class="tx"><div class="t">${esc(l.nr)} · ${esc(l.f)} → ${esc(l.to)}</div><div class="s">${wd(l.dep)} ${fDs(l.dep)} ${fT(l.dep)} – ${fT(l.arr)}${l.arr.slice(0, 10) !== l.dep.slice(0, 10) ? " (+1)" : ""} Ortszeit · ab ${tzTime(l.dep, t.homeTz)} ${t.homeTz === "Europe/Vienna" ? "Wiener Zeit" : esc(t.homeLabel) + "-Zeit"}</div></div><a class="pill live" href="https://www.flightradar24.com/data/flights/${esc(l.nr.toLowerCase())}" target="_blank" rel="noopener"><i></i>Live</a></div>`).join("")}</div>`;
  if (b.price) h += `<div class="card"><span class="sm muted">Kosten</span><div class="sum2"><span class="big">${eur2(e)}</span><small>${isFx(b.cur) ? fmt(b.price, b.cur) : cad2(e * r)}</small></div><p class="xs muted" style="margin-top:4px">Gebucht in ${isFx(b.cur) ? esc(curSym(b.cur)) : "Euro"}${b.ccEur ? " · echter Kartenbetrag eingetragen" : isFx(b.cur) ? b.pay === "bezahlt" && b.payRate ? " · Kurs vom Zahltag " + nf(b.payRate, 4) : " · aktueller Kurs " + nf(r, 4) : ""}</p></div>`;
  const chips = (k, arr, lab) => `<div class="chips">${arr.map(v => `<button class="chip${b[k] === v ? " on" : ""}" data-a="bset" data-k="${k}" data-v="${esc(v)}" data-id="${esc(id)}">${esc(lab ? lab(v) : v)}</button>`).join("")}</div>`;
  h += `<div class="card"><h3>Bezahlung</h3>${chips("pay", ["offen", "Anzahlung", "bezahlt"])}<span class="sm muted">Bezahlt von</span>${chips("who", persWith([b.who]), NAME)}<span class="sm muted">Zahlungsmittel</span>${chips("pm", t.lists.pms)}
  <div class="row" style="margin:4px 0 6px"><span class="sp">${PERS().length === 2 ? "Für beide (wird geteilt)" : "Für alle (wird geteilt)"}</span><button class="switch${b.shared !== false ? " on" : ""}" data-a="bshare" data-id="${esc(id)}" role="switch" aria-checked="${b.shared !== false}" aria-label="Geteilt"></button></div>
  ${b.pay === "Anzahlung" ? depBox(b, id) : ""}
  ${b.price && isFx(b.cur) ? `<label class="f"><span>Echter Betrag laut Kreditkarte in €</span><input class="i" inputmode="decimal" data-f="ccEur" data-num="1" data-id="${esc(id)}" value="${b.ccEur ? nf(b.ccEur) : ""}" placeholder="optional"></label>` : ""}</div>`;
  h += `<div class="card"><h3>Details</h3><dl class="kv">${b.addr ? `<dt>Adresse</dt><dd>${esc(b.addr)}</dd>` : ""}${b.nr ? `<dt>Nummer</dt><dd>${esc(b.nr)}</dd>` : ""}${b.storno ? `<dt>Storno</dt><dd>${(st => st ? `<span class="pill ${st.c === "x" ? "" : st.c}">${st.c === "x" ? "nicht mehr kostenlos" : "kostenlos bis " + fD(b.storno)}</span>` : "kostenlos bis " + fD(b.storno))(stornoLight(b))}</dd>` : ""}${b.phone ? `<dt>Telefon</dt><dd><a href="tel:${esc(b.phone.replace(/[^\d+]/g, ""))}">${esc(b.phone)}</a></dd>` : ""}${b.vorOrt ? `<dt>Zahlung</dt><dd>vor Ort</dd>` : ""}</dl>
  <label class="f"><span>Notizen</span><textarea class="i" data-f="notes" data-id="${esc(id)}" placeholder="Notizen">${esc(b.notes || "")}</textarea></label></div>`;
  if (isStay(b)) h += stayCard(b, id);
  if (b.ty === "Mietwagen") h += carCard(b, id);
  h += `<div class="card"><h3>Dateien und Fotos</h3>${filesBlock(b)}</div>${cmtBlock(b, "book")}${histBlock(b)}
  <button class="btn g" data-a="bedit" data-id="${esc(id)}">${ic("pencil")}Angaben bearbeiten</button>
  <button class="btn d" style="margin-top:12px" data-a="bdel" data-id="${esc(id)}">${ic("trash")}Buchung löschen</button>`;
  return { title: b.t, html: h };
}
/* Unterkunft: feste Felder (WLAN, Türcode usw.), bearbeitet im Buchungsfenster, offline als Teil der Buchung */
const COPYF = { wifi: 1, wifipw: 1, door: 1 };
function stayCard(b, id) {
  const rows = STAY_F.filter(([k]) => String(b[k] || "").trim());
  const kv = rows.map(([k, l]) => `<div class="sty-r"><span class="sty-l">${esc(l)}</span><span class="sty-v${k === "wifipw" || k === "door" ? " code" : ""}">${esc(b[k])}</span>${COPYF[k] ? `<button class="gbtn ic sm" data-a="copy" data-v="${esc(b[k])}" data-l="${esc(l)}" aria-label="${esc(l)} kopieren">${ic("copy", "s")}</button>` : ""}</div>`).join("");
  return `<div class="card stay"><h3>Unterkunft</h3>${kv ? `<div class="sty">${kv}</div>` : `<p class="sm muted" style="margin:0 0 6px">Noch keine Infos zu Check-in, Türcode, WLAN oder Parken.</p>`}
  <button class="btn t" style="margin-top:10px" data-a="bedit" data-id="${esc(id)}" data-sec="stay">${ic("pencil")}${kv ? "Unterkunft-Infos bearbeiten" : "Unterkunft-Infos eintragen"}</button>
  <div class="two" style="margin-top:6px"><label class="f"><span>Zimmer</span><input class="i" data-f="room" data-id="${esc(id)}" value="${esc(b.room || "")}" placeholder="Nr."></label><label class="f"><span>Frühstück</span><input class="i" data-f="breakfast" data-id="${esc(id)}" value="${esc(b.breakfast || "")}" placeholder="z. B. 6:30–10:00"></label></div></div>`;
}
/* Anzahlung: Betrag in der Währung der Buchung und Datum der Restzahlung */
function depBox(b, id) {
  const d = depAmt(b);
  return `<div class="two"><label class="f"><span>Anzahlung in ${esc(curSym(b.cur || "EUR"))}</span><input class="i" inputmode="decimal" data-f="dep" data-num="1" data-id="${esc(id)}" value="${b.dep ? nf(b.dep) : ""}" placeholder="Betrag"></label><label class="f"><span>Rest fällig am</span><input class="i" type="date" data-f="restDue" data-id="${esc(id)}" value="${esc(b.restDue || "")}"></label></div>
  ${b.price ? `<p class="sm" style="margin:8px 4px 4px">${d ? `Angezahlt <b>${fmt(d, b.cur)}</b> · Rest <b>${fmt(restAmt(b), b.cur)}</b>` : `Noch keine Anzahlung eingetragen. Rest <b>${fmt(b.price, b.cur)}</b>`}${b.restDue ? " · fällig " + fD(b.restDue) : ""}${b.vorOrt ? " · vor Ort" : ""}</p>` : ""}`;
}
function carCard(b, id) {
  const km = (+b.kmR && +b.kmA) ? (+b.kmR) - (+b.kmA) : 0;
  const tanks = exps().filter(x => x.bid === id).sort((a, c) => (a.date || "").localeCompare(c.date || ""));
  const sum = tanks.reduce((a, x) => a + expE(x), 0);
  const ph = (k, l) => `<span class="sm muted">${l} · ${(b[k] || []).filter(Boolean).length}/${CARPH.length}</span><div class="chips">${CARPH.map((c, i) => `<button class="chip${(b[k] || [])[i] ? " on" : ""}" data-a="carph" data-k="${k}" data-i="${i}" data-id="${esc(id)}">${esc(c)}</button>`).join("")}</div>`;
  return `<div class="card"><h3>Mietwagen</h3>${ph("phA", "Fotos bei Abholung")}${ph("phR", "Fotos bei Rückgabe")}<p class="xs muted" style="margin:-4px 0 12px">Fotos macht ihr mit der Kamera, hier wird nur abgehakt. Wer will, legt sie unten bei Dateien ab.</p>
  <div class="two"><label class="f" style="margin-top:0"><span>km bei Abholung</span><input class="i" inputmode="numeric" data-f="kmA" data-num="1" data-id="${esc(id)}" value="${esc(b.kmA || "")}"></label><label class="f" style="margin-top:0"><span>km bei Rückgabe</span><input class="i" inputmode="numeric" data-f="kmR" data-num="1" data-id="${esc(id)}" value="${esc(b.kmR || "")}"></label></div>
  ${km > 0 ? `<p class="sm" style="margin:10px 4px 0">Gefahren: <b>${nf(km, 0)} km</b></p>` : ""}
  <h3 style="margin-top:16px">Tankstopps${tanks.length ? `<span class="sm">${eur2(sum)}</span>` : ""}</h3>${tanks.length ? `<div class="list" style="background:var(--fill)">${tanks.map(x => `<div class="it" style="background:none" data-a="exp" data-id="${esc(x.id)}" role="button"><span class="badge">${ic("fuel")}</span><div class="tx"><div class="t">${fD(x.date)}${x.note && x.note !== "Tankstopp" ? " · " + esc(x.note) : ""}</div><div class="s">${esc(NAME(x.who))}</div></div><b class="num">${fmt(x.amt, x.cur)}</b></div>`).join("")}</div>` : ""}
  <button class="btn t" style="margin-top:8px" data-a="tank" data-id="${esc(id)}">${ic("fuel")}Tankstopp erfassen</button></div>`;
}
A.copy = async el => { const v = el.dataset.v; if (!v) return; try { await navigator.clipboard.writeText(v); haptic(); toast((el.dataset.l || "Nummer") + " kopiert"); } catch (e) { toast(v); } };
A.icsB = (el, id) => { const b = get(id); toCalendar(b.t, bookEvents(b)); };
A.bset = (el, id) => {
  const k = el.dataset.k, v = el.dataset.v, b = get(id), p = { [k]: v };
  if (k === "pay" && v === "bezahlt" && b.pay !== "bezahlt") { p.payRate = rate(); p.payDate = todayISO(); if (!b.who) p.who = ME() || PERS()[0]; }
  patch(id, p); haptic();
};
/* Geteilt heißt: alle, die jetzt mitreisen. Weicht das von „alle von damals“ ab (gp), wird die Liste gespeichert. */
const allNow = () => { const g = gp(), a = PERS(); return g.length === a.length && a.every(q => g.includes(q)) ? null : a; };
A.bshare = (el, id) => { const b = get(id), on = b.shared === false; patch(id, { shared: on, split: on ? allNow() : null }); haptic(); };
A.carph = (el, id) => { const b = get(id), k = el.dataset.k, a = (b[k] || []).slice(); a[+el.dataset.i] = !a[+el.dataset.i]; patch(id, { [k]: a }); haptic(); };
A.tank = (el, id) => expSheet(null, { cat: "Sprit", bid: id, note: "Tankstopp", cur: isFx(FX.code) ? FX.code : "EUR" });
A.bedit = (el, id) => bookSheet(id, null, el.dataset.sec);
A.bdel = async (el, id) => { if (!(await confirmDel("Diese Buchung löschen?"))) return; remove(id); go("#reise"); toast("Buchung gelöscht", { undo: () => restore(id) }); };
A.newhotel = el => { const d = el.dataset.d; bookSheet(null, { ty: "Hotel", start: d + "T15:00" + awayOff(d), end: addDay(d) + "T11:00" + awayOff(addDay(d)) }); };
const addDay = d => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + 1); return todayISO(x); };

/* ---------- Buchung eintragen / bearbeiten ---------- */
function legRow(l, i) {
  const tzs = v => `<select class="i" name="lt${i}_${v}">${tzList(offOf(l[v])).map(([o, n]) => `<option value="${o}"${offOf(l[v]) === o ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
  return `<div class="card" style="background:var(--fill);margin:10px 0 0" data-leg="${i}"><div class="two"><label class="f" style="margin-top:0"><span>Flugnummer</span><input class="i" name="ln${i}" value="${esc(l.nr || "")}" placeholder="DE2440"></label><div class="two"><label class="f" style="margin-top:0"><span>Von</span><input class="i" name="lf${i}" value="${esc(l.f || "")}" maxlength="3" style="text-transform:uppercase"></label><label class="f" style="margin-top:0"><span>Nach</span><input class="i" name="lo${i}" value="${esc(l.to || "")}" maxlength="3" style="text-transform:uppercase"></label></div></div>
  <label class="f"><span>Abflug (Ortszeit)</span><input class="i" type="datetime-local" name="ld${i}" value="${esc((l.dep || "").slice(0, 16))}"></label>${tzs("dep")}
  <label class="f"><span>Ankunft (Ortszeit)</span><input class="i" type="datetime-local" name="la${i}" value="${esc((l.arr || "").slice(0, 16))}"></label>${tzs("arr")}</div>`;
}
export function bookSheet(id, pre, focus) {
  const x = id ? get(id) : Object.assign({ ty: "Hotel", cur: isFx(FX.code) ? FX.code : "EUR", pay: "offen", shared: true }, pre || {});
  if (!x) return;
  const legs = x.legs && x.legs.length ? x.legs : [{}];
  const rd = !id ? `<button type="button" class="btn t rdbtn" data-a="bkread">${ic("paste")}Aus Mail oder PDF lesen</button>${x.found ? `<p class="xs okc rdok">${ic("check", "s")}Erkannt: ${esc(x.found.join(", "))}. Bitte prüfen.</p>` : ""}` : "";
  const body = `${rd}<label class="f"${rd ? "" : ` style="margin-top:0"`}><span>Art</span><select class="i" name="ty" data-live="bty">${BTO.map(t => `<option${t === x.ty ? " selected" : ""}>${t}</option>`).join("")}</select></label>
  <label class="f"><span>Name</span><input class="i" name="t" value="${esc(x.ph ? x.t : x.t || "")}" placeholder="z. B. Lodge am See"></label>
  <div id="bkL"${x.ty === "Flug" ? "" : " hidden"}><span class="f"><span>Teilstrecken</span></span><div id="legs">${legs.map(legRow).join("")}</div><button type="button" class="btn t" style="margin-top:10px" data-a="addleg">${ic("plus")}Teilstrecke hinzufügen</button></div>
  <div id="bkT"${x.ty === "Flug" ? " hidden" : ""}><div class="two"><label class="f"><span>Beginn / Check-in</span><input class="i" type="datetime-local" name="start" value="${esc((x.start || "").slice(0, 16))}"></label><label class="f"><span>Ende / Check-out</span><input class="i" type="datetime-local" name="end" value="${esc((x.end || "").slice(0, 16))}"></label></div>
  <label class="f"><span>Zeitzone</span><select class="i" name="tz">${tzList(offOf(x.start)).map(([o, n]) => `<option value="${o}"${offOf(x.start) === o ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label></div>
  <div class="two"><label class="f"><span>Ort</span><input class="i" name="place" value="${esc(x.place || "")}" placeholder="z. B. Jasper"></label><label class="f"><span>Buchungsnummer</span><input class="i" name="nr" value="${esc(x.nr || "")}"></label></div>
  <label class="f"><span>Adresse</span><input class="i" name="addr" value="${esc(x.addr || "")}"></label>
  <label class="f"><span>Koordinaten (für Karte und Wetter)</span><div class="inl"><input class="i" name="ll" value="${x.lat != null && x.lat !== "" ? esc(x.lat + ", " + x.lng) : ""}" placeholder="über „Suchen“ oder 52.87, -118.08"><button type="button" class="gbtn" data-a="geo">${ic("search", "s")}Suchen</button></div></label><div id="geoR"></div>
  <div class="two"><label class="f"><span>Preis</span><input class="i" name="price" inputmode="decimal" value="${x.price ? nf(x.price) : ""}"></label><label class="f"><span>Währung</span><select class="i" name="cur">${[...new Set([FX.code, isFx(x.cur) ? x.cur : "EUR", "EUR"])].map(c => `<option value="${esc(c)}"${(x.cur || "EUR") === c ? " selected" : ""}>${esc(curSym(c))}</option>`).join("")}</select></label></div>
  <div class="two"><label class="f"><span>Kostenlos stornierbar bis</span><input class="i" type="date" name="storno" value="${esc(x.storno || "")}"></label><label class="f"><span>Telefon</span><input class="i" type="tel" name="phone" value="${esc(x.phone || "")}"></label></div>
  <label class="row" style="margin-top:16px"><span class="sp">Zahlung vor Ort</span><input type="checkbox" name="vorOrt" ${x.vorOrt ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--acc)"></label>
  <div id="bkS"${isStay(x) ? "" : " hidden"}><div class="sec" style="margin-top:22px">Unterkunft</div>
  ${(F => `<div class="two">${F("cin")}${F("cout")}</div>${F("keys")}${F("door")}<div class="two">${F("wifi")}${F("wifipw")}</div>${F("parking")}`)(k => stayIn(x)(STAY_F.find(f => f[0] === k)))}</div>`;
  sheet({
    title: id && !x.ph ? "Buchung bearbeiten" : "Buchung eintragen", body,
    onOpen: r => {
      r.querySelector('[name="ty"]').addEventListener("change", e => { const f = e.target.value === "Flug"; r.querySelector("#bkL").hidden = !f; r.querySelector("#bkT").hidden = f; r.querySelector("#bkS").hidden = !isStay({ ty: e.target.value }); });
      if (focus === "stay") setTimeout(() => { const s = r.querySelector("#bkS"); if (s && !s.hidden) { s.scrollIntoView({ block: "start" }); s.querySelector("input")?.focus({ preventScroll: true }); } }, 350);
    },
    save: r => {
      const t = fv(r, "t"); if (!t) { toast("Bitte einen Namen eingeben"); return false; }
      const ty = fv(r, "ty"), off = fv(r, "tz"), dt = v => v ? v.slice(0, 16) + off : "";
      const p = { t, ty, place: fv(r, "place"), nr: fv(r, "nr"), addr: fv(r, "addr"), price: parseAmt(fv(r, "price")) || 0, cur: fv(r, "cur"), storno: fv(r, "storno"), phone: fv(r, "phone"), vorOrt: fv(r, "vorOrt"), ph: false };
      const m = fv(r, "ll").match(/(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)/);
      p.lat = m ? +m[1].replace(",", ".") : null; p.lng = m ? +m[2].replace(",", ".") : null;
      if (ty === "Flug") {
        const L = [];
        r.querySelectorAll("[data-leg]").forEach(el => { const i = el.dataset.leg, g = n => fv(r, n + i); const d = g("ld"), a = g("la"); if (!g("ln") && !d) return; L.push({ nr: g("ln").toUpperCase().replace(/\s/g, ""), f: g("lf").toUpperCase(), to: g("lo").toUpperCase(), dep: d ? d.slice(0, 16) + fv(r, `lt${i}_dep`) : "", arr: a ? a.slice(0, 16) + fv(r, `lt${i}_arr`) : "" }); });
        p.legs = L; p.start = L[0] ? L[0].dep : ""; p.end = L.length ? L[L.length - 1].arr : "";
      } else { p.start = dt(fv(r, "start")); p.end = dt(fv(r, "end")); }
      if (isStay({ ty })) STAY_F.forEach(([k]) => { const v = fv(r, "s_" + k); if (v || (x[k] != null && x[k] !== "")) p[k] = v; });
      if (id) patch(id, p);
      else { if (x.files && x.files.length) p.files = x.files; const nid = add("book", Object.assign({ pay: "offen", shared: true, split: allNow() }, p)); setTimeout(() => go("#buchung/" + nid), 60); }
      toast("Gespeichert");
    }
  });
}
/* ---------- F2: Buchung aus Bestätigungsmail oder PDF einlesen ----------
   Text einfügen oder Datei wählen (PDF, .eml, .txt). Erkannt werden Art, Name, Nummer, Daten, Preis, Storno, Telefon,
   bei Flügen die Teilstrecken. Danach öffnet sich das normale Fenster zum Prüfen; das PDF hängt an der Buchung. */
A.bkread = () => { closeSheet(true); setTimeout(readSheet, 240); };
function readSheet() {
  let file = null;
  sheet({
    title: "Bestätigung einlesen",
    body: `<p class="sm muted" style="margin:0 4px 10px">Kopiere den Text der Bestätigungsmail hierher oder wähle das PDF. Die App liest Datum, Nummer und Preis heraus, du prüfst danach alles.</p>
    <label class="f" style="margin-top:0"><span>Text der Mail</span><textarea class="i" name="txt" rows="7" placeholder="Hier einfügen …" style="min-height:150px"></textarea></label>
    <label class="btn t" style="margin-top:10px">${ic("doc")}<span id="rdF">PDF oder Mail-Datei wählen</span><input type="file" hidden accept="application/pdf,.pdf,.eml,message/rfc822,text/plain,.txt" data-rdf="1"></label>
    <p class="xs muted" style="margin:10px 4px 0">Alles bleibt auf deinem Gerät. Nichts wird an fremde Dienste geschickt.</p>`,
    onOpen: r => r.querySelector("[data-rdf]").addEventListener("change", async e => {
      file = e.target.files[0] || null; if (!file) return;
      r.querySelector("#rdF").textContent = file.name;
      try { const t = await fileText(file); if (t && !fv(r, "txt")) r.querySelector('[name="txt"]').value = t.slice(0, 20000); if (!t) toast("Aus dieser Datei ließ sich kein Text lesen. Bitte den Text einfügen."); }
      catch (err) { toast("Datei konnte nicht gelesen werden"); }
    }),
    save: async r => {
      const txt = fv(r, "txt");
      if (!txt) { toast("Bitte Text einfügen oder eine Datei wählen"); return false; }
      const t = trip(), pre = parseBooking(txt, { year: +t.d0.slice(0, 4), cur: isFx(FX.code) ? FX.code : "EUR" });
      if (!pre.found.length) { toast("Nichts erkannt. Bitte von Hand eintragen."); }
      if (file && /pdf/i.test(file.type || file.name)) { try { pre.files = [await addFile(file)]; } catch (e) { } }
      setTimeout(() => bookSheet(null, pre), 260);
    }
  });
}
function stayIn(x) { return ([k, l, ph]) => `<label class="f"><span>${esc(l)}</span><input class="i" name="s_${k}" value="${esc(x[k] || "")}"${ph ? ` placeholder="${esc(ph)}"` : ""} autocomplete="off" autocapitalize="off" spellcheck="false"></label>`; }
A.addleg = el => { const box = el.closest(".sh-b").querySelector("#legs"); const i = box.querySelectorAll("[data-leg]").length; box.insertAdjacentHTML("beforeend", legRow({}, i)); };
export { saveUI, S, closeSheet };
