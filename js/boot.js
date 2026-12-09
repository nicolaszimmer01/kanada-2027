/* Reisen · Läuft vor allem anderen.
   1. Nie eingebettet in fremden Seiten anzeigen (Schutz vor untergeschobenen Klicks).
   2. Hintergrund des gewählten Erscheinungsbilds sofort setzen, damit beim Start nichts aufblitzt. */
(function () {
  if (window.top !== window.self) { document.documentElement.style.display = "none"; return; }
  var bg = { wald: "#1F3B2D", moos: "#2D3A2B", erde: "#3B2F2A", beere: "#3A2433", ahorn: "#2E1F1B", lavendel: "#2C2840", ozean: "#1E3240", nacht: "#1C2128", sand: "#F8F0E1", salbei: "#FFF7EA", rose: "#FBF1F1", gletscher: "#EEF4F7" };
  try {
    var me = JSON.parse(localStorage.getItem("k27d.me") || '""'), t = JSON.parse(localStorage.getItem("k27d.theme") || "null");
    if (!bg[t]) t = me === "A" ? "beere" : "wald";
    var look = JSON.parse(localStorage.getItem("k27d.look") || "null") || {}, c = bg[t];
    if (look.style === "farbig") { if (bg[look.theme]) c = bg[look.theme]; }
    else c = look.mode === "dunkel" || (look.mode !== "hell" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) ? "#000000" : "#F2F2F7";
    document.documentElement.style.background = c;
    document.querySelector('meta[name="theme-color"]').content = c;
  } catch (e) { }
})();
