import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

// Un solo proceso, un solo archivo SQLite: las transacciones son síncronas,
// así que dos personas nunca pueden quedarse con el mismo lugar.
const globalForDb = globalThis as unknown as { __apartaDb?: Database.Database };

function open(): Database.Database {
  const file = path.resolve(config.databasePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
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

    -- Lista de espera: se atiende en orden de llegada (id ascendente).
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
  return db;
}

export function db(): Database.Database {
  if (!globalForDb.__apartaDb) globalForDb.__apartaDb = open();
  return globalForDb.__apartaDb;
}
