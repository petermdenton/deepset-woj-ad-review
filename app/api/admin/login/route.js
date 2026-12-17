import { adminLogin } from "../../../../lib/api.js";
import { respond } from "../../../../lib/respond.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const password = body && typeof body.password === "string" ? body.password : "";
  return respond(adminLogin(password));
}
