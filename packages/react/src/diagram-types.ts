// Public API of @cybertechmind/md2slides-react/diagram. Shipped as dist/diagram.d.ts; diagram.tsx is typed against it.
import type { CSSProperties, JSX, RefObject } from "react";
import type { StudioTheme } from "./public-types";

export interface ArchDiagramProps {
  /** The diagram as text: the inside of an ```arch block. */
  code: string;
  /** Colours of the text and lines around the logos (default "inherit": follows a `.dark` class on the page). */
  theme?: StudioTheme;
  /** Colour of the main path (`=>`) and of boxes without a brand colour. Any #rrggbb. */
  accent?: string;
  className?: string;
  style?: CSSProperties;
}

/** An architecture diagram drawn from text, as wide as it needs and never wider than its container. */
export declare function ArchDiagram(props: ArchDiagramProps): JSX.Element;

export interface ArchEditorProps {
  /** The diagram as text: the inside of an ```arch block. The host owns it. */
  value: string;
  onChange?: (next: string) => void;
  /** Shows the diagram only. */
  readOnly?: boolean;
  theme?: StudioTheme;
  accent?: string;
  /** Set to the textarea while it has focus (e.g. to keep the caret during live edits). */
  sourceRef?: RefObject<HTMLTextAreaElement | null>;
  className?: string;
  style?: CSSProperties;
}

/** Text on the left, the diagram on the right as you type. Fills its container; stacked when narrow. */
export declare function ArchEditor(props: ArchEditorProps): JSX.Element;
