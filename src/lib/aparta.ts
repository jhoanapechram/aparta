import { randomBytes } from "node:crypto";
import { db, transaction } from "./db";
import { config } from "./config";
import { lotChanged as eventChanged } from "./events";
import { round2 } from "./format";
import * as pey from "./pey";
import * as v from "./validate";

// =====================================================================
// Aparta: lugares que solo se confirman con un pago CoDi.
// Si alguien no paga a tiempo (o cancela), su lugar pasa solo al
// siguiente de la lista de espera, que recibe su cobro en el celular.
// =====================================================================

export type EventRow = {
  id: string;
  name: string;
  description: string;
  price: number;
  capacity: number;
  hold_seconds: number;
  status: "abierto" | "cerrado";
  created_at: number;
};

export type HoldStatus = "pendiente" | "pagado" | "expirado" | "cancelado" | "huerfano" | "error";

export type HoldRow = {
  id: number;
  event_id: string;
  waitlist_id: number | null;
  buyer_name: string;
  phone: string;
  price: number;
  status: HoldStatus;
  source: "directo" | "cascada" | "manual";
  late: number;
  created_at: number;
  expires_at: number;
  paid_at: number | null;
  codi_qr_id: string | null;
  qr_string: string | null;
  pn_transaction_id: string | null;
  pn_error: string | null;
  payment_link_id: string | null;
  payment_link_url: string | null;
  confirmation_code: string;
};

type WaitRow = {
  id: number;
  event_id: string;
  name: string;
  phone: string;
  status: "esperando" | "promovido" | "retirado";
  hold_id: number | null;
  created_at: number;
  promoted_at: number | null;
};

export class DomainError extends Error {
  constructor(public code: string, message: string, public httpStatus = 400) {
    super(message);
  }
}

const shortId = () => randomBytes(5).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x");
const code4 = () => String(Math.floor(1000 + Math.random() * 9000));
const cleanPhone = (p: string) => (p ?? "").replace(/\D/g, "");
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);

// ---------- Eventos ----------
export function createEvent(input: { name: string; description?: string; price: number; capacity: number; holdSeconds?: number }) {
  const name = (input.name ?? "").trim();
  const description = (input.description ?? "").trim();
  const holdSeconds = input.holdSeconds ?? config.holdSeconds;
  const err =
    v.eventName(name) ?? v.eventDescription(description) ?? v.price(input.price) ?? v.capacity(input.capacity) ?? v.holdSeconds(holdSeconds);
  if (err) throw new DomainError("invalid", err);
  const ev: EventRow = {
    id: shortId(),
    name,
    description,
    price: round2(input.price),
    capacity: input.capacity,
    hold_seconds: holdSeconds,
    status: "abierto",
    created_at: Date.now(),
  };
  db()
    .prepare(
      `INSERT INTO events (id,name,description,price,capacity,hold_seconds,status,created_at)
       VALUES (@id,@name,@description,@price,@capacity,@hold_seconds,@status,@created_at)`
    )
    .run(ev);
  return ev;
}

export const getEvent = (id: string) => db().prepare(`SELECT * FROM events WHERE id = ?`).get(id) as EventRow | undefined;
export const listEvents = () => db().prepare(`SELECT * FROM events ORDER BY created_at DESC LIMIT 50`).all() as EventRow[];
export const getHold = (id: number) => db().prepare(`SELECT * FROM holds WHERE id = ?`).get(id) as HoldRow | undefined;
const getWait = (id: number) => db().prepare(`SELECT * FROM waitlist WHERE id = ?`).get(id) as WaitRow | undefined;

const activeCount = (eventId: string) =>
  (db().prepare(`SELECT COUNT(*) AS n FROM holds WHERE event_id = ? AND status IN ('pendiente','pagado')`).get(eventId) as { n: number }).n;
const waitingCount = (eventId: string) =>
  (db().prepare(`SELECT COUNT(*) AS n FROM waitlist WHERE event_id = ? AND status = 'esperando'`).get(eventId) as { n: number }).n;

export function openEvent(id: string) {
  db().prepare(`UPDATE events SET status = 'abierto' WHERE id = ?`).run(id);
  eventChanged(id);
  promoteNext(id);
}

export function closeEvent(id: string) {
  db().prepare(`UPDATE events SET status = 'cerrado' WHERE id = ?`).run(id);
  eventChanged(id);
}

function insertHold(ev: EventRow, p: { name: string; phone: string; source: HoldRow["source"]; waitlistId?: number; paid?: boolean }) {
  const now = Date.now();
  const r = db()
    .prepare(
      `INSERT INTO holds (event_id,waitlist_id,buyer_name,phone,price,status,source,created_at,expires_at,paid_at,confirmation_code)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      ev.id,
      p.waitlistId ?? null,
      p.name,
      p.phone,
      ev.price,
      p.paid ? "pagado" : "pendiente",
      p.source,
      now,
      now + ev.hold_seconds * 1000,
      p.paid ? now : null,
      code4()
    );
  return Number(r.lastInsertRowid);
}

// ---------- Inscribirse: lugar directo o lista de espera ----------
export async function join(eventId: string, input: { name: string; phone: string }): Promise<{ holdId?: number; waitlistId?: number }> {
  const name = (input.name ?? "").trim().replace(/\s+/g, " ");
  const phone = cleanPhone(input.phone);
  const err = v.personName(name) ?? v.mxPhone(phone);
  if (err) throw new DomainError("invalid", err);

  const decide = transaction(() => {
    const ev = getEvent(eventId);
    if (!ev) throw new DomainError("not_found", "Evento no encontrado", 404);
    if (ev.status !== "abierto") throw new DomainError("closed", "Las inscripciones están cerradas", 409);

    // Misma persona: devolver lo que ya tiene.
    const mine = db()
      .prepare(`SELECT id FROM holds WHERE event_id = ? AND phone = ? AND status IN ('pendiente','pagado') ORDER BY id DESC`)
      .get(eventId, phone) as { id: number } | undefined;
    if (mine) return { holdId: mine.id, isNew: false };
    const waiting = db()
      .prepare(`SELECT id FROM waitlist WHERE event_id = ? AND phone = ? AND status = 'esperando'`)
      .get(eventId, phone) as { id: number } | undefined;
    if (waiting) return { waitlistId: waiting.id, isNew: false };

    // Hay lugar y nadie esperando antes → lugar directo.
    if (activeCount(eventId) < ev.capacity && waitingCount(eventId) === 0) {
      return { holdId: insertHold(ev, { name, phone, source: "directo" }), isNew: true };
    }
    const r = db()
      .prepare(`INSERT INTO waitlist (event_id,name,phone,status,created_at) VALUES (?,?,?,'esperando',?)`)
      .run(eventId, name, phone, Date.now());
    return { waitlistId: Number(r.lastInsertRowid), isNew: true };
  });

  const res = decide();
  eventChanged(eventId);
  if (res.holdId && res.isNew) {
    const ok = await issueCharges(res.holdId);
    if (!ok) throw new DomainError("pey_error", "No se pudo generar tu cobro CoDi. Intenta de nuevo.", 502);
  }
  return { holdId: res.holdId, waitlistId: res.waitlistId };
}

/**
 * Genera los cobros CoDi de un apartado: push al celular (canal principal) y QR (respaldo).
 * Devuelve false si ninguno se pudo generar (el apartado queda en "error" y libera su lugar).
 */
async function issueCharges(holdId: number): Promise<boolean> {
  const h = getHold(holdId);
  if (!h) return false;
  const ev = getEvent(h.event_id)!;
  const numRef = String(h.id % 10_000_000);
  const concept = `Aparta ${ev.name}`.slice(0, 40);
  const metadata = { holdId: h.id, eventId: ev.id };
  const expiration = config.codiExpirationSeconds;

  const [qr, pn] = await Promise.allSettled([
    pey.createQr({ amount: h.price, concept, expiration, numRef, metadata }),
    pey.createPush({ amount: h.price, phoneNumber: h.phone, concept, expiration, numRef, metadata }),
  ]);

  if (qr.status === "rejected" && pn.status === "rejected") {
    db().prepare(`UPDATE holds SET status = 'error', pn_error = ? WHERE id = ? AND status = 'pendiente'`).run(errText(pn.reason), h.id);
    eventChanged(ev.id);
    console.error(`[cobro] apartado ${h.id} sin cobro CoDi:`, errText(qr.reason), errText(pn.reason));
    return false;
  }
  db()
    .prepare(`UPDATE holds SET codi_qr_id = ?, qr_string = ?, pn_transaction_id = ?, pn_error = ? WHERE id = ?`)
    .run(
      qr.status === "fulfilled" ? qr.value.id : null,
      qr.status === "fulfilled" ? qr.value.qrString : null,
      pn.status === "fulfilled" ? pn.value.transactionId : null,
      pn.status === "rejected" ? errText(pn.reason) : null,
      h.id
    );
  eventChanged(ev.id);
  return true;
}

// ---------- La cascada ----------
/**
 * Llena los lugares libres con la lista de espera, en orden.
 * Cada promovido recibe su propio apartado y su cobro CoDi.
 */
export function promoteNext(eventId: string): number[] {
  const promote = transaction(() => {
    const ev = getEvent(eventId);
    if (!ev || ev.status !== "abierto") return [] as number[];
    const created: number[] = [];
    while (activeCount(eventId) < ev.capacity) {
      const next = db()
        .prepare(`SELECT * FROM waitlist WHERE event_id = ? AND status = 'esperando' ORDER BY id ASC LIMIT 1`)
        .get(eventId) as WaitRow | undefined;
      if (!next) break;
      const holdId = insertHold(ev, { name: next.name, phone: next.phone, source: "cascada", waitlistId: next.id });
      db().prepare(`UPDATE waitlist SET status = 'promovido', hold_id = ?, promoted_at = ? WHERE id = ?`).run(holdId, Date.now(), next.id);
      created.push(holdId);
    }
    return created;
  });
  const created = promote();
  if (created.length) {
    eventChanged(eventId);
    for (const id of created) {
      issueCharges(id).catch((e) => console.error("[cascada] error", e));
    }
  }
  return created;
}

// ---------- Acciones del asistente ----------
export function cancelHold(id: number) {
  const h = getHold(id);
  if (!h) throw new DomainError("not_found", "Apartado no encontrado", 404);
  const r = db().prepare(`UPDATE holds SET status = 'cancelado' WHERE id = ? AND status = 'pendiente'`).run(id);
  if (r.changes) {
    eventChanged(h.event_id);
    promoteNext(h.event_id);
  }
}

export function leaveWaitlist(id: number) {
  const w = getWait(id);
  if (!w) throw new DomainError("not_found", "No encontrado", 404);
  db().prepare(`UPDATE waitlist SET status = 'retirado' WHERE id = ? AND status = 'esperando'`).run(id);
  eventChanged(w.event_id);
}

/** Asistente que ya pagó por fuera (efectivo, transferencia previa). No cuenta como ingreso CoDi. */
export function addManual(eventId: string, name: string) {
  const clean = (name ?? "").trim().replace(/\s+/g, " ");
  const err = v.personName(clean);
  if (err) throw new DomainError("invalid", err);
  const tx = transaction(() => {
    const ev = getEvent(eventId);
    if (!ev) throw new DomainError("not_found", "Evento no encontrado", 404);
    if (activeCount(eventId) >= ev.capacity) throw new DomainError("full", "El cupo está lleno", 409);
    insertHold(ev, { name: clean, phone: "0000000000", source: "manual", paid: true });
  });
  tx();
  eventChanged(eventId);
}

/** Enlace de pago de Pey como respaldo (se crea bajo demanda). */
export async function ensurePaymentLink(id: number) {
  const h = getHold(id);
  if (!h) throw new DomainError("not_found", "Apartado no encontrado", 404);
  if (h.status !== "pendiente") throw new DomainError("invalid", "Este apartado ya no está pendiente", 409);
  if (h.payment_link_url) return h.payment_link_url;
  const back = `${config.appUrl}/h/${h.id}`;
  const link = await pey.createPaymentLink({
    amount: h.price,
    successUrl: back,
    backUrl: back,
    clientReferenceId: `hold-${h.id}`,
    metadata: { holdId: h.id, eventId: h.event_id },
  });
  db().prepare(`UPDATE holds SET payment_link_id = ?, payment_link_url = ? WHERE id = ?`).run(link.id, link.url, h.id);
  return link.url;
}

// ---------- Pagos (webhook) ----------
export type IncomingPayment = {
  source: "qr" | "pn" | "link";
  transactionId: string;
  amount: number;
  codiQrId?: string;
  numRef?: string;
  paymentLinkId?: string;
  holdIdHint?: number;
  raw?: unknown;
};

/**
 * Aplica un pago a su apartado. Idempotente por transactionId.
 * - Pendiente → pagado.
 * - Vencido/cancelado y AÚN hay lugar → se respeta (pago tardío).
 * - Sin lugar, monto menor o doble pago → "huérfano": aparece en el panel para devolver por SPEI.
 */
export function applyPayment(p: IncomingPayment) {
  const tx = transaction(() => {
    const seen = db().prepare(`SELECT outcome FROM payments WHERE transaction_id = ?`).get(p.transactionId) as { outcome: string } | undefined;
    if (seen) return { outcome: seen.outcome, duplicate: true, eventId: null as string | null };

    const hold = findHold(p);
    const now = Date.now();
    const record = (outcome: string, h?: HoldRow) =>
      db()
        .prepare(`INSERT INTO payments (transaction_id,hold_id,event_id,amount,source,outcome,received_at,raw) VALUES (?,?,?,?,?,?,?,?)`)
        .run(p.transactionId, h?.id ?? null, h?.event_id ?? null, p.amount, p.source, outcome, now, JSON.stringify(p.raw ?? null).slice(0, 4000));

    if (!hold) {
      record("sin_apartado");
      return { outcome: "sin_apartado", duplicate: false, eventId: null };
    }
    const enough = p.amount + 0.001 >= hold.price;

    if (hold.status === "pendiente" && enough) {
      db().prepare(`UPDATE holds SET status = 'pagado', paid_at = ? WHERE id = ?`).run(now, hold.id);
      record("aplicado", hold);
      return { outcome: "aplicado", duplicate: false, eventId: hold.event_id };
    }
    if ((hold.status === "expirado" || hold.status === "cancelado" || hold.status === "error") && enough) {
      const ev = getEvent(hold.event_id)!;
      if (activeCount(hold.event_id) < ev.capacity) {
        db().prepare(`UPDATE holds SET status = 'pagado', paid_at = ?, late = 1 WHERE id = ?`).run(now, hold.id);
        record("tardio_respetado", hold);
        return { outcome: "tardio_respetado", duplicate: false, eventId: hold.event_id };
      }
      db().prepare(`UPDATE holds SET status = 'huerfano' WHERE id = ?`).run(hold.id);
    }
    record("huerfano", hold);
    return { outcome: "huerfano", duplicate: false, eventId: hold.event_id };
  });
  const result = tx();
  if (result.eventId) eventChanged(result.eventId);
  return result;
}

function findHold(p: IncomingPayment): HoldRow | undefined {
  const q = (sql: string, v: unknown) => db().prepare(sql).get(v) as HoldRow | undefined;
  if (p.holdIdHint) {
    const h = getHold(p.holdIdHint);
    if (h) return h;
  }
  if (p.source === "pn" && p.transactionId) {
    const h = q(`SELECT * FROM holds WHERE pn_transaction_id = ?`, p.transactionId);
    if (h) return h;
  }
  if (p.codiQrId) {
    const h = q(`SELECT * FROM holds WHERE codi_qr_id = ?`, p.codiQrId);
    if (h) return h;
  }
  if (p.paymentLinkId) {
    const h = q(`SELECT * FROM holds WHERE payment_link_id = ?`, p.paymentLinkId);
    if (h) return h;
  }
  if (p.numRef && /^\d+$/.test(p.numRef)) {
    const h = getHold(Number(p.numRef));
    if (h && Math.abs(h.price - p.amount) < 0.005) return h;
  }
  return undefined;
}

// ---------- Vencimientos (cada 2 s) ----------
export function sweepExpired(now = Date.now()) {
  const rows = db().prepare(`SELECT id, event_id FROM holds WHERE status = 'pendiente' AND expires_at <= ?`).all(now) as { id: number; event_id: string }[];
  if (!rows.length) return 0;
  const upd = db().prepare(`UPDATE holds SET status = 'expirado' WHERE id = ? AND status = 'pendiente'`);
  transaction(() => rows.forEach((r) => upd.run(r.id)))();
  for (const eventId of new Set(rows.map((r) => r.event_id))) {
    eventChanged(eventId);
    promoteNext(eventId); // ← la cascada
  }
  return rows.length;
}

// ---------- Vistas (nunca exponen teléfonos completos) ----------
const short = (full: string) => {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
};

export function eventSnapshot(id: string) {
  const ev = getEvent(id);
  if (!ev) return null;
  const holds = db().prepare(`SELECT * FROM holds WHERE event_id = ? ORDER BY id ASC`).all(id) as HoldRow[];
  const waits = db().prepare(`SELECT * FROM waitlist WHERE event_id = ? AND status = 'esperando' ORDER BY id ASC`).all(id) as WaitRow[];
  const paid = holds.filter((h) => h.status === "pagado").sort((a, b) => (a.paid_at ?? 0) - (b.paid_at ?? 0));
  const pending = holds.filter((h) => h.status === "pendiente");
  const free = Math.max(0, ev.capacity - paid.length - pending.length);
  const codiPaid = paid.filter((h) => h.source !== "manual");

  const payments = db()
    .prepare(`SELECT transaction_id, hold_id, amount, source, outcome, received_at FROM payments WHERE event_id = ? ORDER BY received_at DESC`)
    .all(id) as { transaction_id: string; hold_id: number | null; amount: number; source: string; outcome: string; received_at: number }[];

  return {
    serverNow: Date.now(),
    mock: config.mock,
    event: {
      id: ev.id,
      name: ev.name,
      description: ev.description,
      price: ev.price,
      capacity: ev.capacity,
      holdSeconds: ev.hold_seconds,
      status: ev.status,
    },
    seats: [
      ...paid.map((h) => ({ state: "pagado" as const, holdId: h.id, name: short(h.buyer_name), source: h.source, late: !!h.late })),
      ...pending.map((h) => ({ state: "pendiente" as const, holdId: h.id, name: short(h.buyer_name), source: h.source, createdAt: h.created_at, expiresAt: h.expires_at })),
      ...Array.from({ length: free }, () => ({ state: "libre" as const })),
    ],
    free,
    waitlist: waits.map((w, i) => ({ id: w.id, name: short(w.name), position: i + 1 })),
    holds: holds.map((h) => ({
      id: h.id,
      name: short(h.buyer_name),
      phoneTail: h.source === "manual" ? "" : h.phone.slice(-4),
      price: h.price,
      status: h.status,
      source: h.source,
      late: !!h.late,
      createdAt: h.created_at,
      expiresAt: h.expires_at,
      paidAt: h.paid_at,
      pushError: h.pn_error,
    })),
    stats: {
      confirmed: paid.length,
      revenue: round2(codiPaid.reduce((s, h) => s + h.price, 0)),
      recovered: round2(codiPaid.filter((h) => h.source === "cascada").reduce((s, h) => s + h.price, 0)),
      cascades: holds.filter((h) => h.source === "cascada").length,
      released: holds.filter((h) => h.status === "expirado" || h.status === "cancelado" || h.status === "huerfano").length,
    },
    orphanPayments: payments.filter((p) => p.outcome === "huerfano" || p.outcome === "sin_apartado"),
  };
}
export type EventSnapshot = NonNullable<ReturnType<typeof eventSnapshot>>;

export function holdView(id: number) {
  const h = getHold(id);
  if (!h) return null;
  const ev = getEvent(h.event_id)!;
  return {
    serverNow: Date.now(),
    mock: config.mock,
    id: h.id,
    eventId: ev.id,
    eventName: ev.name,
    eventDescription: ev.description,
    buyer: h.buyer_name,
    phoneMasked: `•••• ${h.phone.slice(-4)}`,
    price: h.price,
    status: h.status,
    source: h.source,
    late: !!h.late,
    createdAt: h.created_at,
    expiresAt: h.expires_at,
    paidAt: h.paid_at,
    qrString: h.qr_string,
    pushSent: !!h.pn_transaction_id,
    chargesReady: !!(h.pn_transaction_id || h.qr_string),
    paymentLinkUrl: h.payment_link_url,
    confirmationCode: h.status === "pagado" ? h.confirmation_code : null,
  };
}
export type HoldView = NonNullable<ReturnType<typeof holdView>>;

export function waitlistView(id: number) {
  const w = getWait(id);
  if (!w) return null;
  const ev = getEvent(w.event_id)!;
  const ahead = (
    db().prepare(`SELECT COUNT(*) AS n FROM waitlist WHERE event_id = ? AND status = 'esperando' AND id < ?`).get(w.event_id, w.id) as { n: number }
  ).n;
  return {
    id: w.id,
    eventId: ev.id,
    eventName: ev.name,
    name: w.name,
    status: w.status,
    position: w.status === "esperando" ? ahead + 1 : null,
    holdId: w.hold_id,
  };
}
