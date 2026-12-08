import { NextResponse } from "next/server";
import { join } from "@/lib/aparta";
import { clientIp, fail } from "@/lib/http";
import { allow } from "@/lib/limite";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Frena scripts que llenan el cupo o mandan cobros CoDi a celulares ajenos.
// Por IP: 12 por minuto (alcanza para un grupo en la misma red Wi-Fi). Por evento: 60 por minuto.
const POR_IP = 12;
const POR_EVENTO = 60;

/** Body: { name, phone } → { holdId, token } si hay lugar, o { waitlistId, token } si entra a la fila. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!allow(`ip:${clientIp(req)}`, POR_IP, 60_000) || !allow(`ev:${id}`, POR_EVENTO, 60_000)) {
      return NextResponse.json({ error: "rate_limited", message: "Demasiados intentos. Espera un minuto e intenta de nuevo." }, { status: 429 });
    }
    const { name, phone } = await req.json();
    return NextResponse.json(await join(id, { name, phone }), { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
