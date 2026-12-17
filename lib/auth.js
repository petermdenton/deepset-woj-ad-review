import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE = "deepset_admin";

export function adminPassword() {
  return process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSCODE || "";
}

export function sessionSecret() {
  const secret = process.env.SESSION_SECRET || "";
  return secret.length >= 16 ? secret : "";
}

export function passwordsMatch(input, expected) {
  const left = createHash("sha256").update(String(input)).digest();
  const right = createHash("sha256").update(String(expected)).digest();
  return timingSafeEqual(left, right);
}

export function issueAdminToken() {
  const secret = sessionSecret();
  if (!secret) return null;
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 14;
  const payload = `v1.${exp}`;
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token) {
  const secret = sessionSecret();
  if (!secret || !token) return false;
  const parts = String(token).split(".");
  if (parts.length !== 3) return false;
  const [version, exp, sig] = parts;
  if (version !== "v1") return false;
  const expected = createHmac("sha256", secret).update(`${version}.${exp}`).digest("base64url");
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return false;
  const expires = Number(exp);
  return Number.isFinite(expires) && expires > Date.now();
}

export function readCookie(req, name = COOKIE) {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function isAdminRequest(req) {
  return verifyAdminToken(readCookie(req));
}

export function adminCookieHeader(token) {
  const secure = process.env.COOKIE_SECURE === "1" ? "; Secure" : "";
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=1209600${secure}`;
}

export function clearAdminCookieHeader() {
  const secure = process.env.COOKIE_SECURE === "1" ? "; Secure" : "";
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function newShareToken() {
  return randomBytes(24).toString("base64url");
}

// Render's generateValue is standard base64, which can include "+", "/" and "=".
// Those cannot be one path segment. A token that is already a single URL segment
// is kept as written. Anything else becomes a stable base64url hash.
export function reviewShareToken(raw) {
  const token = String(raw ?? "").trim();
  if (!token) return "";
  if (/^[A-Za-z0-9._~-]+$/.test(token)) return token;
  return createHash("sha256").update(token).digest("base64url");
}
