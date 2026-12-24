"use client";

import { useRef } from "react";
import { DiagramEditor, diagramLook } from "@/components/editor/diagram-editor";
import { ArchView } from "@/components/slide/blocks/arch-block";
import { cn } from "@/lib/utils";
import type { ArchDiagramProps, ArchEditorProps } from "./diagram-types";
import { useChrome } from "./theme";

export const ArchDiagram: typeof import("./diagram-types").ArchDiagram = function ArchDiagram({ code, theme = "inherit", accent, className, style }: ArchDiagramProps) {
  const root = useRef<HTMLDivElement>(null);
  const { dark } = useChrome(theme, root);
  return (
    <div ref={root} className={className} style={style}>
      <ArchView code={code} look={diagramLook(dark, accent)} size={() => "10px"} noteSize="12px" />
    </div>
  );
};

export const ArchEditor: typeof import("./diagram-types").ArchEditor = function ArchEditor({ value, onChange, readOnly = false, theme = "inherit", accent, sourceRef, className, style }: ArchEditorProps) {
  const root = useRef<HTMLDivElement>(null);
  const chrome = useChrome(theme, root);
  return (
    <div ref={root} data-md2slides-diagram="" className={cn("m2s-root", chrome.dark && "m2s-dark", chrome.host && "m2s-host", className)} style={style}>
      <DiagramEditor value={value} onChange={onChange} readOnly={readOnly} dark={chrome.dark} accent={accent} sourceRef={sourceRef} />
    </div>
  );
};
