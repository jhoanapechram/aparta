// Compone las escenas de producto sobre placas con la marca, mueve una cámara virtual hacia lo que importa,
// y une el corte completo con transiciones.
//   node scripts/compone.mjs ensayo     usa tomas/ensayo (modo simulado, con rótulo)
//   node scripts/compone.mjs real       usa tomas/real (grabadas con dinero real; ver README)
//   node scripts/compone.mjs ensayo 04  compone solo una escena (02b, 03, 04, 05b o 06a)
//   node scripts/compone.mjs ensayo unir  une las escenas ya compuestas, sin recomponerlas
// Requiere salida/01-caos.mp4, 02-aparta.mp4, 05-detras.mp4 y 06-cierre.mp4 (render-escena.mjs).
// Deja salida/escenas-<modo>.json con el segundo en que empieza cada escena (lo usa mezcla.py).
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, renameSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MODO = process.argv[2] || "ensayo";
const SOLO = process.argv[3];
const TOMAS = `tomas/${MODO}`;
const TMP = `salida/tmp-${MODO}`;
mkdirSync(TMP, { recursive: true });
const T = JSON.parse(readFileSync(`${TOMAS}/tiempos.json`, "utf8"));
const SIMULADO = MODO === "ensayo";

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const lienzo = async (dpr) => {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: dpr });
  await p.goto(pathToFileURL(resolve("escenas/lienzo.html")).href);
  await p.evaluate(() => document.fonts.ready);
  return p;
};
const hd = await lienzo(1), uhd = await lienzo(2);

/** Dibuja HTML a PNG (1920×1080, o 3840×2160 con k = 2). Transparente si no se pinta fondo. */
async function png(nombre, html, { fondo = "transparent", k = 1 } = {}) {
  const page = k === 2 ? uhd : hd;
  await page.evaluate(({ html, fondo }) => { document.body.style.background = fondo; document.body.innerHTML = html; }, { html, fondo });
  await page.evaluate(() => document.fonts.ready);
  const f = `${TMP}/${nombre}.png`;
  await page.screenshot({ path: f, omitBackground: fondo === "transparent" });
  return f;
}
const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
const ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30"];
const ENC4K = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-r", "30"];
function salida(nombre, args, enc = ENC) {
  const tmp = `${TMP}/${nombre}.tmp.mp4`, out = `${TMP}/${nombre}.mp4`;
  ff([...args, ...enc, "-an", tmp]);
  renameSync(tmp, out);
  console.log("  " + out);
  return out;
}
function camara(nombre, entrada, espacio, claves) {
  const cfg = `${TMP}/${nombre}.json`;
  writeFileSync(cfg, JSON.stringify({ espacio, claves }));
  const out = `${TMP}/${nombre}.mp4`;
  execFileSync("python3", ["scripts/camara.py", entrada, out, cfg], { stdio: "inherit" });
  return out;
}

// ---------- Piezas gráficas ----------
const rotuloReal = (pos = "right:34px;top:34px;bottom:auto") =>
  `<div class="rotulo" style="${pos};background:var(--naranja-deep)">Grabación real en producción: pago de $1 con CoDi</div>`;
const rotuloEn = (pos = "right:34px;top:34px;bottom:auto") => SIMULADO
  ? `<div class="rotulo" style="${pos}">Simulación: mismo flujo, pago de prueba sin dinero</div>`
  : `<div class="rotulo" style="${pos};background:var(--naranja-deep)">Pagos reales con CoDi, de $1</div>`;
const marco = (x, y, w, h, r, fondo = "var(--crema)") =>
  `<div class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${r}px;background:${fondo};box-shadow:0 30px 60px -20px rgb(22 51 111 / .35), 0 0 0 1px rgb(22 51 111 / .08)"></div>`;
const etiqueta = (x, y, t, sub = "") =>
  `<div class="abs" style="left:${x}px;top:${y}px"><div class="cond" style="font-size:30px;color:var(--indigo)">${t}</div>${sub ? `<div style="font:500 22px 'Instrument Sans';color:var(--gris);margin-top:6px">${sub}</div>` : ""}</div>`;
const pastilla = (t) =>
  `<div class="abs cond" style="left:50%;bottom:58px;transform:translateX(-50%);max-width:1500px;text-align:center;padding:20px 34px 22px;border-radius:999px;background:var(--indigo);color:var(--papel);font-size:34px;line-height:1.1;white-space:nowrap;box-shadow:0 18px 40px -12px rgb(22 51 111 / .5)">${t}</div>`;
const mascara = async (nombre, w, h, r, k = 1) =>
  png(nombre, `<div style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;border-radius:${r}px;background:#fff"></div>`, { fondo: "#000", k });

/** Cadena de capas PNG (1920×1080) que aparecen y se van con fundido. */
function capas(base, lista, primeraEntrada) {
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

/** Pega tomas con esquinas redondeadas sobre una placa 4K. slots: [{toma, x, y, w, h, r}] en coordenadas 1080. */
async function placa4k(nombre, placaHtml, slots, dur) {
  const fondo = await png(`${nombre}-placa`, placaHtml, { fondo: "var(--papel)", k: 2 });
  const inputs = [...loopPng(fondo, dur)];
  let f = "", prev = "0:v";
  for (const [i, s] of slots.entries()) {
    const m = await mascara(`${nombre}-mascara${i}`, s.w, s.h, s.r, 2);
    inputs.push("-t", String(dur), "-i", `${TOMAS}/${s.toma}.mp4`, ...loopPng(m, dur));
    const v = 1 + i * 2, mk = 2 + i * 2, W = s.w * 2, H = s.h * 2;
    f += `[${v}:v]scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}:0:0,format=rgba[v${i}];` +
      `[${mk}:v]crop=${W}:${H}:0:0,format=gray[m${i}];[v${i}][m${i}]alphamerge[a${i}];[${prev}][a${i}]overlay=${s.x * 2}:${s.y * 2}[p${i}];`;
    prev = `p${i}`;
  }
  return salida(`${nombre}-4k`, [...inputs, "-filter_complex", f.replace(/;$/, ""), "-map", `[${prev}]`, "-t", String(dur)], ENC4K);
}

/** Subtítulos en pastilla, avisos y rótulo encima de un video 1080 que ya tiene cámara. */
async function rotular(nombre, entrada, dur, subs, extras = [], real = false) {
  const inputs = [], lista = [];
  for (const [i, s] of subs.entries()) { inputs.push(...loopPng(await png(`${nombre}-sub${i}`, pastilla(s.texto)), dur)); lista.push(s); }
  for (const [i, e] of extras.entries()) { inputs.push(...loopPng(await png(`${nombre}-extra${i}`, e.html), dur)); lista.push(e); }
  inputs.push(...loopPng(await png(`${nombre}-rotulo`, real ? rotuloReal() : rotuloEn()), dur)); lista.push({ desde: 0 });
  const c = capas("0:v", lista, 1);
  return salida(nombre, ["-i", entrada, ...inputs, "-filter_complex", c.f.replace(/;$/, ""), "-map", `[${c.ultimo}]`, "-t", String(dur)]);
}

// ---------- 02b · El estudio abre inscripciones ----------
async function organizador() {
  const t = T.A, dur = t.fin - t.desde;
  const corte = salida("02b-corte", ["-ss", String(t.desde), "-t", String(dur), "-i", `${TOMAS}/A-organizador.mp4`]);
  const cam = camara("02b-camara", corte, [1920, 1200], t.camara);
  const r = await png("02b-rotulo", rotuloEn("left:50%;right:auto;transform:translateX(-50%);bottom:30px;top:auto"));
  return salida("02b-organizador", ["-i", cam, ...loopPng(r, dur), "-filter_complex", "[0:v][1:v]overlay=0:0[o]", "-map", "[o]", "-t", String(dur)]);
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
  const { f, ultimo } = capas("0:v", [{ desde: t.cobro }, { desde: t.pagado }], 3);
  return salida("03-inscripcion", [
    ...loopPng(placas[0], dur), "-t", String(dur), "-i", `${TOMAS}/B-ana.mp4`, ...loopPng(m, dur),
    ...loopPng(placas[1], dur), ...loopPng(placas[2], dur),
    "-filter_complex",
    `${f}[1:v]scale=${PH.w}:${PH.h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${PH.w}:${PH.h}:0:0,format=rgba[ph];[2:v]crop=${PH.w}:${PH.h}:0:0,format=gray[mk];[ph][mk]alphamerge[phm];[${ultimo}][phm]overlay=${PH.x}:${PH.y}[out]`,
    "-map", "[out]", "-t", String(dur),
  ]);
}


// ---------- 03 · Inscripción con la grabación REAL del celular (producción, cobro CoDi verdadero) ----------
async function inscripcionReal() {
  const t = T.B_real;
  const PH = { x: 1236, y: 60, w: 444, h: 960, r: 40 };
  let acc = 0;
  const out = t.tramos.map((s) => { const a = acc; acc += (s.hasta - s.desde) / s.vel; return { ...s, a, b: acc }; });
  const dur = acc + t.congelar;
  const sel = out.map((o) => `between(t,${o.desde},${o.hasta})`).join("+");
  const expr = out.reduceRight((resto, o) => `if(lt(T,${o.hasta}),${o.a}+(T-${o.desde})/${o.vel},${resto})`, `${acc}`);
  const tp = t.tapar;
  // Tapa el número de celular mientras se escribe, quita los tiempos muertos, acelera el tecleo y congela el final.
  const cel = salida("03r-celular", ["-i", t.archivo, "-filter_complex",
    `[0:v]split[a][b];[b]crop=${tp.w}:${tp.h}:${tp.x}:${tp.y},boxblur=24:3[bl];[a][bl]overlay=${tp.x}:${tp.y}:enable='between(t,${tp.desde},${tp.hasta})'[c];` +
    `[c]select='${sel}',setpts='(${expr})/TB',fps=30,scale=888:1920:flags=lanczos,tpad=stop_mode=clone:stop_duration=${t.congelar}[v]`,
    "-map", "[v]", "-t", String(dur)]);
  const pasos = ["Aparta con su nombre y su celular.", "Le llega el cobro CoDi a la app de su banco.", "Paga, y su lugar queda confirmado."];
  const captura = `<div class="abs" style="left:140px;top:760px;width:900px">
      <div style="width:900px;height:242px;overflow:hidden;border-radius:16px;box-shadow:0 24px 50px -16px rgb(22 51 111 / .45)"><img src="recursos/produccion-pagado.png" style="width:900px;display:block;margin-top:-30px"></div>
      <div style="font:500 22px 'Instrument Sans';color:var(--gris);margin-top:12px">La Pantalla del estudio después de un pago real con CoDi, el 9 de diciembre a las 17:51.</div></div>`;
  const placa = (k) => `${marco(PH.x, PH.y, PH.w, PH.h, PH.r)}
    <div class="abs" style="left:140px;top:${k === 2 ? 150 : 250}px;width:920px">
      <div style="font:600 26px 'Instrument Sans';color:var(--gris);margin-bottom:34px">Grabado en un celular real, en producción</div>
      ${pasos.map((p, i) => `<div style="display:flex;gap:28px;align-items:baseline;margin-bottom:40px;opacity:${i <= k ? 1 : 0.28}">
        <div class="cond num" style="font-size:40px;color:${i === k ? "var(--naranja-deep)" : "var(--indigo)"}">${i + 1}</div>
        <div class="cond" style="font-size:52px;line-height:1.05;color:var(--indigo)">${p}</div></div>`).join("")}
    </div>${k === 2 ? captura : ""}
    <div class="rotulo" style="left:auto;right:${1920 - PH.x - PH.w}px;top:${PH.y - 50}px;bottom:auto;background:var(--naranja-deep)">Cobro CoDi real</div>
    ${k === 1 ? `<div class="abs" style="left:140px;top:952px;font:500 22px 'Instrument Sans';color:var(--gris)">La notificación real de CoDi, en la app de Santander.</div>` : ""}`;
  const placas = [];
  for (let k = 0; k < 3; k++) placas.push(await png(`03r-placa${k}`, placa(k), { fondo: "var(--papel)" }));
  const m = await mascara("03r-mascara", PH.w, PH.h, PH.r);
  const vel = out.find((o) => o.vel !== 1);
  const badge = await png("03r-vel", `<div class="abs" style="left:${PH.x + PH.w / 2}px;transform:translateX(-50%);top:${PH.y + 70}px;padding:10px 20px;border-radius:999px;background:var(--lila);color:var(--indigo);font:700 24px 'Instrument Sans'">Acelerado ×${vel.vel}</div>`);
  const { f, ultimo } = capas("0:v", [{ desde: t.cobro }, { desde: t.pagado }], 3);
  return salida("03-inscripcion", [
    ...loopPng(placas[0], dur), "-i", cel, ...loopPng(m, dur), ...loopPng(placas[1], dur), ...loopPng(placas[2], dur), ...loopPng(badge, dur), "-i", cel,
    "-filter_complex",
    `${f}[1:v]scale=${PH.w}:${PH.h}:flags=lanczos,format=rgba[ph];[2:v]crop=${PH.w}:${PH.h}:0:0,format=gray[mk];[ph][mk]alphamerge[phm];[${ultimo}][phm]overlay=${PH.x}:${PH.y}[o1];` +
    `[5:v]format=rgba,fade=in:st=${vel.a}:d=0.3:alpha=1,fade=out:st=${vel.b - 0.3}:d=0.3:alpha=1[bd];[o1][bd]overlay=0:0[o2];` +
    // La notificación del banco, ampliada a la izquierda mientras se explica el paso 2.
    `[6:v]crop=842:146:23:128,scale=900:-2:flags=lanczos,format=rgba,fade=in:st=${t.cobro + 0.2}:d=0.3:alpha=1,fade=out:st=${t.pagado - 0.35}:d=0.3:alpha=1[nt];[o2][nt]overlay=140:770[out]`,
    "-map", "[out]", "-t", String(dur),
  ]);
}


// ---------- 03 · Pago real: el celular de Ana y la Pantalla del estudio, grabados al mismo tiempo en producción ----------
async function inscripcionPago() {
  const t = T.B_pago;
  let acc = 0;
  const out = t.tramos.map(([desde, hasta, vel]) => { const a = acc; acc += (hasta - desde) / vel; return { desde, hasta, vel, a, b: acc }; });
  const dur = acc + t.congelar;
  const remap = (desfase) => {
    const sel = out.map((o) => `between(t,${o.desde + desfase},${o.hasta + desfase})`).join("+");
    const expr = out.reduceRight((resto, o) => `if(lt(T,${o.hasta + desfase}),${o.a}+(T-${o.desde + desfase})/${o.vel},${resto})`, `${acc}`);
    return `select='${sel}',setpts='(${expr})/TB',fps=30`;
  };
  // Celular: se tapan número, datos bancarios y el nombre completo antes de cortar.
  let f = "[0:v]null[c0];";
  t.tapar.forEach(([x, y, w, h, a, b], i) => {
    f += `[c${i}]split[k${i}][m${i}];[m${i}]crop=${w}:${h}:${x}:${y},boxblur=30:4[b${i}];[k${i}][b${i}]overlay=${x}:${y}:enable='between(t,${a},${b})'[c${i + 1}];`;
  });
  f += `[c${t.tapar.length}]${remap(0)},scale=702:1520:flags=lanczos,tpad=stop_mode=clone:stop_duration=${t.congelar}[v]`;
  const cel = salida("03p-celular", ["-i", t.celular, "-filter_complex", f, "-map", "[v]", "-t", String(dur)]);
  const rp = t.recorte_pantalla;
  const pant = salida("03p-pantalla", ["-i", t.pantalla, "-vf",
    `crop=iw:${rp.h}:0:${rp.y},${remap(t.desfase_pantalla)},scale=2200:-2:flags=lanczos,tpad=stop_mode=clone:stop_duration=${t.congelar}`, "-t", String(dur)]);
  const P = { x: 60, y: 232, w: 1100, h: Math.round(1100 * rp.h / 1920), r: 18 };
  const C = { x: 1330, y: 190, w: 351, h: 760, r: 30 };
  const placa = `${marco(P.x, P.y, P.w, P.h, P.r, "var(--indigo)")}${marco(C.x, C.y, C.w, C.h, C.r)}
    ${etiqueta(P.x, 118, "La pantalla del estudio", "En una tableta, en la recepción")}${etiqueta(C.x, 100, "El celular de Ana", "Su banco: Santander")}`;
  const fondo = await png("03p-placa", placa, { fondo: "var(--papel)" });
  const mP = await mascara("03p-mascara-p", P.w, P.h, P.r), mC = await mascara("03p-mascara-c", C.w, C.h, C.r);
  const base = salida("03p-base", [...loopPng(fondo, dur), "-i", pant, "-i", cel, ...loopPng(mP, dur), ...loopPng(mC, dur), "-filter_complex",
    `[1:v]scale=${P.w}:${P.h}:flags=lanczos,format=rgba[p];[3:v]crop=${P.w}:${P.h}:0:0,format=gray[mp];[p][mp]alphamerge[pm];` +
    `[2:v]scale=${C.w}:${C.h}:flags=lanczos,format=rgba[c];[4:v]crop=${C.w}:${C.h}:0:0,format=gray[mc];[c][mc]alphamerge[cm];` +
    `[0:v][pm]overlay=${P.x}:${P.y}[o1];[o1][cm]overlay=${C.x}:${C.y}[o]`, "-map", "[o]", "-t", String(dur)]);
  const subs = t.subtitulos.map(([texto, desde, hasta]) => ({ texto, desde, hasta }));
  const extras = out.filter((o) => o.vel !== 1).map((o) => ({
    desde: o.a, hasta: o.b,
    html: `<div class="abs" style="left:${C.x + C.w / 2}px;transform:translateX(-50%);top:${C.y + 60}px;padding:8px 16px;border-radius:999px;background:var(--lila);color:var(--indigo);font:700 22px 'Instrument Sans'">Acelerado ×${o.vel}</div>`,
  }));
  return rotular("03-inscripcion", base, dur, subs, extras, true);
}

// ---------- 04 · La cascada: tres pantallas a la vez, con cámara ----------
async function cascada() {
  const t = T.C;
  const P = { toma: "C-pantalla", x: 60, y: 232, w: 1100, h: 688, r: 18 };
  const B = { toma: "C-beto", x: 1206, y: 222, w: 323, h: 700, r: 30 };
  const C = { toma: "C-caro", x: 1563, y: 222, w: 323, h: 700, r: 30 };
  const html = `${marco(P.x, P.y, P.w, P.h, P.r, "var(--indigo)")}${marco(B.x, B.y, B.w, B.h, B.r)}${marco(C.x, C.y, C.w, C.h, C.r)}
    ${etiqueta(P.x, 118, "La pantalla del estudio", "Proyectada en la recepción")}${etiqueta(B.x, 118, "Beto", "Aparta el último lugar")}${etiqueta(C.x, 118, "Caro", "Llega después")}`;
  const crudo = await placa4k("04", html, [P, B, C], t.fin);
  let acc = 0;
  const out = t.tramos.map((s) => { const a = acc; acc += (s.hasta - s.desde) / s.vel; return { ...s, a, b: acc }; });
  // Un solo setpts por tramos (sin dividir el video en ramas: en 4K se acabaría la memoria).
  const expr = out.reduceRight((resto, o) => `if(lt(T,${o.hasta}),${o.a}+(T-${o.desde})/${o.vel},${resto})`, `${acc}`);
  const rampa = salida("04-rampa", ["-i", crudo, "-vf", `setpts='(${expr})/TB',fps=30`, "-t", String(acc)], ENC4K);
  const cam = camara("04-camara", rampa, [1920, 1080], t.camara);
  const aSalida = (ts) => { const s = out.find((o) => ts >= o.desde && ts <= o.hasta) ?? out.at(-1); return s.a + (ts - s.desde) / s.vel; };
  const subs = t.subtitulos.map((s) => ({ texto: s.texto, desde: aSalida(s.desde), hasta: s.hasta ? aSalida(s.hasta) : null }));
  const extras = out.filter((o) => o.vel !== 1).map((o) => ({
    desde: o.a, hasta: o.b,
    html: `<div class="abs" style="left:50%;transform:translateX(-50%);top:36px;padding:10px 20px;border-radius:999px;background:var(--lila);color:var(--indigo);font:700 24px 'Instrument Sans'">Acelerado ×${o.vel}</div>`,
  }));
  return rotular("04-cascada", cam, acc, subs, extras);
}

// ---------- 05b · Ceder un lugar pagado: queda por devolver ----------
async function ceder() {
  const t = T.D, dur = t.fin;
  const P = { toma: "D-panel", x: 60, y: 232, w: 1100, h: 688, r: 18 };
  const A = { toma: "D-ana", x: 1400, y: 222, w: 323, h: 700, r: 30 };
  const html = `${marco(P.x, P.y, P.w, P.h, P.r)}${marco(A.x, A.y, A.w, A.h, A.r)}
    ${etiqueta(P.x, 118, "El panel del estudio", "Pagos, fila y devoluciones")}${etiqueta(A.x, 118, "Ana", "Pagó, pero ya no puede ir")}`;
  const crudo = await placa4k("05b", html, [P, A], dur);
  const cam = camara("05b-camara", crudo, [1920, 1080], t.camara);
  return rotular("05b-ceder", cam, dur, [
    { texto: "Ana cede su lugar pagado.", desde: 0.3, hasta: t.cedido + 1.5 },
    { texto: "Pasa a la fila, y el panel marca su devolución.", desde: t.cedido + 1.5 },
  ]);
}

// ---------- 06a · La pantalla al final, con un acercamiento lento ----------
async function final() {
  const t = T.E;
  const corte = salida("06a-corte", ["-t", String(t.fin), "-i", `${TOMAS}/E-pantalla.mp4`]);
  const cam = camara("06a-camara", corte, [1920, 1200], t.camara);
  const r = await png("06a-rotulo", rotuloEn("left:50%;right:auto;transform:translateX(-50%);bottom:30px;top:auto"));
  return salida("06a-final", ["-i", cam, ...loopPng(r, t.fin), "-filter_complex", "[0:v][1:v]overlay=0:0[o]", "-map", "[o]", "-t", String(t.fin)]);
}

console.log(`Componiendo (${MODO})`);
const pasos = { "02b": organizador, "03": () => (T.B_pago ? inscripcionPago() : T.B_real ? inscripcionReal() : inscripcion()), "04": cascada, "05b": ceder, "06a": final };
if (SOLO && SOLO !== "unir") { await pasos[SOLO](); await browser.close(); process.exit(0); }
// "unir": solo une las escenas ya compuestas (no vuelve a componer).
const hecha = (id, nombre) => (SOLO === "unir" ? `${TMP}/${nombre}.mp4` : pasos[id]());
const escenas = [
  ["01", "salida/01-caos.mp4", null],
  ["02", "salida/02-aparta.mp4", null], // continúa el último cuadro de 01: corte directo
  ["02b", await hecha("02b", "02b-organizador"), "slideleft"],
  ["03", await hecha("03", "03-inscripcion"), "slideleft"],
  ["04", await hecha("04", "04-cascada"), "slideleft"],
  ["05", "salida/05-detras.mp4", "slideleft"],
  ["05b", await hecha("05b", "05b-ceder"), "slideleft"],
  ["06a", await hecha("06a", "06a-final"), "slideleft"],
  ["06", "salida/06-cierre.mp4", "fade"],
];
await browser.close();
for (const [, p] of escenas) if (!existsSync(p)) throw new Error(`Falta ${p}`);

// Transiciones: cada una traslapa 0.5 s el final de una escena con el inicio de la siguiente.
const XF = 0.5;
const dur = (p) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).toString());
const inicios = {};
// Todas las entradas a la misma base de tiempo y cuadros, para que xfade las acepte.
let f = escenas.map((_, i) => `[${i}:v]fps=30,settb=AVTB,setpts=PTS-STARTPTS,format=yuv420p[n${i}];`).join("");
let prev = "n0", acc = 0;
escenas.forEach(([id, p, tr], i) => {
  const d = dur(p);
  if (i === 0) { inicios[id] = 0; acc = d; return; }
  const x = tr ? XF : 0;
  inicios[id] = +(acc - x).toFixed(3);
  f += tr
    ? `[${prev}][n${i}]xfade=transition=${tr}:duration=${XF}:offset=${(acc - XF).toFixed(3)}[x${i}];`
    : `[${prev}][n${i}]concat=n=2:v=1:a=0[x${i}];`;
  prev = `x${i}`;
  acc += d - x;
});
const destino = `salida/aparta-demo-${MODO}.mp4`;
ff([...escenas.flatMap(([, p]) => ["-i", p]), "-filter_complex", f.replace(/;$/, ""), "-map", `[${prev}]`, ...ENC, destino.replace(".mp4", ".tmp.mp4")]);
renameSync(destino.replace(".mp4", ".tmp.mp4"), destino);
writeFileSync(`salida/escenas-${MODO}.json`, JSON.stringify({ duracion: +acc.toFixed(3), inicios }, null, 1));
console.log("Listo:", destino, `${acc.toFixed(1)} s`, inicios);
