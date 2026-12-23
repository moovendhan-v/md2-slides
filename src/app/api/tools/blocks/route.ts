import { NextResponse } from "next/server";
import snippets from "@/data/snippets.json";

export const runtime = "nodejs";

/** GET ?query → ready-made blocks (UTCP `list_blocks`). */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("query")?.toLowerCase();
  return NextResponse.json(snippets.filter((s) => !q || `${s.label} ${s.cat}`.toLowerCase().includes(q)).map(({ label, cat, md }) => ({ label, category: cat, markdown: md })));
}
