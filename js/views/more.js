/* Mehr: Abflugtag, Einreise, Dokumente, Notfall, Merkzettel, Kurs, Einstellungen, Suche, Import */
import { esc, ic, fD, fDs, nf, parseAmt, todayISO, THEMES, applyTheme, dev, haptic, VERSION, wd } from "../core.js";
import { S, get, patch, add, remove, restore, cfg, setCfg, syncNow, logout, cacheAllFiles, pendingUploads } from "../store.js";
import { trip, ME, NAME, abl, docs, docWarn, docStats, soss, memos, shops, packs, openNights, rate, tasks, books, exps, main } from "../model.js";
import { A, UI, head, seg, ck, swRow, filesBlock, groupHead, isClosed, saveUI } from "./common.js";
import { sheet, fv, toast, contextMenu, confirmDel, actionSheet, closeSheet } from "../ui.js";
import { exportPdf, exportBackup, parseImport, describeImport, applyImport } from "../export.js";
import { refreshRate } from "../live.js";
import { INFO } from "../content.js";
import { go } from "../nav.js";
import { pushCard } from "../push.js";

const cell = (h, i, t, v, cls = "") => `<a class="cell ${cls}" href="${h}" style="color:inherit"><span class="badge">${ic(i)}</span><span class="sp">${t}</span><span class="v">${v == null ? "" : v}</span>${ic("right", "s chev")}</a>`;
const btnCell = (a, i, t, v) => `<button class="cell" data-a="${a}" style="width:100%;text-align:left"><span class="badge">${ic(i)}</span><span class="sp">${t}</span><span class="v">${v || ""}</span></button>`;
export function syncLine() {
  if (S.mode === "demo") return "Vorschau ohne Datenbank: Änderungen bleiben auf diesem Gerät.";
  if (S.mode !== "cloud") return "";
  const t = S.lastSync ? new Date(S.lastSync) : null;
  const when = t ? new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(t) : "noch nie";
  if (S.status === "offline") return `Offline · Stand vom ${when}${S.outbox.length ? ` · ${S.outbox.length} Änderung${S.outbox.length > 1 ? "en" : ""} warten` : ""}`;
  if (S.status === "error") return `Abgleich gestört: ${esc(S.err)}`;
  if (S.status === "sync") return "Wird abgeglichen …";
  return `Abgeglichen ${when} · für euch beide sichtbar`;
}

export function vMore() {
  const on = openNights().length, [d, dt] = docStats(), A2 = abl();
  const buy = shops().filter(x => !x.done).length + packs().filter(x => x.buy).length;
  const h = `${head("Mehr")}<a class="srch" href="#suche" style="color:var(--faint)">${ic("search", "s")}<span class="i" style="color:var(--faint)">In allem suchen</span></a>
  <div class="list">${cell("#reise", "plane", "Reise und Buchungen", on ? `<span class="warn">${on} Nächte offen</span>` : "")}${cell("#dokumente", "idcard", "Dokumente", d + "/" + dt)}${cell("#notfall", "sos", "Notfall", "")}</div>
  <div class="list">${cell("#abflug", "clock", "Abflugtag " + fDs(trip().d0), A2.filter(x => x.done).length + "/" + A2.length)}${cell("#infos", "globe", "Einreise und Verkehr", "")}${cell("#merk", "doc", "Merkzettel", memos().length || "")}</div>
  <div class="list">${cell("#einkauf", "cart", "Einkaufsliste", buy || "")}${cell("#kurs", "fx", "Wechselkurs", nf(rate(), 4))}${btnCell("pdf", "share", "Als PDF exportieren")}${btnCell("import", "paste", "Von Claude einfügen")}</div>
  <div class="list">${cell("#einstellungen", "gear", "Einstellungen", esc(NAME(ME())))}</div>
  <p class="foot" style="text-align:center">${syncLine()}</p>`;
  return { title: "Mehr", html: h, fab: "menu" };
}

/* ---------- Abflugtag ---------- */
export function vAbl() {
  const a = abl(), t = trip(), dn = a.filter(x => x.done).length, j = t.jetlag || {};
  const jl = Object.keys(j).sort();
  let h = head("Abflugtag", `${wd(t.d0)} ${fD(t.d0)} · ${dn} von ${a.length} erledigt`);
  if (jl.length) h += `<div class="card"><h3>Jetlag-Plan</h3><p class="sm" style="line-height:1.5">${esc(t.awayLabel)} ist ${t.offset} Stunden hinter ${esc(t.homeLabel)}. Schrittweise später schlafen gehen und aufstehen:</p><div class="minis">${jl.map(d => `<div><b>+${j[d]} Std.</b><span>${wd(d)} ${fDs(d)}</span></div>`).join("")}</div><p class="xs muted" style="margin-top:10px">Ab dem Umstieg gilt ${esc(t.awayLabel)}-Zeit. Am besten bis zum Abend wach bleiben.</p></div>`;
  h += `<div class="list">${a.map(x => swRow(`<div class="it${x.done ? " dn" : ""}" data-k="${esc(x.id)}" data-id="${esc(x.id)}" data-sw="abldone" data-lp="abl">${ck(x.done, "abldone", x.id)}<span class="tm">${esc(x.tm || "")}</span><div class="tx" data-a="abledit" data-id="${esc(x.id)}"><div class="t">${esc(x.t)}</div>${x.d ? `<div class="s">${esc(x.d)}</div>` : ""}</div></div>`)).join("")}</div>
  <p class="foot">Die Uhrzeiten sind ein Vorschlag, antippen zum Ändern. Ab Frankfurt gilt ${esc(t.awayLabel)}-Ortszeit.</p>
  ${dn ? `<button class="btn g" style="margin-top:14px" data-a="ablreset">${ic("refresh")}Alle Häkchen entfernen</button>` : ""}`;
  return { title: "Abflugtag", html: h, fab: () => ablSheet() };
}
function ablSheet(id) {
  const x = id ? get(id) : { tm: "", t: "", d: "" };
  sheet({
    title: id ? "Schritt bearbeiten" : "Neuer Schritt",
    body: `<div class="two"><label class="f" style="margin-top:0"><span>Uhrzeit</span><input class="i" type="time" name="tm" value="${esc(x.tm)}"></label><label class="f" style="margin-top:0"><span>Schritt</span><input class="i" name="t" value="${esc(x.t)}" ${id ? "" : "autofocus"}></label></div><label class="f"><span>Hinweis</span><textarea class="i" name="d">${esc(x.d || "")}</textarea></label>${id ? `<button type="button" class="btn d" style="margin-top:16px" data-a="abldel" data-id="${esc(id)}">${ic("trash")}Schritt löschen</button>` : ""}`,
    save: r => { const t = fv(r, "t"); if (!t) { toast("Bitte einen Schritt eingeben"); return false; } const o = { tm: fv(r, "tm"), t, d: fv(r, "d") }; if (id) patch(id, o); else add("abl", Object.assign({ done: false }, o)); }
  });
}
A.abldone = (el, id) => { const x = get(id); const c = el.classList.contains("ck") ? el : el.querySelector(".ck"); if (c) { c.classList.toggle("on", !x.done); c.classList.add("pop"); } haptic(); setTimeout(() => patch(id, { done: !x.done }), 300); };
A.abledit = (el, id) => ablSheet(id);
A.abldel = (el, id) => { closeSheet(true); remove(id); toast("Schritt gelöscht", { undo: () => restore(id) }); };
A.ablreset = async () => { if (!(await actionSheet("Alle Häkchen beim Abflugtag entfernen?", [{ label: "Entfernen", danger: true, value: true }]))) return; abl().forEach(x => { if (x.done) patch(x.id, { done: false }); }); };

/* ---------- Einreise und Verkehr ---------- */
export function vInfo() {
  const v = UI.iv || "ein";
  return { title: "Einreise und Verkehr", html: head("Einreise und Verkehr") + seg("iv", [["ein", "Einreise"], ["ver", "Verkehr"]], v) + `<div class="card info">${INFO[v]}</div>` };
}

/* ---------- Dokumente ---------- */
const stPill = st => `<span class="pill ${st === "vorhanden" ? "ok" : st === "beantragt" ? "w" : "r"}">${esc(st)}</span>`;
export function vDocs() {
  let h = head("Dokumente", "Status antippen zum Ändern. Gewarnt wird 3 Monate vor Ablauf oder wenn ein Dokument nicht bis Reiseende gilt.");
  ["N", "A"].forEach(p => {
    const a = docs().filter(x => x.p === p);
    h += groupHead("d" + p, NAME(p), `${a.filter(x => x.st === "vorhanden").length}/${a.length}`);
    if (isClosed("d" + p)) return;
    h += `<div class="list">${a.map(x => { const st = x.st || "fehlt", w = docWarn(x); return `<div class="it" data-id="${esc(x.id)}" data-lp="doc"><span class="badge">${ic(/pass/i.test(x.t) ? "idcard" : /eta/i.test(x.t) ? "globe" : /führer/i.test(x.t) ? "car" : /kredit/i.test(x.t) ? "wallet" : /versich/i.test(x.t) ? "shield" : "doc")}</span><div class="tx" data-a="docedit" data-id="${esc(x.id)}"><div class="t">${esc(x.t)}</div><div class="s">${w ? `<span class="${w[1] === "r" ? "red" : w[1] === "w" ? "warn" : ""}">${esc(w[0])}</span>` : "ohne Ablaufdatum"}${(x.files || []).length ? " · " + ic("clip", "s") : ""}</div></div><button data-a="docst" data-id="${esc(x.id)}" aria-label="Status ändern">${stPill(st)}</button></div>`; }).join("")}</div>`;
  });
  h += `<p class="foot">Hier stehen bewusst keine Dokumentnummern, nur Status und Ablaufdatum.</p>`;
  return { title: "Dokumente", html: h, fab: () => docSheet() };
}
A.docst = (el, id) => { const x = get(id), o = ["fehlt", "beantragt", "vorhanden"]; patch(id, { st: o[(o.indexOf(x.st || "fehlt") + 1) % 3] }); haptic(); };
A.docedit = (el, id) => docSheet(id);
function docSheet(id) {
  const x = id ? get(id) : { t: "", p: ME() || "N", st: "fehlt", exp: "" };
  sheet({
    title: id ? `${x.t} · ${NAME(x.p)}` : "Neues Dokument",
    body: `${id ? "" : `<label class="f" style="margin-top:0"><span>Dokument</span><input class="i" name="t" autofocus></label><span class="f"><span>Für</span></span><input type="hidden" name="p" value="${x.p}"><div class="seg">${["N", "A"].map(k => `<button type="button" class="${x.p === k ? "on" : ""}" data-a="pick" data-n="p" data-v="${k}">${esc(NAME(k))}</button>`).join("")}</div>`}
    <span class="f"${id ? ' style="margin-top:0"' : ""}><span>Status</span></span><input type="hidden" name="st" value="${x.st || "fehlt"}"><div class="seg">${["fehlt", "beantragt", "vorhanden"].map(s => `<button type="button" class="${(x.st || "fehlt") === s ? "on" : ""}" data-a="pick" data-n="st" data-v="${s}">${s}</button>`).join("")}</div>
    <label class="f"><span>Gültig bis</span><input class="i" type="date" name="exp" value="${esc(x.exp || "")}"></label>
    ${id ? `<div class="card" style="margin-top:16px;background:var(--fill)"><h3>Dateien</h3>${filesBlock(x)}</div><button type="button" class="btn d" style="margin-top:12px" data-a="docdel" data-id="${esc(id)}">${ic("trash")}Dokument löschen</button>` : ""}`,
    save: r => { const o = { st: fv(r, "st"), exp: fv(r, "exp") }; if (id) patch(id, o); else { const t = fv(r, "t"); if (!t) { toast("Bitte einen Namen eingeben"); return false; } add("doc", Object.assign({ t, p: fv(r, "p") }, o)); } }
  });
}
A.docdel = async (el, id) => { closeSheet(true); if (!(await confirmDel("Dieses Dokument löschen?"))) return; remove(id); toast("Dokument gelöscht", { undo: () => restore(id) }); };

/* ---------- Notfall ---------- */
export function vNotf() {
  const list = soss(), hotels = books().filter(b => b.ty === "Hotel" && b.phone && !b.ph);
  let h = head("Notfall", "Antippen zum Anrufen");
  h += `<div class="list">${list.map(n => n.v ? `<a class="cell" href="tel:${esc(n.v.replace(/[^\d+]/g, ""))}" style="color:inherit" data-lp="sos" data-id="${esc(n.id)}"><span class="badge" style="background:${n.v === "911" ? "var(--red)" : "var(--acc)"}">${ic("phone")}</span><span class="sp"><b>${esc(n.t)}</b><br><span class="sm muted">${esc(n.v)}${n.s ? " · " + esc(n.s) : ""}</span></span></a>` : `<div class="cell" data-lp="sos" data-id="${esc(n.id)}"><span class="badge" style="background:var(--fill2);color:var(--mut)">${ic("phone")}</span><span class="sp"><b>${esc(n.t)}</b><br><span class="sm muted">${esc(n.s || "Nummer noch eintragen")}</span></span><button class="gbtn" data-a="sosedit" data-id="${esc(n.id)}" style="height:34px;font-size:14px">Eintragen</button></div>`).join("")}</div>`;
  if (hotels.length) h += `<div class="gh"><b>Unterkünfte</b></div><div class="list">${hotels.map(b => `<a class="cell" href="tel:${esc(b.phone.replace(/[^\d+]/g, ""))}" style="color:inherit"><span class="badge">${ic("bed")}</span><span class="sp"><b>${esc(b.t)}</b><br><span class="sm muted">${esc(b.phone)}</span></span></a>`).join("")}</div>`;
  h += `<p class="foot">Kreditkarte verloren: sofort sperren lassen und bei der Polizei melden. Versicherungsfall: zuerst die 24-Stunden-Nummer anrufen. Lange drücken zum Bearbeiten.</p>`;
  return { title: "Notfall", html: h, fab: () => sosSheet() };
}
function sosSheet(id) {
  const x = id ? get(id) : { t: "", v: "", s: "" };
  sheet({
    title: id ? x.t : "Neue Nummer",
    body: `<label class="f" style="margin-top:0"><span>Name</span><input class="i" name="t" value="${esc(x.t)}"></label><label class="f"><span>Telefonnummer</span><input class="i" type="tel" name="v" value="${esc(x.v || "")}" ${id ? "autofocus" : ""} placeholder="+1 …"></label><label class="f"><span>Hinweis</span><input class="i" name="s" value="${esc(x.s || "")}"></label>`,
    save: r => { const t = fv(r, "t"); if (!t) { toast("Bitte einen Namen eingeben"); return false; } const o = { t, v: fv(r, "v"), s: fv(r, "s") }; if (id) patch(id, o); else add("sos", Object.assign({ ord: 50 }, o)); }
  });
}
A.sosedit = (el, id) => sosSheet(id);
export function sosMenu(row) { const id = row.dataset.id; contextMenu(row, [{ label: "Bearbeiten", icon: "pencil", act: () => sosSheet(id) }, { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Gelöscht", { undo: () => restore(id) }); } }]); }

/* ---------- Merkzettel ---------- */
export function vMemo() {
  const me = ME(), p = UI.mv || me || "N";
  const a = memos().filter(x => x.for === p).sort((x, y) => (y.at || "").localeCompare(x.at || ""));
  const h = `${head("Merkzettel", "Für eure eigenen Ideen und Notizen")}${seg("mv", (me === "A" ? ["A", "N"] : ["N", "A"]).map(k => [k, NAME(k) + (k === me ? " (ich)" : "")]), p)}
  <form data-form="memo" class="card" style="padding:10px"><textarea class="i" name="memot" placeholder="Neue Notiz" maxlength="1000" style="min-height:70px;background:none"></textarea><button class="btn" type="submit" style="margin-top:8px;min-height:44px">${ic("plus")}Notiz sichern</button></form>
  ${a.length ? `<div class="list">${a.map(x => `<div class="it" data-lp="memo" data-id="${esc(x.id)}" data-a="memoedit"><div class="tx"><div class="t" style="white-space:pre-wrap">${esc(x.t)}</div><div class="s">${x.at ? fD(x.at) : ""}</div></div></div>`).join("")}</div>` : `<div class="empty">${ic("doc")}Noch keine Notizen.</div>`}`;
  return { title: "Merkzettel", html: h, fab: () => document.querySelector('[name="memot"]')?.focus() };
}
export function memoAdd(form) { const i = form.querySelector('[name="memot"]'), t = i.value.trim(); if (!t) return; add("memo", { t, for: UI.mv || ME() || "N", at: todayISO() }); i.value = ""; haptic(); toast("Notiz gesichert"); }
A.memoedit = (el, id) => { const x = get(id); sheet({ title: "Notiz", body: `<textarea class="i" name="t" style="min-height:180px">${esc(x.t)}</textarea><button type="button" class="btn d" style="margin-top:14px" data-a="memodel" data-id="${esc(id)}">${ic("trash")}Notiz löschen</button>`, save: r => { const t = fv(r, "t"); if (t) patch(id, { t }); } }); };
A.memodel = (el, id) => { closeSheet(true); remove(id); toast("Notiz gelöscht", { undo: () => restore(id) }); };
export function memoMenu(row) { const id = row.dataset.id; contextMenu(row, [{ label: "Bearbeiten", icon: "pencil", act: () => A.memoedit(row, id) }, { label: "Löschen", icon: "trash", danger: true, act: () => { remove(id); toast("Notiz gelöscht", { undo: () => restore(id) }); } }]); }

/* ---------- Wechselkurs ---------- */
export function vRate() {
  const r = rate(), R = cfg("rate"), hist = R.hist || {}, ks = Object.keys(hist).sort().slice(-60);
  let spark = "";
  if (ks.length > 2) {
    const vs = ks.map(k => hist[k]), mn = Math.min(...vs), mx = Math.max(...vs), W = 300, H = 60;
    const pts = vs.map((v, i) => `${(i / (vs.length - 1) * W).toFixed(1)},${(H - (mx === mn ? .5 : (v - mn) / (mx - mn)) * H).toFixed(1)}`).join(" ");
    spark = `<svg viewBox="0 -4 300 68" style="width:100%;height:64px;margin-top:12px" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg><div class="row xs muted" style="justify-content:space-between"><span>${fD(ks[0])} · ${nf(hist[ks[0]], 4)}</span><span>${nf(mn, 4)} bis ${nf(mx, 4)}</span></div>`;
  }
  const h = `${head("Wechselkurs", R.date ? "EZB-Referenzkurs vom " + fD(R.date) : "Startwert, wird mit Internet automatisch aktualisiert")}
  <div class="card"><div class="big" style="font-size:46px">${nf(r, 4)}</div><p class="muted">CA$ für 1 €</p>${spark}</div>
  <div class="card"><label class="f" style="margin-top:0"><span>Euro</span><input class="i" inputmode="decimal" id="cvE" value="100" data-live="cvE" style="font-size:24px;font-weight:700"></label><label class="f"><span>Kanadische Dollar</span><input class="i" inputmode="decimal" id="cvC" value="${nf(100 * r)}" data-live="cvC" style="font-size:24px;font-weight:700"></label></div>
  <button class="btn g" data-a="rateNow">${ic("refresh")}Jetzt aktualisieren</button>
  <p class="foot">Bezahlte Posten behalten den Kurs vom Zahltag. Den echten Betrag laut Kreditkarte könnt ihr bei jeder Buchung und Ausgabe eintragen, er hat Vorrang.</p>`;
  return { title: "Wechselkurs", html: h };
}
export function liveConv(inp) {
  const r = rate(), v = parseAmt(inp.value);
  if (inp.id === "cvE") document.getElementById("cvC").value = isFinite(v) ? nf(v * r) : "";
  else document.getElementById("cvE").value = isFinite(v) ? nf(v / r) : "";
}
A.rateNow = async () => { const ok = await refreshRate(true); toast(ok ? "Kurs aktualisiert" : "Kurs gerade nicht erreichbar"); };

/* ---------- Einstellungen ---------- */
export function vSet() {
  const me = ME(), th = dev.get("theme", me === "A" ? "beere" : "wald");
  let h = `${head("Einstellungen")}
  <div class="card"><h3>${S.mode === "cloud" ? "Dieses Konto gehört" : "Dieses iPhone gehört"}</h3>${seg("me", [["N", NAME("N")], ["A", NAME("A")]], me)}</div>
  <div class="card"><h3>Farben auf diesem iPhone</h3><div class="themes">${Object.entries(THEMES).map(([k, [n, c]]) => `<button class="${k === th ? "on" : ""}" data-a="theme" data-k="${k}" aria-pressed="${k === th}"><span class="sw" style="background:${c[0]}"><i style="background:linear-gradient(135deg,transparent 50%,${c[4]} 50%)"></i><i style="inset:28% ;border-radius:50%;background:${c[1]}"></i></span>${esc(n)}</button>`).join("")}</div><p class="xs muted">Jede Person wählt auf ihrem iPhone, die Daten bleiben gemeinsam.</p></div>
  <div class="list">${btnCell("budget", "wallet", "Gesamtbudget", main().budget ? nf(main().budget, 0) + " €" : "festlegen")}${btnCell("startedit", "house", "Startseite anpassen")}</div>`;
  if (S.mode === "cloud") {
    const pu = pendingUploads();
    h += `<div class="card"><h3>Daten</h3><p class="sm">${syncLine()}</p>${pu ? `<p class="sm warn" style="margin-top:6px">${pu} Datei${pu > 1 ? "en warten" : " wartet"} auf das Hochladen.</p>` : ""}<div class="btns"><button class="btn t" data-a="syncnow">${ic("refresh")}Abgleichen</button><button class="btn t" data-a="cacheall">${ic("download")}Dateien offline</button></div><p class="xs muted">Angemeldet als ${esc(S.user ? S.user.email : "")}</p></div>`;
  } else if (S.mode === "demo") h += `<div class="card"><h3>Vorschau</h3><p class="sm">${syncLine()}</p></div>`;
  h += pushCard();
  h += `<div class="list">${btnCell("import", "paste", "Von Claude einfügen")}${btnCell("backup", "download", "Sicherung exportieren")}</div>
  <div class="card"><h3>App auf den Home-Bildschirm</h3><ol class="sm" style="padding-left:20px;margin:0;line-height:1.6"><li>Die Adresse der App in Safari öffnen.</li><li>Auf „…“ neben der Adressleiste tippen, dann „Teilen“.</li><li>„Zum Home-Bildschirm“ wählen.</li><li>„Als Web-App öffnen“ eingeschaltet lassen und „Hinzufügen“.</li></ol></div>
  ${S.mode === "cloud" ? `<button class="btn d" data-a="logout">${ic("logout")}Abmelden</button>` : ""}
  <p class="foot" style="text-align:center;margin-top:16px">Version ${VERSION}</p>`;
  return { title: "Einstellungen", html: h };
}
A.theme = el => { dev.set("theme", el.dataset.k); applyTheme(el.dataset.k); haptic(); };
A.startedit = () => { UI.edit = true; go("#start"); };
A.syncnow = async () => { await syncNow(); toast(S.status === "online" ? "Abgeglichen" : "Abgleich gerade nicht möglich"); };
A.cacheall = async () => { toast("Dateien werden geladen …"); const n = await cacheAllFiles(); toast(n ? `${n} Datei${n > 1 ? "en" : ""} offline verfügbar` : "Noch keine Dateien"); };
A.backup = () => exportBackup();
A.pdf = () => exportPdf();
A.logout = async () => {
  const c = await actionSheet(S.outbox.length ? `${S.outbox.length} Änderungen sind noch nicht abgeglichen. Trotzdem abmelden?` : "Von diesem iPhone abmelden? Die Daten bleiben in der Datenbank.", [{ label: "Abmelden", danger: true, value: true }]);
  if (c) { await logout(true); location.reload(); }
};

/* ---------- Suche ---------- */
export function vSearch() {
  const q = UI.q.trim().toLowerCase(), hit = s => String(s || "").toLowerCase().includes(q);
  const r = [];
  if (q) {
    tasks().forEach(x => { if (hit(x.t) || hit(x.note)) r.push(["Aufgabe", x.t, "#aufgabe/" + x.id, "checklist"]); });
    books().forEach(x => { if (hit(x.t) || hit(x.nr) || hit(x.addr) || hit(x.place) || hit(x.notes)) r.push(["Buchung", x.t, "#buchung/" + x.id, "plane"]); });
    packs().forEach(x => { if (hit(x.t)) r.push(["Packliste", x.t, "#packliste", "suitcase"]); });
    docs().forEach(x => { if (hit(x.t)) r.push(["Dokument", x.t + " · " + NAME(x.p), "#dokumente", "idcard"]); });
    exps().forEach(x => { if (hit(x.note) || hit(x.cat)) r.push(["Ausgabe", (x.note || x.cat) + " · " + fD(x.date), "#geld", "wallet"]); });
    memos().forEach(x => { if (hit(x.t)) r.push(["Merkzettel", x.t.slice(0, 60), "#merk", "doc"]); });
    shops().forEach(x => { if (hit(x.t)) r.push(["Einkauf", x.t, "#einkauf", "cart"]); });
    soss().forEach(x => { if (hit(x.t) || hit(x.v)) r.push(["Notfall", x.t, "#notfall", "phone"]); });
  }
  const h = `${head("Suche")}<label class="srch">${ic("search", "s muted")}<input class="i" placeholder="In allem suchen" data-live="srch" value="${esc(UI.q)}" enterkeyhint="search" autofocus autocomplete="off"></label>
  <div id="srchR">${q ? (r.length ? `<div class="list">${r.slice(0, 80).map(([k, t, href, i]) => `<a class="cell" href="${href}" style="color:inherit"><span class="badge">${ic(i)}</span><span class="sp">${esc(t)}<br><span class="xs muted">${k}</span></span>${ic("right", "s chev")}</a>`).join("")}</div>` : `<div class="empty">Nichts gefunden.</div>`) : `<p class="foot">Aufgaben, Buchungen, Packliste, Dokumente, Ausgaben, Notizen und Notfallnummern.</p>`}</div>`;
  return { title: "Suche", html: h };
}

/* ---------- Von Claude einfügen ---------- */
A.import = () => {
  sheet({
    title: "Von Claude einfügen",
    body: `<p class="sm muted" style="margin:0 4px 10px">Claude schickt euch im Chat einen Code, der mit K27: beginnt. Kopieren und hier einfügen.</p>
    <button type="button" class="btn t" data-a="impclip">${ic("paste")}Aus der Zwischenablage</button>
    <label class="f"><span>Code</span><textarea class="i code" name="code" placeholder="K27:…" style="min-height:110px"></textarea></label>
    <div id="impP"></div>`,
    onOpen: r => r.querySelector('[name="code"]').addEventListener("input", () => impPreview(r)),
    saveIcon: "check",
    save: r => { try { const items = parseImport(fv(r, "code")); applyImport(items); toast(items.length === 1 ? "1 Eintrag übernommen" : items.length + " Einträge übernommen"); } catch (e) { toast(e.message); return false; } }
  });
};
function impPreview(r) {
  const box = r.querySelector("#impP");
  try { const items = parseImport(fv(r, "code")); box.innerHTML = `<div class="list" style="margin-top:12px;background:var(--fill)">${items.map(it => `<div class="cell plain" style="background:none">${ic("plus", "s okc")}<span class="sp sm">${esc(describeImport(it))}</span></div>`).join("")}</div><p class="foot">Mit dem Häkchen oben rechts übernehmen.</p>`; }
  catch (e) { box.innerHTML = fv(r, "code") ? `<p class="sm red" style="margin:10px 4px">${esc(e.message)}</p>` : ""; }
}
A.impclip = async el => {
  const r = el.closest(".sh-b");
  try { const t = await navigator.clipboard.readText(); r.querySelector('[name="code"]').value = t; impPreview(r); }
  catch (e) { toast("Bitte den Code unten einfügen"); r.querySelector('[name="code"]').focus(); }
};
export { saveUI };
