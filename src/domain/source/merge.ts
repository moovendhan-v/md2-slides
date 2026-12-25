import { isComment } from "./comments";
import { diffLines } from "./diff";
import { formatSource } from "./slides";

/** Lines `from` up to `to` (not included) of the base are replaced. */
interface Change {
  from: number;
  to: number;
  lines: string[];
}

function changes(base: string[], next: string[]): Change[] {
  const out: Change[] = [];
  let at = 0;
  let open: Change | null = null;
  for (const d of diffLines(base, next)) {
    if (d.op === "ctx") {
      at++;
      open = null;
      continue;
    }
    if (!open) out.push((open = { from: at, to: at, lines: [] }));
    if (d.op === "del") open.to = ++at;
    else open.lines.push(d.text);
  }
  return out;
}

const same = (a: Change, b: Change) => a.from === b.from && a.to === b.to && a.lines.join("\n") === b.lines.join("\n");
const adds = (c: Change) => c.from === c.to;
const onlyComments = (c: Change) => adds(c) && c.lines.every((l) => !l.trim() || isComment(l));

function merge(base: string, mine: string, theirs: string): string | null {
  const B = base.split("\n");
  const [a, b] = [changes(B, mine.split("\n")), changes(B, theirs.split("\n"))];
  const out: string[] = [];
  let at = 0;
  const take = (c: Change, lines = c.lines) => {
    out.push(...B.slice(at, c.from), ...lines);
    at = c.to;
  };
  while (a.length || b.length) {
    const [x, y] = [a[0], b[0]];
    if (!y || (x && x.to <= y.from && !(adds(x) && adds(y) && x.from === y.from))) take(a.shift()!);
    else if (!x || (y.to <= x.from && !(adds(x) && adds(y) && x.from === y.from))) take(b.shift()!);
    else if (same(x, y)) {
      take(a.shift()!);
      b.shift();
    } else if (onlyComments(x) && onlyComments(y) && x.from === y.from) {
      // Both commented in the same place: theirs was there first.
      take(b.shift()!, [...y.lines, ...x.lines.filter((l) => !l.trim() || !y.lines.includes(l))]);
      a.shift();
    } else return null;
  }
  return [...out, ...B.slice(at)].join("\n");
}

/**
 * Put together what two people changed since `base`. Null when both changed the same lines.
 * Decks are tidied when they are committed; that alone is no change.
 */
export function mergeText(base: string, mine: string, theirs: string): string | null {
  return merge(base, mine, theirs) ?? merge(formatSource(base), formatSource(mine), formatSource(theirs));
}
