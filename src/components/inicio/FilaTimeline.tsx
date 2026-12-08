// "La fila se mueve sola": tres boletos pequeños sobre una perforación, de izquierda a derecha.
// Estático a propósito: el único momento animado del Inicio es el boleto del hero.

type Paso = { texto: string; nombre: string; estado: "vencido" | "pendiente" | "pagado"; dato: string };

const PASOS: Paso[] = [
  { texto: "Se acabó el tiempo de Ana.", nombre: "Ana", estado: "vencido", dato: "00:00" },
  { texto: "Su lugar pasa a Luis, el primero de la fila.", nombre: "Luis", estado: "pendiente", dato: "06:59" },
  { texto: "Luis paga con CoDi y queda confirmado.", nombre: "Luis", estado: "pagado", dato: "$150" },
];

function MiniBoleto({ p }: { p: Paso }) {
  const fondo =
    p.estado === "pagado"
      ? "bg-papel text-tinta"
      : p.estado === "pendiente"
        ? "bg-lila text-indigo-deep"
        : "border-2 border-dashed border-amarillo/45 bg-indigo text-amarillo/70";
  return (
    <div className={`ft-boleto relative h-[132px] w-[168px] shrink-0 rounded-[18px] px-4 pt-3.5 ${fondo}`} aria-hidden="true">
      <p className="text-[13px] font-semibold">Lugar 4</p>
      <p className={`cond mt-1 text-[40px] tabular-nums ${p.estado === "vencido" ? "line-through decoration-2" : ""}`}>{p.dato}</p>
      <div
        className={`absolute inset-x-3 top-[88px] border-t-2 border-dashed ${p.estado === "vencido" ? "border-amarillo/30" : "border-indigo-deep/25"}`}
      />
      <p className="absolute bottom-2.5 left-4 text-[13px] font-semibold">{p.nombre}</p>
      {p.estado === "pagado" && (
        <span className="sello absolute bottom-2 right-2.5 text-[14px]" style={{ borderWidth: 3 }}>
          PAGADO
        </span>
      )}
    </div>
  );
}

export default function FilaTimeline() {
  return (
    <ol className="relative grid gap-10 sm:grid-cols-3 sm:gap-6">
      {/* La perforación que une los tres momentos */}
      <div aria-hidden="true" className="absolute left-[84px] top-0 bottom-0 border-l-2 border-dashed border-amarillo/30 sm:inset-x-0 sm:bottom-auto sm:left-0 sm:top-[66px] sm:border-l-0 sm:border-t-2" />
      {PASOS.map((p, i) => (
        <li key={i} className="relative flex items-center gap-6 sm:block">
          <MiniBoleto p={p} />
          <p className="max-w-[24ch] text-[17px] leading-[1.45] text-amarillo sm:mt-6">
            <span className="cond mr-2 text-[22px] text-lila tabular-nums">{i + 1}</span>
            {p.texto}
          </p>
        </li>
      ))}
    </ol>
  );
}
