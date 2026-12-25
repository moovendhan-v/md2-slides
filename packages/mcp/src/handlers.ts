import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { isDataFile } from "../../../src/domain/deck/csv";
import type { SlideEngine } from "../../../src/engine/engine";
import { previewLink, validateDeck, type Validation } from "../../../src/engine/deck-tools";

/**
 * Pure(ish) tool implementations for the md2slides MCP server, kept apart
 * from the transport so they can be unit-tested with a real engine.
 */

export interface Context {
  engine: SlideEngine;
  /** Workspace root that decks are written under (the user's repo). */
  root: string;
  /** Base URL of the md2slides app, for preview links. */
  appUrl: string;
}

export { previewLink, validateDeck, type Validation };

/** Resolve `path` inside `root`, refusing anything that escapes it or isn't a .md file. */
export function resolveInRoot(root: string, path: string): string {
  if (!path.trim() || isAbsolute(path)) throw new Error("path must be relative to the workspace, e.g. decks/q3-review.md");
  if (!path.endsWith(".md")) throw new Error("path must end with .md");
  const full = resolve(root, path);
  const rel = relative(resolve(root), full);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error("path must stay inside the workspace");
  return full;
}

export interface WriteArgs {
  path: string;
  markdown: string;
  /** Replace an existing file (create_deck refuses by default). */
  overwrite?: boolean;
  /** Write even when the deck has parser errors. */
  force?: boolean;
}

export async function writeDeck(ctx: Context, args: WriteArgs, mode: "create" | "update") {
  const full = resolveInRoot(ctx.root, args.path);
  const exists = existsSync(full);
  if (mode === "create" && exists && !args.overwrite) throw new Error(`${args.path} already exists: use update_deck, or overwrite: true`);
  if (mode === "update" && !exists) throw new Error(`${args.path} does not exist: use create_deck`);
  const markdown = args.markdown.endsWith("\n") ? args.markdown : args.markdown + "\n";
  const validation = validateDeck(ctx, markdown);
  if (!validation.ok && !args.force) return { written: false as const, path: args.path, validation };
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, markdown);
  return {
    written: true as const,
    path: args.path,
    /** Absolute location, so the user knows where the deck landed. */
    file: full,
    validation,
    preview: await previewLink(ctx, markdown, args.path, (p) => readData(ctx, p)),
    next: "Commit and push this file: it appears in the md2slides dashboard (Repositories) and in the VS Code extension. The preview link opens it right away.",
  };
}

export function readDeck(ctx: Pick<Context, "root">, path: string): string {
  return readFileSync(resolveInRoot(ctx.root, path), "utf8");
}

/** A data file the deck's charts are made from, or undefined. Only .csv and .tsv files of the workspace, links out of it not followed. */
export function readData(ctx: Pick<Context, "root">, path: string): string | undefined {
  if (!isDataFile(path) || isAbsolute(path)) return undefined;
  try {
    const root = realpathSync(ctx.root);
    const file = realpathSync(resolve(root, path));
    const rel = relative(root, file);
    return rel.startsWith("..") || isAbsolute(rel) || !isDataFile(file) ? undefined : readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}
