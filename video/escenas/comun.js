// Utilidades de las escenas. Cada escena define draw(t) puro: el mismo t dibuja siempre el mismo cuadro,
// así el render cuadro por cuadro (scripts/render-escena.mjs) es exacto. En el navegador se reproduce sola.

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = {
  out: (p) => 1 - Math.pow(1 - p, 3),
  inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  // Rebote corto, para el sello y para Turnito al brincar.
  back: (p) => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); },
};
/** Progreso de 0 a 1 entre los segundos a y b, con curva. */
const seg = (t, a, b, curve = ease.out) => curve(clamp((t - a) / (b - a)));

function escena({ dur, draw }) {
  window.DURACION = dur;
  window.__seek = (t) => draw(Math.min(t, dur));
  const params = new URLSearchParams(location.search);
  if (params.has("t")) { draw(Number(params.get("t"))); return; }
  if (navigator.webdriver) { draw(0); return; }
  const t0 = performance.now();
  const loop = (now) => { draw(((now - t0) / 1000) % (dur + 1.5)); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

// Turnito, la mascota (copia de src/components/Turnito.tsx en SVG plano).
function turnito(mood = "hola", { color = "currentColor", fill = "none", accent = "#e83a1c" } = {}) {
  const s = `stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  const thin = (w) => `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  const BODY = "M34 22 H86 Q95 22 95 31 V54 A7 7 0 0 0 95 68 V91 Q95 100 86 100 H34 Q25 100 25 91 V68 A7 7 0 0 0 25 54 V31 Q25 22 34 22 Z";
  const jump = mood === "tetoco" ? -6 : 0;
  const brazos = {
    hola: `<path d="M25 74 Q15 80 13 92" ${s}/><path d="M95 50 Q108 42 109 28" ${s}/><path d="M113 20 l5 -4 M115 30 l6 0" ${thin(2.4)}/>`,
    espera: `<path d="M25 72 Q16 80 18 92" ${s}/><path d="M95 72 Q104 80 102 92" ${s}/>`,
    tetoco: `<path d="M25 50 Q12 40 12 24" ${s}/><path d="M95 50 Q108 40 108 24" ${s}/><path d="M60 4 v7 M38 9 l4 6 M82 9 l-4 6 M18 12 l5 3 M102 12 l-5 3" ${thin(2.4)}/>`,
    pagado: `<path d="M25 66 L13 76 L25 84" ${s}/><path d="M95 50 Q107 42 110 30" ${s}/>`,
    dormido: `<path d="M25 76 Q20 86 22 96" ${s}/><path d="M95 76 Q100 86 98 96" ${s}/><path d="M98 8 h9 l-9 10 h9 M108 24 h6 l-6 7 h6" ${thin(2.2)}/>`,
  }[mood];
  const piernas = mood === "tetoco"
    ? `<path d="M46 100 Q42 110 34 112 M74 100 Q78 110 86 112" ${s}/>`
    : `<path d="M46 100 V120 H38 M74 100 V120 H82" ${s}/>`;
  const cara = {
    dormido: `<path d="M44 41 Q48 44 52 41 M68 41 Q72 44 76 41" ${thin(2.6)}/><circle cx="60" cy="51" r="2.6" ${thin(2.2)}/>`,
    pagado: `<path d="M44 41 Q48 36 52 41" ${thin(2.6)}/><circle cx="72" cy="40" r="3.2" fill="${color}"/><path d="M50 48 Q60 57 70 48" ${s}/>`,
    espera: `<circle cx="50" cy="38" r="3.2" fill="${color}"/><circle cx="74" cy="38" r="3.2" fill="${color}"/><path d="M54 50 H66" ${s}/><circle cx="103" cy="18" r="2" fill="${color}"/><circle cx="110" cy="10" r="2.6" fill="${color}"/><circle cx="117" cy="2.5" r="2" fill="${color}"/>`,
    tetoco: `<path d="M44 37 Q48 32 52 37 M68 37 Q72 32 76 37" ${thin(2.6)}/><path d="M50 46 Q60 60 70 46 Z" ${s} fill="${color}"/>`,
    hola: `<circle cx="48" cy="40" r="3.2" fill="${color}"/><circle cx="72" cy="40" r="3.2" fill="${color}"/><path d="M51 48 Q60 55 69 48" ${s}/>`,
  }[mood];
  const abajo = mood === "pagado"
    ? `<g transform="rotate(-10 60 81)"><circle cx="60" cy="81" r="11" fill="none" stroke="${accent}" stroke-width="3"/><path d="M54 81 l4 4 l8 -9" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`
    : `<path d="M52 78 Q56 74 60 78 Q64 82 68 78" ${thin(2.2)} opacity="0.55"/>`;
  return `<svg viewBox="0 0 120 132" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;overflow:visible"><g transform="translate(0 ${jump})">${brazos}${piernas}<path d="${BODY}" ${s} fill="${fill}"/><path d="M34 61 H86" ${thin(2.2)} stroke-dasharray="4 5"/>${cara}${abajo}</g></svg>`;
}

/** Logotipo "apar" + Turnito + "ta", del tamaño de letra que se le pase. */
function logoAparta(px, { color = "var(--indigo)", relleno = "var(--papel)", mood = "hola" } = {}) {
  return `<span class="cond" style="display:inline-flex;align-items:flex-end;font-size:${px}px;line-height:.86;color:${color}">
    <span>apar</span><span style="display:inline-block;width:.68em;margin:0 -.07em;transform:translateY(.12em)">${turnito(mood, { fill: relleno })}</span><span>ta</span></span>`;
}
