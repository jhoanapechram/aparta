// Configuración central, leída de variables de entorno.

export type ModeDecision = { mock: boolean; reason: string };

/**
 * ¿Modo simulado o real? Falla cerrado: el modo simulado (pagos falsos, webhooks sin firma)
 * nunca se activa por omisión en producción.
 * - PEY_MOCK=1 → simulado (explícito).  PEY_MOCK=0 → real.
 * - Sin PEY_MOCK: real en producción o si hay PEY_API_KEY; simulado solo en desarrollo sin llave.
 */
export function resolveMode(env: Record<string, string | undefined>): ModeDecision {
  const flag = (env.PEY_MOCK ?? "").trim().toLowerCase();
  if (flag === "1" || flag === "true") return { mock: true, reason: "PEY_MOCK=1" };
  if (flag === "0" || flag === "false") return { mock: false, reason: "PEY_MOCK=0" };
  if (env.NODE_ENV === "production") return { mock: false, reason: "producción sin PEY_MOCK" };
  if (env.PEY_API_KEY) return { mock: false, reason: "hay PEY_API_KEY" };
  return { mock: true, reason: "desarrollo sin PEY_API_KEY" };
}

const mode = resolveMode(process.env);

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const config = {
  mock: mode.mock,
  modeReason: mode.reason,
  peyApiKey: process.env.PEY_API_KEY ?? "",
  peyApiUrl: process.env.PEY_API_URL ?? "https://api.pey.mx",
  peyWebhookSecret: process.env.PEY_WEBHOOK_SECRET ?? "",
  peyBankAccountId: process.env.PEY_BANK_ACCOUNT_ID || undefined,
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  databasePath: process.env.DATABASE_PATH ?? "./data/aparta.db",
  // Pey: expiration mínima 360 s para QR (o 0 = sin vencimiento) y para push.
  codiExpirationSeconds: Math.max(360, num(process.env.CODI_EXPIRATION_SECONDS, 360)),
  holdSeconds: num(process.env.HOLD_SECONDS, 420),
};

/** Problemas de configuración que conviene ver en el log al arrancar. */
export function configWarnings(c: typeof config = config, env: Record<string, string | undefined> = process.env): string[] {
  const w: string[] = [];
  if (c.mock) {
    if (env.NODE_ENV === "production") w.push("MODO SIMULADO EN PRODUCCIÓN: cualquiera puede fingir pagos. Usa PEY_MOCK=0 en el sitio público.");
    return w;
  }
  if (!c.peyApiKey) w.push("Falta PEY_API_KEY: los cobros CoDi van a fallar.");
  if (!c.peyWebhookSecret) w.push("Falta PEY_WEBHOOK_SECRET: se rechazarán todos los webhooks y ningún pago se confirmará.");
  if (/localhost|127\.0\.0\.1/.test(c.appUrl)) w.push("APP_URL apunta a localhost: los enlaces de pago y la vista previa no funcionarán fuera de tu computadora.");
  else if (!c.appUrl.startsWith("https://")) w.push("APP_URL no es HTTPS: Pey rechaza los enlaces de pago sin HTTPS.");
  return w;
}
