// Se importa primero en cada archivo de pruebas: base de datos temporal y modo simulado.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

process.env.DATABASE_PATH = path.join(mkdtempSync(path.join(tmpdir(), "aparta-test-")), "test.db");
process.env.PEY_MOCK = "1";
