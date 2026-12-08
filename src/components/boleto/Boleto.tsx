"use client";
// El boleto de turno: cuerpo arriba, talón abajo, separados por la perforación con muescas.
// Solido = lila (pagando) o papel (pagado). Punteado = en espera (la fila).
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const R = 28; // radio del boleto (MASTER: 28 px)
const N = 14; // radio de las muescas

const muescas = (y: "0" | "100%") =>
  `radial-gradient(circle ${N}px at 0 ${y}, #0000 98%, #000) left / 51% 100% no-repeat, ` +
  `radial-gradient(circle ${N}px at 100% ${y}, #0000 98%, #000) right / 51% 100% no-repeat`;
const MASCARA_CUERPO = muescas("100%");
const MASCARA_TALON = muescas("0");

const FONDO = { lila: "#b1bee2", papel: "#fffdf6" } as const;

type Props = {
  tono: "lila" | "papel";
  /** Si se da, el boleto aparece con este tono y pasa al final con una transición (el momento del pago). */
  desde?: "lila" | "papel";
  cuerpo: React.ReactNode;
  talon: React.ReactNode;
  className?: string;
  etiqueta?: string;
};

export function BoletoSolido({ tono, desde, cuerpo, talon, className, etiqueta }: Props) {
  const [actual, setActual] = useState(desde ?? tono);
  useEffect(() => {
    if (actual === tono) return;
    // Dos cuadros: primero se pinta el tono de origen, luego se transiciona.
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setActual(tono))));
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [tono, actual]);
  const bg = FONDO[actual];
  const linea = actual === "lila" ? "rgba(15, 37, 82, 0.32)" : "var(--color-papel-line)";
  const base = "transition-[background-color] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";
  return (
    <section className={`lift text-tinta ${className ?? ""}`} aria-label={etiqueta}>
      <div className={`${base} px-6 pb-7 pt-6 sm:px-8 sm:pt-8 lg:px-10 lg:pb-9 lg:pt-9`} style={{ background: bg, borderRadius: `${R}px ${R}px 0 0`, WebkitMask: MASCARA_CUERPO, mask: MASCARA_CUERPO }}>
        {cuerpo}
      </div>
      <div className={`${base} relative -mt-px px-6 pb-6 pt-7 sm:px-8 lg:px-10 lg:pb-9 lg:pt-8`} style={{ background: bg, borderRadius: `0 0 ${R}px ${R}px`, WebkitMask: MASCARA_TALON, mask: MASCARA_TALON }}>
        <span aria-hidden="true" className="absolute top-0 border-t-2 border-dashed" style={{ left: N + 8, right: N + 8, borderColor: linea }} />
        {talon}
      </div>
    </section>
  );
}

/** Boleto en espera: contorno punteado con las mismas muescas, dibujado a la medida. */
export function BoletoPunteado({ cuerpo, talon, className, etiqueta }: Omit<Props, "tono" | "desde">) {
  const caja = useRef<HTMLDivElement>(null);
  const arriba = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<{ w: number; h: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = caja.current;
    const top = arriba.current;
    if (!el || !top) return;
    const medir = () => setM({ w: el.offsetWidth, h: el.offsetHeight, y: top.offsetHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    ro.observe(top);
    return () => ro.disconnect();
  }, []);
  const s = 1; // medio trazo: el contorno queda dentro de la caja
  const d = m
    ? (() => {
        const { w, h, y } = m;
        const a = s, b = w - s, c = h - s, r = R - s;
        return [
          `M ${a + r} ${a}`, `H ${b - r}`, `A ${r} ${r} 0 0 1 ${b} ${a + r}`,
          `V ${y - N}`, `A ${N} ${N} 0 0 0 ${b} ${y + N}`,
          `V ${c - r}`, `A ${r} ${r} 0 0 1 ${b - r} ${c}`,
          `H ${a + r}`, `A ${r} ${r} 0 0 1 ${a} ${c - r}`,
          `V ${y + N}`, `A ${N} ${N} 0 0 0 ${a} ${y - N}`,
          `V ${a + r}`, `A ${r} ${r} 0 0 1 ${a + r} ${a}`, "Z",
        ].join(" ");
      })()
    : null;
  return (
    <section ref={caja} className={`relative text-tinta ${className ?? ""}`} aria-label={etiqueta}>
      {m && d && (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0" width={m.w} height={m.h}>
          <path d={d} fill="rgba(214, 222, 242, 0.55)" stroke="#24468c" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="9 7" strokeLinecap="round" />
          <line x1={N + 10} x2={m.w - N - 10} y1={m.y} y2={m.y} stroke="#16336f" strokeOpacity={0.3} strokeWidth={2} strokeDasharray="6 6" />
        </svg>
      )}
      <div ref={arriba} className="relative px-6 pb-7 pt-6 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        {cuerpo}
      </div>
      <div className="relative px-6 pb-6 pt-6 sm:px-8 lg:px-10 lg:pb-8">{talon}</div>
    </section>
  );
}
