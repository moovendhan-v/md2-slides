import { isAnchor, type Anchor } from "./anchors";

/**
 * Architecture diagrams as text (```arch blocks):
 *
 *   User -> Next.js: HTTPS          solid arrow, with a label
 *   Next.js => Hono                 main path (accent colour)
 *   GitHub Actions --> Next.js      dashed: deploys, CI, scheduled work
 *   Hono -> Clerk, Stripe           several targets
 *   Vercel {                        a box around what is inside; boxes can be nested
 *     Next.js | frontend            name | small text underneath
 *     api = Hono [hono] | routes    short name = name [logo or icon]
 *   }
 *   Redis | cache @+10-4          moved by hand: 10 steps right and 4 up from where it would be
 *   Hono @right -> Redis @top     in an arrow: the side it leaves from, and where it arrives
 *   Hono @right+5-12 -> Redis @top   the way of a line that was moved by hand
 *   direction: down
 *
 * Things don't have to be declared: a name used in an arrow is enough. If it is found nowhere
 * else, it goes into the box the arrow is written in.
 */

/** How far something was moved by hand from where it would be, in steps of the grid. */
export type Move = [x: number, y: number];

export interface ArchNode {
  kind: "node";
  id: string;
  name: string;
  role?: string;
  icon?: string;
  alias?: string;
  move?: Move;
  /** Where it is declared. Without it, it is only named in arrows. */
  line?: number;
}

export interface ArchGroup {
  kind: "group";
  id: string;
  name: string;
  icon?: string;
  alias?: string;
  move?: Move;
  line?: number;
  /** The line that closes it. */
  end?: number;
  children: ArchItem[];
}

export type ArchItem = ArchNode | ArchGroup;

export type EdgeKind = "solid" | "main" | "dashed";

export interface ArchEdge {
  from: string;
  to: string;
  label?: string;
  kind: EdgeKind;
  both?: boolean;
  /** Where it has to leave, and arrive. */
  fromAt?: Anchor;
  toAt?: Anchor;
  /** The way of its line when it was moved by hand (see bend.ts); only with both places. */
  path?: number[];
  /** Where it is written: the arrow on that line, and which of the names before and after it. */
  at: { line: number; arrow: number; before: number; after: number };
}

export interface ArchProblem {
  /** Line inside the block, from 0. */
  line: number;
  msg: string;
}

export interface Arch {
  root: ArchGroup;
  edges: ArchEdge[];
  direction?: "right" | "down";
  problems: ArchProblem[];
  /** What a name in the text means. */
  find: (text: string) => ArchItem | undefined;
}

export const ARROW = /\s+(<-->|<->|<=>|-->|->|==>|=>|<--|<-)\s+/;
export const COMMENT = /^(#|\/\/|%%)/;

export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export interface Decl {
  alias?: string;
  name: string;
  icon?: string;
  role?: string;
  move?: Move;
  /** Only in arrows: where on it the arrow ends. */
  at?: Anchor;
  /** The way of the line that leaves there. */
  path?: number[];
}

const MOVED = /\s*@([+-]\d{1,3})([+-]\d{1,3})$/;
const PINNED = /\s+@([a-z]+(?:-[a-z]+)?)((?:[+-]\d{1,3}){1,16})?$/;

/** `alias = Name [icon] | role @+1-2 @right` */
export function declaration(given: string): Decl {
  const pin = given.trim().match(PINNED);
  const at = pin && isAnchor(pin[1]) ? pin[1] : undefined;
  const path = at && pin![2] ? pin![2].match(/[+-]\d+/g)!.map(Number) : undefined;
  const whole = at ? given.trim().slice(0, pin!.index) : given;
  const moved = whole.trim().match(MOVED);
  const text = moved ? whole.trim().slice(0, moved.index) : whole;
  const move: Move | undefined = moved ? [Number(moved[1]), Number(moved[2])] : undefined;
  const bar = text.indexOf("|");
  const role = bar < 0 ? undefined : text.slice(bar + 1).trim() || undefined;
  let rest = (bar < 0 ? text : text.slice(0, bar)).trim();
  let icon: string | undefined;
  const ic = rest.match(/\s*\[([^\]]+)\]$/);
  if (ic) {
    icon = ic[1].trim();
    rest = rest.slice(0, ic.index).trim();
  }
  const eq = rest.match(/^([\w-]+)\s*=\s*(.+)$/);
  return { alias: eq?.[1], name: (eq ? eq[2] : rest).trim(), icon, role, move, at, path };
}

export function parseArch(lines: string[]): Arch {
  const root: ArchGroup = { kind: "group", id: "", name: "", children: [] };
  const problems: ArchProblem[] = [];
  const edges: { line: number; from: string; to: string; label?: string; kind: EdgeKind; both?: boolean; at: ArchEdge["at"] }[] = [];
  /** By short name and by name. */
  const known = new Map<string, ArchItem>();
  /** Where a name was first used in an arrow, so it takes its place in the reading order. */
  const mentioned: { name: string; at: number; inside: ArchGroup }[] = [];
  const stack: { group: ArchGroup; line: number }[] = [{ group: root, line: -1 }];
  let direction: Arch["direction"];
  let seq = 0;

  const declare = (d: Decl, line: number, group: boolean, inside = stack[stack.length - 1].group): ArchItem => {
    const id = `n${++seq}`;
    const item: ArchItem = group ? { kind: "group", id, name: d.name, icon: d.icon, alias: d.alias, move: d.move, line, children: [] } : { kind: "node", id, name: d.name, icon: d.icon, role: d.role, alias: d.alias, move: d.move, line };
    inside.children.push(item);
    const key = norm(d.alias ?? d.name);
    const other = known.get(key);
    // A box and something in it may share a name; arrows then mean the thing.
    if (!other || (other.kind === "group" && !group)) known.set(key, item);
    else if (other.kind !== "group" && !group) problems.push({ line, msg: `"${d.alias ?? d.name}" is used twice. Give one a short name: other = ${d.name}` });
    if (d.alias && !known.has(norm(d.name))) known.set(norm(d.name), item);
    return item;
  };

  lines.forEach((raw, line) => {
    const t = raw.trim();
    if (!t || COMMENT.test(t)) return;
    if (t === "}") {
      if (stack.length > 1) stack.pop()!.group.end = line;
      else problems.push({ line, msg: "This } closes nothing" });
      return;
    }
    const dir = t.match(/^direction\s*[: ]\s*(\w+)$/i);
    if (dir) {
      const d = dir[1].toLowerCase();
      if (d === "right" || d === "lr" || d === "down" || d === "tb") direction = d === "right" || d === "lr" ? "right" : "down";
      else problems.push({ line, msg: `Unknown direction "${dir[1]}". Use right or down` });
      return;
    }
    if (t.endsWith("{")) {
      const d = declaration(t.slice(0, -1).trim());
      if (!d.name) problems.push({ line, msg: "A box needs a name: Name {" });
      stack.push({ group: declare(d, line, true) as ArchGroup, line });
      return;
    }
    if (ARROW.test(` ${t} `)) {
      const parts = t.split(ARROW);
      const last = parts.length - 1;
      const colon = parts[last].indexOf(":");
      const label = colon < 0 ? undefined : parts[last].slice(colon + 1).trim() || undefined;
      if (colon >= 0) parts[last] = parts[last].slice(0, colon);
      const names = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
      for (let i = 0; i + 2 < parts.length + 0; i += 2) {
        const arrow = parts[i + 1];
        let a = names(parts[i]);
        let b = names(parts[i + 2]);
        for (const name of [...a, ...b]) mentioned.push({ name, at: line, inside: stack[stack.length - 1].group });
        if (!a.length || !b.length) {
          problems.push({ line, msg: "An arrow needs a name on both sides: A -> B" });
          continue;
        }
        const both = /^<.*>$/.test(arrow);
        const back = !both && arrow.startsWith("<");
        if (back) [a, b] = [b, a];
        const kind: EdgeKind = arrow.includes("=") ? "main" : arrow.includes("--") ? "dashed" : "solid";
        a.forEach((from, j) =>
          b.forEach((to, k) =>
            edges.push({ line, from, to, kind, both: both || undefined, label: i + 2 === last ? label : undefined, at: { line, arrow: i / 2, before: back ? k : j, after: back ? j : k } }),
          ),
        );
      }
      if (last < 2) problems.push({ line, msg: "An arrow needs a name on both sides: A -> B" });
      return;
    }
    if (/(->|=>|<-)$|^(->|-->|=>)/.test(t)) {
      problems.push({ line, msg: "An arrow needs a name on both sides: A -> B" });
      return;
    }
    const d = declaration(t);
    if (!d.name) problems.push({ line, msg: "Nothing is named here" });
    else declare(d, line, false);
  });
  for (const open of stack.slice(1)) problems.push({ line: open.line, msg: `"${open.group.name}" is not closed. Add a line with }` });

  for (const m of mentioned) {
    const d = declaration(m.name);
    const item = known.get(norm(m.name)) ?? known.get(norm(d.alias ?? d.name));
    if (!item) delete declare(d, m.at, false, m.inside).line;
    else {
      item.icon ??= d.icon;
      item.move ??= d.move;
      if (item.kind === "node") item.role ??= d.role;
    }
  }

  const find = (text: string) => {
    const d = declaration(text);
    return known.get(norm(text)) ?? known.get(norm(d.alias ?? d.name));
  };
  const out: ArchEdge[] = [];
  for (const e of edges) {
    const from = find(e.from)!;
    const to = find(e.to)!;
    if (from === to) problems.push({ line: e.line, msg: `"${e.from}" points at itself` });
    else if (contains(from, to) || contains(to, from)) problems.push({ line: e.line, msg: `"${from.name}" and "${to.name}" are inside one another, so an arrow can't join them` });
    else {
      const [a, b] = [declaration(e.from), declaration(e.to)];
      out.push({ from: from.id, to: to.id, label: e.label, kind: e.kind, both: e.both, fromAt: a.at, toAt: b.at, path: b.at && a.path, at: e.at });
    }
  }
  return { root, edges: out, direction, problems: problems.sort((a, b) => a.line - b.line), find };
}

export const contains = (a: ArchItem, b: ArchItem): boolean => a.kind === "group" && a.children.some((c) => c === b || contains(c, b));
