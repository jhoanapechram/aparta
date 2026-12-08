"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import type { HoldView } from "@/lib/aparta";
import { clock, mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";
import { IcAviso, IcCheck } from "@/components/Iconos";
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

  // ---------- Pagado: el sello ----------
  if (hold.status === "pagado") {
    return (
      <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
        <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-5 lg:max-w-5xl lg:px-10 lg:pt-10">
          <Encabezado />
          <div className="lg:mt-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-14">
          <div className="mt-6 text-center lg:mt-0">
            <Turnito mood="pagado" size={120} className="mx-auto text-indigo lg:h-[198px] lg:w-[180px]" />
            <h1 className="cond mt-3 text-5xl text-indigo lg:text-7xl">¡Ya quedó, {first}!</h1>
            <p className="mt-1 text-lg text-tinta-soft">Tu lugar está confirmado.</p>
          </div>
          <div>
          <div className="lift">
          <section className="ticket-v mt-6 lg:mt-0" style={{ ["--cuty" as string]: "calc(100% - 140px)" }}>
            <div className="px-6 pb-8 pt-6">
              <p className="cond text-4xl">{hold.eventName}</p>
              <p className="mt-1 text-tinta-soft">{hold.eventDescription}</p>
              <p className="mt-4">
                Pagaste {mxn(hold.price)} con CoDi.
                {hold.late ? " Tu pago llegó después del tiempo, pero aún había lugar." : ""}
              </p>
              {hold.confirmMs != null && (
                <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-lila/45 px-3 py-1 text-sm font-semibold text-indigo">
                  <Rayo /> Confirmado por CoDi en ~{Math.max(1, Math.round(hold.confirmMs / 1000))} s
                </p>
              )}
            </div>
            <div className="flex h-[140px] items-center justify-between px-6">
              <div>
                <p className="text-tinta-soft">Código de entrada</p>
                <p className="cond text-7xl tracking-[0.12em] tabular-nums">{hold.confirmationCode}</p>
              </div>
              <span className="sello sello--in text-4xl" role="img" aria-label="Pagado">
                PAGADO
              </span>
            </div>
          </section>
          </div>
          <p className="mt-4 text-center text-tinta-soft">Muestra este código al llegar.</p>
          {hold.source !== "manual" && hold.eventOpen && (
            <div className="mt-6 text-center">
              {confirmRelease ? (
                <div className="rise rounded-2xl grad-papel p-4 text-left shadow-[0_10px_30px_rgba(28,28,26,0.10)]">
                  <p className="font-semibold">¿Ceder tu lugar pagado?</p>
                  <p className="mt-1 text-sm text-tinta-soft">
                    Pasa al siguiente de la fila. Te devolvemos {mxn(hold.price)} en cuanto alguien pague ese lugar. Tu código de entrada deja de valer.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button disabled={busy} onClick={() => act("release")} className="btn btn--dark px-4 py-2">
                      Sí, ceder y pedir reembolso
                    </button>
                    <button onClick={() => setConfirmRelease(false)} className="btn btn--ghost px-4 py-2 text-indigo">
                      Me lo quedo
                    </button>
                  </div>
                  {actError && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-error">
                      <IcAviso size={15} /> {actError}
                    </p>
                  )}
                </div>
              ) : (
                <button onClick={() => setConfirmRelease(true)} className="btn btn--ghost px-4 py-2 text-tinta-soft underline-offset-4 hover:underline">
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
        body: "Tu lugar pasó al siguiente de la fila. Si ya habías pagado y aún hay lugar, lo respetamos solo.",
      },
      cancelado: { title: "Cediste tu lugar", body: "Ya pasó a la siguiente persona de la fila. Gracias por avisar." },
      huerfano: {
        title: "Tu pago llegó sin lugar disponible",
        body: "El organizador te devolverá el dinero. Muestra esta pantalla o guarda una captura.",
      },
      error: { title: "No pudimos generar tu cobro", body: "Intenta apartar de nuevo en un momento." },
      liberado:
        hold.refundState === "devuelto"
          ? { title: "Te devolvimos tu dinero", body: `El organizador ya registró la devolución de ${mxn(hold.price)}. Revisa tu banco.` }
          : hold.refundState === "por_devolver"
            ? { title: "Alguien ya tomó tu lugar", body: `El organizador te devolverá ${mxn(hold.price)} por transferencia. Aquí verás cuando quede hecho.` }
            : { title: "Cediste tu lugar", body: `Pasó al siguiente de la fila. En cuanto alguien lo pague, te devolvemos ${mxn(hold.price)}.` },
    };
    const m = msg[hold.status];
    return (
      <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
        <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-5 lg:max-w-xl lg:pt-10">
          <Encabezado />
          <div className="mt-10 text-center">
            <Turnito mood={hold.status === "cancelado" || hold.status === "liberado" ? "hola" : "dormido"} size={120} className="mx-auto text-indigo" />
            <p className="mt-4 text-tinta-soft">{hold.eventName}</p>
            <h1 className="cond mt-1 text-5xl text-indigo">{m.title}</h1>
            <p className="mx-auto mt-4 max-w-sm text-lg">{m.body}</p>
            {hold.status === "liberado" && <Reembolso estado={hold.refundState} />}
          </div>
          <a href={`/e/${hold.eventId}`} className="btn btn--dark cond mt-auto py-4 text-3xl">
            Volver al evento
          </a>
        </div>
      </main>
    );
  }

  // ---------- Pendiente: paga antes de que se acabe el tiempo ----------
  const total = hold.expiresAt - hold.createdAt;
  const left = Math.max(0, hold.expiresAt - now);
  const pct = total > 0 ? (left / total) * 100 : 0;

  return (
    <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
      <div className="mx-auto flex max-w-md flex-col px-5 pb-8 pt-5 lg:max-w-6xl lg:px-10 lg:pt-10">
        <Encabezado />
        <div className="lg:mt-8 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-14">
        <div>
        {hold.source === "cascada" && (
          <div className="animate-pop mt-4 flex items-center gap-3 rounded-[24px] grad-indigo px-5 py-4 text-papel lg:mt-0 lg:mb-5">
            <Turnito mood="tetoco" size={74} className="shrink-0 text-papel" />
            <p>
              <strong className="cond block text-4xl">¡Te tocó, {first}!</strong>
              Alguien no pagó a tiempo y su lugar pasó a ti.
            </p>
          </div>
        )}

        <div className="lift mt-4 lg:mt-0">
        <section className="ticket-v ticket-v--pending" style={{ ["--cuty" as string]: "calc(100% - 150px)" }}>
          <div className="px-6 pb-7 pt-6">
            <p className="text-tinta/75">{hold.eventName}</p>
            <p className="mt-3 text-lg">Paga {mxn(hold.price)} en</p>
            <p className="cond text-[7rem] leading-none tabular-nums" aria-label={`Te quedan ${clock(left)} para pagar`}>
              {clock(left)}
            </p>
            <div className="drain mt-3">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex h-[150px] items-center gap-4 px-6" aria-live="polite">
            <BankIcon />
            <div>
              {!hold.chargesReady ? (
                <p className="text-lg">Estamos generando tu cobro CoDi…</p>
              ) : hold.pushSent ? (
                <>
                  <p className="cond text-3xl">Abre la app de tu banco</p>
                  <p className="mt-1">Te llegó el cobro CoDi al {hold.phoneMasked}. Acéptalo y aquí se sella solo.</p>
                </>
              ) : (
                <p className="text-lg">No pudimos enviar el cobro a tu celular. Paga con el QR o el enlace.</p>
              )}
            </div>
          </div>
        </section>
        </div>
        </div>

        <div className="mt-5 grid gap-3 lg:mt-0 lg:rounded-[28px] lg:grad-papel lg:p-8 lg:shadow-[0_14px_40px_rgba(28,28,26,0.12)]">
          <div className="hidden lg:block">
            <h2 className="cond text-4xl">¿Estás en la computadora?</h2>
            <p className="mt-1 text-tinta-soft">Escanea este QR con la app de tu banco, o acepta el cobro que te llegó al celular.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:order-last">
            {hold.qrString && (
              <button onClick={() => setShowQr((v) => !v)} aria-expanded={showQr} className="btn btn--outline px-4 py-3 text-indigo lg:hidden">
                {showQr ? "Ocultar QR" : "Pagar con QR"}
              </button>
            )}
            <button disabled={busy} onClick={() => act("link")} className="btn btn--outline px-4 py-3 text-indigo disabled:opacity-50">
              Pagar con enlace
            </button>
          </div>
          {hold.qrString && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/qr?text=${encodeURIComponent(hold.qrString)}`}
              alt="QR CoDi de tu apartado; escanéalo con la app de tu banco"
              className={`${showQr ? "block" : "hidden"} mx-auto w-60 rounded-2xl bg-papel p-3 lg:block lg:w-64 lg:border-2 lg:border-lila`}
            />
          )}

          {confirmCancel ? (
            <div className="rounded-2xl grad-papel p-4 lg:order-last lg:grad-amarillo">
              <p>¿Ceder tu lugar? Pasará al siguiente de la fila y no podrás recuperarlo.</p>
              <div className="mt-3 flex gap-3">
                <button disabled={busy} onClick={() => act("cancel")} className="btn btn--dark px-4 py-2">
                  Sí, ceder mi lugar
                </button>
                <button onClick={() => setConfirmCancel(false)} className="btn btn--ghost px-4 py-2 text-indigo">
                  Me lo quedo
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmCancel(true)} className="btn btn--ghost py-2 text-tinta-soft lg:order-last">
              Ya no puedo ir: ceder mi lugar
            </button>
          )}

          {actError && (
            <p role="alert" className="flex items-center justify-center gap-1.5 text-sm font-semibold text-error lg:order-last">
              <IcAviso size={15} /> {actError}
            </p>
          )}

          {hold.mock && (
            <button onClick={simulate} className="btn btn--ghost px-4 py-2 text-sm font-medium text-tinta-soft lg:order-last" title="Solo aparece en modo simulado, sin Pey real">
              Prueba sin dinero: simular pago
            </button>
          )}
        </div>
        </div>
      </div>
    </main>
  );
}

function BankIcon() {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" className="shrink-0" aria-hidden="true">
      <rect x="9" y="3" width="30" height="42" rx="6" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M17 16 L24 11 L31 16 M18 17 V25 M24 17 V25 M30 17 V25 M16 27 H32" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="38" r="2" fill="currentColor" />
    </svg>
  );
}

function Rayo() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M9.5 1 3 9h4l-1 6 6.5-8h-4z" fill="currentColor" />
    </svg>
  );
}

/** Tres pasos del reembolso: cediste → alguien pagó tu lugar → devuelto. */
function Reembolso({ estado }: { estado: "espera" | "por_devolver" | "devuelto" | null }) {
  const paso = estado === "devuelto" ? 3 : estado === "por_devolver" ? 2 : 1;
  const pasos = ["Cediste tu lugar", "Alguien lo pagó", "Dinero devuelto"];
  return (
    <ol className="mx-auto mt-6 flex max-w-sm items-start justify-between gap-2 text-left text-sm" aria-label="Estado de tu reembolso">
      {pasos.map((t, i) => (
        <li key={t} className="flex flex-1 flex-col items-center gap-1.5 text-center" aria-current={i === paso ? "step" : undefined}>
          {/* paso = cuántos pasos ya se cumplieron */}
          <span className={`grid h-8 w-8 place-items-center rounded-full font-bold ${i + 1 <= paso ? "bg-indigo text-papel" : i === paso ? "border-2 border-dashed border-indigo text-indigo" : "border-2 border-tinta/20 text-tinta/40"}`}>
            {i + 1 <= paso ? <IcCheck size={16} /> : i + 1}
          </span>
          <span className={i + 1 <= paso ? "font-semibold text-indigo" : "text-tinta/50"}>{t}</span>
        </li>
      ))}
    </ol>
  );
}
