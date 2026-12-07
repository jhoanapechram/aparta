import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { config } from "@/lib/config";
import { getHold } from "@/lib/aparta";
import { handlePeyEvent } from "@/lib/webhook";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * SOLO MODO SIMULADO. Finge que la persona pagó, con el mismo payload que manda Pey.
 * Body: { holdId, via?: "pn" | "qr", amount? }
 */
export async function POST(req: Request) {
  if (!config.mock) return NextResponse.json({ error: "solo en modo simulado" }, { status: 403 });
  const { holdId, via = "pn", amount } = await req.json();
  const h = getHold(Number(holdId));
  if (!h) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const base = { amount: amount ?? h.price, numRef: String(h.id), concept: "simulado", datePaid: Math.floor(Date.now() / 1000) };
  const payload =
    via === "qr"
      ? { type: "codi.qr.payment_received", transactionId: randomUUID(), codiQrId: h.codi_qr_id, metadata: { externalMetadata: { holdId: h.id } }, ...base }
      : { type: "codi.pn.payment_received", transactionId: h.pn_transaction_id ?? randomUUID(), metadata: { holdId: h.id }, ...base };
  const result = await handlePeyEvent(payload);
  return NextResponse.json({ payload, result });
}
