"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useEffect, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import { clock, mxn } from "@/lib/format";
import { personName } from "@/lib/validate";
import { CopyButton, EstadoInscripciones, Field, ShareWhatsApp, TopNav } from "@/components/ui";
import type { EventSnapshot } from "@/lib/aparta";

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
  pagado: "text-amarillo",
  pendiente: "text-amarillo",
  expirado: "text-papel/55",
  cancelado: "text-papel/55",
  huerfano: "text-naranja font-bold",
  error: "text-naranja font-bold",
};

// Panel del organizador: lugares, lista de espera, pagos por devolver.
export default function Panel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { snap, now } = useEventStream(id);
  const [manual, setManual] = useState("");
  const [manualTouched, setManualTouched] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (!snap) return <div className="grid min-h-dvh place-items-center text-papel/75">Cargando…</div>;
  const { event } = snap;

  const post = async (body: object, okText?: string) => {
    const r = await fetch(`/api/events/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) setMsg({ tone: "error", text: j.message ?? "No se pudo completar." });
    else if (okText) setMsg({ tone: "ok", text: okText });
    setTimeout(() => setMsg(null), 3500);
    return r.ok;
  };
  const manualError = personName(manual);
  const abierto = event.status === "abierto";
  const simulate = (holdId: number) =>
    fetch(`/api/dev/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdId }) });

  return (
    <main className="relative isolate min-h-dvh overflow-hidden">
      <CascadaFondo tone="oscuro" />
      <div className="relative border-b border-papel/10 px-5 py-3 lg:px-10">
        <TopNav eventId={id} current="panel" />
      </div>
      <div className="relative mx-auto max-w-6xl px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <EstadoInscripciones abierto={abierto} />
          <h1 className="cond mt-3 text-6xl">{event.name}</h1>
          <p className="mt-1 text-lg text-papel/75">
            {event.description} · {mxn(event.price)} por lugar · {event.holdSeconds} s para pagar
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => post({ action: "cascade" }, "Revisamos la fila: si había lugar libre, ya pasó al siguiente.")} className="btn btn--outline px-4 py-2.5 text-papel" title="Si quedó un lugar libre, lo pasa al siguiente de la fila">
            Mover la fila
          </button>
          {abierto ? (
            confirmClose ? (
              <span className="rise flex items-center gap-2 rounded-full bg-papel py-1 pl-4 pr-1 text-indigo">
                ¿Cerrar? Nadie más podrá inscribirse.
                <button onClick={() => { post({ action: "close" }, "Inscripciones cerradas."); setConfirmClose(false); }} className="btn btn--primary px-4 py-2 text-sm">
                  Sí, cerrar
                </button>
                <button onClick={() => setConfirmClose(false)} className="btn btn--ghost px-3 py-2 text-sm">
                  No
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirmClose(true)} className="btn btn--primary px-5 py-2.5">
                Cerrar inscripciones
              </button>
            )
          ) : (
            <button onClick={() => post({ action: "open" }, "¡Inscripciones abiertas de nuevo!")} className="btn btn--primary px-5 py-2.5">
              Reabrir inscripciones
            </button>
          )}
        </div>
      </div>

      {origin && (
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl bg-indigo-soft px-4 py-3">
          <span className="mr-1 text-papel/80">Enlace de inscripción:</span>
          <span className="mr-2 truncate font-semibold">{origin}/e/{id}</span>
          <CopyButton text={`${origin}/e/${id}`} className="text-papel" />
          <ShareWhatsApp url={`${origin}/e/${id}`} eventName={event.name} />
        </div>
      )}

      {msg && (
        <p role="status" className={`rise mt-5 rounded-2xl px-5 py-3 font-semibold ${msg.tone === "ok" ? "bg-amarillo text-indigo" : "bg-naranja text-papel"}`}>
          {msg.text}
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Confirmados" value={`${snap.stats.confirmed}/${event.capacity}`} />
        <Kpi label="Cobrado con CoDi" value={mxn(snap.stats.revenue)} />
        <Kpi label="Recuperado por la fila" value={mxn(snap.stats.recovered)} accent />
        <Kpi label="Lugares liberados" value={String(snap.stats.released)} />
      </div>

      {snap.orphanPayments.length > 0 && (
        <section className="rise mt-8 rounded-[24px] bg-naranja p-5 text-papel">
          <h2 className="cond text-3xl">Pagos por devolver ({snap.orphanPayments.length})</h2>
          <p className="text-papel/85">Llegaron cuando ya no había lugar. Devuélvelos por SPEI con estos datos.</p>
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
        className="mt-8 rounded-[24px] bg-indigo-soft p-5"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setManualTouched(true);
          if (manualError) return;
          if (await post({ action: "manual", name: manual }, `${manual.trim()} quedó como confirmado.`)) {
            setManual("");
            setManualTouched(false);
          }
        }}
      >
        <p className="cond text-2xl">Agregar a alguien que ya pagó</p>
        <p className="mb-3 text-sm text-papel/70">En efectivo o por transferencia. Ocupa un lugar, pero no cuenta como ingreso CoDi.</p>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-[260px] flex-1">
            <Field label="Nombre" dark error={manualError} showError={manualTouched && manual.length > 0}>
              {(p) => <input {...p} className="field" placeholder="Ej. Lucía Hernández" value={manual} onChange={(e) => setManual(e.target.value)} onBlur={() => setManualTouched(true)} />}
            </Field>
          </div>
          <button disabled={!!manualError || snap.free === 0} className="btn btn--primary mt-8 px-5 py-3">
            {snap.free === 0 ? "Cupo lleno" : "Agregar confirmado"}
          </button>
        </div>
      </form>

      <div className="mt-8 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section>
          <h2 className="font-semibold">Apartados</h2>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-papel/20">
            <table className="w-full text-left text-sm">
              <thead className="bg-indigo-deep text-papel/75">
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
                          <button onClick={() => simulate(h.id)} className="btn bg-papel/15 px-3 py-1 text-sm text-amarillo hover:bg-papel/25">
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
          <GuionDemo snap={snap} />
          <h2 className="mt-8 font-semibold">Fila de espera</h2>
          <ol className="mt-3 space-y-2">
            {snap.waitlist.length === 0 && <li className="text-papel/55">Nadie esperando</li>}
            {snap.waitlist.map((w) => (
              <li key={w.id} className="rounded-lg bg-indigo-deep px-3 py-2">
                {w.position}. {w.name}
              </li>
            ))}
          </ol>
        </section>
      </div>
      </div>
    </main>
  );
}

/** Guion de la demo: cada paso se marca solo cuando ocurre. */
function GuionDemo({ snap }: { snap: EventSnapshot }) {
  const h = snap.holds;
  const pasos = [
    { t: "Agrega a quienes ya pagaron", d: "Deja 1 o 2 lugares libres.", ok: h.some((x) => x.source === "manual") },
    { t: "Alguien aparta y paga", d: "Su lugar recibe el sello PAGADO.", ok: h.some((x) => x.source === "directo" && x.status === "pagado") },
    { t: "Alguien aparta y no paga", d: "Su tiempo se acaba o cede el lugar.", ok: h.some((x) => ["expirado", "cancelado", "huerfano"].includes(x.status)) },
    { t: "El lugar pasa al de la fila", d: "Le llega el cobro a su celular.", ok: snap.stats.cascades > 0 },
    { t: "Quien venía en la fila paga", d: "\"La fila ya recuperó…\" sube.", ok: snap.stats.recovered > 0 },
  ];
  const done = pasos.filter((p) => p.ok).length;
  return (
    <div className="rounded-[24px] bg-amarillo p-5 text-indigo">
      <div className="flex items-baseline justify-between">
        <h2 className="cond text-3xl">Guion de la demo</h2>
        <span className="font-bold tabular-nums">
          {done}/{pasos.length}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-indigo/15">
        <div className="h-full rounded-full bg-naranja transition-[width] duration-500" style={{ width: `${(done / pasos.length) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-3">
        {pasos.map((p, i) => (
          <li key={p.t} className="flex items-start gap-3">
            <span
              className={`cond grid h-7 w-7 shrink-0 place-items-center rounded-full text-base transition-colors ${p.ok ? "bg-naranja text-papel" : "border-2 border-indigo/40 text-indigo/60"}`}
              aria-label={p.ok ? "Hecho" : "Pendiente"}
            >
              {p.ok ? "✓" : i + 1}
            </span>
            <span className={p.ok ? "opacity-60" : ""}>
              <span className={`block font-semibold ${p.ok ? "line-through" : ""}`}>{p.t}</span>
              <span className="text-sm">{p.d}</span>
            </span>
          </li>
        ))}
      </ol>
      {done === pasos.length && <p className="rise mt-4 rounded-xl bg-indigo px-4 py-2 text-center font-bold text-amarillo">¡Demo completa! 🎉</p>}
    </div>
  );
}

function Kpi({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`lift-card rounded-2xl p-4 ${accent ? "bg-amarillo text-indigo" : "bg-indigo-deep"}`}>
      <div className={`cond text-4xl tabular-nums ${accent ? "" : "text-amarillo"}`}>{value}</div>
      <div className={`text-sm ${accent ? "text-indigo/80" : "text-papel/75"}`}>{label}</div>
    </div>
  );
}
