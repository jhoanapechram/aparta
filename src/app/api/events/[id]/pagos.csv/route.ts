import { paymentsCsv, requireAdmin } from "@/lib/aparta";
import { adminKey, fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Pagos del evento en CSV (abre directo en Excel/Sheets). Solo organizador. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    requireAdmin(id, adminKey(req));
    const day = new Date().toISOString().slice(0, 10);
    return new Response(paymentsCsv(id), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aparta-pagos-${id}-${day}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
