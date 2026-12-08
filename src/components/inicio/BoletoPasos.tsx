// "Cómo funciona" como un solo boleto partido en tres talones por la perforación.
// Cada talón es un paso, con su número de turno y Turnito en el ánimo de ese momento.
import Turnito, { type Mood } from "@/components/Turnito";

type Paso = { t: string; d: string; mood: Mood; fondo: string; tinta: string; suave: string; relleno: string; acento?: string };

const PASOS: Paso[] = [
  {
    t: "Abres las inscripciones",
    d: "Precio, lugares y tiempo para pagar. Comparte el enlace o proyecta el QR.",
    mood: "hola",
    fondo: "bg-papel",
    tinta: "text-indigo",
    suave: "text-tinta-soft",
    relleno: "var(--color-papel)",
  },
  {
    t: "Le llega su cobro",
    d: "Quien aparta recibe un cobro CoDi en la app de su banco, con QR de respaldo.",
    mood: "espera",
    fondo: "bg-lila",
    tinta: "text-indigo-deep",
    suave: "text-indigo-deep/80",
    relleno: "var(--color-lila-soft)",
  },
  {
    t: "Paga y es suyo",
    d: "En cuanto Pey avisa del pago, el lugar queda confirmado. Si no paga, pasa al siguiente.",
    mood: "pagado",
    fondo: "bg-indigo",
    tinta: "text-papel",
    suave: "text-papel/75",
    relleno: "none", // sobre azul: Turnito en línea hueso, con su palomita roja
    acento: "#fd492a",
  },
];

export default function BoletoPasos() {
  return (
    <ol className="mt-10 grid overflow-hidden rounded-[28px] shadow-boleto md:mt-14 md:grid-cols-3">
      {PASOS.map((p, i) => (
        <li key={p.t} className={`relative flex flex-col p-7 lg:p-9 ${p.fondo}`}>
          {/* Perforación entre talones (con sus muescas); en celular va arriba, en escritorio a la izquierda. */}
          {i > 0 && (
            <span aria-hidden="true" className={`talon-perf ${p.fondo === "bg-indigo" ? "talon-perf--claro" : ""}`} />
          )}
          <div className="flex items-start justify-between gap-4">
            <span className={`[&>svg]:h-auto [&>svg]:w-[72px] lg:[&>svg]:w-[84px] ${p.tinta}`}>
              <Turnito mood={p.mood} size={84} fill={p.relleno} accent={p.acento} title="" />
            </span>
            <span className={`text-right ${p.suave}`}>
              <span className="block text-[13px] font-semibold">Turno</span>
              <span className={`cond block text-[44px] tabular-nums lg:text-[56px] ${p.tinta}`}>{i + 1}</span>
            </span>
          </div>
          <h3 className={`cond mt-6 text-[22px] leading-[1.05] lg:mt-8 lg:text-[26px] ${p.tinta}`}>{p.t}</h3>
          <p className={`mt-3 max-w-[32ch] text-[16px] leading-[1.45] lg:text-[17px] ${p.suave}`}>{p.d}</p>
        </li>
      ))}
    </ol>
  );
}
