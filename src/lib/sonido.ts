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
