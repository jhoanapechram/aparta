"use client";
import CascadaFondo from "@/components/CascadaFondo";
import { use, useEffect, useRef, useState } from "react";
import { useEventStream } from "@/lib/useEventStream";
import type { EventSnapshot } from "@/lib/aparta";
import { clock, mxn } from "@/lib/format";
import Turnito from "@/components/Turnito";
import { activarSonido, sonidoCascada, sonidoPago, sonidoVencio } from "@/lib/sonido";
import { EstadoInscripciones, TopNav, NoEncontrado } from "@/components/ui";
import { IcCampana, IcSilencio } from "@/components/Iconos";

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
          const s = h.confirmMs != null ? ` en ~${Math.max(1, Math.round(h.confirmMs / 1000))} s` : "";
          fresh.push({ id: Math.random(), text: `${h.name} pagó: confirmado por CoDi${s}`, tone: "ok" });
        }
        if (h.status === "liberado") fresh.push({ id: Math.random(), text: `${h.name} ya no puede ir. Su lugar pasa a la fila`, tone: "free" });
        if (h.status === "expirado") fresh.push({ id: Math.random(), text: `${h.name} no pagó a tiempo. Su lugar se libera`, tone: "free" });
        if (h.status === "cancelado") fresh.push({ id: Math.random(), text: `${h.name} cedió su lugar`, tone: "free" });
        if (!was && h.source === "cascada") fresh.push({ id: Math.random(), text: `Sigue ${h.name}: le llegó el cobro a su celular`, tone: "move" });
      }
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
  if (!snap) return <div className="grid min-h-dvh place-items-center text-papel/70">Cargando el tablero…</div>;
  const { event } = snap;
  const joinUrl = `${origin}/e/${event.id}`;

  const abierto = event.status === "abierto";
  const confirmed = snap.stats.confirmed;
  const pending = snap.seats.filter((x) => x.state === "pendiente").length;

  return (
    <main className="relative isolate min-h-dvh overflow-hidden">
      <CascadaFondo tone="oscuro" />

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-papel/10 px-8 py-3 lg:px-12">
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

      <div className="relative grid grid-cols-1 gap-10 p-8 lg:grid-cols-[1fr_360px] lg:p-12 lg:pt-8">
      <section className="flex min-w-0 flex-col">
        <header>
          <EstadoInscripciones abierto={abierto} className="text-lg" />
          <h1 className="cond mt-4 text-6xl lg:text-8xl">{event.name}</h1>
          <p className="mt-3 text-2xl text-papel/80">{event.description}</p>
          <div className="mt-6 flex flex-wrap gap-3 text-lg" aria-label="Resumen">
            <span className="rounded-full grad-naranja px-5 py-2 font-bold text-tinta">{mxn(event.price)} por lugar</span>
            <span className="rounded-full grad-papel px-5 py-2 font-bold text-indigo">
              <span className="cond text-2xl tabular-nums">{snap.free}</span> libres
            </span>
            <span className="rounded-full grad-lila px-5 py-2 font-bold text-indigo">
              <span className="cond text-2xl tabular-nums">{pending}</span> pagando
            </span>
            <span className="rounded-full border-2 border-papel/40 px-5 py-2 font-bold">
              <span className="cond text-2xl tabular-nums">{confirmed}</span>/{event.capacity} confirmados
            </span>
          </div>
        </header>

        <ol className="mt-10 grid grid-cols-1 gap-5 xl:grid-cols-2" aria-label="Lugares">
          {snap.seats.map((s, i) => (
            <li key={"holdId" in s ? `h${s.holdId}` : `f${i}`}>
              <Seat n={i + 1} seat={s} now={now} />
            </li>
          ))}
        </ol>

        <div className="mt-6 flex min-h-[120px] flex-col items-start gap-2" aria-live="polite">
          {notes.map((n) => (
            <p
              key={n.id}
              className={`animate-pop flex items-center gap-3 rounded-2xl py-2 pl-3 pr-6 text-2xl font-bold ${
                n.tone === "ok" ? "bg-papel text-indigo" : n.tone === "free" ? "bg-papel/10 text-papel ring-1 ring-papel/20" : "grad-lila text-indigo"
              }`}
            >
              <Turnito mood={n.tone === "ok" ? "pagado" : n.tone === "free" ? "dormido" : "tetoco"} size={44} />
              {n.text}
            </p>
          ))}
        </div>

        <p className="mt-auto pt-6 text-2xl text-papel/85">
          La fila ya recuperó{" "}
          <span key={snap.stats.recovered} className="cond animate-pop inline-block align-baseline text-5xl text-naranja">
            {mxn(snap.stats.recovered)}
          </span>{" "}
          de lugares que se iban a quedar vacíos
        </p>
      </section>

      <aside className="flex flex-col gap-8">
        <div>
          <div className="flex items-end justify-between">
            <h2 className="cond text-5xl">¿Quién sigue?</h2>
            <Turnito mood={snap.waitlist.length ? "espera" : "dormido"} size={64} className="text-papel" />
          </div>
          <ol className="mt-5 space-y-3" aria-label="Fila de espera">
            {snap.waitlist.length === 0 && <li className="text-lg text-papel/60">Nadie en la fila por ahora.</li>}
            {snap.waitlist.map((w) => (
              <li key={w.id} className="ticket animate-pop flex h-16 items-center" style={{ ["--cut" as string]: "56px", ["--notch" as string]: "8px" }}>
                <span className="cond grid w-14 place-items-center text-3xl">{w.position}</span>
                <span className="truncate pl-5 pr-4 text-xl font-semibold">{w.name}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="ticket-v float mt-auto p-6 text-center" style={{ ["--cuty" as string]: "calc(100% - 96px)" }}>
          <p className="cond text-4xl">{abierto ? (snap.free > 0 ? "Toma tu lugar" : "Fórmate en la fila") : "Inscripciones cerradas"}</p>
          {origin && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/qr?text=${encodeURIComponent(joinUrl)}`} alt="Código QR para apartar un lugar" className={`mx-auto mt-3 w-52 ${abierto ? "" : "opacity-20"}`} />
          )}
          <ol className="mt-7 grid grid-cols-3 gap-1 text-sm text-tinta">
            {["Escanea", "Aparta", "Paga en tu banco"].map((t, i) => (
              <li key={t} className="flex flex-col items-center gap-1">
                <span className="cond grid h-7 w-7 place-items-center rounded-full grad-naranja text-base text-tinta">{i + 1}</span>
                <span className="leading-tight">{t}</span>
              </li>
            ))}
          </ol>
        </div>
        {!connected && <p className="text-sm text-amarillo">Reconectando con el servidor…</p>}
      </aside>
      </div>
    </main>
  );
}

function Seat({ n, seat, now }: { n: number; seat: EventSnapshot["seats"][number]; now: number }) {
  const stub = (
    <div className="grid w-[78px] shrink-0 place-items-center">
      <span className="cond text-5xl">{n}</span>
    </div>
  );

  if (seat.state === "libre")
    return (
      <div className="ticket ticket--free breathe flex h-32 items-center">
        {stub}
        <div className="pl-6">
          <p className="text-2xl font-semibold">Libre</p>
          <p className="text-base text-papel/70">Escanea el QR para apartarlo</p>
        </div>
      </div>
    );

  if (seat.state === "pagado")
    return (
      <div className="ticket flex h-32 items-center overflow-hidden">
        {stub}
        <div className="min-w-0 flex-1 pl-6">
          <p className="cond truncate text-4xl">{seat.name}</p>
          <p className="mt-1 text-base text-tinta-soft">{seat.source === "cascada" ? "Llegó desde la fila" : seat.source === "manual" ? "Pagó antes" : "Confirmado"}</p>
        </div>
        {seat.source !== "manual" && (
          <span className="sello sello--in mr-6 text-3xl" role="img" aria-label="Pagado">
            PAGADO
          </span>
        )}
      </div>
    );

  const total = seat.expiresAt - seat.createdAt;
  const left = Math.max(0, seat.expiresAt - now);
  const pct = total > 0 ? (left / total) * 100 : 0;
  return (
    <div className={`ticket ticket--pending flex h-32 items-center ${seat.source === "cascada" ? "from-queue" : ""}`}>
      {stub}
      <div className="min-w-0 flex-1 px-6">
        <div className="flex items-baseline justify-between gap-4">
          <p className="cond truncate text-4xl">{seat.name}</p>
          <p className="cond text-4xl tabular-nums">{clock(left)}</p>
        </div>
        <p className="mt-1 text-base">{seat.source === "cascada" ? "Viene de la fila. Pagando…" : "Pagando…"}</p>
        <div className="drain mt-2">
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
