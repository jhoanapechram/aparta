"use client";
import { useEffect, useState } from "react";
import { mxn } from "@/lib/format";
import { SelloMarca } from "@/components/Marca";

type Ev = { id: string; name: string; price: number; capacity: number; hold_seconds: number; status: string };

const DEMO = {
  name: "Taller de Tacos al Pastor",
  description: "Sábado 10:00 · Cocina Abierta, Roma Norte",
  price: 1,
  capacity: 6,
  holdSeconds: 20,
};

export default function Home() {
  const [form, setForm] = useState(DEMO);
  const [events, setEvents] = useState<Ev[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => fetch("/api/events").then((r) => r.json()).then(setEvents);
  useEffect(() => {
    load();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setError(j.message ?? "Error");
    load();
  }

  const input = "rounded-lg bg-talavera-deep border border-papel/20 px-3 py-2 focus:outline-none focus:border-boleto";
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <header className="flex items-center gap-5">
        <SelloMarca size={110} className="shrink-0 text-papel" />
        <div>
          <h1 className="cond text-6xl text-boleto">Aparta</h1>
          <p className="mt-1 text-xl text-papel/85">Pagas y es tuyo. Si no, pasa al siguiente.</p>
        </div>
      </header>

      <form onSubmit={submit} className="mt-8 grid gap-4 rounded-2xl border border-papel/20 bg-talavera-deep p-6 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-papel/75">Evento, clase o taller</span>
          <input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-papel/75">Cuándo y dónde</span>
          <input className={input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-papel/75">Precio por lugar (MXN)</span>
          <input className={input} type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-papel/75">Lugares</span>
          <input className={input} type="number" min={1} max={100} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-papel/75">Segundos para pagar</span>
          <input className={input} type="number" min={10} value={form.holdSeconds} onChange={(e) => setForm({ ...form, holdSeconds: Number(e.target.value) })} />
          {form.holdSeconds < 420 && (
            <span className="text-xs text-boleto">Modo demo. En producción usa 420 s o más: el cobro CoDi dura mínimo 360 s.</span>
          )}
        </label>
        <div className="flex items-end">
          <button disabled={busy} className="cond w-full rounded-lg bg-boleto px-4 py-3 text-2xl text-tinta hover:bg-boleto-deep disabled:opacity-50">
            {busy ? "Creando…" : "Abrir inscripciones"}
          </button>
        </div>
        {error && <p className="text-red-300 sm:col-span-2">{error}</p>}
      </form>

      <h2 className="mt-10 text-lg font-semibold">Eventos</h2>
      <ul className="mt-3 divide-y divide-papel/15 rounded-2xl border border-papel/20">
        {events.length === 0 && <li className="p-4 text-papel/75">Aún no hay eventos.</li>}
        {events.map((ev) => (
          <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="font-medium">{ev.name}</div>
              <div className="text-sm text-papel/75">
                {mxn(ev.price)} por lugar, {ev.capacity} lugares, {ev.hold_seconds} s para pagar{ev.status === "cerrado" ? ", cerrado" : ""}
              </div>
            </div>
            <div className="flex gap-2 text-sm">
              <a className="rounded-lg bg-talavera-soft px-3 py-1.5 hover:bg-talavera-soft/70" href={`/pantalla/${ev.id}`} target="_blank">Pantalla</a>
              <a className="rounded-lg bg-talavera-soft px-3 py-1.5 hover:bg-talavera-soft/70" href={`/e/${ev.id}`} target="_blank">Inscripción</a>
              <a className="rounded-lg bg-talavera-soft px-3 py-1.5 hover:bg-talavera-soft/70" href={`/panel/${ev.id}`} target="_blank">Panel</a>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
