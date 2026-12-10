/* Listen (Design 2.3): vier Kacheln wie in „Erinnerungen“, darunter die gewählte Liste */
import { esc, ic, haptic } from "../core.js";
import { A, UI, head, saveUI } from "./common.js";
import { vPack, vShop } from "./pack.js";
import { vTasks } from "./tasks.js";
import { vPolls, polls } from "./polls.js";
import { ME, NAME, PERS, packStats, taskStats, shops } from "../model.js";

const LV = ["pack", "task", "shop", "poll", "mine"];
/** Vierte Kachel: immer Umfragen (Änderung Design 2.5). Die eigene Packliste gibt es über den Namen-Filter der Packliste;
 *  alte Einstellung „mine“ führt dorthin. */
const fourth = () => "poll";
export function vLists() {
  const me = ME() || PERS()[0] || "", f4 = fourth();
  let lv = LV.includes(UI.lv) ? UI.lv : "pack";
  if (lv === "mine") { lv = "pack"; UI.lv = "pack"; if (me) UI.pv = me; }
  const [pd, pt] = packStats(), [td, tt] = taskStats(), [md, mt] = me ? packStats(me) : [0, 0];
  const T = {
    pack: ["suitcase", "#5856D6", "Packliste", pt - pd], task: ["checklist", "#FF9500", "Aufgaben", tt - td], shop: ["cart", "#30B05A", "Einkauf", shops().filter(x => !x.done).length],
    poll: ["list", "#FF2D55", "Umfragen", polls().filter(x => !x.closed).length], mine: ["person", "#FF2D55", "Meine Liste", mt - md]
  };
  const tile = k => { const [i, c, l, n] = T[k]; return `<button type="button" class="ltile${lv === k ? " on" : ""}" data-a="lvset" data-v="${k}" aria-pressed="${lv === k}" aria-label="${esc(l)}: ${n} offen"><span class="lt-h"><span class="lt-i" style="--c:${c}">${ic(i)}</span><b class="num">${n}</b></span><span class="lt-l">${esc(l)}</span></button>`; };
  const v = lv === "task" ? vTasks() : lv === "shop" ? vShop() : lv === "poll" ? vPolls() : vPack();
  const ttl = lv === "mine" ? "Meine Liste" + (me ? " · " + NAME(me) : "") : T[lv][2];
  let h = head("Listen") + `<div class="ltiles">${["pack", "task", "shop", f4].map(tile).join("")}</div><div class="sec">${esc(ttl)}</div>` + v.html;
  return { title: "Listen", html: h, fab: v.fab, fabT: v.fabT };
}
A.lvset = el => { const k = el.dataset.v; if (!LV.includes(k)) return; haptic(); UI.lv = k; if (k === "pack" && UI.pv === ME() && PERS().length > 1) UI.pv = ""; saveUI(); };
