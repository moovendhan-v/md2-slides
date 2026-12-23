"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSignOutNow } from "@/hooks/use-sign-out";
import { useUi } from "@/stores/ui";
import { selectChanged, useWorkspace } from "@/stores/workspace";

/** Shown when signing out would delete edits that aren't on GitHub. */
export function SignOutDialog() {
  const open = useUi((s) => s.modal === "signOut");
  const { openModal, closeModal } = useUi();
  const n = useWorkspace((s) => selectChanged(s).length);
  const signOut = useSignOutNow();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeModal()}>
      <DialogContent className="border-zinc-800 bg-zinc-950 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sign out without committing?</DialogTitle>
          <DialogDescription>
            {n} {n === 1 ? "file has" : "files have"} changes that are not on GitHub. Signing out deletes them from this browser.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="ghost"
            className="text-red-400 hover:text-red-300 sm:mr-auto"
            onClick={() => {
              closeModal();
              void signOut();
            }}
          >
            Sign out anyway
          </Button>
          <Button variant="outline" className="border-zinc-800" onClick={closeModal}>
            Cancel
          </Button>
          <Button autoFocus onClick={() => openModal("commit")}>Review changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
