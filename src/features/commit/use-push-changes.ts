"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { pushedText } from "./pushed-text";
import { useServices } from "@/app-shell/services";
import { useCommitMutation } from "@/hooks/use-queries";
import { pref, useSession } from "@/stores/session";
import { selectChanged, splitKey, useWorkspace } from "@/stores/workspace";

/** Push every changed file, one commit (or PR) per repository. Returns true on success. */
export function usePushChanges() {
  const commit = useCommitMutation();
  const { git } = useServices();
  const push = useCallback(async () => {
    const ws = useWorkspace.getState();
    const { prefs, commitMessage } = useSession.getState();
    const keys = selectChanged(ws);
    if (!keys.length) {
      toast("Working tree clean — nothing to commit");
      return true;
    }
    const fmt = pref(prefs, "fmtSave", true);
    const asPullRequest = pref(prefs, "usePR", false);
    const byRepo = Object.groupBy(keys, (k) => splitKey(k).repo);
    try {
      for (const [repo, list = []] of Object.entries(byRepo)) {
        const branch = ws.repos.find((r) => r.id === repo)?.branch ?? "main";
        // Someone else may have changed these decks since they were read, for one with a comment. Never write over that.
        const clash = (
          await Promise.all(
            list.map(async (k) => {
              const base = ws.bases[k]?.text ?? ws.orig[k];
              if (base == null || !/\.md$/i.test(k)) return null;
              const remote = await git.readFile(repo, splitKey(k).path, branch).catch(() => null);
              if (remote === null || remote === base || remote === pushedText(k, base, true)) return null;
              return useWorkspace.getState().reloadFile(k, remote) === "conflict" ? splitKey(k).path : null;
            }),
          )
        ).filter((p) => p !== null);
        if (clash.length) {
          toast.warning(`${clash.join(", ")} also changed on GitHub, in the same place. Nothing was pushed. Check the diff, then commit again to use your version.`, { duration: 12_000 });
          return false;
        }
        const now = useWorkspace.getState().files;
        const sent = Object.fromEntries(list.map((k) => [k, now[k]]));
        const changes = list.map((k) => ({ path: splitKey(k).path, content: pushedText(k, sent[k], fmt) }));
        const res = await commit.mutateAsync({ repo, branch, message: commitMessage, asPullRequest, changes });
        // Per repository: when a later one fails, these are still on GitHub.
        ws.markPushed(sent, asPullRequest);
        if (res.pullRequest) toast(`Opened pull request #${res.pullRequest} on ${repo}`);
      }
      toast(`Pushed ${keys.length} file${keys.length > 1 ? "s" : ""} — “${commitMessage}”`);
      return true;
    } catch (e) {
      toast.error(`Push failed: ${(e as Error).message}`);
      return false;
    }
  }, [commit, git]);
  return { push, pending: commit.isPending };
}
