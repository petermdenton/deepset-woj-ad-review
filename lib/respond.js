import { NextResponse } from "next/server";
import { adminCookieHeader, clearAdminCookieHeader } from "./auth.js";

export function respond(result) {
  if (result.raw != null) {
    return new NextResponse(result.raw, {
      status: result.status,
      headers: {
        "content-type": result.contentType,
        "content-disposition": result.disposition || "inline",
        "cache-control": "no-store",
      },
    });
  }
  const response = NextResponse.json(result.body ?? {}, {
    status: result.status,
    headers: {
      "cache-control": "no-store",
      ...(result.contentType ? { "content-type": result.contentType } : {}),
      ...(result.disposition ? { "content-disposition": result.disposition } : {}),
    },
  });
  if (result.cookie) response.headers.set("set-cookie", adminCookieHeader(result.cookie));
  if (result.clearCookie) response.headers.set("set-cookie", clearAdminCookieHeader());
  return response;
}
