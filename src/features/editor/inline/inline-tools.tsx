"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Block } from "@/engine/types";
import { ACCENTS, VARIANTS } from "@/domain/deck/constants";
import { isQuote, quoteCells, rowCells, rowOptions } from "@/domain/deck/rows";
import { stepPlace } from "@/domain/source/arrange";
import { hasRows } from "@/domain/source/rows";
import { headSpot, titleSpot, writeSpot } from "@/domain/source/spots";
import { startComment } from "@/features/comments/use-threads";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { IconPicker } from "@/components/common/icon-picker";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBlockActions } from "@/hooks/use-block-actions";
import { useDiagramUrl } from "@/hooks/use-diagrams";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { isTyping } from "@/hooks/use-presenter-keys";
import { portalRoot } from "@/lib/portal";
import { cn } from "@/lib/utils";
import { useComments } from "@/stores/comments";
import { useEditor } from "@/stores/editor";
import { useInline } from "@/stores/inline";
import { useUi } from "@/stores/ui";
import { useStudioHost } from "../studio-host";
import { findChosen, rowCount, type Target } from "./chosen";
import { CardHandle, ColumnHandles, Grip, ImageHandle } from "./handles";
import { format } from "./inline-text";
import { SourceBox } from "./source-box";
import { DataTools } from "./data-tools";
import { choose, isRich } from "./typing";
import { findPlaces, usePlace } from "./use-place";

const BTN = "flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-[13px] whitespace-nowrap text-foreground/85 outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35 data-[state=open]:bg-accent";
const NAMES: Partial<Record<string, string>> = { cards: "card", stats: "number", list: "point", flow: "step", timeline: "date", gallery: "image", table: "row" };

/** Blocks in a sentence, where their own name doesn't do. */
const NOUNS: Partial<Record<string, string>> = { para: "text", csv: "chart", stats: "numbers" };

function Tool({ icon, label, onClick, disabled, danger, on, text }: { icon: string; label: string; onClick: () => void; disabled?: boolean; danger?: boolean; on?: boolean; text?: string }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onClick={onClick} className={cn(BTN, danger && "hover:text-red-400", on && "bg-accent text-foreground")}>
      <Icon name={icon} className="text-base" />
      {text}
    </button>
  );
}

const Line = () => <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-border" />;

/** The accent colour of the deck, the usual colours, any other, or none. */
function Colors({ value, accent, onChange, label, none = "No colour" }: { value?: string; accent: string; onChange: (v: string | null) => void; label: string; none?: string }) {
  const [open, setOpen] = useState(false);
  const shown = value === "accent" ? accent : value;
  const pick = (v: string | null) => {
    onChange(v);
    setOpen(false);
  };
  const dot = (v: string, color: string, name: string) => (
    <button key={v} type="button" title={name} aria-label={name} aria-pressed={v === value} onClick={() => pick(v)} className={cn("size-7 rounded-full ring-1 ring-foreground/15 outline-none ring-inset hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring", v === value && "outline-2 outline-offset-2 outline-blue-500")} style={{ background: color }} />
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger title={label} aria-label={label} className={BTN}>
        <span className="size-4 rounded-full ring-1 ring-foreground/25 ring-inset" style={{ background: shown ?? "conic-gradient(#f87171,#facc15,#4ade80,#60a5fa,#a78bfa,#f87171)" }} />
        <Icon name="caret-down" className="text-[9px] text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent className="w-auto gap-3 border-border bg-popover p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="grid grid-cols-5 gap-2">
          {dot("accent", accent, "Accent colour of the deck")}
          {ACCENTS.filter((c) => c !== accent.toLowerCase()).map((c) => dot(c, c, c))}
          <label title="Another colour" className="relative grid size-7 cursor-pointer place-items-center rounded-full text-sm text-muted-foreground ring-1 ring-border focus-within:ring-2 focus-within:ring-ring hover:text-foreground">
            <Icon name="eyedropper" />
            <input type="color" aria-label="Another colour" value={/^#[\da-f]{6}$/i.test(shown ?? "") ? shown : accent} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
          </label>
        </div>
        <button type="button" onClick={() => pick(null)} className="h-7 rounded-md text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
          {none}
        </button>
      </PopoverContent>
    </Popover>
  );
}

const SIZES: [string, string, number, number][] = [["Normal", "square", 1, 1], ["Wide", "arrows-out-line-horizontal", 2, 1], ["Tall", "arrows-out-line-vertical", 1, 2], ["Large", "corners-out", 2, 2]];

function Menu({ icon, label, text, children }: { icon: string; label: string; text?: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger title={label} aria-label={label} className={BTN}>
        <Icon name={icon} className="text-base" />
        {text}
        {text && <Icon name="caret-down" className="text-[9px] text-muted-foreground" />}
      </DropdownMenuTrigger>
      {/* What was added may be open for typing by the time the menu is gone. */}
      <DropdownMenuContent align="start" className="w-52" onCloseAutoFocus={(e) => e.preventDefault()}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const Item = ({ icon, onClick, disabled, danger, children }: { icon: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) => (
  <DropdownMenuItem disabled={disabled} onClick={onClick} className={danger ? "text-red-400 focus:text-red-400" : undefined}>
    <Icon name={icon} /> {children}
  </DropdownMenuItem>
);

/** While a text is open: the marks that go around words. */
function Marks() {
  return (
    <>
      <Tool icon="text-b" label="Bold (⌘B)" onClick={() => format("**")} />
      <Tool icon="text-italic" label="Italic (⌘I)" onClick={() => format("*")} />
      <Tool icon="highlighter" label="Highlight" onClick={() => format("==")} />
      <Tool icon="code" label="Code (⌘E)" onClick={() => format("`")} />
      <Line />
    </>
  );
}

/** Title, kicker and text of the slide. */
function TextTools({ at, part }: { at: Target; part: "title" | "kicker" | "body" }) {
  const { look } = useDeck();
  const { setDirective } = useDeckActions();
  const { change } = useBlockActions();
  const { slide, index } = at;
  const dir = slide.dir;
  // Titles start at the size they have.
  const size = () => {
    if (dir.titleSize) return +dir.titleSize || 4.2;
    const [el, frame] = [document.querySelector('[data-current-slide] [data-part="title"] > div'), document.querySelector("[data-current-slide] [data-slide-frame]")];
    return el && frame ? (parseFloat(getComputedStyle(el).fontSize) / (frame as HTMLElement).offsetWidth) * 100 : 4.2;
  };
  const step = (by: number) => setDirective("titleSize", String(Math.max(2, Math.min(12, Math.round((size() + by) * 5) / 5))), index);
  const align = dir.align || "";
  const NEXT: Record<string, [string, string, string]> = { "": ["center", "text-align-left", "Centre"], left: ["center", "text-align-left", "Centre"], center: ["right", "text-align-center", "Align right"], right: ["left", "text-align-right", "Align left"] };
  const [next, icon, tip] = NEXT[align] ?? NEXT[""];
  return (
    <>
      {part === "title" && (
        <>
          <Tool icon="text-aa" label="Smaller title" text="−" onClick={() => step(-0.4)} />
          <Tool icon="text-aa" label="Larger title" text="+" onClick={() => step(0.4)} />
          <Colors label="Colour of the title" none="As in the theme" accent={look.accent} value={dir.titleColor} onChange={(v) => setDirective("titleColor", v === "accent" ? look.accent : v, index)} />
        </>
      )}
      <Tool icon={icon} label={`${tip} (this slide)`} onClick={() => setDirective("align", next, index)} />
      <Line />
      <CommentTool at={at} />
      <Tool
        icon="trash" label="Delete this text" danger
        onClick={() => {
          change((src) => writeSpot(src, part === "title" ? titleSpot(slide) : headSpot(slide, part), "", true));
          choose(null);
        }}
      />
    </>
  );
}

function CardTools({ at }: { at: Target }) {
  const a = useBlockActions();
  const b = at.block!;
  const row = at.row!;
  const n = rowCount(b);
  const name = NAMES[b.type] ?? "row";
  const text = (b.source ?? b).rows?.[row] ?? "";
  const o = rowOptions(text);
  const face = b.type === "cards" && isQuote(b) ? quoteCells(text).face : rowCells(text)[0];
  const [w, h] = [+(o.w ?? 1) || 1, +(o.h ?? 1) || 1];
  const { look } = useDeck();
  const across = b.type === "list" || b.type === "timeline" ? ["arrow-up", "arrow-down"] : ["arrow-left", "arrow-right"];
  return (
    <>
      {(b.type === "cards" || b.type === "flow") && (
        <IconPicker value={face} onSelect={(icon) => a.setFace(b, row, icon)}>
          <button type="button" title="Icon" aria-label="Icon" className={BTN}>
            <Icon name={face || "smiley"} className="text-base" />
            <Icon name="caret-down" className="text-[9px] text-muted-foreground" />
          </button>
        </IconPicker>
      )}
      {b.type !== "gallery" && b.type !== "timeline" && b.type !== "chart" && <Colors label={`Colour of this ${name}`} accent={look.accent} value={o.color} onChange={(v) => a.setRow(b, row, { color: v })} />}
      {b.type === "cards" && (
        <Menu icon="resize" label="Size of this card">
          {SIZES.map(([label, icon, sw, sh]) => (
            <Item key={label} icon={icon} onClick={() => a.setRow(b, row, { w: sw > 1 ? String(sw) : null, h: sh > 1 ? String(sh) : null })}>
              {label}
              {sw === w && sh === h && <Icon name="check" className="ml-auto" />}
            </Item>
          ))}
        </Menu>
      )}
      <Line />
      <Tool icon={across[0]} label={`Move ${name} back`} disabled={row <= 0} onClick={() => a.moveRow(b, row, row - 1)} />
      <Tool icon={across[1]} label={`Move ${name} on`} disabled={row >= n - 1} onClick={() => a.moveRow(b, row, row + 1)} />
      <Tool icon="copy" label={`Duplicate ${name}`} onClick={() => a.duplicateRow(b, row)} />
      <Tool icon="plus" label={`Add a ${name} after this one`} onClick={() => a.addRow(b, row)} />
      <Tool icon="trash" label={`Delete ${name}`} danger onClick={() => (n > 1 ? a.removeRow(b, row) : a.remove(b))} />
    </>
  );
}

function TableTools({ at }: { at: Target }) {
  const a = useBlockActions();
  const { look } = useDeck();
  const b = at.block!;
  const row = at.row ?? -1;
  const col = at.col ?? 0;
  const rows = (b.source ?? b).tableRows ?? [];
  const cols = b.head?.length ?? 1;
  const cells = rows[row];
  return (
    <>
      <Menu icon="rows" label="Row" text="Row">
        <Item icon="arrow-up" disabled={row < 0} onClick={() => a.addRow(b, row - 1)}>Add above</Item>
        <Item icon="arrow-down" onClick={() => a.addRow(b, row)}>Add below</Item>
        <DropdownMenuSeparator />
        <Item icon="caret-up" disabled={row < 1} onClick={() => a.moveRow(b, row, row - 1)}>Move up</Item>
        <Item icon="caret-down" disabled={row < 0 || row >= rows.length - 1} onClick={() => a.moveRow(b, row, row + 1)}>Move down</Item>
        <Item icon="copy" disabled={row < 0} onClick={() => a.duplicateRow(b, row)}>Duplicate</Item>
        <DropdownMenuSeparator />
        <Item icon="trash" danger disabled={row < 0 || rows.length < 2} onClick={() => a.removeRow(b, row)}>Delete row</Item>
      </Menu>
      <Menu icon="columns" label="Column" text="Column">
        <Item icon="arrow-left" onClick={() => a.addColumn(b, col - 1)}>Add left</Item>
        <Item icon="arrow-right" onClick={() => a.addColumn(b, col)}>Add right</Item>
        <DropdownMenuSeparator />
        <Item icon="caret-left" disabled={col < 1} onClick={() => a.moveColumn(b, col, col - 1)}>Move left</Item>
        <Item icon="caret-right" disabled={col >= cols - 1} onClick={() => a.moveColumn(b, col, col + 1)}>Move right</Item>
        <Item icon="arrows-out-line-horizontal" onClick={() => a.setWidths(b, Object.fromEntries((b.head ?? []).map((_, i) => [i, null])))}>All equally wide</Item>
        <DropdownMenuSeparator />
        <Item icon="trash" danger disabled={cols < 2} onClick={() => a.removeColumn(b, col)}>Delete column</Item>
      </Menu>
      {cells && <Colors label="Colour of this row" accent={look.accent} value={rowOptions(cells[cells.length - 1] ?? "").color} onChange={(v) => a.setRow(b, row, { color: v })} />}
    </>
  );
}

/** Blocks whose texts can't be clicked open on the slide. */
const asText = (b: Block) => !hasRows(b) && !["heading", "para", "callout", "quote", "image"].includes(b.type) || b.type === "chart" || !!b.mermaid || !!b.arch;

/** Say something about what is chosen: the block, or for a title the slide. */
function CommentTool({ at }: { at: Target }) {
  const { src } = useDeck();
  if (!useComments((s) => s.author !== null) || at.slide.imported) return null;
  const b = at.block && (at.block.source ?? at.block);
  const slide = at.slide.startLine;
  return <Tool icon="chat-circle-text" label="Comment" onClick={() => startComment(b ? { slide, target: b.line, raw: src.split("\n")[b.line], what: NOUNS[b.type] ?? b.type } : { slide })} />;
}

/** For a picture made in md2arch: open what it was drawn from. */
function DiagramTool({ src }: { src?: string }) {
  const url = useDiagramUrl(src);
  return url && <Tool icon="tree-structure" text="Edit in md2arch" label="Open the diagram in md2arch, in a new tab" onClick={() => window.open(url, "_blank", "noopener")} />;
}

const MOVES = [["up", "arrow-up", "Move up"], ["down", "arrow-down", "Move down"], ["left", "arrow-left", "Move to the left"], ["right", "arrow-right", "Move to the right"]] as const;

function BlockTools({ at, source }: { at: Target; source: boolean }) {
  const a = useBlockActions();
  const { editSource } = useStudioHost();
  const b = at.block!;
  const whole = b.source ?? b;
  const table = b.type === "table";
  const direct = asText(b);
  const styled = !!VARIANTS[b.type] && !b.mermaid && !b.arch;
  const toggle = () => useInline.setState({ source: !source });
  const rows = hasRows(b) && !b.mermaid && !b.arch;
  return (
    <>
      {table ? <TableTools at={at} /> : rows && at.row !== undefined && at.row >= 0 && b.type !== "chart" ? <CardTools at={at} /> : rows && b.type !== "chart" ? <Tool icon="plus" text={`Add ${NAMES[b.type] ?? "row"}`} label={`Add a ${NAMES[b.type] ?? "row"}`} onClick={() => a.addRow(b, rowCount(b) - 1)} /> : null}
      {b.data && <DataTools block={b} className={BTN} />}
      {direct && <Tool icon="pencil-simple" text="Edit" label="Edit the content" on={source} onClick={toggle} />}
      {b.type === "image" && <Tool icon="image" text="Image" label="Choose, crop and frame the image" onClick={() => useEditor.getState().set({ pick: whole })} />}
      {b.type === "image" && <DiagramTool src={b.src} />}
      {(table || rows || direct) && <Line />}
      {styled && b.type !== "image" && <Tool icon="palette" text="Style" label="Other looks, and turning it into something else" onClick={() => useEditor.getState().set({ pick: whole })} />}
      <CommentTool at={at} />
      <Menu icon="dots-three" label="More for this block">
        {rows && b.type !== "chart" && !table && <Item icon="plus" onClick={() => a.addRow(b, rowCount(b) - 1)}>Add {NAMES[b.type] ?? "row"} at the end</Item>}
        {b.type === "cards" && ["1", "2", "3", "4"].includes(whole.args?.cols ?? "") && <Item icon="columns" onClick={() => a.setCols(b, null)}>Columns by itself</Item>}
        {!direct && <Item icon="pencil-simple" onClick={() => setTimeout(toggle)}>Edit as text here</Item>}
        <Item icon="code" onClick={() => { choose(null); editSource(whole.line); }}>Show in Markdown</Item>
        <DropdownMenuSeparator />
        {MOVES.map(([dir, icon, label]) => {
          const step = stepPlace(at.slide, b, dir);
          return step && <Item key={dir} icon={icon} onClick={() => a.move(b, step.place, step.target)}>{label}</Item>;
        })}
        <DropdownMenuSeparator />
        <Item icon="copy" onClick={() => a.duplicate(b)}>Duplicate {b.type === "para" ? "text" : b.type}</Item>
        <Item icon="trash" danger onClick={() => a.remove(b)}>Delete {b.type === "para" ? "text" : b.type}</Item>
      </Menu>
    </>
  );
}

/**
 * What can be done with the thing chosen on the slide, right beside it: its frame, handles to pull, and a small
 * toolbar. Every change is written to the Markdown and can be undone.
 */
export function InlineTools() {
  const { deck, current } = useDeck();
  const chosen = useInline((s) => s.chosen);
  const source = useInline((s) => s.source);
  const rich = useInline((s) => !!s.typing && isRich(s.typing.spot));
  const typing = useInline((s) => !!s.typing);
  const busy = useUi((s) => !!s.modal);
  const picking = useEditor((s) => !!s.pick);
  const [edges, setEdges] = useState<number[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const placeNow = useRef<(() => void) | null>(null);
  const actions = useBlockActions();
  const at = findChosen(deck, chosen, current);
  const on = !!at && !busy && !picking;

  // A press anywhere else lets go of it.
  useEffect(() => {
    if (!chosen) return;
    const press = (e: PointerEvent) => {
      const el = e.target as Element;
      if (!el.closest?.("[data-inline-tools],[data-block],[data-part],[data-radix-popper-content-wrapper],[role=dialog],[role=menu],[data-keep-chosen]")) choose(null);
    };
    document.addEventListener("pointerdown", press, true);
    return () => document.removeEventListener("pointerdown", press, true);
  }, [chosen]);

  // Keys for what is chosen, while no text is open.
  useEffect(() => {
    if (!on || typing) return;
    const key = (e: KeyboardEvent) => {
      const el = e.target as Element;
      if (isTyping(el) || el.closest?.("[role=dialog],[role=menu],[data-radix-popper-content-wrapper]")) return;
      const t = findChosen(deck, useInline.getState().chosen, current);
      if (e.key === "Escape") choose(null);
      else if ((e.key === "Delete" || e.key === "Backspace") && t?.block) {
        if (t.row !== undefined && t.row >= 0 && rowCount(t.block) > 1) actions.removeRow(t.block, t.row);
        else if (t.row === undefined || t.block.type !== "table") actions.remove(t.block);
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on, typing, deck, current, actions]);

  const place = () => {
    const [b, o, i] = [bar.current, outer.current, inner.current];
    if (!b || !o || !i || !chosen) return;
    const els = findPlaces(chosen.line, chosen.part, at?.row);
    const pane = els?.block.closest("[data-preview-pane]")?.getBoundingClientRect();
    const box = els?.block.getBoundingClientRect();
    const seen = !!box && !!pane && box.width > 0 && box.bottom > pane.top && box.top < pane.bottom;
    for (const el of [b, o, i]) el.style.visibility = seen ? "visible" : "hidden";
    if (!els || !box || !pane || !seen) return;
    const frame = (el: HTMLElement, r: DOMRect, pad: number) => {
      el.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`;
      el.style.width = `${r.width + 2 * pad}px`;
      el.style.height = `${r.height + 2 * pad}px`;
      // Not over the bars around the slides.
      const [top, bottom] = [Math.max(-12, pane.top - r.top + pad), Math.max(-12, r.bottom + pad - pane.bottom)];
      el.style.clipPath = `inset(${top}px -20px ${bottom}px -20px)`;
    };
    frame(o, box, 5);
    const r = els.row?.getBoundingClientRect();
    i.style.display = r ? "block" : "none";
    if (r) frame(i, r, 1);
    // Above it, or below when there is no room. A table keeps its tools above the whole table.
    const near = r && at?.block?.type !== "table" ? r : box;
    const [w, h] = [b.offsetWidth, b.offsetHeight];
    const gap = 12;
    const above = near.top - h - gap;
    const below = near.bottom + gap;
    // Beside the slide it covers nothing of it, and always stands in the same place.
    const whole = els.block.closest("[data-current-slide]")!.getBoundingClientRect();
    const y = whole.top - h - gap >= pane.top ? whole.top - h - gap : whole.bottom + gap + h <= pane.bottom ? whole.bottom + gap : above >= pane.top + 4 ? above : below + h <= innerHeight - 8 ? below : Math.max(pane.top + 4, Math.min(innerHeight - h - 8, above));
    const x = Math.max(8, Math.min(innerWidth - w - 8, near.left + near.width / 2 - w / 2));
    b.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (at?.block?.type === "table") {
      const heads = [...els.block.querySelectorAll<HTMLElement>('[data-row="-1"] [data-col]')].map((c) => Math.round(c.getBoundingClientRect().right - box.left + 5));
      if (heads.join() !== edges.join()) setEdges(heads);
    }
  };
  usePlace(on, place, placeNow);

  if (!on || !at || !chosen) return null;
  const b = at.block;
  const sizable = b?.type === "cards" && at.row !== undefined && at.row >= 0;
  return createPortal(
    <div data-inline-tools className="pointer-events-none fixed inset-0 z-30">
      <div ref={outer} className={cn("absolute top-0 left-0 rounded-md", b && at.row !== undefined ? "outline-1 outline-blue-500/50 outline-dashed" : "outline-2 outline-blue-500/80")}>
        {b && <Grip at={at} />}
        {b?.type === "table" && <ColumnHandles at={at} edges={edges} />}
        {b?.type === "image" && <ImageHandle at={at} />}
      </div>
      <div ref={inner} className="absolute top-0 left-0 rounded-md outline-2 outline-blue-500">
        {sizable && <CardHandle key={at.row} at={at} />}
      </div>
      <div
        ref={bar}
        role="toolbar"
        aria-label="Edit on the slide"
        // The text being typed keeps the focus.
        onMouseDown={(e) => !(e.target as Element).closest("textarea,input") && e.preventDefault()}
        className={cn("pointer-events-auto absolute top-0 left-0 flex max-w-[calc(100vw-16px)] flex-col rounded-xl border border-border bg-popover text-popover-foreground shadow-xl shadow-black/30", source && "w-[min(560px,calc(100vw-16px))]")}
      >
        <div className="flex flex-wrap items-center gap-0.5 p-1">
          {rich && <Marks />}
          {b ? <BlockTools at={at} source={source} /> : <TextTools at={at} part={chosen.part!} />}
        </div>
        {source && b && (
          <div className="flex flex-col gap-2 border-t border-border p-2">
            <SourceBox key={chosen.line} block={b.source ?? b} onDone={() => useInline.setState({ source: false })} />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              The slide changes as you type
              <button type="button" onClick={() => useInline.setState({ source: false })} className="h-7 rounded-md bg-primary px-2.5 font-medium text-primary-foreground hover:bg-primary/90">
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    portalRoot() ?? document.body,
  );
}

