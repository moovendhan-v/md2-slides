import { NextResponse } from "next/server";
import { LIBRARY_KINDS, type LibraryKind } from "@/domain/search/library";
import { serverLibrary } from "@/server/library";

export const runtime = "nodejs";

/** GET ?query&kind&limit → the best matching decks, layouts and blocks, without their Markdown (UTCP `search_library`). */
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams;
  const query = (u.get("query") ?? "").slice(0, 300);
  const kind = (u.get("kind") || undefined) as LibraryKind | undefined;
  if (!query.trim()) return NextResponse.json({ error: "query is required" }, { status: 400 });
  if (kind && !LIBRARY_KINDS.includes(kind)) return NextResponse.json({ error: `kind must be one of ${LIBRARY_KINDS.join(", ")}` }, { status: 400 });
  return NextResponse.json((await serverLibrary()).search(query, { kind, limit: Number(u.get("limit")) || undefined }), { headers: { "cache-control": "public, max-age=300" } });
}
