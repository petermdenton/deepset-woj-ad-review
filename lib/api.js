import { adminPassword, issueAdminToken, passwordsMatch, sessionSecret, verifyAdminToken } from "./auth.js";
import { EXPORT_HEADERS, toCsv } from "./csv.js";
import { ReviewError } from "./errors.js";
import { addComment, exportBundle, reviewPayload, setResolved, setSignoff } from "./store.js";

function fail(error) {
  if (error instanceof ReviewError) return { status: error.status, body: { error: error.message } };
  console.error(error);
  return { status: 500, body: { error: "Something went wrong." } };
}

export function reviewGet(token) {
  try {
    const review = reviewPayload(token);
    if (!review) return { status: 404, body: { error: "This review link is not valid." } };
    return { status: 200, body: { review } };
  } catch (error) {
    return fail(error);
  }
}

export function commentPost(token, body) {
  try {
    if (!body || typeof body !== "object") return { status: 400, body: { error: "Send a comment." } };
    const comment = addComment(token, body);
    return { status: 201, body: { comment, review: reviewPayload(token) } };
  } catch (error) {
    return fail(error);
  }
}

export function commentPatch(token, id, body) {
  try {
    if (!body || typeof body !== "object") return { status: 400, body: { error: "Send resolved true or false." } };
    const comment = setResolved(token, id, body.resolved);
    return { status: 200, body: { comment, review: reviewPayload(token) } };
  } catch (error) {
    return fail(error);
  }
}

export function signoffPost(token, body) {
  try {
    if (!body || typeof body !== "object") return { status: 400, body: { error: "Send a sign-off." } };
    const signoff = setSignoff(token, body);
    return { status: 200, body: { signoff, review: reviewPayload(token) } };
  } catch (error) {
    return fail(error);
  }
}

export function adminLogin(password) {
  const expected = adminPassword();
  if (!expected || !sessionSecret()) return { status: 503, body: { error: "Admin login is not configured." } };
  if (!password || !passwordsMatch(password, expected)) {
    return { status: 401, body: { error: "That password is not right." } };
  }
  const cookie = issueAdminToken();
  if (!cookie) return { status: 503, body: { error: "Admin login is not configured." } };
  return { status: 200, body: { ok: true }, cookie };
}

export function adminExport(adminToken, format) {
  if (!verifyAdminToken(adminToken)) return { status: 401, body: { error: "Sign in to the admin view." } };
  try {
    const bundle = exportBundle();
    if (format === "csv") {
      return {
        status: 200,
        raw: toCsv(flatten(bundle), EXPORT_HEADERS),
        contentType: "text/csv; charset=utf-8",
        disposition: 'attachment; filename="deepset-ad-review.csv"',
      };
    }
    return {
      status: 200,
      body: bundle,
      contentType: "application/json; charset=utf-8",
      disposition: 'attachment; filename="deepset-ad-review.json"',
    };
  } catch (error) {
    return fail(error);
  }
}

function flatten(bundle) {
  const rows = [];
  for (const comment of bundle.comments) {
    rows.push({
      record_type: "comment",
      ad_id: comment.ad_id,
      ad_title: comment.ad_title,
      version: comment.version,
      id: comment.id,
      parent_id: comment.parent_id ?? "",
      author: comment.author_name,
      anchor: comment.anchor ?? "",
      timestamp_sec: comment.timestamp_sec ?? "",
      snippet: comment.snippet ?? "",
      snippet_source: comment.snippet_source ?? "",
      body: comment.body,
      resolved: comment.resolved ? "1" : "0",
      status: "",
      note: "",
      at: comment.created_at,
    });
  }
  for (const signoff of bundle.signoffs) {
    rows.push({
      record_type: "signoff",
      ad_id: signoff.ad_id,
      ad_title: signoff.ad_title,
      version: signoff.version,
      id: signoff.id,
      parent_id: "",
      author: signoff.reviewer_name,
      anchor: "",
      timestamp_sec: "",
      snippet: "",
      snippet_source: "",
      body: "",
      resolved: "",
      status: signoff.status,
      note: signoff.note ?? "",
      at: signoff.updated_at,
    });
  }
  return rows;
}
