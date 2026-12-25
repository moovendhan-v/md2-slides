import type { Deck, Slide } from "@/engine/types";
import { slideRange } from "./slides";

/** Per-slide `<!-- key: value; … -->` directive editing. */

const SCAN = 4;
const isDirective = (l: string) => /^<!--\s*\w+\s*:.*-->$/.test(l.trim());
const isLayout = (l: string) => /^<!--\s*layout:/.test(l.trim());

export function parseDirective(line: string): Record<string, string> {
  const map: Record<string, string> = {};
  const clean = line.trim().replace(/^<!--\s*|\s*-->$/g, "");
  const regex = /(?:^|;\s*)([a-zA-Z0-9_]+)\s*:\s*(.*?)(?=(?:;\s*[a-zA-Z0-9_]+\s*:|$))/g;
  let match;
  while ((match = regex.exec(clean)) !== null) {
    map[match[1]] = match[2].trim();
  }
  return map;
}

const render = (map: Record<string, string>) =>
  Object.keys(map).length ? `<!-- ${Object.entries(map).map(([a, b]) => `${a}: ${b}`).join("; ")} -->` : null;

function findLine(L: string[], start: number, test: (l: string) => boolean) {
  // A short slide ends before that: what follows belongs to the next one.
  for (let i = start; i < Math.min(L.length, start + SCAN) && L[i].trim() !== "---"; i++) if (test(L[i])) return i;
  return -1;
}

function upsertLine(L: string[], at: number, insertAt: number, line: string | null) {
  if (at >= 0) {
    if (line) L[at] = line;
    else L.splice(at, 1);
  } else if (line) L.splice(insertAt, 0, line);
}

/** Set (or clear with '') a style directive such as `bg`, `accent`, `transition`. */
export function setDirective(src: string, slide: Slide, key: string, value: string | null): string {
  const L = src.split("\n");
  const at = findLine(L, slide.startLine, (l) => isDirective(l) && !/layout:/.test(l));
  const map = at >= 0 ? parseDirective(L[at]) : {};
  if (value === "" || value == null) delete map[key];
  else map[key] = value;
  upsertLine(L, at, slide.startLine, render(map));
  return L.join("\n");
}

const hasMedia = (layout: string) => /^(image|diagonal|circle|arch)/.test(layout);

/** Replace the slide's `<!-- layout: … -->` line (keeps its image for media layouts). */
export function setLayout(src: string, slide: Slide, layout: string): string {
  const L = src.split("\n");
  const at = findLine(L, slide.startLine, isLayout);
  const img = hasMedia(layout) ? `; image: ${slide.dir.image || ""}` : "";
  upsertLine(L, at, slide.startLine, layout ? `<!-- layout: ${layout}${img} -->` : null);
  return L.join("\n");
}

/** Update the `image:` key on the slide's layout line. */
export function setLayoutImage(src: string, slide: Slide, url: string): string {
  const L = src.split("\n");
  const at = findLine(L, slide.startLine, isLayout);
  if (at < 0) {
    const lay = slide.layout || "image-top";
    upsertLine(L, -1, slide.startLine, `<!-- layout: ${lay}; image: ${url} -->`);
    return L.join("\n");
  }
  const map = parseDirective(L[at]);
  map.image = url;
  L[at] = render(map) ?? L[at];
  return L.join("\n");
}

export interface AddedImage {
  ref: string;
  /** Attributes that give it its place, from `imageSize`. */
  size: string;
  alt?: string;
}

/** Width and height of a slide's content area under a title, in percent of the slide's width. */
const ROOM = { width: 86, height: 30 };

/** Attributes that show a whole picture (the default crops to 16:9) at a size that leaves room for a title. */
export function imageSize(width: number, height: number, columns = 1): string {
  if (!width || !height) return "";
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const d = gcd(width, height);
  const w = Math.min(100, Math.max(10, Math.round((((ROOM.height * width) / height) * columns * 20) / ROOM.width) * 5));
  return `{ar=${width / d}:${height / d}${w < 100 ? ` w=${w}` : ""}}`;
}

/**
 * Add images to slide `i`: the first fills the picture area of a layout that has an empty one,
 * the others go below the slide's content, above its notes.
 */
export function addImageToSlide(src: string, deck: Deck, i: number, images: AddedImage[]): string {
  const slide = deck.slides[i];
  if (!slide) return src;
  const { L, start, end } = slideRange(src, deck, i);
  const fill = hasMedia(slide.layout) && !slide.dir.image;
  const rest = fill ? images.slice(1) : images;
  if (rest.length) {
    let at = L.findIndex((l, n) => n >= start && n <= end && /^Note:/.test(l));
    if (at < 0) at = end + 1;
    while (at > start && !L[at - 1].trim()) at--;
    L.splice(at, 0, ...(at > start ? [""] : []), ...rest.map((r) => `![${r.alt ?? ""}](${r.ref})${r.size}`), ...(L[at]?.trim() ? [""] : []));
  }
  const out = L.join("\n");
  return fill ? setLayoutImage(out, slide, images[0].ref) : out;
}

export { hasMedia as isMediaLayout };
