import type { OutlineSlide, Segment } from "./outline";
import { parseOutline } from "./outline";
import { slideIndexAt } from "./slide-text";

/** A slide as a page to write on: its kicker and title, and everything else in order. */
export interface PageParts {
  slide: OutlineSlide;
  index: number;
  count: number;
  kicker?: Segment;
  title?: Segment;
  rest: Segment[];
}

export function pageParts(src: string, line: number): PageParts {
  const slides = parseOutline(src).slides;
  const index = slideIndexAt(src, line);
  const slide = slides[index];
  const kicker = slide.segments.findLast((s) => s.kind === "kicker");
  const title = slide.segments.find((s) => s.kind === "heading" && /^\s*#{1,2}\s/.test(s.lines[0]));
  return { slide, index, count: slides.length, kicker, title, rest: slide.segments.filter((s) => s !== kicker && s !== title && s.kind !== "notes") };
}

export const headText = (seg?: Segment) => seg?.lines[0].replace(/^\s*(#{1,6}|\^)\s+/, "").trim() ?? "";

/** Write the title or kicker of the slide at `line`. Empty takes it out. */
export function setHead(src: string, line: number, part: "title" | "kicker", value: string): string {
  const p = pageParts(src, line);
  const L = src.split("\n");
  const text = value.replace(/\s*\n\s*/g, " ").trim();
  const seg = p[part];
  if (seg) {
    const mark = seg.lines[0].match(/^\s*(#{1,6}|\^)\s+/)![0];
    L.splice(p.slide.line + seg.start, 1, ...(text ? [mark + text] : []));
    return L.join("\n");
  }
  if (!text) return src;
  const next = part === "title" ? `# ${text}` : `^ ${text}`;
  // The kicker goes under the title, a title before everything but settings.
  const first = p.slide.segments.find((s) => s.kind !== "directive" && s.kind !== "comment");
  const at = part === "kicker" && p.title ? p.slide.line + p.title.end + 1 : first ? p.slide.line + first.start : p.slide.line + (p.slide.segments.at(-1)?.end ?? -1) + 1;
  L.splice(at, 0, next);
  return L.join("\n");
}
