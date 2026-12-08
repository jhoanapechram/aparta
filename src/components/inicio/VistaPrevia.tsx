// Vista previa en vivo del evento mientras se llena el formulario: el boleto que verá la gente al inscribirse.
import { joinWhenWhere } from "@/lib/validate";

type Props = { name: string; when: string; where: string; details: string; price: string; capacity: string; holdSeconds: string };

const pesos = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })}` : "$—";
};

const tiempo = (v: string) => {
  const s = Number(v);
  if (!Number.isFinite(s) || s <= 0) return "—";
  return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`;
};

export default function VistaPrevia({ name, when, where, details, price, capacity, holdSeconds }: Props) {
  const lugares = Math.max(0, Math.min(12, Math.floor(Number(capacity)) || 0));
  const total = Math.floor(Number(capacity)) || 0;
  const cuando = when.trim() || where.trim() ? joinWhenWhere(when || "Día y hora", where) : "Día, hora y lugar";
  return (
    <figure className="m-0" aria-label="Vista previa del evento">
      <div className="relative overflow-hidden rounded-[28px] bg-papel shadow-boleto">
        <div className="p-7">
          <p className="cond text-[40px] leading-[0.95] tracking-[-0.025em] text-indigo [overflow-wrap:anywhere]">{name.trim() || "Nombre del evento"}</p>
          <p className="mt-3 text-[17px] leading-[1.45] text-tinta-soft">{cuando}</p>
          {details.trim() && <p className="mt-2 text-[15px] leading-[1.45] text-tinta">{details.trim()}</p>}
        </div>
        <div className="perf perf--muescas mx-0" style={{ "--perf-bg": "var(--color-amarillo)" } as React.CSSProperties} aria-hidden="true" />
        <div className="flex items-end justify-between gap-4 p-7">
          <p className="text-tinta-soft">
            <span className="cond mr-1.5 text-[44px] leading-none text-indigo">{pesos(price)}</span>
            por lugar
          </p>
          <div className="text-right">
            <p className="text-[15px] font-semibold text-indigo">
              {total > 0 ? `${total} ${total === 1 ? "lugar" : "lugares"}` : "Lugares"}
            </p>
            <div className="mt-2 flex max-w-[180px] flex-wrap justify-end gap-1" aria-hidden="true">
              {Array.from({ length: lugares }, (_, i) => (
                <span key={i} className="h-6 w-4 rounded-[5px] border-[1.5px] border-dashed border-indigo/35" />
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-[15px] text-tinta-soft">
        Así lo verá la gente al inscribirse. Tienen {tiempo(holdSeconds)} para pagar con CoDi.
      </figcaption>
    </figure>
  );
}
