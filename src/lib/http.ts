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
