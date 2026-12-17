import { commentPost } from "../../../../../lib/api.js";
import { respond } from "../../../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req, context) {
  const { token } = await context.params;
  const body = await req.json().catch(() => null);
  return respond(commentPost(token, body));
}
