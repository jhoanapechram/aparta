import type { EventSnapshot } from "@/lib/aparta";
import { clock } from "@/lib/format";
import { IcCheck, IcFila } from "@/components/Iconos";

type Seat = EventSnapshot["seats"][number];

/** El cupo del evento como una fila de boletos pequeños: sólido = pagado, lila = pagando, punteado = libre. */
export default function CupoBoletos({ seats, now }: { seats: Seat[]; now: number }) {
  return (
    <ol className="grid grid-cols-2 gap-2.5 max-[479px]:grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))]" aria-label="Lugares del evento">
      {seats.map((s, i) => (
        <li key={"holdId" in s ? `h${s.holdId}` : `f${i}`} className="min-w-0">
          <MiniBoleto n={i + 1} seat={s} now={now} />
        </li>
      ))}
    </ol>
  );
}

const corte = { ["--cut" as string]: "38px", ["--notch" as string]: "6px" };

function MiniBoleto({ n, seat, now }: { n: number; seat: Seat; now: number }) {
  const talon = (cls: string) => <span className={`cond grid w-[38px] shrink-0 place-items-center text-xl tabular-nums ${cls}`}>{n}</span>;

  if (seat.state === "libre")
    return (
      <div
        className="ticket ticket--free flex h-[68px] items-center"
        style={{ ...corte, outlineColor: "rgba(22, 51, 111, 0.32)", color: "var(--color-tinta-soft)" }}
        title={`Lugar ${n}: libre`}
      >
        {talon("text-indigo/45")}
        <span className="pl-3 text-sm font-semibold">Libre</span>
      </div>
    );

  if (seat.state === "pagado")
    return (
      <div className="ticket flex h-[68px] items-center" style={{ ...corte, background: "var(--color-indigo)", color: "var(--color-papel)" }} title={`Lugar ${n}: ${seat.name}, pagado`}>
        {talon("text-papel/70")}
        <div className="min-w-0 flex-1 pl-3 pr-2.5">
          <p className="truncate text-sm font-semibold">{seat.name}</p>
          <p className="flex items-center gap-1 truncate whitespace-nowrap text-xs text-lila">
            <IcCheck size={12} /> {seat.source === "manual" ? "Pagó antes" : seat.source === "cascada" ? "Pagado, de la fila" : "Pagado"}
          </p>
        </div>
      </div>
    );

  const total = seat.expiresAt - seat.createdAt;
  const left = Math.max(0, seat.expiresAt - now);
  const pct = total > 0 ? (left / total) * 100 : 0;
  return (
    <div className="ticket ticket--pending flex h-[68px] items-center text-indigo-deep" style={corte} title={`Lugar ${n}: ${seat.name}, pagando`}>
      {talon("text-indigo-deep/60")}
      <div className="min-w-0 flex-1 pl-3 pr-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold">{seat.name}</p>
          <p className="text-xs font-semibold tabular-nums">{clock(left)}</p>
        </div>
        <p className="flex items-center gap-1 text-xs">
          {seat.source === "cascada" && <IcFila size={12} />}
          {seat.source === "cascada" ? "De la fila" : "Pagando"}
        </p>
        <div className="drain mt-1" style={{ height: 3 }}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
