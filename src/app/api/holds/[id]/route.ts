import { NextResponse } from "next/server";
import { cancelHold, ensurePaymentLink, holdView, releasePaidHold, requireHoldAccess } from "@/lib/aparta";
import { accessToken, fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Requiere la llave del boleto (?t= o x-aparta-t). Sin ella responde 404 para no revelar que existe. */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    requireHoldAccess(Number(id), accessToken(req));
    return NextResponse.json(holdView(Number(id)));
  } catch (e) {
    return fail(e);
  }
}

/** { action: "cancel" | "link" | "release" } — release = ya pagué y ya no puedo ir. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    requireHoldAccess(Number(id), accessToken(req));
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
