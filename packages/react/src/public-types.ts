// @cybertechmind/md2slides-react public API. Shipped as dist/index.d.ts; the implementation (slide-studio.tsx)
// is typed against these declarations, so they can't drift apart.
import type { CSSProperties, JSX, Ref, RefObject } from "react";

/** Edit the Markdown beside the slides, or edit on the slides themselves. */
export type EditMode = "markdown" | "slides";

/** Studio chrome colours. The slides keep the deck's own look (its front matter). */
export type StudioTheme = "inherit" | "light" | "dark" | "system";

export type ExportFormat = "pdf" | "markdown" | "md2slides";

export interface SlideStudioHandle {
  /** Start presenting, from the first slide unless `from` is given. */
  present: (from?: number) => void;
  /** md2slides' share link for the deck as it is now (the deck rides in the # fragment; nothing is uploaded). */
  shareLink: () => Promise<string>;
}

export interface SlideStudioProps {
  /** The deck's Markdown. The host owns it: edits come back through `onChange`. */
  value: string;
  onChange?: (next: string) => void;
  /** Viewers see the slides and can present, but can't edit. */
  readOnly?: boolean;
  /** Controlled edit mode. */
  editMode?: EditMode;
  /** Uncontrolled starting edit mode (default "markdown"). */
  defaultEditMode?: EditMode;
  onEditModeChange?: (mode: EditMode) => void;
  /**
   * Studio chrome colours (default "inherit"): "inherit" follows a `.dark` class on the host page
   * and uses the host's shadcn colour tokens (--background, --primary…) when it defines them.
   */
  theme?: StudioTheme;
  /** Deck name for downloads and share links (default: the deck's front-matter title). */
  title?: string;
  /** Share in the toolbar gets md2slides' share link; by default it is copied to the clipboard. */
  onShare?: (link: string) => void;
  /** Where share links point (default https://md2slides.cybertechmind.com). */
  shareBaseUrl?: string;
  /** Formats Export offers (default all). */
  exportFormats?: ExportFormat[];
  /** Handle an export yourself: return true to skip the built-in one. */
  onExport?: (format: ExportFormat, markdown: string) => boolean | void;
  /** Render a toast area for the studio's messages (default true). Turn off if the page already has a sonner <Toaster>. */
  toaster?: boolean;
  /** Set to the studio's Markdown textarea while it has focus (e.g. to keep the caret during live edits). */
  sourceRef?: RefObject<HTMLTextAreaElement | null>;
  /** Called once the engine has loaded and the studio is ready (with the same handle as `ref`). */
  onReady?: (studio: SlideStudioHandle) => void;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<SlideStudioHandle>;
}

/**
 * md2slides' studio for one deck: the Markdown beside live slides (or editing on the slides), the
 * customizer, slide strip, layout gallery, syntax reference and presenter. One studio per page.
 */
export declare function SlideStudio(props: SlideStudioProps): JSX.Element;

/** Serve the engine's .wasm from another URL (call before the first studio mounts). */
export declare function setWasmUrl(url: string | undefined): void;
