"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useEffect, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import { clock, mxn } from "@/lib/format";
import { loadOrgKey, panelUrl, parseOrgInput, saveOrgKey } from "@/lib/organizador";
import { personName } from "@/lib/validate";
import { CopyButton, EstadoInscripciones, Field, ShareWhatsApp, TopNav } from "@/components/ui";

const statusLabel: Record<string, string> = {
  pagado: "Pagado",
  pendiente: "Pagando",
  expirado: "Venció",
  cancelado: "Canceló",
  liberado: "Cedió su lugar",
  huerfano: "Pago por devolver",
  error: "Error de cobro",
};
const sourceLabel: Record<string, string> = { directo: "Directo", cascada: "Desde la fila", manual: "Pagó antes" };

const statusStyle: Record<string, string> = {
  pagado: "text-[#ff8a73] font-semibold",
  pendiente: "text-naranja",
  expirado: "text-papel/55",
  cancelado: "text-papel/55",
  liberado: "text-lila",
  huerfano: "text-naranja font-bold underline",
  error: "text-naranja font-bold",
};

// Panel del organizador: lugares, lista de espera, pagos por devolver.
export default function Panel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  // Token de organizador: llega en ?k= (y se guarda en este navegador) o ya estaba guardado.
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("k");
    if (fromUrl) {
      saveOrgKey(id, fromUrl);
      // Se quita de la barra de direcciones para que no salga en capturas ni en el video.
      url.searchParams.delete("k");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
    setKey(fromUrl ?? loadOrgKey(id));
  }, [id]);
  const { snap, now } = useEventStream(id, key);
  const [manual, setManual] = useState("");
  const [manualTouched, setManualTouched] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (key === undefined || !snap) return <div className="grid min-h-dvh place-items-center text-papel/75">Cargando…</div>;
  if (!snap.admin) return <Candado id={id} name={snap.event.name} hadKey={!!key} onKey={(k) => { saveOrgKey(id, k); setKey(k); }} />;
  const { event } = snap;
  const orgLink = origin && key ? panelUrl(origin, id, key) : "";
  const avgS = snap.stats.avgConfirmMs != null ? Math.max(1, Math.round(snap.stats.avgConfirmMs / 1000)) : null;

  const post = async (body: object, okText?: string) => {
    const r = await fetch(`/api/events/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(key ? { "x-aparta-key": key } : {}) },
      body: JSON.stringify(body),
    });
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
          <a
            href={`/api/events/${id}/pagos.csv${key ? `?k=${encodeURIComponent(key)}` : ""}`}
            download
            className="btn btn--outline px-4 py-2.5 text-papel"
            title="Todos los pagos del evento, listos para Excel o Google Sheets"
          >
            Descargar pagos (CSV)
          </a>
          <button onClick={() => post({ action: "cascade" }, "Revisamos la fila: si había lugar libre, ya pasó al siguiente.")} className="btn btn--outline px-4 py-2.5 text-papel" title="Si quedó un lugar libre, lo pasa al siguiente de la fila">
            Mover la fila
          </button>
          {abierto ? (
            confirmClose ? (
              <span role="group" aria-label="Confirmar cierre" className="rise flex items-center gap-1.5 rounded-full grad-papel py-1.5 pl-5 pr-1.5 text-indigo shadow-[0_8px_24px_rgba(28,28,26,0.18)]">
                <span className="mr-1.5 text-sm">¿Cerrar? Nadie más podrá inscribirse.</span>
                <button onClick={() => { post({ action: "close" }, "Inscripciones cerradas."); setConfirmClose(false); }} className="btn btn--primary btn--compact px-4 py-1.5 text-sm">
                  Sí, cerrar
                </button>
                <button onClick={() => setConfirmClose(false)} className="btn rounded-full px-4 py-1.5 text-sm font-semibold text-indigo hover:bg-indigo/10">
                  Cancelar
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
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl grad-indigo-soft px-4 py-3">
          <span className="mr-1 text-papel/80">Enlace de inscripción:</span>
          <span className="mr-2 truncate font-semibold">{origin}/e/{id}</span>
          <CopyButton text={`${origin}/e/${id}`} className="text-papel" />
          <ShareWhatsApp url={`${origin}/e/${id}`} eventName={event.name} />
        </div>
      )}
      {orgLink && (
        <details className="mt-2 rounded-2xl border border-papel/15 px-4 py-3 text-sm">
          <summary className="cursor-pointer text-papel/80">Tu enlace de organizador (abre este panel en otro dispositivo)</summary>
          <p className="mt-2 text-papel/65">Quien tenga este enlace puede cerrar inscripciones y ver los pagos. No lo compartas con asistentes.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="max-w-full truncate font-mono text-xs text-papel/80">{orgLink}</span>
            <CopyButton text={orgLink} className="text-papel" />
          </div>
        </details>
      )}

      {msg && (
        <p role="status" className={`rise mt-5 rounded-2xl px-5 py-3 font-semibold ${msg.tone === "ok" ? "grad-nopal text-papel" : "grad-naranja text-tinta"}`}>
          {msg.text}
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Kpi label="Confirmados" value={`${snap.stats.confirmed}/${event.capacity}`} />
        <Kpi label="Cobrado con CoDi" value={mxn(snap.stats.revenue)} />
        <Kpi label="Recuperado por la fila" value={mxn(snap.stats.recovered)} accent />
        <Kpi label="Lugares liberados" value={String(snap.stats.released)} />
        <Kpi label="Confirmación promedio" value={avgS != null ? `${avgS} s` : "—"} />
      </div>

      {snap.refunds.some((r) => r.state !== "devuelto") && (
        <section className="rise mt-8 rounded-[24px] grad-papel p-5 text-tinta">
          <h2 className="cond text-3xl">Reembolsos por hacer</h2>
          <p className="text-tinta/75">Personas que pagaron y cedieron su lugar. Devuélveles por SPEI y márcalo aquí; ellas lo ven en su boleto.</p>
          <ul className="mt-3 divide-y divide-tinta/10">
            {snap.refunds
              .filter((r) => r.state !== "devuelto")
              .map((r) => (
                <li key={r.holdId} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <span>
                    <b>{r.name}</b> <span className="text-tinta/60">··{r.phoneTail}</span> · {mxn(r.amount)} · apartado #{r.holdId}
                    <span className={`ml-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.state === "por_devolver" ? "bg-naranja text-papel" : "bg-lila text-indigo"}`}>
                      {r.state === "por_devolver" ? "Su lugar ya se pagó: devuelve" : "Esperando que alguien pague su lugar"}
                    </span>
                  </span>
                  <button onClick={() => post({ action: "refunded", holdId: r.holdId }, `Devolución a ${r.name} registrada.`)} className="btn btn--dark px-4 py-2 text-sm">
                    Marcar como devuelto
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {snap.orphanPayments.length > 0 && (
        <section className="rise mt-8 rounded-[24px] grad-naranja p-5 text-tinta">
          <h2 className="cond text-3xl">Pagos por devolver ({snap.orphanPayments.length})</h2>
          <p className="text-tinta/80">Llegaron cuando ya no había lugar. Devuélvelos por SPEI con estos datos.</p>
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
        className="mt-8 rounded-[24px] grad-indigo-soft p-5"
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
              <thead className="grad-indigo-deep text-papel/75">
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
                      {h.confirmMs != null && <span className="ml-1 text-lila">· {Math.max(1, Math.round(h.confirmMs / 1000))} s</span>}
                    </td>
                    {snap.mock && (
                      <td className="p-3">
                        {h.source !== "manual" && (h.status === "pendiente" || h.status === "expirado") && (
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
          <h2 className="font-semibold">Fila de espera</h2>
          <ol className="mt-3 space-y-2">
            {snap.waitlist.length === 0 && <li className="text-papel/55">Nadie esperando</li>}
            {snap.waitlist.map((w) => (
              <li key={w.id} className="rounded-lg grad-indigo-deep px-3 py-2">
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

function Kpi({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`lift-card rounded-2xl p-4 ${accent ? "grad-amarillo text-indigo" : "grad-indigo-deep"}`}>
      <div className={`cond text-4xl tabular-nums ${accent ? "" : "text-lila"}`}>{value}</div>
      <div className={`text-sm ${accent ? "text-indigo/80" : "text-papel/75"}`}>{label}</div>
    </div>
  );
}

/** Sin token: el panel no muestra nada privado. */
function Candado({ id, name, hadKey, onKey }: { id: string; name: string; hadKey: boolean; onKey: (k: string) => void }) {
  const [raw, setRaw] = useState("");
  const [touched, setTouched] = useState(false);
  const parsed = parseOrgInput(raw);
  return (
    <main className="relative isolate min-h-dvh overflow-hidden">
      <CascadaFondo tone="oscuro" />
      <div className="relative border-b border-papel/10 px-5 py-3 lg:px-10">
        <TopNav eventId={id} current="panel" />
      </div>
      <div className="relative mx-auto w-full max-w-lg px-5 py-14">
        <form
          noValidate
          className="rise rounded-[28px] grad-indigo-soft p-6"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (parsed) onKey(parsed);
          }}
        >
          <h1 className="cond text-4xl">Panel de organizador</h1>
          <p className="mt-2 text-papel/75">
            {hadKey ? "Ese enlace no corresponde a " : "Para ver pagos y controlar "}
            <b>{name}</b>
            {hadKey ? ". Pega el enlace correcto." : ", pega el enlace de organizador que recibiste al crear el evento."}
          </p>
          <div className="mt-4">
            <Field label="Enlace de organizador" dark error={parsed ? null : "Pega el enlace completo (termina en ?k=…)"} showError={touched && raw.length > 0}>
              {(p) => <input {...p} className="field" placeholder="https://…/panel/…?k=…" value={raw} onChange={(e) => setRaw(e.target.value)} onBlur={() => setTouched(true)} />}
            </Field>
          </div>
          <button disabled={!parsed} className="btn btn--primary mt-4 w-full px-5 py-3">
            Abrir panel
          </button>
          <p className="mt-4 text-sm text-papel/60">¿Eres asistente? Tu boleto está en el enlace que te llegó al inscribirte.</p>
        </form>
      </div>
    </main>
  );
}
