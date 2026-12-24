import type { Deck } from "@/engine/types";

/** One slide as written in the Markdown. A long one is shown as several slides (`count`), which stay together. */
export interface SlideUnit {
  /** Index of its first slide in the deck. */
  from: number;
  count: number;
  /** Line it starts on. */
  line: number;
  /** Without empty lines, which moving a slide tidies up. */
  text: string;
}

export function slideUnits(deck: Deck, src: string): SlideUnit[] {
  const out: SlideUnit[] = [];
  deck.slides.forEach((s, i) => {
    const last = out[out.length - 1];
    // Slides taken from another file (`src:`) are one line here.
    if (last?.line === s.startLine) last.count++;
    else out.push({ from: i, count: 1, line: s.startLine, text: "" });
  });
  const lines = src.split("\n");
  out.forEach((u, i) => (u.text = lines.slice(u.line, out[i + 1] ? out[i + 1].line - 1 : undefined).filter((l) => l.trim()).join("\n")));
  return out;
}

export interface Keyed {
  key: number;
  text: string;
}

/**
 * Tell which slide is which after an edit, so a moved one can glide to its new place and a new one can
 * appear. The same text is the same slide; one whose text changed is matched by what is left, in order.
 */
export function keepKeys(before: Keyed[], texts: string[]): Keyed[] {
  const used = new Set<number>();
  const out: (Keyed | undefined)[] = texts.map((text, i) => {
    if (before[i]?.text !== text) return undefined;
    used.add(before[i].key);
    return before[i];
  });
  const byText = new Map<string, Keyed[]>();
  for (const b of before) if (!used.has(b.key)) byText.set(b.text, [...(byText.get(b.text) ?? []), b]);
  texts.forEach((text, i) => {
    const same = out[i] ? undefined : byText.get(text)?.shift();
    if (!same) return;
    used.add(same.key);
    out[i] = same;
  });
  const left = before.filter((b) => !used.has(b.key));
  let next = Math.max(0, ...before.map((b) => b.key)) + 1;
  // A slide was added: the ones left over keep their key only where they were.
  const grew = texts.length > before.length;
  return texts.map((text, i) => {
    const kept = out[i];
    if (kept) return kept;
    const at = grew ? left.findIndex((b) => b === before[i]) : 0;
    const old = at >= 0 ? left.splice(at, 1)[0] : undefined;
    return { key: old?.key ?? next++, text };
  });
}
