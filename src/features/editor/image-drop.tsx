"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { useAddImages, type ImageTarget } from "@/hooks/use-add-images";
import { useAddData } from "@/hooks/use-add-data";
import { dataFilesIn } from "@/lib/data-file";
import { imagesIn } from "@/lib/image-file";
import { useEditor } from "@/stores/editor";
import { isPresentation, startImport } from "@/stores/import";
import { useRepoHost } from "@/stores/repo-host";
import { usePasteTable } from "./paste-table";

const isSource = (el: Element | null) => !!el?.closest("[data-m2s-source]");

/** Marks an element as slide `i`, so images dropped on it land on that slide. */
export const slideDrop = (i: number) => ({ "data-slide-drop": i });

interface Hover {
  target: ImageTarget;
  box: DOMRect;
}

/** What is under the pointer: a slide, a line of the Markdown, or else the slide being edited. */
function hoverAt(el: Element, y: number, root: HTMLElement, current: number): Hover {
  const slide = el.closest<HTMLElement>("[data-slide-drop]");
  if (slide) return { target: { slide: +slide.dataset.slideDrop! }, box: slide.getBoundingClientRect() };
  if (isSource(el)) {
    const numbers = [...root.querySelectorAll<HTMLElement>("[data-n]")];
    const row = numbers.find((n) => y < n.getBoundingClientRect().bottom) ?? numbers.at(-1);
    const box = el.getBoundingClientRect();
    if (row) return { target: { line: +row.dataset.n! - 1 }, box: new DOMRect(box.x, Math.max(box.y, row.getBoundingClientRect().bottom - 1), box.width, 2) };
  }
  const shown = root.querySelector(`[data-slide-drop="${current}"]`) ?? root;
  return { target: { slide: current }, box: shown.getBoundingClientRect() };
}

/** Paste or drop images and .csv files, or paste cells of a spreadsheet, anywhere in the studio: onto a slide, or into the Markdown. */
export function ImageDrop({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const { current, deck } = useDeck();
  const add = useAddImages();
  const addData = useAddData();
  const pasteTable = usePasteTable();
  const hasSlides = deck.slides.length > 0;

  useEffect(() => {
    let clickedInside = false;
    const onPointer = (e: PointerEvent) => (clickedInside = !!root.current?.contains(e.target as Node));
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as Element | null;
      const files = imagesIn(e.clipboardData);
      if (e.defaultPrevented || !root.current || !el) return;
      const source = isSource(el);
      // Pasting with nothing focused reaches the page's body. In someone else's page, only take it after a click in the studio.
      const nowhere = el === document.body && (!!useRepoHost.getState().host || clickedInside) && !document.querySelector("[role=dialog]");
      if (!nowhere && !root.current.contains(el)) return;
      // Before the images: Excel adds a picture of the cells.
      if (pasteTable(e, el)) return;
      const data = dataFilesIn(e.clipboardData);
      if (!files.length && !data.length) return;
      if (!source && el.closest("input, textarea, [contenteditable=true]")) return;
      // Spreadsheets and word processors add a picture of copied text; in the Markdown the text is wanted.
      if (!data.length && source && e.clipboardData?.getData("text/plain").trim()) return;
      e.preventDefault();
      const target = source || !hasSlides ? { line: useEditor.getState().curLine } : { slide: current };
      if (data.length) void addData(data, target);
      else void add(files, target);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("paste", onPaste);
    };
  }, [add, addData, pasteTable, current, hasSlides]);

  const at = (e: React.DragEvent) => hoverAt(e.target as Element, e.clientY, root.current!, current);
  const carriesFiles = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
  return (
    <div
      ref={root}
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => {
        if (!carriesFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setHover(at(e));
      }}
      onDragLeave={(e) => !root.current?.contains(e.relatedTarget as Node | null) && setHover(null)}
      onDrop={(e) => {
        if (!carriesFiles(e)) return;
        // Also for other files: the browser would leave the page to open them.
        e.preventDefault();
        const { target } = at(e);
        setHover(null);
        const files = imagesIn(e.dataTransfer);
        const data = dataFilesIn(e.dataTransfer);
        if (data.length) void addData(data, target);
        if (files.length) void add(files, target);
        else if (!data.length) {
          const deck = useRepoHost.getState().host && [...e.dataTransfer.files].find(isPresentation);
          if (deck) startImport(deck);
          else toast.error("Only images and .csv files can be dropped here");
        }
      }}
    >
      {children}
      {hover && (
        <div className="pointer-events-none fixed z-50 rounded-lg border-2 border-blue-500 bg-blue-500/15" style={{ left: hover.box.x, top: hover.box.y, width: hover.box.width, height: hover.box.height }}>
          <span className="absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white shadow-lg">
            <Icon name="image" /> {"slide" in hover.target ? `Add to slide ${hover.target.slide + 1}` : `Insert below line ${hover.target.line + 1}`}
          </span>
        </div>
      )}
    </div>
  );
}
