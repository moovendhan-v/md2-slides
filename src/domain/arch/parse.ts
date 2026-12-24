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
 *   direction: down
 *
 * Things don't have to be declared: a name used in an arrow is enough. If it is found nowhere
 * else, it goes into the box the arrow is written in.
 */

export interface ArchNode {
  kind: "node";
  id: string;
  name: string;
  role?: string;
  icon?: string;
}

export interface ArchGroup {
  kind: "group";
  id: string;
  name: string;
  icon?: string;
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
}

export const ARROW = /\s+(<-->|<->|<=>|-->|->|==>|=>|<--|<-)\s+/;
export const COMMENT = /^(#|\/\/|%%)/;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

interface Decl {
  alias?: string;
  name: string;
  icon?: string;
  role?: string;
}

/** `alias = Name [icon] | role` */
function declaration(text: string): Decl {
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
  return { alias: eq?.[1], name: (eq ? eq[2] : rest).trim(), icon, role };
}

export function parseArch(lines: string[]): Arch {
  const root: ArchGroup = { kind: "group", id: "", name: "", children: [] };
  const problems: ArchProblem[] = [];
  const edges: { line: number; from: string; to: string; label?: string; kind: EdgeKind; both?: boolean }[] = [];
  /** By short name and by name. */
  const known = new Map<string, ArchItem>();
  /** Where a name was first used in an arrow, so it takes its place in the reading order. */
  const mentioned: { name: string; at: number; inside: ArchGroup }[] = [];
  const stack: { group: ArchGroup; line: number }[] = [{ group: root, line: -1 }];
  let direction: Arch["direction"];
  let seq = 0;

  const declare = (d: Decl, line: number, group: boolean, inside = stack[stack.length - 1].group): ArchItem => {
    const id = `n${++seq}`;
    const item: ArchItem = group ? { kind: "group", id, name: d.name, icon: d.icon, children: [] } : { kind: "node", id, name: d.name, icon: d.icon, role: d.role };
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
      if (stack.length > 1) stack.pop();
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
        if (!both && arrow.startsWith("<")) [a, b] = [b, a];
        const kind: EdgeKind = arrow.includes("=") ? "main" : arrow.includes("--") ? "dashed" : "solid";
        for (const from of a) for (const to of b) edges.push({ line, from, to, kind, both: both || undefined, label: i + 2 === last ? label : undefined });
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
    if (!item) declare(d, m.at, false, m.inside);
    else item.icon ??= d.icon;
  }

  const keyOf = (text: string) => {
    const d = declaration(text);
    return norm(d.alias ?? d.name);
  };
  const out: ArchEdge[] = [];
  for (const e of edges) {
    const from = known.get(norm(e.from)) ?? known.get(keyOf(e.from))!;
    const to = known.get(norm(e.to)) ?? known.get(keyOf(e.to))!;
    if (from === to) problems.push({ line: e.line, msg: `"${e.from}" points at itself` });
    else if (contains(from, to) || contains(to, from)) problems.push({ line: e.line, msg: `"${from.name}" and "${to.name}" are inside one another, so an arrow can't join them` });
    else out.push({ from: from.id, to: to.id, label: e.label, kind: e.kind, both: e.both });
  }
  return { root, edges: out, direction, problems: problems.sort((a, b) => a.line - b.line) };
}

const contains = (a: ArchItem, b: ArchItem): boolean => a.kind === "group" && a.children.some((c) => c === b || contains(c, b));
