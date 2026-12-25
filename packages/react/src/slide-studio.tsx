"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { DeckProvider, useDeck } from "@/app-shell/deck-context";
import { ServicesProvider } from "@/app-shell/services";
import { SlideView } from "@/components/slide/slide-view";
import { Icon } from "@/components/common/icon";
import { AppToaster } from "@/components/shell/app-toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { stripComments } from "@/domain/source/comments";
import { encodeShare } from "@/domain/share/codec";
import { EngineProvider } from "@/engine/provider";
import { EditorView } from "@/features/editor/editor-view";
import { NewSlideDialog } from "@/features/editor/new-slide-dialog";
import { StudioHostProvider, showSource, type EditMode } from "@/features/editor/studio-host";
import { Presenter } from "@/features/present/presenter";
import { EditorPresenter } from "@/features/present/editor-presenter";
import { PrintRoot } from "@/features/present/print-root";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { usePresenterKeys } from "@/hooks/use-presenter-keys";
import { cn } from "@/lib/utils";
import { setPortalRoot } from "@/lib/portal";
import { useEditor } from "@/stores/editor";
import { usePresent } from "@/stores/present";
import { useUi } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { ExportDialog } from "./export-dialog";
import type { EditMode as PublicEditMode, ExportFormat, SlideStudioHandle, SlideStudioProps, StudioTheme } from "./public-types";
import { useChrome, type Chrome } from "./theme";

/** The studio edits one deck; this is its key in md2slides' workspace store. */
const DECK_KEY = "embed::deck.md";
const DEFAULT_SHARE_BASE = "https://md2slides.cybertechmind.com";

// The editor's edit modes are the public ones.
const _modes: PublicEditMode extends EditMode ? (EditMode extends PublicEditMode ? true : never) : never = true;
void _modes;

export type { EditMode, ExportFormat, SlideStudioHandle, SlideStudioProps, StudioTheme };

let mounted = 0;

/** Keeps md2slides' store and the host's value in step, both ways. */
function useDeckBridge(value: string, onChange: ((next: string) => void) | undefined, readOnly: boolean) {
  const latest = useRef(value);
  const change = useRef(onChange);
  change.current = onChange;

  // Before the first render, so the studio never shows an empty deck.
  useState(() => {
    latest.current = value;
    useWorkspace.setState({ files: { [DECK_KEY]: value }, orig: { [DECK_KEY]: value }, activeKey: DECK_KEY });
    useEditor.getState().set({ curLine: 0, caret: 0, pick: null, jump: null, insertOpen: false, syntaxOpen: false });
    useUi.getState().set({ view: "editor", modal: null, pane: "editor", printing: false });
    return null;
  });

  useLayoutEffect(() => {
    if (useWorkspace.getState().files[DECK_KEY] === value) return;
    latest.current = value;
    useWorkspace.setState((s) => ({ files: { ...s.files, [DECK_KEY]: value } }));
  }, [value]);

  useEffect(
    () =>
      useWorkspace.subscribe((s, prev) => {
        const next = s.files[DECK_KEY];
        if (next === undefined || next === prev.files[DECK_KEY] || next === latest.current) return;
        if (readOnly || !change.current) {
          // Nobody takes the edit: put the host's text back.
          useWorkspace.setState((st) => ({ files: { ...st.files, [DECK_KEY]: latest.current } }));
          return;
        }
        latest.current = next;
        change.current(next);
      }),
    [readOnly],
  );
}

/** md2slides' layout switches to one pane when narrow: size it to the space it is given, not the window. */
function useWidth(ref: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const width = el.clientWidth;
      if (width) useUi.getState().set({ width, customOpen: useUi.getState().customOpen && width >= 1180 });
    };
    apply();
    const observer = new ResizeObserver(() => useUi.getState().set({ width: el.clientWidth }));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
}

/** Keys md2slides' app shell handles: the presenter's, ⌘/Ctrl+Enter to present, Esc to close pickers. */
function useStudioKeys() {
  const { deck, current } = useDeck();
  usePresenterKeys();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (deck.slides.length) usePresent.getState().start(current);
      } else if (e.key === "Escape" && !useUi.getState().modal) {
        useEditor.getState().set({ pick: null, insertOpen: false, syntaxOpen: false, transitionPick: null });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deck, current]);
}

/** Print the deck, one slide per page (also how PDF export works). */
function usePrint() {
  const printing = useUi((s) => s.printing);
  useEffect(() => {
    if (!printing) return;
    const done = () => useUi.getState().set({ printing: false });
    window.addEventListener("afterprint", done, { once: true });
    // Let the print root mount and its images load first.
    const timer = setTimeout(() => window.print(), 400);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);
  return printing;
}

/** Dialogs, menus and tooltips render in a themed container of their own, not loose in <body>. */
function usePortal({ dark, host }: Chrome) {
  const [el] = useState(() => {
    if (typeof document === "undefined") return undefined;
    const div = document.createElement("div");
    div.className = "m2s-root m2s-portal";
    setPortalRoot(div);
    return div;
  });
  useLayoutEffect(() => {
    if (!el) return;
    document.body.appendChild(el);
    setPortalRoot(el);
    return () => {
      el.remove();
      setPortalRoot(undefined);
    };
  }, [el]);
  useLayoutEffect(() => {
    el?.classList.toggle("m2s-dark", dark);
    el?.classList.toggle("m2s-host", host);
  }, [el, dark, host]);
}

function fileName(title: string, ext: string) {
  return `${title.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "deck"}.${ext}`;
}

async function buildShareLink(md: string, name: string, base: string) {
  const encoded = await encodeShare({ v: 1, md: stripComments(md), path: fileName(name, "md"), name, created: Date.now(), opts: { notes: true, download: true, present: false } });
  return `${base.replace(/\/+$/, "")}/v#${encoded}`;
}

/** Viewers: every slide, with Present. */
function ReadOnlySlides() {
  const { deck, look } = useDeck();
  const actions = useDeckActions();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3">
        <span className="font-mono text-xs text-muted-foreground">{deck.slides.length} slides · view only</span>
        <div className="flex-1" />
        <button type="button" onClick={() => actions.present(0)} className="flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-[13px] font-semibold text-white hover:bg-blue-500">
          <Icon name="play" /> Present
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
          {deck.slides.map((slide, i) => (
            <SlideView key={i} slide={slide} index={i} total={deck.slides.length} look={look} />
          ))}
        </div>
      </div>
    </div>
  );
}

type StudioProps = Omit<SlideStudioProps, "value" | "onChange"> & { root: RefObject<HTMLDivElement | null> };

function Studio({ readOnly, editMode: controlled, defaultEditMode = "markdown", onEditModeChange, title, onShare, shareBaseUrl = DEFAULT_SHARE_BASE, exportFormats = ["pdf", "markdown", "md2slides"], onExport, onReady, root, ref }: StudioProps) {
  const { deck } = useDeck();
  const [own, setOwn] = useState<EditMode>(defaultEditMode);
  const editMode = controlled ?? own;
  const [exportOpen, setExportOpen] = useState(false);
  const presenting = usePresent((s) => s.active);
  const printing = usePrint();
  const modal = useUi((s) => s.modal);
  useWidth(root);
  useStudioKeys();
  useEffect(() => () => usePresent.getState().stop(), []);

  const name = title || deck.meta.title || "Deck";
  const source = () => useWorkspace.getState().files[DECK_KEY] ?? "";
  const shareLink = () => buildShareLink(source(), name, shareBaseUrl);

  const handle: SlideStudioHandle = { present: (from = 0) => usePresent.getState().start(from), shareLink };
  useImperativeHandle(ref, () => handle);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current?.(handle);
    // Once, when the studio first renders (the engine has loaded by then).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Share and Export in md2slides' toolbar open the host's share and the package's export.
  useEffect(() => {
    if (modal === "share") {
      useUi.getState().closeModal();
      void shareLink()
        .then(async (link) => {
          if (onShare) onShare(link);
          else {
            await navigator.clipboard.writeText(link);
            toast("Share link copied");
          }
        })
        .catch(() => toast.error("Couldn't make a share link"));
    } else if (modal === "export") {
      useUi.getState().closeModal();
      setExportOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal]);

  const runExport = (format: ExportFormat) => {
    const md = source();
    if (onExport?.(format, md)) return;
    if (format === "pdf") return useUi.getState().set({ printing: true });
    if (format === "markdown") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
      a.download = fileName(name, "md");
      a.click();
      URL.revokeObjectURL(a.href);
      return;
    }
    // Opened before the link is ready, so pop-up blockers allow it.
    const tab = window.open("about:blank", "_blank");
    void shareLink().then((link) => {
      if (tab) {
        tab.opener = null;
        tab.location.href = link;
      }
    });
  };

  const setEditMode = (mode: EditMode) => {
    if (controlled === undefined) setOwn(mode);
    useEditor.getState().set({ pick: null });
    onEditModeChange?.(mode);
  };

  const editSource = (line: number) => {
    if (editMode !== "markdown") setEditMode("markdown");
    showSource(line);
  };

  return (
    <StudioHostProvider value={{ editMode, setEditMode, editModeSwitch: true, ai: false, editSource }}>
      {readOnly ? <ReadOnlySlides /> : <EditorView />}
      {!readOnly && <NewSlideDialog />}
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} formats={exportFormats} onExport={runExport} />
      {presenting && (readOnly ? <Presenter mode={{ notes: true, share: false }} /> : <EditorPresenter />)}
      {printing && <PrintRoot />}
    </StudioHostProvider>
  );
}

function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <EngineProvider
        fallback={
          <div className="grid h-full place-items-center text-sm text-muted-foreground" role="status">
            Loading slides…
          </div>
        }
      >
        <ServicesProvider>
          <TooltipProvider delayDuration={300}>
            <DeckProvider>{children}</DeckProvider>
          </TooltipProvider>
        </ServicesProvider>
      </EngineProvider>
    </QueryClientProvider>
  );
}

/**
 * md2slides' studio for one deck: the Markdown beside live slides (or editing on the slides),
 * the customizer, slide strip, layout gallery, syntax reference and presenter.
 * One studio per page: md2slides' editor state is shared by the page.
 */
export const SlideStudio: typeof import("./public-types").SlideStudio = function SlideStudio({ value, onChange, readOnly = false, theme = "inherit", toaster = true, sourceRef, className, style, ...rest }: SlideStudioProps) {
  const root = useRef<HTMLDivElement>(null);
  const chrome = useChrome(theme, root);
  const { dark } = chrome;
  usePortal(chrome);
  useDeckBridge(value, onChange, readOnly);
  useEffect(() => {
    mounted += 1;
    if (mounted > 1) console.warn("[md2slides] More than one <SlideStudio> is mounted; they share one editor state.");
    return () => {
      mounted -= 1;
    };
  }, []);
  return (
    <div
      ref={root}
      data-md2slides=""
      className={cn("m2s-root relative flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground", dark && "m2s-dark", chrome.host && "m2s-host", className)}
      style={style}
      onFocus={(e) => {
        if (sourceRef && e.target instanceof HTMLTextAreaElement && e.target.hasAttribute("data-m2s-source")) sourceRef.current = e.target;
      }}
    >
      <Providers>
        <Studio readOnly={readOnly} root={root} {...rest} />
      </Providers>
      {toaster && <AppToaster theme={dark ? "dark" : "light"} />}
    </div>
  );
};
