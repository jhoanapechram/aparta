import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ap from "../src/lib/aparta";
import { handlePeyEvent } from "../src/lib/webhook";
import { db } from "../src/lib/db";
import * as pey from "../src/lib/pey";
import { allow } from "../src/lib/limite";

let n = 0;
const phone = () => `55${String(10000000 + ++n * 7919).slice(-8)}`;
const nuevoEvento = (capacity = 1, price = 100) =>
  ap.createEvent({ name: `Clase ${++n}`, description: "Martes 7 a.m.", price, capacity, holdSeconds: 60 });
const status = (id: number) => ap.getHold(id)!.status;
let tx = 0;
const pagar = (holdId: number, extra: Partial<ap.IncomingPayment> = {}) =>
  ap.applyPayment({ source: "pn", transactionId: `tx-${++tx}`, amount: ap.getHold(holdId)!.price, holdIdHint: holdId, ...extra });
const vencer = (holdId: number) => {
  db().prepare(`UPDATE holds SET expires_at = ? WHERE id = ?`).run(Date.now() - 1, holdId);
  ap.sweepExpired();
};
const cascadaDe = (eventId: string) =>
  (db().prepare(`SELECT id FROM holds WHERE event_id = ? AND source = 'cascada' ORDER BY id`).all(eventId) as { id: number }[]).map((r) => r.id);

test("lugar directo y luego fila cuando se llena", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  const b = await ap.join(ev.id, { name: "Beto Ruiz", phone: phone() });
  assert.ok(a.holdId && !a.waitlistId);
  assert.ok(b.waitlistId && !b.holdId);
  assert.equal(status(a.holdId!), "pendiente");
});

test("la misma persona no aparta dos veces", async () => {
  const ev = nuevoEvento(3);
  const p = phone();
  const a = await ap.join(ev.id, { name: "Ana López", phone: p });
  const a2 = await ap.join(ev.id, { name: "Ana López", phone: p });
  assert.equal(a.holdId, a2.holdId);
});

test("pago confirma el lugar", async () => {
  const ev = nuevoEvento(1);
  const { holdId } = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  assert.equal(pagar(holdId!).outcome, "aplicado");
  assert.equal(status(holdId!), "pagado");
});

test("cascada: si no paga a tiempo, el lugar pasa al siguiente", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  await ap.join(ev.id, { name: "Beto Ruiz", phone: phone() });
  vencer(a.holdId!);
  assert.equal(status(a.holdId!), "expirado");
  const [b] = cascadaDe(ev.id);
  assert.ok(b, "Beto recibió apartado en cascada");
  assert.equal(status(b), "pendiente");
});

test("mismo transactionId dos veces: se aplica una sola vez", async () => {
  const ev = nuevoEvento(2);
  const { holdId } = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  const r1 = ap.applyPayment({ source: "pn", transactionId: "dup-1", amount: 100, holdIdHint: holdId });
  const r2 = ap.applyPayment({ source: "pn", transactionId: "dup-1", amount: 100, holdIdHint: holdId });
  assert.equal(r1.outcome, "aplicado");
  assert.equal(r2.duplicate, true);
  const count = db().prepare(`SELECT COUNT(*) c FROM payments WHERE transaction_id = 'dup-1'`).get() as { c: number };
  assert.equal(count.c, 1);
});

test("monto menor al precio: no confirma y queda para devolver", async () => {
  const ev = nuevoEvento(1);
  const { holdId } = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  assert.equal(pagar(holdId!, { amount: 50 }).outcome, "huerfano");
  assert.equal(status(holdId!), "pendiente");
});

test("pago tardío con lugar libre: se respeta", async () => {
  const ev = nuevoEvento(1);
  const { holdId } = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  vencer(holdId!); // nadie en la fila: el lugar queda libre
  assert.equal(pagar(holdId!).outcome, "tardio_respetado");
  assert.equal(status(holdId!), "pagado");
});

test("pago tardío sin lugar: queda huérfano para devolver", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  await ap.join(ev.id, { name: "Beto Ruiz", phone: phone() });
  vencer(a.holdId!);
  const [b] = cascadaDe(ev.id);
  pagar(b);
  assert.equal(pagar(a.holdId!).outcome, "huerfano");
  assert.equal(status(a.holdId!), "huerfano");
  const snap = ap.eventSnapshot(ev.id, { admin: true })!;
  assert.equal(snap.orphanPayments.length, 1);
});

test("ceder lugar pagado: cascada y reembolso en espera → por devolver → devuelto", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  pagar(a.holdId!);
  await ap.join(ev.id, { name: "Beto Ruiz", phone: phone() });
  ap.releasePaidHold(a.holdId!);
  assert.equal(status(a.holdId!), "liberado");
  assert.equal(ap.getHold(a.holdId!)!.refund_state, "espera");
  const [b] = cascadaDe(ev.id);
  pagar(b);
  assert.equal(ap.getHold(a.holdId!)!.refund_state, "por_devolver");
  ap.markRefunded(ev.id, a.holdId!);
  assert.equal(ap.getHold(a.holdId!)!.refund_state, "devuelto");
});

test("no se puede ceder un lugar que no está pagado", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  assert.throws(() => ap.releasePaidHold(a.holdId!), /ya pagado/);
});

test("llave de organizador: solo la correcta", () => {
  const ev = nuevoEvento(1);
  assert.equal(ap.isAdmin(ev.id, ev.adminToken), true);
  assert.equal(ap.isAdmin(ev.id, "x".repeat(ev.adminToken.length)), false);
  assert.equal(ap.isAdmin(ev.id, null), false);
  assert.throws(() => ap.requireAdmin(ev.id, "mala"), /organizador/);
  assert.ok(!ap.listEvents().some((e) => "admin_token" in e));
});

test("vista pública sin celulares, errores ni reembolsos", async () => {
  const ev = nuevoEvento(2);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  pagar(a.holdId!);
  const pub = ap.eventSnapshot(ev.id)!;
  assert.ok(pub.holds.every((h) => h.phoneTail === "" && h.pushError === null));
  assert.deepEqual(pub.refunds, []);
  assert.deepEqual(pub.orphanPayments, []);
  assert.equal(pub.admin, false);
});

test("webhook de Pey (push) confirma el lugar y guarda la velocidad", async () => {
  const ev = nuevoEvento(1);
  const { holdId } = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  const r = await handlePeyEvent({
    type: "codi.pn.payment_received",
    data: { transactionId: "wh-1", amount: 100, numRef: String(holdId), datePaid: Math.floor(Date.now() / 1000) - 2, metadata: { holdId } },
  });
  assert.equal((r as { outcome: string }).outcome, "aplicado");
  const ms = ap.getHold(holdId!)!.confirm_ms;
  assert.ok(ms !== null && ms >= 1000 && ms < 4000, `confirm_ms=${ms}`);
});

test("CSV: protegido contra fórmulas y celular parcial", async () => {
  const ev = nuevoEvento(1);
  const { holdId } = await ap.join(ev.id, { name: "Ana López", phone: "5512345678" });
  pagar(holdId!, { transactionId: "=HYPERLINK(1)" });
  const csv = ap.paymentsCsv(ev.id);
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes("'=HYPERLINK(1)"));
  assert.ok(!csv.includes("5512345678"));
});

test("si Pey falla al cobrar en cascada, el lugar no se queda atorado", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  await ap.join(ev.id, { name: "Beto Ruiz", phone: phone() });
  await ap.join(ev.id, { name: "Carla Díaz", phone: phone() });
  const orig = { qr: pey.createQr, pn: pey.createPush };
  const p = pey as { createQr: unknown; createPush: unknown };
  let calls = 0;
  p.createQr = async (...args: Parameters<typeof pey.createQr>) => {
    if (calls++ < 1) throw new Error("Pey caído");
    return orig.qr(...args);
  };
  p.createPush = async () => {
    throw new Error("Pey caído");
  };
  try {
    vencer(a.holdId!); // Beto pasa por cascada, pero su cobro falla
    await new Promise((r) => setTimeout(r, 30));
    const [b] = cascadaDe(ev.id);
    assert.equal(status(b), "error");
    const cascadas = cascadaDe(ev.id);
    assert.equal(cascadas.length, 2, "Carla debió recibir el lugar que Beto no pudo pagar");
  } finally {
    p.createQr = orig.qr;
    p.createPush = orig.pn;
  }
});

test("llave del boleto: sin ella no se puede ver ni ceder un lugar ajeno", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  pagar(a.holdId!);
  assert.ok(a.token.length >= 20);
  assert.doesNotThrow(() => ap.requireHoldAccess(a.holdId!, a.token));
  assert.throws(() => ap.requireHoldAccess(a.holdId!, null), /No encontramos/);
  assert.throws(() => ap.requireHoldAccess(a.holdId!, "x".repeat(a.token.length)), /No encontramos/);
});

test("al pasar de la fila a un lugar, la llave de la fila da acceso al boleto nuevo", async () => {
  const ev = nuevoEvento(1);
  const a = await ap.join(ev.id, { name: "Ana López", phone: phone() });
  const b = await ap.join(ev.id, { name: "Beto Ruiz", phone: phone() });
  assert.throws(() => ap.requireWaitAccess(b.waitlistId!, "mala"), /No encontramos/);
  ap.requireWaitAccess(b.waitlistId!, b.token);
  vencer(a.holdId!);
  const view = ap.waitlistView(b.waitlistId!)!;
  assert.equal(view.status, "promovido");
  assert.ok(view.holdId && view.holdToken);
  assert.doesNotThrow(() => ap.requireHoldAccess(view.holdId!, view.holdToken));
});

test("límite de inscripciones por IP", () => {
  const t0 = 1_000_000;
  for (let i = 0; i < 12; i++) assert.equal(allow("ip:prueba", 12, 60_000, t0 + i), true);
  assert.equal(allow("ip:prueba", 12, 60_000, t0 + 100), false);
  assert.equal(allow("ip:prueba", 12, 60_000, t0 + 61_000), true);
});

test("repetir la inscripción con un celular ajeno no entrega su llave", async () => {
  const ev = nuevoEvento(1);
  const tel = phone();
  const ana = await ap.join(ev.id, { name: "Ana López", phone: tel });
  const otro = await ap.join(ev.id, { name: "Mallory Ruiz", phone: tel });
  assert.equal(otro.holdId, ana.holdId);
  assert.equal(otro.existing, true);
  assert.equal(otro.token, "");
  const telBeto = phone();
  const fila = await ap.join(ev.id, { name: "Beto Ruiz", phone: telBeto });
  assert.ok(fila.waitlistId && fila.token);
  const filaRepetida = await ap.join(ev.id, { name: "Otra Persona", phone: telBeto });
  assert.equal(filaRepetida.waitlistId, fila.waitlistId);
  assert.equal(filaRepetida.token, "");
});

test("detalles del evento: opcionales, con límite y públicos en la vista", () => {
  const sin = ap.createEvent({ name: "Clase sin detalles", description: "Martes 7:00 a.m. en Estudio Core", price: 100, capacity: 2, holdSeconds: 60 });
  assert.equal(ap.eventSnapshot(sin.id)!.event.details, null);
  const con = ap.createEvent({ name: "Clase con detalles", description: "Martes 7:00 a.m. en Estudio Core", details: "  Nivel   intermedio. ", price: 100, capacity: 2, holdSeconds: 60 });
  assert.equal(ap.eventSnapshot(con.id)!.event.details, "Nivel intermedio.");
  assert.throws(() => ap.createEvent({ name: "Clase larga", description: "Martes", details: "x".repeat(141), price: 100, capacity: 2, holdSeconds: 60 }), /Máximo 140/);
});
