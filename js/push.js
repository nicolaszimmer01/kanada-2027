/* Reisen · Push-Mitteilungen bei Fristen (nur in der App vom Home-Bildschirm).
   Das iPhone meldet sich mit einem Abo für das Konto an, ein täglicher Job auf GitHub schickt die
   Erinnerungen jeder Reise an die Konten, die mitreisen. */
import { ic } from "./core.js";
import { S, cloudReady } from "./store.js";
import { toast } from "./ui.js";
import { logErr } from "./errlog.js";
import { A } from "./views/common.js";

export const PS = { state: "", busy: false };
const conf = () => (window.K27_CONFIG || {});
const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function key(b64) {
  const p = "=".repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function reg() { return navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); }

/** Zustand ermitteln: off, on, denied, install (erst zum Home-Bildschirm), unsupported, none (nicht eingerichtet) */
export async function pushCheck() {
  if (S.mode !== "cloud" || !conf().vapid) return (PS.state = "none");
  if (!supported()) return (PS.state = standalone() ? "unsupported" : "install");
  if (Notification.permission === "denied") return (PS.state = "denied");
  const r = await reg(); const sub = r && (await r.pushManager.getSubscription());
  PS.state = sub && Notification.permission === "granted" ? "on" : "off";
  return PS.state;
}
async function save(sub) {
  const j = sub.toJSON();
  const { error } = await S.sb.rpc("k27_push_sub", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_person: S.person || null, p_ua: navigator.userAgent.slice(0, 180) });
  if (error) throw error;
}
/** Beim Start: ein bestehendes Abo erneut melden (falls die Datenbank es verloren hat oder die Person wechselte). */
export async function pushRefresh() {
  try {
    if ((await pushCheck()) !== "on" || !cloudReady() || !navigator.onLine) return;
    const r = await reg(); const sub = await r.pushManager.getSubscription();
    if (sub) await save(sub);
  } catch (e) { logErr("push-anmelden", e); /* später erneut */ }
}

export function pushCard() {
  const s = PS.state;
  if (!s || s === "none") return "";
  let body = "";
  if (s === "install") body = `<p class="sm">Mitteilungen gehen nur in der App vom Home-Bildschirm. Öffne die App über das Symbol und schalte sie dort ein.</p>`;
  else if (s === "unsupported") body = `<p class="sm">Dieses Gerät unterstützt keine Mitteilungen für Web-Apps. Dafür braucht es iOS 16.4 oder neuer.</p>`;
  else if (s === "denied") body = `<p class="sm">Mitteilungen sind gesperrt. In den iPhone-Einstellungen unter „Mitteilungen“ bei dieser App erlauben.</p>`;
  else if (s === "on") body = `<p class="sm">${ic("check", "s okc")} Eingeschaltet. Du bekommst eine Mitteilung, wenn in einer deiner Reisen eine Aufgabe in 7 Tagen, morgen oder heute fällig ist, morgens gegen 8 Uhr Wiener Zeit, während der Reise gegen 8 Uhr Ortszeit.</p><div class="btns"><button class="btn t" data-a="pushtest">${ic("sparkle")}Probe</button><button class="btn t" data-a="pushoff">${ic("x")}Ausschalten</button></div>`;
  else body = `<p class="sm">Erinnerungen an Fristen der Aufgaben: 7 Tage vorher, am Vortag und am Tag selbst, morgens gegen 8 Uhr Wiener Zeit, während der Reise gegen 8 Uhr Ortszeit.</p><button class="btn" style="margin-top:12px" data-a="pushon"${PS.busy ? " disabled" : ""}>${ic("bolt")}Mitteilungen einschalten</button>`;
  return `<div class="card"><h3>Mitteilungen auf diesem iPhone</h3>${body}</div>`;
}

A.pushon = async () => {
  if (!supported()) return toast("Nur in der App vom Home-Bildschirm möglich");
  let perm;
  try { perm = await Notification.requestPermission(); } catch (e) { perm = Notification.permission; }
  if (perm !== "granted") { await pushCheck(); return toast(perm === "denied" ? "Mitteilungen wurden abgelehnt" : "Nicht eingeschaltet"); }
  PS.busy = true;
  try {
    const r = await navigator.serviceWorker.ready;
    let sub = await r.pushManager.getSubscription();
    if (!sub) sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(conf().vapid) });
    await save(sub);
    toast("Mitteilungen eingeschaltet");
  } catch (e) { logErr("push-ein", e); toast("Einschalten fehlgeschlagen: " + (e.message || e)); }
  PS.busy = false;
  await pushCheck();
};
A.pushoff = async () => {
  try {
    const r = await reg(); const sub = r && (await r.pushManager.getSubscription());
    if (sub) { const ep = sub.endpoint; await sub.unsubscribe(); if (cloudReady()) await S.sb.rpc("k27_push_unsub", { p_endpoint: ep }); }
    toast("Mitteilungen ausgeschaltet");
  } catch (e) { logErr("push-aus", e); toast("Ausschalten fehlgeschlagen"); }
  await pushCheck();
};
A.pushtest = async () => {
  try {
    const r = await navigator.serviceWorker.ready;
    await r.showNotification("Reisen", { body: "So sieht eine Erinnerung aus.", icon: "icons/icon-192.png", tag: "k27-test", data: { url: "#aufgaben" } });
  } catch (e) { logErr("push-probe", e); toast("Probe nicht möglich"); }
};
