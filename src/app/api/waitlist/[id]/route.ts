import { NextResponse } from "next/server";
import { leaveWaitlist, requireWaitAccess, waitlistView } from "@/lib/aparta";
import { accessToken, fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Requiere la llave del lugar en la fila (?t= o x-aparta-t). */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    requireWaitAccess(Number(id), accessToken(req));
    return NextResponse.json(waitlistView(Number(id)));
  } catch (e) {
    return fail(e);
  }
}

/** { action: "leave" } */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    requireWaitAccess(Number(id), accessToken(req));
    const { action } = await req.json();
    if (action !== "leave") return NextResponse.json({ error: "invalid" }, { status: 400 });
    leaveWaitlist(Number(id));
    return NextResponse.json(waitlistView(Number(id)));
  } catch (e) {
    return fail(e);
  }
}
