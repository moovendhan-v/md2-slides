import { NextResponse } from "next/server";
import { validateDeck } from "@/engine/deck-tools";
import { getServerEngine } from "@/engine/server";
import { readDeckRequest } from "@/server/deck-request";

export const runtime = "nodejs";

/** POST { markdown } → slide count, titles and problems (UTCP `validate_deck`). */
export async function POST(req: Request) {
  const deck = await readDeckRequest(req);
  if (deck instanceof NextResponse) return deck;
  return NextResponse.json(validateDeck({ engine: await getServerEngine() }, deck.markdown));
}
