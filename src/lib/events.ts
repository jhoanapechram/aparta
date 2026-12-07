import { EventEmitter } from "node:events";

// Bus en memoria: cada cambio en un lote avisa a las pantallas conectadas por SSE.
const g = globalThis as unknown as { __apartaBus?: EventEmitter };
if (!g.__apartaBus) {
  g.__apartaBus = new EventEmitter();
  g.__apartaBus.setMaxListeners(0);
}
export const bus = g.__apartaBus;

export const lotChanged = (lotId: string) => bus.emit(`lot:${lotId}`);
