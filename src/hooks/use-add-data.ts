"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { relativeRef } from "@/domain/deck/assets";
import { chartStyle, csvLine, numberColumns, parseCsv, pickData } from "@/domain/deck/csv";
import { dataBlock } from "@/domain/source/data";
import { insertBlock } from "@/domain/source/slide-text";
import { assetName, freePath } from "@/lib/image-file";
import { readDataFile } from "@/lib/data-file";
import { useEditor } from "@/stores/editor";
import { useRepoHost } from "@/stores/repo-host";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";
import type { ImageTarget } from "./use-add-images";

/** The kind of chart for this data, or a table when there are no numbers in it. */
const styleFor = (rows: string[][]) => (numberColumns(rows).length ? chartStyle(rows.slice(1).map((r) => r[0] ?? "")) : "table");

/** Save a data file beside the deck's others, to be committed with it. `key` is null when the same file was there. */
export function storeData(name: string, text: string): { ref: string; path: string; key: string | null } | null {
  const ws = useWorkspace.getState();
  const { repo, path: deck } = splitKey(ws.activeKey);
  if (!useRepoHost.getState().host || !repo) return null;
  const ext = /\.tsv$/i.test(name) ? "tsv" : "csv";
  const taken = (p: string) => {
    const known = ws.files[fileKey(repo, p)];
    return known != null ? known !== text : !!ws.paths[repo]?.includes(p);
  };
  const path = freePath(`data/${assetName({ name }, new Date())}`, ext, taken);
  const key = fileKey(repo, path);
  const isNew = ws.files[key] == null;
  if (isNew) ws.putFile(key, text);
  return { ref: relativeRef(deck, path), path, key: isNew ? key : null };
}

/** Put dropped CSV files on a slide as charts. Without a repository, their rows are written into the deck. */
export function useAddData() {
  const active = useDeck();
  return useCallback(
    async (files: File[], where: ImageTarget) => {
      const deckKey = useWorkspace.getState().activeKey;
      const sl = "slide" in where ? active.deck.slides[where.slide] : undefined;
      if (sl?.imported) return void toast.error(`This slide comes from ${sl.imported}. Open that file to change it.`);
      for (const file of files) {
        try {
          const text = await readDataFile(file);
          if (useWorkspace.getState().activeKey !== deckKey) return;
          const rows = parseCsv(text);
          if (rows.length < 2) throw new Error(`${file.name} has no rows`);
          const style = styleFor(rows);
          const before = useWorkspace.getState().files[deckKey] ?? "";
          const stored = storeData(file.name, text);
          const md = stored ? dataBlock(stored.ref, style) : [`:::csv style=${style}`, ...pickData(text, { style, columns: [] }).rows.map(csvLine), ":::"].join("\n");
          const line = "line" in where ? where.line : (active.source.slides[sl?.sourceIndex ?? where.slide]?.startLine ?? 0);
          const added = insertBlock(before, line, md, "line" in where ? where.line : undefined);
          useWorkspace.getState().setSource(added.src);
          useEditor.getState().show(added.line);
          toast.success(style === "table" ? "Table added" : "Chart added", {
            duration: 8000,
            description: stored ? `From ${stored.path}. ${stored.key ? "Commit to send both to GitHub. " : ""}Click it to choose columns.` : undefined,
            action: {
              label: "Undo",
              onClick: () => {
                const now = useWorkspace.getState();
                if (now.files[deckKey] !== added.src) return toast("Can't undo: the deck has changed since");
                useWorkspace.setState({ files: { ...now.files, [deckKey]: before } });
                if (stored?.key) now.discard([stored.key]);
              },
            },
          });
        } catch (e) {
          toast.error((e as Error).message);
        }
      }
    },
    [active],
  );
}
