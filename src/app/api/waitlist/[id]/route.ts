import { NextResponse } from "next/server";
import { leaveWaitlist, waitlistView } from "@/lib/aparta";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const v = waitlistView(Number(id));
  if (!v) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(v);
}

/** { action: "leave" } */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { action } = await req.json();
    if (action !== "leave") return NextResponse.json({ error: "invalid" }, { status: 400 });
    leaveWaitlist(Number(id));
    return NextResponse.json(waitlistView(Number(id)));
  } catch (e) {
    return fail(e);
  }
}
