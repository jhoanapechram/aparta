"use client";
import { useEffect, useRef, useState } from "react";
import type { EventSnapshot } from "./aparta";

/**
 * Se suscribe al evento por SSE y da un reloj sincronizado con el servidor.
 * EventSource deja de reintentar si el servidor responde con error (p. ej. 502 durante un reinicio),
 * así que reconectamos a mano con espera creciente. Si el evento no existe, `notFound` = true.
 * Con `eventId` vacío no se conecta (útil mientras se carga la llave del organizador).
 */
export function useEventStream(eventId: string, adminKey?: string | null) {
  const [snap, setSnap] = useState<EventSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const offset = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!eventId) return;
    let alive = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const q = adminKey ? `?k=${encodeURIComponent(adminKey)}` : "";
    const es = new EventSource(`/api/events/${eventId}/stream${q}`);
    es.onopen = () => setConnected(true);
    es.onmessage = (ev) => {
      try {
        const s = JSON.parse(ev.data) as EventSnapshot;
        offset.current = s.serverNow - Date.now();
        setSnap(s);
        setConnected(true);
        setNotFound(false);
      } catch {
        /* mensaje incompleto: llegará el siguiente */
      }
    };
    es.onerror = () => {
      setConnected(false);
      if (es.readyState !== EventSource.CLOSED) return; // el navegador reintenta solo
      es.close();
      fetch(`/api/events/${eventId}`, { cache: "no-store" })
        .then((r) => {
          if (!alive) return;
          if (r.status === 404) return setNotFound(true);
          const wait = Math.min(10_000, 1000 * 2 ** Math.min(attempt, 4));
          retry = setTimeout(() => alive && setAttempt((a) => a + 1), wait);
        })
        .catch(() => {
          if (alive) retry = setTimeout(() => alive && setAttempt((a) => a + 1), 3000);
        });
    };
    return () => {
      alive = false;
      if (retry) clearTimeout(retry);
      es.close();
    };
    // `attempt` fuerza una conexión nueva tras un cierre definitivo.
  }, [eventId, adminKey, attempt]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset.current), 250);
    return () => clearInterval(t);
  }, []);

  return { snap, now, connected, notFound };
}
