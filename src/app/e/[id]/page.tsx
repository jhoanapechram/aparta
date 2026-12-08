"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { IcAviso } from "@/components/Iconos";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import { mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { Encabezado } from "@/components/Marca";
import { Alerta, Field, useTouched, NoEncontrado } from "@/components/ui";
import { formatPhone, mxPhone, personName } from "@/lib/validate";

// Inscripción desde el celular: lugar directo si hay, o la fila si no.
export default function Inscripcion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { snap, notFound } = useEventStream(id);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useTouched<"name" | "phone">();

  useEffect(() => {
    try {
      setName(localStorage.getItem("aparta:name") ?? "");
      setPhone(localStorage.getItem("aparta:phone") ?? "");
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  if (notFound) return <NoEncontrado claro titulo="Este evento no existe" detalle="Revisa el enlace que te compartieron o pídeselo de nuevo al organizador." />;
  if (!snap) return <div className="grid min-h-dvh place-items-center fondo-claro text-tinta-soft">Cargando…</div>;
  const { event } = snap;
  const full = snap.free === 0 || snap.waitlist.length > 0;
  const closed = event.status !== "abierto";
  const nameError = personName(name);
  const phoneError = mxPhone(phone);
  const valid = !nameError && !phoneError;
  const windowText = event.holdSeconds < 60 ? `${event.holdSeconds} segundos` : `${Math.round(event.holdSeconds / 60)} minutos`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    t.submit();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem("aparta:name", name);
      localStorage.setItem("aparta:phone", phone);
    } catch {
      /* sin almacenamiento */
    }
    try {
      const r = await fetch(`/api/events/${id}/join`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setBusy(false);
        return setError(j.message ?? "No se pudo completar. Intenta de nuevo.");
      }
      // Si ya estaba inscrito no llega llave: el boleto la toma de este navegador, o pide el enlace original.
      const q = j.token ? `?t=${encodeURIComponent(j.token)}` : "";
      router.push(j.holdId ? `/h/${j.holdId}${q}` : `/w/${j.waitlistId}${q}`);
    } catch {
      setBusy(false);
      setError("No se pudo conectar. Revisa tu internet e intenta de nuevo.");
    }
  }

  return (
    <main className="relative isolate min-h-dvh overflow-hidden fondo-claro text-tinta">
      <CascadaFondo tone="claro" quieto />
      <div className="mx-auto flex max-w-md flex-col px-5 pb-10 pt-5 lg:max-w-6xl lg:px-10 lg:pt-10">
        <Encabezado />
        <div className="lg:mt-8 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-14">
        <div>

        {/* Portada del evento */}
        <section className="relative mt-4 overflow-hidden rounded-[28px] grad-indigo px-6 pb-6 pt-7 text-papel lg:mt-0 lg:px-10 lg:pb-10 lg:pt-12">
          <Turnito mood={full ? "espera" : "hola"} size={92} className="absolute bottom-3 right-3 text-papel lg:bottom-6 lg:right-8 lg:h-[200px] lg:w-[180px]" fill={full ? "#b1bee2" : "none"} />
          <h1 className="cond max-w-[78%] text-5xl lg:max-w-[70%] lg:text-7xl">{event.name}</h1>
          <p className="mt-2 max-w-[70%] text-papel/85">{event.description}</p>
          <p className="mt-6 inline-flex rounded-full grad-papel px-4 py-1.5 font-semibold text-indigo">{mxn(event.price)} por lugar</p>
        </section>

        {/* Disponibilidad */}
        <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
          {closed ? (
            <span className="inline-flex items-center gap-2.5 rounded-full grad-lila px-4 py-1.5 font-semibold" role="status"><Alerta color="#1c1c1a" ink="#ffffff" /> Inscripciones cerradas</span>
          ) : full ? (
            <>
              <span className="inline-flex items-center gap-2.5 rounded-full grad-naranja px-4 py-1.5 font-semibold text-tinta" role="status"><Alerta live color="#1c1c1a" ink="#fd492a" /> Cupo lleno</span>
              <span className="rounded-full border-2 border-indigo/25 px-4 py-1.5 text-indigo">
                {snap.waitlist.length === 0 ? "Nadie en la fila" : `${snap.waitlist.length} en la fila`}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2.5 rounded-full grad-indigo px-4 py-1.5 font-semibold text-papel" role="status">
                <Alerta live={snap.free <= 2} color="#fd492a" />
                {snap.free === 1 ? "Queda 1 lugar" : `Quedan ${snap.free} lugares`}
              </span>
              <span className="rounded-full border-2 border-indigo/25 px-4 py-1.5 text-indigo">de {event.capacity}</span>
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
              <span className="cond grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-indigo text-xl text-indigo">{i + 1}</span>
              <span>
                <span className="block font-semibold">{t}</span>
                <span className="text-tinta-soft">{d}</span>
              </span>
            </li>
          ))}
        </ol>

        </div>

        {!closed && (
          <form onSubmit={submit} className="mt-7 flex flex-col gap-4 lg:mt-0 lg:rounded-[28px] lg:grad-papel lg:p-8 lg:shadow-[0_14px_40px_rgba(28,28,26,0.12)]" noValidate>
            <h2 className="cond hidden text-4xl lg:block">{full ? "Fórmate en la fila" : "Aparta tu lugar"}</h2>
            <Field label="Tu nombre" hint="Así te verán en la pantalla del evento." error={nameError} showError={t.show("name")}>
              {(p) => (
                <input {...p} className={`field ${!nameError ? "field--ok" : ""}`} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => t.touch("name")} placeholder="Como quieres que te llamen" maxLength={60} />
              )}
            </Field>
            <Field label="Tu celular" hint="El que tienes registrado en la app de tu banco." error={phoneError} showError={t.show("phone")} counter={`${phone.length}/10`}>
              {(p) => (
                <input
                  {...p}
                  className={`field tabular-nums tracking-wide ${!phoneError ? "field--ok" : ""}`}
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={formatPhone(phone)}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  onBlur={() => t.touch("phone")}
                  placeholder="55 1234 5678"
                />
              )}
            </Field>

            <button disabled={busy} className="btn btn--primary cond mt-1 w-full py-4 text-3xl">
              {busy ? "Un momento…" : full ? "Formarme en la fila" : `Apartar por ${mxn(event.price)}`}
            </button>
            <p className="text-center text-sm text-tinta-soft">Pagas desde la app de tu banco con CoDi, la plataforma de Banxico. Sin tarjeta.</p>
            {error && (
              <p role="alert" className="flex items-center justify-center gap-2 rounded-2xl bg-naranja px-4 py-3 text-center font-semibold text-papel">
                <IcAviso size={18} /> {error}
              </p>
            )}
          </form>
        )}
        </div>
      </div>
    </main>
  );
}
