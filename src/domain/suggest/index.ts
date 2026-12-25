import { STYLES } from "@/domain/deck/styles";
import { ANIM_TEMPLATES, ANIMS, BGS, FONTS, LAYOUTS, PALETTES, TRANSITIONS } from "@/domain/deck/constants";
import { tileIcon } from "@/domain/arch/icon";
import { parseArch, type ArchItem } from "@/domain/arch/parse";
import { BLOCK_VARIANTS, DIRECTIVES, SNIPPET_REGISTRY } from "./blocks";
import { fuzzy } from "./fuzzy";
import { literal } from "./snippet";
import { COMMON, PARTS, TOOLS } from "./tools";

export type SuggestionKind = "block" | "value" | "key" | "name" | "arrow";

export interface Suggestion {
  label: string;
  /** What is inserted, as a VS Code snippet. */
  insert: string;
  kind: SuggestionKind;
  detail?: string;
  /** Markdown. */
  doc?: string;
  /** Positions in `label` that matched. */
  hits: number[];
}

export interface Suggestions {
  /** Column where the text that is replaced starts; it ends at the caret. */
  from: number;
  /** What was typed of it. */
  query: string;
  items: Suggestion[];
  /** The first one is clearly meant, so Enter may take it. Otherwise only Tab or a choice does. */
  sure: boolean;
}

interface Options {
  /** All of the text is one diagram (no ```arch around it). */
  arch?: boolean;
  /** Asked for with Ctrl+Space: also answers where typing alone would be left in peace. */
  asked?: boolean;
}

type Entry = Omit<Suggestion, "hits"> & { words?: string };

const LIMIT = 40;
const value = (label: string, detail: string, after = ""): Entry => ({ label, insert: literal(label) + after, kind: "value", detail });
const values = (list: readonly string[], detail: string, after = "") => list.map((v) => value(v, detail, after));

function rank(entries: Entry[], query: string): Suggestion[] {
  const scored: [number, number, Suggestion][] = [];
  entries.forEach(({ words, ...e }, i) => {
    const own = fuzzy(query, e.label);
    // Other words only count from their beginning: "kpi" finds stats, "pi" doesn't.
    const other = !own && query.length > 1 && words?.split(" ").some((w) => w.startsWith(query.toLowerCase()));
    if (own) scored.push([own.score + (query && COMMON.has(e.label) ? 0.5 : 0) + (e.label.toLowerCase() === query.toLowerCase() ? 100 : 0), i, { ...e, hits: own.hits }]);
    else if (other) scored.push([4, i, { ...e, hits: [] }]);
  });
  // Letters that are scattered over a word are only shown when nothing matches better.
  const top = Math.max(...scored.map(([s]) => s));
  return scored
    .filter(([s]) => s >= top - 12 - query.length * 3)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, LIMIT)
    .map(([, , s]) => s);
}

/** `null` when there is nothing to offer. */
function offer(before: string, query: string, entries: Entry[], sure?: boolean): Suggestions | null {
  const items = rank(entries, query);
  // Typed out in full: there is nothing left to do, except to make a block of its name.
  if (!items.length || (items.length === 1 && items[0].label === query && items[0].kind !== "block")) return null;
  const prefix = query.length > 0 && items[0].label.toLowerCase().startsWith(query.toLowerCase());
  return { from: before.length - query.length, query, items, sure: sure ?? prefix };
}

const DECK_KEYS: [string, string, readonly string[] | null][] = [
  ["title", "Name of the deck", null],
  ["theme", "Colours", Object.keys(PALETTES)],
  ["mode", "Dark or light", ["dark", "light"]],
  ["accent", "Accent colour, e.g. #60a5fa", null],
  ["style", "A whole design in one word", STYLES],
  ["bg", "Background", BGS],
  ["bgColor", "Own background colour", null],
  ["textColor", "Own text colour", null],
  ["font", "Font pair", Object.keys(FONTS)],
  ["headingFont", "Any Google Font", null],
  ["bodyFont", "Any Google Font", null],
  ["glass", "Frosted cards", ["true", "false"]],
  ["radius", "Rounded corners, in px", ["0", "6", "12", "20"]],
  ["density", "Space between things", ["compact", "normal", "roomy"]],
  ["aspect", "Shape of the slides", ["16:9", "4:3", "1:1"]],
  ["footer", "Text at the bottom", null],
  ["logo", "Address of an image", null],
  ["nums", "Slide numbers", ["true", "false"]],
  ["bar", "Progress bar", ["true", "false"]],
  ["clicks", "Show blocks one by one", ["true", "false"]],
  ["transition", "Between slides", TRANSITIONS],
  ["animate", "How blocks come in", ANIMS],
  ["stagger", "Pause between blocks, in ms", ["60", "90", "120", "200"]],
  ["titleScale", "Size of titles", ["0.8", "1.2", "1.5"]],
  ["bodyScale", "Size of text", ["0.8", "1.1", "1.3"]],
  ["fontScale", "Size of everything", ["0.9", "1.1", "1.25"]],
  ["codeScale", "Size of code", ["0.8", "1.2"]],
];

const LANGUAGES = "typescript, javascript, tsx, jsx, python, bash, json, yaml, html, css, sql, go, rust, java, kotlin, swift, ruby, php, csharp, cpp, terraform, dockerfile, graphql, markdown, diff".split(", ");

const COMMENT = /^\s*(#|\/\/|%%)/;
const LAST_ARROW = /^.*\s(?:<-->|<->|<=>|-->|->|==>|=>|<--|<-)(?=\s)/;

const ARROWS: Entry[] = [
  { label: "->", insert: "-> ", kind: "arrow", detail: "Arrow" },
  { label: "=>", insert: "=> ", kind: "arrow", detail: "Main path" },
  { label: "-->", insert: "--> ", kind: "arrow", detail: "Dashed: deploys, jobs" },
  { label: "<->", insert: "<-> ", kind: "arrow", detail: "Both ways" },
];

const isDone = (label: string, typed: string) => label.toLowerCase() === typed.toLowerCase();

function names(lines: string[]): string[] {
  const out = new Set<string>();
  const walk = (i: ArchItem) => {
    if (i.name) out.add(i.name);
    if (i.kind === "group") i.children.forEach(walk);
  };
  walk(parseArch(lines).root);
  return [...out];
}

/** Inside a diagram: names that are in it, tools with a logo, arrows and the rest of the syntax. */
function archSuggest(block: string[], line: number, col: number, asked?: boolean): Suggestions | null {
  const text = block[line] ?? "";
  const before = text.slice(0, col);
  const after = text.slice(col);
  if (COMMENT.test(before)) return null;

  const logo = before.match(/\[([^\]]*)$/);
  if (logo) return offer(before, logo[1], [...TOOLS.map((t) => value(t, "logo", after.startsWith("]") ? "" : "]")), ...PARTS.map((t) => value(t, "icon", after.startsWith("]") ? "" : "]"))], true);

  const direction = before.match(/^\s*direction\s*[: ]\s*(\w*)$/i);
  if (direction) return offer(before, direction[1], [value("right", "Left to right"), value("down", "Top to bottom")], true);

  const arrow = before.match(LAST_ARROW)?.[0];
  let segment = before.slice(arrow?.length ?? 0);
  // Text of a label, or the small text under a name.
  if (segment.includes("|") || (arrow && segment.includes(":")) || /[{}]/.test(segment)) return null;
  if (arrow || /,/.test(segment)) segment = segment.slice(segment.lastIndexOf(",") + 1);
  // `short = Name`
  segment = segment.replace(/^\s*[\w-]+\s*=\s*(?=\S|$)/, "");
  const query = segment.trimStart();
  // The rest of a word follows: this is a correction, not something new.
  if (/^[\w.]/.test(after)) return null;

  const known = names(block.filter((_, i) => i !== line));
  const start = !arrow && !before.slice(0, before.length - query.length).trim();
  const typed = query.trimEnd();

  const things: Entry[] = [
    ...known.map((n): Entry => ({ label: n, insert: literal(n), kind: "name", detail: "in this diagram" })),
    ...TOOLS.filter((t) => !known.some((n) => isDone(n, t))).map((t) => ({ ...value(t, "logo"), kind: "name" as const })),
    ...PARTS.filter((t) => !known.some((n) => isDone(n, t))).map((t) => ({ ...value(t, "icon"), kind: "name" as const })),
  ];

  // A name and a space: it goes on ("GitHub " → GitHub Actions), or something follows it.
  if (typed && query !== typed) {
    const longer = things.filter((t) => t.label.toLowerCase().startsWith(`${typed.toLowerCase()} `)).map((t): Suggestion => ({ ...t, hits: Array.from({ length: query.length }, (_, i) => i) }));
    const next = [...ARROWS, ...(arrow ? [] : [{ label: "| text", insert: "| ${1:small text}", kind: "key" as const, detail: "Under the name" }, { label: "[logo]", insert: "[$1]", kind: "key" as const, detail: "Another logo or icon" }, { label: "{ }", insert: `{\n${before.match(/^\s*/)![0]}  \${1:inside}\n${before.match(/^\s*/)![0]}\\}`, kind: "key" as const, detail: "A box around things" }])];
    if (after.trim()) return null;
    // Only the first ones need typing over; the rest is added at the caret.
    return longer.length ? { from: col - query.length, query, items: longer, sure: false } : { from: col, query: "", items: next.map((n) => ({ ...n, hits: [] })), sure: false };
  }

  if (!query && !arrow && !segment.trim() && !asked && !/,\s*$/.test(before)) return null;
  if (start) {
    const indent = before.slice(0, before.length - query.length);
    things.push(
      { label: "Box", insert: `\${1:Name} {\n${indent}  \${2:inside}\n${indent}\\}`, kind: "key", detail: "Name { … }: a box around things", words: "group region cluster vpc" },
      { label: "direction", insert: "direction: ${1|right,down|}", kind: "key", detail: "Left to right, or top to bottom" },
    );
  }
  const found = offer(before, query, things);
  if (!found || found.items.some((i) => i.label === query && found.items[0].label === query)) return found && { ...found, sure: false };
  // "API" and "Shop" are fine names as they are; "postg" is on its way to being one.
  const picture = tileIcon({ name: query });
  const complete = "logo" in picture || picture.icon !== "cube" || known.some((p) => p.toLowerCase().split(" ").includes(query.toLowerCase()));
  return { ...found, sure: found.sure && query.length > 1 && !complete };
}

/** What could be typed at a place in a deck (or in a diagram). Lines and columns count from 0. */
export function suggest(lines: string[], line: number, col: number, options: Options = {}): Suggestions | null {
  if (options.arch) return archSuggest(lines, line, col, options.asked);
  const text = lines[line] ?? "";
  const before = text.slice(0, col);
  const after = text.slice(col);

  // Which fence or block is the line in?
  let fence: { mark: string; lang: string; at: number } | null = null;
  let block: string | null = null;
  let front = lines[0]?.trim() === "---" && line > 0;
  for (let i = front ? 1 : 0; i < line; i++) {
    const t = lines[i].trim();
    if (front) {
      if (t === "---") front = false;
      continue;
    }
    if (fence) {
      if (t.startsWith(fence.mark) && !t.slice(fence.mark.length).trim()) fence = null;
      continue;
    }
    const open = t.match(/^(`{3,}|~{3,})\s*([\w-]*)/);
    if (open) fence = { mark: open[1], lang: open[2].toLowerCase(), at: i };
    else if (/^:::\s*\w/.test(t)) block = t.match(/\w+/)![0].toLowerCase();
    else if (t === ":::" || t === "---") block = null;
  }

  if (front) {
    const v = before.match(/^(\w+):\s*(\S*)$/);
    if (v) {
      const key = DECK_KEYS.find(([k]) => k === v[1]);
      return key?.[2] ? offer(before, v[2], values(key[2], key[1]), true) : null;
    }
    const k = before.match(/^(\w*)$/);
    if (!k || after.trim() || (!k[1] && !options.asked)) return null;
    const has = new Set(lines.slice(1, line).map((l) => l.split(":")[0]));
    return offer(before, k[1], DECK_KEYS.filter(([key]) => !has.has(key)).map(([key, detail]) => ({ label: key, insert: `${key}: `, kind: "key", detail })));
  }

  if (fence) {
    if (!/^arch(itecture)?$/.test(fence.lang)) return null;
    let end = lines.findIndex((l, i) => i >= line && l.trim().startsWith(fence.mark));
    if (end < 0) end = lines.length;
    // The closing line itself is being typed.
    if (end === line || /^\s*`/.test(before)) return null;
    return archSuggest(lines.slice(fence.at + 1, end), line - fence.at - 1, col, options.asked);
  }

  let m = before.match(/^\s*:::\s*(\w+)\b.*?\bstyle=([\w-]*)$/i);
  if (m) return offer(before, m[2], values(BLOCK_VARIANTS[m[1].toLowerCase()] ?? [], `${m[1].toLowerCase()} style`), true);
  if ((m = before.match(/^\s*:::\s*(?:anim|animation|motion)\b.*?\btemplate=([\w-]*)$/i))) return offer(before, m[1], values(ANIM_TEMPLATES, "ready-made look"), true);
  if ((m = before.match(/^\s*:::\s*(\w+)\s(?:.*\s)?(\w*)$/)) && BLOCK_VARIANTS[m[1].toLowerCase()]) {
    const type = m[1].toLowerCase();
    const options: Entry[] = [
      { label: "style=", insert: `style=\${1|${BLOCK_VARIANTS[type].join(",")}|}`, kind: "key", detail: BLOCK_VARIANTS[type].slice(0, 4).join(", ") },
      ...(type === "csv" ? [{ label: "file=", insert: "file=${1:../data/sales.csv}", kind: "key" as const, detail: "Read the rows from a file" }, { label: "last=", insert: "last=${1:12}", kind: "key" as const, detail: "Only the last rows" }, { label: "first=", insert: "first=${1:10}", kind: "key" as const, detail: "Only the first rows" }] : []),
      ...(/^(cards|stats)$/.test(type) ? [{ label: "cols=", insert: "cols=${1|2,3,4|}", kind: "key" as const, detail: "How many beside each other" }] : []),
      ...(/^(anim|animation|motion)$/.test(type) ? [{ label: "template=", insert: `template=\${1|${ANIM_TEMPLATES.join(",")}|}`, kind: "key" as const, detail: "Ready-made look" }, { label: "speed=", insert: "speed=${1|slow,normal,fast|}", kind: "key" as const, detail: "How fast it moves" }] : []),
    ];
    return offer(before, m[2], options.filter((o) => !before.includes(` ${o.label}`)), m[2] ? undefined : false);
  }

  const close = /^\s*-->/.test(after) ? "" : " -->";
  if ((m = before.match(/<!--(?:.*;)?\s*(layout|transition|animate):\s*([\w-]*)$/i))) {
    const list = { layout: LAYOUTS, transition: TRANSITIONS, animate: ANIMS }[m[1].toLowerCase()]!;
    return offer(before, m[2], values(list, m[1].toLowerCase(), close), true);
  }
  if ((m = before.match(/<!--(?:[^>]*;)?\s*(\w*)$/))) return offer(before, m[1], DIRECTIVES.map((d) => ({ label: d.label, insert: close ? d.snippet : d.snippet.replace(/ -->$/, ""), kind: "key", detail: "for this slide" })), true);
  if ((m = before.match(/^>\s*\[!(\w*)$/))) return offer(before, m[1], values(["NOTE", "TIP", "WARNING", "DANGER", "SUCCESS"], "callout", after.startsWith("]") ? "" : "] "), true);

  const blocks = SNIPPET_REGISTRY.map((s): Entry & { isBlock?: boolean } => ({ label: s.id, insert: s.snippet.replace(/\n$/, ""), kind: "block", detail: s.detail.replace(/^.*?—\s*/, ""), doc: s.doc, words: s.words, isBlock: s.isBlock }));
  const whole = (typed: string, query: string, entries: Entry[], sure?: boolean) => {
    const found = after.trim() ? null : offer(before, query, entries, sure);
    return found && { ...found, from: before.length - typed.length };
  };
  if ((m = before.match(/^(?:```|~~~)(\w*)$/)))
    return whole(m[0], m[1], [
      ...blocks.filter((b) => /^(arch|mermaid)$/.test(b.label)),
      ...LANGUAGES.map((l): Entry => ({ label: l, insert: `\`\`\`${l}\n$1\n\`\`\``, kind: "value", detail: "code" })),
    ], m[1] ? undefined : false);
  // With a block open, ::: closes it.
  if ((m = before.match(/^\s*:::\s*(\w*)$/))) return block ? null : whole(m[0].trimStart(), m[1], blocks.filter((b) => b.isBlock).map((b) => ({ ...b, label: `:::${b.label}` })), true);
  if ((m = before.match(/(?:^|\s)\/([\w-]*)$/))) return whole(`/${m[1]}`, m[1], blocks, true);
  // The start of a line may be the start of a block: its first letter has to be right.
  if (!block && (m = before.match(/^([a-z]\w*)$/i)) && (m[1].length > 2 || options.asked)) {
    const q = m[1].toLowerCase();
    return whole(m[1], m[1], blocks.filter((b) => b.label[0] === q[0] || b.words?.split(" ").some((w) => w.startsWith(q))), false);
  }
  return options.asked && !before.trim() && !block ? whole("", "", blocks, false) : null;
}
