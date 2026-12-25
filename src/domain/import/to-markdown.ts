import { INLINE } from "@/domain/deck/rich";
import { imageSize } from "@/domain/source/directives";
import { buildFrontMatter } from "@/domain/source/frontmatter";
import type { Box, ChartItem, DiagramItem, ImageItem, Item, LineItem, Para, Presentation, Run, ShapeItem, SourceSlide, TableItem, TextItem } from "./types";

/** Writes an imported presentation as md2slides Markdown: what stood on the slide becomes the block that says the same. */

export interface WriteOptions {
  /** Title when the first slide has none. */
  name: string;
  /** Take over the accent colour and the backgrounds. */
  colors: boolean;
  hidden: boolean;
  /** How the deck refers to a picture, or null when it can't be used. */
  image: (it: Pick<ImageItem, "media" | "crop">) => string | null;
}

export interface Written {
  md: string;
  title: string;
  /** For each slide of the Markdown: its number in PowerPoint, and what was left out or changed. */
  slides: { number: number; notes: string[] }[];
  /** Numbers of the slides that had nothing to take over, such as only a drawing. */
  empty: number[];
}

// Text

const squash = (t: string) => t.replace(/\s+/g, " ").trim();
export const plainText = (runs: Run[]) => squash(runs.map((r) => r.text).join(""));
const textOf = (it: TextItem) => it.paras.map((p) => plainText(p.runs)).join(" ");

/** Text that happens to look like Markdown (`snake_case_name`) is shown as it is, as code. */
function literal(t: string): string {
  const s = t.replaceAll("${", "$ {");
  if (!s.match(INLINE)) return s;
  let out = "";
  let last = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m[0].startsWith("`")) continue;
    const from = Math.max(last, s.lastIndexOf(" ", m.index) + 1);
    const next = s.indexOf(" ", m.index + m[0].length);
    const to = next < 0 ? s.length : next;
    if (m.index < last) continue;
    out += `${s.slice(last, from)}\`${s.slice(from, to).replaceAll("`", "'")}\``;
    last = to;
  }
  return out + s.slice(last);
}

/** One line of formatted text. */
export function inline(runs: Run[]): string {
  // All of it bold or italic says nothing about a part of it.
  const real = runs.filter((r) => r.text.trim());
  const every = (k: "bold" | "italic") => real.length > 0 && real.every((r) => r[k]);
  const [bold, italic] = [!every("bold"), !every("italic")];
  return squash(
    runs.map((r) => {
      const t = literal(r.text.replace(/\s+/g, " "));
      const [, before, core, after] = t.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
      const wrap = (sign: string) => (core.includes(sign[0]) || core.includes("`") ? t : `${before}${sign}${core}${sign}${after}`);
      if (!core) return t;
      if (r.href) return `${before}[${core.replace(/[[\]]/g, "")}](${encodeURI(decodeURI(safe(r.href))).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))})${after}`;
      if (r.bold && bold) return wrap("**");
      if (r.italic && italic) return wrap("*");
      if (r.strike) return wrap("~~");
      return r.mark ? wrap("==") : t;
    }).join(""),
  );
}
/** An address with a stray % can't be decoded; leave it alone. */
function safe(url: string): string {
  try {
    decodeURI(url);
    return url;
  } catch {
    return url.replace(/%(?![0-9a-f]{2})/gi, "%25").replace(/%[89a-f][0-9a-f]/gi, (x) => `%25${x.slice(1)}`);
  }
}

/** A cell of a row: no sign that would start another cell or end the row. */
const cell = (t: string) => t.replaceAll("|", "/").replace(/\s*\{[^{}]*=[^{}]*\}\s*$/, "").trim();
const cells = (...c: string[]) => {
  const all = c.map(cell);
  while (all.length > 1 && !all[all.length - 1]) all.pop();
  return `- ${all.join(" | ").trim()}`;
};

/** A line of its own that stays plain text. */
function paragraph(t: string): string {
  const note = t.match(/^note:\s*(.+)$/i);
  if (note) return `> [!NOTE] ${note[1]}`;
  if (/^-{3}$|^\|{3}$/.test(t)) return "—";
  // Signs that would start a heading, a quote or a table.
  if (/^(#{1,6}\s|>|\||\^\s|:::|<!--|!\[|```|<<<)/.test(t)) return t.replace(/^(\S+)/, (s) => (s.includes("*") || s.includes("`") ? `“${s}”` : `**${s}**`));
  return t.replace(/^([-*]|\d+\.)(\s)/, (all, mark, space) => (/\d/.test(mark) ? all : `–${space}`));
}

/** A list, a sub-heading or paragraphs: how the paragraphs of one text read. */
function paragraphs(paras: Para[], opts: { asList?: boolean } = {}): string {
  if (paras.length > 1 && paras.every((p) => p.mono)) return ["```", ...paras.map((p) => p.runs.map((r) => r.text).join("").replaceAll("```", "'''").trimEnd()), "```"].join("\n");
  const out: string[] = [];
  let list: string[] = [];
  const close = () => {
    if (list.length) out.push(list.join("\n"));
    list = [];
  };
  const usual = Math.min(...paras.map((p) => p.size));
  const base = Math.min(...paras.filter((p) => p.bullet).map((p) => p.level), 8);
  const count: number[] = [];
  paras.forEach((p, i) => {
    const text = inline(p.runs);
    if (!text) return;
    if (p.bullet || opts.asList) {
      const level = p.bullet ? p.level - base : 0;
      count.length = level + 1;
      count[level] = (count[level] ?? 0) + 1;
      list.push(`${"   ".repeat(level)}${p.bullet === "number" ? `${count[level]}.` : "-"} ${text}`);
      return;
    }
    close();
    const plain = plainText(p.runs);
    const next = paras[i + 1];
    const heading = next && (p.heading || plain.length <= 60 && !/[.!?,;]$/.test(plain) && (next.bullet || p.size > usual * 1.15 || (p.runs.every((r) => r.bold || !r.text.trim()) && !next.runs.every((r) => r.bold))));
    out.push(heading ? `### ${plain.replace(/^#+\s*/, "")}` : paragraph(text));
  });
  close();
  return out.join("\n\n");
}

// Places

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const area = (b: Box) => b.w * b.h;
const union = (bs: Box[]): Box => {
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map(right)) - x, h: Math.max(...bs.map(bottom)) - y };
};
const middle = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const holds = (outer: Box, inner: Box) => {
  const m = middle(inner);
  return m.x > outer.x && m.x < right(outer) && m.y > outer.y && m.y < bottom(outer) && area(inner) < area(outer) * 1.05;
};
const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by;

/** Top to bottom, and left to right where things stand beside each other. */
function inOrder<T extends { box: Box }>(items: T[]): T[] {
  const rows: T[][] = [];
  for (const it of [...items].sort((a, b) => a.box.y - b.box.y)) {
    const row = rows.find((r) => near(r[0].box.y, it.box.y, 1.5) || near(middle(r[0].box).y, middle(it.box).y, Math.min(r[0].box.h, it.box.h) / 2));
    if (row) row.push(it);
    else rows.push([it]);
  }
  return rows.flatMap((r) => r.sort((a, b) => a.box.x - b.box.x));
}

/** Something that becomes one block of the slide. */
interface Piece {
  box: Box;
  /** `columns`: how many share the slide's width. */
  write: (columns: number) => string;
}

/** A short text right above a longer one is its heading, also when they are two boxes. */
function joinHeadings(items: Item[]): Item[] {
  const out = [...items];
  const free = (i: Item): i is TextItem => i.kind === "text" && !i.boxed && !i.role;
  for (const head of items.filter(free)) {
    if (head.paras.length > 1 || head.paras[0].bullet || head.paras[0].mono || textOf(head).length > 45) continue;
    const below = out.filter((t): t is TextItem => free(t) && t !== head && (near(t.box.x, head.box.x, 4) || near(right(t.box), right(head.box), 4) || near(middle(t.box).x, middle(head.box).x, 4)) && middle(t.box).y > bottom(head.box) - 2 && t.box.y - bottom(head.box) < 7);
    const text = below.sort((a, b) => a.box.y - b.box.y)[0];
    if (!text || text.paras[0].heading || (textOf(text).length < 60 && head.paras[0].size <= text.paras[0].size)) continue;
    out[out.indexOf(text)] = { ...text, box: union([head.box, text.box]), paras: [{ ...head.paras[0], heading: true }, ...text.paras] };
    out.splice(out.indexOf(head), 1);
  }
  return out;
}

/** Initials or a number in a small circle decorate what stands beside them. */
function withoutBadges(items: Item[]): Item[] {
  const badges = items.filter((i) => (i.kind === "shape" || i.kind === "text") && i.boxed && area(i.box) < 60 && i.box.w < 9);
  const brief = (i: Item): i is TextItem => i.kind === "text" && !i.role && textOf(i).length <= 3;
  return items.filter((i) => !(badges.includes(i) && (i.kind === "shape" ? items.some((t) => brief(t) && holds(i.box, t.box)) : brief(i))) && !(brief(i) && badges.some((b) => b !== i && holds(b.box, i.box))));
}

// Boxes that belong together

/** A box with what is written in it, which may be several texts laid on top of it. */
interface Card {
  id: string;
  box: Box;
  shape: string;
  boxed: boolean;
  paras: Para[];
  uses: Item[];
}

const ARROWS = /^(right|left|up|down|bent|notched|striped|curved|leftRight).*Arrow|^chevron$/i;
const FLOWING = /^(chevron|homePlate|rightArrow|notchedRightArrow)$/;

function cardsOf(items: Item[]): Card[] {
  const texts = items.filter((x): x is TextItem => x.kind === "text" && !x.role);
  const frames = items.filter((x): x is TextItem | ShapeItem => (x.kind === "shape" || (x.kind === "text" && !x.role)) && x.boxed && area(x.box) < 4500 && x.box.h > 3 && x.box.w > 3);
  const taken = new Set<Item>();
  const cards: Card[] = [];
  // The smallest box around a text is its own.
  for (const f of frames.sort((a, b) => area(a.box) - area(b.box))) {
    if (taken.has(f)) continue;
    const inside = texts.filter((t) => t !== f && !taken.has(t) && holds(f.box, t.box));
    // A box around other boxes groups them, it is no card itself.
    if (cards.some((c) => c.boxed && area(c.box) > 40 && holds(f.box, c.box) && c.uses.length > 1)) continue;
    const parts = inOrder([...(f.kind === "text" ? [f] : []), ...inside]);
    if (!parts.length) continue;
    const small = items.filter((x) => x !== f && !taken.has(x) && (x.kind === "shape" || (x.kind === "image" && area(x.box) < area(f.box) * 0.3)) && holds(f.box, x.box) && area(x.box) < area(f.box));
    const uses = [f, ...inside, ...small];
    uses.forEach((u) => taken.add(u));
    cards.push({ id: f.id, box: f.box, shape: f.shape, boxed: true, paras: parts.flatMap((p) => p.paras), uses });
  }
  for (const t of texts) if (!taken.has(t)) cards.push({ id: t.id, box: t.box, shape: t.shape, boxed: false, paras: t.paras, uses: [t] });
  return cards;
}

const words = (c: Card) => c.paras.map((p) => plainText(p.runs)).join(" ").length;
const NUMBER = /^[~<>≈+±−–-]?\s?[$€£₹¥]?\s?\d[\d.,\s]{0,9}\s?(%|[kmbt]n?|x|×|\+|ms|s|h|bn|pts?|°[cf]?)?\+?$/i;

/** Title and text of a card. A number in it is its title, wherever it stands. */
function split(c: Card): { title: string; text: string; number: boolean } {
  const lines = c.paras.map((p) => ({ p, plain: plainText(p.runs) }));
  const big = Math.max(...lines.map((l) => l.p.size));
  const n = lines.findIndex((l) => NUMBER.test(l.plain) && l.p.size >= big);
  const first = Math.max(0, n);
  const rest = lines.filter((_, i) => i !== first);
  const listed = rest.length > 1 && rest.every((l) => l.p.bullet);
  const text = rest.map((l) => inline(l.p.runs)).reduce((a, t) => (a ? `${a}${listed ? " · " : /[.!?:;,]$/.test(a) ? " " : ". "}${t}` : t), "");
  const title = lines[first].plain;
  // One long text is a text, not a title.
  if (!rest.length && title.length > 70) return { title: "", text: inline(lines[0].p.runs), number: false };
  return { title: literal(title), text, number: n >= 0 && NUMBER.test(title) };
}

/** Boxes of about the same size in a row or a grid. */
function alike(cards: Card[]): Card[][] {
  const groups: Card[][] = [];
  for (const c of inOrder(cards)) {
    const g = groups.find((x) => {
      const a = x[0];
      if (a.boxed !== c.boxed || !near(a.box.w, c.box.w, Math.max(2.5, a.box.w * 0.2)) || !near(a.box.h, c.box.h, Math.max(3, a.box.h * 0.7))) {
        // Beside smaller ones, one of double height still belongs to them.
        if (!a.boxed || !c.boxed || !near(a.box.w, c.box.w, 2.5) || Math.max(a.box.h, c.box.h) > Math.min(a.box.h, c.box.h) * 2.6) return false;
      }
      return x.some((y) => near(y.box.y, c.box.y, 2.5)) || (a.boxed && x.some((y) => near(y.box.x, c.box.x, 1.5)));
    });
    if (g) g.push(c);
    else groups.push([c]);
  }
  return groups.filter((g) => {
    const beside = g.some((a) => g.some((b) => a !== b && near(a.box.y, b.box.y, 2.5)));
    const written = g.map(split);
    if (g[0].boxed) return g.length >= 2 && g.every((c) => words(c) < 320) && (beside || g.length >= 3);
    return beside && g.length >= 3 && g.every((c) => words(c) < 220 && c.paras.length <= 5) && (written.every((s) => s.number) || written.every((s) => s.title && s.text));
  });
}

const flow = (style: string, rows: { title: string; text?: string }[]) => [`:::flow style=${style}`, ...rows.map((r) => (r.text ? cells("", r.title, r.text) : cells("", r.title))), ":::"].join("\n");

function writeCards(g: Card[], lines: LineItem[], shapes: ShapeItem[]): string {
  const rows = g.map((c) => ({ ...split(c), c }));
  const oneRow = g.every((c) => near(c.box.y, g[0].box.y, 2.5));
  const between = (x: Box) => g.some((a, i) => g[i + 1] && middle(x).x > middle(a.box).x && middle(x).x < middle(g[i + 1].box).x);
  const arrows = [...lines.filter((l) => l.arrow !== "none"), ...shapes.filter((s) => ARROWS.test(s.shape))].filter((x) => holds(union(g.map((c) => c.box)), x.box) && between(x.box));
  const short = rows.every((r) => r.title && r.title.length <= 34 && r.text.length <= 60);
  if (oneRow && g.length <= 6 && short && (g.filter((c) => FLOWING.test(c.shape)).length >= g.length - 1 || arrows.length >= g.length - 1)) return flow("pipeline", rows);
  if (rows.every((r) => r.number)) return [":::stats", ...rows.map((r) => cells(r.title, r.text)), ":::"].join("\n");
  const across = new Set(g.map((c) => Math.round(c.box.x / 4))).size;
  const least = Math.min(...g.map((c) => c.box.h));
  const tall = rows.map((r) => (r.c.box.h > least * 1.7 ? " {h=2}" : ""));
  if (tall.some(Boolean)) return [":::cards", ...rows.map((r, i) => `${cells("", r.title, r.text)}${tall[i]}`), ":::"].join("\n");
  return [`:::cards${across > 1 && across <= 4 ? ` cols=${across}` : ""}`, ...rows.map((r) => (r.text ? cells("", r.title, r.text) : cells("", r.title))), ":::"].join("\n");
}

/** Boxes joined by lines that are glued to them: a drawing of what talks to what. */
function drawing(cards: Card[], lines: LineItem[]): { md: string; cards: Card[]; lines: LineItem[] } | null {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const glued = lines.filter((l) => l.from && l.to && l.from !== l.to && byId.has(l.from) && byId.has(l.to));
  const used = [...new Set(glued.flatMap((l) => [byId.get(l.from!)!, byId.get(l.to!)!]))];
  if (glued.length < 2 || used.length < 3 || used.some((c) => words(c) > 90)) return null;
  const names = new Map<Card, string>();
  const out = ["```arch"];
  used.forEach((c, i) => {
    const { title, text } = split(c);
    const clean = (t: string) => squash(t.replace(/[|[\]{}=,`]/g, " ").replace(/\s*(<?[-=]+>|<[-=]+)\s*/g, " ").replace(/:\s/g, " ").replace(/:$/, ""));
    const name = clean(title || text) || `Box ${i + 1}`;
    names.set(c, `b${i + 1}`);
    out.push(`b${i + 1} = ${name}${title && text ? ` | ${clean(text)}` : ""}`);
  });
  for (const l of glued) {
    const [a, b] = [names.get(byId.get(l.from!)!), names.get(byId.get(l.to!)!)];
    out.push(l.arrow === "start" ? `${b} ${l.dashed ? "-->" : "->"} ${a}` : `${a} ${l.arrow === "both" ? "<->" : l.dashed ? "-->" : "->"} ${b}`);
  }
  // Labels that belong to the drawing stay with it only as boxes; the others are kept as text.
  return { md: [...out, "```"].join("\n"), cards: used, lines: glued };
}

// Blocks

function writeTable(t: TableItem): string {
  const rows = t.rows.map((r) => r.map((c) => cell(inline(c)).replace(/^-+$/, "–"))).filter((r) => r.some(Boolean));
  if (!rows.length) return "";
  const n = Math.max(...rows.map((r) => r.length));
  const line = (r: string[]) => `| ${Array.from({ length: n }, (_, i) => r[i] || " ").join(" | ")} |`;
  return [line(rows[0]), `|${"---|".repeat(n)}`, ...rows.slice(1).map(line)].join("\n");
}

function writeChart(c: ChartItem, title: string): string {
  const head = c.title && squash(c.title) !== title ? `### ${literal(squash(c.title))}\n\n` : "";
  const [only] = c.series;
  if (c.series.length === 1 || c.style === "pie" || c.style === "donut")
    return `${head}${[`:::chart style=${c.style}`, ...c.labels.map((l, i) => cells(l, only.values[i] || "0")), ":::"].join("\n")}`;
  const csv = (v: string) => (/[",]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  return `${head}${[`:::csv style=${c.style}`, ["", ...c.series.map((s) => s.name)].map((v, i) => csv(v || (i ? "" : "Name"))).join(","), ...c.labels.map((l, i) => [l, ...c.series.map((s) => s.values[i] || "0")].map(csv).join(",")), ":::"].join("\n")}`;
}

function writeDiagram(d: DiagramItem): string {
  const top: { title: string; text: string[] }[] = [];
  for (const p of d.points) if (p.level === 0 || !top.length) top.push({ title: literal(p.text), text: [] });
    else top[top.length - 1].text.push(literal(p.text));
  if (d.style !== "list" && top.length > 1 && top.length <= 7 && top.every((t) => t.title.length <= 40 && t.text.join(" · ").length <= 60)) return flow(d.style, top.map((t) => ({ title: t.title, text: t.text.join(" · ") })));
  if (top.length > 1 && top.length <= 6 && top.every((t) => t.title.length <= 60)) return [`:::cards${d.style === "pipeline" ? " style=numbered" : ""}`, ...top.map((t) => cells("", t.title, t.text.join(" · "))), ":::"].join("\n");
  return d.points.map((p) => `${"  ".repeat(p.level)}- ${literal(p.text)}`).join("\n");
}

function writeImage(it: ImageItem, ref: string, columns: number, ratio: number): string {
  const [w, h] = [Math.max(1, Math.round((it.box.w * ratio) / 2)), Math.max(1, Math.round(it.box.h / 2))];
  // As large as it was, as long as the slide has room for it.
  const most = +(imageSize(w, h, columns).match(/ w=(\d+)/)?.[1] ?? 100);
  const was = Math.min(100, Math.max(10, Math.ceil((it.box.w * columns) / 5) * 5));
  const width = Math.min(most, was);
  return `![${it.alt.replace(/[[\]]/g, "").slice(0, 120)}](${ref}){ar=${w}:${h}${width < 100 ? ` w=${width}` : ""}}`;
}

const spaced = (ref: string) => ref.replaceAll(" ", "%20");

// A slide

const isLight = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 255000 > 0.55;
};

const QUOTED = /^[“"„«‘']([\s\S]{20,})[”"“»’']$/;

/** Columns side by side with nothing reaching over the gap between them. */
function columnsOf(pieces: Piece[], most = 3): Piece[][] {
  if (most < 2 || pieces.length < 2) return [pieces];
  const cuts = [...new Set(pieces.map((p) => right(p.box)))].sort((a, b) => a - b);
  for (const cut of cuts) {
    const left = pieces.filter((p) => right(p.box) <= cut + 2);
    const rest = pieces.filter((p) => p.box.x >= cut - 2);
    if (!left.length || !rest.length || left.length + rest.length !== pieces.length) continue;
    const [a, b] = [union(left.map((p) => p.box)), union(rest.map((p) => p.box))];
    // Beside each other, not one below the other.
    if (Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y) < Math.min(a.h, b.h) * 0.3) continue;
    return [left, ...columnsOf(rest, most - 1)];
  }
  return [pieces];
}

/** Text before the first block goes across the whole slide; as list items it stays in its column. */
function listFirst(md: string) {
  const parts = md.split("\n\n");
  const block = parts.findIndex((x) => /^(#{1,6} |[-*>|]|\d+[.)] |```|:::|!\[)/.test(x));
  const n = block < 0 ? parts.length : block;
  return [parts.slice(0, n).map((x) => `- ${x.replace(/\s*\n\s*/g, " ")}`).join("\n"), ...parts.slice(n)].filter(Boolean).join("\n\n");
}

function writeSlide(s: SourceSlide, p: Presentation, o: WriteOptions): { md: string; title: string; notes: string[] } {
  const lost = [...s.lost];
  const directives: string[] = [];
  let items = s.items;
  const drop = (gone: Item[]) => (items = items.filter((i) => !gone.includes(i)));

  // A picture behind everything is the background.
  let background = s.background;
  const behind = items.find((i): i is ImageItem => i.kind === "image" && i.box.w > 92 && i.box.h > 92);
  if (behind && items.some((i) => i.kind !== "image" && i.kind !== "shape")) {
    background = { media: behind.media };
    drop([behind]);
  }

  const texts = () => items.filter((i): i is TextItem => i.kind === "text");
  let title = texts().find((t) => t.role === "title");
  if (!title) {
    const rest = texts().filter((t) => !t.boxed && t.role !== "body");
    const largest = Math.max(0, ...rest.map((t) => t.paras[0].size));
    title = inOrder(rest).find((t) => t.box.y < (rest.length === 1 && items.length === 1 ? 101 : 45) && t.paras.length <= 2 && !t.paras[0].bullet && !t.paras[0].mono && !/^\d{1,3}$/.test(textOf(t)) && textOf(t).length <= 110 && t.paras[0].size >= largest && (t.paras[0].size >= 20 || rest.length === 1));
  }
  let heading = title ? literal(textOf(title)) : "";
  if (title) drop([title]);
  const small = (t: TextItem) => !t.boxed && t.paras.length === 1 && !t.paras[0].bullet;
  const kicker = title && texts().find((t) => !t.role && small(t) && bottom(t.box) <= title.box.y + title.box.h * 0.4 && middle(t.box).y < middle(title.box).y && textOf(t).length <= 40 && t.paras[0].size < title.paras[0].size * 0.7 && near(t.box.x, title.box.x, 6));
  if (kicker) drop([kicker]);
  const opening = s.layout === "title" || s.layout === "secHead";
  const subtitle = texts().find((t) => t.role === "subtitle") ?? (opening ? texts().find((t) => t.role === "body") : undefined);
  if (subtitle) drop([subtitle]);

  // Numbers PowerPoint decks put in a corner by hand.
  drop(texts().filter((t) => !t.role && /^\d{1,3}(\s*\/\s*\d{1,3})?$/.test(textOf(t)) && t.box.y > 88 && t.paras[0].size <= 16));

  items = joinHeadings(withoutBadges(items));

  const lines = items.filter((i): i is LineItem => i.kind === "line");
  const shapes = () => items.filter((i): i is ShapeItem => i.kind === "shape");
  const pieces: Piece[] = [];
  let cards = cardsOf(items);
  const drawn = drawing(cards, lines);
  if (drawn) {
    pieces.push({ box: union(drawn.cards.map((c) => c.box)), write: () => drawn.md });
    drop([...drawn.cards.flatMap((c) => c.uses), ...drawn.lines]);
    cards = cards.filter((c) => !drawn.cards.includes(c));
  }
  // Pictures with more than a caption below each: columns say that better than a gallery and cards.
  const pictured = items.filter((i): i is ImageItem => i.kind === "image" && area(i.box) >= 60);
  const under = cards.filter((c) => !c.boxed);
  const beside = columnsOf([...pictured, ...under].map((x) => ({ box: x.box, write: () => "" })));
  const told = pictured.length > 1 && beside.length === pictured.length && beside.every((c) => c.some((x) => pictured.some((i) => i.box === x.box)) && c.some((x) => under.some((u) => u.box === x.box && (u.paras.length > 1 || u.box.h > 12))));
  for (const g of alike(told ? cards.filter((c) => c.boxed) : cards)) {
    const md = writeCards(g, lines, shapes());
    pieces.push({ box: union(g.map((c) => c.box)), write: () => md });
    drop(g.flatMap((c) => c.uses));
    cards = cards.filter((c) => !g.includes(c));
  }
  for (const c of cards.filter((x) => x.boxed)) {
    const text = c.paras.map((x) => inline(x.runs)).join(" ");
    // One box with a sentence is something pointed out.
    const md = c.paras.length <= 2 && !c.paras.some((x) => x.bullet || x.mono) && text.length <= 240 ? (text.length <= 40 ? `### ${literal(plainText(c.paras.flatMap((x, i) => (i ? [{ text: " " }, ...x.runs] : x.runs))))}` : `> [!TIP] ${text}`) : paragraphs(c.paras);
    pieces.push({ box: c.box, write: () => md });
    drop(c.uses);
  }

  const pictures = items.filter((i): i is ImageItem => i.kind === "image");
  const tiny = pictures.filter((i) => area(i.box) < 60 && pictures.length + pieces.length + texts().length > 1);
  if (tiny.length) lost.push(tiny.length === 1 ? "a small picture" : `${tiny.length} small pictures`);
  const shown = pictures.filter((i) => !tiny.includes(i)).map((it) => ({ it, box: it.box, ref: o.image(it) }));
  const missing = shown.filter((i) => i.ref === null).length;
  if (missing) lost.push(missing === 1 ? "a picture in a format browsers can't show" : `${missing} pictures in a format browsers can't show`);
  const row = shown.filter((i) => near(i.box.y, shown[0].box.y, 4) && near(i.box.h, shown[0].box.h, 6));
  if (shown.length >= 3 && row.length === shown.length && !told) {
    // A line of text right below a picture is its caption.
    const captions = shown.map((i) => texts().find((t) => !t.role && small(t) && near(middle(t.box).x, middle(i.box).x, i.box.w / 3) && t.box.y > middle(i.box).y && t.box.y - bottom(i.box) < 8 && textOf(t).length < 60));
    drop(captions.filter((c) => !!c));
    const order = inOrder(shown);
    pieces.push({ box: union(shown.map((i) => i.box)), write: () => [":::gallery style=grid", ...order.map((i) => { const c = captions[shown.indexOf(i)]; return cells(spaced(i.ref ?? ""), c ? inline(c.paras[0].runs) : ""); }), ":::"].join("\n") });
  } else for (const i of shown) pieces.push({ box: i.box, write: (columns) => writeImage(i.it, spaced(i.ref ?? ""), columns, p.ratio) });

  for (const t of texts()) {
    const quote = textOf(t).match(QUOTED) ?? plainText(t.paras[0].runs).match(QUOTED);
    if (quote && t.paras.length <= 2) {
      const by = quote[0] === textOf(t) ? "" : plainText(t.paras[1].runs).replace(/^[—–-]+\s*/, "");
      pieces.push({ box: t.box, write: () => `> ${literal(quote[1])}${by ? `\n— ${by}` : ""}` });
    } else pieces.push({ box: t.box, write: (columns) => paragraphs(t.paras, { asList: columns > 1 && t.paras.length > 1 && !t.paras.some((x) => x.bullet || x.mono) && t.paras.every((x) => x.size === t.paras[0].size) }) });
  }
  for (const i of items) {
    if (i.kind === "table") pieces.push({ box: i.box, write: () => writeTable(i) });
    if (i.kind === "chart") pieces.push({ box: i.box, write: () => writeChart(i, title ? textOf(title) : "") });
    if (i.kind === "diagram") pieces.push({ box: i.box, write: () => writeDiagram(i) });
  }
  const left = [...shapes().filter((x) => x.box.w > 3 && x.box.h > 3 && area(x.box) < 4500), ...lines.filter((l) => !drawn?.lines.includes(l) && l.arrow !== "none")];
  if (left.length > 2) lost.push(`${left.length} drawn shapes`);

  if (o.colors && background) {
    const ref = background.media ? o.image({ media: background.media }) : null;
    if (ref) directives.push(`bg: ${spaced(ref)}`, "color: #ffffff", "titleColor: #ffffff");
    else if (background.css && background.css !== p.background?.css) {
      const ink = isLight(background.color!) ? "#18181b" : "#fafafa";
      directives.push(`bg: ${background.css}`, `color: ${ink}`, `titleColor: ${ink}`);
    }
  }
  if (opening) directives.unshift("layout: center");

  const columns = columnsOf(pieces);
  const written = columns.map((c) => inOrder(c).map((x) => x.write(columns.length)).filter(Boolean).join("\n\n")).filter(Boolean);
  let body = (written.length > 1 ? [listFirst(written[0]), ...written.slice(1)] : written).join("\n\n|||\n\n");
  // The only heading, at the top, is the title.
  const first = body.match(/^### (.+)(?:\n+|$)/);
  if (!heading && first && !/\n(### |\|\|\|)/.test(body)) [heading, body] = [first[1], body.slice(first[0].length)];
  const md = [
    directives.length ? `<!-- ${directives.join("; ")} -->` : "",
    kicker ? `^ ${literal(textOf(kicker))}` : "",
    heading ? `# ${heading}` : "",
    subtitle ? (subtitle.paras.some((x) => x.bullet) ? paragraphs(subtitle.paras) : subtitle.paras.map((x) => paragraph(inline(x.runs))).join("\n\n")) : "",
    body,
    s.notes ? `Note: ${s.notes.replace(/^[ \t]*---[ \t]*$/gm, "—")}` : "",
  ].filter(Boolean).join("\n\n");
  return { md, title: title ? textOf(title) : "", notes: lost };
}

/** Strong enough to be a colour of its own, not a grey. */
const vivid = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...c) - Math.min(...c) > 40;
};

/** The background most slides have, also when each slide sets it itself. */
function usualBackground(p: Presentation) {
  const count = new Map<string, number>();
  for (const s of p.slides) if (s.background?.css) count.set(s.background.css, (count.get(s.background.css) ?? 0) + 1);
  const most = [...count].sort((a, b) => b[1] - a[1])[0];
  return most && most[1] * 2 > p.slides.length ? p.slides.find((s) => s.background?.css === most[0])!.background : p.background;
}

/** A theme's first colour is often left at its default; what the slides are painted with counts more. */
function accentOf(p: Presentation): string | undefined {
  const count = new Map<string, number>();
  for (const s of p.slides) for (const c of s.colors ?? []) if (/^#[0-9a-f]{6}$/.test(c) && vivid(c)) count.set(c, (count.get(c) ?? 0) + 1);
  const [most, n] = [...count].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (n > 1 && n > p.slides.length * 0.3 && n > (count.get(p.accent ?? "") ?? 0)) return most;
  return p.accent && vivid(p.accent) ? p.accent : undefined;
}

export function toMarkdown(source: Presentation, o: WriteOptions): Written {
  const p = { ...source, background: usualBackground(source) };
  const slides = p.slides.map((s, i) => ({ s, number: i + 1 })).filter(({ s }) => o.hidden || !s.hidden).map(({ s, number }) => ({ number, ...writeSlide(s, p, o) }));
  // A slide with nothing on it is not shown, and would put the numbers out of step.
  const kept = slides.filter((s) => s.md && !/^(<!--.*-->)?(\n*Note:[\s\S]*)?$/.test(s.md));
  const title = kept[0]?.title || o.name;
  const accent = accentOf(p);
  const back = p.background?.color ?? "#ffffff";
  const plainBack = /^#(f[a-f0-9]){3}$|^#(0[0-9a-f]|1[0-9a-f]){3}$/i.test(back);
  const meta = buildFrontMatter({
    title: title.replace(/^["']|["']$/g, ""),
    ...(o.colors ? { mode: isLight(back) ? "light" : "dark", ...(accent ? { accent } : {}), ...(plainBack ? {} : { bgColor: back, textColor: isLight(back) ? "#18181b" : "#fafafa" }), bg: "solid" } : {}),
    ...(p.ratio < 1.15 ? { aspect: "1:1" } : p.ratio < 1.5 ? { aspect: "4:3" } : {}),
  });
  return { md: `${meta}\n${kept.map((s) => s.md).join("\n\n---\n\n")}\n`, title, slides: kept.map((s) => ({ number: s.number, notes: s.notes })), empty: slides.filter((s) => !kept.includes(s)).map((s) => s.number) };
}
