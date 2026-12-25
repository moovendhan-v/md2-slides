"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import type { Block } from "@/engine/types";
import type { TransformTarget } from "@/domain/deck/constants";
import { slideFocusLine } from "@/domain/deck/queries";
import { duplicateBlock, insertAtOffset, removeBlock, setFenceArg, setImageArg, setImageSrc, setRowIcon, setVariant, toggleCheck } from "@/domain/source/blocks";
import { setDirective, setLayout, setLayoutImage } from "@/domain/source/directives";
import { removeMeta, writeMeta } from "@/domain/source/frontmatter";
import { appendSlides, deleteSlide, duplicateSlide, formatSource, insertAtLine, insertSlideAfter, splitAtHeadings } from "@/domain/source/slides";
import { authored, canSeparate, movePage, separatePages } from "@/domain/source/pages";
import { transformBlock } from "@/domain/source/transform";
import { paginate } from "@/domain/deck/paginate";
import { useEngine } from "@/engine/provider";
import { parseWithFiles, useDeck } from "@/app-shell/deck-context";
import { useEditor } from "@/stores/editor";
import { usePresent } from "@/stores/present";
import { useUi } from "@/stores/ui";
import { splitKey, useWorkspace } from "@/stores/workspace";
import { storeImage } from "./use-add-images";

const OWN: Record<string, string[]> = { mode: ["bgColor", "textColor"], theme: ["bgColor", "textColor"], font: ["headingFont", "bodyFont"] };

/**
 * Every edit the UI can make to the active deck. Each action is a pure source
 * transform from `src/domain/source` applied to the workspace store, so the
 * toolbar, palette, preview and customizer all share one implementation.
 */
export function useDeckActions() {
  const active = useDeck();
  const engine = useEngine();
  return useMemo(() => {
    const ws = () => useWorkspace.getState();
    const src = () => ws().files[ws().activeKey] ?? "";
    const apply = (next: string) => ws().setSource(next);
    /** Apply an edit that is easy to regret, and offer to take it back. */
    const applyWithUndo = (next: string, message: string, position?: "top-center") => {
      const key = ws().activeKey;
      const before = src();
      apply(next);
      toast(message, {
        duration: 8000,
        position,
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
    /** Lay a changed text out as pages, to see whether they still fit. */
    const show = (text: string) => paginate(parseWithFiles(engine, text, active.repo, active.path), active.options);
    const focus = (line: number) => setTimeout(() => editor().jumpTo(line), 30);

    return {
      setOption: (key: string, value: string | number | boolean) =>
        // A theme or font picked now replaces the deck's own colours or fonts, which would hide it.
        apply(writeMeta((OWN[key] ?? []).reduce(removeMeta, src()), key, String(value))),
      setDirective: (key: string, value: string | null, index?: number) => {
        const i = index ?? active.current;
        const sl = slideAt(i);
        if (!sl) return;
        // How a slide comes in is up to each page; everything else goes for the whole of a long slide.
        if (key !== "transition" || (sl.parts ?? 1) < 2 || !canSeparate(src(), active.deck, i)) return apply(setDirective(src(), sl, key, value));
        if ((sl.dir[key] || null) === (value || null)) return;
        const apart = separatePages(authored(src(), active.deck), active.deck, i, show);
        applyWithUndo(setDirective(apart.src, { ...sl, startLine: apart.lines[i] }, key, value), "Now separate slides, so each can have its own transition", "top-center");
        editor().set({ curLine: apart.lines[i] });
      },
      setLayout: (layout: string) => {
        const sl = slideAt();
        if (sl) apply(setLayout(src(), sl, layout));
      },
      setLayoutImage: (url: string) => {
        const sl = slideAt();
        if (sl) apply(setLayoutImage(src(), sl, url));
      },
      /** Store a chosen image and return how to refer to it, or null when it can't be used. */
      uploadAsset: async (file: File, mode: "repo" | "base64" = "repo"): Promise<string | null> => {
        try {
          const { ref, key } = await storeImage(file, mode === "base64");
          toast.success(key ? `Saved to ${splitKey(key).path}. Commit to send it to GitHub.` : ref.startsWith("data:") ? "Image embedded in the deck" : "Image added");
          return ref;
        } catch (e) {
          toast.error((e as Error).message);
          return null;
        }
      },
      resetSlide: () => {
        const sl = slideAt();
        if (!sl) return;
        let s = src();
        for (const k of ["bg", "color", "titleColor", "accent", "align", "titleSize", "pad", "gap", "cols", "transition", "animate", "zoom"]) s = setDirective(s, sl, k, null);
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
      /** Move a page to the place of another. A page of a long slide becomes a slide. `jump`: also go to it in the text. */
      moveSlide: (from: number, to: number, jump = true): boolean => {
        const moved = movePage(src(), active.deck, from, to, show);
        if (!moved) return false;
        applyWithUndo(moved.src, `Slide ${from + 1} moved to ${to + 1}${moved.separated ? ". The pages are now separate slides" : ""}`);
        // Together with the new text, so the slide in view stays the same one.
        editor().set({ curLine: moved.line });
        if (jump) focus(moved.line);
        return true;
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
      toggleCheck: (shown: Block, row: number) => {
        const from = active.deck.slides.find((s) => s.groups.some((g) => g.includes(shown)))?.imported;
        if (from) toast(`This slide comes from ${from}. Tick it there.`);
        else apply(toggleCheck(src(), shown, row));
      },
      pickBlock: (chunk: Block) => {
        const b = chunk.source ?? chunk;
        editor().set({ pick: b.mermaid || b.arch ? null : b });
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
  }, [active, engine]);
}

export type DeckActions = ReturnType<typeof useDeckActions>;
