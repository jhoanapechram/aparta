import { NextResponse } from "next/server";
import { addManual, closeEvent, eventSnapshot, openEvent, promoteNext } from "@/lib/aparta";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const snap = eventSnapshot(id);
  if (!snap) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(snap);
}

/** { action: "open" | "close" | "cascade" | "manual", name? } */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const b = await req.json();
    if (b.action === "close") closeEvent(id);
    else if (b.action === "open") openEvent(id);
    else if (b.action === "cascade") promoteNext(id);
    else if (b.action === "manual") addManual(id, b.name);
    else return NextResponse.json({ error: "invalid" }, { status: 400 });
    return NextResponse.json(eventSnapshot(id));
  } catch (e) {
    return fail(e);
  }
}
