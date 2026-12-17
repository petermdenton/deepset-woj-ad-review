import { commentPatch } from "../../../../../../lib/api.js";
import { respond } from "../../../../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PATCH(req, context) {
  const { token, id } = await context.params;
  const body = await req.json().catch(() => null);
  return respond(commentPatch(token, id, body));
}
