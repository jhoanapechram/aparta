"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { mxn } from "@/lib/format";
import * as v from "@/lib/validate";
import Turnito from "@/components/Turnito";
import { SelloMarca } from "@/components/Marca";
import { panelUrl, saveOrgKey } from "@/lib/organizador";
import { CopyButton, EstadoInscripciones, Field, ShareWhatsApp, useTouched } from "@/components/ui";

type Ev = { id: string; name: string; description: string; price: number; capacity: number; hold_seconds: number; status: string; created_at: number; adminToken?: string };

// Cada evento tiene su propio color para no confundirlos. Se asigna por orden de creación:
// dos eventos seguidos nunca comparten color y un evento conserva el suyo al crear otros.
const TEMAS = [
  { card: "grad-naranja text-tinta", sub: "text-tinta/85", meta: "text-tinta/70", primary: "btn--dark", outline: "text-tinta", darkBadge: true },
  { card: "grad-lila text-indigo", sub: "text-indigo/80", meta: "text-indigo/65", primary: "btn--primary", outline: "text-indigo", darkBadge: true },
  { card: "grad-amarillo text-indigo", sub: "text-indigo/80", meta: "text-indigo/65", primary: "btn--primary", outline: "text-indigo", darkBadge: true },
  { card: "grad-papel text-indigo", sub: "text-indigo/80", meta: "text-indigo/65", primary: "btn--primary", outline: "text-indigo", darkBadge: true },
  { card: "grad-indigo-soft text-papel", sub: "text-papel/80", meta: "text-papel/65", primary: "btn--primary", outline: "text-papel", darkBadge: false },
];
const temaDe = (rank: number) => TEMAS[rank % TEMAS.length];
const hora = (ms: number) =>
  new Date(ms).toLocaleString("es-MX", { weekday: "short", hour: "numeric", minute: "2-digit" });
type Form = { name: string; description: string; price: string; capacity: string; holdSeconds: string };
type Key = keyof Form;

// Plantillas para la demo: clases con cupo limitado, donde un lugar vacío es dinero perdido.
// Precio de $1 para probar con dinero real; 6 lugares para el guion (4 ya pagados + 2 libres).
const PLANTILLAS: { label: string; form: Form }[] = [
  {
    label: "Pilates Reformer",
    form: { name: "Pilates Reformer", description: "Nivel intermedio · Martes 7:00 a.m. · Estudio Core, Condesa", price: "1", capacity: "6", holdSeconds: "20" },
  },
  {
    label: "Simulacro HYROX",
    form: { name: "Simulacro HYROX", description: "8 estaciones · Sábado 8:00 a.m. · Box Norte, Polanco", price: "1", capacity: "6", holdSeconds: "20" },
  },
  {
    label: "Spinning",
    form: { name: "Spinning Latino", description: "45 min · Jueves 7:30 p.m. · Ride Lab, Roma Norte", price: "1", capacity: "6", holdSeconds: "20" },
  },
  {
    label: "Yoga",
    form: { name: "Vinyasa al amanecer", description: "Domingo 8:00 a.m. · Terraza Juárez", price: "1", capacity: "6", holdSeconds: "20" },
  },
];
const DEMO: Form = PLANTILLAS[0].form;

const TIEMPOS = [
  { s: "20", label: "20 s", note: "Para la demo" },
  { s: "420", label: "7 min", note: "Recomendado" },
  { s: "900", label: "15 min", note: "Más holgado" },
];

export default function Inicio() {
  const [form, setForm] = useState<Form>(DEMO);
  const [events, setEvents] = useState<Ev[]>([]);
  const [created, setCreated] = useState<Ev | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  const t = useTouched<Key>();

  const errors = useMemo(
    () => ({
      name: v.eventName(form.name),
      description: v.eventDescription(form.description),
      price: v.price(form.price),
      capacity: v.capacity(form.capacity),
      holdSeconds: v.holdSeconds(form.holdSeconds),
    }),
    [form]
  );
  const valid = Object.values(errors).every((e) => !e);

  const load = () => fetch("/api/events").then((r) => r.json()).then(setEvents);
  useEffect(() => {
    load();
    setOrigin(window.location.origin);
  }, []);

  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    t.submit();
    if (!valid) return;
    setBusy(true);
    setServerError(null);
    const r = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, price: Number(form.price), capacity: Number(form.capacity), holdSeconds: Number(form.holdSeconds) }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setServerError(j.message ?? "No se pudo crear el evento.");
    if (j.adminToken) saveOrgKey(j.id, j.adminToken);
    setCreated(j);
    t.reset();
    load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hold = Number(form.holdSeconds);
  const ultimo = events[0];

  return (
    <main className="relative isolate min-h-dvh overflow-hidden">
      <CascadaFondo tone="oscuro" />

      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-8 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="flex items-center gap-4">
            <SelloMarca size={72} className="text-papel" />
            <div>
              <p className="cond text-4xl text-lila">Aparta</p>
              <p className="text-papel/80">Pagas y es tuyo. Si no, pasa al siguiente.</p>
            </div>
          </div>

          <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-2">
            <a href="#crear" className="btn btn--primary px-5 py-2.5 text-sm">
              + Crear evento
            </a>
            <a href="#eventos" className="btn btn--outline px-5 py-2.5 text-sm text-papel">
              Mis eventos{events.length ? ` (${events.length})` : ""}
            </a>
            {ultimo && (
              <span className="flex items-center gap-1 rounded-full bg-papel/10 py-1 pl-4 pr-1 text-sm">
                <span className="mr-1 min-w-0 max-w-[11rem] truncate text-papel/80" title={ultimo.name}>
                  Último: {ultimo.name}
                </span>
                <a href={`/pantalla/${ultimo.id}`} target="_blank" rel="noreferrer" className="btn whitespace-nowrap px-3 py-1.5 text-papel hover:bg-papel/15">
                  Pantalla ↗
                </a>
                <Link href={`/panel/${ultimo.id}`} className="btn whitespace-nowrap px-3 py-1.5 text-papel hover:bg-papel/15">
                  Panel
                </Link>
              </span>
            )}
          </nav>
        </header>

        {/* Aviso: inscripciones abiertas */}
        {created && (
          <section className="rise mt-8 overflow-hidden rounded-[28px] grad-amarillo p-6 text-indigo lg:p-8" role="status" aria-live="polite">
            <div className="flex flex-wrap items-center gap-6">
              <Turnito mood="tetoco" size={96} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <EstadoInscripciones abierto dark />
                <h2 className="cond mt-3 text-5xl">¡Abriste las inscripciones de {created.name}!</h2>
                <p className="mt-1 text-lg">
                  {created.capacity} lugares a {mxn(created.price)}. Comparte el enlace o proyecta la pantalla con el QR.
                </p>
              </div>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <a href={`/pantalla/${created.id}`} target="_blank" rel="noreferrer" className="lift-card rounded-2xl grad-indigo p-5 text-papel">
                <span className="cond block text-3xl">Abrir pantalla ↗</span>
                <span className="text-papel/80">Para proyectar: lugares, fila y QR.</span>
              </a>
              <div className="lift-card rounded-2xl grad-papel p-5">
                <span className="cond block text-3xl">Enlace de inscripción</span>
                <span className="block truncate text-tinta-soft">{origin}/e/{created.id}</span>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={`${origin}/e/${created.id}`} className="text-indigo" />
                  <ShareWhatsApp url={`${origin}/e/${created.id}`} eventName={created.name} />
                </div>
              </div>
              <Link href={`/panel/${created.id}`} className="lift-card rounded-2xl grad-papel p-5">
                <span className="cond block text-3xl">Ir al panel →</span>
                <span className="text-tinta-soft">Pagos, fila y asistentes que pagaron antes.</span>
              </Link>
            </div>
            {created.adminToken && origin && (
              <div className="mt-3 rounded-2xl border-2 border-dashed border-indigo/30 px-5 py-4">
                <p className="font-semibold">Tu enlace de organizador</p>
                <p className="text-sm text-indigo/75">
                  Es la llave de tu panel: guárdalo para abrirlo en otro dispositivo. No lo compartas; con él se pueden cerrar inscripciones y ver pagos.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="max-w-full truncate font-mono text-xs">{panelUrl(origin, created.id, created.adminToken)}</span>
                  <CopyButton text={panelUrl(origin, created.id, created.adminToken)} className="text-indigo" />
                </div>
              </div>
            )}
            <button onClick={() => setCreated(null)} className="btn btn--ghost mt-4 text-indigo">
              Crear otro evento
            </button>
          </section>
        )}

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.15fr_1fr]">
          {/* Formulario */}
          <form id="crear" onSubmit={submit} noValidate className="scroll-mt-6 rounded-[28px] grad-papel p-6 text-tinta shadow-[0_24px_60px_rgba(0,0,0,0.35)] lg:p-8">
            <h1 className="cond text-5xl">Crea tu evento</h1>
            <p className="mt-1 text-tinta-soft">En menos de un minuto. Los campos con error se marcan en rojo.</p>

            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-tinta-soft">Empieza con una plantilla</p>
              <div className="flex flex-wrap gap-2">
                {PLANTILLAS.map((pl) => {
                  const on = form.name === pl.form.name;
                  return (
                    <button
                      key={pl.label}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setForm(pl.form);
                        t.reset();
                      }}
                      className={`btn border-2 px-4 py-2 text-sm ${on ? "border-indigo grad-indigo text-papel" : "border-lila grad-papel text-indigo hover:border-indigo"}`}
                    >
                      {pl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <fieldset className="mt-7">
              <legend className="mb-3 flex items-center gap-2 font-bold text-indigo">
                <span className="cond grid h-8 w-8 place-items-center rounded-full grad-indigo text-lg text-papel">1</span> El evento
              </legend>
              <div className="grid gap-2">
                <Field label="Nombre" hint="Así lo verá la gente en la pantalla." error={errors.name} showError={t.show("name")} counter={`${form.name.trim().length}/${v.LIMITS.nameMax}`}>
                  {(p) => <input {...p} className="field" value={form.name} onChange={set("name")} onBlur={() => t.touch("name")} placeholder="Ej. Pilates Reformer" maxLength={v.LIMITS.nameMax} />}
                </Field>
                <Field label="Cuándo y dónde" hint="Día, hora y lugar." error={errors.description} showError={t.show("description")} counter={`${form.description.trim().length}/${v.LIMITS.descriptionMax}`}>
                  {(p) => (
                    <input {...p} className="field" value={form.description} onChange={set("description")} onBlur={() => t.touch("description")} placeholder="Ej. Martes 7:00 a.m. · Estudio Core, Condesa" maxLength={v.LIMITS.descriptionMax} />
                  )}
                </Field>
              </div>
            </fieldset>

            <fieldset className="mt-5 border-t-2 border-dashed border-lila pt-6">
              <legend className="sr-only">Cupo y pago</legend>
              <p className="mb-3 flex items-center gap-2 font-bold text-indigo">
                <span className="cond grid h-8 w-8 place-items-center rounded-full grad-indigo text-lg text-papel">2</span> Cupo y pago
              </p>
              <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-4">
                <Field label="Precio por lugar" hint="En pesos. Se cobra con CoDi, sin comisión." error={errors.price} showError={t.show("price")}>
                  {(p) => (
                    <div className="relative">
                      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-tinta-soft">$</span>
                      <input {...p} className="field" style={{ paddingLeft: "2rem" }} inputMode="decimal" value={form.price} onChange={set("price")} onBlur={() => t.touch("price")} />
                    </div>
                  )}
                </Field>
                <Field label="Lugares" hint={`De 1 a ${v.LIMITS.capacityMax}.`} error={errors.capacity} showError={t.show("capacity")}>
                  {(p) => <input {...p} className="field" inputMode="numeric" value={form.capacity} onChange={set("capacity")} onBlur={() => t.touch("capacity")} />}
                </Field>
              </div>

              <div className="mt-1">
                <p className="mb-2 font-semibold">Tiempo para pagar</p>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tiempo para pagar">
                  {TIEMPOS.map((o) => {
                    const on = form.holdSeconds === o.s;
                    return (
                      <button
                        key={o.s}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setForm({ ...form, holdSeconds: o.s })}
                        className={`btn flex-col rounded-2xl border-2 px-2 py-3 ${on ? "border-indigo grad-indigo text-papel" : "border-lila grad-papel text-indigo hover:border-indigo"}`}
                      >
                        <span className="cond text-2xl">{o.label}</span>
                        <span className={`text-xs font-medium ${on ? "text-papel/80" : "text-tinta-soft"}`}>{o.note}</span>
                      </button>
                    );
                  })}
                </div>
                <Field
                  label="O escribe los segundos"
                  hint={
                    !errors.holdSeconds && hold < 420
                      ? "Modo demo. En un evento real usa 7 min o más: el cobro CoDi dura mínimo 6 min."
                      : "Si no paga en ese tiempo, el lugar pasa al siguiente."
                  }
                  error={errors.holdSeconds}
                  showError={t.show("holdSeconds")}
                >
                  {(p) => <input {...p} className="field mt-1" inputMode="numeric" value={form.holdSeconds} onChange={set("holdSeconds")} onBlur={() => t.touch("holdSeconds")} />}
                </Field>
              </div>
            </fieldset>

            <div className="mt-6 border-t-2 border-dashed border-lila pt-7">
              {serverError && (
                <p role="alert" className="mb-4 rounded-2xl bg-naranja/15 px-4 py-3 font-semibold text-error">
                  ⚠ {serverError}
                </p>
              )}
              <button disabled={busy} className="btn btn--primary cond w-full py-4 text-3xl">
                {busy ? "Abriendo…" : "Abrir inscripciones"}
              </button>
              <p className="mt-3 text-center text-sm text-tinta-soft">Podrás cerrarlas cuando quieras desde el panel.</p>
            </div>
          </form>

          {/* Eventos */}
          <section id="eventos" className="scroll-mt-6">
            <h2 className="cond text-4xl">Tus eventos</h2>
            {events.length === 0 ? (
              <div className="mt-4 flex items-center gap-4 rounded-[24px] border-2 border-dashed border-papel/25 p-6">
                <Turnito mood="dormido" size={70} className="shrink-0 text-papel" />
                <p className="text-papel/80">Aún no hay eventos. Llena el formulario y abre las inscripciones.</p>
              </div>
            ) : (
              <ul className="mt-4 grid gap-3">
                {events.map((ev, i) => {
                  const t = temaDe(events.length - 1 - i);
                  const abierto = ev.status === "abierto";
                  return (
                    <li
                      key={ev.id}
                      className={`rise relative overflow-hidden rounded-[24px] p-5 ${t.card} ${abierto ? "" : "opacity-80"}`}
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="cond truncate text-3xl">{ev.name}</p>
                          <p className={t.sub}>{ev.description}</p>
                          <p className={`mt-1 text-sm ${t.meta}`}>
                            {mxn(ev.price)} por lugar, {ev.capacity} lugares · creado {hora(ev.created_at)} · código {ev.id.toUpperCase()}
                          </p>
                        </div>
                        <EstadoInscripciones abierto={abierto} dark={t.darkBadge} className="text-sm" />
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <a href={`/pantalla/${ev.id}`} target="_blank" rel="noreferrer" className={`btn ${t.primary} px-4 py-2 text-sm`}>
                          Pantalla ↗
                        </a>
                        <Link href={`/panel/${ev.id}`} className={`btn btn--outline px-4 py-2 text-sm ${t.outline}`}>
                          Panel
                        </Link>
                        <a href={`/e/${ev.id}`} target="_blank" rel="noreferrer" className={`btn btn--outline px-4 py-2 text-sm ${t.outline}`}>
                          Inscripción ↗
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
