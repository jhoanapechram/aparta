// Next.js ejecuta register() una vez al arrancar el servidor.
// Aquí corre el barrido de apartados vencidos cada 2 segundos.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as unknown as { __apartaSweeper?: NodeJS.Timeout };
  if (g.__apartaSweeper) return;
  const { sweepExpired } = await import("./lib/aparta");
  g.__apartaSweeper = setInterval(() => {
    try {
      sweepExpired();
    } catch (e) {
      console.error("[barrido] error", e);
    }
  }, 2000);
}
