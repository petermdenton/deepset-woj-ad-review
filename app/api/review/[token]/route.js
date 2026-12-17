import { reviewGet } from "../../../../lib/api.js";
import { respond } from "../../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req, context) {
  const { token } = await context.params;
  return respond(reviewGet(token));
}
