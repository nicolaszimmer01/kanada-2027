/* Reisen · Service Worker: App ohne Netz, Aktualisierungen, Push-Mitteilungen.
   Bei jeder Änderung an der App VERSION hier und in js/core.js erhöhen. */
const VERSION = "2.6.0";
const CACHE = "k27-app-" + VERSION;
const SHELL = [
  "./", "index.html", "config.js", "manifest.webmanifest", "js/boot.js",
  "css/app.css",
  "js/main.js", "js/core.js", "js/store.js", "js/model.js", "js/ui.js", "js/nav.js", "js/live.js", "js/export.js", "js/content.js", "js/push.js",
  "js/views/common.js", "js/views/start.js", "js/views/tasks.js", "js/views/money.js", "js/views/pack.js", "js/views/trip.js", "js/views/more.js", "js/views/home.js", "js/views/newtrip.js",
  "js/views/lists.js", "js/views/look.js", "js/errlog.js", "js/packtpl.js", "js/lands.js", "js/worldmap.js", "js/worldmap-fein.js", "js/views/world.js", "js/views/polls.js", "js/scan.js", "js/views/social.js",
  "js/vendor/supabase.js", "js/vendor/leaflet.js", "js/vendor/leaflet.css", "js/vendor/jspdf.umd.min.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("k27-app-") && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", e => { if (e.data && e.data.type === "skip") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin || u.pathname.includes("/__k27file/")) return;
  if (r.mode === "navigate") {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match("index.html");
      if (hit) return hit;
      return fetch(r);
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(r);
      if (res.ok && res.type === "basic") c.put(r, res.clone());
      return res;
    } catch (err) { return new Response("", { status: 504, statusText: "offline" }); }
  })());
});

/* Push: Erinnerungen an Fristen */
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    try {
      if (typeof d.badge === "number" && self.navigator && self.navigator.setAppBadge) {
        if (d.badge > 0) await self.navigator.setAppBadge(d.badge); else await self.navigator.clearAppBadge();
      }
    } catch (x) { }
    await self.registration.showNotification(d.title || "Reisen", {
      body: d.body || "", icon: "icons/icon-192.png", tag: d.tag || "k27", data: { url: d.url || "#aufgaben", trip: d.trip || "" }
    });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const dt = e.notification.data || {}, url = dt.url || "#aufgaben", trip = dt.trip || "";
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of list) {
      if ("focus" in c) { c.postMessage({ type: "go", url, trip }); return c.focus(); }
    }
    return self.clients.openWindow("./" + (trip ? "?t=" + encodeURIComponent(trip) : "") + url);
  })());
});
