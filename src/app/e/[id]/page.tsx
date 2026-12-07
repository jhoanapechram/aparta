"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import { mxn } from "@/lib/format";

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

  if (!snap) return <div className="grid min-h-dvh place-items-center text-papel/70">Cargando…</div>;
  const { event } = snap;
  const full = snap.free === 0 || snap.waitlist.length > 0;
  const closed = event.status !== "abierto";
  const valid = name.trim().length > 0 && phone.length === 10;
  const minutes = Math.max(1, Math.round(event.holdSeconds / 60));
  const windowText = event.holdSeconds < 60 ? `${event.holdSeconds} segundos` : `${minutes} minutos`;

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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <p className="cond text-xl text-boleto">Aparta</p>

      <section className="ticket-v mt-4" style={{ ["--cuty" as string]: "calc(100% - 92px)" }}>
        <div className="px-6 pb-6 pt-7">
          <h1 className="cond text-5xl">{event.name}</h1>
          <p className="mt-2 text-tinta-soft">{event.description}</p>
          <p className="cond mt-4 text-4xl">{mxn(event.price)} por lugar</p>
        </div>
        <div className="flex h-[92px] items-center px-6 text-lg">
          {closed ? (
            <p>Las inscripciones ya cerraron.</p>
          ) : full ? (
            <p>
              <strong>Cupo lleno.</strong> {snap.waitlist.length === 0 ? "Puedes ser el primero en la fila." : `Hay ${snap.waitlist.length} ${snap.waitlist.length === 1 ? "persona" : "personas"} en la fila.`}
            </p>
          ) : (
            <p>
              <strong>
                {snap.free === 1 ? "Queda 1 lugar" : `Quedan ${snap.free} lugares`}
              </strong>{" "}
              de {event.capacity}.
            </p>
          )}
        </div>
      </section>

      {!closed && (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5">
            <span className="text-papel/85">Tu nombre</span>
            <input
              className="rounded-xl bg-papel px-4 py-3.5 text-lg text-tinta placeholder:text-tinta-soft/60"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Como quieres que te llamen"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="flex justify-between text-papel/85">
              <span>Tu celular</span>
              <span className="tabular-nums text-papel/60">{phone.length}/10</span>
            </span>
            <input
              className="rounded-xl bg-papel px-4 py-3.5 text-lg tabular-nums text-tinta placeholder:text-tinta-soft/60"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10 dígitos, el de tu banca móvil"
            />
          </label>

          <button
            disabled={!valid || busy}
            className="cond mt-2 rounded-2xl bg-boleto px-4 py-5 text-3xl text-tinta transition active:scale-[0.98] disabled:bg-papel/25 disabled:text-papel/60"
          >
            {busy ? "Un momento…" : full ? "Formarme en la fila" : `Apartar por ${mxn(event.price)}`}
          </button>

          <p className="text-center text-papel/80">
            {full
              ? "Si alguien no paga a tiempo, su lugar pasa al siguiente de la fila y le llega el cobro a su celular."
              : `Te llega un cobro CoDi a la app de tu banco. Tienes ${windowText} para pagarlo; si no, el lugar pasa al siguiente.`}
          </p>
          {error && (
            <p role="alert" className="rounded-xl bg-aviso px-4 py-3 text-center">
              {error}
            </p>
          )}
        </form>
      )}
    </main>
  );
}
