"use client";
import { IcAviso } from "@/components/Iconos";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEventStream } from "@/lib/useEventStream";
import { mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { Field, useTouched, NoEncontrado } from "@/components/ui";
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
  if (!snap) return <div className="grid min-h-dvh place-items-center bg-amarillo text-tinta-soft">Cargando…</div>;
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
      // Si ya estaba inscrito no llega llave (por seguridad): sirve la de este navegador, si la tiene.
      const kind = j.holdId ? "h" : "w";
      const destino = j.holdId ?? j.waitlistId;
      let llave: string | null = j.token || null;
      if (!llave) {
        try {
          llave = localStorage.getItem(`aparta:t:${kind}:${destino}`);
        } catch {
          /* sin almacenamiento */
        }
      }
      if (!llave) {
        setBusy(false);
        return setError(
          j.holdId
            ? "Este celular ya tiene un lugar en esta clase. Ábrelo con el enlace de tu boleto, en el navegador donde apartaste."
            : "Este celular ya está en la fila de esta clase. Ábrela con el enlace que recibiste, en el navegador donde te formaste."
        );
      }
      router.push(`/${kind}/${destino}?t=${encodeURIComponent(llave)}`);
    } catch {
      setBusy(false);
      setError("No se pudo conectar. Revisa tu internet e intenta de nuevo.");
    }
  }

  const pasos = [
    full ? ["Te formas en la fila", "No pagas nada hasta que te toque."] : ["Apartas tu lugar", "Con tu nombre y tu celular."],
    ["Te llega el cobro CoDi", `A la app de tu banco. Tienes ${windowText} para aceptarlo.`],
    ["Si no pagas a tiempo, pasa al siguiente", full ? "Cuando alguien no paga a tiempo, su lugar pasa a ti." : "Tu lugar pasa solo al primero de la fila."],
  ];
  const muesca = "absolute -top-[13px] h-6 w-6 rounded-full bg-amarillo";

  return (
    <main className="min-h-dvh overflow-x-clip bg-amarillo text-tinta">
      <div className="mx-auto max-w-md px-6 pb-12 pt-5 lg:max-w-[1280px] lg:px-16 lg:pb-24 lg:pt-6">
        <header className="flex h-12 items-center gap-2 text-indigo lg:h-14">
          <Turnito mood="hola" size={28} title="Turnito" />
          <span className="cond text-[24px]">Aparta</span>
        </header>

        <div className="mt-4 flex flex-col gap-8 lg:mt-12 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-16 lg:gap-y-12">
          {/* Portada: el evento es un boleto */}
          <section aria-labelledby="ev-nombre" className="relative rounded-[28px] bg-papel shadow-tarjeta lg:col-start-1 lg:row-start-1">
            <div className="flex items-start gap-4 px-6 pb-6 pt-6 lg:px-10 lg:pb-10 lg:pt-10">
              <div className="min-w-0 flex-1">
                <h1 id="ev-nombre" className="cond text-[40px] leading-[0.95] tracking-[-0.025em] text-indigo [overflow-wrap:anywhere] lg:text-[56px]">
                  {event.name}
                </h1>
                <p className="mt-2 text-[17px] leading-[1.45] text-tinta-soft lg:mt-3 lg:text-[19px]">{event.description}</p>
                {event.details && <p className="mt-2 max-w-[60ch] text-[16px] leading-[1.45] text-tinta lg:text-[17px]">{event.details}</p>}
              </div>
              <Turnito mood={full ? "espera" : "hola"} size={56} className="hidden shrink-0 text-indigo sm:block lg:h-[110px] lg:w-[100px]" fill={full ? "#b1bee2" : "none"} />
            </div>

            <div className="relative border-t-2 border-dashed border-indigo/20" aria-hidden="true">
              <span className={`${muesca} -left-[13px]`} />
              <span className={`${muesca} -right-[13px]`} />
            </div>

            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-6 pb-6 pt-5 lg:px-10 lg:pb-9 lg:pt-7">
              <p className="flex items-baseline gap-2">
                <span className="cond text-[44px] leading-none tabular-nums text-indigo lg:text-[56px]">{mxn(event.price)}</span>
                <span className="text-[15px] text-tinta-soft">por lugar</span>
              </p>
              <div className="flex flex-col items-start gap-2 sm:items-end" aria-live="polite">
                {closed ? (
                  <span className="estado estado--claro estado--suave text-[15px]" role="status">Inscripciones cerradas</span>
                ) : full ? (
                  <p className="text-[15px] text-tinta-soft" role="status">
                    <span className="font-semibold text-indigo">Cupo lleno.</span>{" "}
                    {snap.waitlist.length === 0 ? "Nadie en la fila" : `${snap.waitlist.length} en la fila`}
                  </p>
                ) : (
                  <p className="text-[15px] text-tinta-soft" role="status">
                    <span className="font-semibold text-indigo tabular-nums">{snap.free === 1 ? "Queda 1 lugar" : `Quedan ${snap.free} lugares`}</span>{" "}
                    <span className="tabular-nums">de {event.capacity}</span>
                  </p>
                )}
                {snap.seats.length <= 24 && (
                  <div className="flex flex-wrap gap-1.5" aria-hidden="true">
                    {snap.seats.map((s, i) => (
                      <span
                        key={i}
                        className={`h-6 w-4 rounded-[5px] ${
                          s.state === "pagado" ? "bg-indigo" : s.state === "pendiente" ? "border-2 border-dashed border-indigo bg-lila" : "border-2 border-indigo/25"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {!closed && (
            <form
              onSubmit={submit}
              className="flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:rounded-[28px] lg:bg-papel lg:p-10 lg:shadow-tarjeta"
              noValidate
            >
              <h2 className="cond text-[28px] leading-[1] tracking-[-0.025em] text-indigo lg:text-[36px]">{full ? "Fórmate en la fila" : "Aparta tu lugar"}</h2>
              <Field label="Tu nombre" error={nameError} showError={t.show("name")}>
                {(p) => (
                  <input {...p} className={`field ${!nameError ? "field--ok" : ""}`} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => t.touch("name")} placeholder="Como quieres que te llamen" maxLength={60} />
                )}
              </Field>
              <Field label="Tu celular" hint="El registrado en tu banco." error={phoneError} showError={t.show("phone")} counter={`${phone.length}/10`}>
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

              <button disabled={busy} className="btn btn--primary cond mt-1 h-16 w-full text-[28px] tabular-nums">
                {busy ? (full ? "Formándote…" : "Apartando…") : full ? "Formarme en la fila" : `Apartar por ${mxn(event.price)}`}
              </button>
              <p className="text-center text-[15px] text-tinta-soft">Pagas con CoDi desde tu banco. Sin tarjeta.</p>
              {error && (
                <p role="alert" className="flex items-center justify-center gap-2 rounded-2xl bg-naranja px-4 py-3 text-center font-semibold text-papel">
                  <IcAviso size={18} /> {error}
                </p>
              )}
            </form>
          )}

          {/* Cómo funciona: es una secuencia real */}
          <ol className="relative grid gap-6 lg:col-start-1 lg:row-start-2 lg:px-2">
            <div aria-hidden="true" className="absolute bottom-5 left-[19px] top-5 border-l-2 border-dashed border-indigo/20 lg:left-[27px]" />
            {pasos.map(([titulo, d], i) => (
              <li key={titulo} className="relative flex items-start gap-4">
                <span
                  className={`cond grid h-10 w-10 shrink-0 place-items-center rounded-full text-[19px] tabular-nums ${
                    i === 0 ? "border-2 border-indigo bg-amarillo text-indigo" : i === 1 ? "border-2 border-dashed border-indigo bg-lila text-indigo-deep" : "border-2 border-indigo bg-indigo text-papel"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="pt-1.5">
                  <span className="block text-[17px] font-semibold leading-[1.3]">{titulo}</span>
                  <span className="mt-0.5 block text-[15px] leading-[1.45] text-tinta-soft lg:text-[17px]">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </main>
  );
}
