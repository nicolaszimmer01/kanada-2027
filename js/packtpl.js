/* Reisen · Packlisten-Vorlagen nach Reiseart (nur übliche Packstücke, keine Aktivitäten).
   Eintrag: [Titel, Kategorie, für, Handgepäck, Menge]. für: "B" = jede Person, "G" = gemeinsam.
   Claude befüllt die Vorlagen, in der App kann jede Reise ihre Liste frei ändern. */

const DOC = "Dokumente und Geld", KL = "Kleidung", RK = "Regen- und Kältekleidung", SCH = "Schuhe", HY = "Hygiene", MED = "Medikamente", TEC = "Technik", HB = "Handgepäck", AUTO = "Fürs Auto";
const STR = "Strand und Sonne", WIN = "Winterausrüstung";

/** Für jede Reise */
const BASE = [
  ["Reisepass oder Ausweis", DOC, "B", true],
  ["Bankkarte und Kreditkarte", DOC, "B", true],
  ["Bargeld in Reisewährung", DOC, "G", true],
  ["Buchungsbestätigungen (offline)", DOC, "G", true],
  ["Auslandskrankenversicherung (Karte/Nummer)", DOC, "B", true],
  ["Unterwäsche", KL, "B", false, 7],
  ["Socken", KL, "B", false, 7],
  ["T-Shirts", KL, "B", false, 5],
  ["Lange Hose", KL, "B", false, 2],
  ["Pullover oder Fleecejacke", KL, "B"],
  ["Schlafsachen", KL, "B"],
  ["Bequeme Schuhe", SCH, "B"],
  ["Zahnbürste und Zahnpasta", HY, "B"],
  ["Duschgel und Shampoo", HY, "B"],
  ["Deo", HY, "B"],
  ["Haarbürste oder Kamm", HY, "B"],
  ["Persönliche Medikamente", MED, "B", true],
  ["Reiseapotheke (Pflaster, Schmerzmittel, Desinfektion)", MED, "G"],
  ["Handy", TEC, "B", true],
  ["Handy-Ladekabel", TEC, "B", true],
  ["Powerbank", TEC, "B", true],
  ["Reiseadapter", TEC, "G", true],
  ["Mehrfachsteckdose", TEC, "G"],
  ["Kopfhörer", HB, "B", true],
  ["Trinkflasche (leer durch die Kontrolle)", HB, "B", true],
  ["Flüssigkeiten-Beutel (max. 100 ml je Behälter)", HB, "B", true]
];

const EXTRA = {
  road: [
    ["Führerschein", DOC, "B", true],
    ["Internationaler Führerschein", DOC, "B", true],
    ["Mietwagen-Bestätigung", DOC, "G", true],
    ["Regenjacke", RK, "B"],
    ["Mütze und Handschuhe für kalte Morgen", RK, "B"],
    ["Wanderschuhe", SCH, "B"],
    ["Sandalen oder Hausschuhe", SCH, "B"],
    ["Shorts", KL, "B"],
    ["Sonnencreme", HY, "G"],
    ["Insektenschutz", MED, "G"],
    ["Handyhalterung fürs Auto", AUTO, "G"],
    ["Auto-Ladekabel (USB)", AUTO, "G"],
    ["Offline-Karten auf dem Handy", AUTO, "G"],
    ["Kühltasche", AUTO, "G"],
    ["Snacks für unterwegs", AUTO, "G"],
    ["Müllbeutel fürs Auto", AUTO, "G"],
    ["Feuchttücher", AUTO, "G"],
    ["Sonnenbrille", HB, "B", true],
    ["Tagesrucksack", HB, "B", true]
  ],
  city: [
    ["Öffi-Tickets oder Karten-App", DOC, "G", true],
    ["Bequeme Sneaker", SCH, "B"],
    ["Schickere Schuhe", SCH, "B"],
    ["Ein schickeres Outfit", KL, "B"],
    ["Leichte Jacke", RK, "B"],
    ["Regenschirm (klein)", RK, "B"],
    ["Umhängetasche oder kleiner Rucksack", HB, "B", true],
    ["Sonnenbrille", HB, "B", true],
    ["Taschentücher", HB, "B", true],
    ["Kamera", TEC, "G", true],
    ["Ersatz-Akku und Speicherkarte", TEC, "G", true],
    ["Sonnencreme", HY, "G"],
    ["Blasenpflaster", MED, "G"]
  ],
  beach: [
    ["Badesachen", STR, "B", false, 2],
    ["Strandtuch", STR, "B"],
    ["Sonnencreme (hoher Schutz)", STR, "G"],
    ["After-Sun", STR, "G"],
    ["Sonnenhut oder Kappe", STR, "B"],
    ["Sonnenbrille", STR, "B", true],
    ["Strandtasche", STR, "G"],
    ["Wasserdichte Handyhülle", STR, "G"],
    ["Badeschuhe", SCH, "B"],
    ["Sandalen", SCH, "B"],
    ["Shorts", KL, "B", false, 3],
    ["Leichtes Kleid oder Hemd", KL, "B"],
    ["Leichte Jacke für den Abend", RK, "B"],
    ["Insektenschutz", MED, "G"],
    ["Mittel gegen Magen-Darm", MED, "G"],
    ["Lippenpflege mit Sonnenschutz", HY, "B"],
    ["Buch oder E-Reader", HB, "B", true]
  ],
  winter: [
    ["Winterjacke", RK, "B"],
    ["Mütze", RK, "B"],
    ["Handschuhe", RK, "B"],
    ["Schal oder Halstuch", RK, "B"],
    ["Thermo-Unterwäsche", RK, "B", false, 2],
    ["Warme Socken", KL, "B", false, 4],
    ["Dicker Pullover", KL, "B"],
    ["Winterstiefel", SCH, "B"],
    ["Hausschuhe", SCH, "B"],
    ["Schneehose", WIN, "B"],
    ["Skibrille oder Sonnenbrille", WIN, "B"],
    ["Handwärmer", WIN, "G"],
    ["Lippenpflege", HY, "B"],
    ["Fettcreme gegen Kälte", HY, "G"],
    ["Sonnencreme", HY, "G"],
    ["Thermoskanne", WIN, "G"],
    ["Eiskratzer und Handbesen fürs Auto", AUTO, "G"]
  ]
};

/** Reisearten in der Reihenfolge der Auswahl */
export const PACK_TPLS = [["road", "Roadtrip"], ["city", "Städtereise"], ["beach", "Strand"], ["winter", "Winter"]];

/** Packstücke einer Vorlage als Daten für add("pack", …). Doppelte Titel (Basis + Reiseart) nur einmal. */
export function packTpl(key) {
  if (!EXTRA[key]) return [];
  const seen = new Set(), out = [];
  BASE.concat(EXTRA[key]).forEach(([t, cat, f, hb, q], i) => {
    const k = t.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ t, cat, for: f, hb: !!hb, q: q || 1, buy: false, ord: i });
  });
  return out;
}
/** Kategorien der Vorlage in sinnvoller Reihenfolge (für trip().lists.packcats) */
export function packTplCats(key) { return [...new Set(packTpl(key).map(x => x.cat))]; }
