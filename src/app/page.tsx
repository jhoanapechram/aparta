"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { mxn } from "@/lib/format";
import * as v from "@/lib/validate";
import Turnito from "@/components/Turnito";
import { panelUrl, saveOrgKey } from "@/lib/organizador";
import VistaPrevia from "@/components/inicio/VistaPrevia";
import { LogoAparta } from "@/components/Marca";
import { activarSonido, sonidoAbrir } from "@/lib/sonido";
import { IcAviso, IcCheck, IcDescarga, IcExterno, IcLlave } from "@/components/Iconos";
import { CopyButton, EstadoInscripciones, Field, ShareWhatsApp, useTouched } from "@/components/ui";
import BoletoHero from "@/components/inicio/BoletoHero";
import FilaTimeline from "@/components/inicio/FilaTimeline";

type Ev = { id: string; name: string; description: string; details?: string | null; price: number; capacity: number; hold_seconds: number; status: string; created_at: number; adminToken?: string };

const hora = (ms: number) =>
  new Date(ms).toLocaleString("es-MX", { weekday: "short", hour: "numeric", minute: "2-digit" });
type Form = { name: string; when: string; where: string; details: string; price: string; capacity: string; holdSeconds: string };
type Key = keyof Form;

// Plantillas para la demo: clases con cupo limitado, donde un lugar vacío es dinero perdido.
// Precio de $1 para probar con dinero real; 6 lugares para el guion (4 ya pagados + 2 libres).
const PLANTILLAS: { label: string; form: Form }[] = [
  {
    label: "Pilates Reformer",
    form: { name: "Pilates Reformer", when: "Martes 7:00 a.m.", where: "Estudio Core, Condesa", details: "Nivel intermedio. Trae calcetas antiderrapantes.", price: "1", capacity: "6", holdSeconds: "20" },
  },
  {
    label: "Simulacro HYROX",
    form: { name: "Simulacro HYROX", when: "Sábado 8:00 a.m.", where: "Box Norte, Polanco", details: "8 estaciones y 8 km de carrera, por equipos.", price: "1", capacity: "6", holdSeconds: "20" },
  },
  {
    label: "Spinning",
    form: { name: "Spinning Latino", when: "Jueves 7:30 p.m.", where: "Ride Lab, Roma Norte", details: "Clase de 45 minutos con música latina.", price: "1", capacity: "6", holdSeconds: "20" },
  },
  {
    label: "Yoga",
    form: { name: "Vinyasa al amanecer", when: "Domingo 8:00 a.m.", where: "Terraza Juárez", details: "Trae tu tapete y una toalla.", price: "1", capacity: "6", holdSeconds: "20" },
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
      when: v.eventWhen(form.when),
      where: v.eventWhere(form.where),
      details: v.eventDetails(form.details),
      price: v.price(form.price),
      capacity: v.capacity(form.capacity),
      holdSeconds: v.holdSeconds(form.holdSeconds),
    }),
    [form]
  );
  const valid = Object.values(errors).every((e) => !e);

  const load = () =>
    fetch("/api/events")
      .then((r) => r.json())
      .then((j) => Array.isArray(j) && setEvents(j))
      .catch(() => {
        /* sin conexión: se conserva la lista anterior */
      });
  useEffect(() => {
    load();
    setOrigin(window.location.origin);
  }, []);

  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    t.submit();
    if (!valid) return;
    activarSonido(); // dentro del clic, para que el navegador permita el sonido al terminar
    setBusy(true);
    setServerError(null);
    let r: Response;
    let j: { message?: string; id?: string; adminToken?: string } & Record<string, unknown>;
    try {
      r = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: v.joinWhenWhere(form.when, form.where),
          details: form.details,
          price: Number(form.price),
          capacity: Number(form.capacity),
          holdSeconds: Number(form.holdSeconds),
        }),
      });
      j = await r.json().catch(() => ({}));
    } catch {
      setBusy(false);
      return setServerError("No se pudo conectar con el servidor. Revisa que esté encendido e intenta de nuevo.");
    }
    setBusy(false);
    if (!r.ok || !j.id) return setServerError(j.message ?? "No se pudo crear el evento.");
    if (j.adminToken) saveOrgKey(j.id, j.adminToken);
    sonidoAbrir(); // firma sonora de la marca: se abren las inscripciones
    setCreated(j as unknown as Ev);
    t.reset();
    load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hold = Number(form.holdSeconds);

  const PASOS = [
    { t: "Abre las inscripciones.", d: "Pon precio, lugares y tiempo para pagar; comparte el enlace o proyecta el QR.", marca: "border-2 border-indigo bg-amarillo text-indigo" },
    { t: "Cobra al apartar.", d: "A cada persona le llega un cobro CoDi al celular, con QR de respaldo.", marca: "border-2 border-dashed border-indigo bg-lila text-indigo-deep" },
    { t: "Confirma al pagar.", d: "Cuando Pey avisa del pago, el lugar se confirma en segundos.", marca: "border-2 border-indigo bg-indigo text-papel" },
  ];
  const ESTUDIO = [
    { Ic: IcCheck, t: "Solo cuentan los lugares pagados.", d: "Sin pago, el lugar vuelve a la fila." },
    { Ic: IcDescarga, t: "Cuentas claras.", d: "Cada pago en un CSV y los reembolsos en tu panel." },
    { Ic: IcLlave, t: "Tu panel, con tu llave.", d: "Solo entra quien tiene tu enlace de organizador." },
  ];
  const WRAP = "mx-auto w-full max-w-[1280px] px-6 md:px-10 lg:px-16";
  const H2 = "cond text-[28px] leading-[1] tracking-[-0.025em] text-indigo md:text-[36px]";
  const ANCLA = "rounded-full px-1 py-2 text-[15px] font-medium text-indigo underline-offset-[6px] decoration-2 decoration-indigo/30 hover:underline inline-flex min-h-11 items-center gap-1";

  return (
    <main className="min-h-dvh overflow-x-clip bg-amarillo text-tinta">
      {/* Encabezado */}
      <header className={`${WRAP} flex h-[72px] items-center justify-between gap-6 md:h-20`}>
        <a href="#" className="flex min-h-11 items-center rounded-full text-indigo" aria-label="Aparta, ir arriba">
          <LogoAparta className="text-[30px]" />
        </a>
        <nav aria-label="Secciones" className="hidden items-center gap-8 md:flex">
          <a href="#como-funciona" className={ANCLA}>Cómo funciona</a>
          <a href="#estudio" className={ANCLA}>Para el estudio</a>
          <a href="#eventos" className={ANCLA}>
            Tus eventos{events.length ? <span className="tabular-nums">({events.length})</span> : null}
          </a>
        </nav>
        <a href="#crear" className="btn btn--dark h-11 px-5 text-[15px]">
          Crear evento
        </a>
      </header>

      {/* Aviso: inscripciones abiertas */}
      {created && (
        <section className={`${WRAP} mt-4`} role="status" aria-live="polite">
          <div className="rise relative rounded-[28px] bg-papel text-indigo shadow-tarjeta">
            <div className="flex flex-wrap items-center gap-6 p-6 lg:p-10">
              <Turnito mood="tetoco" size={88} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <EstadoInscripciones abierto />
                <h2 className="cond mt-3 text-[36px] leading-[1] tracking-[-0.025em] lg:text-[48px]">¡Abriste las inscripciones de {created.name}!</h2>
                <p className="mt-2 text-[17px] text-tinta-soft">
                  {created.capacity} lugares a {mxn(created.price)}. Comparte el enlace o proyecta la pantalla con el QR.
                </p>
              </div>
            </div>
            <div className="perf perf--muescas" style={{ "--perf-bg": "var(--color-amarillo)" } as React.CSSProperties} />
            <div className="grid gap-6 p-6 md:grid-cols-3 md:gap-0 lg:px-10">
              <a href={`/pantalla/${created.id}`} target="_blank" rel="noreferrer" className="group rounded-2xl md:pr-6">
                <span className="cond flex items-center gap-2 text-[28px] group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
                  Abrir pantalla <IcExterno size={20} title="se abre en otra pestaña" />
                </span>
                <span className="mt-1 block text-[15px] text-tinta-soft">Para proyectar: lugares, fila y QR.</span>
              </a>
              <div className="min-w-0 md:border-l-2 md:border-dashed md:border-indigo/20 md:px-6">
                <span className="cond block text-[28px]">Enlace de inscripción</span>
                <span className="mt-1 block truncate text-[15px] text-tinta-soft">{origin}/e/{created.id}</span>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={`${origin}/e/${created.id}`} className="text-indigo" />
                  <ShareWhatsApp url={`${origin}/e/${created.id}`} eventName={created.name} />
                </div>
              </div>
              <Link href={`/panel/${created.id}`} className="group rounded-2xl md:border-l-2 md:border-dashed md:border-indigo/20 md:pl-6">
                <span className="cond block text-[28px] group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">Ir al panel</span>
                <span className="mt-1 block text-[15px] text-tinta-soft">Pagos, fila y asistentes que pagaron antes.</span>
              </Link>
            </div>
            {created.adminToken && origin && (
              <div className="mx-6 flex flex-wrap items-center gap-4 border-t border-indigo/15 py-5 lg:mx-10">
                <IcLlave size={26} className="text-indigo" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Guarda tu enlace de organizador</p>
                  <p className="text-[15px] text-tinta-soft">Abre tu panel desde otro dispositivo. No lo compartas: con él se cierran inscripciones y se ven pagos.</p>
                </div>
                <CopyButton text={panelUrl(origin, created.id, created.adminToken)} label="Copiar enlace de organizador" className="text-indigo" />
              </div>
            )}
            <div className="px-4 pb-4 lg:px-8 lg:pb-6">
              <button onClick={() => setCreated(null)} className="btn btn--ghost h-11 px-4 text-indigo">
                Crear otro evento
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Portada: la marca en grande, con Turnito dentro de la palabra, y por dónde empezar. */}
      <section className={`${WRAP} pb-10 pt-6 md:pt-10 lg:pb-14`} aria-labelledby="portada">
        <div className="flex items-start justify-between gap-6 text-[15px] leading-[1.35] text-indigo md:text-[17px]">
          <p className="max-w-[30ch] font-semibold">Pagas y es tuyo. Si no, pasa al siguiente.</p>
          <p className="hidden max-w-[24ch] text-right text-tinta-soft sm:block">Clases y talleres con cupo, pagados con CoDi.</p>
        </div>
        <h1 id="portada" className="mt-4 flex justify-center text-indigo md:mt-2">
          <LogoAparta className="text-[21vw] tracking-[-0.03em] lg:text-[268px]" />
        </h1>
        <nav aria-label="Para empezar" className="mt-8 flex flex-wrap items-center justify-center gap-3 md:mt-10">
          <a href="#crear" className="btn btn--primary h-14 px-7 text-[17px]">
            Crear un evento
          </a>
          <a href="#como-funciona" className="btn btn--outline h-14 px-7 text-[17px] text-indigo">
            Ver cómo funciona
          </a>
          <a href="#eventos" className="btn btn--outline h-14 px-7 text-[17px] text-indigo">
            Tus eventos{events.length ? <span className="tabular-nums">({events.length})</span> : null}
          </a>
        </nav>
      </section>

      {/* El boleto es la página: la idea en un objeto */}
      <section className={`${WRAP} grid items-center gap-12 pb-14 pt-10 md:pb-20 md:pt-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-16 lg:pb-24`}>
        <div>
          <h2 className="cond text-[44px] leading-[0.92] tracking-[-0.03em] text-indigo [text-wrap:balance] sm:text-[64px] lg:text-[80px]">
            El lugar se aparta pagando.
          </h2>
          <p className="mt-6 max-w-[36ch] text-[19px] leading-[1.45] text-tinta-soft lg:mt-8 lg:text-[21px]">
            Tus asistentes pagan desde la app de su banco con CoDi. Si alguien no paga a tiempo, su lugar pasa solo al siguiente de la fila.
          </p>
        </div>
        <div className="w-full max-w-[560px] lg:justify-self-end">
          <BoletoHero />
        </div>
      </section>

      <div className="perf perf--muescas" style={{ "--perf-bg": "var(--color-indigo)" } as React.CSSProperties} aria-hidden="true" />

      {/* Cómo funciona */}
      <section id="como-funciona" className={`${WRAP} scroll-mt-4 pt-14 md:pt-24 lg:pt-24`}>
        <h2 className={H2}>Cómo funciona</h2>
        <ol className="relative mt-12 grid gap-10 md:mt-16 md:grid-cols-3 md:gap-10 lg:gap-16">
          <div aria-hidden="true" className="absolute bottom-6 left-6 top-6 border-l-2 border-dashed border-indigo/25 md:bottom-auto md:left-6 md:right-0 md:top-6 md:border-l-0 md:border-t-2" />
          {PASOS.map((p, i) => (
            <li key={p.t} className="relative flex gap-5 md:block">
              <span className={`cond grid h-12 w-12 shrink-0 place-items-center rounded-full text-[22px] tabular-nums ${p.marca}`}>{i + 1}</span>
              <div className="md:mt-7">
                <h3 className="text-[20px] font-semibold leading-[1.25] text-tinta lg:text-[22px]">{p.t}</h3>
                <p className="mt-2 max-w-[34ch] text-[17px] leading-[1.45] text-tinta-soft">{p.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* La fila se mueve sola */}
      <section className="mt-16 bg-indigo py-14 text-amarillo md:mt-24 md:py-24 lg:mt-24 lg:py-24">
        <div className={`${WRAP} grid gap-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-center lg:gap-16`}>
          <div>
            <h2 className="cond text-[28px] leading-[1] tracking-[-0.025em] text-amarillo md:text-[36px]">La fila se mueve sola</h2>
            <p className="mt-5 max-w-[40ch] text-[17px] leading-[1.45] text-amarillo/70">
              Cada lugar apartado tiene un tiempo para pagarse. Si vence o alguien lo cede, pasa al primero de la fila y le llega su propio cobro. Tú no mueves nada.
            </p>
          </div>
          <FilaTimeline />
        </div>
      </section>

      {/* Para el estudio */}
      <section id="estudio" className={`${WRAP} grid scroll-mt-4 gap-8 pt-14 md:gap-10 md:pt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16 lg:pt-24`}>
        <div className="flex items-end justify-between gap-6 lg:block">
          <h2 className={H2}>Para el estudio</h2>
          <Turnito mood="pagado" size={88} className="shrink-0 text-indigo lg:mt-10" />
        </div>
        <ul>
          {ESTUDIO.map(({ Ic, t: titulo, d }, i) => (
            <li key={titulo} className={`flex gap-5 py-8 md:gap-8 ${i ? "border-t border-indigo/15" : "pt-0 md:pt-1"}`}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-lila-soft text-indigo">
                <Ic size={26} />
              </span>
              <div>
                <h3 className="text-[20px] font-semibold leading-[1.25] text-tinta lg:text-[22px]">{titulo}</h3>
                <p className="mt-2 max-w-[60ch] text-[17px] leading-[1.45] text-tinta-soft">{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Crea tu evento */}
      <section className={`${WRAP} grid gap-8 pt-14 md:gap-10 md:pt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16 lg:pt-24`}>
        {/* En escritorio esta columna acompaña al formulario: la vista previa se actualiza mientras escribes. */}
        <div className="lg:sticky lg:top-8 lg:self-start">
          <h2 className={H2}>Crea tu evento</h2>
          <p className="mt-4 max-w-[34ch] text-[17px] leading-[1.45] text-tinta-soft">
            Listo en un minuto: enlace, pantalla y panel.
          </p>
          <div className="mt-10 hidden lg:block">
            <VistaPrevia {...form} />
          </div>
        </div>

        <form id="crear" onSubmit={submit} noValidate className="scroll-mt-6 rounded-[28px] bg-papel text-tinta shadow-tarjeta">
          <div className="p-6 md:p-10">
            <p className="mb-3 text-[15px] font-semibold text-tinta-soft">Empieza con una plantilla</p>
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
                    className={`btn h-11 border-2 px-4 text-[15px] ${on ? "border-indigo bg-indigo text-papel" : "border-lila bg-papel text-indigo hover:border-indigo"}`}
                  >
                    {pl.label}
                  </button>
                );
              })}
            </div>

            <fieldset className="mt-10">
              <legend className="mb-4 flex items-center gap-3 text-[17px] font-bold text-indigo">
                <span className="cond grid h-8 w-8 place-items-center rounded-full bg-indigo text-[18px] text-papel">1</span> El evento
              </legend>
              <div className="grid gap-2">
                <Field label="Nombre" error={errors.name} showError={t.show("name")} counter={`${form.name.trim().length}/${v.LIMITS.nameMax}`}>
                  {(p) => <input {...p} className="field" value={form.name} onChange={set("name")} onBlur={() => t.touch("name")} placeholder="Ej. Pilates Reformer" maxLength={v.LIMITS.nameMax} />}
                </Field>
                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  <Field label="Cuándo" error={errors.when} showError={t.show("when")}>
                    {(p) => (
                      <input {...p} className="field" value={form.when} onChange={set("when")} onBlur={() => t.touch("when")} placeholder="Ej. Martes 7:00 a.m." maxLength={v.LIMITS.whenMax} />
                    )}
                  </Field>
                  <Field label="Dónde" error={errors.where} showError={t.show("where")}>
                    {(p) => (
                      <input {...p} className="field" value={form.where} onChange={set("where")} onBlur={() => t.touch("where")} placeholder="Ej. Estudio Core, Condesa" maxLength={v.LIMITS.whereMax} />
                    )}
                  </Field>
                </div>
                <Field
                  label="Detalles (opcional)"
                  hint="Nivel, duración o qué traer."
                  error={errors.details}
                  showError={t.show("details")}
                  counter={`${form.details.trim().length}/${v.LIMITS.detailsMax}`}
                >
                  {(p) => (
                    <textarea
                      {...p}
                      rows={2}
                      className="field resize-none"
                      value={form.details}
                      onChange={set("details")}
                      onBlur={() => t.touch("details")}
                      placeholder="Ej. Nivel intermedio. Trae calcetas antiderrapantes."
                      maxLength={v.LIMITS.detailsMax}
                    />
                  )}
                </Field>
              </div>
            </fieldset>
          </div>

          <div className="perf perf--muescas" style={{ "--perf-bg": "var(--color-amarillo)" } as React.CSSProperties} aria-hidden="true" />

          <fieldset className="p-6 md:p-10">
            <legend className="sr-only">Cupo y pago</legend>
            <p className="mb-4 flex items-center gap-3 text-[17px] font-bold text-indigo" aria-hidden="true">
              <span className="cond grid h-8 w-8 place-items-center rounded-full bg-indigo text-[18px] text-papel">2</span> Cupo y pago
            </p>
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-4">
              <Field label="Precio por lugar" error={errors.price} showError={t.show("price")}>
                {(p) => (
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-tinta-soft">$</span>
                    <input {...p} className="field tabular-nums" style={{ paddingLeft: "2rem" }} inputMode="decimal" value={form.price} onChange={set("price")} onBlur={() => t.touch("price")} />
                  </div>
                )}
              </Field>
              <Field label="Lugares" error={errors.capacity} showError={t.show("capacity")}>
                {(p) => <input {...p} className="field tabular-nums" inputMode="numeric" value={form.capacity} onChange={set("capacity")} onBlur={() => t.touch("capacity")} />}
              </Field>
            </div>

            <div className="mt-2">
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
                      style={{ borderRadius: 16 }}
                      className={`btn min-w-0 flex-col gap-1 border-2 px-1.5 py-3 ${on ? "border-indigo bg-indigo text-papel" : "border-lila bg-papel text-indigo hover:border-indigo"}`}
                    >
                      <span className="cond text-[24px] tabular-nums">{o.label}</span>
                      <span className={`text-[11px] font-medium leading-tight sm:text-[13px] ${on ? "text-papel/80" : "text-tinta-soft"}`}>{o.note}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4">
                <Field
                  label="O escribe los segundos"
                  hint={
                    !errors.holdSeconds && hold < 420
                      ? "Modo demo: en un evento real usa 7 min o más."
                      : undefined
                  }
                  error={errors.holdSeconds}
                  showError={t.show("holdSeconds")}
                >
                  {(p) => <input {...p} className="field tabular-nums" inputMode="numeric" value={form.holdSeconds} onChange={set("holdSeconds")} onBlur={() => t.touch("holdSeconds")} />}
                </Field>
              </div>
            </div>
          </fieldset>

          <div className="perf perf--muescas" style={{ "--perf-bg": "var(--color-amarillo)" } as React.CSSProperties} aria-hidden="true" />

          <div className="p-6 md:px-10 md:pb-10 md:pt-8">
            {serverError && (
              <p role="alert" className="mb-4 flex items-center gap-2 rounded-2xl bg-naranja/12 px-4 py-3 font-semibold text-error">
                <IcAviso size={18} /> {serverError}
              </p>
            )}
            <button disabled={busy} className="btn btn--primary cond h-16 w-full text-[28px]">
              {busy ? "Abriendo…" : "Abrir inscripciones"}
            </button>
          </div>
        </form>
      </section>

      {/* Tus eventos */}
      <section id="eventos" className={`${WRAP} scroll-mt-4 pb-14 pt-14 md:pb-24 md:pt-24 lg:pb-24 lg:pt-24`}>
        <h2 className={H2}>Tus eventos</h2>
        {events.length === 0 ? (
          <div className="mt-8 flex items-center gap-5 rounded-[20px] border-2 border-dashed border-indigo/25 p-6 md:p-8">
            <Turnito mood="dormido" size={64} className="shrink-0 text-indigo" />
            <p className="max-w-[48ch] text-[17px] text-tinta-soft">Aún no hay eventos. Crea uno y aquí tendrás su pantalla, su panel y su enlace.</p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-5 md:mt-10">
            {events.map((ev) => {
              const abierto = ev.status === "abierto";
              return (
                <li
                  key={ev.id}
                  className={`relative flex flex-col rounded-[20px] md:flex-row ${abierto ? "bg-papel shadow-tarjeta" : "border-2 border-dashed border-indigo/25"}`}
                >
                  <div className="min-w-0 flex-1 p-5 md:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="cond truncate text-[28px] leading-[1.05] text-indigo md:text-[32px]">{ev.name}</p>
                        <p className="mt-1 text-[17px] text-tinta">{ev.description}</p>
                        {ev.details && <p className="mt-1 text-[15px] text-tinta-soft">{ev.details}</p>}
                        <p className="mt-1 text-[15px] text-tinta-soft">
                          <span className="tabular-nums">{mxn(ev.price)}</span> por lugar, {ev.capacity} {ev.capacity === 1 ? "lugar" : "lugares"}. Creado {hora(ev.created_at).replace(/\.$/, "")}.
                        </p>
                      </div>
                      <EstadoInscripciones abierto={abierto} className="text-sm" />
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <a href={`/pantalla/${ev.id}`} target="_blank" rel="noreferrer" className="btn btn--dark h-11 px-4 text-[15px]">
                        Pantalla <IcExterno size={15} title="se abre en otra pestaña" />
                      </a>
                      <Link href={`/panel/${ev.id}`} className="btn btn--outline h-11 px-4 text-[15px] text-indigo">
                        Panel
                      </Link>
                      <a href={`/e/${ev.id}`} target="_blank" rel="noreferrer" className="btn btn--outline h-11 px-4 text-[15px] text-indigo">
                        Inscripción <IcExterno size={15} title="se abre en otra pestaña" />
                      </a>
                    </div>
                  </div>
                  {/* Talón con el código */}
                  <div className="relative flex items-center justify-between gap-4 border-t-2 border-dashed border-indigo/20 px-5 py-4 md:w-[176px] md:flex-col md:items-start md:justify-center md:border-l-2 md:border-t-0 md:px-7 md:py-7">
                    <span aria-hidden="true" className="absolute -left-[13px] -top-[13px] h-6 w-6 rounded-full bg-amarillo md:-left-[13px] md:-top-[13px]" />
                    <span aria-hidden="true" className="absolute -right-[13px] -top-[13px] h-6 w-6 rounded-full bg-amarillo md:-bottom-[13px] md:-left-[13px] md:right-auto md:top-auto" />
                    <span className="text-[13px] font-semibold text-tinta-soft">Código</span>
                    <span className="cond text-[30px] tabular-nums tracking-[0.02em] text-indigo">{ev.id.toUpperCase()}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Pie */}
      <footer className={`${WRAP} pb-10`}>
        <div className="perf" aria-hidden="true" />
        <p className="pt-6 text-[15px] text-tinta-soft">Hecho por Dúo Binario para Hackatón México 2026, con Pey y CoDi.</p>
      </footer>
    </main>
  );
}
