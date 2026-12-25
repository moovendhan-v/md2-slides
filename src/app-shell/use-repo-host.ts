"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ensureFile, queryKeys } from "@/hooks/use-queries";
import { useRepoHost, type LoadData, type RepoHost } from "@/stores/repo-host";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";
import { useServices } from "./services";

/** Let slides and the brand kit read files of the user's repositories from GitHub. */
export function useRepoHostRegistration() {
  const { git } = useServices();
  const qc = useQueryClient();
  useEffect(() => {
    const loading = new Map<string, Promise<void>>();
    const find = (key: string) => {
      const { repo: id, path } = splitKey(key);
      return { repo: useWorkspace.getState().repos.find((r) => r.id === id), path };
    };
    const host: RepoHost = {
      loadImage: (key) => {
        if (useWorkspace.getState().files[key] != null) return Promise.resolve();
        const running = loading.get(key);
        if (running) return running;
        const { repo, path } = find(key);
        if (!repo) return Promise.resolve();
        const p = qc
          .fetchQuery({ queryKey: [...queryKeys.file(repo.id, path, repo.branch), "image"], queryFn: () => git.readImage(repo.id, path, repo.branch), staleTime: 60_000, retry: 1 })
          .then((url) => useWorkspace.getState().loadFile(key, url))
          // The slide shows its placeholder; the next slide using the image tries again.
          .catch(() => undefined)
          .finally(() => loading.delete(key));
        loading.set(key, p);
        return p;
      },
      readText: async (key) => {
        const { repo, path } = find(key);
        if (repo) await ensureFile(qc, git, repo, path);
        return useWorkspace.getState().files[key] ?? null;
      },
    };
    const loadData: LoadData = async (repo, candidates) => {
      const ws = useWorkspace.getState();
      const known = ws.paths[repo];
      for (const path of known ? candidates.filter((p) => known.includes(p)) : candidates) {
        try {
          if ((await host.readText(fileKey(repo, path))) != null) return true;
        } catch {
          // Not there: perhaps at the next one.
        }
      }
      return false;
    };
    useRepoHost.setState({ host, loadData });
    return () => useRepoHost.setState({ host: null, loadData: null });
  }, [git, qc]);
}
