"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { slideFocusLine, slideLabel } from "@/domain/deck/queries";
import { addComment, editComment, removeComment, removeResolved, replyTo, resolveThread, commentName, type Comment } from "@/domain/source/comments";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useComments } from "@/stores/comments";
import { useEditor } from "@/stores/editor";
import { useRepoHost } from "@/stores/repo-host";
import { useUi } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { useThreads, type PlacedThread } from "./use-threads";

const COLORS = ["bg-blue-600", "bg-emerald-600", "bg-amber-600", "bg-rose-600", "bg-violet-600", "bg-cyan-600"];
const colorOf = (name: string) => COLORS[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const SMALL = "grid size-7 shrink-0 place-items-center rounded-md text-base text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

const source = () => {
  const s = useWorkspace.getState();
  return s.files[s.activeKey] ?? "";
};
const change = (fn: (src: string) => string) => {
  const [before, key] = [source(), useWorkspace.getState().activeKey];
  const next = fn(before);
  if (next === before) return null;
  useWorkspace.getState().setSource(next);
  return () => {
    // The whole deck is put back, so it must not run over what was typed since.
    if (useWorkspace.getState().activeKey === key && source() === next) useWorkspace.getState().setSource(before);
    else toast("Can't undo: the deck has changed since");
  };
};
const withUndo = (message: string, fn: (src: string) => string) => {
  const undo = change(fn);
  if (undo) toast(message, { duration: 8000, action: { label: "Undo", onClick: undo } });
};

/** A text box that grows with its text. ⌘/Ctrl+Enter sends, Escape leaves it. */
function Write({ label, send, start = "", focus, onSend, onCancel, children }: { label: string; send: string; start?: string; focus?: unknown; onSend: (text: string) => void; onCancel?: () => void; children?: ReactNode }) {
  const [text, setText] = useState(start);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focus === undefined) return;
    const el = box.current;
    // Whatever was clicked to get here may still be closing.
    const t = setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }, 30);
    return () => clearTimeout(t);
  }, [focus]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 200)}px`;
  }, [text]);
  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
    else if (e.key === "Escape") {
      box.current?.blur();
      onCancel?.();
    } else return;
    e.preventDefault();
    // Elsewhere these keys present the deck and close things.
    e.nativeEvent.stopPropagation();
  };
  return (
    <div className="flex flex-col gap-2" onKeyDown={onKeyDown}>
      <textarea ref={box} rows={start ? 1 : 2} value={text} onChange={(e) => setText(e.target.value)} aria-label={label} placeholder={label} className="w-full resize-none rounded-md border border-border bg-card px-2.5 py-2 text-[13px] leading-5 outline-none placeholder:text-muted-foreground focus:border-ring" />
      {(text.trim() || onCancel) && (
        <div className="flex items-center gap-1.5">
          {children}
          <span className="flex-1" />
          {onCancel && <button type="button" onClick={onCancel} className="h-7 rounded-md px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">Cancel</button>}
          <button type="button" onClick={submit} disabled={!text.trim()} title={`${send} (⌘↵)`} className="h-7 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">{send}</button>
        </div>
      )}
    </div>
  );
}

function Said({ c, own, children }: { c: Comment; own: boolean; children?: ReactNode }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex gap-2.5">
      <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white uppercase", colorOf(c.author))}>{c.author[0]}</span>
      <div className="min-w-0 flex-1">
        <div className="flex h-6 items-center gap-1.5 text-xs">
          <span className="truncate font-medium text-foreground">{c.author}</span>
          {c.at && !Number.isNaN(Date.parse(c.at)) && <span className="shrink-0 text-muted-foreground" title={new Date(c.at).toLocaleString()}>{timeAgo(c.at)}</span>}
          <span className="flex-1" />
          {children}
          {own && (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Edit or delete" className={SMALL}><Icon name="dots-three" /></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-36" onCloseAutoFocus={(e) => e.preventDefault()}>
                <DropdownMenuItem onClick={() => setEditing(true)}><Icon name="pencil-simple" /> Edit</DropdownMenuItem>
                <DropdownMenuItem onClick={() => withUndo("Comment deleted", (s) => removeComment(s, c))} className="text-red-400 focus:text-red-400"><Icon name="trash" /> Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {editing ? (
          <Write label="Edit the comment" send="Save" start={c.text} focus onCancel={() => setEditing(false)} onSend={(text) => { change((s) => editComment(s, c, text)); setEditing(false); }} />
        ) : (
          <p className="text-[13px] leading-5 break-words whitespace-pre-wrap text-foreground/90">{c.text}</p>
        )}
      </div>
    </div>
  );
}

function ThreadCard({ t, author, active }: { t: PlacedThread; author: string; active: boolean }) {
  const { deck } = useDeck();
  const el = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (active) el.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const show = () => {
    useComments.setState({ active: { line: t.line, raw: t.raw } });
    const sl = deck.slides[t.index];
    // Bring the slide into view, without taking the focus into the Markdown.
    if (sl) useEditor.getState().show(sl.imported ? sl.startLine : (t.target ?? slideFocusLine(sl)));
  };
  const own = (c: Comment) => c.author === author;
  return (
    <li ref={el} onClick={show} className={cn("flex flex-col gap-2.5 rounded-lg border border-border p-3 transition-colors", active ? "border-blue-500/70 bg-accent/40" : "cursor-pointer hover:border-muted-foreground/50", t.done && "opacity-75")}>
      <Said c={t} own={own(t)}>
        <button type="button" aria-label={t.done ? "Open again" : "Resolve"} title={t.done ? "Open again" : "Resolve"} onClick={(e) => { e.stopPropagation(); withUndo(t.done ? "Comment is open again" : "Comment resolved", (s) => resolveThread(s, t, !t.done)); }} className={cn(SMALL, t.done && "text-emerald-500")}>
          <Icon name={t.done ? "arrow-counter-clockwise" : "check"} />
        </button>
      </Said>
      {t.about && <span className="-mt-1 ml-8.5 self-start rounded bg-muted px-1.5 text-[11px] leading-5 text-muted-foreground">On the {t.about}</span>}
      {t.replies.map((r) => <Said key={r.line} c={r} own={own(r)} />)}
      {active && <Write key={t.raw} label="Reply…" send="Reply" onSend={(text) => {
        const reopened = t.done;
        change((s) => replyTo(s, t, { author, text }));
        if (reopened) toast("Comment is open again");
      }} />}
    </li>
  );
}

/** Everything the team said about the deck, slide by slide, and a box to say more. */
export function CommentsPanel({ overlay }: { overlay: boolean }) {
  const { deck, current, key } = useDeck();
  const threads = useThreads();
  const { author, about, active } = useComments();
  const [resolved, setResolved] = useState(false);
  const commits = useRepoHost((s) => !!s.host);
  const unsent = useWorkspace((s) => s.files[key] !== s.orig[key]);
  const close = () => useUi.getState().set({ commentsOpen: false });
  if (!author) return null;
  const open = threads.filter((t) => !t.done);
  const shown = resolved ? threads.filter((t) => t.done) : open;
  const slide = deck.slides[current];
  // A block that was chosen counts while its slide is in view.
  const block = about?.target !== undefined && slide?.startLine === about.slide ? about : null;
  const post = (text: string) =>
    change((src) => {
      let target = block?.target;
      if (target !== undefined && src.split("\n")[target] !== block!.raw) {
        const now = src.split("\n").indexOf(block!.raw ?? "\0");
        target = now < 0 ? undefined : now;
      }
      return addComment(src, { slide: slide.startLine, target }, { author, text });
    });
  const isActive = (t: PlacedThread) => active?.raw === t.raw && active.line === t.line;
  return (
    <aside aria-label="Comments" data-keep-chosen className={cn("ui-from-right flex w-[300px] shrink-0 flex-col border-l border-border bg-background", overlay && "absolute inset-y-0 right-0 z-30 shadow-[0_0_0_9999px_rgba(0,0,0,.5)]")}>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border pr-2 pl-3">
        <span className="text-[13px] font-semibold">Comments</span>
        <button type="button" onClick={close} aria-label="Close comments" className={SMALL}><Icon name="x" /></button>
      </div>
      {slide && (
        <div className="flex shrink-0 flex-col gap-2 border-b border-border p-3">
          <div className="flex min-h-5 items-center gap-1.5 text-xs text-muted-foreground">
            {block ? `On the ${block.what} of slide ${current + 1}` : `On slide ${current + 1}`}
            {block && <button type="button" onClick={() => useComments.setState({ about: null })} className="text-blue-400 hover:underline">Whole slide</button>}
          </div>
          <Write label="Write a comment…" send="Comment" focus={about?.nonce} onSend={(text) => { post(text); useComments.setState({ about: null }); setResolved(false); }} />
        </div>
      )}
      <div className="flex shrink-0 items-center gap-1 px-3 pt-3" role="group" aria-label="Which comments">
        {([["Open", false, open.length], ["Resolved", true, threads.length - open.length]] as const).map(([name, on, n]) => (
          <button key={name} type="button" aria-pressed={resolved === on} onClick={() => setResolved(on)} className={cn("h-7 rounded-md px-2.5 text-xs", resolved === on ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>
            {name} {n > 0 && <span className="tabular-nums opacity-70">{n}</span>}
          </button>
        ))}
        <span className="flex-1" />
        {resolved && shown.length > 0 && <button type="button" onClick={() => withUndo("Resolved comments deleted", removeResolved)} className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">Delete all</button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {!shown.length && <p className="px-3 py-8 text-center text-xs leading-5 text-muted-foreground">{resolved ? "Nothing resolved yet." : "No open comments. Click something on the slide and press Comment, or write one above."}</p>}
        <ul className="flex flex-col gap-2">
          {shown.map((t, i) => {
            const sl = deck.slides[t.index];
            return [
              (i === 0 || shown[i - 1].slide !== t.slide) && <li key={`s${t.line}`} className={cn("truncate pt-2 text-[11px] font-medium first:pt-0", t.index === current ? "text-blue-400" : "text-muted-foreground")}>{sl ? `${t.index + 1} · ${slideLabel(sl, t.index)}` : "Not shown on a slide"}</li>,
              <ThreadCard key={t.line} t={t} author={commentName(author)} active={isActive(t)} />,
            ];
          })}
        </ul>
      </div>
      <p className="shrink-0 border-t border-border px-3 py-2 text-[11px] leading-4 text-muted-foreground">
        {commits && unsent && threads.length > 0 ? (
          <>Your team sees new comments when you <button type="button" onClick={() => useUi.getState().openModal("commit")} className="text-blue-400 hover:underline">commit</button>.</>
        ) : (
          "Saved in the deck file. Share links and exports leave them out."
        )}
      </p>
    </aside>
  );
}
