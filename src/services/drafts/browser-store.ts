import { createStore, delMany, entries, setMany, type UseStore } from "idb-keyval";
import type { Draft, DraftStore } from "./keeper";

let db: UseStore | null = null;
const store = () => (db ??= createStore("md2slides-drafts", "files"));

/** Drafts in this browser's IndexedDB. They never leave the computer. */
export const browserDrafts: DraftStore = {
  all: () => entries<string, Draft>(store()),
  put: (list) => setMany(list, store()),
  remove: (ids) => delMany(ids, store()),
};

const PREFIX = "md2slides-tab:";
/** This page load. A refresh is a new tab, whose drafts are then the old one's. */
export const TAB = Math.random().toString(36).slice(2);

/** Hold a lock for as long as this page lives, so other tabs can tell that its drafts are in use. */
export function announceTab() {
  void navigator.locks?.request(PREFIX + TAB, () => new Promise(() => undefined)).catch(() => undefined);
}

/** Tabs that are open now, this one included. */
export async function openTabs(): Promise<Set<string>> {
  const held = (await navigator.locks?.query().catch(() => null))?.held ?? [];
  return new Set([TAB, ...held.flatMap((l) => (l.name?.startsWith(PREFIX) ? [l.name.slice(PREFIX.length)] : []))]);
}
