"use client";

import { useFileActions } from "@/hooks/use-file-actions";
import { Playground } from "./playground";

/** The playground inside the app, where saving needs no more signing in. */
export function PlaygroundView() {
  const { createFromDiagram } = useFileActions();
  return <Playground onSave={(d) => void createFromDiagram(d.name, d.code)} />;
}
