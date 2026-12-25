"use client";

import { useLayoutEffect, useRef, type ClipboardEvent, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { hexA } from "@/domain/deck/look";
import { spotKey } from "@/domain/source/spots";
import { addRow } from "@/domain/source/rows";
import { rowLines } from "@/domain/source/spots";
import type { EditableProps } from "@/components/slide/editable";
import { RichText } from "@/components/slide/rich-text";
import { useInline, type Caret } from "@/stores/inline";
import { useWorkspace } from "@/stores/workspace";
import { cellsIn } from "@/lib/clipboard-table";
import { pasteOnText } from "../paste-table";
import { neighbour, openSoon, openText, startTyping, stopTyping, takeCaret, type } from "./typing";

function setCaret(el: HTMLElement, caret: Caret) {
  const sel = getSelection();
  const text = el.firstChild;
  if (!sel) return;
  if (caret === "all") return sel.selectAllChildren(el);
  let at = typeof caret === "number" ? caret : (el.textContent?.length ?? 0);
  if (typeof caret === "object") {
    const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
    const p = doc.caretPositionFromPoint?.(caret.x, caret.y);
    const r = p ? null : doc.caretRangeFromPoint?.(caret.x, caret.y);
    const [node, offset] = p ? [p.offsetNode, p.offset] : [r?.startContainer, r?.startOffset ?? 0];
    if (node && node === text) at = offset;
  }
  sel.collapse(text ?? el, text ? Math.min(at, text.textContent!.length) : 0);
}

const caretIn = (el: HTMLElement) => {
  const sel = getSelection();
  if (!sel?.rangeCount || !el.contains(sel.focusNode)) return el.textContent?.length ?? 0;
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(sel.focusNode!, sel.focusOffset);
  return r.toString().length;
};

/** Put marks around the selected text, or take them away again. */
export function format(mark: string) {
  const sel = getSelection();
  if (!sel?.rangeCount) return;
  const text = sel.toString();
  const marked = text.startsWith(mark) && text.endsWith(mark) && text.length > 2 * mark.length;
  document.execCommand("insertText", false, marked ? text.slice(mark.length, -mark.length) : `${mark}${text}${mark}`);
  if (!text) for (let i = 0; i < mark.length; i++) sel.modify("move", "backward", "character");
}

/** The text as it is written (`**bold**`), typed over where it stands. */
function Field({ at, look }: EditableProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = spotKey(at);
  useLayoutEffect(() => {
    const el = ref.current;
    const t = useInline.getState().typing;
    if (!el || !t) return;
    // Browsers without the plain-text kind.
    if (!el.isContentEditable) el.setAttribute("contenteditable", "true");
    el.textContent = t.value;
    el.focus({ preventScroll: true });
    setCaret(el, t.caret);
  }, []);

  const go = (el: HTMLElement, by: 1 | -1) => {
    const next = neighbour(el, by);
    // The last cell of a table: another row, as in every other editor.
    if (!next?.closest("[data-block]")?.isSameNode(el.closest("[data-block]")) && by > 0 && at.type === "table") return another();
    if (next) openText(next, "all");
    else stopTyping();
  };
  const another = () => {
    stopTyping();
    const row = at.row ?? 0;
    // An emptied item is gone by now, and nothing more is wanted.
    const L = (useWorkspace.getState().files[useWorkspace.getState().activeKey] ?? "").split("\n");
    if (!rowLines(L, at.line, at.type!).length) return;
    useWorkspace.getState().updateSource((src) => addRow(src, { type: at.type!, line: at.line, args: {} }, row));
    openSoon(at.line, row + 1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    // The slide's own keys (next slide, delete …) are letters here.
    e.stopPropagation();
    if (e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    const mod = e.metaKey || e.ctrlKey;
    const wrap = mod && !e.shiftKey ? ({ b: "**", i: "*", e: "`" } as Record<string, string>)[e.key.toLowerCase()] : undefined;
    if (wrap) format(wrap);
    else if (e.key === "Tab") go(el, e.shiftKey ? -1 : 1);
    else if (e.key === "Escape") stopTyping(true);
    else if (e.key === "Enter") {
      if (at.type === "list" && !e.shiftKey && !mod && el.textContent?.trim()) another();
      else stopTyping();
    } else return;
    e.preventDefault();
  };
  const onPaste = (e: ClipboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cells = cellsIn(e.clipboardData);
    if (cells && pasteOnText(cells, at)) return;
    const text = cells?.rows.flat().filter(Boolean).join(" ") ?? e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text.replace(/\s*\n\s*/g, " "));
  };
  const style: CSSProperties = {
    display: "inline-block", minWidth: ".6em", maxWidth: "100%", outline: "none", cursor: "text", userSelect: "text", whiteSpace: "pre-wrap", overflowWrap: "break-word", textTransform: "none",
    borderRadius: ".15em", background: hexA(look.accent, 0.14), boxShadow: `0 0 0 .16em ${hexA(look.accent, 0.14)}`, caretColor: look.accent,
  };
  return (
    <span
      ref={ref}
      role="textbox"
      aria-label="Text on the slide"
      data-spot={key}
      data-typing
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      onInput={(e) => type(e.currentTarget.textContent ?? "", caretIn(e.currentTarget))}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onBlur={() =>
        // Not when it only moved to the next page, or the window lost the focus.
        setTimeout(() => {
          if (useInline.getState().typing?.key === key && document.hasFocus() && !(document.activeElement as HTMLElement | null)?.dataset?.typing) stopTyping();
        })
      }
      onClick={(e) => e.stopPropagation()}
      style={style}
    />
  );
}

/** A text of the slide in the editor: a click opens it where it was clicked. */
export function InlineText(props: EditableProps) {
  const { at, text, look, hint, plain } = props;
  const key = spotKey(at);
  const typing = useInline((s) => s.typing?.key === key);
  // Empty places show what belongs there once their row is chosen.
  const wanted = useInline((s) => !text && !!s.chosen && (at.part === "by" ? s.chosen.line === at.line : at.part === "cell" && s.chosen.line === at.line && (s.chosen.row === undefined || s.chosen.row === at.row)));
  if (typing) return <Field {...props} />;
  if (!text && !wanted) return <span data-spot={key} onClick={(e) => startTyping(at, takeCaret() ?? { x: e.clientX, y: e.clientY })} />;
  const open = (e: MouseEvent) => {
    // The block around it is chosen by the same click.
    startTyping(at, takeCaret() ?? { x: e.clientX, y: e.clientY });
  };
  return (
    <span data-spot={key} onClick={open} style={{ cursor: "text", ...(text ? {} : { opacity: 0.45 }) }}>
      {!text ? hint : plain === undefined ? <RichText text={text} look={look} /> : plain}
    </span>
  );
}
