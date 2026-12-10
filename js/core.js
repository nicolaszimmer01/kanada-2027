/* Reisen · Grundlagen: Helfer, Symbole, Farbthemen, feste Listen */
export const VERSION = "2.3.0";

/* ---------- Text, Datum, Geld ---------- */
export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const pad = n => String(n).padStart(2, "0");
export function todayISO(d = new Date()) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
export const fD = s => s ? s.slice(8, 10) + "." + s.slice(5, 7) + "." + s.slice(0, 4) : "";
export const fDs = s => s ? s.slice(8, 10) + "." + s.slice(5, 7) + "." : "";
export const fT = s => s && s.length > 11 ? s.slice(11, 16) : "";
const WD = ["So.", "Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa."];
const WDL = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const MON = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const wd = s => WD[new Date(s.slice(0, 10) + "T12:00:00").getDay()];
export const wdl = s => WDL[new Date(s.slice(0, 10) + "T12:00:00").getDay()];
export const fLong = s => s ? `${wd(s)} ${+s.slice(8, 10)}. ${MON[+s.slice(5, 7) - 1]}` : "";
export function dd(a, b) { return Math.round((new Date(b.slice(0, 10) + "T12:00:00") - new Date(a.slice(0, 10) + "T12:00:00")) / 864e5); }
export function addDays(s, n) { const d = new Date(s.slice(0, 10) + "T12:00:00"); d.setDate(d.getDate() + n); return todayISO(d); }
export function rel(due) {
  if (!due) return ["", ""];
  const n = dd(todayISO(), due);
  if (n === 0) return ["heute fällig", "w"];
  if (n === 1) return ["morgen fällig", "w"];
  if (n > 1) return ["in " + n + " Tagen", n <= 7 ? "w" : ""];
  return [(n === -1 ? "seit gestern" : "seit " + (-n) + " Tagen") + " überfällig", "r"];
}
/** ISO mit Offset ("2027-01-15T09:00+01:00") in ein Date verwandeln, robust auch für Safari. */
export function pdt(s) {
  if (!s) return null;
  let x = String(s).trim().replace(" ", "T");
  x = x.replace(/T(\d\d:\d\d)(?=[+-]|Z|$)/, "T$1:00");
  x = x.replace(/(\.\d{3})\d+/, "$1");
  x = x.replace(/([+-]\d\d)$/, "$1:00");
  const d = new Date(x);
  return isNaN(d) ? null : d;
}
export function tzTime(s, tz) { const d = s instanceof Date ? s : pdt(s); return d ? new Intl.DateTimeFormat("de-AT", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d) : ""; }
export const nf = (v, d = 2) => (+v || 0).toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d });
/* Währungen: Zuhause immer Euro, je Reise eine Fremdwährung (FX, beim Öffnen der Reise gesetzt) */
export const CUR = {
  EUR: ["€", "Euro (keine Fremdwährung)"], USD: ["US$", "US-Dollar"], CAD: ["CA$", "Kanadischer Dollar"], GBP: ["£", "Britisches Pfund"],
  CHF: ["CHF", "Schweizer Franken"], AUD: ["A$", "Australischer Dollar"], NZD: ["NZ$", "Neuseeland-Dollar"], JPY: ["¥", "Japanischer Yen"],
  NOK: ["NOK", "Norwegische Krone"], SEK: ["SEK", "Schwedische Krone"], DKK: ["DKK", "Dänische Krone"], ISK: ["ISK", "Isländische Krone"],
  CZK: ["Kč", "Tschechische Krone"], HUF: ["Ft", "Forint"], PLN: ["zł", "Złoty"], RON: ["lei", "Rumänischer Leu"], BGN: ["лв", "Lew"],
  TRY: ["₺", "Türkische Lira"], THB: ["฿", "Baht"], SGD: ["S$", "Singapur-Dollar"], HKD: ["HK$", "Hongkong-Dollar"], CNY: ["¥", "Renminbi"],
  KRW: ["₩", "Won"], INR: ["₹", "Rupie"], IDR: ["Rp", "Rupiah"], MYR: ["RM", "Ringgit"], PHP: ["₱", "Philippinischer Peso"],
  MXN: ["MX$", "Mexikanischer Peso"], BRL: ["R$", "Real"], ZAR: ["R", "Rand"], ILS: ["₪", "Schekel"]
};
export const FX = { code: "CAD", sym: "CA$" };
export function setFx(c) { FX.code = CUR[c] ? c : "EUR"; FX.sym = CUR[FX.code][0]; }
/** Betrag in Fremdwährung (nicht Euro)? */
export const isFx = c => !!c && c !== "EUR";
export const curSym = c => (CUR[c] ? CUR[c][0] : c || "€");
export const eur = v => nf(v, 0) + " €", eur2 = v => nf(v) + " €";
export const cad = v => FX.code === "EUR" ? "" : nf(v, 0) + " " + FX.sym, cad2 = v => FX.code === "EUR" ? "" : nf(v) + " " + FX.sym;
export const money = (v, cur, d = 2) => isFx(cur) ? nf(v, d) + " " + curSym(cur) : nf(v, d) + " €";
/** Stunden, die eine Zeitzone an einem Tag vor UTC liegt */
export function tzOffsetH(tz, iso) {
  try {
    const d = new Date((iso || todayISO()).slice(0, 10) + "T12:00:00Z");
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
    const g = k => +p.find(x => x.type === k).value;
    return Math.round((Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - d.getTime()) / 18e5) / 2;
  } catch (e) { return 0; }
}
export function parseAmt(s) {
  s = String(s == null ? "" : s).trim().replace(/\s/g, "").replace(/€|CA\$|\$/g, "");
  if (!s) return NaN;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return parseFloat(s);
}
export const uid = p => (p || "u") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function debounce(f, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }
export const plural = (n, one, many) => n + " " + (n === 1 ? one : many);

/* ---------- Symbole (SF-Symbols-ähnlich, 24er Raster) ---------- */
const P = {
  house: '<path d="M3.5 10.6 12 3.8l8.5 6.8"/><path d="M5.6 9.1v10.2c0 .4.3.7.7.7H10v-5.3h4V20h3.7c.4 0 .7-.3.7-.7V9.1"/>',
  checklist: '<rect x="3.5" y="3.5" width="17" height="17" rx="5.2"/><path d="m8.2 12.3 2.6 2.6 5-5.7"/>',
  wallet: '<rect x="2.8" y="5.8" width="18.4" height="13.6" rx="3.6"/><path d="M2.8 10h18.4M6.8 15.2h3.6"/>',
  suitcase: '<rect x="3.5" y="7.5" width="17" height="12.2" rx="3"/><path d="M9 7.5V5.7c0-.6.5-1.1 1.1-1.1h3.8c.6 0 1.1.5 1.1 1.1v1.8M8.2 7.5v12.2M15.8 7.5v12.2"/>',
  more: '<circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/>',
  plane: '<path d="M21 15.6v-1.7l-7.6-4.6V4.7a1.4 1.4 0 0 0-2.8 0v4.6L3 13.9v1.7l7.6-2.3v4.4l-2 1.5v1.4l3.4-1 3.4 1v-1.4l-2-1.5v-4.4z"/>',
  bed: '<path d="M3 18.8V6.4M3 14.2h18v4.6"/><path d="M21 14.2v-2.4a3 3 0 0 0-3-3h-6.6v5.4"/><circle cx="7" cy="10.9" r="1.9"/>',
  car: '<path d="M3.5 16.6v-3.9l2.1-5c.3-.7 1-1.2 1.7-1.2h9.4c.7 0 1.4.5 1.7 1.2l2.1 5v3.9z"/><path d="M3.5 12.7h17M5 16.6v2M19 16.6v2"/><circle cx="7.4" cy="14.7" r=".5"/><circle cx="16.6" cy="14.7" r=".5"/>',
  parking: '<rect x="4" y="4" width="16" height="16" rx="4.6"/><path d="M10 16.6V7.4h3a2.7 2.7 0 0 1 0 5.4h-3"/>',
  shield: '<path d="M12 3.3 4.8 6v5.6c0 4.3 3 7.6 7.2 9.1 4.2-1.5 7.2-4.8 7.2-9.1V6z"/><path d="m9 12 2.2 2.2 4.1-4.2"/>',
  tag: '<path d="M3.8 12.6V4.8c0-.6.4-1 1-1h7.8l7.6 7.6c.6.6.6 1.4 0 2l-6.8 6.8c-.6.6-1.4.6-2 0z"/><circle cx="8.3" cy="8.3" r="1.4"/>',
  doc: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M9 13h6M9 16.5h4"/>',
  idcard: '<rect x="3.2" y="5.5" width="17.6" height="13" rx="3"/><circle cx="8.8" cy="11" r="2"/><path d="M5.6 16c.5-1.5 1.7-2.3 3.2-2.3s2.7.8 3.2 2.3M14.5 10h3.6M14.5 13.5h2.6"/>',
  sos: '<path d="M10.3 4.6 2.8 17.6a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.6a2 2 0 0 0-3.4 0z"/><path d="M12 9.6v4.4M12 17.2v.1"/>',
  phone: '<path d="M6.6 3.8h2.6l1.5 4.3-2 1.3a10.5 10.5 0 0 0 5.9 5.9l1.3-2 4.3 1.5v2.6c0 1-.9 1.8-1.9 1.8A15.6 15.6 0 0 1 4.8 5.7c0-1 .8-1.9 1.8-1.9z"/>',
  cart: '<path d="M3 4.6h2.3l2.2 10.6h10.3l2.2-7.6H6.3"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  fx: '<path d="M4.5 8.6h14L15 5.1M19.5 15.4h-14l3.5 3.5"/>',
  share: '<path d="M12 14.8V3.8M8 7.6l4-4 4 4"/><path d="M8.6 10.4H7a2 2 0 0 0-2 2v6.4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.4a2 2 0 0 0-2-2h-1.6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4.9a7.5 7.5 0 0 0-2.6-1.5L14 2.4h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.4l-2.4-.9-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-.9a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4.9 2-3.4z"/>',
  map: '<path d="M9 4.6 3.5 6.7v12.9L9 17.5l6 2.1 5.5-2.1V4.6L15 6.7z"/><path d="M9 4.6v12.9M15 6.7v12.9"/>',
  pin: '<path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  copy: '<rect x="8.6" y="8.6" width="11.4" height="11.4" rx="2.6"/><path d="M15.4 8.6V6.2a2 2 0 0 0-2-2H6.2a2 2 0 0 0-2 2v7.2a2 2 0 0 0 2 2h2.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.6" rx="3.6"/><path d="M3.5 10h17M8 3v3.6M16 3v3.6"/>',
  calplus: '<rect x="3.5" y="5" width="17" height="15.6" rx="3.6"/><path d="M3.5 10h17M8 3v3.6M16 3v3.6M12 12.6v5M9.5 15.1h5"/>',
  clip: '<path d="m20 11.5-7.9 7.9a5 5 0 0 1-7.1-7.1l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.4-7.4"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  trash: '<path d="M4.5 6.6h15M9.5 6.6V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.8M6.5 6.6l.9 12.3c.1 1 .9 1.7 1.9 1.7h5.4c1 0 1.8-.7 1.9-1.7l.9-12.3"/>',
  pencil: '<path d="m14.6 5.4 4 4M4 20l1-4.6L15.9 4.5c.7-.7 2-.7 2.7 0l.9.9c.7.7.7 2 0 2.7L8.6 19z"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.6 4.6"/>',
  left: '<path d="M15 4.6 7.6 12l7.4 7.4"/>', right: '<path d="m9 4.6 7.4 7.4L9 19.4"/>',
  down: '<path d="m4.6 9 7.4 7.4L19.4 9"/>', up: '<path d="M4.6 15 12 7.6l7.4 7.4"/>',
  plus: '<path d="M12 4.8v14.4M4.8 12h14.4"/>', minus: '<path d="M4.8 12h14.4"/>', x: '<path d="m6.2 6.2 11.6 11.6M17.8 6.2 6.2 17.8"/>', check: '<path d="m5 12.6 4.6 4.5L19 7.6"/>',
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.1 2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  scan: '<path d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8M16 4h1.5A2.5 2.5 0 0 1 20 6.5V8M20 16v1.5a2.5 2.5 0 0 1-2.5 2.5H16M8 20H6.5A2.5 2.5 0 0 1 4 17.5V16"/><path d="M8 9h8M8 12h8M8 15h5"/>',
  bubble: '<path d="M5.5 5h13A1.5 1.5 0 0 1 20 6.5v8.5a1.5 1.5 0 0 1-1.5 1.5H12l-4.5 3.5v-3.5h-2A1.5 1.5 0 0 1 4 15V6.5A1.5 1.5 0 0 1 5.5 5z"/>',
  camera: '<path d="M4 8.6c0-1.1.9-2 2-2h2l1.5-2h5l1.5 2h2c1.1 0 2 .9 2 2V18c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2z"/><circle cx="12" cy="13" r="3.6"/>',
  photo: '<rect x="3.5" y="4.6" width="17" height="15" rx="3"/><circle cx="9" cy="9.6" r="1.6"/><path d="m4 17.5 4.8-4.8 3.4 3.4 2.6-2.6 5.2 5.2"/>',
  backpack: '<path d="M6.8 9a5.2 5.2 0 0 1 10.4 0v10.2c0 .8-.7 1.4-1.5 1.4H8.3c-.8 0-1.5-.6-1.5-1.4z"/><path d="M9.6 5.2V4.8a2.4 2.4 0 0 1 4.8 0v.4M9.6 13.6h4.8v3H9.6z"/>',
  person: '<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/>',
  people: '<circle cx="9" cy="8.4" r="3.2"/><path d="M3.2 19a5.8 5.8 0 0 1 11.6 0"/><path d="M15.4 5.6a3 3 0 0 1 0 5.6M17.6 13.6a5.6 5.6 0 0 1 3.2 5.4"/>',
  globe: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.6 3.6 5.5 3.6 8.6s-1.2 6-3.6 8.6c-2.4-2.6-3.6-5.5-3.6-8.6S9.6 6 12 3.4z"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4M12 7.8v.1"/>',
  receipt: '<path d="M6 3.5h12v17l-2.5-1.6-2 1.6-1.5-1.2-1.5 1.2-2-1.6L6 20.5z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
  fuel: '<path d="M5 20.5v-15a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v15M4 20.5h11M5 10h9"/><path d="M14 8.5h1.5c.8 0 1.5.7 1.5 1.5v6a1.3 1.3 0 0 0 2.6 0V8.2L17 5.5"/>',
  food: '<path d="M7 3.5v17M4.6 3.5v4.2a2.4 2.4 0 0 0 4.8 0V3.5M17 20.5v-17c-2 1-3 3.5-3 7v3h3"/>',
  basket: '<path d="M3.5 9.6h17l-1.8 9.1a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8z"/><path d="m8 9.6 3-5M16 9.6l-3-5M9.5 13v4M14.5 13v4"/>',
  ticket: '<path d="M3.5 8.6v-2c0-.6.4-1 1-1h15c.6 0 1 .4 1 1v2a2.5 2.5 0 0 0 0 5v3.8c0 .6-.4 1-1 1h-15c-.6 0-1-.4-1-1v-3.8a2.5 2.5 0 0 0 0-5z"/><path d="M14.5 5.6v1.6M14.5 10.2v1.6M14.5 14.8v1.6"/>',
  gift: '<rect x="4" y="9" width="16" height="11.5" rx="2"/><path d="M3 9h18V8c0-.6-.4-1-1-1H4c-.6 0-1 .4-1 1zM12 7v13.5M12 7C10.5 4 7 4 7 5.8 7 7 9 7 12 7zm0 0c1.5-3 5-3 5-1.2C17 7 15 7 12 7z"/>',
  mountain: '<path d="m2.8 19 6.6-11 4 6.4 2.6-3.6L21.2 19z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
  cloud: '<path d="M7.5 18.5H17a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.4 3.3 3.3 0 0 0 .5 6.6z"/>',
  cloudsun: '<path d="M8.6 19h8.2a3.5 3.5 0 0 0 .5-7 4.8 4.8 0 0 0-9.2 1.2 2.9 2.9 0 0 0 .5 5.8z"/><path d="M6.6 10.3A3.4 3.4 0 1 1 11.3 6M8 2.8v1.3M3 7.8h1.3M4.5 4.3l.9.9"/>',
  rain: '<path d="M7.5 15H17a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7.5 15z"/><path d="m9 18-1 2.6M13 18l-1 2.6M17 18l-1 2.6"/>',
  snow: '<path d="M7.5 14.5H17a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.4 3.3 3.3 0 0 0 .5 6.6z"/><path d="M9 18.2v.1M12 20.2v.1M15 18.2v.1M10.5 21.6v.1M13.5 21.6v.1" stroke-width="2.6"/>',
  fog: '<path d="M4 10h16M6 14h12M4 18h16M7 6.4h10"/>',
  storm: '<path d="M7.5 14H17a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7.5 14z"/><path d="m12.6 14-2 3.5h3l-2 3.5"/>',
  locate: '<path d="M20 4 4 11l7 2 2 7z"/>',
  refresh: '<path d="M19.6 12a7.6 7.6 0 1 1-2.2-5.4M19.6 4.4v4.2h-4.2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3.5 3.5l17 17M10 6c.6-.1 1.3-.2 2-.2C18 5.8 21.5 12 21.5 12a17 17 0 0 1-3 3.6M6.4 7.6A16.5 16.5 0 0 0 2.5 12S6 18.2 12 18.2c1.5 0 2.8-.3 4-.9"/>',
  grip: '<path d="M5 9h14M5 15h14"/>',
  logout: '<path d="M14 4.6h3.4a2 2 0 0 1 2 2v10.8a2 2 0 0 1-2 2H14M10 16l-4-4 4-4M6 12h9.4"/>',
  paste: '<rect x="5" y="4.6" width="14" height="16" rx="2.6"/><path d="M9 4.6v-.8c0-.4.3-.8.8-.8h4.4c.5 0 .8.4.8.8v.8M9 12.2l3 3 3-3M12 15.2V8.6"/>',
  wifi: '<path d="M2.6 9a14 14 0 0 1 18.8 0M5.6 12.3a9.5 9.5 0 0 1 12.8 0M8.6 15.5a5 5 0 0 1 6.8 0"/><circle cx="12" cy="18.8" r=".8"/>',
  coffee: '<path d="M4.6 9.6h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.6 11h1.4a2.5 2.5 0 0 1 0 5h-1.8M8 3.6c-.8 1 .8 2 0 3M12 3.6c-.8 1 .8 2 0 3"/>',
  key: '<circle cx="8" cy="15" r="4.4"/><path d="m11.2 11.8 8.3-8.3M16.4 6.6l2.5 2.5M14.4 8.6l2 2"/>',
  gauge: '<path d="M4.4 17a8 8 0 1 1 15.2 0"/><path d="m12 13.2 3.6-4"/>',
  percent: '<path d="M18.6 5.4 5.4 18.6"/><circle cx="7" cy="7" r="2.3"/><circle cx="17" cy="17" r="2.3"/>',
  moon: '<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/>',
  hourglass: '<path d="M6.6 3.5h10.8M6.6 20.5h10.8M7.6 3.5c0 4.6 4.4 5.4 4.4 8.5s-4.4 3.9-4.4 8.5M16.4 3.5c0 4.6-4.4 5.4-4.4 8.5s4.4 3.9 4.4 8.5"/>',
  leaf: '<path d="M12 21v-4.6M12 16.4l-4.6 1.2.8-2.6-4.4-3.4 2-.7-.9-3.6 3 1.2.8-1.7L12 10V3.4"/><path d="M12 16.4l4.6 1.2-.8-2.6 4.4-3.4-2-.7.9-3.6-3 1.2-.8-1.7L12 10"/>',
  bolt: '<path d="M13 3 5.5 13.4h5.6L10.5 21 18.5 10h-5.7z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.8H4.4z"/><path d="M10 20.6a2.2 2.2 0 0 0 4 0"/>',
  sparkle: '<path d="M12 3.5c.6 3.8 2.6 6 6.5 6.6-3.9.6-5.9 2.8-6.5 6.6-.6-3.8-2.6-6-6.5-6.6 3.9-.6 5.9-2.8 6.5-6.6zM18.5 15.5c.3 1.8 1.2 2.7 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.3 2.7-1.2 3-3z"/>',
  palette: '<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7h2.1a4.2 4.2 0 0 0 4.2-4.2c0-4.3-3.9-7.6-8.8-7.6z"/><circle cx="7.6" cy="11.2" r="1.1"/><circle cx="10.4" cy="7.4" r="1.1"/><circle cx="15" cy="7.6" r="1.1"/>',
  bug: '<rect x="8" y="7.5" width="8" height="11.5" rx="4"/><path d="M12 7.5V5M9.3 4.6l1.2 2.2M14.7 4.6l-1.2 2.2M8 11.5H4.5M8 15.5H5M16 11.5h3.5M16 15.5h3M12 11v8"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.6" cy="6.5" r="1"/><circle cx="4.6" cy="12" r="1"/><circle cx="4.6" cy="17.5" r="1"/>',
  timeline: '<path d="M6 3.5v17"/><circle cx="6" cy="7" r="1.8"/><circle cx="6" cy="17" r="1.8"/><path d="M10.5 7h9.5M10.5 17h7"/>',
  download: '<path d="M12 3.8v11M8 11l4 4 4-4M5 19.6h14"/>',
  cloudok: '<path d="M7.5 18.5H17a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.4 3.3 3.3 0 0 0 .5 6.6z"/><path d="m9.4 14 1.8 1.8 3.6-3.6"/>',
  cloudoff: '<path d="M3.5 3.5l17 17M9.3 6.1a5.5 5.5 0 0 1 8.3 4.4 4 4 0 0 1 2.4 6.6M16.5 18.5H7.5A3.3 3.3 0 0 1 7 11.9c0-.8.1-1.6.4-2.3"/>'
};
export function ic(name, cls = "") {
  const f = name === "more" ? " fill" : "";
  return `<svg class="ico${f}${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ""}</svg>`;
}
export const CK = '<svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2L18.5 7.8"/></svg>';

/* ---------- Farbthemen (pro iPhone wählbar) ---------- */
// Reihenfolge: bg, card, sheet, ink, acc, sand, onacc, fc (Klappzahl), fct, r1, r2, r3
export const THEMES = {
  wald: ["Wald", ["#1F3B2D", "#2B4A39", "#24412F", "#F8F0E1", "#AEB79C", "#BFA880", "#1F3B2D", "#14271D", "#F8F0E1", "#AEB79C", "#BFA880", "#DDE7D5"]],
  moos: ["Moos", ["#2D3A2B", "#3B4B37", "#344331", "#E9E1D2", "#9DAE7C", "#B9B09E", "#2D3A2B", "#1F281E", "#E9E1D2", "#9DAE7C", "#C9B37E", "#E9E1D2"]],
  erde: ["Erde", ["#3B2F2A", "#4A3D36", "#43362F", "#F7F1E3", "#A3B27A", "#C9B28A", "#2A2420", "#2A211D", "#F7F1E3", "#A3B27A", "#C9B28A", "#E9E1D2"]],
  beere: ["Beere", ["#3A2433", "#4C3142", "#432A3A", "#FBEFF2", "#E7A9B8", "#D9B38C", "#3A2433", "#24151F", "#FBEFF2", "#E7A9B8", "#D9B38C", "#F3D5DD"]],
  ahorn: ["Ahorn", ["#2E1F1B", "#3F2B25", "#37261F", "#F6ECE4", "#E0957A", "#E2C08D", "#2E1F1B", "#1F1412", "#F6ECE4", "#E0957A", "#E2C08D", "#F1D9C9"]],
  lavendel: ["Lavendel", ["#2C2840", "#3B3654", "#332E4A", "#F4F1FB", "#C3B6E8", "#E6C9A8", "#2C2840", "#1C1A2B", "#F4F1FB", "#C3B6E8", "#E6C9A8", "#E4DDF6"]],
  ozean: ["Ozean", ["#1E3240", "#2A4456", "#243B4B", "#EEF5F8", "#9CC5D8", "#D8C7A6", "#1E3240", "#13212B", "#EEF5F8", "#9CC5D8", "#D8C7A6", "#CFE3EC"]],
  nacht: ["Nacht", ["#1C2128", "#272E37", "#222830", "#ECEFF3", "#A9C0D6", "#D6B98C", "#1C2128", "#12161B", "#ECEFF3", "#A9C0D6", "#D6B98C", "#DDE5EE"]],
  sand: ["Sand", ["#F8F0E1", "#FFFDF8", "#FBF6EC", "#3B2F2A", "#8C7A4E", "#BFA880", "#FFFFFF", "#3B2F2A", "#F8F0E1", "#8C7A4E", "#8A9B63", "#C9A77C"]],
  salbei: ["Salbei", ["#F2F5EE", "#FFFFFF", "#F7F9F4", "#2F3D33", "#5E7F5A", "#C9B28A", "#FFFFFF", "#2F3D33", "#F2F5EE", "#5E7F5A", "#C9B28A", "#8FB08A"]],
  rose: ["Rosé", ["#FBF1F1", "#FFFFFF", "#FFF7F7", "#3A2433", "#B8607A", "#C9A77C", "#FFFFFF", "#3A2433", "#FBF1F1", "#B8607A", "#C9A77C", "#E7A9B8"]],
  gletscher: ["Gletscher", ["#EEF4F7", "#FFFFFF", "#F6FAFC", "#1E3240", "#3F7FA3", "#C9B28A", "#FFFFFF", "#1E3240", "#EEF4F7", "#3F7FA3", "#C9B28A", "#9CC5D8"]]
};
export const LIGHT = new Set(["sand", "salbei", "rose", "gletscher"]);
const TK = ["bg", "card", "sheet", "ink", "acc", "sand", "onacc", "fc", "fct", "r1", "r2", "r3"];
export function applyTheme(key) {
  const t = (THEMES[key] || THEMES.wald)[1];
  const root = document.documentElement, st = root.style;
  root.classList.remove("schlicht");
  SK.forEach(k => st.removeProperty("--" + k));
  TK.forEach((n, i) => st.setProperty("--" + n, t[i]));
  root.classList.toggle("light", LIGHT.has(key));
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = t[0];
}

/* ---------- Erscheinungsbild: „Schlicht“ (Apple-Stil) oder „Farbig“ (die zwölf Farbdesigns) ---------- */
/** Akzentfarben für „Schlicht“: [Name, hell, dunkel] */
export const ACCENTS = {
  wald: ["Wald", "#1E7A4C", "#3CCB7F"], ozean: ["Ozean", "#0A6FD6", "#409CFF"], indigo: ["Indigo", "#5048C8", "#7D7AFF"],
  lavendel: ["Lavendel", "#8944C8", "#BF5AF2"], beere: ["Beere", "#B8336A", "#F0609A"], ahorn: ["Ahorn", "#C2410C", "#FF7A45"],
  sand: ["Sand", "#946A10", "#C9962A"], graphit: ["Graphit", "#48484A", "#8E8E93"]
};
const SCH = {
  hell: { bg: "#F2F2F7", card: "#FFFFFF", sheet: "#F2F2F7", ink: "#000000", mut: "#6C6C70", faint: "#AEAEB2", line: "rgba(60,60,67,.18)", fill: "rgba(118,118,128,.12)", fill2: "rgba(118,118,128,.2)", glass: "rgba(255,255,255,.78)", warn: "#B25000", red: "#D70015", ok: "#248A3D" },
  dunkel: { bg: "#000000", card: "#1C1C1E", sheet: "#1C1C1E", ink: "#FFFFFF", mut: "#98989F", faint: "#636366", line: "rgba(84,84,88,.65)", fill: "rgba(118,118,128,.24)", fill2: "rgba(118,118,128,.36)", glass: "rgba(28,28,30,.72)", warn: "#FF9F0A", red: "#FF453A", ok: "#30D158" }
};
const SK = ["mut", "faint", "line", "fill", "fill2", "glass", "warn", "red", "ok"];
/** Einstellung dieses Geräts: style schlicht|farbig, mode auto|hell|dunkel, acc (Akzent), theme (Farbdesign) */
export const lookGet = () => Object.assign({ style: "schlicht", mode: "auto", acc: "", theme: "" }, dev.get("look", {}));
export function lookSet(p) { dev.set("look", Object.assign(lookGet(), p)); }
export const lookDark = (l = lookGet()) => l.mode === "dunkel" || (l.mode !== "hell" && !!window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
/** Erscheinungsbild anwenden. defAcc/defTheme: Vorgaben je Person, solange nichts gewählt ist */
export function applyLook(defAcc = "wald", defTheme = "wald") {
  const l = lookGet();
  if (l.style === "farbig") return applyTheme(THEMES[l.theme] ? l.theme : (THEMES[dev.get("theme", "")] ? dev.get("theme", "") : defTheme));
  const dark = lookDark(l), P = SCH[dark ? "dunkel" : "hell"], a = ACCENTS[l.acc] || ACCENTS[defAcc] || ACCENTS.wald, acc = a[dark ? 2 : 1];
  const root = document.documentElement, st = root.style;
  root.classList.add("schlicht"); root.classList.toggle("light", !dark);
  const v = { bg: P.bg, card: P.card, sheet: P.sheet, ink: P.ink, acc, sand: acc, onacc: "#FFFFFF", fc: dark ? "#2C2C2E" : "#E5E5EA", fct: P.ink, r1: acc, r2: "#0A84FF", r3: "#FF9500" };
  Object.entries(v).forEach(([k, x]) => st.setProperty("--" + k, x));
  SK.forEach(k => st.setProperty("--" + k, P[k]));
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = P.bg;
}

/* ---------- Feste Listen ---------- */
export const BT = {
  Flug: { icon: "plane", c: "#8FC3DD", cat: "Flüge" },
  Hotel: { icon: "bed", c: "#D2B27C", cat: "Unterkunft" },
  Mietwagen: { icon: "car", c: "#A7BE78", cat: "Mietwagen" },
  Parkplatz: { icon: "parking", c: "#B9A9E6", cat: "Parken" },
  Versicherung: { icon: "shield", c: "#E8A3B4", cat: "Versicherung" },
  Sonstiges: { icon: "tag", c: "#D8C7AE", cat: "Sonstiges" }
};
export const BTO = Object.keys(BT);
/** Farbe je Buchungsart: „Schlicht“ kräftige Systemfarben, „Farbig“ die alten Pastelltöne */
const BTS = { Flug: "#0A84FF", Hotel: "#AF52DE", Mietwagen: "#2E9B4F", Parkplatz: "#5856D6", Versicherung: "#E5245B", Sonstiges: "#636366" };
export const btc = ty => lookGet().style !== "farbig" ? BTS[ty] || BTS.Sonstiges : (BT[ty] || BT.Sonstiges).c;
export const CAT_ICON = {
  "Flüge": "plane", "Unterkunft": "bed", "Mietwagen": "car", "Sprit": "fuel", "Essen und Trinken": "food", "Lebensmittel": "basket",
  "Eintritte und Parks": "ticket", "Parken": "parking", "Versicherung": "shield", "Souvenirs": "gift", "Sonstiges": "tag"
};
export const DEF_LISTS = {
  groups: ["Dokumente", "Versicherung", "Unterkunft", "Auto und Anreise", "Geld", "Technik", "Zuhause"],
  cats: ["Flüge", "Unterkunft", "Mietwagen", "Sprit", "Essen und Trinken", "Lebensmittel", "Eintritte und Parks", "Parken", "Versicherung", "Souvenirs", "Sonstiges"],
  pms: ["Karte", "Bar CA$", "Bar €"], // neue Reisen: Bar in ihrer Währung
  packcats: ["Dokumente und Geld", "Kleidung", "Regen- und Kältekleidung", "Schuhe", "Hygiene", "Medikamente", "Technik", "Handgepäck", "Fürs Auto"]
};
export const CARPH = ["Front", "Heck", "Fahrerseite", "Beifahrerseite", "Felgen und Reifen", "Windschutzscheibe", "Innenraum", "Tankanzeige und km-Stand"];

/* ---------- Wetter (WMO-Codes von Open-Meteo) ---------- */
export function wmo(code) {
  const c = +code;
  if (c === 0) return ["sun", "sonnig"];
  if (c <= 2) return ["cloudsun", "heiter bis wolkig"];
  if (c === 3) return ["cloud", "bewölkt"];
  if (c === 45 || c === 48) return ["fog", "Nebel"];
  if (c >= 51 && c <= 57) return ["rain", "Nieselregen"];
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ["rain", c >= 80 ? "Regenschauer" : "Regen"];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ["snow", "Schnee"];
  if (c >= 95) return ["storm", "Gewitter"];
  return ["cloud", "wechselhaft"];
}

/* ---------- Haptik (iOS 18+: Schalter-Trick, sonst vibrate) ---------- */
let hapEl = null;
export function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(8); return; }
    if (!hapEl) {
      hapEl = document.createElement("label");
      hapEl.className = "sr";
      hapEl.innerHTML = '<input type="checkbox" switch>';
      hapEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(hapEl);
    }
    hapEl.click();
  } catch (e) { /* ohne Haptik weiter */ }
}

/* ---------- Gerät (nur lokal) ---------- */
export const dev = {
  get(k, d) { try { const v = localStorage.getItem("k27d." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("k27d." + k, JSON.stringify(v)); } catch (e) { } }
};
