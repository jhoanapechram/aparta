import { sweepExpired } from "./lib/aparta";

// Barrido de apartados vencidos cada 2 segundos (dispara la cascada).
const g = globalThis as unknown as { __apartaSweeper?: NodeJS.Timeout };
if (!g.__apartaSweeper) {
  g.__apartaSweeper = setInterval(() => {
    try {
      sweepExpired();
    } catch (e) {
      console.error("[barrido] error", e);
    }
  }, 2000);
}
