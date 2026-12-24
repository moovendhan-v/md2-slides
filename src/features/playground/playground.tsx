"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { DiagramEditor } from "@/components/editor/diagram-editor";
import { typeInto } from "@/components/editor/use-suggestions";
import { Button } from "@/components/ui/button";
import { diagramMarkdown } from "@/domain/source/diagram-deck";
import { cn } from "@/lib/utils";
import { readDraft, writeDraft, type Diagram } from "./draft";
import { EXAMPLES, LINES } from "./examples";
import { downloadPng } from "./png";

/** Draw architecture diagrams by typing. Nothing here needs an account; `onSave` turns one into a deck. */
export function Playground({ onSave }: { onSave: (d: Diagram) => void }) {
  const [d, setD] = useState(readDraft);
  const [busy, setBusy] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => void writeDraft(d), [d]);
  const empty = !d.code.trim();

  const show = (next: Diagram) => {
    const before = d;
    setD(next);
    // An example nobody changed is not worth keeping.
    if (before.code.trim() && before.code !== next.code && !EXAMPLES.some((e) => e.code === before.code)) toast("Your diagram was replaced", { duration: 8000, action: { label: "Undo", onClick: () => setD(before) } });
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
  const png = async () => {
    const picture = stage.current?.querySelector<HTMLElement>('[role="img"]');
    if (!picture) return;
    setBusy(true);
    try {
      await downloadPng(picture, d.name);
    } catch (e) {
      toast.error(`Could not make the picture: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="toolbar" aria-label="Diagram" className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
        <Icon name="tree-structure" className="text-lg text-blue-400" />
        <input
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
          aria-label="Name of the diagram"
          placeholder="Untitled diagram"
          maxLength={80}
          className="h-9 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm font-medium outline-none hover:border-border focus:border-ring sm:max-w-72"
        />
        <div className="hidden flex-1 sm:block" />
        <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[13px]" disabled={empty} onClick={() => void copy()} aria-label="Copy Markdown" title="Copy as Markdown, for a deck">
          <Icon name="copy" /> <span className="hidden md:inline">Copy Markdown</span>
        </Button>
        <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[13px]" disabled={empty || busy} onClick={() => void png()} aria-label="Download picture" title="Download as a PNG picture">
          <Icon name={busy ? "circle-notch" : "download-simple"} className={cn(busy && "animate-spin")} /> <span className="hidden md:inline">Picture</span>
        </Button>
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
        <DiagramEditor dark value={d.code} onChange={(code) => setD((was) => ({ ...was, code }))} />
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
