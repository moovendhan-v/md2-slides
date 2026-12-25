"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { applyKit } from "@/domain/brand/kit";
import { relativeRef } from "@/domain/deck/assets";
import { useBrandKit } from "@/features/brand/use-brand-kit";
import { useFileActions } from "@/hooks/use-file-actions";
import { freePath } from "@/lib/image-file";
import { useUi } from "@/stores/ui";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";
import { isShowable, pictureKey, type OpenedPresentation, type PictureOf } from "./open-presentation";

export const slug = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60) || "presentation";

/** Turns an opened presentation into a deck of the repository, with its pictures. */
export function useImportDeck(repo: string) {
  const { openFile } = useFileActions();
  const kit = useBrandKit(repo);
  return useCallback(
    async (from: OpenedPresentation, options: { name: string; colors: boolean; hidden: boolean }) => {
      const base = slug(options.name);
      // First without pictures, to know which ones are used.
      const used = new Map<string, PictureOf>();
      from.write({ ...options, image: (it) => (used.set(pictureKey(it), it), "") });
      const refs = new Map<string, string>();
      const made: string[] = [];
      const byContent = new Map<string, string>();
      for (const [key, it] of used) {
        const image = isShowable(it) ? await from.picture(it) : null;
        if (!image) continue;
        const ws = useWorkspace.getState();
        let path = byContent.get(image.dataUrl);
        if (!path) {
          const stem = it.media.split("/").pop()!.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-");
          path = freePath(`assets/${base}/${stem}`, image.ext, (p) => ws.files[fileKey(repo, p)] != null || !!ws.paths[repo]?.includes(p));
          ws.putFile(fileKey(repo, path), image.dataUrl);
          made.push(fileKey(repo, path));
          byContent.set(image.dataUrl, path);
        }
        refs.set(key, relativeRef("decks/new.md", path));
      }
      const out = from.write({ ...options, image: (it) => refs.get(pictureKey(it)) ?? null });
      // The brand kit's colours, unless the presentation's own were asked for.
      const md = kit?.auto && !options.colors ? applyKit(out.md, kit, "decks/new.md") : out.md;
      const deck = useWorkspace.getState().createFile(repo, `decks/${base}`, md);
      await openFile(deck);
      toast.success(`Imported ${out.slides.length} ${out.slides.length === 1 ? "slide" : "slides"} to ${splitKey(deck).path}`, {
        duration: 10000,
        description: "Commit to send the deck to GitHub.",
        action: {
          label: "Undo",
          onClick: () => {
            const now = useWorkspace.getState();
            if (now.files[deck] !== md) return void toast("Can't undo: the deck has changed since");
            now.discard([deck, ...made]);
            useUi.getState().setView("repo", repo);
          },
        },
      });
    },
    [repo, kit, openFile],
  );
}
