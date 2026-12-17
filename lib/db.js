import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { migrate } from "./schema.js";

const globalForDb = globalThis;

export function dataDir() {
  const configured = process.env.DATA_DIR;
  if (configured && configured.trim()) return path.resolve(configured);
  const preferred = "/data";
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    const probe = path.join(preferred, ".write-probe");
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return preferred;
  } catch {
    return path.join(process.cwd(), "data");
  }
}

export function dbPath() {
  return path.join(dataDir(), "review.db");
}

function openDatabase() {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const database = new DatabaseSync(dbPath());
  database.exec("PRAGMA journal_mode = WAL");
  database.exec("PRAGMA foreign_keys = ON");
  database.exec("PRAGMA busy_timeout = 5000");
  return database;
}

export function getDb() {
  if (!globalForDb.__deepsetReviewDb) {
    const database = openDatabase();
    migrate(database);
    globalForDb.__deepsetReviewDb = database;
  }
  return globalForDb.__deepsetReviewDb;
}

export function closeDb() {
  if (!globalForDb.__deepsetReviewDb) return;
  globalForDb.__deepsetReviewDb.close();
  globalForDb.__deepsetReviewDb = undefined;
}
