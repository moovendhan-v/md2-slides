"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useServices } from "@/app-shell/services";
import { useUi } from "@/stores/ui";
import { selectChanged, useWorkspace } from "@/stores/workspace";
import { queryKeys } from "./use-queries";

/** Clear the server session, local working copy and cached GitHub data, uncommitted edits included. */
export function useSignOutNow() {
  const { auth } = useServices();
  const qc = useQueryClient();
  return useCallback(async () => {
    await auth.signOut().catch(() => undefined);
    useWorkspace.setState({ repos: [], files: {}, orig: {}, bases: {}, paths: {}, activeKey: "", expanded: {} });
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "templates" });
    await qc.invalidateQueries({ queryKey: queryKeys.me });
  }, [auth, qc]);
}

/** Sign out, after a question when there are edits that aren't on GitHub yet. */
export function useSignOut() {
  const now = useSignOutNow();
  return useCallback(() => {
    if (selectChanged(useWorkspace.getState()).length) useUi.getState().openModal("signOut");
    else void now();
  }, [now]);
}
