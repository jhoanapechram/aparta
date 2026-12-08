// Imagen de vista previa (WhatsApp, iMessage, redes): 1200×630.
// Se dibuja con next/og con las tipografías de la marca (archivos locales, sin red).
import { readFile } from "node:fs/promises";
import path from "node:path";

const NAVY = "#16336F";
const RED = "#FD492A";
const HUESO = "#EFEDDE";
const CARBON = "#1C1C1A";
const PERI = "#B1BEE2";

function Mascota({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <path d="M34 22 H86 Q95 22 95 31 V54 A7 7 0 0 0 95 68 V91 Q95 100 86 100 H34 Q25 100 25 91 V68 A7 7 0 0 0 25 54 V31 Q25 22 34 22 Z" fill={HUESO} />
      <path d="M34 61 H86" stroke={NAVY} strokeWidth="3" strokeDasharray="5 5" />
      <circle cx="48" cy="40" r="4.2" fill={CARBON} />
      <circle cx="72" cy="40" r="4.2" fill={CARBON} />
      <path d="M50 48 Q60 56 70 48" stroke={CARBON} strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="60" cy="81" r="11" fill="none" stroke={RED} strokeWidth="4" />
      <path d="M54 81 l4 4 l8 -9" fill="none" stroke={RED} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Tarjeta({ titulo, detalle, chips }: { titulo: string; detalle: string; chips: string[] }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: `linear-gradient(135deg, ${NAVY} 0%, #0f2552 100%)`,
        color: HUESO,
        fontFamily: "Instrument Sans",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Mascota size={84} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 44, fontWeight: 800, color: PERI, fontFamily: "Bricolage" }}>Aparta</div>
          <div style={{ fontSize: 26, opacity: 0.8 }}>Pagas y es tuyo. Si no, pasa al siguiente.</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: titulo.length > 28 ? 76 : 100, fontWeight: 800, lineHeight: 1.0, letterSpacing: -2, fontFamily: "Bricolage" }}>{titulo}</div>
        <div style={{ fontSize: 34, marginTop: 16, opacity: 0.85 }}>{detalle}</div>
      </div>
      <div style={{ display: "flex", gap: 16 }}>
        {chips.map((c, i) => (
          <div
            key={c}
            style={{
              display: "flex",
              fontSize: 30,
              fontWeight: 500,
              padding: "12px 28px",
              borderRadius: 999,
              background: i === 0 ? RED : HUESO,
              color: i === 0 ? HUESO : NAVY,
            }}
          >
            {c}
          </div>
        ))}
      </div>
    </div>
  );
}

export const ogSize = { width: 1200, height: 630 };

const files = (pkg: string, file: string) => readFile(path.join(process.cwd(), "node_modules/@fontsource", pkg, "files", file));

/** Fuentes para ImageResponse. Si no se encuentran, se usa la de sistema. */
export async function ogFonts() {
  try {
    const [b800, i400, i500] = await Promise.all([
      files("bricolage-grotesque", "bricolage-grotesque-latin-800-normal.woff"),
      files("instrument-sans", "instrument-sans-latin-400-normal.woff"),
      files("instrument-sans", "instrument-sans-latin-500-normal.woff"),
    ]);
    return [
      { name: "Bricolage", data: b800, weight: 800 as const, style: "normal" as const },
      { name: "Instrument Sans", data: i400, weight: 400 as const, style: "normal" as const },
      { name: "Instrument Sans", data: i500, weight: 500 as const, style: "normal" as const },
    ];
  } catch {
    return undefined;
  }
}
