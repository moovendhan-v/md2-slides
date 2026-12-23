import { NextResponse } from "next/server";
import { utcpManual } from "@/domain/utcp/manual";

export const runtime = "nodejs";

/** The UTCP manual: tools an AI client can call on this site. URLs follow the host it was asked on. */
export function GET(req: Request) {
  return NextResponse.json(utcpManual(new URL(req.url).origin), { headers: { "cache-control": "public, max-age=300" } });
}
