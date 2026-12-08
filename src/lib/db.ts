import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

// SQLite integrado en Node (node:sqlite, Node ≥ 22.13): sin módulos nativos que compilar.
// Un solo proceso y transacciones síncronas: dos personas nunca se quedan con el mismo lugar.

type Params = unknown[];
type Stmt = {
  get: (...p: Params) => any;
  all: (...p: Params) => any[];
  run: (...p: Params) => { changes: number; lastInsertRowid: number };
};
export type Db = { prepare: (sql: string) => Stmt; exec: (sql: string) => void };

const g = globalThis as unknown as { __apartaDb?: Db; __apartaTxDepth?: number };

function open(): Db {
  const file = path.resolve(config.databasePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  raw.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      description   TEXT NOT NULL DEFAULT '',
      price         REAL NOT NULL,
      capacity      INTEGER NOT NULL,
      hold_seconds  INTEGER NOT NULL,
      status        TEXT NOT NULL DEFAULT 'abierto',   -- abierto | cerrado
      created_at    INTEGER NOT NULL
    );

    -- Fila de espera: se atiende en orden de llegada (id ascendente).
    CREATE TABLE IF NOT EXISTS waitlist (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id    TEXT NOT NULL REFERENCES events(id),
      name        TEXT NOT NULL,
      phone       TEXT NOT NULL,
      status      TEXT NOT NULL,   -- esperando | promovido | retirado
      hold_id     INTEGER,
      created_at  INTEGER NOT NULL,
      promoted_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS waitlist_event ON waitlist(event_id, status, id);

    -- Un apartado = un intento de pago por un lugar. Su id es el numRef de CoDi (máx. 7 dígitos).
    CREATE TABLE IF NOT EXISTS holds (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id            TEXT NOT NULL REFERENCES events(id),
      waitlist_id         INTEGER,
      buyer_name          TEXT NOT NULL,
      phone               TEXT NOT NULL,
      price               REAL NOT NULL,
      status              TEXT NOT NULL,   -- pendiente | pagado | expirado | cancelado | huerfano | error
      source              TEXT NOT NULL DEFAULT 'directo',   -- directo | cascada | manual
      late                INTEGER NOT NULL DEFAULT 0,
      created_at          INTEGER NOT NULL,
      expires_at          INTEGER NOT NULL,
      paid_at             INTEGER,
      codi_qr_id          TEXT,
      qr_string           TEXT,
      pn_transaction_id   TEXT,
      pn_error            TEXT,
      payment_link_id     TEXT,
      payment_link_url    TEXT,
      confirmation_code   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS holds_event ON holds(event_id, status);
    CREATE INDEX IF NOT EXISTS holds_qr ON holds(codi_qr_id);
    CREATE INDEX IF NOT EXISTS holds_pn ON holds(pn_transaction_id);
    CREATE INDEX IF NOT EXISTS holds_link ON holds(payment_link_id);

    -- Cada pago recibido, una sola vez por transactionId.
    CREATE TABLE IF NOT EXISTS payments (
      transaction_id  TEXT PRIMARY KEY,
      hold_id         INTEGER,
      event_id        TEXT,
      amount          REAL NOT NULL,
      source          TEXT NOT NULL,   -- qr | pn | link
      outcome         TEXT NOT NULL,   -- aplicado | tardio_respetado | huerfano | sin_apartado
      received_at     INTEGER NOT NULL,
      raw             TEXT
    );

    -- Webhooks ya procesados (idempotencia por webhook-id).
    CREATE TABLE IF NOT EXISTS webhook_events (
      id           TEXT PRIMARY KEY,
      type         TEXT,
      received_at  INTEGER NOT NULL,
      raw          TEXT
    );
  `);
  // Migraciones simples: agregar columnas nuevas si no existen.
  const addColumn = (table: string, col: string, def: string) => {
    const cols = raw.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === col)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  };
  addColumn("events", "admin_token", "TEXT");
  addColumn("holds", "refund_state", "TEXT"); // espera | por_devolver | devuelto
  addColumn("holds", "released_at", "INTEGER");
  addColumn("holds", "refund_at", "INTEGER");
  addColumn("holds", "charged_at", "INTEGER");
  addColumn("holds", "confirm_ms", "INTEGER"); // del pago en el banco a nuestra confirmación
  addColumn("payments", "date_paid", "INTEGER");
  addColumn("holds", "access_token", "TEXT"); // llave del boleto: solo la tiene quien se inscribió
  addColumn("waitlist", "access_token", "TEXT");
  addColumn("events", "details", "TEXT"); // detalles extra opcionales del evento

  return {
    exec: (sql) => raw.exec(sql),
    prepare: (sql) => {
      const s = raw.prepare(sql);
      return {
        get: (...p) => s.get(...(p as never[])),
        all: (...p) => s.all(...(p as never[])),
        run: (...p) => {
          const r = s.run(...(p as never[]));
          return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
        },
      };
    },
  };
}

export function db(): Db {
  if (!g.__apartaDb) g.__apartaDb = open();
  return g.__apartaDb;
}

/** Envuelve fn en una transacción (BEGIN IMMEDIATE … COMMIT). Las anidadas se unen a la exterior. */
export function transaction<T>(fn: () => T): () => T {
  return () => {
    const depth = g.__apartaTxDepth ?? 0;
    if (depth > 0) return fn();
    db().exec("BEGIN IMMEDIATE");
    g.__apartaTxDepth = 1;
    try {
      const r = fn();
      db().exec("COMMIT");
      return r;
    } catch (e) {
      db().exec("ROLLBACK");
      throw e;
    } finally {
      g.__apartaTxDepth = 0;
    }
  };
}
