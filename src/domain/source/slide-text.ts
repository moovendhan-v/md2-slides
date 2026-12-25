import { isCommentSegment } from "./comments";
import { parseOutline } from "./outline";

/** Speaker notes: everything from `Note:` to the end of the slide. */
const NOTE = /^\s*note:[ \t]*/i;

/** Index in the text of the slide written at `line`. */
export const slideIndexAt = (src: string, line: number) => Math.max(0, parseOutline(src).slides.findLastIndex((s) => s.line <= line));

export function readNotes(src: string, line: number): string {
  const s = parseOutline(src).slides[slideIndexAt(src, line)];
  const seg = s?.segments.find((x) => x.kind === "notes");
  return seg ? seg.lines.join("\n").replace(NOTE, "").trimEnd() : "";
}

export function writeNotes(src: string, line: number, text: string): string {
  const s = parseOutline(src).slides[slideIndexAt(src, line)];
  if (!s) return src;
  const L = src.split("\n");
  const seg = s.segments.find((x) => x.kind === "notes");
  // A line with only `---` would end the slide.
  const value = text.replace(/^[ \t]*---[ \t]*$/gm, "—").replace(/\s+$/, "");
  const last = s.lines.findLastIndex((l) => l.trim());
  if (!seg) {
    if (!value) return src;
    L.splice(s.line + last + 1, 0, "", ...`Note: ${value}`.split("\n"));
  } else L.splice(s.line + seg.start, last - seg.start + 1, ...(value ? `Note: ${value}`.split("\n") : []));
  return L.join("\n");
}

/**
 * Put a block into the slide written at `line`: after the block at `after`, or at its end, before the notes.
 * Unlike inserting at the caret this never lands inside another block. Also says where the new block starts.
 */
export function insertBlock(src: string, line: number, md: string, after?: number): { src: string; line: number } {
  const s = parseOutline(src).slides[slideIndexAt(src, line)];
  const L = src.split("\n");
  const seg = after === undefined ? undefined : s.segments.find((x) => s.line + x.start <= after && after <= s.line + x.end);
  const before = s.segments.filter((x) => x.kind !== "notes");
  // Comments at the end are about the slide: above a block, they would be about that.
  while (isCommentSegment(before.at(-1))) before.pop();
  const prev = seg && seg.kind !== "notes" ? seg : before[before.length - 1];
  const at = prev ? s.line + prev.end + 1 : s.line + (s.segments[0]?.start ?? 0);
  const block = md.trim().split("\n");
  const pad = prev ? [""] : [];
  L.splice(at, 0, ...pad, ...block, ...(L[at] === undefined || L[at].trim() ? [""] : []));
  return { src: L.join("\n"), line: at + pad.length };
}

