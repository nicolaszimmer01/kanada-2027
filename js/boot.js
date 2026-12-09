/* Kanada 2027 · Läuft vor allem anderen.
   1. Nie eingebettet in fremden Seiten anzeigen (Schutz vor untergeschobenen Klicks).
   2. Farbe des gewählten Themes sofort setzen, damit beim Start nichts aufblitzt. */
(function () {
  if (window.top !== window.self) { document.documentElement.style.display = "none"; return; }
  var bg = { wald: "#1F3B2D", moos: "#2D3A2B", erde: "#3B2F2A", beere: "#3A2433", ahorn: "#2E1F1B", lavendel: "#2C2840", ozean: "#1E3240", nacht: "#1C2128", sand: "#F8F0E1", salbei: "#FFF7EA", rose: "#FBF1F1", gletscher: "#EEF4F7" };
  try {
    var me = JSON.parse(localStorage.getItem("k27d.me") || '""'), t = JSON.parse(localStorage.getItem("k27d.theme") || "null");
    if (!bg[t]) t = me === "A" ? "beere" : "wald";
    document.documentElement.style.background = bg[t];
    document.querySelector('meta[name="theme-color"]').content = bg[t];
  } catch (e) { }
})();
