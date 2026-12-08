import { NextResponse } from "next/server";
import { DomainError } from "./aparta";

export function fail(e: unknown) {
  if (e instanceof DomainError) {
    return NextResponse.json({ error: e.code, message: e.message }, { status: e.httpStatus });
  }
  console.error(e);
  return NextResponse.json({ error: "internal", message: "Error inesperado" }, { status: 500 });
}

/** Token de organizador: encabezado x-aparta-key o ?k= en la URL. */
export function adminKey(req: Request): string | null {
  return req.headers.get("x-aparta-key") ?? new URL(req.url).searchParams.get("k");
}

/** Llave de un boleto o de un lugar en la fila: encabezado x-aparta-t o ?t= en la URL. */
export function accessToken(req: Request): string | null {
  return req.headers.get("x-aparta-t") ?? new URL(req.url).searchParams.get("t");
}

/**
 * IP del cliente detrás del proxy de Railway. Se usa el ÚLTIMO valor de x-forwarded-for:
 * el primero lo puede inventar el cliente; el último lo agrega el proxy.
 */
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  const last = xff?.split(",").map((s) => s.trim()).filter(Boolean).pop();
  return last ?? req.headers.get("x-real-ip")?.trim() ?? "local";
}
