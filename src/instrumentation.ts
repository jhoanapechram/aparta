// Next.js ejecuta register() una vez al arrancar el servidor.
// El código de Node va en un archivo aparte para que no se empaquete en el runtime "edge".
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
