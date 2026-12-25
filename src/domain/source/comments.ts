import { parseOutline, type OutlineSlide, type Segment } from "./outline";

/**
 * Comments of a team on the slides, written in the deck itself: each is a line that no slide shows.
 *
 *   <!-- @ana 2026-12-25T10:30Z: Is this number right? -->
 *   <!-- re @ben 2026-12-25T11:02Z: Yes, from finance -->      an answer to the one above
 *   <!-- done @ana 2026-12-25T10:30Z: … -->                    the same, resolved
 *
 * Above a block they are about that block, anywhere else about the slide. They travel with the slide when it
 * is moved, and are left out of everything that is sent to others (`stripComments`).
 */

const COMMENT = /^\s*<!--\s*(?:(done|re)\s+)?@([^\s:<>]+)(?:\s+(\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?Z?)?))?\s*:\s*(.*?)\s*-->\s*$/;

export const isComment = (line: string | undefined) => COMMENT.test(line ?? "");
export const isCommentSegment = (s: Segment | undefined) => s?.kind === "comment" && s.lines.length === 1 && isComment(s.lines[0]);

export interface Comment {
  line: number;
  /** The line as written, to find it again when the text above it has changed. */
  raw: string;
  author: string;
  at?: string;
  text: string;
}

export interface Thread extends Comment {
  done: boolean;
  replies: Comment[];
  /** First line of the slide. */
  slide: number;
  /** First line of the block it is about, and what that is. */
  target?: number;
  about?: string;
}

const read = (raw: string, line: number): (Comment & { mark?: string }) | null => {
  const m = raw.match(COMMENT);
  return m && { line, raw, mark: m[1], author: m[2], at: m[3], text: m[4].replace(/<br\s*\/?>/gi, "\n") };
};

/** Names of blocks as people say them. */
const SAY: Record<string, string> = { fence: "block", para: "text", csv: "chart", stats: "numbers", code: "code", table: "table", list: "list", quote: "quote", callout: "callout", image: "image", heading: "heading" };
const NO_BLOCK = new Set(["kicker", "directive", "columns", "notes", "comment"]);

const about = (s: Segment) => {
  const kind = s.kind === "fence" ? s.label.slice(3) : s.kind;
  return SAY[kind] ?? kind;
};

/** The block below segment `i`, or undefined when that is the title, the notes or the end of the slide. */
function blockBelow(slide: OutlineSlide, i: number): Segment | undefined {
  let k = i + 1;
  while (isCommentSegment(slide.segments[k])) k++;
  const s = slide.segments[k];
  if (!s || NO_BLOCK.has(s.kind)) return undefined;
  const title = slide.segments.find((x) => x.kind === "heading" && /^\s*#{1,2}\s/.test(x.lines[0]));
  return s === title ? undefined : s;
}

export function readComments(src: string): Thread[] {
  // Most decks have none, and this is asked with every letter typed.
  if (!/<!--[^\n]*@/.test(src)) return [];
  const out: Thread[] = [];
  for (const slide of parseOutline(src).slides) {
    let open: Thread | null = null;
    slide.segments.forEach((s, i) => {
      const c = isCommentSegment(s) ? read(s.lines[0], slide.line + s.start) : null;
      if (!c) return void (open = null);
      const { mark, ...comment } = c;
      if (mark === "re" && open) return void open.replies.push(comment);
      const block = blockBelow(slide, i);
      open = { ...comment, done: mark === "done", replies: [], slide: slide.line, ...(block ? { target: slide.line + block.start, about: about(block) } : {}) };
      out.push(open);
    });
  }
  return out;
}

const NAME = /[\s:<>@]+/g;

/** A name that fits in a comment. */
export const commentName = (name: string) => name.trim().replace(NAME, "-").replace(/^-+|-+$/g, "") || "someone";

function write(mark: "" | "re" | "done", c: { author: string; at?: string; text: string }): string {
  const text = c.text.trim().replaceAll("-->", "→").replace(/\r?\n/g, "<br>");
  return `<!-- ${mark ? `${mark} ` : ""}@${commentName(c.author)}${c.at ? ` ${c.at}` : ""}: ${text} -->`;
}

export const stamp = (now = new Date()) => `${now.toISOString().slice(0, 16)}Z`;

/** Where the comment stands now: on its line, or wherever its line went. */
function find(L: string[], c: Pick<Comment, "line" | "raw">): number {
  if (L[c.line] === c.raw) return c.line;
  let best = -1;
  L.forEach((l, i) => {
    if (l === c.raw && (best < 0 || Math.abs(i - c.line) < Math.abs(best - c.line))) best = i;
  });
  return best;
}

/** Comment on the slide starting at `slide`, or on its block at `target`. */
export function addComment(src: string, where: { slide: number; target?: number }, c: { author: string; text: string; at?: string }): string {
  if (!c.text.trim()) return src;
  const line = write("", { at: stamp(), ...c });
  const L = src.split("\n");
  if (where.target !== undefined) L.splice(where.target, 0, line);
  else {
    const { slides } = parseOutline(src);
    const s = slides[Math.max(0, slides.findLastIndex((x) => x.line <= where.slide))];
    const last = s.segments.findLast((x) => x.kind !== "notes");
    const at = last ? s.line + last.end + 1 : s.line;
    L.splice(at, 0, ...(last && !isCommentSegment(last) ? [""] : []), line, ...(L[at]?.trim() ? [""] : []));
  }
  return L.join("\n");
}

function edit(src: string, c: Pick<Comment, "line" | "raw">, fn: (L: string[], at: number) => void): string {
  const L = src.split("\n");
  const at = find(L, c);
  if (at < 0) return src;
  fn(L, at);
  return L.join("\n");
}

/** Last line of the thread that starts at `at`. */
function threadEnd(L: string[], at: number): number {
  let end = at;
  for (let i = at + 1; i < L.length && (!L[i].trim() || read(L[i], i)?.mark === "re"); i++) if (L[i].trim()) end = i;
  return end;
}

/** Answering a resolved comment opens it again. */
export const replyTo = (src: string, t: Thread, c: { author: string; text: string; at?: string }) =>
  c.text.trim()
    ? edit(src, t, (L, at) => {
        L.splice(threadEnd(L, at) + 1, 0, write("re", { at: stamp(), ...c }));
        if (t.done) L[at] = write("", t);
      })
    : src;

export const resolveThread = (src: string, t: Thread, done: boolean) => edit(src, t, (L, at) => void (L[at] = write(done ? "done" : "", t)));

export const editComment = (src: string, c: Comment, text: string) =>
  text.trim()
    ? edit(src, c, (L, at) => {
        const mark = read(L[at], at)?.mark as "re" | "done" | undefined;
        L[at] = write(mark ?? "", { ...c, text });
      })
    : src;

/** Take lines out, and the empty one they would leave as a second. */
function cut(L: string[], from: number, to: number) {
  L.splice(from, to - from + 1);
  if (from > 0 && !L[from - 1].trim() && L[from] !== undefined && !L[from].trim()) L.splice(from, 1);
}

/** Delete a comment. With the first one goes the whole thread. */
export const removeComment = (src: string, c: Comment) => edit(src, c, (L, at) => cut(L, at, read(L[at], at)?.mark === "re" ? at : threadEnd(L, at)));

export const removeResolved = (src: string) =>
  readComments(src)
    .filter((t) => t.done)
    .reverse()
    .reduce(removeComment, src);

/** Lines without the comments. Code that shows how to write one is left alone. */
export function withoutComments(lines: string[]): string[] {
  if (!lines.some(isComment)) return lines;
  let code = false;
  const out: string[] = [];
  for (const l of lines) {
    if (l.trim().startsWith("```")) code = !code;
    if (code || !isComment(l)) out.push(l);
    else if (!out.at(-1)?.trim()) out.push("\0");
  }
  // One empty line is enough where a comment stood between two.
  return out.filter((l, i) => l !== "\0" && !(!l.trim() && out[i - 1] === "\0"));
}

/** The deck as others get it: without what the team wrote to each other. */
export const stripComments = (src: string) => withoutComments(src.split("\n")).join("\n");

/** The first of the comments directly above `line`, which are about what stands there; `line` when there are none. */
export function commentsAbove(L: string[], line: number): number {
  let first = line;
  for (let i = line - 1; i >= 0 && (!L[i].trim() || isComment(L[i])); i--) if (L[i].trim()) first = i;
  return first;
}
