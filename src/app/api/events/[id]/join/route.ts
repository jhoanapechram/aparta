import { NextResponse } from "next/server";
import { join } from "@/lib/aparta";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Body: { name, phone } → { holdId } si hay lugar, o { waitlistId } si entra a la lista de espera. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { name, phone } = await req.json();
    return NextResponse.json(await join(id, { name, phone }), { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
