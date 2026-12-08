"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useEffect, useState, useRef } from "react";
import { useEventStream } from "@/lib/useEventStream";
import { clock, mxn } from "@/lib/format";
import { loadOrgKey, panelUrl, parseOrgInput, saveOrgKey } from "@/lib/organizador";
import { personName } from "@/lib/validate";
import { CopyButton, EstadoBadge, EstadoInscripciones, Field, ShareWhatsApp, TopNav, NoEncontrado } from "@/components/ui";
import { IcAviso, IcCheck, IcDescarga, IcDevolver, IcFila, IcLlave } from "@/components/Iconos";

const sourceLabel: Record<string, string> = { directo: "Directo", cascada: "Desde la fila", manual: "Pagó antes" };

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
  // No conectar hasta saber si hay llave: evita una conexión pública de más.
  const { snap, now, notFound } = useEventStream(key === undefined ? "" : id, key);
  const msgTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(msgTimer.current), []);
  const [manual, setManual] = useState("");
  const [manualTouched, setManualTouched] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (notFound) return <NoEncontrado titulo="Este evento no existe" detalle="Revisa el enlace del panel." />;
  if (key === undefined || !snap) return <div className="grid min-h-dvh place-items-center text-papel/75">Cargando…</div>;
  if (!snap.admin) return <Candado id={id} name={snap.event.name} hadKey={!!key} onKey={(k) => { saveOrgKey(id, k); setKey(k); }} />;
  const { event } = snap;
  const orgLink = origin && key ? panelUrl(origin, id, key) : "";
  const pendingRefunds = snap.refunds.filter((r) => r.state !== "devuelto");
  const avgS = snap.stats.avgConfirmMs != null ? Math.max(1, Math.round(snap.stats.avgConfirmMs / 1000)) : null;

  const post = async (body: object, okText?: string) => {
    const show = (m: { tone: "ok" | "error"; text: string }) => {
      setMsg(m);
      clearTimeout(msgTimer.current);
      msgTimer.current = setTimeout(() => setMsg(null), 3500);
    };
    try {
      const r = await fetch(`/api/events/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(key ? { "x-aparta-key": key } : {}) },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) show({ tone: "error", text: j.message ?? "No se pudo completar." });
      else if (okText) show({ tone: "ok", text: okText });
      return r.ok;
    } catch {
      show({ tone: "error", text: "No se pudo conectar. Intenta de nuevo." });
      return false;
    }
  };
  const manualError = personName(manual);
  const abierto = event.status === "abierto";
  const simulate = (holdId: number) =>
    fetch(`/api/dev/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdId }) })
      .then((r) => {
        if (!r.ok) throw new Error();
      })
      .catch(() => setMsg({ tone: "error", text: "No se pudo simular el pago. Revisa que el servidor siga encendido." }));

  return (
    <main className="relative isolate min-h-dvh overflow-hidden">
      <CascadaFondo tone="oscuro" quieto />
      <div className="relative border-b border-papel/10 px-5 py-3 lg:px-10">
        <TopNav eventId={id} current="panel" />
      </div>
      <div className="relative mx-auto max-w-6xl px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <EstadoInscripciones abierto={abierto} />
          <h1 className="cond mt-3 text-5xl lg:text-6xl">{event.name}</h1>
          <p className="mt-1.5 text-lg text-papel/75">{event.description}</p>
          <p className="mt-0.5 text-papel/60">
            {mxn(event.price)} por lugar, {event.holdSeconds} s para pagar
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/events/${id}/pagos.csv${key ? `?k=${encodeURIComponent(key)}` : ""}`}
            download
            className="btn btn--quiet px-4 py-2.5 text-sm"
            title="Todos los pagos del evento, listos para Excel o Google Sheets"
          >
            <IcDescarga size={17} /> Pagos (CSV)
          </a>
          <button onClick={() => post({ action: "cascade" }, "Revisamos la fila: si había lugar libre, ya pasó al siguiente.")} className="btn btn--quiet px-4 py-2.5 text-sm" title="Si quedó un lugar libre, lo pasa al siguiente de la fila">
            <IcFila size={17} /> Mover la fila
          </button>
          {abierto ? (
            confirmClose ? (
              <span role="group" aria-label="Confirmar cierre" className="rise flex items-center gap-1.5 rounded-full grad-papel py-1.5 pl-5 pr-1.5 text-indigo shadow-[0_8px_24px_rgba(28,28,26,0.18)]">
                <span className="mr-1.5 text-sm">¿Cerrar? Nadie más podrá inscribirse.</span>
                <button onClick={() => { post({ action: "close" }, "Inscripciones cerradas."); setConfirmClose(false); }} className="btn btn--primary px-4 py-1.5 text-sm">
                  Sí, cerrar
                </button>
                <button onClick={() => setConfirmClose(false)} className="btn rounded-full px-4 py-1.5 text-sm font-semibold text-indigo hover:bg-indigo/10">
                  Cancelar
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirmClose(true)} className="btn btn--primary px-5 py-2.5 text-sm">
                Cerrar inscripciones
              </button>
            )
          ) : (
            <button onClick={() => post({ action: "open" }, "Inscripciones abiertas de nuevo.")} className="btn btn--primary px-5 py-2.5 text-sm">
              Reabrir inscripciones
            </button>
          )}
        </div>
      </div>

      {origin && (
        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl grad-indigo-soft px-4 py-3">
          <span className="text-sm text-papel/70">Inscripción</span>
          <span className="mr-2 min-w-0 flex-1 truncate font-semibold">{origin}/e/{id}</span>
          <CopyButton text={`${origin}/e/${id}`} className="text-papel" />
          <ShareWhatsApp url={`${origin}/e/${id}`} eventName={event.name} />
        </div>
      )}
      {orgLink && (
        <details className="group mt-2 rounded-2xl px-4 py-2.5 text-sm open:bg-papel/5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-papel/70 hover:text-papel">
            <IcLlave size={16} /> Enlace de organizador para abrir este panel en otro dispositivo
          </summary>
          <div className="mt-2 flex flex-wrap items-center gap-3 pl-6">
            <span className="text-papel/60">Con él se cierran inscripciones y se ven pagos. No lo compartas con asistentes.</span>
            <CopyButton text={orgLink} label="Copiar enlace de organizador" className="text-papel" />
          </div>
        </details>
      )}

      {msg && (
        <p
          role="status"
          className={`rise fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 font-semibold shadow-[0_12px_30px_rgba(0,0,0,0.3)] ${
            msg.tone === "ok" ? "bg-papel text-indigo" : "bg-naranja text-papel"
          }`}
        >
          {msg.tone === "ok" ? <IcCheck size={18} /> : <IcAviso size={18} />}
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

      {(pendingRefunds.length > 0 || snap.orphanPayments.length > 0) && (
        <section className="rise mt-8 rounded-[24px] grad-papel p-5 text-tinta lg:p-6" aria-labelledby="devolver">
          <div className="flex flex-wrap items-center gap-3">
            <IcDevolver size={22} className="text-indigo" />
            <h2 id="devolver" className="cond text-3xl text-indigo">
              Por devolver
            </h2>
            <span className="estado estado--accion">{pendingRefunds.length + snap.orphanPayments.length}</span>
          </div>
          <p className="mt-1 text-tinta-soft">Devuelve por SPEI y márcalo aquí. Quien cedió su lugar lo ve en su boleto.</p>
          <ul className="mt-3 divide-y divide-tinta/10">
            {pendingRefunds.map((r) => (
              <li key={r.holdId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {r.name} <span className="font-normal text-tinta-soft">termina en {r.phoneTail}</span>
                  </p>
                  <p className="text-sm text-tinta-soft">
                    {mxn(r.amount)}, apartado #{r.holdId}, cedió su lugar
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {r.state === "por_devolver" ? (
                    <span className="estado estado--claro estado--accion">
                      <IcAviso size={14} /> Su lugar ya se pagó
                    </span>
                  ) : (
                    <span className="estado estado--claro estado--espera">Esperando que alguien pague su lugar</span>
                  )}
                  <button onClick={() => post({ action: "refunded", holdId: r.holdId }, `Devolución a ${r.name} registrada.`)} className="btn btn--dark px-4 py-2 text-sm">
                    Marcar como devuelto
                  </button>
                </div>
              </li>
            ))}
            {snap.orphanPayments.map((p) => (
              <li key={p.transaction_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">Pago sin lugar disponible</p>
                  <p className="text-sm text-tinta-soft tabular-nums">
                    {mxn(p.amount)}, apartado #{p.hold_id ?? "—"}, {new Date(p.received_at).toLocaleTimeString("es-MX")}
                  </p>
                  <p className="truncate text-xs text-tinta-soft">Transacción {p.transaction_id}</p>
                </div>
                <span className="estado estado--claro estado--accion">
                  <IcAviso size={14} /> Llegó cuando ya no había lugar
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="apartados" className="min-w-0">
          <div className="flex items-baseline justify-between">
            <h2 id="apartados" className="cond text-3xl">
              Apartados
            </h2>
            <span className="text-sm text-papel/60">{snap.holds.length} en total</span>
          </div>
          <div className="mt-3 overflow-x-auto rounded-2xl bg-indigo-deep/60 ring-1 ring-papel/10">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="text-xs font-semibold text-papel/60">
                <tr className="border-b border-papel/10">
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Persona</th>
                  <th className="px-4 py-3 font-semibold">Origen</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold">Tiempo</th>
                  {snap.mock && <th className="px-4 py-3 font-semibold">Prueba</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-papel/8">
                {snap.holds.length === 0 && (
                  <tr>
                    <td colSpan={snap.mock ? 6 : 5} className="px-4 py-8 text-center text-papel/60">
                      Aún nadie aparta. Comparte el enlace de inscripción o proyecta la pantalla.
                    </td>
                  </tr>
                )}
                {[...snap.holds].reverse().map((h) => (
                  <tr key={h.id} className="transition-colors hover:bg-papel/[0.04]">
                    <td className="px-4 py-3 tabular-nums text-papel/55">{h.id}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium">{h.name}</span>
                      {h.phoneTail && <span className="ml-1.5 text-papel/50 tabular-nums">{h.phoneTail}</span>}
                    </td>
                    <td className="px-4 py-3 text-papel/70">{sourceLabel[h.source]}</td>
                    <td className="px-4 py-3">
                      <EstadoBadge status={h.status} extra={h.late ? "tardío" : undefined} />
                      {h.pushError && h.status === "pendiente" && <p className="mt-1 text-xs text-[#ff9b85]">No llegó al celular; puede pagar con QR</p>}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-papel/70">
                      {h.paidAt ? new Date(h.paidAt).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }) : h.status === "pendiente" ? clock(h.expiresAt - now) : "—"}
                      {h.confirmMs != null && <span className="ml-1.5 text-lila">en {Math.max(1, Math.round(h.confirmMs / 1000))} s</span>}
                    </td>
                    {snap.mock && (
                      <td className="px-4 py-3">
                        {h.source !== "manual" && (h.status === "pendiente" || h.status === "expirado") && (
                          <button onClick={() => simulate(h.id)} className="btn btn--quiet px-3 py-1 text-xs">
                            Simular pago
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
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="fila">
            <div className="flex items-baseline justify-between">
              <h2 id="fila" className="cond text-3xl">
                Fila de espera
              </h2>
              <span className="text-sm text-papel/60">{snap.waitlist.length}</span>
            </div>
            <ol className="mt-3 space-y-2">
              {snap.waitlist.length === 0 && <li className="rounded-2xl border border-dashed border-papel/20 px-4 py-4 text-sm text-papel/60">Nadie esperando por ahora.</li>}
              {snap.waitlist.map((w) => (
                <li key={w.id} className="flex items-center gap-3 rounded-xl bg-indigo-deep/60 px-4 py-2.5 ring-1 ring-papel/10">
                  <span className="cond w-6 text-2xl text-lila tabular-nums">{w.position}</span>
                  {w.name}
                </li>
              ))}
            </ol>
          </section>

          <form
            className="rounded-[24px] bg-indigo-deep/60 p-5 ring-1 ring-papel/10"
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
            <h2 className="font-semibold">Agregar a alguien que ya pagó</h2>
            <p className="mb-3 mt-0.5 text-sm text-papel/65">En efectivo o por transferencia. Ocupa un lugar, pero no cuenta como ingreso CoDi.</p>
            <Field label="Nombre" dark error={manualError} showError={manualTouched && manual.length > 0}>
              {(p) => <input {...p} className="field" placeholder="Ej. Lucía Hernández" value={manual} onChange={(e) => setManual(e.target.value)} onBlur={() => setManualTouched(true)} />}
            </Field>
            <button disabled={!!manualError || snap.free === 0} className="btn mt-1 w-full bg-papel px-5 py-3 text-indigo hover:bg-amarillo disabled:bg-papel/20 disabled:text-papel/50">
              {snap.free === 0 ? "Cupo lleno" : "Agregar como confirmado"}
            </button>
          </form>
        </div>
      </div>
      </div>
    </main>
  );
}

function Kpi({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${accent ? "grad-amarillo text-indigo" : "bg-indigo-deep/60 ring-1 ring-papel/10"}`}>
      <div className={`cond text-4xl tabular-nums ${accent ? "" : "text-papel"}`}>{value}</div>
      <div className={`mt-1 text-sm ${accent ? "text-indigo/75" : "text-papel/65"}`}>{label}</div>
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
      <CascadaFondo tone="oscuro" quieto />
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
