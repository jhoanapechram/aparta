"use client";
import { use, useEffect, useState, useRef } from "react";
import { useEventStream } from "@/lib/useEventStream";
import { clock, mxn } from "@/lib/format";
import { loadOrgKey, panelUrl, parseOrgInput, saveOrgKey } from "@/lib/organizador";
import { personName } from "@/lib/validate";
import { activarSonido, sonidoAbrir, sonidoCerrar } from "@/lib/sonido";
import { CopyButton, EstadoBadge, EstadoInscripciones, Field, ShareWhatsApp, TopNav, NoEncontrado } from "@/components/ui";
import { IcAviso, IcCheck, IcDescarga, IcDevolver, IcFila, IcLlave } from "@/components/Iconos";
import CupoBoletos from "@/components/panel/CupoBoletos";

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
  if (notFound) return <NoEncontrado claro titulo="Este evento no existe" detalle="Revisa el enlace del panel." />;
  if (key === undefined || !snap) return <div className="grid min-h-dvh place-items-center fondo-claro text-tinta-soft">Cargando el panel…</div>;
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
      show({ tone: "error", text: "No se pudo conectar. Revisa tu internet e intenta de nuevo." });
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

  const pagando = snap.seats.filter((x) => x.state === "pendiente").length;
  const porDevolver = pendingRefunds.length + snap.orphanPayments.length;

  return (
    <main className="min-h-dvh fondo-claro text-tinta">
      <header className="border-b border-indigo/10 py-3">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <TopNav eventId={id} current="panel" tono="claro" />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 pb-24 pt-10 lg:px-10 lg:pt-12">
        {/* Estado y acciones: lo primero que se lee. */}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            <h1 className="cond text-[40px] text-indigo lg:text-[56px]">{event.name}</h1>
            <p className="mt-2 text-[17px] text-tinta-soft">
              {event.description ? `${event.description.replace(/[.\s]+$/, "")}. ` : ""}
              {mxn(event.price)} por lugar, {minutos(event.holdSeconds)} para pagar.
            </p>
            {event.details && <p className="mt-1 text-[15px] text-tinta-soft">{event.details}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <EstadoInscripciones abierto={abierto} tono="claro" className="mr-2" />
            {abierto ? (
              confirmClose ? (
                <span role="group" aria-label="Confirmar cierre" className="rise flex flex-wrap items-center gap-1.5 rounded-full bg-papel py-1.5 pl-5 pr-1.5 text-indigo shadow-tarjeta">
                  <span className="mr-1.5 text-sm">¿Cerrar? Nadie más podrá inscribirse.</span>
                  <button onClick={() => {
                    activarSonido(); // dentro del clic, para que el navegador permita el sonido
                    post({ action: "close" }, "Inscripciones cerradas.").then((ok) => ok && sonidoCerrar());
                    setConfirmClose(false);
                  }} className="btn btn--primary px-4 py-2 text-sm">
                    Sí, cerrar
                  </button>
                  <button onClick={() => setConfirmClose(false)} className="btn btn--ghost px-4 py-2 text-sm text-indigo">
                    Cancelar
                  </button>
                </span>
              ) : (
                <button onClick={() => setConfirmClose(true)} className="btn btn--primary px-5 py-2.5 text-sm">
                  Cerrar inscripciones
                </button>
              )
            ) : (
              <button onClick={() => {
                activarSonido();
                post({ action: "open" }, "Inscripciones abiertas de nuevo.").then((ok) => ok && sonidoAbrir());
              }} className="btn btn--primary px-5 py-2.5 text-sm">
                Reabrir inscripciones
              </button>
            )}
          </div>
        </div>

        {/* El cupo: boletos pequeños y tres cifras en línea. */}
        <section aria-labelledby="cupo" className="mt-8 rounded-[20px] bg-papel p-5 shadow-tarjeta sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <h2 id="cupo" className="cond text-[28px] text-indigo tabular-nums lg:text-[36px]">
                {snap.stats.confirmed} de {event.capacity} lugares pagados
              </h2>
              <p className="mt-1.5 text-[15px] text-tinta-soft">
                {pagando === 1 ? "1 pagando" : `${pagando} pagando`}, {snap.free === 1 ? "1 libre" : `${snap.free} libres`}
                {snap.waitlist.length > 0 && `, ${snap.waitlist.length === 1 ? "1 persona" : `${snap.waitlist.length} personas`} en la fila`}.
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-3">
              <Cifra label="Cobrado con CoDi" value={mxn(snap.stats.revenue)} />
              <Cifra label="Recuperado por la fila" value={mxn(snap.stats.recovered)} detalle={snap.stats.released ? `${snap.stats.released} ${snap.stats.released === 1 ? "lugar liberado" : "lugares liberados"}` : undefined} />
              <Cifra label="Confirmación promedio" value={avgS != null ? `${avgS} s` : "Sin pagos aún"} />
            </dl>
          </div>
          <div className="perf my-5" />
          <CupoBoletos seats={snap.seats} now={now} />
        </section>

        {porDevolver > 0 && (
          <section className="rise mt-6 rounded-[20px] bg-papel p-5 shadow-tarjeta sm:p-6" aria-labelledby="devolver">
            <div className="flex flex-wrap items-center gap-3">
              <IcDevolver size={22} className="text-naranja-deep" />
              <h2 id="devolver" className="cond text-[28px] text-indigo">
                Por devolver
              </h2>
              <span className="estado estado--accion tabular-nums" style={{ color: "var(--color-tinta)" }}>{porDevolver}</span>
            </div>
            <p className="mt-1 text-[15px] text-tinta-soft">Devuelve por SPEI y márcalo aquí.</p>
            <ul className="mt-3 divide-y divide-tinta/10">
              {pendingRefunds.map((r) => (
                <li key={r.holdId} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {r.name} <span className="font-normal text-tinta-soft tabular-nums">termina en {r.phoneTail}</span>
                    </p>
                    <p className="text-sm text-tinta-soft tabular-nums">
                      {mxn(r.amount)}, apartado #{r.holdId}, cedió su lugar
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {r.state === "por_devolver" ? (
                      <span className="estado estado--claro estado--accion" style={{ color: "var(--color-tinta)" }}>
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
                <li key={p.transaction_id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <p className="font-semibold">Pago sin lugar disponible</p>
                    <p className="text-sm text-tinta-soft tabular-nums">
                      {mxn(p.amount)}, apartado #{p.hold_id ?? "—"}, {new Date(p.received_at).toLocaleTimeString("es-MX")}
                    </p>
                    <p className="truncate text-xs text-tinta-soft">Transacción {p.transaction_id}</p>
                  </div>
                  <span className="estado estado--claro estado--accion" style={{ color: "var(--color-tinta)" }}>
                    <IcAviso size={14} /> Llegó cuando ya no había lugar
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Compartir: enlace de inscripción y enlace privado del organizador. */}
        {origin && (
          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] bg-papel/60 px-5 py-3.5">
            <span className="text-sm text-tinta-soft">Inscripción</span>
            <span className="min-w-0 flex-1 truncate font-semibold text-indigo">{origin}/e/{id}</span>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={`${origin}/e/${id}`} className="text-indigo" />
              <ShareWhatsApp url={`${origin}/e/${id}`} eventName={event.name} />
            </div>
          </div>
        )}
        {orgLink && (
          <details className="group mt-2 rounded-[20px] px-5 py-2.5 text-sm open:bg-papel/60">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-tinta-soft hover:text-indigo">
              <IcLlave size={16} /> Enlace de organizador para abrir este panel en otro dispositivo
            </summary>
            <div className="mt-2 flex flex-wrap items-center gap-3 pl-6">
              <span className="text-tinta-soft">Con él se cierran inscripciones y se ven pagos. No lo compartas con asistentes.</span>
              <CopyButton text={orgLink} label="Copiar enlace de organizador" className="text-indigo" />
            </div>
          </details>
        )}

        {msg && (
          <p
            role="status"
            className={`rise fixed bottom-6 left-1/2 z-50 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 font-semibold shadow-flotante ${
              msg.tone === "ok" ? "bg-indigo text-papel" : "bg-naranja text-tinta"
            }`}
          >
            {msg.tone === "ok" ? <IcCheck size={18} /> : <IcAviso size={18} />}
            {msg.text}
          </p>
        )}

        <div className="mt-12 grid gap-10 xl:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)] xl:gap-8">
          <section aria-labelledby="apartados" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h2 id="apartados" className="cond text-[28px] text-indigo">
                  Apartados
                </h2>
                <span className="text-sm text-tinta-soft tabular-nums">{snap.holds.length} en total</span>
              </div>
              <div className="flex flex-wrap gap-1">
                <button onClick={() => post({ action: "cascade" }, "Revisamos la fila: si había lugar libre, ya pasó al siguiente.")} className="btn btn--ghost px-3.5 py-2 text-sm text-indigo" title="Si quedó un lugar libre, lo pasa al siguiente de la fila">
                  <IcFila size={17} /> Mover la fila
                </button>
                <a
                  href={`/api/events/${id}/pagos.csv${key ? `?k=${encodeURIComponent(key)}` : ""}`}
                  download
                  className="btn btn--ghost px-3.5 py-2 text-sm text-indigo"
                  title="Todos los pagos del evento, listos para Excel o Google Sheets"
                >
                  <IcDescarga size={17} /> Descargar pagos (CSV)
                </a>
              </div>
            </div>
            <div className="mt-3 overflow-x-auto rounded-[20px] bg-papel shadow-tarjeta">
              <table className="w-full whitespace-nowrap text-left text-[15px]">
                <thead className="text-[13px] text-tinta-soft">
                  <tr className="border-b border-tinta/10">
                    <th className="py-3 pl-5 pr-3 font-semibold max-sm:hidden">#</th>
                    <th className="px-3 py-3 font-semibold max-sm:pl-4">Persona</th>
                    <th className="px-3 py-3 font-semibold max-sm:hidden">Origen</th>
                    <th className="px-3 py-3 font-semibold">Estado</th>
                    <th className="px-3 py-3 font-semibold max-sm:hidden">Tiempo</th>
                    {snap.mock && <th className="py-3 pl-3 pr-5 font-semibold">Prueba</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-tinta/[0.07]">
                  {snap.holds.length === 0 && (
                    <tr>
                      <td colSpan={snap.mock ? 6 : 5} className="px-5 py-10 text-center text-tinta-soft">
                        Aún nadie aparta. Comparte el enlace de inscripción o proyecta la pantalla.
                      </td>
                    </tr>
                  )}
                  {[...snap.holds].reverse().map((h) => (
                    <tr key={h.id} className="align-top transition-colors hover:bg-amarillo/50">
                      <td className="py-3.5 pl-5 pr-3 tabular-nums text-tinta-soft max-sm:hidden">{h.id}</td>
                      <td className="px-3 py-3.5 max-sm:whitespace-normal max-sm:pl-4">
                        <span className="font-semibold">{h.name}</span>
                        {h.phoneTail && <span className="ml-2 text-tinta-soft tabular-nums">{h.phoneTail}</span>}
                      </td>
                      <td className="px-3 py-3.5 text-tinta-soft max-sm:hidden">{sourceLabel[h.source]}</td>
                      <td className="px-3 py-3">
                        <EstadoBadge status={h.status} claro extra={h.late ? "tardío" : undefined} />
                        {/* En celular el tiempo va bajo el estado (la columna Tiempo se oculta). */}
                        {h.status === "pendiente" && (
                          <span className="mt-1 block font-semibold tabular-nums text-indigo sm:hidden">{clock(h.expiresAt - now)}</span>
                        )}
                        {h.pushError && h.status === "pendiente" && (
                          <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-error">
                            <IcAviso size={14} /> El cobro no llegó a su celular. Puede pagar con QR o enlace.
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3.5 tabular-nums max-sm:hidden">
                        {h.paidAt ? (
                          new Date(h.paidAt).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })
                        ) : h.status === "pendiente" ? (
                          <span className="font-semibold text-indigo">{clock(h.expiresAt - now)}</span>
                        ) : (
                          <span className="text-tinta-soft">—</span>
                        )}
                        {h.confirmMs != null && <span className="ml-2 text-tinta-soft">en {Math.max(1, Math.round(h.confirmMs / 1000))} s</span>}
                      </td>
                      {snap.mock && (
                        <td className="py-2.5 pl-3 pr-5 max-sm:pr-4">
                          {h.source !== "manual" && (h.status === "pendiente" || h.status === "expirado") && (
                            <button onClick={() => simulate(h.id)} className="btn btn--outline px-3 py-1 text-[13px] text-indigo max-sm:px-2.5">
                              Simular<span className="max-sm:hidden"> pago</span>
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

          <div className="grid min-w-0 content-start gap-10 md:grid-cols-2 md:items-start xl:grid-cols-1">
            <section aria-labelledby="fila">
              <div className="flex items-baseline gap-3">
                <h2 id="fila" className="cond text-[28px] text-indigo">
                  Fila de espera
                </h2>
                <span className="text-sm text-tinta-soft tabular-nums">{snap.waitlist.length === 1 ? "1 persona" : `${snap.waitlist.length} personas`}</span>
              </div>
              <ol className="mt-3 space-y-2">
                {snap.waitlist.length === 0 && (
                  <li className="rounded-[16px] border-[1.5px] border-dashed border-indigo/25 px-4 py-4 text-[15px] text-tinta-soft">Nadie en la fila.</li>
                )}
                {snap.waitlist.map((w) => (
                  <li key={w.id} className="flex items-center gap-3 rounded-[16px] bg-lila-soft px-4 py-3 text-indigo-deep">
                    <span className="cond w-6 text-2xl tabular-nums text-indigo">{w.position}</span>
                    <span className="min-w-0 truncate font-semibold">{w.name}</span>
                    {w.position === 1 && <span className="ml-auto shrink-0 text-[13px] text-indigo">Sigue</span>}
                  </li>
                ))}
              </ol>
            </section>

            <form
              className="rounded-[20px] bg-papel p-5 shadow-tarjeta"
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
              <h2 className="text-balance text-[20px] font-semibold text-indigo">Agregar a alguien que ya pagó</h2>
              <p className="mb-4 mt-1 text-[15px] text-tinta-soft">Pagó en efectivo o transferencia.</p>
              <Field label="Nombre" error={manualError} showError={manualTouched && manual.length > 0}>
                {(p) => <input {...p} className="field" placeholder="Ej. Lucía Hernández" value={manual} onChange={(e) => setManual(e.target.value)} onBlur={() => setManualTouched(true)} />}
              </Field>
              <button disabled={!!manualError || snap.free === 0} className={`btn mt-1 w-full px-5 py-3 ${manualError || snap.free === 0 ? "bg-lila-soft text-indigo/70" : "btn--dark"}`}>
                {snap.free === 0 ? "Cupo lleno" : "Agregar como confirmado"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}

/** Tiempo para pagar en minutos; segundos solo si es menos de un minuto. */
function minutos(s: number) {
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

function Cifra({ label, value, detalle }: { label: string; value: string; detalle?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-tinta-soft">{label}</dt>
      <dd className="cond mt-1 text-[28px] text-indigo tabular-nums">{value}</dd>
      {detalle && <dd className="mt-0.5 text-[13px] text-tinta-soft">{detalle}</dd>}
    </div>
  );
}

/** Sin token: el panel no muestra nada privado. */
function Candado({ id, name, hadKey, onKey }: { id: string; name: string; hadKey: boolean; onKey: (k: string) => void }) {
  const [raw, setRaw] = useState("");
  const [touched, setTouched] = useState(false);
  const parsed = parseOrgInput(raw);
  return (
    <main className="min-h-dvh fondo-claro text-tinta">
      <header className="border-b border-indigo/10 py-3">
        <div className="mx-auto max-w-6xl px-5 lg:px-10">
          <TopNav eventId={id} current="panel" tono="claro" />
        </div>
      </header>
      <div className="mx-auto w-full max-w-lg px-5 py-16 lg:py-24">
        <form
          noValidate
          className="rise rounded-[20px] bg-papel p-6 shadow-tarjeta sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (parsed) onKey(parsed);
          }}
        >
          <IcLlave size={28} className="text-indigo" />
          <h1 className="cond mt-4 text-[40px] text-indigo">Panel de organizador</h1>
          <p className="mt-2 text-[17px] text-tinta-soft">
            {hadKey ? "Ese enlace no corresponde a " : "Para ver pagos y controlar "}
            <b className="font-semibold text-tinta">{name}</b>
            {hadKey ? ". Pega el enlace correcto." : ", pega el enlace de organizador que recibiste al crear el evento."}
          </p>
          <div className="mt-4">
            <Field label="Enlace de organizador" error={parsed ? null : "Pega el enlace completo (termina en ?k=…)"} showError={touched && raw.length > 0}>
              {(p) => <input {...p} className="field" placeholder="https://…/panel/…?k=…" value={raw} onChange={(e) => setRaw(e.target.value)} onBlur={() => setTouched(true)} />}
            </Field>
          </div>
          <button disabled={!parsed} className={`btn mt-2 w-full px-5 py-3 ${parsed ? "btn--dark" : "bg-lila-soft text-indigo/70"}`}>
            Abrir panel
          </button>
          <p className="mt-5 text-[15px] text-tinta-soft">¿Eres asistente? Tu boleto está en el enlace que te llegó al inscribirte.</p>
        </form>
      </div>
    </main>
  );
}
