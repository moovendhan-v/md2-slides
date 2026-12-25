import { create } from "zustand";
import { useWorkspace } from "./workspace";

interface HistoryState {
  /** The deck before each change, the last one at the end. */
  past: string[];
  future: string[];
  /** Changes with the same group are taken back together (typing in one text of a slide). */
  group: string | null;
  setGroup: (group: string | null) => void;
  undo: () => void;
  redo: () => void;
}

const LIMIT = 200;
/** Typing goes on as one step while no longer pause than this is made. */
const PAUSE = 1000;

/**
 * Undo for the open deck, whichever way it was changed: on the slides, in the design panel or as text.
 * The text boxes keep the browser's own undo while they have the focus.
 */
export const useHistory = create<HistoryState>((set, get) => ({
  past: [],
  future: [],
  group: null,
  setGroup: (group) => set({ group }),
  undo: () => {
    const { past, future } = get();
    const now = current();
    // A change that was cancelled leaves a step that changes nothing.
    const at = past.findLastIndex((x) => x !== now);
    if (at < 0) return;
    set({ past: past.slice(0, at), future: [...future, now] });
    go(past[at]);
  },
  redo: () => {
    const { past, future } = get();
    const now = current();
    const at = future.findLastIndex((x) => x !== now);
    if (at < 0) return;
    set({ past: [...past, now], future: future.slice(0, at) });
    go(future[at]);
  },
}));

const current = () => {
  const s = useWorkspace.getState();
  return s.files[s.activeKey] ?? "";
};

let going = false;
function go(src: string) {
  going = true;
  useWorkspace.getState().setSource(src);
  going = false;
  last = { at: 0, typed: false, group: null };
}

let last: { at: number; typed: boolean; group: string | null } = { at: 0, typed: false, group: null };

useWorkspace.subscribe((s, prev) => {
  const key = s.activeKey;
  if (key !== prev.activeKey) {
    last = { at: 0, typed: false, group: null };
    return useHistory.setState({ past: [], future: [] });
  }
  const [now, before] = [s.files[key], prev.files[key]];
  if (going || now === before || now === undefined || before === undefined) return;
  // A newer version from GitHub: going back to before it would undo the work of others.
  if (s.orig[key] !== prev.orig[key]) return useHistory.setState({ past: [], future: [] });
  const { group, past } = useHistory.getState();
  const size = Math.abs(now.length - before.length);
  const typed = size > 0 && size <= 2;
  const goesOn = past.length > 0 && (group ? group === last.group : !last.group && typed && last.typed && Date.now() - last.at < PAUSE);
  last = { at: Date.now(), typed, group };
  useHistory.setState({ future: [], ...(goesOn ? {} : { past: [...past, before].slice(-LIMIT) }) });
});
