import { NextResponse } from "next/server";
import { syntaxFor } from "@/domain/search/syntax";
import { loadSpec } from "@/server/spec";

export const runtime = "nodejs";

/** GET ?topics → the Markdown specification, or only the parts asked for (UTCP `get_syntax`). */
export async function GET(req: Request) {
  const topics = new URL(req.url).searchParams.get("topics")?.slice(0, 300);
  return new NextResponse(syntaxFor(await loadSpec(req.url), topics), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" } });
}
