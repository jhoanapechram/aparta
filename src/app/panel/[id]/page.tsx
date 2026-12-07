"use client";
import { use, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import { clock, mxn } from "@/lib/format";

const statusLabel: Record<string, string> = {
  pagado: "Pagado",
  pendiente: "Pagando",
  expirado: "Venció",
  cancelado: "Cedió",
  huerfano: "Pago por devolver",
  error: "Error de cobro",
};
const sourceLabel: Record<string, string> = { directo: "Directo", cascada: "Desde la fila", manual: "Pagó antes" };

const statusStyle: Record<string, string> = {
  pagado: "text-boleto",
  pendiente: "text-boleto",
  expirado: "text-papel/55",
  cancelado: "text-papel/55",
  huerfano: "text-red-300",
  error: "text-red-300",
};

// Panel del organizador: lugares, lista de espera, pagos por devolver.
export default function Panel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { snap, now } = useEventStream(id);
  const [manual, setManual] = useState("");
  if (!snap) return <div className="grid min-h-dvh place-items-center text-papel/75">Cargando…</div>;
  const { event } = snap;

  const post = (body: object) => fetch(`/api/events/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const simulate = (holdId: number) =>
    fetch(`/api/dev/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdId }) });

  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="cond text-xl text-boleto">Aparta · panel del organizador{event.status === "cerrado" ? " (inscripciones cerradas)" : ""}</p>
          <h1 className="cond text-5xl">{event.name}</h1>
          <p className="text-papel/75">
            {mxn(event.price)} por lugar, {snap.free} de {event.capacity} libres, {snap.waitlist.length} en la fila, {event.holdSeconds} s para pagar
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => post({ action: "cascade" })} className="rounded-lg bg-talavera-soft px-3 py-2 hover:bg-talavera-soft/70">Reintentar cascada</button>
          <button onClick={() => post({ action: "close" })} className="rounded-lg bg-talavera-soft px-3 py-2 hover:bg-talavera-soft/70">Cerrar inscripciones</button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Confirmados" value={`${snap.stats.confirmed}/${event.capacity}`} />
        <Kpi label="Cobrado con CoDi" value={mxn(snap.stats.revenue)} />
        <Kpi label="Recuperado por cascada" value={mxn(snap.stats.recovered)} />
        <Kpi label="Lugares liberados" value={String(snap.stats.released)} />
      </div>

      {snap.orphanPayments.length > 0 && (
        <section className="mt-8 rounded-2xl border border-red-400/50 bg-red-500/10 p-5">
          <h2 className="font-semibold text-red-200">Pagos por devolver ({snap.orphanPayments.length})</h2>
          <p className="text-sm text-red-100/70">Llegaron cuando ya no había lugar. Devuélvelos por SPEI con estos datos.</p>
          <ul className="mt-3 space-y-1 text-sm tabular-nums">
            {snap.orphanPayments.map((p) => (
              <li key={p.transaction_id}>
                {new Date(p.received_at).toLocaleTimeString("es-MX")} · {mxn(p.amount)} · apartado #{p.hold_id ?? "—"} · tx {p.transaction_id}
              </li>
            ))}
          </ul>
        </section>
      )}

      <form
        className="mt-8 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          post({ action: "manual", name: manual });
          setManual("");
        }}
      >
        <input
          className="w-80 rounded-lg border border-papel/20 bg-talavera-deep px-3 py-2"
          placeholder="Nombre de quien ya pagó por fuera"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
        />
        <button className="rounded-lg bg-talavera-soft px-3 py-2 hover:bg-talavera-soft/70">Agregar confirmado</button>
        <span className="text-xs text-papel/55">No cuenta como ingreso CoDi.</span>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section>
          <h2 className="font-semibold">Apartados</h2>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-papel/20">
            <table className="w-full text-left text-sm">
              <thead className="bg-talavera-deep text-papel/75">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">Persona</th>
                  <th className="p-3">Origen</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3">Vence / pagó</th>
                  {snap.mock && <th className="p-3">Simular</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-papel/15">
                {[...snap.holds].reverse().map((h) => (
                  <tr key={h.id}>
                    <td className="p-3 tabular-nums">{h.id}</td>
                    <td className="p-3">
                      {h.name} {h.phoneTail && <span className="text-papel/55">··{h.phoneTail}</span>}
                    </td>
                    <td className="p-3 text-papel/75">{sourceLabel[h.source]}</td>
                    <td className={`p-3 ${statusStyle[h.status]}`}>
                      {statusLabel[h.status]}
                      {h.late ? " (tardío)" : ""}
                      {h.pushError && h.status === "pendiente" ? " · push falló" : ""}
                    </td>
                    <td className="p-3 tabular-nums text-papel/75">
                      {h.paidAt ? new Date(h.paidAt).toLocaleTimeString("es-MX") : h.status === "pendiente" ? clock(h.expiresAt - now) : "—"}
                    </td>
                    {snap.mock && (
                      <td className="p-3">
                        {h.source !== "manual" && (
                          <button onClick={() => simulate(h.id)} className="rounded bg-papel/15 px-2 py-1 text-boleto">
                            pago
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2 className="font-semibold">Fila de espera</h2>
          <ol className="mt-3 space-y-2">
            {snap.waitlist.length === 0 && <li className="text-papel/55">Nadie esperando</li>}
            {snap.waitlist.map((w) => (
              <li key={w.id} className="rounded-lg bg-talavera-deep px-3 py-2">
                {w.position}. {w.name}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-talavera-deep p-4">
      <div className="cond text-4xl tabular-nums text-boleto">{value}</div>
      <div className="text-sm text-papel/75">{label}</div>
    </div>
  );
}
