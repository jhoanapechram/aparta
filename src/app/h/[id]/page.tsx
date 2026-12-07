"use client";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import type { HoldView } from "@/lib/aparta";
import { clock, mxn } from "@/lib/format";

// Tu boleto: cobro CoDi, cuenta regresiva y el sello de pagado.
export default function Boleto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [hold, setHold] = useState<HoldView | null>(null);
  const load = useCallback(() => fetch(`/api/holds/${id}`).then((r) => (r.ok ? r.json() : null)).then(setHold), [id]);
  useEffect(() => {
    load();
  }, [load]);
  if (!hold) return <div className="grid min-h-dvh place-items-center text-papel/70">Cargando tu boleto…</div>;
  return <Live hold={hold} reload={load} />;
}

function Live({ hold, reload }: { hold: HoldView; reload: () => void }) {
  const { snap, now } = useEventStream(hold.eventId);
  const [showQr, setShowQr] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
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

  const act = async (action: "cancel" | "link") => {
    setBusy(true);
    const r = await fetch(`/api/holds/${hold.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const j = await r.json();
    setBusy(false);
    if (action === "link" && j.paymentLinkUrl) window.location.href = j.paymentLinkUrl;
    reload();
  };
  const simulate = () =>
    fetch(`/api/dev/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdId: hold.id }) });

  const first = hold.buyer.split(" ")[0];

  // ---------- Pagado: el sello ----------
  if (hold.status === "pagado") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
        <p className="cond text-xl text-boleto">Aparta</p>
        <section className="ticket-v mt-4" style={{ ["--cuty" as string]: "calc(100% - 140px)" }}>
          <div className="px-6 pb-8 pt-7">
            <p className="text-lg text-tinta-soft">{first}, tu lugar está confirmado</p>
            <h1 className="cond mt-2 text-5xl">{hold.eventName}</h1>
            <p className="mt-2 text-tinta-soft">{hold.eventDescription}</p>
            <p className="mt-4">
              Pagaste {mxn(hold.price)} con CoDi.
              {hold.late ? " Tu pago llegó después del tiempo, pero aún había lugar." : ""}
            </p>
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
        <p className="mt-4 text-center text-papel/80">Muestra este código al llegar.</p>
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
    };
    const m = msg[hold.status];
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
        <p className="cond text-xl text-boleto">Aparta</p>
        <section className="ticket-v mt-4" style={{ ["--cuty" as string]: "calc(100% - 130px)" }}>
          <div className="px-6 pb-7 pt-7">
            <p className="text-tinta-soft">{hold.eventName}</p>
            <h1 className="cond mt-2 text-5xl">{m.title}</h1>
          </div>
          <p className="flex h-[130px] items-center px-6 text-lg">{m.body}</p>
        </section>
        <a href={`/e/${hold.eventId}`} className="cond mt-6 rounded-2xl bg-papel px-4 py-4 text-center text-2xl text-tinta">
          Volver al evento
        </a>
      </main>
    );
  }

  // ---------- Pendiente: paga antes de que se acabe el tiempo ----------
  const total = hold.expiresAt - hold.createdAt;
  const left = Math.max(0, hold.expiresAt - now);
  const pct = total > 0 ? (left / total) * 100 : 0;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <p className="cond text-xl text-boleto">Aparta</p>

      {hold.source === "cascada" && (
        <p className="animate-pop mt-3 rounded-2xl bg-papel px-5 py-4 text-tinta">
          <strong className="cond block text-3xl">¡Te tocó, {first}!</strong>
          Alguien no pagó a tiempo y su lugar pasó a ti.
        </p>
      )}

      <section className="ticket-v ticket-v--pending mt-4" style={{ ["--cuty" as string]: "calc(100% - 150px)" }}>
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

        <div className="flex h-[150px] flex-col justify-center px-6" aria-live="polite">
          {!hold.chargesReady ? (
            <p className="text-lg">Estamos generando tu cobro CoDi…</p>
          ) : hold.pushSent ? (
            <>
              <p className="cond text-3xl">Abre la app de tu banco</p>
              <p className="mt-1">
                Te llegó un cobro CoDi al celular {hold.phoneMasked}. Acéptalo y esta pantalla se sella sola.
              </p>
            </>
          ) : (
            <p className="text-lg">No pudimos enviar el cobro a tu celular. Paga con el QR o con el enlace de abajo.</p>
          )}
        </div>
      </section>

      <div className="mt-5 grid gap-3">
        {hold.qrString && (
          <button onClick={() => setShowQr((v) => !v)} aria-expanded={showQr} className="rounded-xl bg-talavera-soft px-4 py-3.5 text-left">
            {showQr ? "Ocultar el QR" : "Pagar escaneando un QR desde otro celular"}
          </button>
        )}
        {showQr && hold.qrString && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/qr?text=${encodeURIComponent(hold.qrString)}`} alt="QR CoDi de tu apartado" className="mx-auto w-64 rounded-2xl bg-papel p-3" />
        )}
        <button disabled={busy} onClick={() => act("link")} className="rounded-xl bg-talavera-soft px-4 py-3.5 text-left disabled:opacity-50">
          Pagar con enlace de pago
        </button>

        {confirmCancel ? (
          <div className="rounded-xl border border-papel/30 p-4">
            <p>¿Ceder tu lugar? Pasará al siguiente de la fila y no podrás recuperarlo.</p>
            <div className="mt-3 flex gap-3">
              <button disabled={busy} onClick={() => act("cancel")} className="rounded-lg bg-papel px-4 py-2 font-semibold text-tinta">
                Sí, ceder mi lugar
              </button>
              <button onClick={() => setConfirmCancel(false)} className="px-4 py-2 underline">
                Me lo quedo
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmCancel(true)} className="px-1 py-2 text-left text-papel/75 underline">
            Ya no puedo ir: ceder mi lugar
          </button>
        )}

        {hold.mock && (
          <button onClick={simulate} className="mt-2 rounded-xl border-2 border-dashed border-papel/40 px-4 py-3 text-papel/80">
            Modo simulado: fingir que pagué
          </button>
        )}
      </div>
    </main>
  );
}
