import { isAnchor, type Anchor } from "./anchors";
import type { Way } from "./index";
import { ARROW, COMMENT, contains, declaration, norm, parseArch, type Arch, type ArchEdge, type ArchGroup, type ArchItem, type Decl, type EdgeKind } from "./parse";

/**
 * Changes to a diagram made in its picture, as changes to its text. Every function takes the text and
 * gives the new text, or null when it can't be done. Only the lines it is about change, so comments,
 * order and what was typed by hand stay. Ids are those of `parseArch` for the same text.
 */

const LIMIT = 250;
const MOVED = /\s*@[+-]\d{1,3}[+-]\d{1,3}(?=$|\s+@[a-z][a-z\d+-]*$)/;
/** After a place: the way of a line. */
const WAY = /(\s@[a-z]+(?:-[a-z]+)?)(?:[+-]\d{1,3})+$/;
/** A name must not end in what would be read as a place. */
const unpinned = (s: string) => s.replace(/(\s+@([a-z]+(?:-[a-z]+)?)(?:[+-]\d+)*)+$/, (m, _, at) => (isAnchor(at) ? "" : m));

export const allItems = (g: ArchGroup): ArchItem[] => g.children.flatMap((c) => (c.kind === "group" ? [c, ...allItems(c)] : [c]));
export const itemOf = (arch: Arch, id: string) => allItems(arch.root).find((i) => i.id === id);
/** The box something is in; the root when it is in none. */
export const boxOf = (arch: Arch, id: string): ArchGroup => {
  const look = (g: ArchGroup): ArchGroup | undefined => (g.children.some((c) => c.id === id) ? g : g.children.map((c) => (c.kind === "group" ? look(c) : undefined)).find(Boolean));
  return look(arch.root) ?? arch.root;
};

const read = (code: string) => ({ lines: code.split("\n"), arch: parseArch(code.split("\n")) });
const indentOf = (line: string) => line.match(/^\s*/)![0];

/** A name that can stand anywhere, also in a list or before a label. */
const clean = (s: string) => unpinned(` ${s} `.replace(ARROW, " ").replace(/[,:|=[\]{}\n]/g, " ").replace(/\s+/g, " ").trim().replace(/^(#|\/\/|%%)+\s*/, "")).replace(MOVED, "").slice(0, 60);
const cleanRole = (s: string) => unpinned(` ${s} `.replace(ARROW, " ").replace(/[,:{}\n]/g, " ").replace(/\s+/g, " ").trim()).replace(MOVED, "").slice(0, 60);

const signed = (n: number) => (n < 0 ? String(n) : `+${n}`);
const write = (d: Decl) =>
  `${d.alias ? `${d.alias} = ` : ""}${d.name}${d.icon ? ` [${d.icon}]` : ""}${d.role ? ` | ${d.role}` : ""}${d.move && (d.move[0] || d.move[1]) ? ` @${signed(d.move[0])}${signed(d.move[1])}` : ""}${d.at ? ` @${d.at}${d.path?.map(signed).join("") ?? ""}` : ""}`;

/** A line with arrows, taken apart: `names[0] arrows[0] names[1] …: label`. */
interface Arrows {
  indent: string;
  names: string[][];
  arrows: string[];
  label?: string;
}

function readArrows(line: string): Arrows | null {
  const t = line.trim();
  if (!t || COMMENT.test(t) || t.endsWith("{") || !ARROW.test(` ${t} `)) return null;
  const parts = t.split(ARROW);
  const last = parts.length - 1;
  const colon = parts[last].indexOf(":");
  const label = colon < 0 ? undefined : parts[last].slice(colon + 1).trim() || undefined;
  if (colon >= 0) parts[last] = parts[last].slice(0, colon);
  return { indent: indentOf(line), names: parts.filter((_, i) => i % 2 === 0).map((s) => s.split(",").map((x) => x.trim()).filter(Boolean)), arrows: parts.filter((_, i) => i % 2 === 1), label };
}
const writeArrows = (a: Arrows) => `${a.indent}${a.names.map((n, i) => (i ? `${a.arrows[i - 1]} ` : "") + n.join(", ")).join(" ")}${a.label ? `: ${a.label}` : ""}`;

/** Parts of a line that still join something. */
const joined = (pieces: Arrows[]) => pieces.filter((p) => p.arrows.length && p.names.every((n) => n.length));

/** How to name something in an arrow, if that is possible. */
function refOf(arch: Arch, item: ArchItem): string | null {
  const ref = item.alias ?? item.name;
  return arch.find(ref) === item ? ref : null;
}

/** Change what is written about an item: where it is declared, or where an arrow first names it. */
function describe(code: string, id: string, change: (d: Decl) => Decl): string | null {
  const { lines, arch } = read(code);
  const item = itemOf(arch, id);
  if (!item) return null;
  if (item.line != null) {
    const line = lines[item.line];
    const t = line.trim();
    const group = item.kind === "group";
    lines[item.line] = `${indentOf(line)}${write(change(declaration(group ? t.slice(0, -1).trim() : t)))}${group ? " {" : ""}`;
    return lines.join("\n");
  }
  // What several arrows say about it comes together in the first of them.
  let first = true;
  return eachName(lines, (name) => {
    if (arch.find(name) !== item) return name;
    const plain = write({ ...declaration(name), icon: undefined, role: undefined, move: undefined });
    if (!first) return plain;
    first = false;
    return write(change({ ...declaration(name), icon: item.icon, role: item.kind === "node" ? item.role : undefined, move: item.move }));
  }).join("\n");
}

/** Go through every name in the arrows. Lines where nothing changes stay as they were typed. */
function eachName(lines: string[], change: (name: string) => string): string[] {
  return lines.map((line) => {
    const a = readArrows(line);
    if (!a) return line;
    const names = a.names.map((part) => part.map(change));
    return names.every((part, i) => part.every((n, k) => n === a.names[i][k])) ? line : writeArrows({ ...a, names });
  });
}

/** `icon`: a logo or an icon as written in brackets; undefined picks one from the name again. */
export const setIcon = (code: string, id: string, icon: string | undefined) => describe(code, id, (d) => ({ ...d, icon }));
export const setRole = (code: string, id: string, role: string) => describe(code, id, (d) => ({ ...d, role: cleanRole(role) || undefined }));

/** A new name, also in every arrow. Null when something else has that name. */
export function rename(code: string, id: string, to: string): string | null {
  const { arch } = read(code);
  const item = itemOf(arch, id);
  const name = clean(to);
  if (!item || !name) return null;
  if (name === item.name) return code;
  const other = arch.find(name);
  if ((other && other !== item) || /^direction\b/i.test(name)) return null;
  const wasNamed = refOf(arch, item) != null;
  const next = describe(code, id, (d) => ({ ...d, name }));
  if (!next || !wasNamed) return next;
  return eachName(next.split("\n"), (n) => {
    const d = declaration(n);
    return arch.find(n) === item && norm(d.name) === norm(item.name) && norm(n) !== norm(item.alias ?? "") ? write({ ...d, name }) : n;
  }).join("\n");
}

/** Move by hand, in steps of the grid. */
export const nudge = (code: string, id: string, dx: number, dy: number) =>
  describe(code, id, (d) => ({ ...d, move: [clamp((d.move?.[0] ?? 0) + dx), clamp((d.move?.[1] ?? 0) + dy)] }));
const clamp = (n: number) => Math.max(-LIMIT, Math.min(LIMIT, Math.round(n)));

/** Everything back to where it goes by itself. */
export function tidy(code: string): string {
  const lines = eachName(code.split("\n"), (n) => n.replace(WAY, "$1").replace(MOVED, ""));
  return lines.map((line) => (readArrows(line) || COMMENT.test(line.trim()) ? line : line.replace(/\s*@[+-]\d{1,3}[+-]\d{1,3}(\s*\{?\s*)$/, "$1"))).join("\n");
}
export const isMoved = (code: string) => tidy(code) !== code;

/**
 * Arrows are also what makes some things exist. After an arrow changed, whatever is missing or lost its
 * icon or its place is written down on a line of its own at `line`.
 */
function keep(before: Arch, lines: string[], line: number, gone: ArchItem[] = []): string {
  const after = parseArch(lines);
  const now = allItems(after.root);
  const boxes = now.filter((i): i is ArchGroup => i.kind === "group" && i.end != null);
  /** The innermost box a new line at `line` would be in. */
  const here = boxes.filter((g) => g.line! < line && line <= g.end!).at(-1);
  const add = new Map<number, string[]>();
  for (const item of allItems(before.root)) {
    if (item.kind !== "node" || item.line != null || gone.includes(item)) continue;
    const same = now.find((i) => i.kind === "node" && norm(i.alias ?? i.name) === norm(item.alias ?? item.name));
    const box = same && boxOf(after, same.id);
    if (same?.kind === "node" && same.icon === item.icon && same.role === item.role && same.move?.join() === item.move?.join() && box?.name === boxOf(before, item.id).name) continue;
    // In the box it was in.
    const was = boxOf(before, item.id);
    const target = here?.name === was.name ? here : boxes.find((g) => g.name === was.name);
    const at = target === here ? line : (target?.end ?? lines.length);
    add.set(at, [...(add.get(at) ?? []), `${target ? `${indentOf(lines[target.line!])}  ` : ""}${write(item)}`]);
  }
  return [...lines, null].flatMap((l, i) => [...(add.get(i) ?? []), ...(l == null ? [] : [l])]).join("\n");
}

const ARROWS: Record<EdgeKind, [string, string]> = { solid: ["->", "<->"], main: ["=>", "<=>"], dashed: ["-->", "<-->"] };

/** Change one arrow, or take it out. When its line holds more arrows, it gets a line of its own. */
function rewrite(code: string, index: number, change: ((e: { from: string; to: string; kind: EdgeKind; both: boolean; label?: string }, arch: Arch) => { from: string; to: string; kind: EdgeKind; both: boolean; label?: string } | null) | null): string | null {
  const { lines, arch } = read(code);
  const e: ArchEdge | undefined = arch.edges[index];
  const a = e && readArrows(lines[e.at.line]);
  if (!a) return null;
  const { line, arrow, before, after } = e.at;
  const [left, right] = [a.names[arrow], a.names[arrow + 1]];
  const last = arrow === a.arrows.length - 1;
  const label = last ? a.label : undefined;
  const swapped = !e.both && a.arrows[arrow].startsWith("<");
  const plain = (s: string) => write({ ...declaration(s), icon: undefined, role: undefined, move: undefined });
  const alone = a.arrows.length === 1 && left.length === 1 && right.length === 1;
  let own: string | undefined;
  if (change) {
    // A name keeps what it says about itself, unless it is also on the line that stays.
    const [l, r] = [left[before], right[after]].map((s) => (alone ? s : plain(s)));
    const next = change({ from: swapped ? r : l, to: swapped ? l : r, kind: e.kind, both: !!e.both, label }, arch);
    if (!next) return null;
    own = `${a.indent}${next.from} ${ARROWS[next.kind][next.both ? 1 : 0]} ${next.to}${next.label ? `: ${next.label}` : ""}`;
  }
  const one = { indent: a.indent, arrows: [a.arrows[arrow]], label };
  const rest = joined([
    { indent: a.indent, names: a.names.slice(0, arrow + 1), arrows: a.arrows.slice(0, arrow) },
    { ...one, names: [left.filter((_, i) => i !== before), right] },
    { ...one, names: [[left[before]], right.filter((_, i) => i !== after)] },
    { indent: a.indent, names: a.names.slice(arrow + 1), arrows: a.arrows.slice(arrow + 1), label: last ? undefined : a.label },
  ]).map(writeArrows);
  lines.splice(line, 1, ...rest, ...(own ? [own] : []));
  return keep(arch, lines, line);
}

export const removeEdge = (code: string, index: number) => rewrite(code, index, null);
export const setEdge = (code: string, index: number, look: { kind?: EdgeKind; both?: boolean; label?: string }) =>
  rewrite(code, index, (e) => ({ ...e, ...look, label: look.label === undefined ? e.label : look.label.replace(/\s+/g, " ").trim().slice(0, 80) || undefined }));
const wayless = (ref: string) => pinned(ref, declaration(ref).at);
export const reverseEdge = (code: string, index: number) => rewrite(code, index, (e) => ({ ...e, from: wayless(e.to), to: wayless(e.from) }));

/** Lead an arrow along its own way, or (null) let it find one by itself. */
export const setWay = (code: string, index: number, way: Way | null) => rewrite(code, index, (e) => ({ ...e, from: pinned(e.from, way?.fromAt, way?.path), to: pinned(e.to, way?.toAt) }));

/** Can an arrow join these two? Not a thing with itself, nor with a box it is in. */
export const joinable = (arch: Arch, a: string, b: string) => {
  const [x, y] = [itemOf(arch, a), itemOf(arch, b)];
  return !!x && !!y && x !== y && !contains(x, y) && !contains(y, x) && refOf(arch, x) != null && refOf(arch, y) != null;
};

const pinned = (ref: string, at?: Anchor, path?: number[]) => write({ ...declaration(ref), at, path });

/** Point one end of an arrow at something else, or at another place of the same thing. Without `at` it finds its place by itself. Its line does too, unless `path` keeps it. */
export const reattach = (code: string, index: number, side: "from" | "to", id: string, at?: Anchor, path?: number[]) =>
  rewrite(code, index, (e, arch) => {
    const now = arch.edges[index];
    const same = now[side] === id;
    if (!same && !joinable(arch, id, now[side === "from" ? "to" : "from"])) return null;
    const next = { ...e, [side]: pinned(same ? e[side] : refOf(arch, itemOf(arch, id)!)!, at) };
    return { ...next, from: pinned(next.from, declaration(next.from).at, same ? path : undefined) };
  });

export function connect(code: string, from: string, to: string, at: { from?: Anchor; to?: Anchor } = {}): string | null {
  const { arch } = read(code);
  if (!joinable(arch, from, to)) return null;
  return append(code, `${pinned(refOf(arch, itemOf(arch, from)!)!, at.from)} -> ${pinned(refOf(arch, itemOf(arch, to)!)!, at.to)}`);
}
const append = (code: string, line: string) => `${code.trimEnd()}${code.trim() ? "\n" : ""}${line}`;

/** Take something out, with its arrows. A box can leave what is in it behind (`keepInside`). */
export function remove(code: string, id: string, keepInside = false): string | null {
  const { lines, arch } = read(code);
  const item = itemOf(arch, id);
  if (!item || (item.kind === "group" && item.end == null)) return null;
  const gone = new Set<ArchItem>([item, ...(item.kind === "group" && !keepInside ? allItems(item) : [])]);
  const out: string[] = [];
  let at = item.line ?? -1;
  lines.forEach((line, i) => {
    const inside = item.kind === "group" && i > item.line! && i < item.end!;
    const outdent = inside && keepInside ? line.replace(/^( {2}|\t)/, "") : line;
    if (i === item.line || (item.kind === "group" && i === item.end)) return;
    const a = readArrows(outdent);
    if (a && a.names.flat().some((n) => gone.has(arch.find(n)!))) {
      if (at < 0) at = out.length;
      const names = a.names.map((part) => part.filter((n) => !gone.has(arch.find(n)!)));
      // Where nothing is left between two arrows, the line falls apart.
      let from = 0;
      for (let k = 0; k <= names.length; k++)
        if (k === names.length || !names[k].length) {
          const piece = { indent: inside && !keepInside ? indentOf(lines[item.line!]) : a.indent, names: names.slice(from, k), arrows: a.arrows.slice(from, Math.max(from, k - 1)), label: k === names.length ? a.label : undefined };
          out.push(...joined([piece]).map(writeArrows));
          from = k + 1;
        }
    } else if (!inside || keepInside || a) out.push(inside && !keepInside ? indentOf(lines[item.line!]) + outdent.trim() : outdent);
  });
  return keep(arch, out, Math.min(Math.max(at, 0), out.length), [...gone]);
}

/** Put something in another box, or in none (`""`). It gets the place it would have there. */
export function moveInto(code: string, id: string, box: string): string | null {
  const { lines, arch } = read(code);
  const item = itemOf(arch, id);
  const target = box ? itemOf(arch, box) : arch.root;
  if (!item || target?.kind !== "group" || item === target || contains(item, target)) return null;
  const from = boxOf(arch, id);
  if (from === target) return code;
  if ((box && target.end == null) || (item.kind === "group" && item.end == null)) return null;
  const indent = box ? `${indentOf(lines[target.line!])}  ` : "";
  let block: string[];
  let taken: [number, number] | null = null;
  let source = lines;
  if (item.line == null) {
    block = [write({ ...item, move: undefined })];
    source = eachName(lines, (n) => (arch.find(n) === item ? write({ ...declaration(n), icon: undefined, role: undefined, move: undefined }) : n));
  } else {
    const end = item.kind === "group" ? item.end! : item.line;
    const own = indentOf(lines[item.line]);
    block = lines.slice(item.line, end + 1).map((l) => (l.startsWith(own) ? l.slice(own.length) : l.trimStart()));
    block[0] = block[0].replace(/\s*@[+-]\d{1,3}[+-]\d{1,3}(\s*\{?\s*)$/, "$1");
    taken = [item.line, end + 1];
  }
  // At the end of the box; going out, right after the box it was in.
  let at = box ? target.end! : lines.length;
  for (const c of target.children) if (contains(c, item) && c.kind === "group" && c.end != null) at = c.end + 1;
  const put = block.map((l) => (l ? indent + l : l));
  const out = source.flatMap((l, i) => [...(i === at ? put : []), ...(taken && i >= taken[0] && i < taken[1] ? [] : [l])]);
  if (at === lines.length) out.push(...put);
  return out.join("\n");
}

/** Something new in a box (`""`: in none), with a name nothing else has. */
export function add(code: string, what: { name: string; icon?: string; group?: boolean }, box = ""): { code: string; ref: string } | null {
  const { lines, arch } = read(code);
  const base = clean(what.name) || "Service";
  let ref = base;
  for (let i = 2; arch.find(ref); i++) ref = `${base} ${i}`;
  const text = write({ name: ref, icon: what.icon });
  const put = what.group ? [`${text} {`, "}"] : [text];
  const target = box ? itemOf(arch, box) : null;
  if (target?.kind === "group" && target.end != null) {
    lines.splice(target.end, 0, ...put.map((l) => `${indentOf(lines[target.line!])}  ${l}`));
    return { code: lines.join("\n"), ref };
  }
  const declared = arch.root.children.filter((c) => c.line != null && (c.kind === "node" || c.end != null)).map((c) => (c.kind === "group" ? c.end! : c.line!));
  if (!declared.length) return { code: append(code, put.join("\n")), ref };
  lines.splice(Math.max(...declared) + 1, 0, ...put);
  return { code: lines.join("\n"), ref };
}

/** The line that says something about an item or an arrow. */
export function lineOf(code: string, at: { item: string } | { edge: number }): number | undefined {
  const { lines, arch } = read(code);
  if ("edge" in at) return arch.edges[at.edge]?.at.line;
  const item = itemOf(arch, at.item);
  if (!item) return undefined;
  if (item.line != null) return item.line;
  const i = lines.findIndex((l) => readArrows(l)?.names.flat().some((n) => arch.find(n) === item));
  return i < 0 ? undefined : i;
}
