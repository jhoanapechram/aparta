import { applyPayment, type IncomingPayment } from "./aparta";
import { getPaymentLink } from "./pey";
import { config } from "./config";

// Traduce un webhook de Pey a un pago interno.
// Tipos documentados: codi.qr.payment_received, codi.pn.payment_received y el de
// actualización de estado de link de pago. Se aceptan payloads planos o envueltos en { data }.

type Any = Record<string, any>;

function findHoldId(meta: unknown): number | undefined {
  // Buscar holdId en metadata (puede venir anidado, p. ej. metadata.externalMetadata).
  const stack: unknown[] = [meta];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || typeof cur !== "object") continue;
    for (const [k, v] of Object.entries(cur as Any)) {
      if (k === "holdId" && /^\d+$/.test(String(v))) return Number(v);
      if (k === "clientReferenceId" && /^hold-\d+$/.test(String(v))) return Number(String(v).slice(5));
      if (typeof v === "object") stack.push(v);
      if (typeof v === "string" && v.startsWith("{")) {
        try {
          stack.push(JSON.parse(v));
        } catch {
          /* no es JSON */
        }
      }
    }
  }
  return undefined;
}

/** datePaid llega en segundos Unix; se acepta también en ms o ISO por si cambia. */
function toMs(v: unknown): number | undefined {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  if (Number.isFinite(n)) return n < 1e12 ? n * 1000 : n;
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? t : undefined;
}

export async function handlePeyEvent(body: Any) {
  const type: string = body.type ?? body.data?.type ?? "";
  const d: Any = body.data && typeof body.data === "object" ? { ...body.data, type } : body;

  if (type === "codi.qr.payment_received" || type === "codi.pn.payment_received") {
    const p: IncomingPayment = {
      source: type.startsWith("codi.qr") ? "qr" : "pn",
      transactionId: String(d.transactionId),
      amount: Number(d.amount),
      codiQrId: d.codiQrId ? String(d.codiQrId) : undefined,
      numRef: d.numRef != null ? String(d.numRef) : undefined,
      holdIdHint: findHoldId(d.metadata),
      datePaidMs: toMs(d.datePaid),
      raw: body,
    };
    if (!p.transactionId || p.transactionId === "undefined") return { ignored: "sin transactionId" };
    return applyPayment(p);
  }

  if (type.includes("payment_link") || type.includes("payment-link")) {
    // El payload del cambio de estado no está detallado en la documentación pública:
    // se consulta el link para confirmar que está pagado (fuente de verdad = Pey).
    const linkId: string | undefined = d.id ?? d.paymentLinkId ?? d.paymentLink?.id;
    if (!linkId) return { ignored: "link sin id" };
    const link = config.mock ? null : await getPaymentLink(linkId);
    const status = link?.status ?? d.status;
    if (status !== "PAID") return { ignored: `link en estado ${status}` };
    const tx = link?.transactions?.[0];
    return applyPayment({
      source: "link",
      transactionId: String(tx?.transactionId ?? `link-${linkId}`),
      amount: Number(tx?.amount ?? link?.amount ?? d.amount),
      paymentLinkId: linkId,
      holdIdHint: findHoldId(link ?? d),
      raw: body,
    });
  }

  return { ignored: `tipo no manejado: ${type}` };
}
