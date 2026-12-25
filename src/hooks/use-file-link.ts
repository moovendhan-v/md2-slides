"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { readFileLink, readNewLink, withoutFileLink } from "@/domain/file-link";
import { useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { fileKey, useWorkspace } from "@/stores/workspace";
import { useFileActions } from "./use-file-actions";
import { useSelectedRepos } from "./use-selected-repos";

/** Opens the deck that the address asks for, or starts a new one, once, and shows its repository with the chosen ones. */
export function useFileLink() {
  const { login, ids } = useSelectedRepos();
  const repos = useWorkspace((s) => s.repos);
  const { openFile, newDeckIn } = useFileActions();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !login || !repos.length) return;
    done.current = true;
    const file = readFileLink(location.search);
    const fresh = readNewLink(location.search);
    const link = file ?? fresh;
    if (!link) return;
    history.replaceState(null, "", withoutFileLink(location.href));
    const repo = repos.find((r) => r.id.toLowerCase() === link.repo.toLowerCase());
    if (!repo) {
      toast.error(`Could not open ${file?.path ?? link.repo}: your GitHub account has no access to ${link.repo}`);
      if (!ids.length) useUi.getState().openModal("repos");
      return;
    }
    if (!ids.includes(repo.id)) useSession.getState().selectRepos(login, [...ids, repo.id]);
    useUi.getState().set({ repoView: repo.id, view: "repo", modal: null });
    if (!file) {
      const wait = toast.loading("Starting a new deck…");
      newDeckIn(repo, fresh?.diagram).then(
        () => toast.dismiss(wait),
        (e: Error) => toast.error(`Could not start a deck in ${repo.id}: ${e.message}`, { id: wait }),
      );
      return;
    }
    // Its place in the list of files.
    const { toggleExpanded } = useWorkspace.getState();
    toggleExpanded(repo.id, true);
    file.path.split("/").slice(0, -1).forEach((_, i, folders) => toggleExpanded(fileKey(repo.id, folders.slice(0, i + 1).join("/")), true));
    void openFile(fileKey(repo.id, file.path));
  }, [login, ids, repos, openFile, newDeckIn]);
}
