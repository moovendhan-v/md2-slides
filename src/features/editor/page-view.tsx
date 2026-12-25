"use client";

import { Fragment, useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { parseOutline, type Segment } from "@/domain/source/outline";
import { headText, pageParts, setHead } from "@/domain/source/page";
import { insertBlock } from "@/domain/source/slide-text";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { FileTree } from "@/components/shell/file-tree";
import { SlideView } from "@/components/slide/slide-view";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { useOutlineActions } from "@/hooks/use-outline-actions";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { useActiveSource, useWorkspace } from "@/stores/workspace";
import { CodeArea } from "./code-area";
import { NotesBox } from "./notes-box";
import { useStudioHost } from "./studio-host";
import { useEditRenderOpts } from "./use-edit-render-opts";
import { useHeld, type Lines } from "./use-lines";
import { applyView } from "./views";

const LABELS: Partial<Record<Segment["kind"], string>> = { directive: "Slide settings", comment: "Comment", code: "Code", table: "Table", image: "Image", columns: "Next column", list: "List", quote: "Quote", callout: "Callout" };
/** Written as running text; everything else as code. */
const PROSE = ["para", "heading", "list", "quote", "callout"];

const slideName = (segments: Segment[]) => {
  const s = segments.find((x) => x.kind === "heading") ?? segments.find((x) => x.kind === "para" || x.kind === "list");
  return s?.lines[0].replace(/^\s*(#{1,6}|[-*+]|\d+[.)])\s+/, "").replace(/[*`=~]{1,2}/g, "").trim() || "Untitled";
};

/** On the left: the slides by name, or the decks of the repository. */
function SidePanel({ index }: { index: number }) {
  const [tab, setTab] = useState<"outline" | "files">("outline");
  const src = useActiveSource();
  const { ownActions } = useStudioHost();
  const openModal = useUi((s) => s.openModal);
  const slides = parseOutline(src).slides;
  const now = useRef<HTMLButtonElement>(null);
  useEffect(() => void now.current?.scrollIntoView({ block: "nearest" }), [index]);
  return (
    <aside aria-label="Outline and files" className="flex w-60 shrink-0 flex-col border-r border-border">
      {ownActions && (
        <div role="tablist" aria-label="Side panel" className="flex h-11 shrink-0 gap-4 border-b border-border px-4 text-[13px]">
          {(["outline", "files"] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("-mb-px border-b-2 capitalize outline-none focus-visible:text-foreground", tab === id ? "border-blue-500 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {id}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {tab === "files" ? (
          <FileTree />
        ) : (
          <>
            {slides.map((s, i) => (
              <button
                key={i} ref={i === index ? now : undefined} type="button" aria-current={i === index || undefined}
                onClick={() => useEditor.getState().set({ curLine: s.line })}
                className={cn("flex min-h-9 w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring", i === index ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
              >
                <span className={cn("text-xs tabular-nums", i === index && "text-blue-400")}>{String(i + 1).padStart(2, "0")}</span>
                <span className="truncate">{slideName(s.segments)}</span>
              </button>
            ))}
            <button type="button" onClick={() => openModal("newSlide")} className="mt-1 flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground">
              <Icon name="plus" className="w-4" /> Add slide
            </button>
          </>
        )}
      </div>
    </aside>
  );
}

/** One line that is really the title or the kicker. */
function Head({ part, line, text, className, placeholder }: { part: "title" | "kicker"; line: number; text: string; className: string; placeholder: string }) {
  // Spaces at the end are typed on the way to the next word, but not written.
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <textarea
      rows={1} aria-label={part === "title" ? "Title" : "Kicker"} placeholder={placeholder} spellCheck
      value={typed ?? text}
      onFocus={() => setTyped(text)}
      onBlur={() => setTyped(null)}
      onChange={(e) => {
        setTyped(e.target.value);
        useWorkspace.getState().updateSource((s) => setHead(s, line, part, e.target.value));
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        const all = [...e.currentTarget.closest("[data-page]")!.querySelectorAll("textarea")];
        all[all.indexOf(e.currentTarget) + 1]?.focus();
      }}
      className={cn("w-full resize-none bg-transparent outline-none [field-sizing:content] placeholder:text-muted-foreground/40", className)}
    />
  );
}

function CellButton({ icon, label, onClick, disabled }: { icon: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick} className="grid size-7 place-items-center rounded-md text-sm text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30">
      <Icon name={icon} />
    </button>
  );
}

interface Cell {
  key: string;
  /** Not written yet: the empty box at the end. */
  blank?: boolean;
  at: Lines;
  seg?: Segment;
  /** Its place among the parts of the slide. */
  k?: number;
}

/** The slide in view as a page: type its title and texts, write its components, and see it below. */
export function PageView({ preview }: { preview: boolean }) {
  const src = useActiveSource();
  const { curLine, set } = useEditor();
  const width = useUi((s) => s.width);
  const { deck, look } = useDeck();
  const actions = useDeckActions();
  const outline = useOutlineActions();
  const lines = useHeld<string>();
  const opts = useEditRenderOpts();
  const p = pageParts(src, curLine);
  const { slide, index, rest } = p;
  const [heldProse, setHeldProse] = useState(true);
  const page = useRef<HTMLDivElement>(null);
  const base = slide.line;
  useEffect(() => void page.current?.scrollTo({ top: 0 }), [index]);

  // The box being typed in keeps its lines and its key; the others are read around it.
  const held = lines.held && lines.held.start >= base && lines.held.start <= base + slide.lines.length ? lines.held : null;
  const cells: Cell[] = [];
  const cellOf = (s: Segment, key: string): Cell => ({ key: held?.key === key ? `${key}'` : key, at: { start: base + s.start, count: s.end - s.start + 1 }, seg: s, k: slide.segments.indexOf(s) });
  if (!held) rest.forEach((s, i) => cells.push(cellOf(s, `${index}.${i}`)));
  else {
    const before = rest.filter((s) => base + s.end < held.start);
    const after = rest.filter((s) => base + s.start >= held.start + held.count);
    before.forEach((s, i) => cells.push(cellOf(s, `${index}.${i}`)));
    cells.push({ key: held.key, at: held, seg: rest.find((s) => base + s.start >= held.start && base + s.start < held.start + held.count) });
    after.forEach((s, i) => cells.push(cellOf(s, `${index}.${before.length + 1 + i}`)));
  }
  const NEW = `${index}.new`;
  if (held?.key !== NEW) cells.push({ key: NEW, blank: true, at: { start: base + slide.lines.length, count: 0 } });

  const blur = (e: FocusEvent) => {
    // On to another box of the page: that one takes over, without the page being read anew in between.
    if ((e.relatedTarget as Element | null)?.closest?.("[data-cell]")) return;
    lines.release();
  };
  const insertAt = (after: number | undefined, at: { x: number; y: number }) => set({ insertOpen: true, insertInto: { line: base, after }, insertAt: at });
  const add = (after: number | undefined) => (
    <div className="group/add relative -my-1 flex h-4 items-center">
      <button
        type="button" aria-label="Insert here" title="Insert a block here"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          insertAt(after, { x: r.left, y: r.bottom + 4 });
        }}
        className="absolute -left-8 grid size-6 place-items-center rounded-md text-muted-foreground opacity-0 outline-none group-hover/add:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:opacity-100"
      >
        <Icon name="plus" />
      </button>
      <span className="h-px w-full bg-blue-500/60 opacity-0 transition-opacity group-hover/add:opacity-100" />
    </div>
  );

  const cell = (c: Cell): ReactNode => {
    const text = c.blank ? "" : src.split("\n").slice(c.at.start, c.at.start + c.at.count).join("\n");
    const kind = c.seg?.kind ?? "para";
    // A box doesn't turn into another kind under the caret, only once it is left.
    const prose = c.key === held?.key ? heldProse : PROSE.includes(kind) && !/^\s*(```|:::)/m.test(text);
    const label = LABELS[kind] ?? (kind === "fence" ? c.seg!.label.replace(/^:::/, "") : kind === "heading" ? "Heading" : "Text");
    const start = (v: string) => {
      if (!v.trim()) return;
      const r = insertBlock(src, base, v);
      useWorkspace.getState().setSource(r.src);
      set({ curLine: r.line });
      setHeldProse(true);
      lines.hold(NEW, { start: r.line, count: v.trim().split("\n").length });
    };
    const focus = () => {
      if (c.blank) return lines.release();
      setHeldProse(prose);
      lines.hold(c.key, c.at);
    };
    const common = { value: text, onChange: (v: string) => (c.blank ? start(v) : lines.write(c.key, c.at, v)), onFocus: focus, onBlur: blur };
    const quiet = kind === "directive" || kind === "comment";
    return (
      <div data-cell className="group/cell relative">
        <div className="absolute -top-3.5 right-2 z-10 flex rounded-lg border border-border bg-popover opacity-0 shadow-sm transition-opacity group-focus-within/cell:opacity-100 group-hover/cell:opacity-100">
          {c.k !== undefined && (
            <>
              <CellButton icon="caret-up" label={`Move ${label.toLowerCase()} up`} disabled={c.at.start === cells[0].at.start} onClick={() => outline.moveSegment(index, c.k!, index, c.k! - 1)} />
              <CellButton icon="caret-down" label={`Move ${label.toLowerCase()} down`} disabled={c.k === slide.segments.indexOf(rest[rest.length - 1])} onClick={() => outline.moveSegment(index, c.k!, index, c.k! + 2)} />
              <CellButton icon="trash" label={`Delete ${label.toLowerCase()}`} onClick={() => outline.removeSegment(index, c.k!)} />
            </>
          )}
        </div>
        {prose ? (
          <textarea
            rows={1} aria-label={c.blank ? "New text" : label} spellCheck
            placeholder={c.blank ? "Write something, or press / for cards, tables, charts…" : undefined}
            onKeyDown={(e) => {
              if (e.key !== "/" || text) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              insertAt(undefined, { x: r.left, y: r.bottom + 4 });
            }}
            data-takes-table
            value={text}
            onChange={(e) => common.onChange(e.target.value)}
            onFocus={common.onFocus}
            onBlur={blur}
            onSelect={(e) => !c.blank && lines.caret(c.at, e.currentTarget.value.slice(0, e.currentTarget.selectionStart).split("\n").length - 1)}
            className={cn("-mx-3 block w-[calc(100%+1.5rem)] resize-none rounded-lg bg-transparent px-3 py-1.5 leading-7 outline-none [field-sizing:content] placeholder:text-muted-foreground/50 hover:bg-muted/50 focus:bg-muted/50", kind === "heading" ? "text-lg font-semibold" : "text-[15px] text-foreground/85")}
          />
        ) : (
          <div className={cn("overflow-hidden rounded-xl border border-border bg-muted/40 focus-within:border-blue-500/70", quiet && "opacity-60 focus-within:opacity-100 hover:opacity-100")}>
            <CodeArea {...common} label={`${label} (Markdown)`} onLine={(l) => lines.caret(c.at, l)} />
          </div>
        )}
      </div>
    );
  };

  const shown = deck.slides.map((s, i) => [s, i] as const).filter(([s]) => s.startLine >= base && s.startLine <= base + slide.lines.length);
  const go = (i: number) => set({ curLine: parseOutline(src).slides[i].line });
  return (
    <div className="flex min-h-0 flex-1 bg-background">
      {preview && width >= 1000 && <SidePanel index={index} />}
      <div ref={page} data-page data-preview-pane={preview || undefined} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[860px] flex-col gap-4 px-6 pt-10 pb-16 sm:px-12">
          <div className="flex flex-col gap-2">
            <Head key={`k${index}`} part="kicker" line={base} text={headText(p.kicker)} placeholder="Kicker" className="text-sm font-medium text-blue-400" />
            <Head key={`t${index}`} part="title" line={base} text={headText(p.title)} placeholder="Title of the slide" className="text-4xl leading-tight font-bold tracking-tight" />
          </div>
          {cells.map((c) => (
            <Fragment key={c.key}>
              {cell(c)}
              {!c.blank && add(c.at.start)}
            </Fragment>
          ))}
          {preview && (
            <section aria-label="Live preview" className="mt-2 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Icon name="eye" className="text-base" /> Live preview
                <span className="hidden text-xs text-muted-foreground/70 sm:inline">Click anything on it to change it</span>
                <button type="button" aria-label="Open on the canvas" title="Open on the canvas" onClick={() => applyView("canvas")} className="ml-auto grid size-8 place-items-center rounded-md text-base ring-1 ring-border ring-inset hover:bg-accent hover:text-foreground">
                  <Icon name="corners-out" />
                </button>
              </div>
              {shown.map(([s, i]) => (
                <div key={i} data-current-slide className="rounded-lg shadow-xl ring-1 shadow-black/30 ring-border">
                  <SlideView slide={s} index={i} total={deck.slides.length} look={look} opts={opts} />
                </div>
              ))}
            </section>
          )}
          <section aria-label="Notes" className="flex flex-col gap-1 border-t border-border pt-4">
            <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Icon name="note" className="text-base" /> Speaker notes
            </span>
            <NotesBox line={base} className="py-1" />
          </section>
          <div className="flex justify-between gap-2 text-[13px]">
            <button type="button" disabled={!index} onClick={() => go(index - 1)} className="flex h-9 items-center gap-1.5 rounded-md px-3 text-muted-foreground hover:bg-accent hover:text-foreground disabled:invisible">
              <Icon name="caret-left" /> Slide {index}
            </button>
            {index < p.count - 1 ? (
              <button type="button" onClick={() => go(index + 1)} className="flex h-9 items-center gap-1.5 rounded-md px-3 text-muted-foreground hover:bg-accent hover:text-foreground">
                Slide {index + 2} <Icon name="caret-right" />
              </button>
            ) : (
              <button type="button" onClick={() => actions.insertSlide("# New slide")} className="flex h-9 items-center gap-1.5 rounded-md px-3 text-muted-foreground hover:bg-accent hover:text-foreground">
                <Icon name="plus" /> New slide
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
