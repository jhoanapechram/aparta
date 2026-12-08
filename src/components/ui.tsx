"use client";
import Link from "next/link";
import { useId, useState } from "react";
import { LogoAparta } from "./Marca";
import Turnito from "./Turnito";
import { IcAtras, IcAviso, IcCheck, IcExterno, IcReloj } from "./Iconos";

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

/** Barra superior de las vistas del organizador: siempre se puede volver al inicio.
 *  `tono="claro"` para superficies hueso (Panel); por omisión, sobre azul marino (Pantalla). */
export function TopNav({ eventId, current, tono = "oscuro" }: { eventId?: string; current?: "pantalla" | "panel" | "inicio"; tono?: "oscuro" | "claro" }) {
  const claro = tono === "claro";
  const on = claro ? "bg-indigo/10 text-indigo" : "bg-papel/15 text-papel";
  const off = claro ? "text-tinta-soft hover:bg-indigo/[0.06] hover:text-indigo" : "text-papel/75 hover:bg-papel/10 hover:text-papel";
  // En celular "Inicio" se oculta: el logo ya lleva al inicio. La barra no se parte: se desliza.
  const item = (href: string, label: string, key: string) => (
    <Link
      href={href}
      aria-current={current === key ? "page" : undefined}
      className={`btn min-h-11 shrink-0 gap-1.5 px-4 py-2 text-sm ${key === "inicio" ? "max-sm:hidden" : ""} ${current === key ? on : off}`}
    >
      {key === "inicio" && <IcAtras size={16} />}
      {label}
    </Link>
  );
  return (
    <nav className="-mx-1 flex min-w-0 flex-nowrap items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none]" aria-label="Navegación del organizador">
      <Link
        href="/"
        className={`btn min-h-11 shrink-0 gap-2 py-1 pr-3 sm:mr-3 ${claro ? "text-indigo hover:bg-indigo/[0.06]" : "text-papel hover:bg-papel/10"}`}
        aria-label="Ir al inicio"
      >
        <LogoAparta className="text-[24px] sm:text-[28px]" relleno={claro ? "var(--color-papel)" : "none"} />
      </Link>
      {item("/", "Inicio", "inicio")}
      {eventId && item(`/pantalla/${eventId}`, "Pantalla", "pantalla")}
      {eventId && item(`/panel/${eventId}`, "Panel", "panel")}
      {eventId && (
        <a href={`/e/${eventId}`} target="_blank" rel="noreferrer" className={`btn min-h-11 shrink-0 gap-1.5 px-4 py-2 text-sm ${off}`}>
          Inscripción <IcExterno size={15} title="se abre en otra pestaña" />
        </a>
      )}
    </nav>
  );
}

/** Alerta pequeña para etiquetas de estado: círculo con "!". `live` la hace avisar con una onda. */
export function Alerta({ color = "#fd492a", ink = "#1c1c1a", live = false, size = 18 }: { color?: string; ink?: string; live?: boolean; size?: number }) {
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

/**
 * Insignia de estado de inscripciones con la alerta "!" de la marca (no un punto de luz).
 * Abiertas: alerta roja con onda, porque hay lugares que se están apartando ahora. Cerradas: alerta quieta y apagada.
 * `dark` = sobre fondo azul.
 */
export function EstadoInscripciones({ abierto, className, dark = false }: { abierto: boolean; className?: string; dark?: boolean; tono?: "claro" }) {
  const base = "inline-flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 text-sm font-semibold";
  const estilo = dark
    ? abierto
      ? "bg-papel text-indigo"
      : "border-[1.5px] border-dashed border-papel/40 text-papel/85"
    : abierto
      ? "bg-papel text-indigo shadow-tarjeta"
      : "border-[1.5px] border-dashed border-indigo/40 text-indigo";
  return (
    <span className={`${base} ${estilo} ${className ?? ""}`} role="status">
      {abierto ? (
        <Alerta live color="#fd492a" ink="#fffdf6" />
      ) : (
        <Alerta color={dark ? "rgba(239,237,222,0.45)" : "rgba(22,51,111,0.35)"} ink={dark ? "#16336f" : "#fffdf6"} />
      )}
      {abierto ? "Inscripciones abiertas" : "Inscripciones cerradas"}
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
      <p id={`${id}-msg`} className={`flex min-h-[1.25rem] items-center gap-1.5 text-sm ${bad ? (dark ? "font-semibold text-[#ff9b85]" : "font-semibold text-error") : dark ? "text-papel/65" : "text-tinta-soft"}`} aria-live="polite">
        {bad && <IcAviso size={15} />}
        {bad ? error : hint ?? ""}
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
      {done ? (
        <>
          <IcCheck size={16} /> Copiado
        </>
      ) : (
        label
      )}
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

export type EstadoApartado = "pagado" | "pendiente" | "expirado" | "cancelado" | "liberado" | "huerfano" | "error";

const ESTADOS: Record<EstadoApartado, { label: string; kind: "hecho" | "espera" | "fin" | "accion" | "suave" }> = {
  pagado: { label: "Pagado", kind: "hecho" },
  pendiente: { label: "Pagando", kind: "espera" },
  expirado: { label: "Venció", kind: "fin" },
  cancelado: { label: "Canceló", kind: "fin" },
  liberado: { label: "Cedió su lugar", kind: "suave" },
  huerfano: { label: "Pago por devolver", kind: "accion" },
  error: { label: "Error de cobro", kind: "accion" },
};

/** Insignia de estado de un apartado. Sólido = pagado; punteado = pagando; rojo = hay que actuar. */
export function EstadoBadge({ status, claro = false, extra }: { status: EstadoApartado; claro?: boolean; extra?: string }) {
  const e = ESTADOS[status];
  return (
    // Rojo de acción con texto carbón: el papel sobre rojo no llega a 4.5:1 en 13 px.
    <span className={`estado estado--${e.kind} ${claro ? "estado--claro" : ""}`} style={e.kind === "accion" ? { color: "var(--color-tinta)" } : undefined}>
      {e.kind === "hecho" && <IcCheck size={14} />}
      {e.kind === "espera" && <IcReloj size={14} />}
      {e.kind === "accion" && <IcAviso size={14} />}
      {e.label}
      {extra && <span className="font-normal opacity-80">{extra}</span>}
    </span>
  );
}

/** Enlace roto o evento inexistente: dice qué pasó y da una salida. */
export function NoEncontrado({ titulo, detalle, claro = false }: { titulo: string; detalle: string; claro?: boolean }) {
  return (
    <main className={`grid min-h-dvh place-items-center px-6 text-center ${claro ? "fondo-claro text-tinta" : "text-papel"}`}>
      <div className="flex max-w-sm flex-col items-center">
        {/* Un boleto vacío, punteado: aquí no hay lugar que mostrar. */}
        <div className={`grid h-40 w-32 place-items-center rounded-[24px] border-2 border-dashed ${claro ? "border-indigo/35 text-indigo" : "border-papel/35 text-papel"}`}>
          <Turnito mood="dormido" size={84} />
        </div>
        <h1 className={`cond mt-8 text-balance text-4xl ${claro ? "text-indigo" : ""}`}>{titulo}</h1>
        <p className={`mt-3 text-balance ${claro ? "text-tinta-soft" : "text-papel/70"}`}>{detalle}</p>
        <Link href="/" className={`btn mt-8 px-6 py-3 ${claro ? "btn--dark" : "btn--quiet"}`}>
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}
