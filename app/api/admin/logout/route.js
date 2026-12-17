import { respond } from "../../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST() {
  return respond({ status: 200, body: { ok: true }, clearCookie: true });
}
