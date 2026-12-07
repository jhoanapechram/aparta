import { NextResponse } from "next/server";
import { DomainError } from "./aparta";

export function fail(e: unknown) {
  if (e instanceof DomainError) {
    return NextResponse.json({ error: e.code, message: e.message }, { status: e.httpStatus });
  }
  console.error(e);
  return NextResponse.json({ error: "internal", message: "Error inesperado" }, { status: 500 });
}
