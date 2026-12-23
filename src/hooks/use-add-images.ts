"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { relativeRef } from "@/domain/deck/assets";
import { frontMatterEnd } from "@/domain/source/frontmatter";
import { insertAtLine } from "@/domain/source/slides";
import { addImageToSlide, imageSize } from "@/domain/source/directives";
import { assetName, freePath, pixelSize, readImageFile, shrink } from "@/lib/image-file";
import { useRepoHost } from "@/stores/repo-host";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";

/** Where new images go: under the caret's line, or on a slide (by its index in the shown deck). */
export type ImageTarget = { line: number } | { slide: number };

/**
 * Store an image for the open deck and return how the deck refers to it: a file in the repository's
 * assets folder (to be committed), or the image itself where there is no repository (the React package).
 */
export async function storeImage(file: File, embed = false): Promise<{ ref: string; key: string | null }> {
  const image = await shrink(await readImageFile(file));
  const ws = useWorkspace.getState();
  const { repo, path: deck } = splitKey(ws.activeKey);
  if (embed || !useRepoHost.getState().host || !repo) return { ref: image.dataUrl, key: null };
  const files = useWorkspace.getState();
  const taken = (p: string) => {
    const known = files.files[fileKey(repo, p)];
    // The same picture again can use the same file.
    return known != null ? known !== image.dataUrl : !!files.paths[repo]?.includes(p);
  };
  const path = freePath(`assets/${assetName(file, new Date())}`, image.ext, taken);
  const key = fileKey(repo, path);
  const isNew = files.files[key] == null;
  if (isNew) ws.putFile(key, image.dataUrl);
  return { ref: relativeRef(deck, path), key: isNew ? key : null };
}

/** Add pasted or dropped image files to the open deck. */
export function useAddImages() {
  const active = useDeck();
  return useCallback(
    async (files: File[], where: ImageTarget) => {
      const deckKey = useWorkspace.getState().activeKey;
      if (!deckKey || !files.length) return;
      // A deck opens with the caret in its settings, where an image would break them.
      const settings = frontMatterEnd((useWorkspace.getState().files[deckKey] ?? "").split("\n"));
      const target = "line" in where && where.line <= settings && active.deck.slides.length ? { slide: 0 } : where;
      const sl = "slide" in target ? active.deck.slides[target.slide] : undefined;
      if (sl?.imported) return void toast.error(`This slide comes from ${sl.imported}. Open that file to change it.`);
      const columns = sl?.groups.filter((g) => g.length).length || 1;
      const added: { ref: string; key: string | null; size: string }[] = [];
      for (const f of files) {
        try {
          const [stored, px] = await Promise.all([storeImage(f), pixelSize(f)]);
          added.push({ ...stored, size: imageSize(px.width, px.height, columns) });
        } catch (e) {
          toast.error((e as Error).message);
        }
      }
      const ws = useWorkspace.getState();
      if (!added.length || ws.activeKey !== deckKey) return;
      const before = ws.files[deckKey] ?? "";
      let next = before;
      if ("line" in target) next = insertAtLine(before, target.line, added.map((a) => `![](${a.ref})${a.size}`).join("\n")).src;
      else next = addImageToSlide(before, active.source, sl?.sourceIndex ?? target.slide, added);
      ws.setSource(next);
      const created = added.flatMap((a) => (a.key ? [a.key] : []));
      toast.success(created.length ? `Saved to ${created.map((k) => splitKey(k).path).join(", ")}` : added.length === 1 ? "Image added" : `${added.length} images added`, {
        duration: 8000,
        description: created.length ? "Commit to send it to GitHub with the deck." : undefined,
        action: {
          label: "Undo",
          onClick: () => {
            const now = useWorkspace.getState();
            if (now.files[deckKey] !== next) return toast("Can't undo: the deck has changed since");
            useWorkspace.setState({ files: { ...now.files, [deckKey]: before } });
            now.discard(created);
          },
        },
      });
    },
    [active],
  );
}
