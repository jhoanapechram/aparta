// Límite de intentos en memoria (una sola instancia). Ventana deslizante simple.
const g = globalThis as unknown as { __apartaLimite?: Map<string, number[]> };
const hits = (g.__apartaLimite ??= new Map<string, number[]>());

/** true si se permite; false si ya se pasó de `max` intentos en `windowMs`. */
export function allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
