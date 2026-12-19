import { seedFeedback } from "./seed.js";

const TABLES = `
  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    share_token TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    variant_id TEXT NOT NULL,
    parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    anchor TEXT CHECK (anchor IS NULL OR anchor IN ('video', 'text')),
    timestamp_sec REAL,
    snippet TEXT,
    snippet_source TEXT,
    resolved INTEGER NOT NULL DEFAULT 0 CHECK (resolved IN (0, 1)),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS signoffs (
    id TEXT PRIMARY KEY,
    variant_id TEXT NOT NULL,
    reviewer_name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('approve', 'changes', 'reject')),
    note TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );
`;

const INDEXES = `
  CREATE INDEX IF NOT EXISTS idx_comments_variant ON comments(variant_id, created_at);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_signoffs_variant_name ON signoffs(variant_id, reviewer_name);
`;

export function migrate(database) {
  database.exec(TABLES);
  const columns = database.prepare("PRAGMA table_info(comments)").all();
  if (!columns.some((column) => column.name === "snippet_source")) {
    database.exec("ALTER TABLE comments ADD COLUMN snippet_source TEXT");
  }
  database.exec(INDEXES);
  seedFeedback(database);
}
