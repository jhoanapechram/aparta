import { test } from "node:test";
import assert from "node:assert/strict";
import { configWarnings, resolveMode } from "../src/lib/config";

test("sin PEY_MOCK en producción: modo real (falla cerrado)", () => {
  assert.equal(resolveMode({ NODE_ENV: "production" }).mock, false);
});

test("sin PEY_MOCK con llave de Pey: modo real", () => {
  assert.equal(resolveMode({ NODE_ENV: "development", PEY_API_KEY: "x" }).mock, false);
});

test("sin PEY_MOCK en desarrollo y sin llave: simulado", () => {
  assert.equal(resolveMode({ NODE_ENV: "development" }).mock, true);
});

test("PEY_MOCK explícito manda", () => {
  assert.equal(resolveMode({ NODE_ENV: "production", PEY_MOCK: "1" }).mock, true);
  assert.equal(resolveMode({ NODE_ENV: "development", PEY_MOCK: "0" }).mock, false);
  assert.equal(resolveMode({ PEY_MOCK: " TRUE " }).mock, true);
});

test("un valor raro en PEY_MOCK no activa el simulado en producción", () => {
  assert.equal(resolveMode({ NODE_ENV: "production", PEY_MOCK: "si" }).mock, false);
});

test("advertencias de arranque", () => {
  const base = { peyApiKey: "", peyWebhookSecret: "", appUrl: "http://localhost:3000" };
  const real = configWarnings({ ...base, mock: false } as never, {});
  assert.equal(real.length, 3);
  const mockProd = configWarnings({ ...base, mock: true } as never, { NODE_ENV: "production" });
  assert.match(mockProd[0], /SIMULADO EN PRODUCCIÓN/);
  assert.deepEqual(configWarnings({ ...base, mock: true } as never, { NODE_ENV: "development" }), []);
});

test("cuándo + dónde forman la descripción", async () => {
  const v = await import("../src/lib/validate");
  assert.equal(v.joinWhenWhere("Martes 7:00 a.m.", "Estudio Core, Condesa"), "Martes 7:00 a.m. en Estudio Core, Condesa");
  assert.equal(v.joinWhenWhere("Sábado 8:00 a.m., ", "en Box Norte"), "Sábado 8:00 a.m. en Box Norte");
  assert.ok(v.eventWhen(""));
  assert.ok(v.eventWhere(""));
  assert.equal(v.eventDetails(""), null);
});
