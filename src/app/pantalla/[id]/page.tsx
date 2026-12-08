"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useEffect, useRef, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import type { EventSnapshot } from "@/lib/aparta";
import { clock, mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { activarSonido, sonidoAbrir, sonidoCascada, sonidoCerrar, sonidoPago, sonidoVencio } from "@/lib/sonido";
import { EstadoInscripciones, TopNav, NoEncontrado } from "@/components/ui";
import { IcCampana, IcFila, IcSilencio } from "@/components/Iconos";

type Note = { id: number; text: string; tone: "ok" | "free" | "move" };

// Pantalla grande del evento: el tablero de "¿Quién sigue?".
export default function Pantalla({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { snap, now, connected, notFound } = useEventStream(id);
  // Sonidos y avisos pendientes: se cancelan al salir de la pantalla.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const [origin, setOrigin] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [sound, setSound] = useState(false);
  const soundRef = useRef(false);
  const prev = useRef<EventSnapshot | null>(null);

  useEffect(() => setOrigin(window.location.origin), []);

  // Narrar los cambios comparando la foto anterior con la nueva.
  useEffect(() => {
    if (!snap) return;
    const before = new Map((prev.current?.holds ?? []).map((h) => [h.id, h.status]));
    const fresh: Note[] = [];
    if (prev.current) {
      for (const h of snap.holds) {
        const was = before.get(h.id);
        if (was === h.status) continue;
        if (h.status === "pagado" && h.source !== "manual") {
          const s = h.confirmMs != null ? ` Confirmado en ${Math.max(1, Math.round(h.confirmMs / 1000))} s.` : "";
          fresh.push({ id: Math.random(), text: `${h.name} pagó con CoDi.${s}`, tone: "ok" });
        }
        if (h.status === "liberado") fresh.push({ id: Math.random(), text: `${h.name} ya no puede ir. Su lugar pasa al siguiente.`, tone: "free" });
        if (h.status === "expirado") fresh.push({ id: Math.random(), text: `${h.name} no pagó a tiempo. Su lugar se libera.`, tone: "free" });
        if (h.status === "cancelado") fresh.push({ id: Math.random(), text: `${h.name} cedió su lugar.`, tone: "free" });
        if (!was && h.source === "cascada") fresh.push({ id: Math.random(), text: `Le toca a ${h.name}${h.name.endsWith(".") ? "" : "."} Ya tiene su cobro CoDi.`, tone: "move" });
      }
    }
    // La pantalla también suena cuando el organizador abre o cierra las inscripciones.
    if (prev.current && soundRef.current && prev.current.event.status !== snap.event.status) {
      if (snap.event.status === "abierto") sonidoAbrir();
      else sonidoCerrar();
    }
    prev.current = snap;
    if (fresh.length && soundRef.current) {
      // Un sonido por cambio, en orden: vence → pasa a la fila → paga.
      fresh.forEach((f, i) =>
        timers.current.push(setTimeout(() => (f.tone === "ok" ? sonidoPago() : f.tone === "move" ? sonidoCascada() : sonidoVencio()), i * 450))
      );
    }
    if (fresh.length) {
      setNotes((n) => [...n, ...fresh].slice(-2));
      fresh.forEach((f) => timers.current.push(setTimeout(() => setNotes((n) => n.filter((x) => x.id !== f.id)), 5500)));
    }
  }, [snap]);

  if (notFound) return <NoEncontrado titulo="Este evento no existe" detalle="Revisa el enlace de la pantalla." />;
  if (!snap) return <div className="grid min-h-dvh place-items-center text-2xl text-papel/70">Cargando el tablero…</div>;
  const { event } = snap;
  const joinUrl = `${origin}/e/${event.id}`;

  const abierto = event.status === "abierto";
  const confirmed = snap.stats.confirmed;
  const pending = snap.seats.filter((x) => x.state === "pendiente").length;

  const enFila = snap.waitlist.length;
  const visibles = snap.waitlist.slice(0, 5);
  // Columnas según el cupo: pocos lugares, boletos más grandes.
  const cols = snap.seats.length <= 4 ? "xl:grid-cols-2" : snap.seats.length <= 9 ? "xl:grid-cols-3" : "xl:grid-cols-4";
  const compacto = snap.seats.length > 6;

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <CascadaFondo tone="oscuro" />

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-papel/10 px-[clamp(1.5rem,3.5vw,4.5rem)] py-3">
        <TopNav eventId={event.id} current="pantalla" />
        <button
          onClick={() => {
            const next = !sound && activarSonido();
            setSound(next);
            soundRef.current = next;
            if (next) sonidoPago();
          }}
          aria-pressed={sound}
          className={`btn px-4 py-2 text-sm ${sound ? "bg-papel text-indigo" : "btn--quiet"}`}
        >
          {sound ? <IcCampana size={17} /> : <IcSilencio size={17} />}
          {sound ? "Sonido activado" : "Activar sonido"}
        </button>
      </div>

      <div className="relative grid flex-1 grid-cols-1 gap-[clamp(2rem,4vw,5rem)] px-[clamp(1.5rem,3.5vw,4.5rem)] py-[clamp(1.5rem,4vh,3.5rem)] lg:grid-cols-[minmax(0,1fr)_clamp(300px,25vw,440px)]">
        <section className="flex min-w-0 flex-col">
          <header>
            <h1 className="cond text-[clamp(3rem,9vh,7.5rem)] tracking-[-0.03em]">{event.name}</h1>
            <p className="mt-[clamp(0.5rem,1.4vh,1rem)] text-[clamp(1.25rem,2.8vh,2rem)] text-papel/75">
              {event.description}
              <span className="mx-3 text-papel/35" aria-hidden="true">/</span>
              <span className="whitespace-nowrap font-semibold text-papel">{mxn(event.price)} por lugar</span>
            </p>
            {event.details && <p className="mt-[clamp(0.25rem,0.8vh,0.5rem)] max-w-[60ch] text-[clamp(1rem,2.2vh,1.5rem)] text-papel/70">{event.details}</p>}
            <div className="mt-[clamp(1rem,3vh,2rem)] flex flex-wrap items-center gap-x-[clamp(1.25rem,2.4vw,2.5rem)] gap-y-3 text-[clamp(1.125rem,2.5vh,1.75rem)]" aria-label="Resumen">
              <Cuenta forma="pagado" n={confirmed} texto={`de ${event.capacity} pagados`} />
              <Cuenta forma="pagando" n={pending} texto="pagando" />
              <Cuenta forma="libre" n={snap.free} texto={snap.free === 1 ? "libre" : "libres"} />
              <EstadoInscripciones abierto={abierto} dark className="text-[clamp(0.95rem,2vh,1.25rem)]" />
            </div>
          </header>

          <ol className={`mt-[clamp(1.5rem,4.5vh,3.5rem)] grid grid-cols-1 gap-[clamp(0.75rem,1.8vh,1.5rem)] ${cols}`} aria-label="Lugares">
            {snap.seats.map((s, i) => (
              <li key={"holdId" in s ? `h${s.holdId}` : `f${i}`} className="lift min-w-0">
                <Seat n={i + 1} seat={s} now={now} compacto={compacto} />
              </li>
            ))}
          </ol>

          {/* Avisos: un renglón por cambio, se leen de lejos y se van solos. */}
          <div className="flex min-h-[clamp(5rem,12vh,8rem)] flex-1 flex-col items-start justify-end gap-2 pt-6" aria-live="polite">
            {notes.map((n) => (
              <p
                key={n.id}
                className={`animate-pop flex max-w-full items-center gap-4 rounded-[20px] py-2.5 pl-3 pr-7 text-[clamp(1.375rem,3.2vh,2.25rem)] font-bold leading-tight shadow-flotante ${
                  n.tone === "ok" ? "bg-papel text-indigo" : n.tone === "free" ? "bg-indigo-deep text-papel" : "grad-lila text-indigo-deep"
                }`}
              >
                <Turnito mood={n.tone === "ok" ? "pagado" : n.tone === "free" ? "dormido" : "tetoco"} size={52} className="shrink-0" />
                {n.text}
              </p>
            ))}
          </div>

          <p className="pt-[clamp(1rem,2.5vh,2rem)] text-[clamp(1.25rem,2.8vh,2rem)] text-papel/80">
            La fila ya recuperó{" "}
            <span key={snap.stats.recovered} className="cond animate-pop inline-block align-baseline text-[clamp(2.5rem,6vh,4.5rem)] tabular-nums text-naranja">
              {mxn(snap.stats.recovered)}
            </span>{" "}
            de lugares que se iban a quedar vacíos
          </p>
        </section>

        <aside className="flex min-w-0 flex-col gap-[clamp(1.5rem,4vh,3rem)]">
          <div>
            <div className="flex items-end justify-between gap-4">
              <h2 className="cond text-[clamp(2.5rem,6vh,4.25rem)]">¿Quién sigue?</h2>
              <Turnito mood={enFila ? "espera" : "dormido"} size={64} className="shrink-0 text-papel" />
            </div>
            <ol className="mt-[clamp(0.75rem,2vh,1.5rem)] space-y-[clamp(0.5rem,1.2vh,0.75rem)]" aria-label="Fila de espera">
              {enFila === 0 && <li className="text-[clamp(1.125rem,2.4vh,1.5rem)] text-papel/70">Nadie en la fila por ahora.</li>}
              {visibles.map((w) => (
                <li
                  key={w.id}
                  className={`ticket animate-pop flex h-[clamp(3.5rem,8vh,5rem)] items-center ${w.position === 1 ? "" : "ticket--pending"}`}
                  style={{ ["--cut" as string]: "clamp(52px,6vh,68px)", ["--notch" as string]: "8px" }}
                >
                  <span className="cond grid w-[clamp(52px,6vh,68px)] shrink-0 place-items-center text-[clamp(1.75rem,4vh,2.5rem)] tabular-nums">{w.position}</span>
                  <span className="min-w-0 flex-1 truncate pl-5 pr-4 text-[clamp(1.25rem,3vh,1.875rem)] font-semibold">{w.name}</span>
                  {w.position === 1 && <span className="mr-5 shrink-0 text-[clamp(0.95rem,2vh,1.25rem)] font-semibold text-indigo">Sigue</span>}
                </li>
              ))}
              {enFila > visibles.length && (
                <li className="pl-2 text-[clamp(1rem,2.2vh,1.375rem)] text-papel/70">Y {enFila - visibles.length} más esperando</li>
              )}
            </ol>
          </div>

          <div className="lift mt-auto">
            <div className="ticket-v px-6 pb-6 pt-[clamp(1.25rem,3vh,2rem)] text-center" style={{ ["--cuty" as string]: "calc(100% - clamp(96px,13vh,124px))" }}>
              <p className="cond text-[clamp(2rem,4.6vh,3.25rem)] text-indigo">{abierto ? (snap.free > 0 ? "Toma tu lugar" : "Fórmate en la fila") : "Inscripciones cerradas"}</p>
              {origin && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/qr?text=${encodeURIComponent(joinUrl)}`}
                  alt="Código QR para apartar un lugar"
                  className={`mx-auto mt-[clamp(0.5rem,1.5vh,1rem)] aspect-square w-[clamp(160px,27vh,300px)] ${abierto ? "" : "opacity-20"}`}
                />
              )}
              <ol className="mt-[clamp(1.75rem,4.5vh,2.75rem)] grid grid-cols-3 gap-2 text-[clamp(0.95rem,2vh,1.25rem)] font-semibold text-tinta">
                {["Escanea", "Aparta", "Paga en tu banco"].map((t, i) => (
                  <li key={t} className="flex flex-col items-center gap-1.5">
                    <span className="cond grid h-[clamp(1.75rem,3.6vh,2.25rem)] w-[clamp(1.75rem,3.6vh,2.25rem)] place-items-center rounded-full bg-indigo text-[clamp(1rem,2.2vh,1.375rem)] text-papel">{i + 1}</span>
                    <span className="leading-tight">{t}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          {!connected && <p className="text-base text-amarillo">Reconectando con el servidor…</p>}
        </aside>
      </div>
    </main>
  );
}

/** Conteo del resumen con la forma del boleto que representa: sólido, lila o punteado. */
function Cuenta({ forma, n, texto }: { forma: "pagado" | "pagando" | "libre"; n: number; texto: string }) {
  const marca =
    forma === "pagado" ? "bg-papel" : forma === "pagando" ? "bg-lila" : "border-2 border-dashed border-papel/60";
  return (
    <span className="inline-flex items-baseline gap-2.5">
      <span className={`inline-block h-[0.8em] w-[1.15em] translate-y-[0.05em] rounded-[4px] ${marca}`} aria-hidden="true" />
      <span className="cond text-[1.6em] tabular-nums">{n}</span>
      <span className="text-papel/80">{texto}</span>
    </span>
  );
}

function Seat({ n, seat, now, compacto }: { n: number; seat: EventSnapshot["seats"][number]; now: number; compacto: boolean }) {
  const alto = compacto ? "h-[clamp(84px,11vh,120px)]" : "h-[clamp(104px,15vh,164px)]";
  const nombre = compacto ? "text-[clamp(1.5rem,3.4vh,2.5rem)]" : "text-[clamp(2rem,4.8vh,3.5rem)]";
  const corte = { ["--cut" as string]: "clamp(64px,8.5vh,104px)", ["--notch" as string]: "12px" };
  const stub = (
    <div className="grid w-[clamp(64px,8.5vh,104px)] shrink-0 place-items-center">
      <span className={`cond tabular-nums ${compacto ? "text-[clamp(1.75rem,4vh,2.75rem)]" : "text-[clamp(2.25rem,5.5vh,4rem)]"}`}>{n}</span>
    </div>
  );

  if (seat.state === "libre")
    return (
      <div className={`ticket ticket--free flex ${alto} items-center`} style={corte}>
        {stub}
        <div className="min-w-0 pl-[clamp(1rem,2vw,2rem)]">
          <p className={`cond ${nombre} text-papel/90`}>Libre</p>
          <p className="mt-1 text-[clamp(1rem,2.2vh,1.375rem)] text-papel/70">Escanea el QR para apartarlo</p>
        </div>
      </div>
    );

  if (seat.state === "pagado")
    return (
      <div className={`ticket flex ${alto} items-center overflow-hidden`} style={corte}>
        {stub}
        <div className="min-w-0 flex-1 pl-[clamp(1rem,2vw,2rem)]">
          <p className={`cond truncate ${nombre} text-indigo`}>{seat.name}</p>
          <p className="mt-1 truncate text-[clamp(1rem,2.2vh,1.375rem)] text-tinta-soft">
            {seat.source === "cascada" ? "Llegó desde la fila" : seat.source === "manual" ? "Pagó antes" : "Confirmado"}
          </p>
        </div>
        {seat.source !== "manual" && (
          // Envoltorio: .sello no está en una capa y le ganaría a max-sm:hidden. En celular, "Confirmado" ya lo dice.
          <span className="shrink-0 max-sm:hidden">
            <span className={`sello sello--in mr-[clamp(1rem,2vw,2rem)] ${compacto ? "text-[clamp(1.25rem,2.6vh,1.75rem)]" : "text-[clamp(1.5rem,3.4vh,2.5rem)]"}`} role="img" aria-label="Pagado">
              PAGADO
            </span>
          </span>
        )}
      </div>
    );

  const total = seat.expiresAt - seat.createdAt;
  const left = Math.max(0, seat.expiresAt - now);
  const pct = total > 0 ? (left / total) * 100 : 0;
  const deFila = seat.source === "cascada";
  return (
    <div className={`ticket ticket--pending flex ${alto} items-center text-indigo-deep ${deFila ? "from-queue" : ""}`} style={corte}>
      {stub}
      <div className="min-w-0 flex-1 pl-[clamp(1rem,2vw,2rem)] pr-[clamp(1rem,2vw,2rem)]">
        <div className="flex items-baseline justify-between gap-4">
          <p className={`cond truncate ${nombre}`}>{seat.name}</p>
          <p className={`cond shrink-0 tabular-nums ${nombre}`}>{clock(left)}</p>
        </div>
        <p className="mt-1 flex items-center gap-2 truncate text-[clamp(1rem,2.2vh,1.375rem)] font-semibold">
          {deFila && <IcFila size={20} className="shrink-0" />}
          {deFila ? "Viene de la fila" : "Pagando con CoDi"}
        </p>
        <div className="drain mt-[clamp(0.4rem,1vh,0.75rem)]" style={{ height: 8 }}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
