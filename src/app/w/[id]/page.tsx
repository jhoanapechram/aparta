"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";
import { NoEncontrado } from "@/components/ui";
import { IcAviso, IcCampana } from "@/components/Iconos";
import { BoletoPunteado } from "@/components/boleto/Boleto";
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

  const contenedor = "mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-6 pb-10 pt-5 md:px-12 lg:px-16 lg:pb-20 lg:pt-10";

  if (w.status === "retirado")
    return (
      <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
        <CascadaFondo tone="claro" quieto />
        <div className={contenedor}>
          <Encabezado />
          <div className="mx-auto mt-10 flex w-full max-w-md flex-1 flex-col text-center md:max-w-lg lg:mt-20 lg:flex-none">
            <Turnito mood="dormido" size={112} className="mx-auto text-indigo lg:h-[154px] lg:w-[140px]" />
            <p className="mt-6 text-[15px] text-tinta-soft">{w.eventName}</p>
            <h1 className="cond mt-2 text-[40px] text-indigo lg:text-[56px]">Saliste de la fila</h1>
            <p className="mx-auto mt-4 max-w-[36ch] text-[17px]">Ya no estás formado. Si cambias de opinión, vuelve al evento.</p>
            <div className="mt-auto pt-10 lg:mt-12 lg:pt-0">
              <a href={`/e/${w.eventId}`} className="btn btn--dark min-h-14 w-full px-8 text-[17px] sm:w-auto">
                Volver al evento
              </a>
            </div>
          </div>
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
      <div className={contenedor}>
        <Encabezado />
        <div className="mx-auto mt-6 flex w-full max-w-md flex-1 flex-col md:max-w-lg lg:mt-14 lg:grid lg:max-w-none lg:flex-none lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-x-12 xl:gap-x-20">
          <BoletoPunteado
            etiqueta="Tu lugar en la fila"
            cuerpo={
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-indigo-deep">{w.eventName}</p>
                  <p className="mt-6 text-lg text-indigo-deep lg:mt-8 lg:text-xl">{first}, vas en el</p>
                  <p key={pos} className="cond animate-pop mt-1 text-[112px] leading-[0.86] tracking-[-0.03em] text-indigo tabular-nums lg:text-[170px]" aria-live="polite">
                    {pos}
                  </p>
                  <p className="mt-3 text-[17px] text-indigo-deep">{ahead === 0 ? "Sigues tú" : `${ahead} ${ahead === 1 ? "persona va" : "personas van"} antes que tú`}</p>
                </div>
                <Turnito mood="espera" size={72} className="mt-1 shrink-0 text-indigo lg:h-[132px] lg:w-[120px]" fill="#b1bee2" />
              </div>
            }
            talon={
              <div>
                <p className="text-[13px] text-tinta-soft">Así va la fila</p>
                {/* La fila, en boletos: los de adelante punteados, el tuyo sólido */}
                <div className="mt-3 flex items-end gap-2" aria-hidden="true">
                  {Array.from({ length: shown }, (_, i) => (
                    <span key={i} className="h-11 w-8 rounded-md border-2 border-dashed border-indigo/35 lg:h-14 lg:w-10" />
                  ))}
                  {ahead > shown && <span className="pb-2 text-[15px] text-tinta-soft tabular-nums">+{ahead - shown}</span>}
                  <span className="grid h-14 w-11 place-items-center rounded-lg bg-indigo text-sm font-bold text-papel lg:h-[72px] lg:w-14 lg:text-base">Tú</span>
                </div>
              </div>
            }
          />

          <div className="mt-8 flex flex-1 flex-col lg:mt-0">
            <h2 className="cond hidden text-[36px] text-indigo lg:block">Te avisamos aquí</h2>
            <p className="flex gap-3 text-[17px] leading-[1.45] lg:mt-4 lg:text-lg">
              <IcCampana size={22} className="mt-0.5 text-indigo" />
              <span>Deja esta pantalla abierta. Si se libera un lugar, te llega el cobro CoDi al celular y aquí aparece tu boleto.</span>
            </p>
            <p className="mt-4 flex items-center gap-2.5 pl-1 text-[15px] text-tinta-soft" aria-live="polite">
              {connected ? (
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-indigo/40 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo" />
                </span>
              ) : (
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-naranja" aria-hidden="true" />
              )}
              {connected ? "Conectado en vivo" : "Reconectando…"}
            </p>

            <div className="mt-auto pt-10 text-center lg:mt-10 lg:border-t-2 lg:border-dashed lg:border-indigo/15 lg:pt-6 lg:text-left">
              {confirmLeave ? (
                <div className="rise rounded-[20px] bg-papel p-5 text-left shadow-tarjeta">
                  <p className="font-semibold">¿Salir de la fila?</p>
                  <p className="mt-1.5 text-[15px] text-tinta-soft">Perderás tu turno.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button onClick={leave} className="btn btn--dark min-h-11 px-5">
                      Sí, salir
                    </button>
                    <button onClick={() => setConfirmLeave(false)} className="btn btn--ghost min-h-11 px-5 text-indigo">
                      Seguir en la fila
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setConfirmLeave(true)} className="btn btn--ghost min-h-11 px-4 text-tinta-soft underline-offset-4 hover:underline lg:-ml-4">
                  Salir de la fila
                </button>
              )}
              {leaveError && (
                <p role="alert" className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-error lg:justify-start">
                  <IcAviso size={15} /> {leaveError}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
