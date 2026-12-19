import { randomUUID } from "node:crypto";
import { newShareToken, reviewShareToken } from "./auth.js";
import { adIndex, loadContent, snippetSources } from "./content.js";
import { getDb } from "./db.js";
import { ReviewError } from "./errors.js";

const SOURCES = new Set(snippetSources());

function now() {
  return new Date().toISOString();
}

function all(sql, ...params) {
  return getDb().prepare(sql).all(...params).map((row) => ({ ...row }));
}

function get(sql, ...params) {
  const row = getDb().prepare(sql).get(...params);
  return row ? { ...row } : null;
}

function run(sql, ...params) {
  return getDb().prepare(sql).run(...params);
}

export function ensureReview() {
  const database = getDb();
  const row = database.prepare("SELECT * FROM reviews LIMIT 1").get();
  const wanted = reviewShareToken(process.env.REVIEW_TOKEN);
  if (!row) {
    const token = wanted || newShareToken();
    database.prepare("INSERT INTO reviews (id, share_token, created_at) VALUES (?, ?, ?)").run(randomUUID(), token, now());
    return get("SELECT * FROM reviews LIMIT 1");
  }
  if (wanted && row.share_token !== wanted) {
    database.prepare("UPDATE reviews SET share_token = ? WHERE id = ?").run(wanted, row.id);
    return get("SELECT * FROM reviews WHERE id = ?", row.id);
  }
  return { ...row };
}

export function getReview() {
  return ensureReview();
}

function assertToken(token) {
  const review = getReview();
  if (!review || review.share_token !== token) {
    throw new ReviewError(404, "This review link is not valid.");
  }
  return review;
}

function cleanName(name) {
  const trimmed = String(name ?? "").trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new ReviewError(400, "Enter a name, up to 80 characters.");
  }
  return trimmed;
}

function cleanBody(body) {
  const trimmed = String(body ?? "").trim();
  if (trimmed.length < 1 || trimmed.length > 2000) {
    throw new ReviewError(400, "Enter a comment, up to 2000 characters.");
  }
  return trimmed;
}

function canonicalReviewer(name) {
  const cleaned = cleanName(name);
  try {
    const known = loadContent().reviewers.find((reviewer) => reviewer.toLowerCase() === cleaned.toLowerCase());
    return known || cleaned;
  } catch {
    return cleaned;
  }
}

function locate(adId) {
  const found = adIndex(loadContent()).get(adId);
  if (!found) throw new ReviewError(400, "That ad is not in this review.");
  return found;
}

function presentComment(row) {
  return {
    id: row.id,
    parent_id: row.parent_id ?? null,
    author_name: row.author_name,
    body: row.body,
    anchor: row.anchor ?? null,
    timestamp_sec: row.timestamp_sec == null ? null : Number(row.timestamp_sec),
    snippet: row.snippet ?? null,
    snippet_source: row.snippet_source ?? null,
    resolved: Number(row.resolved) === 1,
    created_at: row.created_at,
  };
}

function presentSignoff(row) {
  return {
    id: row.id,
    reviewer_name: row.reviewer_name,
    status: row.status,
    note: row.note ?? "",
    updated_at: row.updated_at,
  };
}

function getCommentRow(id) {
  return get("SELECT * FROM comments WHERE id = ?", id);
}

function rootComment(comment) {
  let current = comment;
  const seen = new Set();
  while (current.parent_id) {
    if (seen.has(current.id)) break;
    seen.add(current.id);
    const parent = getCommentRow(current.parent_id);
    if (!parent) break;
    current = parent;
  }
  return current;
}

export function reviewPayload(token) {
  const review = getReview();
  if (!review || review.share_token !== token) return null;
  const content = loadContent();
  const comments = all("SELECT * FROM comments ORDER BY created_at ASC, id ASC");
  const signoffs = all("SELECT * FROM signoffs ORDER BY updated_at ASC, id ASC");
  return {
    title: content.title,
    reviewers: content.reviewers,
    ads: content.ads.map((ad) => ({
      ...ad,
      video_url: `/videos/${ad.video}`,
      poster_url: `/posters/${ad.poster}`,
      previous_version: ad.previous_version
        ? {
            ...ad.previous_version,
            video_url: `/videos/${ad.previous_version.video}`,
            poster_url: `/posters/${ad.previous_version.poster}`,
          }
        : null,
      comments: comments.filter((row) => row.variant_id === ad.id).map(presentComment),
      signoffs: signoffs.filter((row) => row.variant_id === ad.id).map(presentSignoff),
    })),
  };
}

export function addComment(token, input) {
  assertToken(token);
  const adId = String(input?.variant_id ?? input?.ad_id ?? "");
  locate(adId);
  const author = cleanName(input?.author_name);
  const body = cleanBody(input?.body);

  let parentId = null;
  if (input?.parent_id) {
    const parent = getCommentRow(String(input.parent_id));
    if (!parent || parent.variant_id !== adId) {
      throw new ReviewError(400, "That comment can't be replied to.");
    }
    parentId = rootComment(parent).id;
  }

  let anchor = null;
  let timestamp = null;
  let snippet = null;
  let snippetSource = null;
  if (!parentId) {
    if (input?.anchor !== "video" && input?.anchor !== "text") {
      throw new ReviewError(400, "Choose a video frame or the text.");
    }
    anchor = input.anchor;
    if (anchor === "video") {
      const value = Number(input.timestamp_sec);
      if (!Number.isFinite(value) || value < 0 || value > 60) {
        throw new ReviewError(400, "That timestamp is outside the cut.");
      }
      timestamp = Math.round(value * 1000) / 1000;
    } else if (input.snippet != null && String(input.snippet).trim()) {
      snippet = String(input.snippet).trim().replace(/\s+/g, " ").slice(0, 500);
      if (SOURCES.has(input?.snippet_source)) snippetSource = input.snippet_source;
    }
  }

  const id = randomUUID();
  run(
    `INSERT INTO comments (
      id, variant_id, parent_id, author_name, body, anchor, timestamp_sec, snippet, snippet_source, resolved, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    id,
    adId,
    parentId,
    author,
    body,
    anchor,
    timestamp,
    snippet,
    snippetSource,
    now(),
  );
  return { ...presentComment(getCommentRow(id)), variant_id: adId };
}

export function setResolved(token, id, resolved) {
  assertToken(token);
  if (typeof resolved !== "boolean") throw new ReviewError(400, "resolved must be true or false.");
  const comment = getCommentRow(id);
  if (!comment) throw new ReviewError(404, "That comment was not found.");
  const root = rootComment(comment);
  run("UPDATE comments SET resolved = ? WHERE id = ?", resolved ? 1 : 0, root.id);
  return { ...presentComment(getCommentRow(root.id)), variant_id: root.variant_id };
}

export function setSignoff(token, input) {
  assertToken(token);
  const adId = String(input?.variant_id ?? input?.ad_id ?? "");
  locate(adId);
  const name = canonicalReviewer(input?.author_name ?? input?.reviewer_name);
  const status = input?.status;
  if (status !== "approve" && status !== "changes" && status !== "reject") {
    throw new ReviewError(400, "Status must be approve, changes, or reject.");
  }
  let note = "";
  if (input?.note != null) {
    note = String(input.note).trim();
    if (note.length > 2000) throw new ReviewError(400, "Keep the note under 2000 characters.");
  }
  const existing = get("SELECT * FROM signoffs WHERE variant_id = ? AND lower(reviewer_name) = lower(?)", adId, name);
  const stamped = now();
  if (existing) {
    run(
      "UPDATE signoffs SET reviewer_name = ?, status = ?, note = ?, updated_at = ? WHERE id = ?",
      name,
      status,
      note,
      stamped,
      existing.id,
    );
    return { ...presentSignoff(get("SELECT * FROM signoffs WHERE id = ?", existing.id)), variant_id: adId };
  }
  const id = randomUUID();
  run(
    "INSERT INTO signoffs (id, variant_id, reviewer_name, status, note, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    id,
    adId,
    name,
    status,
    note,
    stamped,
  );
  return { ...presentSignoff(get("SELECT * FROM signoffs WHERE id = ?", id)), variant_id: adId };
}

function placeAd(adId) {
  return adIndex(loadContent()).get(adId) ?? null;
}

export function exportBundle() {
  const review = getReview();
  const comments = all("SELECT * FROM comments ORDER BY created_at ASC, id ASC").map((row) => {
    const ad = placeAd(row.variant_id);
    return {
      ...presentComment(row),
      variant_id: row.variant_id,
      ad_id: row.variant_id,
      ad_title: ad?.title ?? "",
      version: ad?.version ?? "",
    };
  });
  const signoffs = all("SELECT * FROM signoffs ORDER BY updated_at ASC, id ASC").map((row) => {
    const ad = placeAd(row.variant_id);
    return {
      ...presentSignoff(row),
      variant_id: row.variant_id,
      ad_id: row.variant_id,
      ad_title: ad?.title ?? "",
      version: ad?.version ?? "",
    };
  });
  return {
    exported_at: now(),
    review_path: review ? `/r/${review.share_token}` : null,
    comments,
    signoffs,
  };
}

export function feedbackCounts() {
  const comments = get("SELECT COUNT(*) AS n FROM comments");
  const open = get("SELECT COUNT(*) AS n FROM comments WHERE parent_id IS NULL AND resolved = 0");
  const signoffs = get("SELECT COUNT(*) AS n FROM signoffs");
  return {
    comments: Number(comments?.n ?? 0),
    open_notes: Number(open?.n ?? 0),
    signoffs: Number(signoffs?.n ?? 0),
  };
}
