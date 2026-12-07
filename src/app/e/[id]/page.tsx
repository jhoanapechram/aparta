"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import { mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";

// Inscripción desde el celular: lugar directo si hay, o la fila si no.
export default function Inscripcion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { snap } = useEventStream(id);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setName(localStorage.getItem("aparta:name") ?? "");
      setPhone(localStorage.getItem("aparta:phone") ?? "");
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  if (!snap) return <div className="grid min-h-dvh place-items-center bg-crema text-tinta-soft">Cargando…</div>;
  const { event } = snap;
  const full = snap.free === 0 || snap.waitlist.length > 0;
  const closed = event.status !== "abierto";
  const valid = name.trim().length > 0 && phone.length === 10;
  const windowText = event.holdSeconds < 60 ? `${event.holdSeconds} segundos` : `${Math.round(event.holdSeconds / 60)} minutos`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem("aparta:name", name);
      localStorage.setItem("aparta:phone", phone);
    } catch {
      /* sin almacenamiento */
    }
    const r = await fetch(`/api/events/${id}/join`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone }) });
    const j = await r.json();
    if (!r.ok) {
      setBusy(false);
      return setError(j.message ?? "No se pudo completar. Intenta de nuevo.");
    }
    router.push(j.holdId ? `/h/${j.holdId}` : `/w/${j.waitlistId}`);
  }

  return (
    <main className="min-h-dvh bg-crema text-tinta">
      <div className="mx-auto flex max-w-md flex-col px-5 pb-10 pt-5">
        <Encabezado />

        {/* Portada del evento */}
        <section className="relative mt-4 overflow-hidden rounded-[28px] bg-talavera px-6 pb-6 pt-7 text-papel">
          <Turnito mood={full ? "espera" : "hola"} size={92} className="absolute bottom-3 right-3 text-papel" fill={full ? "#ffd447" : "none"} />
          <h1 className="cond max-w-[78%] text-5xl">{event.name}</h1>
          <p className="mt-2 max-w-[70%] text-papel/85">{event.description}</p>
          <p className="mt-6 inline-flex rounded-full bg-papel px-4 py-1.5 font-semibold text-talavera">{mxn(event.price)} por lugar</p>
        </section>

        {/* Disponibilidad */}
        <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
          {closed ? (
            <span className="rounded-full border-2 border-tinta/20 px-4 py-1.5">Inscripciones cerradas</span>
          ) : full ? (
            <>
              <span className="rounded-full bg-boleto px-4 py-1.5 font-semibold">Cupo lleno</span>
              <span className="rounded-full border-2 border-talavera/25 px-4 py-1.5 text-talavera">
                {snap.waitlist.length === 0 ? "Nadie en la fila" : `${snap.waitlist.length} en la fila`}
              </span>
            </>
          ) : (
            <>
              <span className="rounded-full bg-talavera px-4 py-1.5 font-semibold text-papel">
                {snap.free === 1 ? "Queda 1 lugar" : `Quedan ${snap.free} lugares`}
              </span>
              <span className="rounded-full border-2 border-talavera/25 px-4 py-1.5 text-talavera">de {event.capacity}</span>
            </>
          )}
        </div>

        {/* Cómo funciona: es una secuencia real */}
        <ol className="mt-6 grid gap-3">
          {[
            full ? ["Te formas en la fila", "Sin pagar nada todavía."] : ["Apartas tu lugar", "Con tu nombre y tu celular."],
            ["Te llega el cobro CoDi", `A la app de tu banco. Tienes ${windowText} para aceptarlo.`],
            ["Si no se paga, pasa al siguiente", full ? "Cuando alguien no paga a tiempo, su lugar pasa a ti." : "Tu lugar pasa solo a quien sigue en la fila."],
          ].map(([t, d], i) => (
            <li key={t} className="flex items-start gap-3">
              <span className="cond grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-talavera text-xl text-talavera">{i + 1}</span>
              <span>
                <span className="block font-semibold">{t}</span>
                <span className="text-tinta-soft">{d}</span>
              </span>
            </li>
          ))}
        </ol>

        {!closed && (
          <form onSubmit={submit} className="mt-7 flex flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5">
              <span className="font-semibold">Tu nombre</span>
              <input
                className="rounded-2xl border-2 border-crema-deep bg-papel px-4 py-3.5 text-lg placeholder:text-tinta-soft/60 focus:border-talavera focus:outline-none"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Como quieres que te llamen"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="flex justify-between font-semibold">
                <span>Tu celular</span>
                <span className="font-normal tabular-nums text-tinta-soft">{phone.length}/10</span>
              </span>
              <input
                className="rounded-2xl border-2 border-crema-deep bg-papel px-4 py-3.5 text-lg tabular-nums placeholder:text-tinta-soft/60 focus:border-talavera focus:outline-none"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="El de tu banca móvil"
              />
            </label>

            <button
              disabled={!valid || busy}
              className="cond mt-1 rounded-full bg-talavera px-4 py-4 text-3xl text-papel transition active:scale-[0.98] disabled:bg-crema-deep disabled:text-tinta-soft"
            >
              {busy ? "Un momento…" : full ? "Formarme en la fila" : `Apartar por ${mxn(event.price)}`}
            </button>
            {error && (
              <p role="alert" className="rounded-2xl bg-aviso px-4 py-3 text-center text-papel">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </main>
  );
}
