import { getDb } from "../../../lib/db.js";
import { respond } from "../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    getDb().prepare("SELECT 1 AS ok").get();
    return respond({ status: 200, body: { ok: true } });
  } catch (error) {
    console.error(error);
    return respond({ status: 500, body: { error: "Something went wrong." } });
  }
}
