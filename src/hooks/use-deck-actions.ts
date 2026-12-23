"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import type { Block } from "@/engine/types";
import type { TransformTarget } from "@/domain/deck/constants";
import { slideFocusLine } from "@/domain/deck/queries";
import { duplicateBlock, insertAtOffset, removeBlock, setFenceArg, setImageArg, setImageSrc, setRowIcon, setVariant } from "@/domain/source/blocks";
import { setDirective, setLayout, setLayoutImage } from "@/domain/source/directives";
import { removeMeta, writeMeta } from "@/domain/source/frontmatter";
import { appendSlides, deleteSlide, duplicateSlide, formatSource, insertAtLine, insertSlideAfter, splitAtHeadings } from "@/domain/source/slides";
import { transformBlock } from "@/domain/source/transform";
import { useDeck } from "@/app-shell/deck-context";
import { useEditor } from "@/stores/editor";
import { usePresent } from "@/stores/present";
import { useUi } from "@/stores/ui";
import { fileKey, useWorkspace } from "@/stores/workspace";

const OWN: Record<string, string[]> = { mode: ["bgColor", "textColor"], theme: ["bgColor", "textColor"], font: ["headingFont", "bodyFont"] };

/**
 * Every edit the UI can make to the active deck. Each action is a pure source
 * transform from `src/domain/source` applied to the workspace store, so the
 * toolbar, palette, preview and customizer all share one implementation.
 */
export function useDeckActions() {
  const active = useDeck();
  return useMemo(() => {
    const ws = () => useWorkspace.getState();
    const src = () => ws().files[ws().activeKey] ?? "";
    const apply = (next: string) => ws().setSource(next);
    /** Apply an edit that is easy to regret, and offer to take it back. */
    const applyWithUndo = (next: string, message: string) => {
      const key = ws().activeKey;
      const before = src();
      apply(next);
      toast(message, {
        duration: 8000,
        action: {
          label: "Undo",
          onClick: () => {
            // Undo restores the whole deck, so it must not run over anything typed since.
            if (ws().activeKey === key && src() === next) apply(before);
            else toast("Can't undo: the deck has changed since");
          },
        },
      });
    };
    const editor = useEditor.getState;
    const slideAt = (i?: number) => active.deck.slides[i ?? active.current];
    /** Display index (parts included) → authored slide index. */
    const srcIndex = (i: number) => active.deck.slides[i]?.sourceIndex ?? i;
    const focus = (line: number) => setTimeout(() => editor().jumpTo(line), 30);

    return {
      setOption: (key: string, value: string | number | boolean) =>
        // A theme or font picked now replaces the deck's own colours or fonts, which would hide it.
        apply(writeMeta((OWN[key] ?? []).reduce(removeMeta, src()), key, String(value))),
      setDirective: (key: string, value: string | null, index?: number) => {
        const sl = slideAt(index);
        if (sl) apply(setDirective(src(), sl, key, value));
      },
      setLayout: (layout: string) => {
        const sl = slideAt();
        if (sl) apply(setLayout(src(), sl, layout));
      },
      setLayoutImage: (url: string) => {
        const sl = slideAt();
        if (sl) apply(setLayoutImage(src(), sl, url));
      },
      uploadAsset: async (file: File, mode: "repo" | "base64" = "repo"): Promise<string> => {
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            const repo = active.repo || ws().repos[0]?.id || "";
            if (mode === "repo" && repo) {
              const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").toLowerCase();
              const assetPath = `assets/${cleanName}`;
              const key = fileKey(repo, assetPath);
              const currentPaths = ws().paths[repo] ?? [];
              useWorkspace.setState({
                files: { ...ws().files, [key]: dataUrl },
                paths: { ...ws().paths, [repo]: currentPaths.includes(assetPath) ? currentPaths : [...currentPaths, assetPath] },
              });
              toast.success(`Saved to ${assetPath} — ready to commit to GitHub`);
              resolve(assetPath);
            } else {
              toast.success("Image embedded into deck");
              resolve(dataUrl);
            }
          };
          reader.readAsDataURL(file);
        });
      },
      resetSlide: () => {
        const sl = slideAt();
        if (!sl) return;
        let s = src();
        for (const k of ["bg", "color", "titleColor", "accent", "align", "titleSize", "pad", "transition", "animate", "zoom"]) s = setDirective(s, sl, k, null);
        apply(s);
      },
      duplicateSlide: (i: number) => {
        const k = srcIndex(i);
        apply(duplicateSlide(src(), active.source, k));
        toast(`Slide ${i + 1} duplicated`);
      },
      deleteSlide: (i: number) => {
        const k = srcIndex(i);
        const next = deleteSlide(src(), active.source, k);
        if (next === src()) return;
        const parts = active.deck.slides[i]?.parts ?? 1;
        applyWithUndo(next, parts > 1 ? `Deleted, with all ${parts} parts` : `Slide ${i + 1} deleted`);
      },
      /** Can the long slide shown at `i` become one slide per section? */
      canSplit: (i: number) => splitAtHeadings(src(), active.source, srcIndex(i)) !== src(),
      splitSlide: (i: number) => {
        const next = splitAtHeadings(src(), active.source, srcIndex(i));
        if (next !== src()) applyWithUndo(next, "Split into one slide per section");
      },
      insertSlide: (md: string) => {
        const r = insertSlideAfter(src(), active.source, srcIndex(active.current), md);
        apply(r.src);
        useUi.getState().closeModal();
        focus(r.focus);
      },
      insertAtCursor: (md: string) => {
        const r = insertAtLine(src(), editor().curLine, md);
        apply(r.src);
        editor().set({ insertOpen: false });
        useUi.getState().closeModal();
        focus(r.focus);
      },
      appendSlides: (md: string) => apply(appendSlides(src(), md)),
      format: () => {
        apply(formatSource(src()));
        toast("Formatted · trailing space and blank lines cleaned");
      },
      jumpToSlide: (i: number) => {
        const sl = active.deck.slides[i];
        if (sl) editor().jumpTo(slideFocusLine(sl));
      },
      pickBlock: (chunk: Block) => {
        const b = chunk.source ?? chunk;
        editor().set({ pick: b.mermaid ? null : b });
        editor().jumpTo(b.line);
      },
      setVariant: (b: Block, v: string) => {
        apply(setVariant(src(), b, v));
        editor().set({ pick: null });
        toast(`${b.type === "callout" ? "Callout" : b.type} → ${v}`);
      },
      setFenceArg: (b: Block, key: string, v: string) => {
        apply(setFenceArg(src(), b.line, key, v));
        editor().set({ pick: { ...b, args: { ...b.args, [key]: v } } });
      },
      setRowIcon: (b: Block, row: number, icon: string) => {
        const target = b.source ?? b;
        apply(setRowIcon(src(), target, row, icon));
        const rows = target.rows?.map((r, k) => (k !== row ? r : r.includes("|") ? r.replace(/^[^|]*/, `${icon} `) : `${icon} | ${r}`));
        if (editor().pick) editor().set({ pick: { ...target, rows } });
      },
      /** Insert inline text (e.g. `:rocket:`) at the editor caret. */
      insertInline: (text: string) => {
        const at = editor().caret;
        apply(insertAtOffset(src(), at, text));
        editor().set({ caret: at + text.length });
        toast(`Inserted ${text}`);
      },
      setImageArg: (line: number, key: string, v: string) => apply(setImageArg(src(), line, key, v)),
      setImageSrc: (line: number, url: string) => apply(setImageSrc(src(), line, url)),
      transformBlock: (b: Block, to: TransformTarget) => {
        apply(transformBlock(src(), b, to));
        editor().set({ pick: null });
        toast(`Transformed ${b.type} → ${to}`);
      },
      duplicateBlock: (b: Block) => {
        apply(duplicateBlock(src(), b));
        editor().set({ pick: null });
        toast("Block duplicated");
      },
      removeBlock: (b: Block) => {
        editor().set({ pick: null });
        applyWithUndo(removeBlock(src(), b), "Block deleted");
      },
      present: (from?: number, overview = false) => {
        useUi.getState().closeModal();
        if (!active.deck.slides.length) return toast("Open a deck with at least one slide to present");
        usePresent.getState().start(from ?? active.current, overview);
      },
    };
  }, [active]);
}

export type DeckActions = ReturnType<typeof useDeckActions>;
