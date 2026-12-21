/* Länder-Vorschläge beim Anlegen einer Reise (F28) und Länder für die Statistik (F27).
   Je Land: Name, Haupt-Zeitzone, Währung (nur Währungen mit EZB-Kurs, sonst Euro oder US-Dollar,
   wie sie Reisende dort meist nutzen), Name für die Uhr, Notrufnummer, weitere Nummern,
   Steuer, die an der Kasse auf den Preis dazukommt (Prozent, 0 = im Preis enthalten), Hinweis zur Steuer.
   Stand Dezember 2026. Steuersätze ändern sich: in der App sind es nur Vorschläge zum Anpassen. */
import { CEN } from "./worldmap.js";

export const LANDS = {
  AT: ["Österreich", "Europe/Vienna", "EUR", "Wien", "112", "Rettung 144, Polizei 133"],
  DE: ["Deutschland", "Europe/Berlin", "EUR", "Berlin", "112", "Polizei 110"],
  CH: ["Schweiz", "Europe/Zurich", "CHF", "Zürich", "112", "Polizei 117, Rettung 144"],
  IT: ["Italien", "Europe/Rome", "EUR", "Rom", "112", ""],
  FR: ["Frankreich", "Europe/Paris", "EUR", "Paris", "112", "Rettung 15, Polizei 17"],
  ES: ["Spanien", "Europe/Madrid", "EUR", "Madrid", "112", ""],
  PT: ["Portugal", "Europe/Lisbon", "EUR", "Lissabon", "112", ""],
  GR: ["Griechenland", "Europe/Athens", "EUR", "Athen", "112", ""],
  HR: ["Kroatien", "Europe/Zagreb", "EUR", "Zagreb", "112", ""],
  SI: ["Slowenien", "Europe/Ljubljana", "EUR", "Ljubljana", "112", ""],
  HU: ["Ungarn", "Europe/Budapest", "HUF", "Budapest", "112", ""],
  CZ: ["Tschechien", "Europe/Prague", "CZK", "Prag", "112", ""],
  SK: ["Slowakei", "Europe/Bratislava", "EUR", "Bratislava", "112", ""],
  PL: ["Polen", "Europe/Warsaw", "PLN", "Warschau", "112", ""],
  NL: ["Niederlande", "Europe/Amsterdam", "EUR", "Amsterdam", "112", ""],
  BE: ["Belgien", "Europe/Brussels", "EUR", "Brüssel", "112", ""],
  LU: ["Luxemburg", "Europe/Luxembourg", "EUR", "Luxemburg", "112", ""],
  DK: ["Dänemark", "Europe/Copenhagen", "DKK", "Kopenhagen", "112", ""],
  SE: ["Schweden", "Europe/Stockholm", "SEK", "Stockholm", "112", ""],
  NO: ["Norwegen", "Europe/Oslo", "NOK", "Oslo", "112", "Polizei 112, Rettung 113, Feuerwehr 110"],
  FI: ["Finnland", "Europe/Helsinki", "EUR", "Helsinki", "112", ""],
  EE: ["Estland", "Europe/Tallinn", "EUR", "Tallinn", "112", ""],
  LV: ["Lettland", "Europe/Riga", "EUR", "Riga", "112", ""],
  LT: ["Litauen", "Europe/Vilnius", "EUR", "Vilnius", "112", ""],
  IS: ["Island", "Atlantic/Reykjavik", "ISK", "Reykjavík", "112", ""],
  IE: ["Irland", "Europe/Dublin", "EUR", "Dublin", "112", "auch 999"],
  GB: ["Großbritannien", "Europe/London", "GBP", "London", "999", "112 geht auch"],
  MT: ["Malta", "Europe/Malta", "EUR", "Valletta", "112", ""],
  CY: ["Zypern", "Asia/Nicosia", "EUR", "Nikosia", "112", ""],
  RO: ["Rumänien", "Europe/Bucharest", "RON", "Bukarest", "112", ""],
  BG: ["Bulgarien", "Europe/Sofia", "EUR", "Sofia", "112", ""],
  ME: ["Montenegro", "Europe/Podgorica", "EUR", "Podgorica", "112", ""],
  TR: ["Türkei", "Europe/Istanbul", "TRY", "Istanbul", "112", ""],
  US: ["USA", "America/New_York", "USD", "New York", "911", "", 8, "Sales Tax je nach Bundesstaat und Stadt, meist 6 bis 10 %, kommt an der Kasse dazu"],
  CA: ["Kanada", "America/Toronto", "CAD", "Toronto", "911", "", 13, "Steuer kommt an der Kasse dazu, je nach Provinz 5 bis 15 %"],
  MX: ["Mexiko", "America/Mexico_City", "MXN", "Mexiko-Stadt", "911", ""],
  CU: ["Kuba", "America/Havana", "EUR", "Havanna", "106", "Polizei 106, Rettung 104"],
  DO: ["Dominikanische Republik", "America/Santo_Domingo", "USD", "Santo Domingo", "911", ""],
  CR: ["Costa Rica", "America/Costa_Rica", "USD", "San José", "911", ""],
  BR: ["Brasilien", "America/Sao_Paulo", "BRL", "São Paulo", "190", "Polizei 190, Rettung 192, Feuerwehr 193"],
  AR: ["Argentinien", "America/Argentina/Buenos_Aires", "USD", "Buenos Aires", "911", ""],
  CL: ["Chile", "America/Santiago", "EUR", "Santiago", "133", "Polizei 133, Rettung 131"],
  PE: ["Peru", "America/Lima", "USD", "Lima", "105", ""],
  JP: ["Japan", "Asia/Tokyo", "JPY", "Tokio", "110", "Polizei 110, Rettung und Feuerwehr 119"],
  KR: ["Südkorea", "Asia/Seoul", "KRW", "Seoul", "112", "Polizei 112, Rettung 119"],
  CN: ["China", "Asia/Shanghai", "CNY", "Peking", "110", "Polizei 110, Rettung 120"],
  HK: ["Hongkong", "Asia/Hong_Kong", "HKD", "Hongkong", "999", ""],
  TW: ["Taiwan", "Asia/Taipei", "EUR", "Taipeh", "110", "Polizei 110, Rettung 119"],
  SG: ["Singapur", "Asia/Singapore", "SGD", "Singapur", "999", "Polizei 999, Rettung 995", 0, "Restaurants oft mit „++“: 10 % Service und 9 % GST kommen dazu"],
  MY: ["Malaysia", "Asia/Kuala_Lumpur", "MYR", "Kuala Lumpur", "999", ""],
  TH: ["Thailand", "Asia/Bangkok", "THB", "Bangkok", "191", "Rettung 1669, Touristenpolizei 1155", 0, "Hotels und Restaurants oft mit „++“: 10 % Service und 7 % MwSt. kommen dazu"],
  VN: ["Vietnam", "Asia/Ho_Chi_Minh", "EUR", "Saigon", "113", "Polizei 113, Rettung 115"],
  ID: ["Indonesien", "Asia/Makassar", "IDR", "Bali", "112", "Polizei 110, Rettung 118", 0, "Restaurants oft mit „++“: Service und Steuer kommen dazu"],
  PH: ["Philippinen", "Asia/Manila", "PHP", "Manila", "911", ""],
  IN: ["Indien", "Asia/Kolkata", "INR", "Delhi", "112", ""],
  LK: ["Sri Lanka", "Asia/Colombo", "EUR", "Colombo", "119", "Polizei 119, Rettung 1990"],
  MV: ["Malediven", "Indian/Maldives", "USD", "Malé", "119", "Polizei 119, Rettung 102", 0, "Resorts oft mit „++“: 10 % Service und 17 % Tourismussteuer kommen dazu"],
  AE: ["Vereinigte Arabische Emirate", "Asia/Dubai", "EUR", "Dubai", "999", "Polizei 999, Rettung 998"],
  OM: ["Oman", "Asia/Muscat", "EUR", "Maskat", "9999", ""],
  IL: ["Israel", "Asia/Jerusalem", "ILS", "Tel Aviv", "100", "Polizei 100, Rettung 101"],
  JO: ["Jordanien", "Asia/Amman", "EUR", "Amman", "911", ""],
  EG: ["Ägypten", "Africa/Cairo", "EUR", "Kairo", "122", "Polizei 122, Rettung 123"],
  MA: ["Marokko", "Africa/Casablanca", "EUR", "Marrakesch", "19", "Polizei 19, Rettung 15"],
  TN: ["Tunesien", "Africa/Tunis", "EUR", "Tunis", "197", "Polizei 197, Rettung 190"],
  ZA: ["Südafrika", "Africa/Johannesburg", "ZAR", "Kapstadt", "10111", "Polizei 10111, Rettung 10177, vom Handy 112"],
  NA: ["Namibia", "Africa/Windhoek", "ZAR", "Windhoek", "10111", ""],
  KE: ["Kenia", "Africa/Nairobi", "USD", "Nairobi", "999", "auch 112"],
  TZ: ["Tansania", "Africa/Dar_es_Salaam", "USD", "Sansibar", "112", ""],
  MU: ["Mauritius", "Indian/Mauritius", "EUR", "Mauritius", "999", "Polizei 999, Rettung 114"],
  SC: ["Seychellen", "Indian/Mahe", "EUR", "Seychellen", "999", ""],
  AU: ["Australien", "Australia/Sydney", "AUD", "Sydney", "000", "vom Handy auch 112"],
  NZ: ["Neuseeland", "Pacific/Auckland", "NZD", "Auckland", "111", ""]
};
/* Genauer je Zeitzone (Kanada nach Provinz, US-Regionen), überschreibt Steuer und Hinweis des Landes */
const TZ_TAX = {
  "America/Vancouver": [5, "British Columbia: im Restaurant 5 % GST, im Laden 12 % (GST und PST)"],
  "America/Edmonton": [5, "Alberta: nur 5 % GST, keine Provinzsteuer"],
  "America/Toronto": [13, "Ontario 13 % HST, Québec 14,975 %"],
  "America/Halifax": [14, "Nova Scotia 14 % HST, New Brunswick, Neufundland und PEI 15 %"]
};
/* Welche Zeitzonen der Auswahl zu welchem Land gehören (für alte Reisen ohne Land) */
const TZ_LAND = {
  "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Toronto": "CA", "America/Halifax": "CA",
  "America/Los_Angeles": "US", "America/Denver": "US", "America/Phoenix": "US", "America/Chicago": "US", "America/New_York": "US", "America/Anchorage": "US", "Pacific/Honolulu": "US",
  "Australia/Perth": "AU", "Australia/Sydney": "AU", "Atlantic/Canary": "ES", "Asia/Kolkata": "IN", "Asia/Makassar": "ID"
};
/* Alle Länder der Welt (Weltkarte, Reise-Länder): Namen der 72 bekannten aus LANDS, die übrigen vom Browser (Intl) */
let DN = null; try { DN = new Intl.DisplayNames(["de"], { type: "region" }); } catch (e) { }
const NAME_FIX = { XK: "Kosovo", PS: "Palästina", TF: "Französische Süd- und Antarktisgebiete" };
export const landName = c => {
  if (!c) return "";
  if (LANDS[c]) return LANDS[c][0];
  if (NAME_FIX[c]) return NAME_FIX[c];
  try { const n = DN && DN.of(c); if (n && n !== c) return n; } catch (e) { }
  return c;
};
/** Land einer Zeitzone (Vorschlag), "" wenn nicht eindeutig (z. B. Mitteleuropa) */
export function landOfTz(tz) {
  if (TZ_LAND[tz]) return TZ_LAND[tz];
  const hit = Object.keys(LANDS).filter(k => LANDS[k][1] === tz);
  return hit.length === 1 ? hit[0] : "";
}
/** Vorschlag für ein Land und optional eine genauere Zeitzone */
export function landSuggest(c, tz) {
  const L = LANDS[c]; if (!L) return null;
  const [n, tz0, cur, clock, sos, sosx, tax = 0, hint = ""] = L, z = TZ_TAX[tz || tz0];
  return { c, n, tz: tz0, cur, clock, sos, sosx, tax: z ? z[0] : tax, hint: z ? z[1] : hint || (tax ? "" : "Steuer ist im Preis enthalten") };
}
/** Länder alphabetisch für Auswahllisten */
export const landList = () => Object.keys(LANDS).sort((a, b) => LANDS[a][0].localeCompare(LANDS[b][0], "de"));
/** Alle Länder der Weltkarte (rund 235 inkl. Gebiete wie Grönland), alphabetisch */
export const landListAll = () => [...new Set(Object.keys(CEN).concat(Object.keys(LANDS)))].sort((a, b) => landName(a).localeCompare(landName(b), "de"));
/** Länder einer Reise (cfg „trip“): Hauptland zuerst, dann weitere (cfg.lands), ohne Doppelte */
export function tripLands(c) {
  const a = [c && (c.land || landOfTz(c.awayTz || ""))].concat(Array.isArray(c && c.lands) ? c.lands : []);
  return [...new Set(a.filter(x => typeof x === "string" && /^[A-Z]{2}$/.test(x)))];
}
