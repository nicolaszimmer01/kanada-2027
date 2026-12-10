/* Reisen · Dokumente scannen (F21), ohne fremde Bibliothek.
   scanDoc(): Promise<File|null>. Ablauf: Foto mit der Kamera, vier Ecken (Vorschlag aus dem Bild, ziehbar),
   perspektivisch gerade ziehen, Farbe oder Schwarzweiß, mehrere Seiten, am Ende ein PDF.
   Muss aus einem Tipp heraus aufgerufen werden (öffnet die Kamera sofort). Alles bleibt auf dem Gerät. */
import { esc, ic, haptic, todayISO, fD } from "./core.js";
import { toast } from "./ui.js";

const MAXS = 2000; // längste Seite des Fotos und des Ergebnisses in Pixeln

/* ---------- Bild laden ---------- */
async function loadImg(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.decoding = "async"; im.src = url;
    await im.decode();
    const k = Math.min(1, MAXS / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- Ecken-Vorschlag ----------
   Verkleinern, Graustufen, Schwelle nach Otsu, größte helle Fläche (das Papier), deren Extrempunkte als Ecken.
   Klappt bei hellem Papier auf dunklerem Grund; sonst Rahmen mit 8 % Rand. */
export function suggestCorners(canvas) {
  const W = canvas.width, H = canvas.height, k = Math.min(1, 220 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(canvas, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, N = w * h, gray = new Uint8Array(N), hist = new Array(256).fill(0);
  for (let i = 0; i < N; i++) { const v = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; gray[i] = v; hist[v]++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = N - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } }
  const lab = new Int32Array(N).fill(-1), st = new Int32Array(N); let bestL = -1, bestN = 0, L = 0;
  for (let i = 0; i < N; i++) {
    if (gray[i] <= th || lab[i] >= 0) continue;
    let sp = 0, n = 0; st[sp++] = i; lab[i] = L;
    while (sp) { const j = st[--sp]; n++; const x = j % w, y = (j / w) | 0;
      if (x > 0 && lab[j - 1] < 0 && gray[j - 1] > th) { lab[j - 1] = L; st[sp++] = j - 1; }
      if (x < w - 1 && lab[j + 1] < 0 && gray[j + 1] > th) { lab[j + 1] = L; st[sp++] = j + 1; }
      if (y > 0 && lab[j - w] < 0 && gray[j - w] > th) { lab[j - w] = L; st[sp++] = j - w; }
      if (y < h - 1 && lab[j + w] < 0 && gray[j + w] > th) { lab[j + w] = L; st[sp++] = j + w; } }
    if (n > bestN) { bestN = n; bestL = L; } L++;
  }
  const fb = [[.08, .08], [.92, .08], [.92, .92], [.08, .92]].map(([x, y]) => [x * W, y * H]);
  if (bestL < 0 || bestN < N * 0.08 || bestN > N * 0.97) return fb;
  let tl = [0, 0, 1e9], tr = [0, 0, -1e9], br = [0, 0, -1e9], bl = [0, 0, 1e9];
  for (let i = 0; i < N; i++) { if (lab[i] !== bestL) continue; const x = i % w, y = (i / w) | 0;
    if (x + y < tl[2]) tl = [x, y, x + y]; if (x + y > br[2]) br = [x, y, x + y]; if (x - y > tr[2]) tr = [x, y, x - y]; if (x - y < bl[2]) bl = [x, y, x - y]; }
  const s = 1 / k;
  return [tl, tr, br, bl].map(([x, y]) => [Math.min(W, (x + .5) * s), Math.min(H, (y + .5) * s)]);
}

/* ---------- Perspektive: Viereck → Rechteck ---------- */
function solve(A, b) { // Gauß mit Pivot, 8×8
  const n = b.length; for (let i = 0; i < n; i++) A[i].push(b[i]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; } }
  return A.map((r, i) => r[n] / r[i]);
}
/** Homographie, die Punkte src[i] auf dst[i] abbildet (je vier [x,y]) */
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  return solve(A, b).concat(1);
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function warp(canvas, q) {
  let W = Math.round(Math.max(dist(q[0], q[1]), dist(q[3], q[2]))), H = Math.round(Math.max(dist(q[0], q[3]), dist(q[1], q[2])));
  const k = Math.min(1, MAXS / Math.max(W, H)); W = Math.max(20, Math.round(W * k)); H = Math.max(20, Math.round(H * k));
  const m = homography([[0, 0], [W, 0], [W, H], [0, H]], q); // Ziel → Quelle
  const sw = canvas.width, sh = canvas.height, sd = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
  const out = document.createElement("canvas"); out.width = W; out.height = H;
  const og = out.getContext("2d"), od = og.createImageData(W, H), o = od.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + .5, Y = y + .5, z = m[6] * X + m[7] * Y + m[8], sx = (m[0] * X + m[1] * Y + m[2]) / z - .5, sy = (m[3] * X + m[4] * Y + m[5]) / z - .5;
    const x0 = Math.max(0, Math.min(sw - 2, Math.floor(sx))), y0 = Math.max(0, Math.min(sh - 2, Math.floor(sy))), fx = Math.max(0, Math.min(1, sx - x0)), fy = Math.max(0, Math.min(1, sy - y0));
    const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4, t = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) o[t + c] = (sd[i00 + c] * (1 - fx) + sd[i10 + c] * fx) * (1 - fy) + (sd[i01 + c] * (1 - fx) + sd[i11 + c] * fx) * fy;
    o[t + 3] = 255;
  }
  og.putImageData(od, 0, 0);
  return out;
}
/** Schwarzweiß wie ein Kopierer: Schwelle gegen den örtlichen Mittelwert (Integralbild), Schatten verschwinden */
export function toBW(canvas) {
  const W = canvas.width, H = canvas.height, out = document.createElement("canvas"); out.width = W; out.height = H;
  const d = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H), p = d.data, g = new Float32Array(W * H), I = new Float64Array((W + 1) * (H + 1));
  for (let i = 0; i < W * H; i++) g[i] = p[i * 4] * .299 + p[i * 4 + 1] * .587 + p[i * 4 + 2] * .114;
  for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += g[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; } }
  const R = Math.max(6, Math.round(Math.max(W, H) / 40));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    const s = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0], mean = s / ((x1 - x0) * (y1 - y0));
    const v = g[y * W + x] < mean * .86 ? 0 : 255, t = (y * W + x) * 4; p[t] = p[t + 1] = p[t + 2] = v; p[t + 3] = 255;
  }
  out.getContext("2d").putImageData(d, 0, 0);
  return out;
}

/* ---------- PDF aus JPEG-Seiten (DCTDecode), Seitenbreite A4 (595 pt), Höhe nach Bild ---------- */
export async function makePdf(pages) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = x => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  put("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n".replace(/[\u0080-ÿ]/g, c => c) );
  const obj = (id, body) => { offs[id] = len; put(`${id} 0 obj\n`); body(); put("\nendobj\n"); };
  obj(1, () => put("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => put(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  for (let i = 0; i < n; i++) {
    const { jpg, w, h } = pages[i], pw = 595, ph = Math.round(595 * h / w * 100) / 100, P = 3 + i * 3;
    const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(P, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${P + 1} 0 R >> >> /Contents ${P + 2} 0 R >>`));
    obj(P + 1, () => { put(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); put(jpg); put("\nendstream"); });
    obj(P + 2, () => put(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  }
  const total = 3 + n * 3, xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, "0") + " 00000 n \n";
  put(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
const jpegOf = c => new Promise(r => c.toBlob(b => r(b), "image/jpeg", .82)).then(b => b.arrayBuffer()).then(a => new Uint8Array(a));

/* ---------- Oberfläche ---------- */
export function scanDoc() {
  return new Promise(resolve => {
    const pages = []; // { canvas, bw }
    let cur = null, q = null, mode = "pick", bw = false;
    const box = document.createElement("div"); box.className = "scan"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Dokument scannen");
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.setAttribute("capture", "environment"); inp.hidden = true;
    box.appendChild(inp); document.body.appendChild(box);
    const done = f => { box.classList.remove("in"); setTimeout(() => box.remove(), 260); resolve(f); };
    const shoot = () => { inp.value = ""; inp.click(); };
    inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      draw(`<div class="sc-wait">Foto wird vorbereitet …</div>`);
      try { cur = await loadImg(f); q = suggestCorners(cur); mode = "crop"; render(); }
      catch (e) { toast("Foto konnte nicht geladen werden"); mode = pages.length ? "pages" : "pick"; render(); }
    });
    inp.addEventListener("cancel", () => { if (mode === "pick" && !pages.length) done(null); });
    function draw(body, foot = "") {
      box.innerHTML = "";
      box.insertAdjacentHTML("beforeend", `<div class="sc-h"><button class="gbtn ic" data-sc="x" aria-label="Abbrechen">${ic("x")}</button><b>${mode === "crop" ? "Ecken anpassen" : mode === "pages" ? pages.length + (pages.length === 1 ? " Seite" : " Seiten") : "Scannen"}</b><span style="width:44px"></span></div><div class="sc-b">${body}</div><div class="sc-f">${foot}</div>`);
      box.appendChild(inp);
    }
    function render() {
      if (mode === "pick") return draw(`<div class="sc-wait">${ic("camera", "l")}<p>Lege das Dokument auf einen dunklen Untergrund und fotografiere es von oben.</p></div>`, `<button class="btn" data-sc="shoot">${ic("camera")}Foto aufnehmen</button>`);
      if (mode === "crop") {
        draw(`<div class="sc-crop"><canvas class="sc-img"></canvas><svg class="sc-q"><polygon/></svg>${[0, 1, 2, 3].map(i => `<span class="sc-k" data-k="${i}" role="slider" aria-label="Ecke ${i + 1}" tabindex="0"></span>`).join("")}</div>`,
          `<button class="btn t" data-sc="reset">Ganzes Bild</button><button class="btn" data-sc="cut">${ic("check")}Weiter</button>`);
        const cv = box.querySelector(".sc-img"); cv.width = cur.width; cv.height = cur.height; cv.getContext("2d").drawImage(cur, 0, 0);
        requestAnimationFrame(place); wireDrag(); return;
      }
      const last = pages[pages.length - 1];
      draw(`<div class="sc-prev"><canvas class="sc-pg"></canvas></div><div class="sc-th">${pages.map((p, i) => `<button class="sc-t${i === pages.length - 1 ? " on" : ""}" data-sc="del" data-i="${i}" aria-label="Seite ${i + 1} entfernen"><canvas></canvas><i>${ic("x", "s")}</i></button>`).join("")}</div>`,
        `<div class="seg sc-mode"><button class="${last && !last.bw ? "on" : ""}" data-sc="col">Farbe</button><button class="${last && last.bw ? "on" : ""}" data-sc="bw">Schwarzweiß</button></div>
        <div class="sc-row"><button class="btn t" data-sc="more">${ic("plus")}Weitere Seite</button><button class="btn" data-sc="pdf">${ic("check")}Fertig</button></div>`);
      const show = (cv, p) => { const s = p.bw ? p.bwc || (p.bwc = toBW(p.canvas)) : p.canvas; cv.width = s.width; cv.height = s.height; cv.getContext("2d").drawImage(s, 0, 0); };
      if (last) show(box.querySelector(".sc-pg"), last);
      box.querySelectorAll(".sc-t canvas").forEach((c, i) => { const p = pages[i], s = p.bw ? p.bwc || (p.bwc = toBW(p.canvas)) : p.canvas, k = 120 / Math.max(s.width, s.height); c.width = Math.round(s.width * k); c.height = Math.round(s.height * k); c.getContext("2d").drawImage(s, 0, 0, c.width, c.height); });
    }
    function geo() { const cv = box.querySelector(".sc-img"), r = cv.getBoundingClientRect(), wr = box.querySelector(".sc-crop").getBoundingClientRect(); return { k: r.width / cur.width, ox: r.left - wr.left, oy: r.top - wr.top }; }
    function place() {
      const G = geo(), pts = q.map(([x, y]) => [G.ox + x * G.k, G.oy + y * G.k]);
      box.querySelectorAll(".sc-k").forEach((el, i) => { el.style.left = pts[i][0] + "px"; el.style.top = pts[i][1] + "px"; });
      box.querySelector(".sc-q polygon").setAttribute("points", pts.map(p => p.join(",")).join(" "));
    }
    function wireDrag() {
      box.querySelectorAll(".sc-k").forEach(el => {
        el.addEventListener("pointerdown", e => {
          e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add("drag"); haptic();
          const i = +el.dataset.k, G = geo(), wr = box.querySelector(".sc-crop").getBoundingClientRect();
          const mv = ev => { q[i] = [Math.max(0, Math.min(cur.width, (ev.clientX - wr.left - G.ox) / G.k)), Math.max(0, Math.min(cur.height, (ev.clientY - wr.top - G.oy) / G.k))]; place(); };
          const up = () => { el.classList.remove("drag"); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
          el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
        });
        el.addEventListener("keydown", e => { const i = +el.dataset.k, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const s = Math.max(cur.width, cur.height) / 100; q[i] = [Math.max(0, Math.min(cur.width, q[i][0] + d[0] * s)), Math.max(0, Math.min(cur.height, q[i][1] + d[1] * s))]; place(); });
      });
    }
    box.addEventListener("click", async e => {
      const b = e.target.closest("[data-sc]"); if (!b) return;
      const a = b.dataset.sc;
      if (a === "x") { if (pages.length && !b.dataset.arm) { b.dataset.arm = "1"; b.classList.add("arm"); toast("Nochmal tippen verwirft die Seiten"); setTimeout(() => { delete b.dataset.arm; b.classList.remove("arm"); }, 3000); return; } return done(null); }
      if (a === "shoot" || a === "more") return shoot();
      if (a === "reset") { q = [[0, 0], [cur.width, 0], [cur.width, cur.height], [0, cur.height]]; return place(); }
      if (a === "cut") { draw(`<div class="sc-wait">Wird gerade gezogen …</div>`); await new Promise(r => setTimeout(r, 30)); pages.push({ canvas: warp(cur, q), bw }); cur = null; mode = "pages"; haptic(); return render(); }
      if (a === "col" || a === "bw") { bw = a === "bw"; const p = pages[pages.length - 1]; if (p) p.bw = bw; return render(); }
      if (a === "del") { pages.splice(+b.dataset.i, 1); if (!pages.length) mode = "pick"; return render(); }
      if (a === "pdf") {
        if (!pages.length) return;
        draw(`<div class="sc-wait">PDF wird erstellt …</div>`);
        const P = [];
        for (const p of pages) { const s = p.bw ? p.bwc || toBW(p.canvas) : p.canvas; P.push({ jpg: await jpegOf(s), w: s.width, h: s.height }); }
        const blob = await makePdf(P);
        return done(new File([blob], `Scan ${fD(todayISO())}.pdf`, { type: "application/pdf" }));
      }
    });
    render(); requestAnimationFrame(() => box.classList.add("in"));
    shoot();
  });
}
