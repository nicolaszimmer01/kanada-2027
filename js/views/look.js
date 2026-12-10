/* Erscheinungsbild (pro iPhone) und Fehlerprotokoll, beide im Profil (Design 2.1) */
import { esc, ic, dev, haptic, THEMES, ACCENTS, lookGet, lookSet, lookDark, plural } from "../core.js";
import { S } from "../store.js";
import { errList, errClear, errText } from "../errlog.js";
import { A, head } from "./common.js";
import { toast, actionSheet } from "../ui.js";
import { H } from "./home.js";

const defKey = () => (S.person || dev.get("me", "")) === "A" ? "beere" : "wald";
const MODES = [["hell", "Hell"], ["dunkel", "Dunkel"], ["auto", "Automatisch"]];
const mini = m => `<span class="mini mini-${m}"><i></i><i></i><i></i></span>`;
/** Kurzbeschreibung für die Zelle im Profil */
export function lookLabel() {
  const l = lookGet();
  if (l.style === "farbig") { const t = THEMES[l.theme] || THEMES[dev.get("theme", "")] || THEMES[defKey()]; return "Farbig · " + t[0]; }
  return (MODES.find(([k]) => k === l.mode) || MODES[2])[1] + " · " + (ACCENTS[l.acc] || ACCENTS[defKey()])[0];
}
export function vLook() {
  const l = lookGet(), sch = l.style !== "farbig";
  let h = head("Erscheinungsbild") + `<div class="seg" role="tablist">${[["schlicht", "Schlicht"], ["farbig", "Farbig (wie bisher)"]].map(([v, n]) => `<button class="${(v === "schlicht") === sch ? "on" : ""}" data-a="lookstyle" data-v="${v}" role="tab" aria-selected="${(v === "schlicht") === sch}">${n}</button>`).join("")}</div>`;
  if (sch) {
    const acc = ACCENTS[l.acc] ? l.acc : defKey(), dark = lookDark(l);
    h += `<div class="sec">Darstellung</div><div class="modes">${MODES.map(([k, n]) => `<button class="mode${l.mode === k ? " on" : ""}" data-a="lookmode" data-v="${k}" aria-pressed="${l.mode === k}">${mini(k)}<b>${n}</b><span class="radio"></span></button>`).join("")}</div>
    <div class="sec">Akzentfarbe</div><div class="card"><div class="accs">${Object.entries(ACCENTS).map(([k, a]) => `<button class="${k === acc ? "on" : ""}" data-a="lookacc" data-v="${k}" aria-pressed="${k === acc}"><span class="acd" style="background:${a[dark ? 2 : 1]}">${k === acc ? ic("check", "s") : ""}</span>${esc(a[0])}</button>`).join("")}</div></div>`;
  } else {
    const th = THEMES[l.theme] ? l.theme : THEMES[dev.get("theme", "")] ? dev.get("theme", "") : defKey();
    h += `<div class="sec">Farbdesign</div><div class="card"><div class="themes">${Object.entries(THEMES).map(([k, [n, c]]) => `<button class="${k === th ? "on" : ""}" data-a="looktheme" data-v="${k}" aria-pressed="${k === th}"><span class="sw" style="background:${c[0]}"><i style="background:linear-gradient(135deg,transparent 50%,${c[4]} 50%)"></i><i style="inset:28%;border-radius:50%;background:${c[1]}"></i></span>${esc(n)}</button>`).join("")}</div></div>`;
  }
  h += `<div class="sec">Vorschau</div><div class="card lprev"><div class="row" style="gap:12px"><span class="sq" style="--c:var(--acc)">${ic("plane")}</span><span class="sp"><b>Flug nach Lissabon</b><br><span class="sm muted">Sa. 12.06. · 10:30</span></span><span class="pill">Live</span></div>
  <div class="bar" style="margin:14px 0 6px"><i style="width:62%"></i></div><p class="sm muted">Vorbereitung 62 %</p><button class="btn" type="button" style="margin-top:14px;pointer-events:none">Als bezahlt eintragen</button></div>
  <p class="foot" style="text-align:center">Jede Person wählt das auf ihrem iPhone. Die Reisedaten bleiben gemeinsam.</p>`;
  return { title: "Erscheinungsbild", html: h };
}
const setLook = p => { lookSet(p); haptic(); H.look(); };
A.lookmode = el => setLook({ mode: el.dataset.v });
A.lookacc = el => setLook({ acc: el.dataset.v });
A.looktheme = el => { dev.set("theme", el.dataset.v); setLook({ theme: el.dataset.v }); };
A.lookstyle = el => setLook({ style: el.dataset.v === "farbig" ? "farbig" : "schlicht" });

/* ---------- Fehlerprotokoll ---------- */
const when = iso => { try { return new Date(iso).toLocaleString("de-AT", { timeZone: "Europe/Vienna", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return iso; } };
export function vErrs() {
  const list = errList().slice().reverse();
  let h = head("Fehlerprotokoll", list.length ? plural(list.length, "Eintrag", "Einträge") + " auf diesem iPhone" : "Keine Fehler gespeichert");
  h += `<p class="sm muted" style="margin:0 4px 14px">Die App merkt sich hier die letzten 50 Fehler, ohne E-Mail-Adressen oder Schlüssel. Nichts davon wird gesendet. Wenn etwas hakt, kopierst oder teilst du den Text und schickst ihn in den Chat.</p>`;
  if (list.length) h += `<div class="btns" style="margin-bottom:14px"><button class="btn t" data-a="errcopy">${ic("copy")}Kopieren</button><button class="btn t" data-a="errshare">${ic("share")}Teilen</button></div>
  <div class="list">${list.map(e => `<div class="it"><div class="tx"><div class="t" style="font-size:15px;word-break:break-word">${esc(e.m)}</div><div class="s">${esc(when(e.t))} · ${esc(e.v)} · ${esc(e.w)}${e.n > 1 ? " · " + e.n + "×" : ""}</div></div></div>`).join("")}</div>
  <button class="btn d" style="margin-top:16px" data-a="errclear">${ic("trash")}Protokoll löschen</button>`;
  else h += `<div class="empty">${ic("cloudok")}Alles ruhig.</div>`;
  return { title: "Fehlerprotokoll", html: h };
}
A.errcopy = async () => { try { await navigator.clipboard.writeText(errText()); toast("Kopiert"); } catch (e) { toast("Kopieren geht hier nicht, bitte „Teilen“ nehmen"); } };
A.errshare = async () => {
  const t = errText();
  try { if (navigator.share) await navigator.share({ title: "Reisen · Fehlerprotokoll", text: t }); else { await navigator.clipboard.writeText(t); toast("Kopiert"); } } catch (e) { /* abgebrochen */ }
};
A.errclear = async () => { const c = await actionSheet("Fehlerprotokoll auf diesem iPhone löschen?", [{ label: "Löschen", value: "y", danger: true }]); if (c === "y") { errClear(); toast("Protokoll gelöscht"); } };
