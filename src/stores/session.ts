import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ExpiryKey } from "@/domain/share/payload";
import type { SourceView } from "./editor";
import { migrateLocalStorageKey } from "@/lib/storage";

export type ViewId = "document" | "split" | "canvas" | "strip" | "all" | "markdown" | "components";

/** Share-link options (the password is never persisted). */
export interface ShareSettings {
  exp: ExpiryKey;
  notes: boolean;
  download: boolean;
  present: boolean;
}

// Keep preferences from before the rename (Slidewise → md2slides); runs before the store hydrates.
migrateLocalStorageKey("slidewise-prefs", "md2slides-prefs");

const DEFAULT_SHARE: ShareSettings = { exp: "7d", notes: false, download: true, present: false };

/** The slide gets a little more room than the text. */
export const DEFAULT_SPLIT = 40;

interface SessionState {
  /** User preferences (repo visibility, workflow toggles). */
  prefs: Record<string, boolean>;
  /** Repositories the user chose to work with, per GitHub login. */
  selectedRepos: Record<string, string[]>;
  /** Width of the Markdown pane in Split view, in percent. */
  splitPct: number;
  /** Text size in the Markdown pane, in percent. */
  textPct: number;
  /** How the editor was last arranged, and how each part of it is shown. Unset: the defaults of the place it runs in. */
  view: ViewId | undefined;
  writeView: SourceView | undefined;
  splitView: SourceView | undefined;
  slidesView: "canvas" | "strip" | undefined;
  /** The Markdown and notes under the slide, on the canvas. */
  drawer: boolean;
  drawerHeight: number;
  share: ShareSettings;
  commitMessage: string;
  set: (patch: Partial<Omit<SessionState, "set" | "togglePref" | "setShare" | "selectRepos">>) => void;
  selectRepos: (login: string, ids: string[]) => void;
  togglePref: (key: string, fallback: boolean) => void;
  setShare: (patch: Partial<ShareSettings>) => void;
}

/**
 * Per-browser preferences. Authentication itself lives in the server's
 * encrypted httpOnly cookie and is read through `useMeQuery`.
 */
export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      prefs: {},
      selectedRepos: {},
      splitPct: DEFAULT_SPLIT,
      textPct: 100,
      view: undefined,
      writeView: undefined,
      splitView: undefined,
      slidesView: undefined,
      drawer: true,
      drawerHeight: 220,
      share: DEFAULT_SHARE,
      commitMessage: "Update slides",
      set: (patch) => set(patch),
      togglePref: (key, fallback) => set((s) => ({ prefs: { ...s.prefs, [key]: !(s.prefs[key] ?? fallback) } })),
      setShare: (patch) => set((s) => ({ share: { ...s.share, ...patch } })),
      selectRepos: (login, ids) => set((s) => ({ selectedRepos: { ...s.selectedRepos, [login]: ids } })),
    }),
    {
      name: "md2slides-prefs",
      version: 1,
      partialize: (s) => ({ prefs: s.prefs, share: s.share, selectedRepos: s.selectedRepos, splitPct: s.splitPct, textPct: s.textPct, view: s.view, writeView: s.writeView, splitView: s.splitView, slidesView: s.slidesView, drawer: s.drawer, drawerHeight: s.drawerHeight }),
      // v0 stored settings for the old mock share dialog.
      migrate: (state, version) => ({ ...(state as object), ...(version < 1 ? { share: DEFAULT_SHARE } : {}) }) as SessionState,
    },
  ),
);

export const pref = (prefs: Record<string, boolean>, key: string, fallback: boolean) => prefs[key] ?? fallback;
