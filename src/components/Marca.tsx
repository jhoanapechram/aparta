import Turnito, { type Mood } from "./Turnito";

/** Sello circular de la marca, con el lema alrededor y Turnito al centro. */
export function SelloMarca({ size = 96, color = "currentColor", className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="Aparta: pagas y es tuyo, si no, pasa al siguiente">
      <defs>
        <path id="aparta-ring" d="M100 100 m-74 0 a74 74 0 1 1 148 0 a74 74 0 1 1 -148 0" />
      </defs>
      <circle cx="100" cy="100" r="95" fill="none" stroke={color} strokeWidth="3" />
      <circle cx="100" cy="100" r="58" fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 6" />
      <text fill={color} fontSize="16" fontWeight="800" style={{ fontFamily: "var(--font-display)" }}>
        <textPath href="#aparta-ring" startOffset="0" textLength="458" lengthAdjust="spacing">
          PAGAS Y ES TUYO ✦ SI NO, PASA AL SIGUIENTE ✦
        </textPath>
      </text>
      <g transform="translate(64 58) scale(0.6)">
        <Turnito mood="hola" size={120} color={color} />
      </g>
    </svg>
  );
}

/**
 * Logotipo: "apar" + Turnito + "ta". Turnito se para dentro de la palabra, como una letra más.
 * El tamaño sale del font-size del contenedor (clase `text-[…]`), así que escala igual en un encabezado o en la portada.
 */
export function LogoAparta({ className, mood = "hola", relleno = "var(--color-papel)" }: { className?: string; mood?: Mood; relleno?: string }) {
  return (
    <span className={`cond inline-flex items-end leading-[0.86] ${className ?? ""}`} role="img" aria-label="Aparta">
      <span aria-hidden="true">apar</span>
      <span aria-hidden="true" className="relative -mx-[0.07em] inline-block w-[0.68em] translate-y-[0.12em] [&>svg]:h-auto [&>svg]:w-full">
        <Turnito mood={mood} size={120} fill={relleno} title="" />
      </span>
      <span aria-hidden="true">ta</span>
    </span>
  );
}

/** Encabezado de las vistas del celular. */
export function Encabezado({ tone = "tinta" }: { tone?: "tinta" | "papel" }) {
  const c = tone === "tinta" ? "text-indigo" : "text-papel";
  return (
    <header className={`flex items-center ${c}`}>
      <a href="/" className="inline-flex min-h-11 items-center rounded-full" aria-label="Aparta, ir al inicio">
        <LogoAparta className="text-[34px]" />
      </a>
    </header>
  );
}
