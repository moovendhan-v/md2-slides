"use client";

import { useQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import { useServices } from "@/app-shell/services";
import { queryKeys } from "@/hooks/use-queries";
import type { Repo } from "@/services/git/types";
import { fileKey, useWorkspace } from "@/stores/workspace";

/** Fetch the given Markdown files (the page being looked at) for their first slide, title and slide count. Returns the paths that failed. */
export function useDeckPreviews(repo: Repo | undefined, paths: string[]): Set<string> {
  const { git } = useServices();
  const files = useWorkspace((s) => s.files);
  const md = repo ? paths : [];
  const results = useQueries({
    queries: md.map((path) => ({
      queryKey: queryKeys.file(repo!.id, path, repo!.branch),
      queryFn: () => git.readFile(repo!.id, path, repo!.branch),
      staleTime: 60_000,
      enabled: files[fileKey(repo!.id, path)] == null,
    })),
  });
  const signature = results.map((r, i) => `${md[i]}@${r.dataUpdatedAt}`).join();
  useEffect(() => {
    results.forEach((r, i) => r.data != null && useWorkspace.getState().loadFile(fileKey(repo!.id, md[i]), r.data));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the page or the fetched data changes
  }, [signature, repo?.id, repo?.branch]);
  return new Set(md.filter((_, i) => results[i].isError));
}
