"use client";

import { createContext, useContext, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import type { SlideEngine } from "@/engine/engine";
import type { Deck } from "@/engine/types";
import { useEngine } from "@/engine/provider";
import { buildLook, deckOptions, type DeckOptions, type Look } from "@/domain/deck/look";
import { paginate } from "@/domain/deck/paginate";
import { dataUses, fillData, type ReadData } from "@/domain/deck/csv";
import { resolveRelative, slideAtLine } from "@/domain/deck/queries";
import { useRepoHost } from "@/stores/repo-host";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";
import { useEditor } from "@/stores/editor";
import { pref, useSession } from "@/stores/session";
import { useDebounced } from "@/hooks/use-debounced";
import { suggestLayouts, useLayoutStore } from "@/stores/layouts";

export interface ActiveDeck {
  key: string;
  repo: string;
  path: string;
  src: string;
  /** Display deck: overflowing slides split into parts (1a, 1b …). */
  deck: Deck;
  /** Deck exactly as authored — use for source edits addressed by slide index. */
  source: Deck;
  options: DeckOptions;
  look: Look;
  /** Slide under the editor caret. */
  current: number;
}

/** Reads another file of the repository, for `<<<` imports. */
export const readFrom = (repo: string) => (p: string) => useWorkspace.getState().files[`${repo}::${p.replace(/^\.?\//, "")}`];

/** Data files at hand for the slides. `missing`: looked for, but not there. */
const readData = (repo: string, missing?: ReadonlySet<string>): ReadData => (candidates) => {
  const { files } = useWorkspace.getState();
  const path = candidates.find((p) => files[`${repo}::${p}`] != null);
  return path ? files[`${repo}::${path}`] : !useRepoHost.getState().loadData || missing?.has(`${repo}::${candidates[0]}`) ? null : undefined;
};

/** Parse a deck, or a changed version of it, with the files it reads. */
export const parseWithFiles = (engine: SlideEngine, text: string, repo: string, path: string, missing?: ReadonlySet<string>) =>
  fillData(engine.parse(text, readFrom(repo)), path, readData(repo, missing));

const NONE: ReadonlySet<string> = new Set();

/** The data files of a deck and of the slides it takes from others (`<!-- src: -->`). */
function usesOf(src: string, repo: string, path: string) {
  const { files } = useWorkspace.getState();
  const others = [...src.matchAll(/<!--[^>]*?\bsrc:\s*([^\s;>]+)/g)].map((m) => resolveRelative(path, m[1]));
  return [[src, path], ...others.map((p) => [files[fileKey(repo, p)] ?? "", p])].flatMap(([text, own]) => dataUses(text, own));
}

/** Loads the files a deck's charts are made from. Gives those that aren't there. */
function useDataFiles(src: string, repo: string, path: string): ReadonlySet<string> {
  const load = useRepoHost((s) => s.loadData);
  const paths = useWorkspace((s) => s.paths[repo]);
  const wanted = JSON.stringify([...new Set(usesOf(src, repo, path).map((u) => u.candidates.join("\n")))]);
  const have = useWorkspace((s) => (JSON.parse(wanted) as string[]).map((w) => (w.split("\n").some((p) => s.files[fileKey(repo, p)] != null) ? 1 : 0)).join(""));
  const [missing, setMissing] = useState(NONE);
  useEffect(() => {
    if (!load || !have.includes("0")) return;
    let alive = true;
    (JSON.parse(wanted) as string[]).forEach(async (w, i) => {
      if (have[i] === "1") return;
      const candidates = w.split("\n");
      const found = await load(repo, candidates);
      const key = fileKey(repo, candidates[0]);
      if (alive) setMissing((was) => (was.has(key) === !found ? was : new Set(found ? [...was].filter((k) => k !== key) : [...was, key])));
    });
    return () => void (alive = false);
    // Looked for again when the repository's list of files changes.
  }, [load, wanted, have, repo, paths]);
  return missing;
}

const Ctx = createContext<ActiveDeck | null>(null);

/**
 * Parses the active file once per change (in Wasm) and shares the result.
 * `useDeferredValue` keeps typing responsive: the preview re-renders at lower
 * priority than keystrokes on very large decks.
 */
export function DeckProvider({ children }: { children: ReactNode }) {
  const engine = useEngine();
  const key = useWorkspace((s) => s.activeKey);
  const live = useSession((s) => pref(s.prefs, "live", true));
  // Live: re-parse every keystroke at low priority. Off: wait for a typing pause (large decks).
  const raw = useWorkspace((s) => s.files[s.activeKey] ?? "");
  const src = useDebounced(useDeferredValue(raw), live ? 0 : 600);
  // Behind the same delay as the text, so the slide in view is never looked up in an older deck.
  const curLine = useDeferredValue(useEditor((s) => s.curLine));
  const { repo, path } = splitKey(key);
  const missing = useDataFiles(src, repo, path);
  const uses = useMemo(() => usesOf(src, repo, path), [src, repo, path]);
  // The contents, so that a chart follows its file.
  const data = useWorkspace(useShallow((s) => uses.map((u) => u.candidates.map((p) => s.files[fileKey(repo, p)]).find((t) => t != null))));

  const parsed = useMemo(() => {
    // Other files are read at parse time (imports), so edits elsewhere never force a re-parse here.
    const files = useWorkspace.getState().files;
    const deck = engine.parse(src, readFrom(repo));
    // `<!-- src: ./other.md -->` pulls another file's slides in place.
    deck.slides = deck.slides.flatMap((sl) => {
      const rel = sl.dir.src;
      if (!rel) return [sl];
      const text = files[`${repo}::${resolveRelative(path, rel)}`];
      if (text == null) {
        deck.problems.push({ line: sl.startLine, sev: "error", msg: `src: file not found ${rel}` });
        return [sl];
      }
      return engine.parse(text).slides.map((x) => ({ ...x, startLine: sl.startLine, titleLine: sl.startLine, imported: rel }));
    });
    // Flag `custom:` layouts nobody registered (they render as a regular slide), with a suggestion.
    const layouts = useLayoutStore.getState().layouts;
    for (const sl of deck.slides) {
      const id = sl.layout.startsWith("custom:") ? sl.layout.slice(7) : "";
      if (!id || layouts[id]) continue;
      const near = suggestLayouts(id, layouts);
      deck.problems.push({
        line: sl.startLine,
        sev: "warn",
        msg: `Unknown layout custom:${id}${near.length ? ` — did you mean ${near.map((n) => `custom:${n}`).join(", ")}?` : ""}`,
      });
    }
    const filled = fillData(deck, path, readData(repo, missing));
    const options = deckOptions(deck.meta);
    return { deck: paginate(filled, options), source: filled, options, look: buildLook(options) };
    // `data` is read from the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, src, repo, path, missing, data]);

  const value = useMemo<ActiveDeck>(
    () => ({ key, repo, path, src, ...parsed, current: slideAtLine(parsed.deck, curLine) }),
    [key, repo, path, src, parsed, curLine],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDeck(): ActiveDeck {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDeck must be used inside <DeckProvider>");
  return v;
}
