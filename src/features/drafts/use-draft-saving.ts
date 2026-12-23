"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { announceTab, browserDrafts, collectLast, keepLast, openTabs, TAB } from "@/services/drafts/browser-store";
import { DraftKeeper, recoverable } from "@/services/drafts/keeper";
import { useDrafts } from "@/stores/drafts";
import { selectChanged, useWorkspace } from "@/stores/workspace";

const DELAY = 300;

/** Keep uncommitted edits in this browser, and find the ones an earlier visit left behind. */
export function useDraftSaving(login: string) {
  useEffect(() => {
    if (!login) return;
    announceTab();
    const keeper = new DraftKeeper(browserDrafts, login, TAB);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let warned = false;
    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      keeper.save(useWorkspace.getState).then(
        () => {
          if (timer !== undefined) return;
          keepLast([]);
          useDrafts.setState({ status: "saved" });
        },
        () => {
          useDrafts.setState({ status: "failed" });
          if (!warned) toast.warning("This browser can't keep a copy of your edits. Commit them before you close this tab.", { duration: 12_000 });
          warned = true;
        },
      );
    };
    const unsubscribe = useWorkspace.subscribe((s, before) => {
      if (s.files === before.files && s.orig === before.orig) return;
      useDrafts.setState({ status: "saving" });
      clearTimeout(timer);
      timer = setTimeout(flush, DELAY);
    });
    // Edits made before this ran (a new sign-in in the same page).
    flush();
    // Closing, refreshing or switching away: don't wait for the delay.
    const now = () => {
      keepLast(keeper.unsaved(useWorkspace.getState()));
      if (timer !== undefined) flush();
    };
    const onHide = () => document.visibilityState === "hidden" && now();
    const onLeave = (e: BeforeUnloadEvent) => {
      if (useDrafts.getState().status === "failed" && selectChanged(useWorkspace.getState()).length) e.preventDefault();
    };
    window.addEventListener("pagehide", now);
    window.addEventListener("beforeunload", now);
    window.addEventListener("beforeunload", onLeave);
    document.addEventListener("visibilitychange", onHide);

    let alive = true;
    void openTabs()
      .then(async (tabs) => {
        await collectLast(tabs);
        const all = await browserDrafts.all();
        const found = recoverable(all, login, tabs);
        if (alive && found.latest.length) useDrafts.setState({ found });
      })
      .catch(() => undefined); // the save above already reported a browser that can't store
    return () => {
      alive = false;
      now();
      unsubscribe();
      window.removeEventListener("pagehide", now);
      window.removeEventListener("beforeunload", now);
      window.removeEventListener("beforeunload", onLeave);
      document.removeEventListener("visibilitychange", onHide);
      useDrafts.setState({ found: null });
    };
  }, [login]);
}
