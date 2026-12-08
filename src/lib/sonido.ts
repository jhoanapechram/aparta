"use client";
// Sonidos de la pantalla del evento, sintetizados con Web Audio (sin archivos).
// El navegador solo permite sonido después de un clic: por eso hay un botón "Activar sonido".

let ctx: AudioContext | null = null;

export function activarSonido(): boolean {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

function tono(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.18) {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** ¡Cha-ching! Un pago confirmado. */
export function sonidoPago() {
  tono(1318.5, 0, 0.12, "triangle", 0.22); // Mi6
  tono(1760, 0.09, 0.35, "triangle", 0.22); // La6
  tono(2637, 0.09, 0.25, "sine", 0.06);
}

/** Campanita ascendente: el lugar pasó al siguiente de la fila. */
export function sonidoCascada() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tono(f, i * 0.09, 0.28, "sine", 0.16));
}

/** Aviso grave y corto: alguien no pagó a tiempo. */
export function sonidoVencio() {
  tono(392, 0, 0.18, "square", 0.05);
  tono(311.1, 0.16, 0.28, "square", 0.05);
}

// ---------- Firma sonora de Aparta ----------
// El boleto se arranca por la perforación (ráfaga corta de "papel") y suena el motivo de la marca:
// dos notas, "a-PAR-ta". Al abrir sube (Do → Sol → Do); al cerrar baja y termina con el golpe del sello.

/** Ruido filtrado muy corto: el papel que se rasga en la perforación. */
function rasgado(start: number, golpes = 5) {
  if (!ctx) return;
  const c = ctx;
  const len = Math.floor(c.sampleRate * 0.03);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  for (let k = 0; k < golpes; k++) {
    const t0 = c.currentTime + start + k * 0.028;
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400 + k * 350;
    bp.Q.value = 1.4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.22, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t0);
  }
}

/** Golpe grave y seco: el sello que cae. */
function sello(start: number) {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(180, t0);
  osc.frequency.exponentialRampToValueAtTime(70, t0 + 0.14);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + 0.2);
}

/** Abrir inscripciones: se rasga el boleto y el motivo sube. */
export function sonidoAbrir() {
  if (!activarSonido()) return;
  rasgado(0);
  tono(523.25, 0.16, 0.16, "triangle", 0.2); // Do5
  tono(783.99, 0.3, 0.18, "triangle", 0.2); // Sol5
  tono(1046.5, 0.44, 0.42, "triangle", 0.2); // Do6
  tono(2093, 0.44, 0.3, "sine", 0.05); // brillo
}

/** Cerrar inscripciones: el motivo baja y el sello cierra. */
export function sonidoCerrar() {
  if (!activarSonido()) return;
  tono(1046.5, 0, 0.16, "triangle", 0.18); // Do6
  tono(783.99, 0.14, 0.18, "triangle", 0.18); // Sol5
  tono(523.25, 0.28, 0.3, "triangle", 0.18); // Do5
  sello(0.5);
}
