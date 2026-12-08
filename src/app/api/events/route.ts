import { NextResponse } from "next/server";
import { createEvent, listEvents } from "@/lib/aparta";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(listEvents());
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const ev = createEvent({
      name: b.name,
      description: b.description,
      details: typeof b.details === "string" ? b.details : undefined,
      price: Number(b.price),
      capacity: Number(b.capacity),
      holdSeconds: Number(b.holdSeconds) || undefined,
    });
    return NextResponse.json(ev, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
