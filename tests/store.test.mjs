import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { reviewShareToken } from "../lib/auth.js";

const dataDir = mkdtempSync(path.join(tmpdir(), "deepset-review-"));
process.env.DATA_DIR = dataDir;
process.env.REVIEW_TOKEN = "test-review-token";
process.env.ADMIN_PASSWORD = "test-admin-password";
process.env.SESSION_SECRET = "test-session-secret-value";
process.env.COOKIE_SECURE = "0";
process.env.SKIP_SEED = "1";

const { closeDb } = await import("../lib/db.js");
const { addComment, exportBundle, reviewPayload, setResolved, setSignoff } = await import("../lib/store.js");
const { adminExport, adminLogin, commentPost, reviewGet } = await import("../lib/api.js");

test.after(() => {
  closeDb();
  rmSync(dataDir, { recursive: true, force: true });
});

test("wrong token is a 404 and the real token lists four ads", () => {
  assert.equal(reviewGet("nope").status, 404);
  const result = reviewGet("test-review-token");
  assert.equal(result.status, 200);
  assert.equal(result.body.review.ads.length, 4);
  assert.equal(result.body.review.ads[0].comments.length, 0);
});

test("comments, replies, resolve, and sign-off persist and export", () => {
  const token = "test-review-token";
  const comment = addComment(token, {
    variant_id: "manufacturing-v3",
    author_name: "Wojciech",
    body: "Hold the first card a beat longer.",
    anchor: "video",
    timestamp_sec: 1.25,
  });
  const reply = addComment(token, {
    variant_id: "manufacturing-v3",
    author_name: "Alex",
    body: "Agreed, the first line is doing the work.",
    parent_id: comment.id,
  });
  const resolved = setResolved(token, comment.id, true);
  assert.equal(resolved.resolved, true);
  const signoff = setSignoff(token, {
    variant_id: "manufacturing-v3",
    author_name: "Wojciech",
    status: "changes",
    note: "Card 1 timing.",
  });
  assert.equal(signoff.status, "changes");

  const payload = reviewPayload(token);
  const ad = payload.ads.find((item) => item.id === "manufacturing-v3");
  assert.equal(ad.comments.length, 2);
  assert.equal(ad.comments[0].resolved, true);
  assert.equal(ad.comments[1].parent_id, comment.id);
  assert.equal(ad.signoffs[0].note, "Card 1 timing.");

  const updated = setSignoff(token, {
    variant_id: "manufacturing-v3",
    author_name: "wojciech",
    status: "approve",
    note: "Good to run.",
  });
  assert.equal(updated.id, signoff.id);
  assert.equal(updated.status, "approve");

  const bundle = exportBundle();
  assert.equal(bundle.comments.length, 2);
  assert.equal(bundle.signoffs.length, 1);
  assert.equal(bundle.comments.find((row) => row.id === reply.id).parent_id, comment.id);
  assert.equal(bundle.signoffs[0].ad_title, "Manufacturing");

  const login = adminLogin("test-admin-password");
  assert.equal(login.status, 200);
  const csv = adminExport(login.cookie, "csv");
  assert.equal(csv.status, 200);
  assert.match(csv.raw, /Hold the first card a beat longer/);
  assert.match(csv.raw, /Agreed, the first line is doing the work/);
  assert.match(csv.raw, /signoff/);
  assert.match(csv.raw, /Good to run/);
  const json = adminExport(login.cookie, "json");
  assert.equal(json.body.comments.find((row) => row.id === comment.id).resolved, true);
  assert.equal(adminExport("nope", "json").status, 401);
});

test("a token with reserved characters maps to a stable path segment", () => {
  const token = reviewShareToken("abc+def/ghi=");
  assert.match(token, /^[A-Za-z0-9_-]+$/);
  assert.equal(reviewShareToken("abc+def/ghi="), token);
  assert.equal(reviewShareToken("already-safe.token"), "already-safe.token");
});

test("seedFeedback populates Jay's V1 feedback and Peter's V2 replies idempotently", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { migrate } = await import("../lib/schema.js");
  const { seedFeedback } = await import("../lib/seed.js");
  const prev = process.env.SKIP_SEED;
  delete process.env.SKIP_SEED;
  try {
    const db = new DatabaseSync(":memory:");
    migrate(db);
    seedFeedback(db); // second call must be idempotent
    const comments = db.prepare("SELECT * FROM comments").all();
    const signoffs = db.prepare("SELECT * FROM signoffs").all();
    assert.equal(comments.length, 6);
    assert.equal(signoffs.length, 4);
    db.close();
  } finally {
    if (prev !== undefined) process.env.SKIP_SEED = prev;
  }
});
