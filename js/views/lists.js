/* Listen: Packliste, Aufgaben und Einkauf unter einem Reiter (Design 2.1) */
import { UI, head, seg } from "./common.js";
import { vPack, vShop } from "./pack.js";
import { vTasks } from "./tasks.js";
import { vPolls } from "./polls.js";

const LV = [["pack", "Packliste"], ["task", "Aufgaben"], ["shop", "Einkauf"], ["poll", "Umfragen"]];
export function vLists() {
  const lv = LV.some(([k]) => k === UI.lv) ? UI.lv : "pack";
  const v = lv === "task" ? vTasks() : lv === "shop" ? vShop() : lv === "poll" ? vPolls() : vPack();
  return { title: "Listen", html: head("Listen") + seg("lv", LV, lv) + v.html, fab: v.fab };
}
