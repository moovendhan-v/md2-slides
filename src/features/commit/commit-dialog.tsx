"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { diffText } from "@/domain/source/diff";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useFileActions } from "@/hooks/use-file-actions";
import { pref, useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { selectChanged, splitKey, useWorkspace, type Discarded } from "@/stores/workspace";
import { DiffView } from "./diff-view";
import { pushedText } from "./pushed-text";
import { usePushChanges } from "./use-push-changes";

/** Review changed files (click one for its git-style diff) and push them as one commit per repo. */
export function CommitDialog() {
  const open = useUi((s) => s.modal === "commit");
  const close = useUi((s) => s.closeModal);
  const files = useWorkspace((s) => s.files);
  const orig = useWorkspace((s) => s.orig);
  const repos = useWorkspace((s) => s.repos);
  const { commitMessage, prefs, set } = useSession();
  const { openFile } = useFileActions();
  const { push: pushChanges, pending } = usePushChanges();
  const fmt = pref(prefs, "fmtSave", true);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  /** Last discard, kept so it can be undone, even after closing and reopening this dialog. */
  const [gone, setGone] = useState<Discarded | null>(null);
  // Diff exactly what will be pushed (formatted when "format on save" is on).
  const changes = useMemo(
    () =>
      open
        ? selectChanged({ files, orig }).map((k) => ({
            key: k, ...splitKey(k), isNew: orig[k] == null,
            // Pictures are shown, not compared line by line.
            image: files[k].startsWith("data:") ? files[k] : "",
            ...(files[k].startsWith("data:") ? { add: 0, del: 0, hunks: [] } : diffText(orig[k], pushedText(k, files[k], fmt))),
          }))
        : [],
    [open, files, orig, fmt],
  );
  // The branch each changed repository will be pushed to.
  const branches = [...new Set(changes.map((c) => repos.find((r) => r.id === c.repo)?.branch ?? "main"))];
  const shown = openKey ?? (changes.length === 1 ? changes[0].key : null);

  const push = async () => {
    if (!(await pushChanges())) return;
    setGone(null);
    close();
  };
  const discard = (keys: string[]) => {
    setGone(useWorkspace.getState().discard(keys));
    setConfirmAll(false);
  };
  const undo = () => {
    if (gone && !useWorkspace.getState().restore(gone)) toast("Can't undo: these files have changed since");
    setGone(null);
  };
  const goneKeys = Object.keys(gone ?? {});
  const added = changes.filter((c) => c.isNew).length;

  return (
    <Dialog open={open} onOpenChange={(o) => {
        if (o) return;
        setConfirmAll(false);
        close();
      }}>
      <DialogContent className="border-zinc-800 bg-zinc-950 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Commit & push</DialogTitle>
          <DialogDescription className="flex items-center gap-1.5">
            <Icon name="git-branch" /> {branches.length ? `${branches.join(", ")} · ` : ""}{changes.length} changed {changes.length === 1 ? "file" : "files"}
          </DialogDescription>
        </DialogHeader>
        {changes.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-zinc-400">Everything is already on GitHub. Edit a deck and your changes show up here.</p>
        ) : (
          <div className="flex max-h-[55vh] flex-col overflow-y-auto rounded-lg border border-zinc-800">
            {changes.map((c) => (
              <div key={c.key} className="border-b border-zinc-900 last:border-0">
                <div className="group flex items-center hover:bg-zinc-900">
                  <button
                    type="button"
                    aria-expanded={shown === c.key}
                    onClick={() => setOpenKey(shown === c.key ? "" : c.key)}
                    className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-xs"
                  >
                    <Icon name="caret-right" className={`text-zinc-500 transition-transform ${shown === c.key ? "rotate-90" : ""}`} />
                    <span className={`w-3 font-mono font-bold ${c.isNew ? "text-green-400" : "text-amber-400"}`}>{c.isNew ? "A" : "M"}</span>
                    <span className="text-zinc-500">{c.repo.split("/")[1]}/</span>
                    <span className="flex-1 truncate text-zinc-200">{c.path}</span>
                    {c.image ? (
                      <span className="text-zinc-500">Image</span>
                    ) : (
                      <>
                        <span className="font-mono text-green-400">+{c.add}</span>
                        <span className="font-mono text-red-400">−{c.del}</span>
                      </>
                    )}
                  </button>
                  {c.path.endsWith(".md") && <button
                    type="button"
                    title="Open in editor"
                    aria-label={`Open ${c.path} in editor`}
                    onClick={() => {
                      openFile(c.key);
                      close();
                    }}
                    className="mr-1 flex size-7 items-center justify-center rounded text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <Icon name="arrow-square-out" />
                  </button>}
                  <button
                    type="button"
                    title={c.isNew ? "Discard: delete this new file" : "Discard: go back to the version on GitHub"}
                    aria-label={`Discard ${c.path}`}
                    disabled={pending}
                    onClick={() => discard([c.key])}
                    className="mr-1 flex size-7 items-center justify-center rounded text-zinc-500 hover:bg-zinc-800 hover:text-red-400 disabled:opacity-40"
                  >
                    <Icon name="arrow-counter-clockwise" />
                  </button>
                </div>
                {shown === c.key && (
                  <div className="border-t border-zinc-900">
                    {c.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a data URL
                      <img src={c.image} alt={c.path} className="mx-auto my-3 max-h-60 rounded bg-[repeating-conic-gradient(#a1a1aa_0_25%,#d4d4d8_0_50%)] bg-[length:16px_16px] object-contain" />
                    ) : (
                      <DiffView hunks={c.hunks} />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {goneKeys.length > 0 && (
          <p role="status" className="flex items-center gap-2 rounded-lg bg-zinc-900 px-3 py-2 text-xs text-zinc-300">
            <span className="min-w-0 flex-1 truncate">Discarded {goneKeys.length === 1 ? splitKey(goneKeys[0]).path : `${goneKeys.length} files`}</span>
            <button type="button" onClick={undo} className="font-medium text-blue-400 hover:text-blue-300">
              Undo
            </button>
          </p>
        )}
        <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
          Message
          <Input value={commitMessage} onChange={(e) => set({ commitMessage: e.target.value })} onKeyDown={(e) => e.key === "Enter" && changes.length > 0 && push()} className="h-9 border-zinc-800 text-[13px]" />
        </label>
        {confirmAll && changes.length > 0 ? (
          <DialogFooter className="flex-col items-center">
            <p role="alert" className="text-center text-[13px] text-zinc-300 sm:flex-1 sm:text-left">
              Discard all {changes.length === 1 ? "changes" : `${changes.length} files`}?{added > 0 && ` ${added === 1 ? "1 new file" : `${added} new files`} will be deleted.`}
            </p>
            <Button variant="outline" className="border-zinc-800" autoFocus onClick={() => setConfirmAll(false)}>
              Keep changes
            </Button>
            <Button variant="destructive" onClick={() => discard(changes.map((c) => c.key))}>
              Discard all
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter>
            {changes.length > 0 && (
              <Button variant="ghost" className="text-red-400 hover:text-red-300 sm:mr-auto" disabled={pending} onClick={() => setConfirmAll(true)}>
                Discard all
              </Button>
            )}
            <Button variant="outline" className="border-zinc-800" onClick={close}>
              Cancel
            </Button>
            <Button className="gap-1.5 font-semibold" disabled={pending || !changes.length} onClick={push}>
              <Icon name={pending ? "circle-notch" : "arrow-up"} className={pending ? "animate-spin" : ""} />
              {pref(prefs, "usePR", false) ? "Open pull request" : "Push to GitHub"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
