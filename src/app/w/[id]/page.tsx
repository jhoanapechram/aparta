"use client";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";

type WaitView = { id: number; eventId: string; eventName: string; name: string; status: string; position: number | null; holdId: number | null };

// La fila: tu turno en grande, y salta sola a tu apartado cuando te toca.
export default function Fila({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [w, setW] = useState<WaitView | null>(null);
  const load = useCallback(() => fetch(`/api/waitlist/${id}`).then((r) => (r.ok ? r.json() : null)).then(setW), [id]);
  useEffect(() => {
    load();
  }, [load]);
  if (!w) return <div className="grid min-h-dvh place-items-center text-papel/70">Cargando…</div>;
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
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 text-center">
        <p className="text-xl">Saliste de la fila de {w.eventName}.</p>
        <a href={`/e/${w.eventId}`} className="mt-6 text-boleto underline">
          Volver al evento
        </a>
      </main>
    );

  const first = w.name.split(" ")[0];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <p className="cond text-xl text-boleto">Aparta</p>

      <section className="ticket-v mt-4 text-center" style={{ ["--cuty" as string]: "calc(100% - 150px)" }}>
        <div className="px-6 pb-6 pt-7">
          <p className="text-lg text-tinta-soft">{w.eventName}</p>
          <p className="mt-4 text-xl">{first}, vas en el</p>
          <p key={w.position} className="cond animate-pop text-[9rem] leading-none tabular-nums" aria-live="polite">
            {w.position ?? "…"}
          </p>
          <p className="text-lg text-tinta-soft">de la fila</p>
        </div>
        <p className="flex h-[150px] items-center px-6 text-base">
          Deja esta pantalla abierta. Si alguien no paga a tiempo, su lugar pasa a ti: te llega el cobro a tu banco y esta pantalla cambia sola.
        </p>
      </section>

      <p className="mt-4 flex items-center justify-center gap-2 text-papel/80">
        <span className={`inline-block h-2.5 w-2.5 rounded-full ${connected ? "animate-pulse bg-boleto" : "bg-aviso"}`} />
        {connected ? "Conectado en vivo" : "Reconectando…"}
      </p>

      <div className="mt-auto pt-10 text-center">
        {confirmLeave ? (
          <div className="flex flex-col gap-2">
            <p>¿Salir de la fila? Perderás tu turno.</p>
            <div className="flex justify-center gap-3">
              <button onClick={leave} className="rounded-xl bg-papel px-5 py-2.5 font-semibold text-tinta">
                Sí, salir
              </button>
              <button onClick={() => setConfirmLeave(false)} className="rounded-xl px-5 py-2.5 underline">
                Seguir en la fila
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmLeave(true)} className="text-papel/70 underline">
            Salir de la fila
          </button>
        )}
      </div>
    </main>
  );
}
