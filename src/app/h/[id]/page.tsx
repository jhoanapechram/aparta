"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import type { HoldView } from "@/lib/aparta";
import { clock, mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";
import { IcAviso, IcCheck, IcDevolver, IcRayo } from "@/components/Iconos";
import { BoletoSolido } from "@/components/boleto/Boleto";
import { NoEncontrado } from "@/components/ui";
import { fetchWithToken, tokenFor } from "@/lib/acceso";

// Tu boleto: cobro CoDi, cuenta regresiva y el sello de pagado.
export default function Boleto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [hold, setHold] = useState<HoldView | null>(null);
  const [missing, setMissing] = useState(false);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => setToken(tokenFor("h", id)), [id]);
  // Las recargas que fallan conservan el último boleto: un error pasajero no debe congelar la pantalla.
  const load = useCallback(async () => {
    if (token === undefined) return;
    const r = await fetchWithToken<HoldView>(`/api/holds/${id}`, token);
    if (r.ok) setHold(r.data);
    else if (r.missing) setMissing(true);
  }, [id, token]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (hold || missing || token === undefined) return;
    const t = setInterval(load, 3000); // primera carga falló por red: reintentar
    return () => clearInterval(t);
  }, [hold, missing, token, load]);
  if (missing && !hold)
    return <NoEncontrado claro titulo="No encontramos tu boleto" detalle="Abre el enlace completo que recibiste al inscribirte, en el mismo celular." />;
  if (!hold) return <div className="grid min-h-dvh place-items-center fondo-claro text-tinta-soft">Cargando tu boleto…</div>;
  return <Live hold={hold} reload={load} token={token ?? null} />;
}

function Live({ hold, reload, token }: { hold: HoldView; reload: () => void; token: string | null }) {
  const { snap, now } = useEventStream(hold.eventId);
  const [showQr, setShowQr] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actError, setActError] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const wasPending = useRef(hold.status === "pendiente");
  // Solo presentación: si la página se abrió por pagar, el sello cae al confirmarse (una vez).
  const [eraPendiente] = useState(hold.status === "pendiente");

  useEffect(() => {
    if (snap) reload();
  }, [snap, reload]);

  useEffect(() => {
    if (hold.status === "pagado" && wasPending.current) {
      try {
        navigator.vibrate?.(120);
      } catch {
        /* sin vibración */
      }
    }
    if (hold.status !== "pendiente") wasPending.current = false;
  }, [hold.status]);

  const act = async (action: "cancel" | "link" | "release") => {
    setBusy(true);
    setActError(null);
    try {
      const r = await fetch(`/api/holds/${hold.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { "x-aparta-t": token } : {}) },
        body: JSON.stringify({ action }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setActError(j.message ?? "No se pudo completar. Intenta de nuevo.");
      else if (action === "link" && j.paymentLinkUrl) window.location.href = j.paymentLinkUrl;
    } catch {
      setActError("No se pudo conectar. Revisa tu internet e intenta de nuevo.");
    } finally {
      setBusy(false);
    }
    reload();
  };
  const simulate = () =>
    fetch(`/api/dev/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdId: hold.id }) })
      .then((r) => {
        if (!r.ok) throw new Error();
      })
      .catch(() => setActError("No se pudo simular el pago. Revisa que el servidor siga encendido."));

  const first = hold.buyer.split(" ")[0];
  const contenedor = "mx-auto w-full max-w-6xl px-6 pb-12 pt-5 md:px-12 lg:px-16 lg:pb-20 lg:pt-10";

  // ---------- Pagado: el boleto pasa a papel y cae el sello ----------
  if (hold.status === "pagado") {
    const segundos = hold.confirmMs != null ? Math.max(1, Math.round(hold.confirmMs / 1000)) : null;
    return (
      <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
        <CascadaFondo tone="claro" quieto />
        <div className={contenedor}>
          <Encabezado />
          <div className="mx-auto mt-8 flex max-w-md flex-col md:max-w-lg lg:mt-16 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-x-12 xl:gap-x-20">
            <div className="flex items-center gap-4 lg:col-start-2 lg:row-start-1 lg:block lg:self-end">
              <Turnito mood="pagado" size={64} className="shrink-0 text-indigo lg:hidden" />
              <Turnito mood="pagado" size={120} className="hidden text-indigo lg:block" />
              <div className="lg:mt-6">
                <h1 className="cond text-[40px] text-indigo [text-wrap:balance] lg:text-[56px]">¡Ya quedó, {first}!</h1>
                <p className="mt-2 text-[17px] text-tinta-soft lg:text-xl">Tu lugar está confirmado.</p>
              </div>
            </div>

            <BoletoSolido
              tono="papel"
              desde={eraPendiente ? "lila" : undefined}
              etiqueta="Tu boleto pagado"
              className="mt-8 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center"
              cuerpo={
                <>
                  <p className="cond text-[28px] text-indigo xl:text-4xl">{hold.eventName}</p>
                  {hold.eventDescription && <p className="mt-1.5 text-[15px] text-tinta-soft lg:text-[17px]">{hold.eventDescription}</p>}
                  <p className="mt-5 text-[17px]">
                    Pagaste {mxn(hold.price)} con CoDi.
                    {hold.late ? " Tu pago llegó tarde, pero aún había lugar. Es tuyo." : ""}
                  </p>
                  {segundos != null && (
                    <p className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-lila-soft px-3 text-[13px] font-semibold text-indigo tabular-nums">
                      <IcRayo size={13} /> Confirmado en {segundos} s
                    </p>
                  )}
                </>
              }
              talon={
                <div>
                  <p className="text-[15px] text-tinta-soft">Código de entrada</p>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <p className="cond text-[72px] leading-[0.9] tracking-[0.06em] text-tinta tabular-nums lg:text-[80px] xl:text-[96px]">{hold.confirmationCode}</p>
                    <span
                      className={`sello ${eraPendiente ? "sello--in" : ""} mr-1 shrink-0 text-[19px] min-[380px]:text-[24px] sm:text-[34px] lg:mr-2 xl:text-5xl`}
                      style={eraPendiente ? { animationDelay: "420ms" } : undefined}
                      role="img"
                      aria-label="Pagado"
                    >
                      PAGADO
                    </span>
                  </div>
                </div>
              }
            />

            <div className="mt-6 lg:col-start-2 lg:row-start-2 lg:mt-8 lg:self-start">
              <p className="text-center text-[17px] text-tinta-soft lg:text-left">Muestra este código al llegar.</p>
              {hold.source !== "manual" && hold.eventOpen && (
                <div className="mt-8 border-t-2 border-dashed border-indigo/15 pt-6 text-center lg:text-left">
                  {confirmRelease ? (
                    <div className="rise rounded-[20px] bg-papel p-5 text-left shadow-tarjeta">
                      <p className="font-semibold">¿Ceder tu lugar pagado?</p>
                      <p className="mt-1.5 text-[15px] text-tinta-soft">
                        Pasa al siguiente de la fila. Cuando alguien lo pague, el organizador te devuelve {mxn(hold.price)}. Tu código de entrada deja de valer.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button disabled={busy} onClick={() => act("release")} className="btn btn--dark min-h-11 px-5 disabled:opacity-60">
                          {busy ? "Cediendo…" : "Sí, ceder y pedir reembolso"}
                        </button>
                        <button onClick={() => setConfirmRelease(false)} className="btn btn--ghost min-h-11 px-5 text-indigo">
                          Me lo quedo
                        </button>
                      </div>
                      {actError && (
                        <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-error">
                          <IcAviso size={15} /> {actError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button onClick={() => setConfirmRelease(true)} className="btn btn--ghost min-h-11 px-4 text-tinta-soft underline-offset-4 hover:underline lg:-ml-4">
                      Ya no puedo ir
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    );
  }

  // ---------- Terminado sin pago ----------
  if (hold.status !== "pendiente") {
    const msg: Record<string, { title: string; body: string }> = {
      expirado: {
        title: "Se acabó tu tiempo",
        body: "Tu lugar pasó al siguiente de la fila. Si pagaste justo ahora, no hagas nada: si hay lugar, este boleto se confirma solo; si no, el organizador te devuelve el dinero.",
      },
      cancelado: { title: "Cediste tu lugar", body: "Ya pasó a la siguiente persona de la fila. Gracias por avisar." },
      huerfano: {
        title: "Tu pago llegó sin lugar disponible",
        body: `Ya no había lugar cuando llegó tu pago. El organizador te devolverá ${mxn(hold.price)}; guarda una captura de esta pantalla.`,
      },
      error: { title: "No pudimos generar tu cobro", body: "No se te cobró nada. Vuelve al evento e intenta de nuevo en un minuto." },
      liberado:
        hold.refundState === "devuelto"
          ? { title: "Te devolvimos tu dinero", body: `El organizador ya registró la devolución de ${mxn(hold.price)}. Revisa tu banco.` }
          : hold.refundState === "por_devolver"
            ? { title: "Ya se pagó tu lugar", body: `El organizador te devolverá ${mxn(hold.price)} por SPEI. Aquí verás cuando lo haga.` }
            : { title: "Cediste tu lugar", body: `Pasó al siguiente de la fila. Cuando alguien lo pague, el organizador te devuelve ${mxn(hold.price)}.` },
    };
    const m = msg[hold.status];
    const mood = hold.status === "cancelado" || hold.status === "liberado" ? "hola" : "dormido";
    return (
      <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
        <CascadaFondo tone="claro" quieto />
        <div className={`${contenedor} flex min-h-dvh flex-col`}>
          <Encabezado />
          <div className="mx-auto mt-10 flex w-full max-w-md flex-1 flex-col text-center md:max-w-lg lg:mt-20 lg:flex-none">
            <Turnito mood={mood} size={112} className="mx-auto text-indigo lg:h-[154px] lg:w-[140px]" />
            <p className="mt-6 text-[15px] text-tinta-soft">{hold.eventName}</p>
            <h1 className="cond mt-2 text-[40px] text-indigo [text-wrap:balance] lg:text-[56px]">{m.title}</h1>
            <p className="mx-auto mt-4 max-w-[36ch] text-[17px] leading-[1.45] lg:text-lg">{m.body}</p>
            {hold.status === "huerfano" && (
              <p className="mx-auto mt-5 inline-flex min-h-8 items-center gap-1.5 self-center rounded-full bg-lila-soft px-3 text-[13px] font-semibold text-indigo">
                <IcDevolver size={14} /> Por devolver: {mxn(hold.price)}
              </p>
            )}
            {hold.status === "liberado" && <Reembolso estado={hold.refundState} />}
            <div className="mt-auto pt-10 lg:mt-12 lg:pt-0">
              <a href={`/e/${hold.eventId}`} className="btn btn--dark min-h-14 w-full px-8 text-[17px] sm:w-auto">
                Volver al evento
              </a>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // ---------- Pendiente: el boleto es la pantalla ----------
  const total = hold.expiresAt - hold.createdAt;
  const left = Math.max(0, hold.expiresAt - now);
  const pct = total > 0 ? (left / total) * 100 : 0;
  const sinPush = hold.chargesReady && !hold.pushSent;

  return (
    <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
      <div className={contenedor}>
        <Encabezado />
        <div className="mx-auto mt-6 max-w-md md:max-w-lg lg:mt-14 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-12 xl:gap-x-20">
          <div>
            {hold.source === "cascada" && (
              <div className="animate-pop mb-5 flex items-center gap-4 rounded-[20px] bg-indigo px-5 py-4 text-papel">
                <Turnito mood="tetoco" size={64} className="shrink-0 text-papel" />
                <p className="text-[15px] text-papel/80">
                  <strong className="cond block text-[28px] text-papel">¡Te tocó, {first}!</strong>
                  Alguien no pagó a tiempo y su lugar pasó a ti.
                </p>
              </div>
            )}

            <BoletoSolido
              tono="lila"
              etiqueta="Tu boleto por pagar"
              cuerpo={
                <>
                  <p className="text-[15px] font-semibold text-indigo-deep">{hold.eventName}</p>
                  {hold.eventDescription && <p className="text-[15px] text-indigo-deep/80">{hold.eventDescription}</p>}
                  <p className="mt-6 text-lg text-indigo-deep lg:mt-8 lg:text-xl">Paga {mxn(hold.price)} en</p>
                  <p className="cond mt-1 text-[96px] leading-[0.86] tracking-[-0.03em] text-tinta tabular-nums lg:text-[170px]" aria-label={`Te quedan ${clock(left)} para pagar`}>
                    {clock(left)}
                  </p>
                  <div className="drain mt-6 lg:mt-8" style={{ background: "rgba(15, 37, 82, 0.14)" }}>
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </>
              }
              talon={
                <div className="flex items-start gap-4" aria-live="polite">
                  <BankIcon />
                  <div className="min-w-0">
                    {!hold.chargesReady ? (
                      <>
                        <p className="cond text-[28px] text-indigo xl:text-4xl">Preparando tu cobro</p>
                        <p className="mt-1.5 text-[17px] text-indigo-deep">Estamos generando tu cobro CoDi…</p>
                      </>
                    ) : hold.pushSent ? (
                      <>
                        <p className="cond text-[28px] text-indigo xl:text-4xl">Abre la app de tu banco</p>
                        <p className="mt-1.5 text-[17px] leading-[1.45] text-indigo-deep">
                          Te mandamos el cobro CoDi al <span className="whitespace-nowrap tabular-nums">{hold.phoneMasked}</span>. Acéptalo y este boleto se confirma solo.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="cond text-[28px] text-indigo xl:text-4xl">Paga con el QR o el enlace</p>
                        <p className="mt-1.5 text-[17px] text-indigo-deep">No pudimos enviar el cobro a tu celular.</p>
                      </>
                    )}
                  </div>
                </div>
              }
            />
          </div>

          <div className="mt-6 lg:mt-0">
            <div className="lg:rounded-[20px] lg:bg-papel lg:p-9 lg:shadow-tarjeta">
              <div className="hidden lg:block">
                <h2 className="cond text-[30px] text-indigo xl:text-[36px]">Paga desde la computadora</h2>
                <p className="mt-2 text-[15px] leading-[1.45] text-tinta-soft">Escanea el QR con la app de tu banco o abre el enlace de pago.</p>
              </div>
              {hold.qrString && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/qr?text=${encodeURIComponent(hold.qrString)}`}
                  alt="QR CoDi de tu apartado; escanéalo con la app de tu banco"
                  className={`${showQr ? "block" : "hidden"} mx-auto mb-4 w-64 rounded-[20px] bg-papel p-3 shadow-tarjeta lg:mb-0 lg:mt-6 lg:block lg:w-60 lg:rounded-2xl lg:p-0 lg:shadow-none`}
                />
              )}
              <div className="grid grid-cols-2 gap-3 lg:mt-6 lg:grid-cols-1">
                {hold.qrString && (
                  // .btn fija display: el envoltorio es el que se oculta en escritorio, donde el QR ya está a la vista.
                  <div className="grid lg:hidden">
                    <button onClick={() => setShowQr((v) => !v)} aria-expanded={showQr} className="btn btn--outline min-h-12 px-4 text-indigo">
                      {showQr ? "Ocultar QR" : "Pagar con QR"}
                    </button>
                  </div>
                )}
                <button
                  disabled={busy}
                  onClick={() => act("link")}
                  className={`btn min-h-12 px-4 disabled:opacity-50 ${sinPush ? "btn--primary" : "btn--outline text-indigo"} ${hold.qrString ? "" : "col-span-2 lg:col-span-1"}`}
                >
                  {busy ? "Abriendo…" : "Pagar con enlace"}
                </button>
              </div>
            </div>

            {actError && (
              <p role="alert" className="mt-4 flex items-center justify-center gap-1.5 text-sm font-semibold text-error lg:justify-start">
                <IcAviso size={15} /> {actError}
              </p>
            )}

            <div className="mt-6 flex flex-col items-center gap-1 lg:mt-8 lg:items-start">
              {confirmCancel ? (
                <div className="rise w-full rounded-[20px] bg-papel p-5 shadow-tarjeta">
                  <p className="font-semibold">¿Ceder tu lugar?</p>
                  <p className="mt-1.5 text-[15px] text-tinta-soft">Pasará al siguiente de la fila y no podrás recuperarlo.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button disabled={busy} onClick={() => act("cancel")} className="btn btn--dark min-h-11 px-5 disabled:opacity-60">
                      Sí, ceder mi lugar
                    </button>
                    <button onClick={() => setConfirmCancel(false)} className="btn btn--ghost min-h-11 px-5 text-indigo">
                      Me lo quedo
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setConfirmCancel(true)} className="btn btn--ghost min-h-11 px-4 text-tinta-soft underline-offset-4 hover:underline lg:-ml-4">
                  Ya no puedo ir
                </button>
              )}

              {hold.mock && (
                <button
                  onClick={simulate}
                  className="btn mt-2 min-h-11 gap-2 border-[1.5px] border-dashed border-tinta/25 px-4 text-sm font-semibold text-tinta-soft hover:border-tinta/40"
                  title="Solo aparece en modo simulado, sin Pey real"
                >
                  <IcRayo size={13} /> Simular pago (prueba sin dinero)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function BankIcon() {
  return (
    <svg viewBox="0 0 48 48" width="44" height="44" className="mt-0.5 shrink-0 text-indigo" aria-hidden="true">
      <rect x="9" y="3" width="30" height="42" rx="6" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M17 16 L24 11 L31 16 M18 17 V25 M24 17 V25 M30 17 V25 M16 27 H32" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="38" r="2" fill="currentColor" />
    </svg>
  );
}

/** Tres pasos del reembolso: cediste → alguien pagó tu lugar → devuelto. */
function Reembolso({ estado }: { estado: "espera" | "por_devolver" | "devuelto" | null }) {
  const paso = estado === "devuelto" ? 3 : estado === "por_devolver" ? 2 : 1;
  const pasos = ["Cediste tu lugar", "Alguien lo pagó", "Dinero devuelto"];
  return (
    <ol className="relative mx-auto mt-8 grid w-full max-w-sm grid-cols-3 rounded-[20px] bg-papel px-2 py-5 text-[13px] shadow-tarjeta sm:text-sm" aria-label="Estado de tu reembolso">
      {pasos.map((t, i) => (
        <li key={t} className="relative flex flex-col items-center gap-2 text-center" aria-current={i === paso ? "step" : undefined}>
          {/* paso = cuántos pasos ya se cumplieron */}
          {i > 0 && (
            <span aria-hidden="true" className={`absolute right-[calc(50%+22px)] top-4 w-[calc(100%-44px)] border-t-2 ${i + 1 <= paso ? "border-indigo" : "border-dashed border-indigo/30"}`} />
          )}
          <span className={`cond grid h-8 w-8 place-items-center rounded-full text-base ${i + 1 <= paso ? "bg-indigo text-papel" : i === paso ? "border-2 border-dashed border-indigo text-indigo" : "border-2 border-tinta/20 text-tinta-soft"}`}>
            {i + 1 <= paso ? <IcCheck size={16} /> : i + 1}
          </span>
          <span className={`px-1.5 leading-tight ${i + 1 <= paso ? "font-semibold text-indigo" : i === paso ? "font-semibold text-tinta" : "text-tinta-soft"}`}>{t}</span>
        </li>
      ))}
    </ol>
  );
}
