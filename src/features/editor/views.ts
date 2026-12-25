import type { SourceView } from "@/stores/editor";
import { useEditor } from "@/stores/editor";
import { useSession, type ViewId } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { useStudioHost } from "./studio-host";

export const VIEWS: { id: ViewId; label: string; tip: string }[] = [
  { id: "document", label: "Document", tip: "Write slide by slide, with the slide below" },
  { id: "split", label: "Split", tip: "Markdown beside the slide" },
  { id: "canvas", label: "Canvas", tip: "A large slide, with pages on the left and its Markdown below" },
  { id: "strip", label: "Filmstrip", tip: "A large slide, with the pages along the bottom" },
  { id: "all", label: "All slides", tip: "All slides below each other" },
  { id: "components", label: "Components", tip: "Drag the parts of every slide" },
  { id: "markdown", label: "Markdown", tip: "Only the text" },
];

const WRITE: Partial<Record<ViewId, SourceView>> = { document: "page", markdown: "raw", components: "blocks" };

/** Arrange the editor, and remember it for the next visit. */
export function applyView(id: ViewId) {
  const ui = useUi.getState();
  const session = useSession.getState();
  const source = WRITE[id];
  if (source) {
    ui.set({ sourceOn: true, previewOn: false, pane: "editor" });
    session.set({ view: id, writeView: source });
  } else if (id === "split") {
    ui.set({ sourceOn: true, previewOn: true });
    session.set({ view: id });
  } else {
    const pagesOn = id !== "all";
    ui.set({ sourceOn: false, previewOn: true, pane: "preview", pagesOn });
    session.set({ view: id, prefs: { ...session.prefs, pages: pagesOn }, ...(id === "canvas" || id === "strip" ? { slidesView: id } : {}) });
  }
  useEditor.getState().set({ insertOpen: false, ...(source || id === "split" ? { sourceView: source ?? session.splitView ?? "raw" } : {}) });
}

/** How the Markdown side is written, kept apart for Write and Split. */
export function setSourceView(v: SourceView) {
  const alone = !useUi.getState().previewOn;
  useEditor.getState().set({ sourceView: v, insertOpen: false });
  useSession.getState().set(alone ? { writeView: v, view: v === "page" ? "document" : v === "raw" ? "markdown" : "components" } : { splitView: v });
}

/** The view shown now, and what Write and Slides lead to. */
export function useView() {
  const { ownActions, editMode } = useStudioHost();
  const narrow = useUi((s) => s.width < 1000);
  const { sourceOn, previewOn, pagesOn } = useUi();
  const sourceView = useEditor((s) => s.sourceView);
  const { writeView, slidesView } = useSession();
  // Where the editor is part of another page there is less room, and plain text is what its host expects.
  const write = writeView ?? (ownActions && !narrow ? "page" : "raw");
  const slides = slidesView ?? (ownActions ? "canvas" : "strip");
  const ofWrite = (v: SourceView): ViewId => (v === "page" ? "document" : v === "raw" ? "markdown" : "components");
  const now: ViewId = editMode === "slides" || !sourceOn ? (!pagesOn ? "all" : slides) : previewOn ? "split" : ofWrite(sourceView);
  return { now, write: ofWrite(write), slides: slides as ViewId, canvas: now === "canvas" && !narrow && editMode !== "slides" };
}
