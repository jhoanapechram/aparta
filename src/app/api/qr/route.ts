import QRCode from "qrcode";

export const runtime = "nodejs";

/** Devuelve un SVG con el QR del texto dado: /api/qr?text=... */
export async function GET(req: Request) {
  const text = new URL(req.url).searchParams.get("text") ?? "";
  if (!text || text.length > 2000) return new Response("bad request", { status: 400 });
  const svg = await QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
