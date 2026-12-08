"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";
import { Alerta, NoEncontrado } from "@/components/ui";
import { fetchWithToken, tokenFor } from "@/lib/acceso";

type WaitView = { id: number; eventId: string; eventName: string; name: string; status: string; position: number | null; holdId: number | null; holdToken: string | null };

// La fila: ves quién va antes que tú y la pantalla salta sola cuando te toca.
export default function Fila({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [w, setW] = useState<WaitView | null>(null);
  const [missing, setMissing] = useState(false);
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => setToken(tokenFor("w", id)), [id]);
  // Las recargas que fallan conservan el último estado: un error pasajero no debe congelar la pantalla.
  const load = useCallback(async () => {
    if (token === undefined) return;
    const r = await fetchWithToken<WaitView>(`/api/waitlist/${id}`, token);
    if (r.ok) setW(r.data);
    else if (r.missing) setMissing(true);
  }, [id, token]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (w || missing || token === undefined) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [w, missing, token, load]);
  if (missing && !w)
    return <NoEncontrado claro titulo="No encontramos tu lugar en la fila" detalle="Abre el enlace completo que recibiste al inscribirte, en el mismo celular." />;
  if (!w) return <div className="grid min-h-dvh place-items-center fondo-claro text-tinta-soft">Cargando…</div>;
  return <Live w={w} reload={load} token={token ?? null} />;
}

function Live({ w, reload, token }: { w: WaitView; reload: () => void; token: string | null }) {
  const router = useRouter();
  const { snap, connected } = useEventStream(w.eventId);
  const [confirmLeave, setConfirmLeave] = useState(false);

  useEffect(() => {
    if (snap) reload();
  }, [snap, reload]);

  useEffect(() => {
    if (w.status === "promovido" && w.holdId) {
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {
        /* sin vibración */
      }
      router.replace(`/h/${w.holdId}${w.holdToken ? `?t=${encodeURIComponent(w.holdToken)}` : ""}`);
    }
  }, [w, router]);

  const [leaveError, setLeaveError] = useState<string | null>(null);
  const leave = async () => {
    setLeaveError(null);
    try {
      const r = await fetch(`/api/waitlist/${w.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { "x-aparta-t": token } : {}) },
        body: JSON.stringify({ action: "leave" }),
      });
      if (!r.ok) setLeaveError("No se pudo salir de la fila. Intenta de nuevo.");
    } catch {
      setLeaveError("No se pudo conectar. Revisa tu internet e intenta de nuevo.");
    }
    reload();
  };

  if (w.status === "retirado")
    return (
      <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
          <Turnito mood="dormido" size={110} className="text-indigo" />
          <p className="mt-4 text-xl">Saliste de la fila de {w.eventName}.</p>
          <a href={`/e/${w.eventId}`} className="mt-6 btn btn--outline px-6 py-3 text-indigo">
            Volver al evento
          </a>
        </div>
      </main>
    );

  const first = w.name.split(" ")[0];
  const pos = w.position ?? 1;
  const ahead = Math.max(0, pos - 1);
  const shown = Math.min(ahead, 5);

  return (
    <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-5 lg:max-w-5xl lg:px-10 lg:pt-10">
        <Encabezado />
        <div className="flex flex-1 flex-col lg:mt-10 lg:grid lg:flex-none lg:grid-cols-2 lg:items-center lg:gap-14">
        <section className="mt-6 text-center lg:mt-0 lg:rounded-[28px] lg:grad-papel lg:p-10">
          <Turnito mood="espera" size={120} className="mx-auto text-indigo lg:h-[176px] lg:w-[160px]" fill="#b1bee2" />
          <p className="mt-3 text-lg text-tinta-soft">{w.eventName}</p>
          <p className="mt-1 text-xl">{first}, vas en el</p>
          <p key={pos} className="cond animate-pop text-[8.5rem] leading-none tabular-nums text-indigo" aria-live="polite">
            {pos}
          </p>
          <p className="text-lg text-tinta-soft">{ahead === 0 ? "Eres el siguiente" : `${ahead} ${ahead === 1 ? "persona va" : "personas van"} antes que tú`}</p>
        </section>

        <div className="flex flex-1 flex-col">
        <h2 className="cond mb-6 hidden text-5xl lg:block">Así va la fila</h2>
        {/* La fila, en boletos */}
        <div className="mt-6 flex items-end justify-center gap-2 lg:mt-0 lg:justify-start" aria-hidden="true">
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} className="h-12 w-9 rounded-md border-2 border-indigo/40 grad-papel lg:h-20 lg:w-14" />
          ))}
          {ahead > shown && <span className="pb-3 text-tinta-soft">+{ahead - shown}</span>}
          <span className="grid h-16 w-12 place-items-center rounded-lg border-2 border-indigo grad-naranja text-sm font-bold text-tinta lg:h-24 lg:w-[72px] lg:text-lg">Tú</span>
        </div>

        <p className="mt-7 rounded-2xl grad-papel px-5 py-4 text-center lg:text-left lg:text-lg">
          Deja esta pantalla abierta. Si alguien no paga a tiempo, su lugar pasa a ti: te llega el cobro a tu banco y esta pantalla cambia sola.
        </p>
        <p className="mt-3 flex items-center justify-center gap-2 text-tinta-soft lg:justify-start">
          <Alerta live={connected} color={connected ? "#e83a1c" : "#fd492a"} ink={connected ? "#ffffff" : "#1c1c1a"} />
          {connected ? "Conectado en vivo" : "Reconectando…"}
        </p>

        <div className="mt-auto pt-8 text-center lg:text-left">
          {confirmLeave ? (
            <div className="flex flex-col gap-3">
              <p>¿Salir de la fila? Perderás tu turno.</p>
              <div className="flex justify-center gap-3">
                <button onClick={leave} className="btn btn--dark px-5 py-2.5">
                  Sí, salir
                </button>
                <button onClick={() => setConfirmLeave(false)} className="btn btn--outline px-5 py-2.5 text-indigo">
                  Seguir en la fila
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmLeave(true)} className="btn btn--ghost text-tinta-soft">
              Salir de la fila
            </button>
          )}
          {leaveError && (
            <p role="alert" className="mt-2 text-sm font-semibold text-error">
              {leaveError}
            </p>
          )}
        </div>
        </div>
        </div>
      </div>
    </main>
  );
}
