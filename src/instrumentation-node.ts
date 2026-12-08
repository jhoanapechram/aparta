import { sweepExpired } from "./lib/aparta";
import { config, configWarnings } from "./lib/config";

// Barrido de apartados vencidos cada 2 segundos (dispara la cascada).
const g = globalThis as unknown as { __apartaSweeper?: NodeJS.Timeout };
if (!g.__apartaSweeper) {
  console.log(`[aparta] modo ${config.mock ? "SIMULADO" : "REAL (Pey)"} (${config.modeReason})`);
  for (const w of configWarnings()) console.warn(`[aparta] ⚠ ${w}`);
  g.__apartaSweeper = setInterval(() => {
    try {
      sweepExpired();
    } catch (e) {
      console.error("[barrido] error", e);
    }
  }, 2000);
}
