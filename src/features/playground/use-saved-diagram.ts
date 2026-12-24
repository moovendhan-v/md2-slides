"use client";

import { useEffect } from "react";
import { useFileActions } from "@/hooks/use-file-actions";
import { useUi } from "@/stores/ui";
import { takeSaved } from "./draft";

/** After signing in from the playground: open its diagram as a new deck, once a repository is chosen. */
export function useSavedDiagram() {
  const repo = useUi((s) => s.repoView);
  const { createFromDiagram } = useFileActions();
  useEffect(() => {
    if (!repo) return;
    const d = takeSaved();
    if (d) void createFromDiagram(d.name, d.code);
  }, [repo, createFromDiagram]);
}
