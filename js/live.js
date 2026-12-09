/* Kanada 2027 · Live-Daten direkt aus dem Netz: EZB-Kurs (Frankfurter), Wetter und Orte (Open-Meteo), Karte (Leaflet) */
import { todayISO, addDays, dev } from "./core.js";
import { cfg, setCfg } from "./store.js";
import { trip, nightPlace } from "./model.js";

export async function refreshRate(force) {
  if (!navigator.onLine) return false;
  if (!force && Date.now() - dev.get("rateAt", 0) < 3 * 3600e3) return false;
  const urls = ["https://api.frankfurter.dev/v1/latest?base=EUR&symbols=CAD", "https://api.frankfurter.app/latest?from=EUR&to=CAD"];
  for (const u of urls) {
    try {
      const res = await fetch(u, { cache: "no-store" });
      if (!res.ok) continue;
      const j = await res.json();
      const v = j && j.rates && j.rates.CAD;
      if (!v) continue;
      dev.set("rateAt", Date.now());
      const r = cfg("rate");
      if (r.v !== v || r.date !== j.date) {
        const hist = Object.assign({}, r.hist || {}); hist[j.date] = v;
        const ks = Object.keys(hist).sort(); while (ks.length > 120) delete hist[ks.shift()];
        setCfg("rate", { v, date: j.date, src: "EZB", at: new Date().toISOString(), hist });
      }
      return true;
    } catch (e) { /* nächster Versuch */ }
  }
  return false;
}

export async function refreshWeather(force) {
  const t = trip(), today = todayISO();
  if (!navigator.onLine || today < t.weatherFrom || today > t.d1) return false;
  if (!force && Date.now() - dev.get("wxAt", 0) < 3 * 3600e3) return false;
  const want = new Map();
  for (let d = today < t.d0 ? t.d0 : today; d <= t.d1 && d <= addDays(today, 15); d = addDays(d, 1)) {
    const p = nightPlace(d) || nightPlace(addDays(d, -1));
    if (!p) continue;
    const k = p.lat.toFixed(2) + "," + p.lng.toFixed(2);
    if (!want.has(k)) want.set(k, { p, days: [] });
    want.get(k).days.push(d);
  }
  if (!want.size) return false;
  const out = Object.assign({}, (cfg("weather").days) || {});
  for (const { p, days } of want.values()) {
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16`;
      const res = await fetch(u, { cache: "no-store" }); if (!res.ok) continue;
      const j = await res.json(), D = j.daily || {};
      (D.time || []).forEach((d, i) => { if (days.includes(d)) out[d] = { place: p.t, min: D.temperature_2m_min[i], max: D.temperature_2m_max[i], code: D.weather_code[i], pr: D.precipitation_probability_max ? D.precipitation_probability_max[i] : null }; });
    } catch (e) { }
  }
  Object.keys(out).forEach(d => { if (d < addDays(today, -1)) delete out[d]; });
  dev.set("wxAt", Date.now());
  setCfg("weather", { days: out, at: new Date().toISOString() });
  return true;
}

export async function geocode(q) {
  const u = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=de&format=json`;
  const res = await fetch(u); if (!res.ok) throw new Error("Suche nicht erreichbar");
  const j = await res.json();
  return (j.results || []).map(r => ({ t: r.name, sub: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lng: r.longitude }));
}

let lp = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (lp) return lp;
  lp = new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "js/vendor/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "js/vendor/leaflet.js"; s.onload = () => ok(window.L); s.onerror = () => { lp = null; no(new Error("Karte nicht geladen")); };
    document.head.appendChild(s);
  });
  return lp;
}
