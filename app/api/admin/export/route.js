import { readCookie } from "../../../../lib/auth.js";
import { adminExport } from "../../../../lib/api.js";
import { respond } from "../../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(req) {
  const format = new URL(req.url).searchParams.get("format");
  return respond(adminExport(readCookie(req), format));
}
