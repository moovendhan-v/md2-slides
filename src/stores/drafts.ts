import { create } from "zustand";
import type { Recovered } from "@/services/drafts/keeper";

interface DraftsState {
  /** Whether uncommitted edits are safe in this browser. */
  status: "saved" | "saving" | "failed";
  /** Drafts from an earlier visit, waiting for the user to restore or delete them. */
  found: Recovered | null;
}

export const useDrafts = create<DraftsState>(() => ({ status: "saved", found: null }));
