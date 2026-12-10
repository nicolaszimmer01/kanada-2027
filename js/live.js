/* Reisen · Live-Daten direkt aus dem Netz: EZB-Kurs (Frankfurter), Wetter und Orte (Open-Meteo), Karte (Leaflet) */
import { todayISO, addDays, dev, isFx } from "./core.js";
import { cfg, setCfg, S } from "./store.js";
import { trip, nightPlace } from "./model.js";

/** Kurs der Reisewährung (gilt für die geöffnete Reise) */
export async function refreshRate(force) {
  const c = trip().cur;
  if (!navigator.onLine || !S.scope || !isFx(c)) return false;
  const seen = dev.get("rateAt", {}); const at = typeof seen === "object" && seen ? seen : {};
  if (!force && Date.now() - (at[S.scope + c] || 0) < 3 * 3600e3) return false;
  const urls = [`https://api.frankfurter.dev/v1/latest?base=EUR&symbols=${c}`, `https://api.frankfurter.app/latest?from=EUR&to=${c}`];
  for (const u of urls) {
    try {
      const res = await fetch(u, { cache: "no-store" });
      if (!res.ok) continue;
      const j = await res.json();
      const v = j && j.rates && j.rates[c];
      if (!v) continue;
      at[S.scope + c] = Date.now(); dev.set("rateAt", at);
      const r = cfg("rate"), same = (r.cur || "CAD") === c;
      if (!same || r.v !== v || r.date !== j.date) {
        const hist = same ? Object.assign({}, r.hist || {}) : {}; hist[j.date] = v;
        const ks = Object.keys(hist).sort(); while (ks.length > 120) delete hist[ks.shift()];
        setCfg("rate", { v, cur: c, date: j.date, src: "EZB", at: new Date().toISOString(), hist });
      }
      return true;
    } catch (e) { /* nächster Versuch */ }
  }
  return false;
}

export async function refreshWeather(force) {
  const t = trip(), today = todayISO();
  if (!navigator.onLine || !S.scope || today < t.weatherFrom || today > t.d1) return false;
  const seen = dev.get("wxAt", {}); const at = typeof seen === "object" && seen ? seen : {};
  if (!force && Date.now() - (at[S.scope] || 0) < 3 * 3600e3) return false;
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
  at[S.scope] = Date.now(); dev.set("wxAt", at);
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
/** MapLibre (CSP-Fassung, Worker aus eigener Datei, damit worker-src 'self' reicht). Nur mit WebGL. */
let mlp = null;
export function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (mlp) return mlp;
  const c = document.createElement("canvas");
  if (!(c.getContext("webgl2") || c.getContext("webgl"))) return Promise.reject(new Error("kein WebGL"));
  mlp = new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "js/vendor/maplibre-gl.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "js/vendor/maplibre-gl-csp.js";
    s.onload = () => { try { window.maplibregl.setWorkerUrl("js/vendor/maplibre-gl-csp-worker.js"); ok(window.maplibregl); } catch (e) { no(e); } };
    s.onerror = () => { mlp = null; no(new Error("Karte nicht geladen")); };
    document.head.appendChild(s);
  });
  return mlp;
}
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
