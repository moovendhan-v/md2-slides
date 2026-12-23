import { NextResponse } from "next/server";
import { previewLink, validateDeck } from "@/engine/deck-tools";
import { getServerEngine } from "@/engine/server";
import { readDeckRequest } from "@/server/deck-request";

export const runtime = "nodejs";

/** POST { markdown, name? } → a view-only link holding the deck (UTCP `create_deck_link`). Nothing is stored. */
export async function POST(req: Request) {
  const deck = await readDeckRequest(req);
  if (deck instanceof NextResponse) return deck;
  const validation = validateDeck({ engine: await getServerEngine() }, deck.markdown);
  const url = validation.ok ? await previewLink({ appUrl: new URL(req.url).origin }, deck.markdown, deck.name) : null;
  return NextResponse.json({ url, validation }, { headers: { "cache-control": "no-store" } });
}
