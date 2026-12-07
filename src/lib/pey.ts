import { randomUUID } from "node:crypto";
import { config } from "./config";

// Cliente mínimo de la API de Pey (https://docs.pey.mx).
// Campos tomados de la especificación OpenAPI pública (docs.pey.mx/openapi.json).
// En modo simulado (PEY_MOCK=1) no se llama a Pey: se devuelven ids falsos.

export class PeyError extends Error {
  constructor(public status: number, public type: string | undefined, message: string) {
    super(message);
  }
}

type Metadata = Record<string, string | number | boolean>;

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${config.peyApiUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.peyApiKey}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const text = await res.text();
  let json: any = undefined;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    /* respuesta no JSON */
  }
  if (!res.ok) {
    throw new PeyError(res.status, json?.type, json?.message ?? text ?? res.statusText);
  }
  return json as T;
}

const fakeUlid = () => randomUUID().replace(/-/g, "").slice(0, 26).toUpperCase();

/** POST /codi/qr → { id (IDC de Banxico), qrString, qrImage } */
export async function createQr(input: {
  amount: number;
  concept: string; // máx. 40 caracteres
  expiration: number; // 0 o ≥ 360 s
  numRef: string; // ^[0-9]{1,7}$
  metadata?: Metadata;
}): Promise<{ id: string; qrString: string }> {
  const body = {
    amount: input.amount,
    concept: input.concept.slice(0, 40),
    expiration: input.expiration,
    numRef: input.numRef,
    metadata: input.metadata,
    ...(config.peyBankAccountId ? { bankAccountId: config.peyBankAccountId } : {}),
  };
  if (config.mock) {
    const id = `SIM${Date.now()}`;
    return { id, qrString: `CODI-SIMULADO|${id}|${input.amount}|${input.numRef}` };
  }
  const r = await call<{ id: string; qrString: string }>("POST", "/codi/qr", body);
  return { id: r.id, qrString: r.qrString };
}

/** POST /codi/pn → { transactionId, codiId } — envía la solicitud de cobro al celular. */
export async function createPush(input: {
  amount: number;
  phoneNumber: string; // 10 dígitos
  concept: string;
  expiration: number; // ≥ 360 s
  numRef: string;
  metadata?: Metadata;
}): Promise<{ transactionId: string; codiId: string }> {
  const body = {
    amount: input.amount,
    phoneNumber: input.phoneNumber,
    concept: input.concept.slice(0, 40),
    expiration: input.expiration,
    numRef: input.numRef,
    metadata: input.metadata,
    ...(config.peyBankAccountId ? { bankAccountId: config.peyBankAccountId } : {}),
  };
  if (config.mock) return { transactionId: fakeUlid(), codiId: String(Date.now()).padStart(20, "0") };
  return call("POST", "/codi/pn", body);
}

/** POST /payment-link/create → { id, url } — respaldo si el push no llega. */
export async function createPaymentLink(input: {
  amount: number;
  successUrl: string; // HTTPS
  backUrl: string; // HTTPS
  clientReferenceId: string;
  metadata?: Metadata;
}): Promise<{ id: string; url: string }> {
  if (config.mock) {
    const id = fakeUlid();
    return { id, url: `${config.appUrl}/dev/link-simulado?ref=${encodeURIComponent(input.clientReferenceId)}` };
  }
  return call("POST", "/payment-link/create", { ...input, hasTip: false, isMultiplePayments: false });
}

export type PaymentLinkStatus = {
  id: string;
  amount: number;
  status: "PENDING" | "PROCESSING" | "PAID" | "PARTIAL";
  clientReferenceId?: string;
  transactions?: { transactionId: string; amount: number; datePaid: number; paymentMethod: string }[];
};

/** GET /payment-link/{id} */
export async function getPaymentLink(id: string): Promise<PaymentLinkStatus> {
  return call("GET", `/payment-link/${encodeURIComponent(id)}`);
}
