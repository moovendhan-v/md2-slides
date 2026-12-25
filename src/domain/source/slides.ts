import type { Deck } from "@/engine/types";
import { commentsAbove, withoutComments } from "./comments";
import { frontMatterEnd, metaKeys, writeMeta } from "./frontmatter";

/** Slide-level source edits. All functions are pure: (src, …) → new src. */

export function slideRange(src: string, deck: Deck, i: number) {
  const L = src.split("\n");
  const sl = deck.slides[i];
  const nx = deck.slides[i + 1];
  return { L, start: sl.startLine, end: nx ? nx.startLine - 2 : L.length - 1, next: nx };
}

export function duplicateSlide(src: string, deck: Deck, i: number): string {
  const { L, start, end } = slideRange(src, deck, i);
  L.splice(end + 1, 0, "---", ...withoutComments(L.slice(start, end + 1)));
  return L.join("\n");
}

export function deleteSlide(src: string, deck: Deck, i: number): string {
  const { L, start, end, next } = slideRange(src, deck, i);
  if (i > 0 && L[start - 1]?.trim() === "---") L.splice(start - 1, end - start + 2);
  else if (next) L.splice(start, next.startLine - start);
  else return src;
  return L.join("\n");
}

/** Insert a new slide after slide `i`. Returns the new source and the line to focus. */
export function insertSlideAfter(src: string, deck: Deck, i: number, md: string) {
  const L = src.split("\n");
  const nx = deck.slides[i + 1];
  const at = nx ? nx.startLine - 1 : L.length;
  L.splice(at, 0, "---", ...md.trim().split("\n"), "");
  return { src: L.join("\n"), focus: at + 1 };
}

/**
 * Give every section of slide `i` its own slide: a `---` before each heading of the highest level
 * below the title. Headings inside code or `:::` blocks are left alone. Returns `src` if there are none.
 */
export function splitAtHeadings(src: string, deck: Deck, i: number): string {
  const { L, start, end } = slideRange(src, deck, i);
  const titleLine = deck.slides[i].titleLine;
  const found: { line: number; level: number }[] = [];
  let fence = "";
  for (let n = start; n <= end; n++) {
    const mark = L[n].match(/^\s*(`{3,}|~{3,}|:{3,})(.*)$/);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = "";
    } else if (mark) fence = mark[1];
    else {
      const h = L[n].match(/^(#{1,6})\s+\S/);
      if (h && n > titleLine && n > start) found.push({ line: n, level: h[1].length });
    }
  }
  const level = Math.min(...found.map((h) => h.level));
  const at = found.filter((h) => h.level === level).reverse();
  for (const h of at) {
    const line = Math.max(start, commentsAbove(L, h.line));
    L.splice(line, 0, ...(L[line - 1]?.trim() ? [""] : []), "---", "");
  }
  return at.length ? L.join("\n") : src;
}

/** Replace a lone `/` or blank line, or insert below the caret line. */
export function insertAtLine(src: string, line: number, txt: string) {
  const L = src.split("\n");
  const cur = (L[line] || "").trim();
  const ins = txt.split("\n");
  if (cur === "" || cur === "/") {
    L.splice(line, 1, ...ins);
    return { src: L.join("\n"), focus: line };
  }
  const at = Math.min(line + 1, L.length);
  L.splice(at, 0, "", ...ins);
  return { src: L.join("\n"), focus: at + 1 };
}

export function appendSlides(src: string, md: string): string {
  const lines = md.trim().split("\n");
  // Variables the slides bring along go to the deck's front matter, unless it has them.
  const end = frontMatterEnd(lines);
  const own = metaKeys(src);
  const deck = lines.slice(1, Math.max(1, end)).reduce((s, l) => {
    const [, key, value] = l.match(/^([\w-]+):\s*(.*)$/) ?? [];
    return key && !own.has(key) ? writeMeta(s, key, value) : s;
  }, src);
  const L = deck.replace(/\n+$/, "").split("\n");
  L.push("---", ...lines.slice(end + 1));
  return L.join("\n") + "\n";
}

/** Trim trailing whitespace and collapse blank-line runs. */
export const formatSource = (src: string) =>
  src
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n*$/, "\n");

/** Byte offset of the start of `line` (for textarea selection). */
export function lineOffset(src: string, line: number) {
  const L = src.split("\n");
  let off = 0;
  for (let i = 0; i < line && i < L.length; i++) off += L[i].length + 1;
  return { start: off, end: off + (L[line] || "").length };
}
