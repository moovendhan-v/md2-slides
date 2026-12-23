import "server-only";
import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "./rate-limit";

/** Far above any real deck; keeps one request from tying up the engine. */
const MAX_CHARS = 500_000;

export interface DeckRequest {
  markdown: string;
  name?: string;
}

/** Read and check `{ markdown, name? }` for the public deck tools, or say what is wrong. */
export async function readDeckRequest(req: Request): Promise<DeckRequest | NextResponse> {
  const wait = rateLimit(`deck-tools:${clientIp(req)}`, 60, 60_000);
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });
  if (wait) return fail(`Too many requests. Try again in ${wait}s`, 429);
  const body = (await req.json().catch(() => null)) as Partial<DeckRequest> | null;
  if (typeof body?.markdown !== "string" || !body.markdown.trim()) return fail("Body must be { markdown: string }", 400);
  if (body.markdown.length > MAX_CHARS) return fail(`The deck is too long (limit ${MAX_CHARS} characters)`, 413);
  return { markdown: body.markdown, name: typeof body.name === "string" ? body.name.slice(0, 100) : undefined };
}
