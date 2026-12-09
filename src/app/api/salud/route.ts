import { NextResponse } from "next/server";
import { config, configWarnings } from "@/lib/config";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Salud del servicio: Railway la usa para saber si el despliegue arrancó, y sirve para revisar
 * el modo sin abrir los logs. No expone llaves ni secretos: solo si están configurados o no.
 */
export async function GET() {
  let baseDeDatos = "ok";
  try {
    db().prepare("SELECT 1").get();
  } catch {
    baseDeDatos = "error";
  }
  const avisos = configWarnings();
  return NextResponse.json(
    {
      ok: baseDeDatos === "ok",
      modo: config.mock ? "simulado" : "real",
      baseDeDatos,
      llavePey: Boolean(config.peyApiKey),
      secretoWebhook: Boolean(config.peyWebhookSecret),
      appUrl: config.appUrl,
      avisos,
    },
    { status: baseDeDatos === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
