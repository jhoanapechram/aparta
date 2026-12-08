import { NextResponse } from "next/server";
import { addManual, closeEvent, eventSnapshot, isAdmin, markRefunded, openEvent, promoteNext, requireAdmin } from "@/lib/aparta";
import { adminKey, fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Foto pública; con el token de organizador incluye celulares, errores y devoluciones. */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const snap = eventSnapshot(id, { admin: isAdmin(id, adminKey(req)) });
  if (!snap) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(snap);
}

/** Solo organizador. { action: "open" | "close" | "cascade" | "manual" | "refunded", name?, holdId? } */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    requireAdmin(id, adminKey(req));
    const b = await req.json();
    if (b.action === "close") closeEvent(id);
    else if (b.action === "open") openEvent(id);
    else if (b.action === "cascade") promoteNext(id);
    else if (b.action === "manual") addManual(id, b.name);
    else if (b.action === "refunded") markRefunded(id, Number(b.holdId));
    else return NextResponse.json({ error: "invalid" }, { status: 400 });
    return NextResponse.json(eventSnapshot(id, { admin: true }));
  } catch (e) {
    return fail(e);
  }
}
