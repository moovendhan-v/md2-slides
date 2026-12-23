"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFileActions } from "@/hooks/use-file-actions";
import { timeAgo } from "@/lib/time";
import { browserDrafts } from "@/services/drafts/browser-store";
import { useDrafts } from "@/stores/drafts";
import { splitKey, useWorkspace } from "@/stores/workspace";
import { restoreDrafts } from "./restore";

const files = (n: number) => `${n} ${n === 1 ? "file" : "files"}`;

/** Resolves once the workspace is saved in this browser; false when that doesn't happen soon. */
const savedAgain = () =>
  new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      stop();
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), 5000);
    const stop = useDrafts.subscribe((s) => s.status !== "saving" && done(s.status === "saved"));
    if (useDrafts.getState().status === "saved") done(true);
  });

/** Asks what to do with edits that an earlier visit left uncommitted. */
export function RestoreDialog() {
  const all = useDrafts((s) => s.found);
  const repos = useWorkspace((s) => s.repos);
  const { openFile } = useFileActions();
  const [busy, setBusy] = useState(false);
  // Drafts of repositories that can't be reached now stay stored for another time.
  const reach = <T extends { key: string }>(l: T[]) => l.filter((d) => repos.some((r) => r.id === splitKey(d.key).repo));
  const latest = reach(all?.latest ?? []);
  const older = reach(all?.older ?? []);
  if (!all || !latest.length) return null;

  const finish = async () => {
    const keys = new Set(latest.map((d) => d.key));
    useDrafts.setState({ found: null });
    await browserDrafts.remove(all.ids.filter((id) => keys.has(id.split("|").slice(2).join("|")))).catch(() => undefined);
  };
  const restore = async () => {
    setBusy(true);
    try {
      const { restored, conflicts } = await restoreDrafts({ latest, older });
      const deck = restored.find((k) => k.endsWith(".md"));
      if (deck) await openFile(deck);
      if (conflicts.length)
        toast.warning(`Restored. ${conflicts.map((k) => splitKey(k).path).join(", ")} also changed on GitHub since. Check the diff before you commit.`, { duration: 12_000 });
      else toast.success(restored.length ? `Restored ${files(restored.length)}` : "These changes are already on GitHub");
      useDrafts.setState({ found: null });
      // The old copies go only once this tab has saved its own.
      if (await savedAgain()) await finish();
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    await finish();
    toast(`Deleted unsaved changes to ${files(latest.length)}`, {
      duration: 10_000,
      action: { label: "Undo", onClick: () => useDrafts.setState({ found: { latest, older, ids: [] } }) },
    });
  };

  return (
    <Dialog open>
      <DialogContent showCloseButton={false} className="border-zinc-800 bg-zinc-950 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Restore your unsaved changes?</DialogTitle>
          <DialogDescription>You left before committing {files(latest.length)} to GitHub. A copy is still in this browser.</DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-60 flex-col overflow-y-auto rounded-lg border border-zinc-800">
          {latest.map((d) => {
            const { repo, path } = splitKey(d.key);
            return (
              <li key={d.key} className="flex items-center gap-2.5 border-b border-zinc-900 px-3 py-2.5 text-[13px] last:border-0">
                <Icon name={path.endsWith(".md") ? "file-md" : d.content.startsWith("data:") ? "image" : "file"} className="text-base text-blue-400" />
                <span className="min-w-0 flex-1 truncate" title={`${repo}/${path}`}>
                  {path}
                </span>
                <span className="shrink-0 text-xs text-zinc-400">{timeAgo(d.savedAt)}</span>
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button variant="ghost" className="text-red-400 hover:text-red-300 sm:mr-auto" disabled={busy} onClick={() => void remove()}>
            Delete changes
          </Button>
          <Button className="gap-1.5 font-semibold" autoFocus disabled={busy} onClick={() => void restore()}>
            <Icon name={busy ? "circle-notch" : "clock-counter-clockwise"} className={busy ? "animate-spin" : ""} /> Restore
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
