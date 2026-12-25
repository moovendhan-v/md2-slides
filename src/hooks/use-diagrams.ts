"use client";

import { useMemo } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { assetCandidates, isRepoImage } from "@/domain/deck/assets";
import { archOrigin, archUrl, workspaceOf } from "@/domain/deck/md2arch";
import { useRepoHost } from "@/stores/repo-host";
import { useWorkspace } from "@/stores/workspace";

/** Where to change the diagram an image of the open deck shows. Null for any other image. */
export function useDiagramUrl(ref: string | undefined): string | null {
  const { repo, path } = useDeck();
  const paths = useWorkspace((s) => s.paths[repo]);
  const branch = useWorkspace((s) => s.repos.find((r) => r.id === repo)?.branch);
  const hosted = useRepoHost((s) => !!s.host);
  return useMemo(() => {
    if (!hosted || !paths || !branch || !isRepoImage(ref)) return null;
    const picture = assetCandidates(path, ref).find((p) => paths.includes(p));
    const workspace = picture && workspaceOf(picture, paths);
    return workspace ? archUrl(archOrigin(location), repo, branch, { picture, workspace }) : null;
  }, [hosted, paths, branch, ref, path, repo]);
}
