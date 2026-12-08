import { NextResponse } from "next/server";
import { Webhook } from "standardwebhooks";
import { config } from "@/lib/config";
import { db } from "@/lib/db";
import { handlePeyEvent } from "@/lib/webhook";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Pey firma sus webhooks con Standard Webhooks (headers webhook-id, webhook-timestamp, webhook-signature).
export async function POST(req: Request) {
  const raw = await req.text();
  const headers = {
    "webhook-id": req.headers.get("webhook-id") ?? "",
    "webhook-timestamp": req.headers.get("webhook-timestamp") ?? "",
    "webhook-signature": req.headers.get("webhook-signature") ?? "",
  };

  let body: any;
  if (config.peyWebhookSecret) {
    try {
      body = new Webhook(config.peyWebhookSecret).verify(raw, headers);
    } catch {
      console.warn("[webhook] firma inválida");
      return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    }
  } else if (config.mock) {
    body = JSON.parse(raw); // solo en modo simulado se acepta sin firma
  } else {
    console.error("[webhook] falta PEY_WEBHOOK_SECRET en modo real");
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }

  // Idempotencia: el mismo webhook-id solo se procesa una vez (Pey puede reintentar).
  const webhookId = headers["webhook-id"] || `sin-id-${Date.now()}-${Math.random()}`;
  const fresh = db()
    .prepare(`INSERT OR IGNORE INTO webhook_events (id,type,received_at,raw) VALUES (?,?,?,?)`)
    .run(webhookId, body?.type ?? null, Date.now(), raw.slice(0, 8000));
  if (!fresh.changes) return NextResponse.json({ ok: true, duplicate: true });

  try {
    const result = await handlePeyEvent(body);
    console.log("[webhook]", body?.type, JSON.stringify(result));
    if (result && typeof result === "object" && "ignored" in result) {
      // Firmado pero sin efecto: dejarlo visible en el log para revisarlo a mano.
      console.warn(`[webhook] ignorado ${webhookId}: ${(result as { ignored: string }).ignored}`);
    }
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error("[webhook] error procesando", e);
    // Permitir el reintento de Pey: borrar la marca de procesado.
    db().prepare(`DELETE FROM webhook_events WHERE id = ?`).run(webhookId);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
