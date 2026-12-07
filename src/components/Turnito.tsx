// Turnito: la mascota de Aparta. Un boleto de turno con cara, en dibujo de línea.
// Su ánimo cuenta en qué paso vas: saluda, espera, brinca cuando te toca, celebra al pagar, se duerme si se acabó el tiempo.

export type Mood = "hola" | "espera" | "tetoco" | "pagado" | "dormido";

type Props = {
  mood?: Mood;
  size?: number;
  className?: string;
  /** Color de la tinta de la línea; por defecto, el color del texto. */
  color?: string;
  /** Relleno del boleto (p. ej. el amarillo de pendiente). */
  fill?: string;
  /** Color de acento: el sello verde al pagar. */
  accent?: string;
  title?: string;
};

// Cuerpo: boleto con muescas a los lados, a la altura de la perforación.
const BODY = "M34 22 H86 Q95 22 95 31 V54 A7 7 0 0 0 95 68 V91 Q95 100 86 100 H34 Q25 100 25 91 V68 A7 7 0 0 0 25 54 V31 Q25 22 34 22 Z";

export default function Turnito({ mood = "hola", size = 120, className, color = "currentColor", fill = "none", accent = "#f94500", title }: Props) {
  const s = { stroke: color, strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const label = title ?? { hola: "Turnito saluda", espera: "Turnito espera su turno", tetoco: "Turnito brinca de gusto", pagado: "Turnito con su sello de pagado", dormido: "Turnito se quedó dormido" }[mood];
  const jump = mood === "tetoco" ? -6 : 0;

  return (
    <svg viewBox="0 0 120 132" width={size} height={size * 1.1} className={className} role="img" aria-label={label}>
      <g transform={`translate(0 ${jump})`}>
        {/* brazos */}
        {mood === "hola" && (
          <>
            <path d="M25 74 Q15 80 13 92" {...s} />
            <path d="M95 50 Q108 42 109 28" {...s} />
            <path d="M113 20 l5 -4 M115 30 l6 0" {...s} strokeWidth={2.4} />
          </>
        )}
        {mood === "espera" && (
          <>
            <path d="M25 72 Q16 80 18 92" {...s} />
            <path d="M95 72 Q104 80 102 92" {...s} />
          </>
        )}
        {mood === "tetoco" && (
          <>
            <path d="M25 50 Q12 40 12 24" {...s} />
            <path d="M95 50 Q108 40 108 24" {...s} />
            <path d="M60 4 v7 M38 9 l4 6 M82 9 l-4 6 M18 12 l5 3 M102 12 l-5 3" {...s} strokeWidth={2.4} />
          </>
        )}
        {mood === "pagado" && (
          <>
            <path d="M25 66 L13 76 L25 84" {...s} />
            <path d="M95 50 Q107 42 110 30" {...s} />
          </>
        )}
        {mood === "dormido" && (
          <>
            <path d="M25 76 Q20 86 22 96" {...s} />
            <path d="M95 76 Q100 86 98 96" {...s} />
            <path d="M98 8 h9 l-9 10 h9 M108 24 h6 l-6 7 h6" {...s} strokeWidth={2.2} />
          </>
        )}

        {/* piernas */}
        {mood === "tetoco" ? (
          <path d="M46 100 Q42 110 34 112 M74 100 Q78 110 86 112" {...s} />
        ) : (
          <path d="M46 100 V120 H38 M74 100 V120 H82" {...s} />
        )}

        {/* cuerpo */}
        <path d={BODY} {...s} fill={fill} />
        <path d="M34 61 H86" {...s} strokeWidth={2.2} strokeDasharray="4 5" />

        {/* cara */}
        {mood === "dormido" ? (
          <>
            <path d="M44 41 Q48 44 52 41 M68 41 Q72 44 76 41" {...s} strokeWidth={2.6} />
            <circle cx="60" cy="51" r="2.6" {...s} strokeWidth={2.2} />
          </>
        ) : mood === "pagado" ? (
          <>
            <path d="M44 41 Q48 36 52 41" {...s} strokeWidth={2.6} />
            <circle cx="72" cy="40" r="3.2" fill={color} />
            <path d="M50 48 Q60 57 70 48" {...s} />
          </>
        ) : mood === "espera" ? (
          <>
            <circle cx="50" cy="38" r="3.2" fill={color} />
            <circle cx="74" cy="38" r="3.2" fill={color} />
            <path d="M54 50 H66" {...s} />
            <circle cx="103" cy="18" r="2" fill={color} />
            <circle cx="110" cy="10" r="2.6" fill={color} />
            <circle cx="117" cy="2.5" r="2" fill={color} />
          </>
        ) : mood === "tetoco" ? (
          <>
            <path d="M44 37 Q48 32 52 37 M68 37 Q72 32 76 37" {...s} strokeWidth={2.6} />
            <path d="M50 46 Q60 60 70 46 Z" {...s} fill={color} />
          </>
        ) : (
          <>
            <circle cx="48" cy="40" r="3.2" fill={color} />
            <circle cx="72" cy="40" r="3.2" fill={color} />
            <path d="M51 48 Q60 55 69 48" {...s} />
          </>
        )}

        {/* mitad de abajo */}
        {mood === "pagado" ? (
          <g transform="rotate(-10 60 81)">
            <circle cx="60" cy="81" r="11" fill="none" stroke={accent} strokeWidth={3} />
            <path d="M54 81 l4 4 l8 -9" fill="none" stroke={accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : (
          <path d="M52 78 Q56 74 60 78 Q64 82 68 78" {...s} strokeWidth={2.2} opacity={0.55} />
        )}
      </g>
    </svg>
  );
}
