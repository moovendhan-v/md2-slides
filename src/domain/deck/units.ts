import type { Block, Deck, Slide } from "@/engine/types";
import { canSeparate } from "@/domain/source/pages";

/** What is moved as one: a page, or the slides taken from another file, which stay together. */
export interface SlideUnit {
  /** Index of its first slide in the deck. */
  from: number;
  count: number;
  /** What is on it, to know it again after an edit. */
  text: string;
}

/** The words on a slide. The same whether it is a page of a long slide or written on its own. */
const words = (s: Slide) =>
  [s.kicker, s.title, s.body, ...s.groups.flat().flatMap((b: Block) => [b.text, b.src, ...(b.rows ?? []), ...(b.code ?? []), ...(b.tableRows ?? []).map((r) => r.join("|"))])].filter(Boolean).join("\n");

export function slideUnits(deck: Deck, src: string): SlideUnit[] {
  const lines = src.split("\n");
  const out: SlideUnit[] = [];
  deck.slides.forEach((s, i) => {
    const before = deck.slides[i - 1];
    // Slides taken from another file (`src:`) are one line here.
    if (before?.startLine === s.startLine && !canSeparate(lines, deck, i)) {
      const last = out[out.length - 1];
      last.count++;
      last.text += `\n${words(s)}`;
    } else out.push({ from: i, count: 1, text: words(s) });
  });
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
