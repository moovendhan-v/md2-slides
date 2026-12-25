"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { DiagramEditor } from "@/components/editor/diagram-editor";
import { typeInto } from "@/components/editor/use-suggestions";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { diagramMarkdown } from "@/domain/source/diagram-deck";
import { cn } from "@/lib/utils";
import { lineOf } from "@/domain/arch/edit";
import { DiagramCanvas, type Picked } from "./diagram-canvas";
import { readDraft, readLight, writeDraft, writeLight, type Diagram } from "./draft";
import { EXAMPLES, LINES } from "./examples";
import { diagramPng, saveDrawio, savePng, savePptx } from "./export";

/** The diagram with the steps that led to it. Typing makes one step per pause, not one per key. */
function useHistory() {
  const [h, setH] = useState<{ past: Diagram[]; d: Diagram; next: Diagram[]; kind?: string; at: number }>(() => ({ past: [], d: readDraft(), next: [], at: 0 }));
  const change = (d: Diagram, kind?: string) => {
    const at = Date.now();
    setH((was) => {
      if (d.name === was.d.name && d.code === was.d.code) return was;
      const more = kind && kind === was.kind && at - was.at < 800;
      return { past: more ? was.past : [...was.past.slice(-199), was.d], d, next: [], kind, at };
    });
  };
  const undo = () => setH((was) => (was.past.length ? { past: was.past.slice(0, -1), d: was.past.at(-1)!, next: [was.d, ...was.next], at: 0 } : was));
  const redo = () => setH((was) => (was.next.length ? { past: [...was.past, was.d], d: was.next[0], next: was.next.slice(1), at: 0 } : was));
  return { d: h.d, change, undo: h.past.length ? undo : null, redo: h.next.length ? redo : null };
}

/** Draw architecture diagrams by typing, or by hand in the picture. Nothing here needs an account; `onSave` turns one into a deck. */
export function Playground({ onSave }: { onSave: (d: Diagram) => void }) {
  const { d, change, undo, redo } = useHistory();
  const [picked, setPicked] = useState<Picked>(null);
  const marked = useMemo(() => (picked ? lineOf(d.code, picked) : undefined), [d.code, picked]);
  const [light, setLight] = useState(readLight);
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => void writeDraft(d), [d]);
  const empty = !d.code.trim();

  const show = (next: Diagram) => {
    setPicked(null);
    change(next);
  };
  const step = (go: (() => void) | null) => {
    setPicked(null);
    go?.();
  };
  const addLine = (line: string) => {
    const el = stage.current?.querySelector("textarea");
    if (!el) return;
    const end = el.value.replace(/\s+$/, "").length;
    typeInto(el, end, el.value.length, `${end ? "\n" : ""}${line}`);
    el.scrollTop = el.scrollHeight;
  };
  const copy = () =>
    navigator.clipboard.writeText(diagramMarkdown(d.code)).then(
      () => toast("Copied. Paste it into any deck."),
      () => toast.error("This browser didn't allow copying"),
    );
  const picture = () => stage.current!.querySelector<HTMLElement>('[role="img"]')!;
  const run = async (what: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await what();
    } catch (e) {
      toast.error(`Could not export the diagram: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  const copyPicture = async () => {
    // Safari only allows this straight after the click, so the picture is given as a promise.
    await navigator.clipboard.write([new ClipboardItem({ "image/png": diagramPng(picture(), !light) })]);
    toast("Picture copied");
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      // One history for the text and the picture, so the browser's own for the text box steps aside.
      onKeyDownCapture={(e) => {
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
        const key = e.key.toLowerCase();
        if (key !== "z" && key !== "y") return;
        // Other fields keep theirs.
        if (e.target instanceof HTMLInputElement) return;
        e.preventDefault();
        step(key === "y" || e.shiftKey ? redo : undo);
      }}
    >
      <div role="toolbar" aria-label="Diagram" className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
        <Icon name="tree-structure" className="text-lg text-blue-400" />
        <input
          value={d.name}
          onChange={(e) => change({ ...d, name: e.target.value }, "name")}
          aria-label="Name of the diagram"
          placeholder="Untitled diagram"
          maxLength={80}
          className="h-9 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm font-medium outline-none hover:border-border focus:border-ring sm:max-w-72"
        />
        <div className="hidden flex-1 sm:block" />
        {([["Undo", "arrow-counter-clockwise", undo, "Ctrl+Z"], ["Redo", "arrow-clockwise", redo, "Ctrl+Shift+Z"]] as const).map(([name, icon, go, key]) => (
          <Button key={name} variant="ghost" className="size-9 p-0 text-base" aria-label={name} title={`${name} (${key})`} disabled={!go} onClick={() => step(go)}>
            <Icon name={icon} />
          </Button>
        ))}
        <Button
          variant="ghost" className="size-9 p-0 text-base" aria-pressed={light} aria-label="White background" title={light ? "Draw it on dark" : "Draw it on white, for documents"}
          onClick={() => {
            setLight(!light);
            writeLight(!light);
          }}
        >
          <Icon name={light ? "moon" : "sun"} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[13px]" disabled={empty || busy} aria-label="Export" title="Export">
              <Icon name={busy ? "circle-notch" : "export"} className={cn(busy && "animate-spin")} /> <span className="hidden sm:inline">Export</span> <Icon name="caret-down" className="text-xs opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            {(
              [
                ["presentation-chart", "PowerPoint", "Shapes, texts and arrows you can edit", () => void run(() => savePptx(d, !light))],
                ["flow-arrow", "draw.io", "Move things, and the arrows follow", () => void run(() => saveDrawio(d, !light))],
                ["image", "Picture", "A sharp PNG file", () => void run(() => savePng(d, picture(), !light))],
                null,
                ["copy", "Copy picture", "Paste it into a chat or document", () => void run(copyPicture)],
                ["markdown-logo", "Copy Markdown", "Paste it into any deck", () => void copy()],
              ] as const
            ).map((item) =>
              item ? (
                <DropdownMenuItem key={item[1]} aria-label={item[1]} onClick={item[3]} className="items-start gap-2.5 py-2">
                  <Icon name={item[0]} className="mt-0.5 text-base text-blue-400" />
                  <span className="flex flex-col">
                    <span className="text-[13px] font-medium">{item[1]}</span>
                    <span className="text-xs text-muted-foreground">{item[2]}</span>
                  </span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuSeparator key="copy" />
              ),
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button className="h-9 gap-1.5 bg-blue-600 px-3.5 text-[13px] font-semibold text-white hover:bg-blue-500" disabled={empty} onClick={() => onSave(d)}>
          <Icon name="floppy-disk" /> Save as slide
        </Button>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border px-3 py-2 sm:px-4" role="group" aria-label="Examples">
        <span className="shrink-0 pr-1 text-xs text-muted-foreground">Examples</span>
        {EXAMPLES.map((e) => (
          <button
            key={e.name}
            type="button"
            aria-pressed={e.code === d.code}
            onClick={() => show({ name: e.name, code: e.code })}
            className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors", e.code === d.code ? "border-blue-500/60 bg-blue-500/15 text-foreground" : "border-border text-muted-foreground hover:bg-accent hover:text-foreground")}
          >
            <Icon name={e.icon} className="text-sm" /> {e.name}
          </button>
        ))}
        <button type="button" onClick={() => show({ name: "Untitled diagram", code: "" })} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-input px-3 text-xs text-muted-foreground transition-colors hover:text-foreground">
          <Icon name="plus" /> Empty
        </button>
      </div>
      <div ref={stage} className="flex min-h-0 flex-1 bg-[radial-gradient(circle,rgba(255,255,255,.07)_1px,transparent_1px)] bg-[size:22px_22px] [&_textarea]:selection:bg-blue-400/35">
        <DiagramEditor
          dark
          darkPicture={!light}
          value={d.code}
          marked={marked}
          onChange={(code) => {
            setPicked(null);
            change({ ...d, code }, "text");
          }}
          picture={<DiagramCanvas code={d.code} dark={!light} picked={picked} onPick={setPicked} onChange={(code) => change({ ...d, code })} />}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-border px-3 py-2 sm:px-4" role="group" aria-label="Add a line">
        <span className="shrink-0 pr-1 text-xs text-muted-foreground">Add a line</span>
        {LINES.map(([line, what]) => (
          <button key={line} type="button" title={what} aria-label={`${what}: ${line.replace(/\s+/g, " ")}`} onClick={() => addLine(line)} className="h-8 shrink-0 rounded-md border border-border px-2.5 font-mono text-xs whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            {line.replace(/\s+/g, " ")}
          </button>
        ))}
      </div>
    </div>
  );
}
