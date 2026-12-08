import { bus } from "@/lib/events";
import { eventSnapshot, getEvent, isAdmin } from "@/lib/aparta";
import { adminKey } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events: una foto del evento al conectar y cada vez que cambia.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getEvent(id)) return new Response("not found", { status: 404 });
  // EventSource no manda encabezados: el panel pasa ?k=token.
  const admin = isAdmin(id, adminKey(req));

  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        const snap = eventSnapshot(id, { admin });
        if (snap) controller.enqueue(enc.encode(`data: ${JSON.stringify(snap)}\n\n`));
      };
      const ping = setInterval(() => controller.enqueue(enc.encode(`: ping\n\n`)), 15000);
      bus.on(`lot:${id}`, send);
      cleanup = () => {
        clearInterval(ping);
        bus.off(`lot:${id}`, send);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          /* ya cerrado */
        }
      });
      send();
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
