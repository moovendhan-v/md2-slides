import { create } from "zustand";

export type View = "editor" | "studio" | "templates" | "playground" | "repo" | "profile";
export type Modal = "palette" | "commit" | "ai" | "newSlide" | "share" | "export" | "repos" | "shortcuts" | "brand" | "signOut" | "import" | "phone" | "diagram" | null;
export type CustomTab = "style" | "canvas" | "type" | "slide" | "motion" | "deck";

interface UiState {
  view: View;
  repoView: string | null;
  sidebarOpen: boolean;
  /** Outside the editor: what the user last chose. A deck always starts with the icons only. */
  sidebarWide: boolean;
  customOpen: boolean;
  /** Comments of the team, in the place of the design panel. */
  commentsOpen: boolean;
  /** The elements to drag onto a slide, in the same place. */
  partsOpen: boolean;
  customTab: CustomTab;
  /** Narrow screens show one pane at a time. */
  pane: "editor" | "preview";
  /** Wide screens: which of the two panes are open (at least one always is). */
  sourceOn: boolean;
  previewOn: boolean;
  /** One slide with the row of pages along the bottom; off, all slides below each other. */
  pagesOn: boolean;
  /** Size of the one slide shown, in percent of the pane. 100 fits. */
  slideZoom: number;
  modal: Modal;
  width: number;
  printing: boolean;
  setView: (view: View, repoView?: string | null) => void;
  set: (patch: Partial<Omit<UiState, "set" | "setView" | "openModal" | "closeModal" | "toggleSidebar">>) => void;
  openModal: (m: Exclude<Modal, null>) => void;
  closeModal: () => void;
  toggleSidebar: () => void;
}

const PANELS = ["customOpen", "commentsOpen", "partsOpen"] as const;

export const useUi = create<UiState>((set) => ({
  view: "repo",
  repoView: null,
  sidebarOpen: true,
  sidebarWide: true,
  customOpen: true,
  commentsOpen: false,
  partsOpen: false,
  customTab: "style",
  pane: "editor",
  sourceOn: true,
  previewOn: true,
  pagesOn: true,
  slideZoom: 100,
  modal: null,
  width: 1400,
  printing: false,
  setView: (view, repoView) => set((s) => ({ view, repoView: repoView === undefined ? s.repoView : repoView, sidebarOpen: s.width > 760 && view !== "editor" && s.sidebarWide })),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen, ...(s.view !== "editor" && s.width > 760 ? { sidebarWide: !s.sidebarOpen } : {}) })),
  // One panel beside the slides at a time.
  set: (patch) => {
    const opened = PANELS.find((p) => patch[p]);
    set({ ...patch, ...(opened && Object.fromEntries(PANELS.filter((p) => p !== opened).map((p) => [p, false]))) });
  },
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
}));

export const useIsNarrow = () => useUi((s) => s.width < 1000);
