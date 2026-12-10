// Compone las escenas de producto (tomas grabadas de la app) sobre placas con la marca, y une el corte completo.
//   node scripts/compone.mjs ensayo     usa tomas/ensayo (modo simulado, con rótulo)
//   node scripts/compone.mjs real       usa tomas/real (grabadas con dinero real; ver README)
// Requiere que ya existan salida/01-caos.mp4, 02-aparta.mp4, 05-detras.mp4 y 06-cierre.mp4 (render-escena.mjs).
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, renameSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MODO = process.argv[2] || "ensayo";
const TOMAS = `tomas/${MODO}`;
const TMP = `salida/tmp-${MODO}`;
mkdirSync(TMP, { recursive: true });
// Tiempos clave de cada toma (segundos desde el inicio de la toma). El ensayo los trae medidos;
// para las tomas reales se escriben en tomas/real/tiempos.json (ver README).
const T = JSON.parse(readFileSync(`${TOMAS}/tiempos.json`, "utf8"));
const SIMULADO = MODO === "ensayo";

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(resolve("escenas/lienzo.html")).href);
await page.evaluate(() => document.fonts.ready);

/** Dibuja HTML a un PNG de 1920×1080 (transparente si no se pinta fondo). */
async function png(nombre, html, { fondo = "transparent" } = {}) {
  await page.evaluate(({ html, fondo }) => { document.body.style.background = fondo; document.body.innerHTML = html; }, { html, fondo });
  await page.evaluate(() => document.fonts.ready);
  const f = `${TMP}/${nombre}.png`;
  await page.screenshot({ path: f, omitBackground: fondo === "transparent" });
  return f;
}
const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
const ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30"];
function salida(nombre, args) {
  const tmp = `${TMP}/${nombre}.tmp.mp4`, out = `${TMP}/${nombre}.mp4`;
  ff([...args, ...ENC, "-an", tmp]);
  renameSync(tmp, out);
  console.log("  " + out);
  return out;
}

// ---------- Piezas gráficas ----------
// Rótulo de honestidad. pos: CSS de posición (por defecto, arriba a la derecha).
const rotuloEn = (pos = "right:34px;top:34px;bottom:auto") => SIMULADO
  ? `<div class="rotulo" style="${pos}">Ensayo en modo simulado: pagos de prueba, sin dinero</div>`
  : `<div class="rotulo" style="${pos};background:var(--naranja-deep)">Pagos reales con CoDi, de $1</div>`;
const rotulo = rotuloEn();
const marco = (x, y, w, h, r, fondo = "var(--crema)") =>
  `<div class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${r}px;background:${fondo};box-shadow:0 30px 60px -20px rgb(22 51 111 / .35), 0 0 0 1px rgb(22 51 111 / .08)"></div>`;
const etiqueta = (x, y, t, sub = "") =>
  `<div class="abs" style="left:${x}px;top:${y}px"><div class="cond" style="font-size:30px;color:var(--indigo)">${t}</div>${sub ? `<div style="font:500 22px 'Instrument Sans';color:var(--gris);margin-top:6px">${sub}</div>` : ""}</div>`;
const pastilla = (t) =>
  `<div class="abs cond" style="left:50%;bottom:58px;transform:translateX(-50%);max-width:1500px;text-align:center;padding:20px 34px 22px;border-radius:999px;background:var(--indigo);color:var(--papel);font-size:34px;line-height:1.1;white-space:nowrap">${t}</div>`;
const mascara = async (nombre, w, h, r) =>
  png(nombre, `<div style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;border-radius:${r}px;background:#fff"></div>`, { fondo: "#000" });

/** Superpone PNG de 1920×1080 con aparición suave en el segundo indicado. */
function capas(entradas, base, lista, primeraEntrada) {
  let f = "", prev = base;
  lista.forEach(({ desde, hasta }, i) => {
    const k = primeraEntrada + i;
    const fade = `fade=in:st=${desde}:d=0.35:alpha=1` + (hasta ? `,fade=out:st=${hasta - 0.3}:d=0.3:alpha=1` : "");
    f += `[${k}:v]format=rgba,${fade}[c${i}];[${prev}][c${i}]overlay=0:0:format=auto[o${i}];`;
    prev = `o${i}`;
  });
  return { f, ultimo: prev };
}
const loopPng = (f, dur) => ["-loop", "1", "-framerate", "30", "-t", String(dur), "-i", f];

// ---------- 02b · El estudio abre inscripciones (pantalla completa) ----------
async function completa(nombre, toma, fondo, desde, dur) {
  const r = await png(`${nombre}-rotulo`, rotuloEn("left:50%;right:auto;transform:translateX(-50%);bottom:14px;top:auto"));
  return salida(nombre, [
    "-ss", String(desde), "-t", String(dur), "-i", `${TOMAS}/${toma}.mp4`, ...loopPng(r, dur),
    "-filter_complex", `[0:v]scale=1600:1000:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:8:color=${fondo},setsar=1[v];[v][1:v]overlay=0:0[o]`, "-map", "[o]", "-t", String(dur),
  ]);
}

// ---------- 03 · Inscripción: un celular y tres pasos ----------
async function inscripcion() {
  const t = T.B, dur = t.fin;
  const PH = { x: 1236, y: 60, w: 444, h: 960, r: 40 };
  const pasos = ["Aparta con su nombre y su celular.", "Le llega el cobro CoDi a la app de su banco.", "Paga, y su lugar queda confirmado."];
  const placa = (k) => `${marco(PH.x, PH.y, PH.w, PH.h, PH.r)}
    <div class="abs" style="left:140px;top:250px;width:920px">
      <div style="font:600 26px 'Instrument Sans';color:var(--gris);margin-bottom:34px">Ana, desde su celular</div>
      ${pasos.map((p, i) => `<div style="display:flex;gap:28px;align-items:baseline;margin-bottom:40px;opacity:${i <= k ? 1 : 0.28}">
        <div class="cond num" style="font-size:40px;color:${i === k ? "var(--naranja-deep)" : "var(--indigo)"}">${i + 1}</div>
        <div class="cond" style="font-size:52px;line-height:1.05;color:var(--indigo)">${p}</div></div>`).join("")}
    </div>${rotuloEn("left:140px;right:auto;bottom:60px;top:auto")}`;
  const placas = [];
  for (let k = 0; k < 3; k++) placas.push(await png(`03-placa${k}`, placa(k), { fondo: "var(--papel)" }));
  const m = await mascara("03-mascara", PH.w, PH.h, PH.r);
  const { f, ultimo } = capas(null, "0:v", [{ desde: t.cobro }, { desde: t.pagado }], 4);
  return salida("03-inscripcion", [
    ...loopPng(placas[0], dur), "-t", String(dur), "-i", `${TOMAS}/B-ana.mp4`, ...loopPng(m, dur), ...loopPng(placas[0], dur),
    ...loopPng(placas[1], dur), ...loopPng(placas[2], dur),
    "-filter_complex",
    `${f}[1:v]scale=${PH.w}:${PH.h}:force_original_aspect_ratio=increase,crop=${PH.w}:${PH.h}:0:0,format=rgba[ph];[2:v]crop=${PH.w}:${PH.h}:0:0,format=gray[mk];[ph][mk]alphamerge[phm];[${ultimo}][phm]overlay=${PH.x}:${PH.y}[out]`,
    "-map", "[out]", "-t", String(dur),
  ]);
}

// ---------- 04 · La cascada: tres pantallas a la vez ----------
async function cascada() {
  const t = T.C;
  const P = { x: 60, y: 232, w: 1100, h: 688, r: 18 };
  const B = { x: 1206, y: 222, w: 323, h: 700, r: 30 };
  const C = { x: 1563, y: 222, w: 323, h: 700, r: 30 };
  const placa = `${marco(P.x, P.y, P.w, P.h, P.r, "var(--indigo)")}${marco(B.x, B.y, B.w, B.h, B.r)}${marco(C.x, C.y, C.w, C.h, C.r)}
    ${etiqueta(P.x, 118, "La pantalla del estudio", "Proyectada en la recepción")}${etiqueta(B.x, 118, "Beto", "Aparta el último lugar")}${etiqueta(C.x, 118, "Caro", "Llega después")}${rotulo}`;
  const fondo = await png("04-placa", placa, { fondo: "var(--papel)" });
  const mB = await mascara("04-mascara-cel", B.w, B.h, B.r);
  const mP = await mascara("04-mascara-pant", P.w, P.h, P.r);
  const dur = t.fin;
  // Primero, las tres tomas sincronizadas sobre la placa, en tiempo real.
  const crudo = salida("04-crudo", [
    ...loopPng(fondo, dur), "-t", String(dur), "-i", `${TOMAS}/C-pantalla.mp4`, "-t", String(dur), "-i", `${TOMAS}/C-beto.mp4`, "-t", String(dur), "-i", `${TOMAS}/C-caro.mp4`,
    ...loopPng(mB, dur), ...loopPng(mP, dur),
    "-filter_complex",
    `[1:v]scale=${P.w}:${P.h}:force_original_aspect_ratio=increase,crop=${P.w}:${P.h}:0:0,format=rgba[p];[5:v]crop=${P.w}:${P.h}:0:0,format=gray[mp];[p][mp]alphamerge[pm];` +
    `[2:v]scale=${B.w}:${B.h}:force_original_aspect_ratio=increase,crop=${B.w}:${B.h}:0:0,format=rgba[b];[4:v]crop=${B.w}:${B.h}:0:0,format=gray[mb];[b][mb]alphamerge[bm];` +
    `[3:v]scale=${C.w}:${C.h}:force_original_aspect_ratio=increase,crop=${C.w}:${C.h}:0:0,format=rgba[c];[4:v]crop=${C.w}:${C.h}:0:0,format=gray[mc];[c][mc]alphamerge[cm];` +
    `[0:v][pm]overlay=${P.x}:${P.y}[o1];[o1][bm]overlay=${B.x}:${B.y}[o2];[o2][cm]overlay=${C.x}:${C.y}[out]`,
    "-map", "[out]", "-t", String(dur),
  ]);
  // Luego, los tramos de espera se aceleran (con aviso en pantalla) y se agregan los subtítulos.
  const tramos = t.tramos; // [{desde, hasta, vel}]
  let f = "", partes = [];
  tramos.forEach((s, i) => {
    f += `[0:v]trim=${s.desde}:${s.hasta},setpts=(PTS-STARTPTS)/${s.vel}[s${i}];`;
    partes.push(`[s${i}]`);
  });
  f += `${partes.join("")}concat=n=${tramos.length}:v=1:a=0[v];`;
  // Tiempo de salida de cada tramo, para los subtítulos y el aviso de "acelerado".
  let acc = 0; const out = tramos.map((s) => { const a = acc; acc += (s.hasta - s.desde) / s.vel; return { ...s, a, b: acc }; });
  const aSalida = (ts) => { const s = out.find((o) => ts >= o.desde && ts <= o.hasta) ?? out.at(-1); return s.a + (ts - s.desde) / s.vel; };
  const subs = t.subtitulos.map((s) => ({ texto: s.texto, desde: aSalida(s.desde), hasta: s.hasta ? aSalida(s.hasta) : null }));
  const capasLista = [];
  const inputs = [];
  for (const [i, s] of subs.entries()) {
    inputs.push(...loopPng(await png(`04-sub${i}`, pastilla(s.texto)), acc));
    capasLista.push({ desde: s.desde, hasta: s.hasta });
  }
  for (const [i, o] of out.entries()) {
    if (o.vel === 1) continue;
    const badge = `<div class="abs" style="left:50%;transform:translateX(-50%);top:36px;padding:10px 20px;border-radius:999px;background:var(--lila);color:var(--indigo);font:700 24px 'Instrument Sans'">${o.etiqueta ?? `Acelerado ×${o.vel}`}</div>`;
    inputs.push(...loopPng(await png(`04-vel${i}`, badge), acc));
    capasLista.push({ desde: o.a, hasta: o.b });
  }
  const c = capas(null, "v", capasLista, 1);
  return salida("04-cascada", ["-i", crudo, ...inputs, "-filter_complex", f + c.f.replace(/;$/, ""), "-map", `[${c.ultimo}]`, "-t", String(acc)]);
}

// ---------- 05b · Ceder un lugar pagado: queda por devolver ----------
async function ceder() {
  const t = T.D, dur = t.fin;
  const P = { x: 60, y: 232, w: 1100, h: 688, r: 18 };
  const A = { x: 1400, y: 222, w: 323, h: 700, r: 30 };
  const placa = `${marco(P.x, P.y, P.w, P.h, P.r)}${marco(A.x, A.y, A.w, A.h, A.r)}
    ${etiqueta(P.x, 118, "El panel del estudio", "Pagos, fila y devoluciones")}${etiqueta(A.x, 118, "Ana", "Pagó, pero ya no puede ir")}${rotulo}`;
  const fondo = await png("05b-placa", placa, { fondo: "var(--papel)" });
  const mA = await mascara("05b-mascara-cel", A.w, A.h, A.r);
  const mP = await mascara("05b-mascara-panel", P.w, P.h, P.r);
  const s1 = await png("05b-sub0", pastilla("Ana cede su lugar pagado."));
  const s2 = await png("05b-sub1", pastilla("Pasa a la fila, y el panel marca su devolución."));
  const c = capas(null, "o2", [{ desde: 0.3, hasta: t.cedido + 1.5 }, { desde: t.cedido + 1.5 }], 5);
  return salida("05b-ceder", [
    ...loopPng(fondo, dur), "-t", String(dur), "-i", `${TOMAS}/D-panel.mp4`, "-t", String(dur), "-i", `${TOMAS}/D-ana.mp4`,
    ...loopPng(mA, dur), ...loopPng(mP, dur), ...loopPng(s1, dur), ...loopPng(s2, dur),
    "-filter_complex",
    `[1:v]scale=${P.w}:${P.h}:force_original_aspect_ratio=increase,crop=${P.w}:${P.h}:0:0,format=rgba[p];[4:v]crop=${P.w}:${P.h}:0:0,format=gray[mp];[p][mp]alphamerge[pm];` +
    `[2:v]scale=${A.w}:${A.h}:force_original_aspect_ratio=increase,crop=${A.w}:${A.h}:0:0,format=rgba[a];[3:v]crop=${A.w}:${A.h}:0:0,format=gray[ma];[a][ma]alphamerge[am];` +
    `[0:v][pm]overlay=${P.x}:${P.y}[o1];[o1][am]overlay=${A.x}:${A.y}[o2];${c.f.replace(/;$/, "")}`,
    "-map", `[${c.ultimo}]`, "-t", String(dur),
  ]);
}

console.log(`Componiendo (${MODO})`);
const partes = [
  "salida/01-caos.mp4",
  "salida/02-aparta.mp4",
  await completa("02b-organizador", "A-organizador", "0xEFEDDE", T.A.desde, T.A.fin - T.A.desde),
  await inscripcion(),
  await cascada(),
  "salida/05-detras.mp4",
  await ceder(),
  await completa("06a-final", "E-pantalla", "0x16336F", 0, T.E.fin),
  "salida/06-cierre.mp4",
];
await browser.close();
for (const p of partes) if (!existsSync(p)) throw new Error(`Falta ${p}`);
writeFileSync(`${TMP}/lista.txt`, partes.map((p) => `file '${resolve(p)}'`).join("\n"));
const final = `salida/aparta-demo-${MODO}.mp4`;
ff(["-f", "concat", "-safe", "0", "-i", `${TMP}/lista.txt`, "-c", "copy", final.replace(".mp4", ".tmp.mp4")]);
renameSync(final.replace(".mp4", ".tmp.mp4"), final);
console.log("Listo:", final);
