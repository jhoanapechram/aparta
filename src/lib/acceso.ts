"use client";
// Llave personal de un boleto (h) o de un lugar en la fila (w).
// Llega en ?t= y se guarda en el navegador para no perderla si la persona recarga sin el enlace completo.

export function tokenFor(kind: "h" | "w", id: string): string | null {
  const key = `aparta:t:${kind}:${id}`;
  const fromUrl = new URL(window.location.href).searchParams.get("t");
  try {
    if (fromUrl) localStorage.setItem(key, fromUrl);
    return fromUrl ?? localStorage.getItem(key);
  } catch {
    return fromUrl;
  }
}

/** Carga con la llave. 404 = no existe o la llave no corresponde. Otros errores: se reintenta. */
export async function fetchWithToken<T>(url: string, token: string | null): Promise<{ ok: true; data: T } | { ok: false; missing: boolean }> {
  try {
    const r = await fetch(url, { headers: token ? { "x-aparta-t": token } : {}, cache: "no-store" });
    if (r.status === 404) return { ok: false, missing: true };
    if (!r.ok) return { ok: false, missing: false };
    return { ok: true, data: (await r.json()) as T };
  } catch {
    return { ok: false, missing: false };
  }
}
