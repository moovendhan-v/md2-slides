import type { Draft, Recovered } from "@/services/drafts/keeper";
import { ApiError } from "@/services/git/github-provider";
import { useRepoHost } from "@/stores/repo-host";
import { selectChanged, splitKey, useWorkspace } from "@/stores/workspace";

export interface RestoreResult {
  /** Files that are back, newest first. */
  restored: string[];
  /** Restored files whose GitHub version changed after the draft was started. */
  conflicts: string[];
}

/** The file as it is on GitHub now; undefined when that can't be found out. */
async function current(d: Draft): Promise<string | null | undefined> {
  const { host } = useRepoHost.getState();
  try {
    if (!d.content.startsWith("data:")) return (await host?.readText(d.key)) ?? undefined;
    await host?.loadImage(d.key);
    return useWorkspace.getState().orig[d.key];
  } catch (e) {
    return e instanceof ApiError && e.status === 404 ? null : undefined;
  }
}

/** Put drafts back as uncommitted edits, on top of what GitHub has now. */
export async function restoreDrafts({ latest, older }: Pick<Recovered, "latest" | "older">): Promise<RestoreResult> {
  const out: RestoreResult = { restored: [], conflicts: [] };
  const ws = useWorkspace.getState;
  const copies = [...older];
  // The branch first: files are read from it.
  for (const d of latest) ws().setBranch(splitKey(d.key).repo, d.branch);
  for (const d of latest) {
    const now = d.base === null ? null : await current(d);
    // Already edited again in this tab: keep both.
    if (selectChanged(ws()).includes(d.key)) {
      if (ws().files[d.key] !== d.content) copies.push(d);
      continue;
    }
    const base = now === undefined ? d.base : now;
    if (base !== null) ws().loadFile(d.key, base);
    if (base === d.content) continue; // it reached GitHub after all
    ws().putFile(d.key, d.content);
    out.restored.push(d.key);
    if (base !== d.base) out.conflicts.push(d.key);
  }
  for (const d of copies) {
    const { repo, path } = splitKey(d.key);
    if (path.endsWith(".md")) out.restored.push(ws().createFile(repo, `${path.replace(/\.md$/, "")}-recovered`, d.content));
  }
  return out;
}
