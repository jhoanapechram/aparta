"use client";
// El enlace de organizador (con su token) se guarda en este navegador
// para que quien creó el evento no tenga que pegarlo cada vez.

const KEY = "aparta:org:";

export function saveOrgKey(eventId: string, token: string) {
  try {
    localStorage.setItem(KEY + eventId, token);
  } catch {
    /* almacenamiento no disponible */
  }
}

export function loadOrgKey(eventId: string): string | null {
  try {
    return localStorage.getItem(KEY + eventId);
  } catch {
    return null;
  }
}

export function forgetOrgKey(eventId: string) {
  try {
    localStorage.removeItem(KEY + eventId);
  } catch {
    /* nada */
  }
}

export const panelUrl = (origin: string, eventId: string, token: string) => `${origin}/panel/${eventId}?k=${encodeURIComponent(token)}`;

/** Acepta el enlace completo o solo el token. */
export function parseOrgInput(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.searchParams.get("k");
  } catch {
    return /^[A-Za-z0-9_-]{16,64}$/.test(t) ? t : null;
  }
}
