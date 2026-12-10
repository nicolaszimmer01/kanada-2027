/* Aufgaben: Liste nach Gruppen, Wichtig, Detailseite */
import { esc, ic, fD, rel, todayISO, haptic, eur2, dd, addDays } from "../core.js";
import { get, patch, add, remove, restore, S, cfg, setCfg } from "../store.js";
import { tasks, sortTasks, taskStats, ME, NAME, trip, PERS, persWith, taskAs, forMe, expE, relOf, relText } from "../model.js";
import { expSheet } from "./money.js";
import { A, UI, chips, prog, ck, swRow, groupHead, isClosed, filesBlock, saveUI, emptyState } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel, celebrate } from "../ui.js";
import { toCalendar } from "../export.js";
import { go } from "../nav.js";
import { cmtBlock, histBlock } from "./social.js";

function row(x) {
  const [s0, c] = x.done ? ["erledigt" + (x.by ? " von " + NAME(x.by) : "") + (x.at ? " am " + fD(x.at) : ""), ""] : rel(x.due);
  const s = [s0, x.done ? "" : relText(relOf(x)), asText(x)].filter(Boolean).join(" · ");
  return swRow(`<div class="it${x.done ? " dn" : ""}" data-k="${esc(x.id)}" data-id="${esc(x.id)}" data-sw="tdone" data-lp="task" data-go="#aufgabe/${esc(x.id)}">${ck(x.done, "tdone", x.id)}<div class="tx"><div class="t">${esc(x.t)}</div>${s ? `<div class="s ${c === "r" ? "red" : c === "w" ? "warn" : ""}">${esc(s)}</div>` : ""}</div>${x.star && !x.done ? ic("star", "s star") : ""}${(x.files || []).length ? ic("clip", "s faint") : ""}${ic("right", "s faint")}</div>`);
}
/** „für <Name>“, wenn nicht alle zuständig sind */
function asText(x) { const a = taskAs(x); return a.length && a.length < PERS().length ? "für " + a.map(NAME).join(", ") : ""; }
function grp(key, title, list) {
  const dn = list.filter(x => x.done).length;
  return groupHead("t" + key, title, `${dn}/${list.length}`) + (isClosed("t" + key) ? "" : `<div class="list">${list.map(row).join("")}</div>`);
}
export function vTasks() {
  const all = tasks(), [d, t] = taskStats();
  const list = UI.tf === "offen" ? all.filter(x => !x.done) : UI.tf === "mine" ? all.filter(x => forMe(x)) : all;
  let h = chips("tf", [["alle", "Alle"], ["offen", "Nur offene"], ["mine", "Für mich"]], UI.tf) + prog(d, t, "erledigt");
  const star = sortTasks(list.filter(x => x.star));
  if (star.length) h += grp("★", "Wichtig", star);
  const gs = trip().lists.groups.slice();
  list.forEach(x => { if (!gs.includes(x.g || "Sonstiges")) gs.push(x.g || "Sonstiges"); });
  gs.forEach(g => { const a = sortTasks(list.filter(x => !x.star && (x.g || "Sonstiges") === g)); if (a.length) h += grp(g, g, a); });
  if (!tasks().length) h += emptyState("checklist", "Noch keine Aufgaben", "Hier kommt rein, was vor der Reise zu erledigen ist, etwa Versicherung, Einreise oder Online-Check-in. Mit Frist erinnert euch die App.", "Erste Aufgabe anlegen", "tasknew");
  else if (!list.length) h += `<div class="empty">${ic("checklist")}Alles erledigt. Stark!</div>`;
  h += `<p class="foot">Nach rechts wischen hakt ab, lange drücken öffnet das Menü.</p>`;
  return { title: "Aufgaben", html: h, fab: newTask };
}
export function vTask(id) {
  const x = get(id);
  if (!x) return { title: "Aufgabe", html: `<div class="empty">Diese Aufgabe gibt es nicht mehr.</div>` };
  const [s, c] = rel(x.due), groups = trip().lists.groups;
  const h = `<div class="row" style="margin:8px 0 4px;align-items:flex-start">${ck(x.done, "tdone", id, " big")}<textarea class="i title-in" rows="1" data-f="t" data-id="${esc(id)}" aria-label="Aufgabe" style="min-height:0;resize:none">${esc(x.t)}</textarea></div>
  <p class="sub" style="margin-left:48px">${x.done ? "Erledigt" + (x.by ? " von " + esc(NAME(x.by)) : "") + (x.at ? " am " + fD(x.at) : "") : s ? `<span class="${c === "r" ? "red" : c === "w" ? "warn" : ""}">${esc(s)}</span>` : "Ohne Frist"}</p>
  <div class="card"><label class="f" style="margin-top:0"><span>Frist</span><input class="i" type="date" data-f="due" data-id="${esc(id)}" value="${esc(x.due || "")}"></label>
  ${x.due ? `<div class="row" style="margin-top:14px"><span class="sp">Wandert mit der Reise<br><span class="xs muted">${relOf(x) != null ? esc(relText(relOf(x))) + ", verschiebt sich mit dem Reisedatum" : "Fest am " + fD(x.due)}</span></span><button class="switch${relOf(x) != null ? " on" : ""}" data-a="trelsw" data-id="${esc(id)}" role="switch" aria-checked="${relOf(x) != null}" aria-label="Wandert mit der Reise"></button></div>` : ""}
  <label class="f"><span>Gruppe</span><select class="i" data-f="g" data-id="${esc(id)}">${groups.concat(groups.includes(x.g) || !x.g ? [] : [x.g]).map(g => `<option${g === x.g ? " selected" : ""}>${esc(g)}</option>`).join("")}</select></label>
  <div class="row" style="margin-top:14px"><span class="sp">Wichtig</span><button class="switch${x.star ? " on" : ""}" data-a="star" data-id="${esc(id)}" role="switch" aria-checked="${!!x.star}" aria-label="Wichtig"></button></div>
  <div class="row" style="margin-top:14px"><span class="sp">Kostet etwas<br><span class="xs muted">Beim Abhaken den Betrag als Ausgabe eintragen</span></span><button class="switch${x.cost ? " on" : ""}" data-a="tcost" data-id="${esc(id)}" role="switch" aria-checked="${!!x.cost}" aria-label="Kostet etwas"></button></div>
  ${x.exp && get(x.exp) ? `<button class="cell" data-a="exp" data-id="${esc(x.exp)}" style="width:100%;text-align:left;margin-top:12px;border-radius:14px;background:var(--fill)"><span class="sq" style="--c:#30B05A">${ic("wallet")}</span><span class="sp">Ausgabe ${eur2(expE(get(x.exp)))}</span>${ic("right", "s chev")}</button>` : ""}</div>
  ${asCard(x)}
  <div class="card"><label class="f" style="margin-top:0"><span>Notiz</span><textarea class="i" data-f="note" data-id="${esc(id)}" placeholder="Notiz">${esc(x.note || "")}</textarea></label>
  <label class="f"><span>Link</span><div class="inl"><input class="i" type="url" inputmode="url" placeholder="https://" data-f="link" data-id="${esc(id)}" value="${esc(x.link || "")}">${/^https?:\/\//.test(x.link || "") ? `<a class="gbtn ic" href="${esc(x.link)}" target="_blank" rel="noopener" aria-label="Link öffnen">${ic("link")}</a>` : ""}</div></label></div>
  <div class="card"><h3>Anhänge</h3>${filesBlock(x)}</div>${cmtBlock(x, "task")}${histBlock(x)}
  ${x.due ? `<button class="btn g" data-a="icsT" data-id="${esc(id)}">${ic("calplus")}In den Kalender</button><p class="foot">Ganztägig am ${fD(x.due)}, Erinnerung 1 Woche und 1 Tag vorher.</p>` : ""}
  <button class="btn d" style="margin-top:18px" data-a="tdel" data-id="${esc(id)}">${ic("trash")}Aufgabe löschen</button>`;
  return { title: x.t, html: h };
}

/** Zuständig: niemand gewählt = alle Mitreisenden */
function asCard(x) {
  const as = taskAs(x);
  return `<div class="card"><h3>Zuständig</h3><div class="chips" style="margin:0">${[["", "Alle"]].concat(persWith(as).map(p => [p, NAME(p)])).map(([v, l]) => `<button class="chip${(v ? as.includes(v) : !as.length) ? " on" : ""}" data-a="tas" data-id="${esc(x.id)}" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>
  <p class="xs muted" style="margin-top:8px">${as.length ? "Erinnerungen bekommt nur " + esc(as.map(NAME).join(" und ")) + "." : "Erinnerungen bekommen alle Mitreisenden."}</p></div>`;
}
const asNext = (as, v) => { if (!v) return []; const a = as.includes(v) ? as.filter(q => q !== v) : as.concat(v); return a.length >= PERS().length && PERS().every(q => a.includes(q)) ? [] : a; };
A.tas = (el, id) => { const x = get(id); if (!x) return; patch(id, { as: asNext(taskAs(x), el.dataset.v) }); haptic(); };
A.tcost = (el, id) => { const x = get(id); patch(id, { cost: !x.cost }); haptic(); };
A.taspick = el => {
  const r = el.closest(".sh-b"), inp = r.querySelector('[name="as"]'), cur = inp.value ? inp.value.split(",") : [];
  const a = asNext(cur, el.dataset.v); inp.value = a.join(",");
  r.querySelectorAll('[data-a="taspick"]').forEach(b => b.classList.toggle("on", b.dataset.v ? a.includes(b.dataset.v) : !a.length)); haptic();
};
export function newTask(pre = {}) {
  const groups = trip().lists.groups;
  sheet({
    title: "Neue Aufgabe",
    body: `<label class="f" style="margin-top:0"><span>Aufgabe</span><input class="i" name="t" maxlength="140" autofocus enterkeyhint="done" placeholder="Was ist zu tun?"></label>
    <div class="two"><label class="f"><span>Gruppe</span><select class="i" name="g">${groups.map(g => `<option${g === (pre.g || groups[0]) ? " selected" : ""}>${esc(g)}</option>`).join("")}</select></label>
    <label class="f"><span>Frist</span><input class="i" type="date" name="due" value="${esc(pre.due || "")}"></label></div>
    <label class="row" style="margin-top:12px"><span class="sp sm">Frist wandert mit der Reise<br><span class="xs muted">z. B. „30 Tage vor Abflug“, verschiebt sich mit dem Reisedatum</span></span><input type="checkbox" name="relon"${pre.rel != null ? " checked" : ""} style="width:22px;height:22px;accent-color:var(--acc)"></label>
    <span class="f"><span>Zuständig</span></span><input type="hidden" name="as" value=""><div class="chips" style="margin-top:0">${[["", "Alle"]].concat(PERS().map(p => [p, NAME(p)])).map(([v, l]) => `<button type="button" class="chip${v ? "" : " on"}" data-a="taspick" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>
    <label class="row" style="margin-top:10px"><span class="sp">Wichtig</span><input type="checkbox" name="star" style="width:22px;height:22px;accent-color:var(--acc)"></label>
    <label class="row" style="margin-top:12px"><span class="sp">Kostet etwas <span class="xs muted">(beim Abhaken Betrag eintragen)</span></span><input type="checkbox" name="cost" style="width:22px;height:22px;accent-color:var(--acc)"></label>`,
    save: r => { const t = fv(r, "t"); if (!t) { toast("Bitte eine Aufgabe eingeben"); return false; } const as = fv(r, "as"); const due = fv(r, "due"); add("task", { t, g: fv(r, "g"), due, rel: due && fv(r, "relon") ? dd(trip().d0, due) : null, star: fv(r, "star"), cost: fv(r, "cost"), as: as ? as.split(",") : [], note: "", link: "", done: false }); toast("Aufgabe angelegt"); }
  });
}

export function toggleTask(id, el) {
  const x = get(id); if (!x) return;
  const v = !x.done;
  if (el) { el.classList.toggle("on", v); el.classList.add("pop"); }
  haptic();
  setTimeout(() => {
    patch(id, v ? { done: true, by: ME() || "", at: todayISO() } : { done: false, by: "", at: "" });
    if (v && !x.cost) { const [d, n] = taskStats(); if (n && d === n) celebrate("Alle Aufgaben erledigt"); }
  }, v ? 380 : 0);
  // R5: Aufgabe kostet etwas → Ausgabe gleich mit eintragen
  if (v && x.cost && !(x.exp && get(x.exp))) setTimeout(() => expSheet(null, { note: x.t, tid: id, cat: /versicher/i.test(x.t) ? "Versicherung" : "Sonstiges", date: todayISO() }), 520);
}
A.tdone = (el, id) => toggleTask(id, el.classList.contains("ck") ? el : el.querySelector(".ck"));
A.star = (el, id) => { const x = get(id); patch(id, { star: !x.star }); haptic(); };
A.tdel = async (el, id) => { if (!(await confirmDel("Diese Aufgabe löschen?"))) return; remove(id); go("#listen"); toast("Aufgabe gelöscht", { undo: () => restore(id) }); };
A.trelsw = (el, id) => { const x = get(id); if (!x || !x.due) return; haptic(); patch(id, { rel: relOf(x) != null ? null : dd(trip().d0, x.due) }); };
/** Reisedatum verschoben: mitwandernde Fristen um denselben Abstand verschieben. Rechnet vom gespeicherten Datum aus,
    nicht vom gespeicherten rel: rel kann veraltet sein (Rückgängig im Verlauf, Umstellung auf zwei Geräten mit Offline-Änderung). */
export function shiftRel(d0, oldD0) {
  const delta = oldD0 && d0 ? dd(oldD0, d0) : 0;
  tasks().forEach(x => {
    if (relOf(x) == null || !/^\d{4}-\d\d-\d\d$/.test(x.due || "")) return;
    const due = addDays(x.due, delta);
    const rel = dd(d0, due);
    if (due !== x.due || rel !== x.rel) patch(x.id, { due, rel });
  });
}
/** Einmalig je Reise (Antwort 8): bestehende Fristen auf „relativ zur Reise“ umstellen. Erst wenn die Reise ganz geladen ist. */
export function relMigrate() {
  if (cfg("main").relv || S.role !== "admin" || !trip().d0) return;
  if (S.mode === "cloud" && !S.known.includes(S.scope)) return;
  const d0 = trip().d0;
  tasks().forEach(x => { if (relOf(x) == null && /^\d{4}-\d\d-\d\d$/.test(x.due || "")) patch(x.id, { rel: dd(d0, x.due) }); });
  setCfg("main", { relv: 1 });
}
A.icsT = (el, id) => { const x = get(id); toCalendar("Aufgabe", [{ uid: x.id, t: x.t, day: x.due, d: x.note || "" }]); };
A.seg = el => { const k = el.dataset.k; UI[k] = el.dataset.v; saveUI(); };
export function taskMenu(row) {
  const id = row.dataset.id, x = get(id); if (!x) return;
  contextMenu(row, [
    { label: "Bearbeiten", icon: "pencil", act: () => go("#aufgabe/" + id) },
    { label: x.star ? "Nicht mehr wichtig" : "Als wichtig markieren", icon: "star", act: () => patch(id, { star: !x.star }) },
    { label: x.done ? "Als offen markieren" : "Erledigt", icon: "check", act: () => toggleTask(id) },
    { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Aufgabe gelöscht", { undo: () => restore(id) }); } }
  ]);
}
A.tasknew = () => newTask();
