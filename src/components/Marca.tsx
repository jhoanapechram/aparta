import Turnito from "./Turnito";

/** Sello circular de la marca, con el lema alrededor y Turnito al centro. */
export function SelloMarca({ size = 96, color = "currentColor", className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="Aparta: pagas y es tuyo, si no, pasa al siguiente">
      <defs>
        <path id="aparta-ring" d="M100 100 m-74 0 a74 74 0 1 1 148 0 a74 74 0 1 1 -148 0" />
      </defs>
      <circle cx="100" cy="100" r="95" fill="none" stroke={color} strokeWidth="3" />
      <circle cx="100" cy="100" r="58" fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 6" />
      <text fill={color} fontSize="16" fontWeight="800" style={{ fontFamily: "var(--font-display)", fontStretch: "75%" }}>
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

/** Encabezado de las vistas del celular. */
export function Encabezado({ tone = "tinta" }: { tone?: "tinta" | "papel" }) {
  const c = tone === "tinta" ? "text-indigo" : "text-papel";
  return (
    <header className={`flex items-center gap-2.5 ${c}`}>
      <SelloMarca size={44} />
      <span className="cond text-2xl">Aparta</span>
    </header>
  );
}
