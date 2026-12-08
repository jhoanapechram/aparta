"use client";
import { useEffect, useRef, useState } from "react";
import type { EventSnapshot } from "./aparta";

/** Se suscribe al evento por SSE y da un reloj sincronizado con el servidor. */
export function useEventStream(eventId: string, adminKey?: string | null) {
  const [snap, setSnap] = useState<EventSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const offset = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const q = adminKey ? `?k=${encodeURIComponent(adminKey)}` : "";
    const es = new EventSource(`/api/events/${eventId}/stream${q}`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false); // EventSource reintenta solo
    es.onmessage = (ev) => {
      const s = JSON.parse(ev.data) as EventSnapshot;
      offset.current = s.serverNow - Date.now();
      setSnap(s);
      setConnected(true);
    };
    return () => es.close();
  }, [eventId, adminKey]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset.current), 250);
    return () => clearInterval(t);
  }, []);

  return { snap, now, connected };
}
