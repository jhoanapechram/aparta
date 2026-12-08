"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { SelloMarca } from "./Marca";

/** Asterisco de ocho brazos: el motivo gráfico de la marca. */
export function Asterisco({ size = 120, color = "currentColor", className, spin = false }: { size?: number; color?: string; className?: string; spin?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`${spin ? "spin-slow" : ""} ${className ?? ""}`} aria-hidden="true">
      <g fill={color}>
        {[0, 45, 90, 135].map((r) => (
          <rect key={r} x="42" y="2" width="16" height="96" transform={`rotate(${r} 50 50)`} />
        ))}
      </g>
    </svg>
  );
}

/** Barra superior de las vistas del organizador: siempre se puede volver al inicio. */
export function TopNav({ eventId, current }: { eventId?: string; current?: "pantalla" | "panel" | "inicio" }) {
  const item = (href: string, label: string, key: string) => (
    <Link
      href={href}
      aria-current={current === key ? "page" : undefined}
      className={`btn px-4 py-2 text-sm ${current === key ? "grad-papel text-indigo" : "text-papel/85 hover:bg-papel/10"}`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="flex flex-wrap items-center gap-2" aria-label="Navegación del organizador">
      <Link href="/" className="btn mr-2 gap-2 py-1 pr-3 text-papel hover:bg-papel/10" aria-label="Ir al inicio">
        <SelloMarca size={36} />
        <span className="cond text-2xl">Aparta</span>
      </Link>
      {item("/", "← Inicio", "inicio")}
      {eventId && item(`/pantalla/${eventId}`, "Pantalla", "pantalla")}
      {eventId && item(`/panel/${eventId}`, "Panel", "panel")}
      {eventId && (
        <a href={`/e/${eventId}`} target="_blank" rel="noreferrer" className="btn px-4 py-2 text-sm text-papel/85 hover:bg-papel/10">
          Inscripción ↗
        </a>
      )}
    </nav>
  );
}

/** Alerta pequeña para etiquetas de estado: círculo con "!". `live` la hace avisar con una onda. */
export function Alerta({ color = "#f94500", ink = "#fffef7", live = false, size = 18 }: { color?: string; ink?: string; live?: boolean; size?: number }) {
  return (
    <span className={`alerta ${live ? "alerta--live" : ""}`} style={{ color, width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 20 20" width={size} height={size}>
        <circle cx="10" cy="10" r="10" fill={color} />
        <rect x="8.6" y="4.2" width="2.8" height="7.6" rx="1.4" fill={ink} />
        <circle cx="10" cy="15" r="1.6" fill={ink} />
      </svg>
    </span>
  );
}

/** Insignia de estado de inscripciones. */
export function EstadoInscripciones({ abierto, className, dark = false }: { abierto: boolean; className?: string; dark?: boolean }) {
  return abierto ? (
    <span className={`inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 font-bold ${dark ? "grad-indigo text-amarillo" : "grad-amarillo text-indigo"} ${className ?? ""}`} role="status">
      <Alerta live color="#f94500" /> Inscripciones abiertas
    </span>
  ) : (
    <span className={`inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 font-bold ${dark ? "grad-indigo text-lila" : "grad-lila text-indigo"} ${className ?? ""}`} role="status">
      <Alerta color={dark ? "#bcacce" : "#23003f"} ink={dark ? "#23003f" : "#fffef7"} /> Inscripciones cerradas
    </span>
  );
}

/** Campo con etiqueta, ayuda y error en línea. El error aparece al salir del campo o al enviar. */
export function Field({
  label,
  hint,
  error,
  showError,
  counter,
  dark = false,
  children,
}: {
  label: string;
  hint?: string;
  error: string | null;
  showError: boolean;
  counter?: string;
  dark?: boolean;
  children: (p: { id: string; "aria-invalid": boolean; "aria-describedby": string }) => React.ReactNode;
}) {
  const id = useId();
  const bad = showError && !!error;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={`flex items-baseline justify-between font-semibold ${dark ? "text-papel" : "text-tinta"}`}>
        <span>{label}</span>
        {counter && <span className={`text-sm font-normal tabular-nums ${dark ? "text-papel/60" : "text-tinta-soft"}`}>{counter}</span>}
      </label>
      {children({ id, "aria-invalid": bad, "aria-describedby": `${id}-msg` })}
      <p id={`${id}-msg`} className={`min-h-[1.25rem] text-sm ${bad ? "font-semibold text-naranja" : dark ? "text-papel/65" : "text-tinta-soft"}`} aria-live="polite">
        {bad ? `⚠ ${error}` : hint ?? ""}
      </p>
    </div>
  );
}

/** Lleva el registro de qué campos ya tocó la persona. */
export function useTouched<K extends string>() {
  const [touched, setTouched] = useState<Partial<Record<K, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  return {
    show: (k: K) => submitted || !!touched[k],
    touch: (k: K) => setTouched((t) => ({ ...t, [k]: true })),
    submit: () => setSubmitted(true),
    reset: () => {
      setTouched({});
      setSubmitted(false);
    },
  };
}

/** Botón para copiar un texto, con confirmación. */
export function CopyButton({ text, label = "Copiar enlace", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {
          /* sin portapapeles */
        }
      }}
      className={`btn btn--outline px-4 py-2 text-sm ${className ?? ""}`}
    >
      {done ? "¡Copiado!" : label}
    </button>
  );
}

/** Abre WhatsApp con un mensaje listo para mandar el enlace de inscripción. */
export function ShareWhatsApp({ url, eventName, className }: { url: string; eventName: string; className?: string }) {
  const text = `¡Aparta tu lugar en ${eventName}! Pagas con CoDi desde tu banco y es tuyo; si no, pasa al siguiente: ${url}`;
  return (
    <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className={`btn px-4 py-2 text-sm ${className ?? ""}`} style={{ background: "#25d366", color: "#0b2e16" }}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z" />
      </svg>
      Compartir por WhatsApp
    </a>
  );
}
