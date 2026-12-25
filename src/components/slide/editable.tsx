"use client";

import type { ComponentType } from "react";
import type { Look } from "@/domain/deck/look";
import type { Spot } from "@/domain/source/spots";
import { useSlideOptions } from "./render-context";
import { RichText } from "./rich-text";

export interface EditableProps {
  /** Where the text is written. */
  at: Spot;
  text: string;
  look: Look;
  /** Shown faintly in its place while it is empty and its block is chosen. */
  hint?: string;
  /** Shown instead of the text with its inline formatting. */
  plain?: string;
}

/** What the editor puts in place of the slide's texts. */
export type SpotEditor = ComponentType<EditableProps>;

/** A text of the slide. In the editor it is typed over right here; everywhere else it is only shown. */
export function Editable(props: EditableProps) {
  const Editor = useSlideOptions()?.Text;
  return Editor ? <Editor {...props} /> : <RichText text={props.text} look={props.look} />;
}

/** The same for texts shown without inline formatting (kickers, table cells, numbers). */
export function PlainEditable({ plain, ...props }: EditableProps) {
  const Editor = useSlideOptions()?.Text;
  return Editor ? <Editor {...props} plain={plain ?? props.text} /> : <>{plain ?? props.text}</>;
}
