/**
 * Search over everything an AI can start a deck from: whole decks, layouts and blocks.
 * There are far too many to put into a model's context, so a search returns a few short
 * entries (no Markdown), and `get_example` returns the one that was chosen.
 * Plain TypeScript without the Wasm engine, so the MCP server and the website share it.
 */

import { withFrontMatter } from "@/domain/source/frontmatter";

export type LibraryKind = "deck" | "layout" | "block";
export const LIBRARY_KINDS: LibraryKind[] = ["deck", "layout", "block"];

export interface LibraryItem {
  id: string;
  kind: LibraryKind;
  name: string;
  category: string;
  description: string;
  markdown: string;
  /** Front matter that gives a deck its design. */
  look?: Record<string, string>;
  /** Layouts: what the slide can hold, e.g. `items[icon,title,text]`. */
  slots?: string[];
}

export interface LibraryHit {
  id: string;
  kind: LibraryKind;
  name: string;
  category: string;
  description?: string;
  slides?: number;
}

interface TemplateLike {
  id: string;
  name: string;
  cat: string;
  md: string;
  description?: string;
  code?: boolean;
  look?: object;
  config?: unknown;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function libraryItems(src: {
  templates: TemplateLike[];
  layouts: { id: string; config: { name: string; category: string; slots: string[]; description: string }; sample: string }[];
  blocks: { label: string; cat: string; md: string }[];
}): LibraryItem[] {
  const used = new Set<string>();
  const own = (id: string) => {
    let free = id;
    for (let n = 2; used.has(free); n++) free = `${id}-${n}`;
    used.add(free);
    return free;
  };
  return [
    ...src.templates.map((t) => ({
      id: own(t.id.replace(/^community-/, "")),
      kind: (t.code ? "layout" : "deck") as LibraryKind,
      name: t.name,
      category: t.cat,
      description: t.description ?? "",
      markdown: t.md,
      ...(t.code || !t.look ? {} : { look: Object.fromEntries(Object.entries(t.look).map(([k, v]) => [k === "palette" ? "theme" : k, String(v)])) }),
      ...(t.code ? { slots: (t.config as { slots?: string[] } | undefined)?.slots ?? [] } : {}),
    })),
    ...src.layouts.map((l) => ({ id: own(l.id), kind: "layout" as const, name: l.config.name, category: l.config.category, description: l.config.description, markdown: l.sample, slots: l.config.slots })),
    ...src.blocks.map((b) => ({ id: own(`block-${slug(b.label)}`), kind: "block" as const, name: b.label, category: b.cat, description: "", markdown: b.md })),
  ];
}

/** Words that say the same thing to a developer. A search for one also finds the others, a little lower. */
const SAME = [
  "k8s kubernetes cluster pod",
  "auth authentication login signin oauth session token password",
  "db database sql postgres mysql query",
  "ci cd pipeline deploy deployment release",
  "incident outage postmortem downtime",
  "oncall pager alert incident",
  "perf performance speed fast slow latency",
  "security secure vulnerability xss attack",
  "test testing tests tdd qa",
  "docker container containers image",
  "observability monitoring logs metrics traces",
  "frontend react css ui browser",
  "backend api server service",
  "ai llm agent rag model ml",
  "architecture system design diagram c4",
  "roadmap plan timeline quarter",
  "git branch commit merge",
  "bug debug debugging error",
  "onboarding newcomer hire welcome",
  "compare comparison versus vs difference",
  "chart graph numbers kpi stats metrics",
  "refactor refactoring cleanup debt legacy",
  "websocket realtime streaming",
  "cache caching redis cdn",
  "queue message kafka event events",
  "cost costs price budget",
].map((g) => g.split(" "));

const STOP = new Set("a an and are about as at be by can deck decks do for from get give how i in is it make me my need of on or our presentation please show slide slides some talk template templates that the their this to us want we what when which with you your explain create".split(" "));

const stem = (w: string) => (w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(?<=[^s])s$/, "") : w);
const words = (s: string) => (s.toLowerCase().replace(/\bon[- ]call\b/g, "oncall").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !STOP.has(w)).map(stem);

const SYNONYMS = new Map<string, Set<string>>();
for (const group of SAME.map((g) => g.map(stem))) for (const w of group) SYNONYMS.set(w, new Set([...(SYNONYMS.get(w) ?? []), ...group.filter((o) => o !== w)]));

/** Only what a reader sees first: kickers, titles and column headings. */
const headings = (md: string) => (md.match(/^(?:\^|#{1,3})\s+.+$/gm) ?? []).join("\n");

export interface SearchOptions {
  kind?: LibraryKind;
  limit?: number;
}

export function createLibrary(items: LibraryItem[]) {
  const docs = items.map((item) => {
    const weight = new Map<string, number>();
    const add = (text: string, w: number) => new Set(words(text)).forEach((t) => weight.set(t, (weight.get(t) ?? 0) + w));
    add(item.name, 4);
    add(item.id.replace(/-/g, " "), 2);
    add(item.description, 2);
    add(item.category, 1);
    add(headings(item.markdown), 1);
    return { item, weight };
  });
  const seenIn = new Map<string, number>();
  for (const d of docs) for (const w of d.weight.keys()) seenIn.set(w, (seenIn.get(w) ?? 0) + 1);
  /** Rare words say more than common ones. */
  const rarity = (w: string) => Math.log(1 + docs.length / (1 + (seenIn.get(w) ?? 0)));

  const score = (weight: Map<string, number>, w: string) => {
    let best = (weight.get(w) ?? 0) * rarity(w);
    for (const s of SYNONYMS.get(w) ?? []) best = Math.max(best, 0.4 * (weight.get(s) ?? 0) * rarity(s));
    // "kube" finds "kubernetes".
    if (!best && w.length > 3) for (const [have, n] of weight) if (have.startsWith(w)) best = Math.max(best, 0.5 * n * rarity(have));
    return best;
  };

  return {
    size: items.length,
    get: (id: string) => items.find((i) => i.id === id.trim().toLowerCase().replace(/^(?:community|custom)[-:]/, "")),
    search(query: string, { kind, limit = 5 }: SearchOptions = {}): LibraryHit[] {
      const asked = [...new Set(words(query))];
      const most = Math.min(20, Math.max(1, Math.floor(limit) || 5));
      return docs
        .filter((d) => !kind || d.item.kind === kind)
        .map((d) => {
          const scores = asked.map((w) => score(d.weight, w));
          const found = scores.filter((s) => s > 0).length;
          return { item: d.item, score: (scores.reduce((a, b) => a + b, 0) * found) / Math.max(1, asked.length) };
        })
        .filter((d) => d.score > 0)
        .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id))
        .slice(0, most)
        .map(({ item }) => ({
          id: item.id,
          kind: item.kind,
          name: item.name,
          category: item.category,
          ...(item.description ? { description: item.description } : {}),
          ...(item.kind === "deck" ? { slides: item.markdown.split(/^---\s*$/m).filter((s) => s.trim()).length } : {}),
        }));
    },
  };
}

export type Library = ReturnType<typeof createLibrary>;

/** One entry in full, with how to use it. */
export function example(library: Library, id: string) {
  const item = library.get(id);
  if (!item) return null;
  const use = {
    deck: "A whole deck. Keep the structure that fits, and replace every text and number with the user's own. The front matter holds its design: change `style`, `bgColor`, `textColor`, `accent` and `headingFont` for another one.",
    layout: `One slide. Keep the line <!-- layout: custom:${item.id} --> and replace the content.`,
    block: "Put this Markdown on a slide and replace the content.",
  }[item.kind];
  return { id: item.id, kind: item.kind, name: item.name, description: item.description, ...(item.slots?.length ? { slots: item.slots } : {}), use, markdown: item.look ? withFrontMatter(item.look, item.markdown) : item.markdown };
}
