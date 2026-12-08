// Fondo de marca: una cascada de boletos que caen despacio.
// Unos van en blanco, otros con el sello PAGADO y otros con la cara de Turnito.
// Posiciones fijas (sin azar) para que el servidor y el navegador dibujen lo mismo.

type Kind = "vacio" | "pagado" | "turnito";
type Drop = { left: number; size: number; dur: number; delay: number; r0: number; r1: number; dx: number; kind: Kind };

const DROPS: Drop[] = [
  { left: 4, size: 64, dur: 22, delay: -2, r0: -12, r1: 20, dx: 40, kind: "pagado" },
  { left: 13, size: 40, dur: 17, delay: -11, r0: 8, r1: -18, dx: -20, kind: "vacio" },
  { left: 22, size: 54, dur: 26, delay: -6, r0: -4, r1: 24, dx: 30, kind: "turnito" },
  { left: 31, size: 36, dur: 19, delay: -15, r0: 16, r1: -10, dx: 10, kind: "vacio" },
  { left: 42, size: 70, dur: 28, delay: -20, r0: -18, r1: 6, dx: -40, kind: "pagado" },
  { left: 51, size: 44, dur: 21, delay: -3, r0: 6, r1: 28, dx: 24, kind: "vacio" },
  { left: 60, size: 58, dur: 24, delay: -13, r0: -10, r1: -30, dx: -14, kind: "turnito" },
  { left: 69, size: 38, dur: 18, delay: -8, r0: 20, r1: 4, dx: 18, kind: "vacio" },
  { left: 77, size: 66, dur: 27, delay: -18, r0: -6, r1: 22, dx: -30, kind: "pagado" },
  { left: 86, size: 46, dur: 20, delay: -1, r0: 12, r1: -16, dx: 22, kind: "turnito" },
  { left: 94, size: 40, dur: 23, delay: -9, r0: -20, r1: 8, dx: -18, kind: "vacio" },
  { left: 8, size: 34, dur: 25, delay: -23, r0: 4, r1: -22, dx: 16, kind: "vacio" },
  { left: 47, size: 32, dur: 16, delay: -12, r0: -14, r1: 12, dx: 12, kind: "turnito" },
  { left: 72, size: 30, dur: 19, delay: -5, r0: 10, r1: 30, dx: -10, kind: "vacio" },
];

const BODY = "M9 2 H51 Q58 2 58 9 V26 A6 6 0 0 0 58 38 V55 Q58 62 51 62 H9 Q2 62 2 55 V38 A6 6 0 0 0 2 26 V9 Q2 2 9 2 Z";

function Boleto({ kind, ink, accent }: { kind: Kind; ink: string; accent: string }) {
  return (
    <svg viewBox="0 0 60 64" width="100%" height="100%">
      <path d={BODY} fill="none" stroke={ink} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M10 32 H50" stroke={ink} strokeWidth="2" strokeDasharray="3 4" />
      {kind === "turnito" && (
        <g fill={ink}>
          <circle cx="22" cy="17" r="2.6" />
          <circle cx="38" cy="17" r="2.6" />
          <path d="M23 23 Q30 28 37 23" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {kind === "pagado" && (
        <g transform="rotate(-14 30 48)">
          <rect x="11" y="41" width="38" height="14" rx="3" fill="none" stroke={accent} strokeWidth="2.4" />
          <text x="30" y="51.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill={accent} letterSpacing="0.6">
            PAGADO
          </text>
        </g>
      )}
    </svg>
  );
}

/**
 * `quieto`: versión sin movimiento para pantallas de trabajo (panel, boleto, inscripción).
 * Solo unos boletos en los bordes, para que la marca esté presente sin distraer.
 */
export default function CascadaFondo({ tone = "oscuro", fixed = true, quieto = false }: { tone?: "oscuro" | "claro"; fixed?: boolean; quieto?: boolean }) {
  const ink = tone === "oscuro" ? "#b1bee2" : "#16336f";
  const accent = "#e83a1c";
  if (quieto) {
    const edge = DROPS.filter((d) => d.left < 12 || d.left > 85);
    return (
      <div className={`pointer-events-none ${fixed ? "fixed" : "absolute"} inset-0 -z-10 overflow-hidden`} aria-hidden="true">
        <div className={`absolute inset-0 ${tone === "oscuro" ? "opacity-[0.07]" : "opacity-[0.06]"}`}>
          {edge.map((d, i) => (
            <span
              key={i}
              className="absolute"
              style={{ left: `${d.left}%`, top: `${12 + ((i * 29) % 70)}%`, width: d.size * 1.2, height: d.size * 1.28, transform: `translateX(-50%) rotate(${d.r0}deg)` }}
            >
              <Boleto kind={d.kind} ink={ink} accent={accent} />
            </span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={`cascada pointer-events-none ${fixed ? "fixed" : "absolute"} inset-0 -z-10 overflow-hidden`} aria-hidden="true">
      <div className={`absolute inset-0 ${tone === "oscuro" ? "opacity-[0.10]" : "opacity-[0.08]"}`}>
        {DROPS.map((d, i) => (
          <span
            key={i}
            className="cascada__drop"
            style={
              {
                left: `${d.left}%`,
                width: d.size,
                height: d.size * 1.07,
                animationDuration: `${d.dur}s`,
                animationDelay: `${d.delay}s`,
                "--r0": `${d.r0}deg`,
                "--r1": `${d.r1}deg`,
                "--dx": `${d.dx}px`,
              } as React.CSSProperties
            }
          >
            <Boleto kind={d.kind} ink={ink} accent={accent} />
          </span>
        ))}
      </div>
    </div>
  );
}
