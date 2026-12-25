"use client";

import { CommentPins } from "@/features/comments/comment-pins";
import { CommentsPanel } from "@/features/comments/comments-panel";
import { CustomizePanel } from "@/features/customize/customize-panel";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { useFileActions } from "@/hooks/use-file-actions";
import { useIsNarrow, useUi } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { useEditor } from "@/stores/editor";
import { useSession } from "@/stores/session";
import { DragLayer } from "./arrange/drag-layer";
import { PartsPanel } from "./arrange/parts-panel";
import { BlockPicker } from "./block-picker";
import { BlocksView } from "./blocks/blocks-view";
import { EditorToolbar, SourceHeader } from "./editor-toolbar";
import { ImageDrop } from "./image-drop";
import { InlineTools } from "./inline/inline-tools";
import { InsertMenu } from "./insert-menu";
import { MarkdownEditor } from "./markdown-editor";
import { PaneDivider } from "./pane-divider";
import { PreviewPane } from "./preview-pane";
import { ProblemsList } from "./problems-bar";
import { Pages } from "./slide-strip";
import { StatusBar } from "./status-bar";
import { SyntaxPanel } from "./syntax-panel";
import { useStudioHost } from "./studio-host";
import { PageView } from "./page-view";
import { SlideDrawer } from "./slide-drawer";
import { SlideRail } from "./slide-rail";
import { useView } from "./views";
import { useFullscreen } from "./use-fullscreen";

/** Markdown | live preview | customizer, with the pages underneath. */
export function EditorView() {
  const narrow = useIsNarrow();
  const { pane, sourceOn, previewOn, pagesOn, customOpen, commentsOpen, partsOpen } = useUi();
  const full = useFullscreen();
  const { editMode, ownActions } = useStudioHost();
  const showEditor = editMode === "markdown" && (narrow ? pane === "editor" : sourceOn);
  const showPreview = editMode === "slides" || (narrow ? pane === "preview" : previewOn || !sourceOn);
  const hasFile = useWorkspace((s) => !!s.activeKey);
  const sourceView = useEditor((s) => s.sourceView);
  const { canvas } = useView();
  const splitPct = useSession((s) => s.splitPct);
  const split = showEditor && showPreview;
  const { newDeck } = useFileActions();
  const setView = useUi((s) => s.setView);
  if (!hasFile)
    return (
      <EmptyState icon="note-pencil" title="No deck open" body="Pick one of your decks, or start a new one. Nothing reaches GitHub until you commit.">
        <div className="flex gap-2">
          <Button variant="outline" className="border-border" onClick={() => setView("repo")}>Browse decks</Button>
          <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={newDeck}>New deck</Button>
        </div>
      </EmptyState>
    );
  return (
    <ImageDrop>
      {!ownActions && <EditorToolbar />}
      <div className="relative flex min-h-0 flex-1">
        {showEditor && (
          <div className="relative flex min-w-0 flex-1 flex-col" style={split ? { flexGrow: splitPct } : undefined}>
            <SourceHeader />
            {sourceView === "blocks" ? <BlocksView /> : sourceView === "page" ? <PageView preview={!split} /> : <MarkdownEditor />}
            <ProblemsList />
            <SyntaxPanel />
          </div>
        )}
        {split && <PaneDivider />}
        {canvas && <SlideRail />}
        {showPreview &&
          (canvas ? (
            <div className="flex min-w-0 flex-1 flex-col">
              <PreviewPane />
              <SlideDrawer />
            </div>
          ) : (
            <PreviewPane grow={split ? 100 - splitPct : undefined} />
          ))}
        {customOpen && <CustomizePanel overlay={narrow} />}
        {partsOpen && showPreview && <PartsPanel overlay={narrow} />}
        {commentsOpen && <CommentsPanel overlay={narrow} />}
      </div>
      {/* Phones: only below the slide, the text needs the room. */}
      <Pages on={pagesOn && !canvas && showPreview} />
      {!full && <StatusBar />}
      <InsertMenu />
      <BlockPicker />
      <CommentPins />
      <InlineTools />
      <DragLayer />
    </ImageDrop>
  );
}
