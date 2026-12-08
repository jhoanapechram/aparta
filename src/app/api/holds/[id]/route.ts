import { NextResponse } from "next/server";
import { cancelHold, ensurePaymentLink, holdView, releasePaidHold } from "@/lib/aparta";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const v = holdView(Number(id));
  if (!v) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(v);
}

/** { action: "cancel" | "link" | "release" } — release = ya pagué y ya no puedo ir. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { action } = await req.json();
    if (action === "cancel") cancelHold(Number(id));
    else if (action === "release") releasePaidHold(Number(id));
    else if (action === "link") await ensurePaymentLink(Number(id));
    else return NextResponse.json({ error: "invalid" }, { status: 400 });
    return NextResponse.json(holdView(Number(id)));
  } catch (e) {
    return fail(e);
  }
}
