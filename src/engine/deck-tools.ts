import { collectData } from "@/domain/deck/csv";
import { stripComments } from "@/domain/source/comments";
import { encodeShare } from "@/domain/share/codec";
import type { SlideEngine } from "./engine";

/** What AI tools can do with a deck, shared by the MCP server (packages/mcp) and the website's UTCP routes. */

export interface Validation {
  ok: boolean;
  slides: number;
  titles: string[];
  problems: { line: number; severity: string; message: string }[];
}

export function validateDeck(ctx: { engine: SlideEngine }, markdown: string): Validation {
  const deck = ctx.engine.parse(markdown);
  const problems = deck.problems.map((p) => ({ line: p.line + 1, severity: p.sev, message: p.msg }));
  return {
    ok: deck.slides.length > 0 && !problems.some((p) => p.severity === "error"),
    slides: deck.slides.length,
    titles: deck.slides.map((s, i) => s.title || `Slide ${i + 1}`),
    problems,
  };
}

/** A view-only link that carries the deck itself (same format as the app's share links). */
export async function previewLink(ctx: { appUrl: string }, markdown: string, path = "deck.md", read?: (path: string) => string | undefined): Promise<string> {
  const name = path.split("/").pop()!.replace(/\.md$/, "") || "deck";
  const files = read ? collectData(markdown, path, read) : {};
  const encoded = await encodeShare({ v: 1, md: stripComments(markdown), ...(Object.keys(files).length ? { files } : {}), path, name, created: Date.now(), opts: { notes: true, download: true, present: false } });
  return `${ctx.appUrl.replace(/\/+$/, "")}/v#${encoded}`;
}
