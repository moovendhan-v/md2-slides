import { assetCandidates, isRepoImage } from "@/domain/deck/assets";
import { collectData } from "@/domain/deck/csv";

/** Everything a viewer needs to show a deck, carried inside the share link itself. */
export interface SharePayload {
  v: 1;
  /** Deck Markdown. */
  md: string;
  /** Files the deck imports (`<!-- src: -->`, `<<<`), by path relative to the repo root. */
  files?: Record<string, string>;
  /** Path of the deck inside its repo (resolves relative imports). */
  path: string;
  name: string;
  created: number;
  /** Epoch ms after which the viewer refuses the link (undefined = never). */
  expires?: number;
  opts: ShareOptions;
  /** Pre-rendered Mermaid SVG by source (HTML export works offline without the library). */
  svg?: Record<string, string>;
  /** Logos of the architecture diagrams, by key (HTML export). */
  logos?: Record<string, { w: number; h: number; body: string }>;
  /** Bundled images & assets as data URLs (supports private repos and offline embedding). */
  assets?: Record<string, string>;
}

export interface ShareOptions {
  notes: boolean;
  download: boolean;
  /** Open straight into presenter mode. */
  present: boolean;
}

export const EXPIRY = { "1h": 3_600_000, "24h": 86_400_000, "7d": 604_800_000, "30d": 2_592_000_000, never: 0 } as const;
export type ExpiryKey = keyof typeof EXPIRY;

export const expiresAt = (key: ExpiryKey, now = Date.now()) => (EXPIRY[key] ? now + EXPIRY[key] : undefined);

export const isExpired = (p: Pick<SharePayload, "expires">, now = Date.now()) => p.expires != null && now > p.expires;

/** "in 3 hours", "in 6 days" … for the viewer header. */
export function expiresIn(p: Pick<SharePayload, "expires">, now = Date.now()): string | null {
  if (p.expires == null) return null;
  const ms = p.expires - now;
  if (ms <= 0) return "expired";
  const n = (v: number, unit: string) => `in ${v} ${unit}${v === 1 ? "" : "s"}`;
  const h = ms / 3_600_000;
  if (h < 1) return n(Math.max(1, Math.round(ms / 60_000)), "minute");
  if (h < 48) return n(Math.round(h), "hour");
  return n(Math.round(h / 24), "day");
}

/**
 * Files a deck imports, so the viewer can resolve them without GitHub:
 * `<!-- src: ./x.md -->` (relative to the deck) and `<<< path` (repo root).
 * `resolve` maps a reference to a repo path; `read` returns its content
 * (undefined when not loaded).
 */
export function collectImports(md: string, resolve: (ref: string, kind: "src" | "import") => string, read: (path: string) => string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  const refs = [
    ...[...md.matchAll(/<!--\s*src:\s*([^\s>]+)\s*-->/g)].map((m) => [m[1], "src"] as const),
    ...[...md.matchAll(/^\s*<<<\s+(\S+)/gm)].map((m) => [m[1].replace(/#.*$/, ""), "import"] as const),
  ];
  for (const [ref, kind] of refs) {
    const path = resolve(ref, kind);
    const text = read(path);
    if (text != null) out[path] = text;
  }
  return out;
}

/** The files with data that the deck and the slides it imports show. */
export function collectDataFiles(md: string, deckPath: string, imports: Record<string, string>, read: (path: string) => string | undefined): Record<string, string> {
  const decks = [[md, deckPath], ...Object.entries(imports).filter(([p]) => /\.md$/i.test(p)).map(([p, text]) => [text, p])];
  return Object.assign({}, ...decks.map(([text, path]) => collectData(text, path, read)));
}

/** Every image path in a deck that points into its repository. */
export function relativeImages(md: string): string[] {
  const refs: string[] = [];
  for (const m of md.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) refs.push(m[1]);
  // Per-slide directives, which can hold several settings: <!-- layout: image-right; image: a.png -->
  for (const c of md.matchAll(/<!--([\s\S]*?)-->/g)) for (const m of c[1].matchAll(/\b(?:image|bg):\s*([^\s;]+)/g)) refs.push(m[1]);
  // Gallery and card rows, and front matter: - assets/a.png | Caption, logo: ../assets/logo.svg
  for (const m of md.matchAll(/^\s*[-*]\s+([^\s|]+)\s*(?:\||$)/gm)) if (isRepoImage(m[1])) refs.push(m[1]);
  const logo = md.match(/^---\n[\s\S]*?^logo:\s*(\S+)\s*$/m)?.[1];
  if (isRepoImage(logo)) refs.push(logo);
  return [...new Set(refs.filter((u) => isRepoImage(u) || /^\.?\.?\//.test(u)).filter((u) => !u.startsWith("//")))];
}

/** The deck's own images, by the path used in the deck, from the files at hand. */
export function collectAssets(md: string, deckPath: string, read: (path: string) => string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const ref of relativeImages(md)) {
    const content = assetCandidates(deckPath, ref).map(read).find((c) => c?.startsWith("data:"));
    if (content) out[ref] = content;
  }
  return out;
}
