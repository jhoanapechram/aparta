// Configuración central, leída de variables de entorno.
const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const config = {
  mock: process.env.PEY_MOCK !== "0",
  peyApiKey: process.env.PEY_API_KEY ?? "",
  peyApiUrl: process.env.PEY_API_URL ?? "https://api.pey.mx",
  peyWebhookSecret: process.env.PEY_WEBHOOK_SECRET ?? "",
  peyBankAccountId: process.env.PEY_BANK_ACCOUNT_ID || undefined,
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  databasePath: process.env.DATABASE_PATH ?? "./data/aparta.db",
  // Pey: expiration mínima 360 s para QR (o 0 = sin vencimiento) y para push.
  codiExpirationSeconds: Math.max(360, num(process.env.CODI_EXPIRATION_SECONDS, 360)),
  holdSeconds: num(process.env.HOLD_SECONDS, 420),
  maxHoldsPerPhone: num(process.env.MAX_HOLDS_PER_PHONE, 1),
};
