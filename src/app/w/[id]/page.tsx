"use client";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";

type WaitView = { id: number; eventId: string; eventName: string; name: string; status: string; position: number | null; holdId: number | null };

// La fila: ves quién va antes que tú y la pantalla salta sola cuando te toca.
export default function Fila({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [w, setW] = useState<WaitView | null>(null);
  const load = useCallback(() => fetch(`/api/waitlist/${id}`).then((r) => (r.ok ? r.json() : null)).then(setW), [id]);
  useEffect(() => {
    load();
  }, [load]);
  if (!w) return <div className="grid min-h-dvh place-items-center bg-crema text-tinta-soft">Cargando…</div>;
  return <Live w={w} reload={load} />;
}

function Live({ w, reload }: { w: WaitView; reload: () => void }) {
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
      router.replace(`/h/${w.holdId}`);
    }
  }, [w, router]);

  const leave = async () => {
    await fetch(`/api/waitlist/${w.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "leave" }) });
    reload();
  };

  if (w.status === "retirado")
    return (
      <main className="min-h-dvh bg-crema text-tinta">
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
          <Turnito mood="dormido" size={110} className="text-talavera" />
          <p className="mt-4 text-xl">Saliste de la fila de {w.eventName}.</p>
          <a href={`/e/${w.eventId}`} className="mt-6 rounded-full border-2 border-talavera px-6 py-3 font-semibold text-talavera">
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
    <main className="min-h-dvh bg-crema text-tinta">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-5">
        <Encabezado />

        <section className="mt-6 text-center">
          <Turnito mood="espera" size={120} className="mx-auto text-talavera" fill="#ffd447" />
          <p className="mt-3 text-lg text-tinta-soft">{w.eventName}</p>
          <p className="mt-1 text-xl">{first}, vas en el</p>
          <p key={pos} className="cond animate-pop text-[8.5rem] leading-none tabular-nums text-talavera" aria-live="polite">
            {pos}
          </p>
          <p className="text-lg text-tinta-soft">{ahead === 0 ? "Eres el siguiente" : `${ahead} ${ahead === 1 ? "persona va" : "personas van"} antes que tú`}</p>
        </section>

        {/* La fila, en boletos */}
        <div className="mt-6 flex items-end justify-center gap-2" aria-hidden="true">
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} className="h-12 w-9 rounded-md border-2 border-talavera/40 bg-papel" />
          ))}
          {ahead > shown && <span className="pb-3 text-tinta-soft">+{ahead - shown}</span>}
          <span className="grid h-16 w-12 place-items-center rounded-lg border-2 border-talavera bg-boleto text-sm font-bold">Tú</span>
        </div>

        <p className="mt-7 rounded-2xl bg-papel px-5 py-4 text-center">
          Deja esta pantalla abierta. Si alguien no paga a tiempo, su lugar pasa a ti: te llega el cobro a tu banco y esta pantalla cambia sola.
        </p>
        <p className="mt-3 flex items-center justify-center gap-2 text-tinta-soft">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${connected ? "animate-pulse bg-sello" : "bg-aviso"}`} />
          {connected ? "Conectado en vivo" : "Reconectando…"}
        </p>

        <div className="mt-auto pt-8 text-center">
          {confirmLeave ? (
            <div className="flex flex-col gap-3">
              <p>¿Salir de la fila? Perderás tu turno.</p>
              <div className="flex justify-center gap-3">
                <button onClick={leave} className="rounded-full bg-talavera px-5 py-2.5 font-semibold text-papel">
                  Sí, salir
                </button>
                <button onClick={() => setConfirmLeave(false)} className="rounded-full border-2 border-talavera px-5 py-2.5 font-semibold text-talavera">
                  Seguir en la fila
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmLeave(true)} className="text-tinta-soft underline">
              Salir de la fila
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
