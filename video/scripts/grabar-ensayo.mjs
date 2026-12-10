// Graba las tomas de producto del ensayo, con la app REAL corriendo en MODO SIMULADO.
// Los pagos se fingen con /api/dev/simulate (el mismo payload que manda Pey), así que el video
// de ensayo lleva el rótulo "Ensayo en modo simulado". Las tomas finales con dinero real se graban a mano
// (ver video/README.md).
//
//   PEY_MOCK=1 DATABASE_PATH=/tmp/ensayo.db PORT=3100 npm start      (en la raíz del repo)
//   node scripts/grabar-ensayo.mjs http://localhost:3100
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, rmSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = process.argv[2] || "http://localhost:3100";
const OUT = "tomas/ensayo";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const salud = await (await fetch(BASE + "/api/salud")).json();
if (salud.modo !== "simulado") throw new Error("El ensayo solo se graba en modo simulado.");

const api = async (path, body, headers = {}) => {
  const r = await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${path}: ${JSON.stringify(j)}`);
  return j;
};
const pagar = (holdId) => api("/api/dev/simulate", { holdId, via: "pn" });

// Cursor visible: un punto que sigue al mouse y hace un pulso al dar clic.
const CURSOR = `
  addEventListener("DOMContentLoaded", () => {
    const c = document.createElement("div");
    c.style.cssText = "position:fixed;z-index:2147483647;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgb(28 28 26 / .35);border:2px solid #fff;pointer-events:none;left:-50px;top:-50px;transition:transform .12s";
    document.body.appendChild(c);
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => (c.style.transform = "scale(.7)"), true);
    addEventListener("mouseup", () => (c.style.transform = "scale(1)"), true);
  });`;

// Grabadora por pestaña con el screencast de Chrome: cuadros JPG con su hora exacta.
class Grabadora {
  constructor(page, nombre, w, h) { Object.assign(this, { page, nombre, w, h, cuadros: [] }); this.dir = `${OUT}/${nombre}-cuadros`; }
  async iniciar() {
    rmSync(this.dir, { recursive: true, force: true }); mkdirSync(this.dir, { recursive: true });
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
      if (this.parado) return;
      const f = `${this.dir}/${String(this.cuadros.length).padStart(5, "0")}.jpg`;
      writeFileSync(f, Buffer.from(data, "base64"));
      this.cuadros.push({ f, t: metadata.timestamp });
      await this.cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await this.cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: this.w, maxHeight: this.h });
  }
  async detener(t0, t1) {
    this.parado = true;
    await this.cdp.send("Page.stopScreencast");
    // Lista para el concat de ffmpeg: cada cuadro dura hasta el siguiente. Empieza en t0 para que todas
    // las tomas de un mismo momento queden alineadas.
    const c = this.cuadros.filter((x) => x.t <= t1);
    const lineas = [];
    c.forEach((x, i) => {
      const ini = i === 0 ? t0 : x.t;
      const fin = i + 1 < c.length ? c[i + 1].t : t1;
      lineas.push(`file '${x.f.split("/").pop()}'`, `duration ${Math.max(0.001, fin - ini).toFixed(4)}`);
    });
    lineas.push(`file '${c.at(-1).f.split("/").pop()}'`);
    writeFileSync(`${this.dir}/lista.txt`, lineas.join("\n"));
    const out = `${OUT}/${this.nombre}.mp4`, tmp = `${OUT}/${this.nombre}.tmp.mp4`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${this.dir}/lista.txt`,
      "-vf", `scale=${this.w}:${this.h}:force_original_aspect_ratio=decrease,pad=${this.w}:${this.h}:-1:-1:color=0xEFEDDE,fps=30,format=yuv420p`,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", tmp]);
    renameSync(tmp, out);
    rmSync(this.dir, { recursive: true, force: true });
    console.log(`  ${out} (${(t1 - t0).toFixed(1)} s, ${c.length} cuadros)`);
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const escritorio = () => browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4 / 3 });
const celular = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: false });
const nueva = async (ctx) => { const p = await ctx.newPage(); await p.addInitScript(CURSOR); return p; };
const ahora = async (page) => (await page.context().newCDPSession(page)).send("Runtime.evaluate", { expression: "1" }).then(() => Date.now() / 1000);

async function toma(nombre, pestañas, fn) {
  console.log(`Toma ${nombre}`);
  const gs = pestañas.map(([p, n, w, h]) => new Grabadora(p, n, w, h));
  for (const g of gs) await g.iniciar();
  await sleep(600);
  const t0 = Date.now() / 1000;
  await fn();
  const t1 = Date.now() / 1000;
  for (const g of gs) await g.detener(t0, t1);
}

async function clic(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  await sleep(200);
  const b = await locator.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 18 });
  await sleep(250);
  await page.mouse.down(); await sleep(90); await page.mouse.up();
}
async function escribir(page, locator, texto) {
  await clic(page, locator);
  await locator.pressSequentially(texto, { delay: 70 });
  await sleep(300);
}

// ---------- Toma A: el estudio abre inscripciones ----------
const ctxA = await escritorio();
const org = await nueva(ctxA);
await org.goto(BASE + "/");
await org.waitForLoadState("networkidle");
await sleep(800);
let eventoId;
await toma("A-organizador", [[org, "A-organizador", 1920, 1200]], async () => {
  await sleep(2500);
  await org.evaluate(() => document.getElementById("crear").scrollIntoView({ behavior: "smooth", block: "start" }));
  await sleep(1800);
  await clic(org, org.getByRole("button", { name: "Pilates Reformer", exact: true }));
  const lugares = org.getByLabel("Lugares");
  await clic(org, lugares); await lugares.fill(""); await lugares.pressSequentially("3", { delay: 90 });
  // La plantilla ya trae 20 s de tiempo para pagar (solo para el ensayo).
  await sleep(500);
  await clic(org, org.getByRole("button", { name: "Abrir inscripciones" }));
  await org.getByText("¡Abriste las inscripciones").waitFor();
  await sleep(3200);
  const href = await org.getByRole("link", { name: /Ir al panel/ }).getAttribute("href");
  eventoId = href.split("/").pop();
});
console.log("  evento", eventoId);

// ---------- Toma B: Ana aparta y paga ----------
const ana = await nueva(await celular());
await ana.goto(`${BASE}/e/${eventoId}`); await ana.waitForLoadState("networkidle");
let anaHold;
await toma("B-inscripcion", [[ana, "B-ana", 780, 1688]], async () => {
  await sleep(1500);
  await escribir(ana, ana.getByLabel("Tu nombre"), "Ana");
  await escribir(ana, ana.getByLabel("Tu celular"), "5512345678");
  await clic(ana, ana.getByRole("button", { name: /Apartar por/ }));
  await ana.waitForURL(/\/h\//);
  anaHold = Number(ana.url().match(/\/h\/(\d+)/)[1]);
  await sleep(4500);
  await pagar(anaHold);
  await sleep(4000);
});

// Eli ya pagó antes (fuera de cámara), para que la clase se vea viva.
const eli = await api(`/api/events/${eventoId}/join`, { name: "Eli", phone: "5512340001" });
await pagar(eli.holdId);

// ---------- Toma C: la cascada, en tres pantallas a la vez ----------
const pant = await nueva(await escritorio());
await pant.goto(`${BASE}/pantalla/${eventoId}`); await pant.waitForLoadState("networkidle");
const beto = await nueva(await celular());
await beto.goto(`${BASE}/e/${eventoId}`); await beto.waitForLoadState("networkidle");
const caro = await nueva(await celular());
await caro.goto(`${BASE}/e/${eventoId}`); await caro.waitForLoadState("networkidle");
await sleep(1000);
await toma("C-cascada", [[pant, "C-pantalla", 1920, 1200], [beto, "C-beto", 780, 1688], [caro, "C-caro", 780, 1688]], async () => {
  await sleep(1500);
  await escribir(beto, beto.getByLabel("Tu nombre"), "Beto");
  await escribir(beto, beto.getByLabel("Tu celular"), "5512345679");
  await clic(beto, beto.getByRole("button", { name: /Apartar por/ }));
  await beto.waitForURL(/\/h\//);
  await sleep(1500);
  await caro.reload(); await caro.waitForLoadState("networkidle"); await sleep(600);
  await escribir(caro, caro.getByLabel("Tu nombre"), "Caro");
  await escribir(caro, caro.getByLabel("Tu celular"), "5512345670");
  await clic(caro, caro.getByRole("button", { name: /Formarme en la fila/ }));
  await caro.waitForURL(/\/w\//);
  // Se acaba el tiempo de Beto (20 s en el ensayo) y el lugar pasa a Caro.
  await caro.waitForURL(/\/h\//, { timeout: 60000 });
  const caroHold = Number(caro.url().match(/\/h\/(\d+)/)[1]);
  await sleep(4500);
  await pagar(caroHold);
  await sleep(4500);
});

// ---------- Toma D: Ana cede su lugar pagado; queda por devolver ----------
const dani = await api(`/api/events/${eventoId}/join`, { name: "Dani", phone: "5512340002" });
const panelOrg = await nueva(ctxA);
await panelOrg.goto(`${BASE}/panel/${eventoId}`); await panelOrg.waitForLoadState("networkidle");
await sleep(1500);
await panelOrg.evaluate(() => window.scrollTo({ top: 0 }));
await toma("D-ceder", [[panelOrg, "D-panel", 1920, 1200], [ana, "D-ana", 780, 1688]], async () => {
  await sleep(1500);
  await ana.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }));
  await sleep(1200);
  await clic(ana, ana.getByRole("button", { name: "Ya no puedo ir" }));
  await sleep(1200);
  await clic(ana, ana.getByRole("button", { name: /Sí, ceder/ }));
  await sleep(3000);
  // Dani, el siguiente de la fila, recibe el lugar y paga.
  const h = await (await fetch(`${BASE}/api/waitlist/${dani.waitlistId}?t=${dani.token}`)).json();
  if (h.holdId) await pagar(h.holdId);
  await sleep(2500);
  await panelOrg.getByText("Por devolver").first().scrollIntoViewIfNeeded().catch(() => {});
  await sleep(4000);
});

// ---------- Toma E: la pantalla al final ----------
await pant.reload(); await pant.waitForLoadState("networkidle");
await toma("E-final", [[pant, "E-pantalla", 1920, 1200]], async () => { await sleep(6000); });

await browser.close();
console.log("Listo:", OUT);
