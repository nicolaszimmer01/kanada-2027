/* Umfragen (F10): eine Frage, mehrere Antworten, jede Person stimmt ab. Ergebnis als Balken mit Namen.
   Stimmen liegen je Konto in einem eigenen obersten Feld v_<uid> ({ p: Kürzel, o: [Antwort-IDs], at }),
   weil k27_put nur die oberste Ebene mischt: so überschreibt gleichzeitiges Abstimmen nichts. */
import { esc, ic, fD, todayISO, haptic } from "../core.js";
import { get, patch, add, remove, restore, all, S } from "../store.js";
import { ME, NAME, PERS } from "../model.js";
import { A } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel } from "../ui.js";

export const polls = () => all("poll").slice().sort((a, b) => (!!a.closed - !!b.closed) || (b.at || "").localeCompare(a.at || "") || (b.id || "").localeCompare(a.id || ""));
const vKey = () => "v_" + (S.uid || "lokal");
/** Alle abgegebenen Stimmen einer Umfrage: [{ k, p, o }] (leere Stimmen zählen nicht) */
export function votes(x) {
  return Object.keys(x).filter(k => k.startsWith("v_") && x[k] && Array.isArray(x[k].o) && x[k].o.length).map(k => ({ k, p: x[k].p || "", o: x[k].o }));
}
/** Ergebnis: je Antwort Anzahl und Namen, n = Zahl der Abstimmenden */
export function tally(x) {
  const V = votes(x), opts = (x.opts || []).map(o => ({ id: o.id, t: o.t, n: 0, who: [] }));
  V.forEach(v => v.o.forEach(id => { const o = opts.find(q => q.id === id); if (o) { o.n++; o.who.push(v.p); } }));
  const max = Math.max(0, ...opts.map(o => o.n));
  return { n: V.length, opts, max };
}
export const myVote = x => { const v = x[vKey()]; return v && Array.isArray(v.o) ? v.o : []; };

function card(x) {
  const T = tally(x), mine = myVote(x), ps = PERS().length, cl = !!x.closed;
  const sub = [x.multi ? "Mehrere Antworten möglich" : "Eine Antwort", `${T.n} von ${ps} ${ps === 1 ? "hat" : "haben"} abgestimmt`, cl ? "beendet" : ""].filter(Boolean).join(" · ");
  const opt = o => {
    const on = mine.includes(o.id), pct = T.n ? Math.round(o.n / T.n * 100) : 0, win = cl && T.max > 0 && o.n === T.max;
    const names = o.who.map(p => esc(NAME(p) || "?")).join(", ");
    return `<button class="popt${on ? " on" : ""}${win ? " win" : ""}" data-a="pvote" data-id="${esc(x.id)}" data-o="${esc(o.id)}" aria-pressed="${on}"${cl ? " disabled" : ""}>
      <span class="pr"><span class="pk${x.multi ? " sq" : ""}">${on ? ic("check", "s") : ""}</span><span class="pt">${esc(o.t)}</span><b class="pn">${o.n ? pct + " %" : ""}</b></span>
      <span class="pbar"><i style="width:${pct}%"></i></span>${names ? `<span class="pw">${names}</span>` : ""}</button>`;
  };
  return `<div class="card poll${cl ? " closed" : ""}" data-lp="poll" data-id="${esc(x.id)}"><div class="pq">${esc(x.q)}</div><div class="ps sm muted">${esc(sub)}</div>
  <div class="popts">${T.opts.map(opt).join("")}</div>
  <div class="pa">${cl ? `<button class="lnk" data-a="pclose" data-id="${esc(x.id)}">Wieder öffnen</button>` : `<button class="lnk" data-a="pclose" data-id="${esc(x.id)}">Umfrage beenden</button>`}${x.by ? `<span class="xs muted">von ${esc(NAME(x.by))}${x.at ? " · " + fD(x.at) : ""}</span>` : ""}</div></div>`;
}
export function vPolls() {
  const L = polls();
  let h = "";
  if (!L.length) h += `<div class="empty">${ic("list")}Noch keine Umfrage. Fragt zum Beispiel ab, wo ihr essen geht oder wann ihr losfahrt.</div><button class="btn" data-a="pnew">${ic("plus")}Erste Umfrage anlegen</button>`;
  else h += L.map(card).join("") + `<p class="foot">Antippen stimmt ab, nochmal tippen nimmt die Stimme zurück. Lange drücken öffnet das Menü.</p>`;
  return { title: "Umfragen", html: h, fab: () => pollSheet() };
}
A.pvote = (el, id) => {
  const x = get(id); if (!x) return;
  if (x.closed) return toast("Die Umfrage ist beendet");
  const o = el.dataset.o, cur = myVote(x);
  let next = cur.includes(o) ? cur.filter(q => q !== o) : x.multi ? cur.concat(o) : [o];
  next = next.filter(q => (x.opts || []).some(z => z.id === q));
  patch(id, { [vKey()]: { p: ME() || PERS()[0] || "", o: next, at: todayISO() } });
  haptic();
};
A.pclose = (el, id) => { const x = get(id); if (!x) return; patch(id, { closed: !x.closed }); haptic(); toast(x.closed ? "Umfrage wieder offen" : "Umfrage beendet"); };
A.pnew = () => pollSheet();
A.paddo = el => { const box = el.closest(".sh-b").querySelector("#pOpts"); const n = box.querySelectorAll("input").length; if (n >= 12) return toast("Höchstens 12 Antworten"); box.insertAdjacentHTML("beforeend", optIn(n, "")); box.lastElementChild.focus(); };
const optIn = (i, v) => `<input class="i" name="po${i}" value="${esc(v)}" maxlength="80" placeholder="Antwort ${i + 1}" style="margin-top:8px">`;
const oid = () => "o" + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);
export function pollSheet() {
  sheet({
    title: "Neue Umfrage",
    body: `<label class="f" style="margin-top:0"><span>Frage</span><input class="i" name="q" maxlength="120" placeholder="z. B. Wo essen wir heute?" autofocus></label>
    <span class="f"><span>Antworten</span></span><div id="pOpts">${[0, 1, 2].map(i => optIn(i, "")).join("")}</div>
    <button type="button" class="btn t" style="margin-top:10px" data-a="paddo">${ic("plus")}Antwort hinzufügen</button>
    <label class="row" style="margin-top:16px"><span class="sp">Mehrere Antworten erlauben</span><input type="checkbox" name="multi" style="width:22px;height:22px;accent-color:var(--acc)"></label>`,
    save: r => {
      const q = fv(r, "q"); if (!q) { toast("Bitte eine Frage eingeben"); return false; }
      const seen = new Set(), opts = [...r.querySelectorAll("#pOpts input")].map(i => i.value.trim()).filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).map(t => ({ id: oid(), t }));
      if (opts.length < 2) { toast("Bitte mindestens zwei Antworten eingeben"); return false; }
      add("poll", { q, opts, multi: !!fv(r, "multi"), closed: false, by: ME() || "", at: todayISO() });
      toast("Umfrage angelegt");
    }
  });
}
A.pdel = async (el, id) => { if (!(await confirmDel("Diese Umfrage löschen?"))) return; remove(id); toast("Umfrage gelöscht", { undo: () => restore(id) }); };
/** Menü für langes Drücken (main.js: LP.poll = pollMenu) */
export function pollMenu(row) {
  const id = row.dataset.id, x = get(id); if (!x) return;
  contextMenu(row, [{ label: x.closed ? "Wieder öffnen" : "Umfrage beenden", icon: x.closed ? "refresh" : "check", act: () => A.pclose(row, id) }, { label: "Löschen", icon: "trash", danger: true, act: () => A.pdel(row, id) }]);
}
