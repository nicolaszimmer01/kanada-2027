/* Feste Texte: Einreise und Verkehr (allgemeine Hinweise, ohne Gewähr) */
const ETA = "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html";
const CBSA = "https://www.cbsa-asfc.gc.ca/travel-voyage/menu-eng.html";
const a = (href, t) => `<a href="${href}" target="_blank" rel="noopener">${t}</a>`;

export const INFO = {
  ein: `<h4>Vor dem Flug</h4><ul>
<li>Für den Flug nach Kanada braucht jede Person eine <b>eTA</b>. Sie ist mit dem Reisepass verknüpft, den ihr bei der Beantragung angebt.</li>
<li>Nur über die offizielle Seite der kanadischen Regierung beantragen, nicht über Vermittler.</li>
<li>Der Pass muss für den ganzen Aufenthalt gültig sein.</li></ul>
<h4>Bei der Ankunft</h4><ul>
<li>Die Zollerklärung macht ihr am Automaten oder vorab digital (Advance Declaration, an vielen Flughäfen möglich).</li>
<li>Der Beamte fragt meist nach Zweck, Dauer und Unterkunft. Hotelbuchung und Rückflug griffbereit haben.</li></ul>
<h4>Was angeben</h4><ul>
<li><b>Alle Lebensmittel</b>, Pflanzen und tierischen Produkte angeben, auch Snacks. Fleisch und Milchprodukte sind oft nicht erlaubt.</li>
<li>Bargeld ab 10.000 CA$ pro Person.</li>
<li>Zollfrei pro Erwachsenem: entweder 1,5 l Wein, 1,14 l Spirituosen oder 8,5 l Bier; 200 Zigaretten; Geschenke bis 60 CA$ je Geschenk.</li></ul>
<p class="xs muted" style="margin-top:14px">Stand Dezember 2026. Bitte vor Abflug auf ${a(CBSA, "cbsa-asfc.gc.ca")} und ${a(ETA, "canada.ca")} prüfen.</p>`,
  ver: `<h4>Wichtige Regeln in Alberta</h4><ul>
<li><b>Rechts abbiegen bei Rot</b> ist erlaubt, nach vollem Stopp und wenn kein Schild es verbietet.</li>
<li><b>Schulbus mit roten Blinklichtern:</b> in beiden Richtungen anhalten, bis die Lichter aus sind.</li>
<li><b>4-Way-Stop:</b> Wer zuerst angehalten hat, fährt zuerst. Bei Gleichstand hat rechts Vorrang.</li>
<li><b>Tempo</b> in km/h: Stadt meist 50, Landstraße 80 bis 100, Highway bis 110. In Schul- und Spielzonen deutlich weniger.</li>
<li><b>Alkohol:</b> Schon ab 0,5 Promille drohen in Alberta Strafen und Führerscheinentzug. Am besten 0,0.</li>
<li><b>Handy am Steuer</b> ist verboten, nur freihändig.</li>
<li>Einsatzfahrzeuge mit Blaulicht: rechts ranfahren und anhalten. Beim Vorbeifahren an stehenden Einsatz- oder Pannenfahrzeugen langsamer werden.</li>
<li>An Tankstellen oft erst zahlen, dann tanken. Benzin heißt „Regular“.</li>
<li>Wildtiere auf der Straße: langsam fahren, nicht aussteigen, nicht füttern.</li></ul>
<p class="xs muted" style="margin-top:14px">Stand Dezember 2026, ohne Gewähr. Die Mietwagenfirma gibt bei der Abholung weitere Hinweise.</p>`
};
