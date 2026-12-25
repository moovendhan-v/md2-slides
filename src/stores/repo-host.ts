import { create } from "zustand";

/**
 * Loads files of the deck's repository on demand. The app registers a GitHub-backed one; embeds
 * and the player have none, and show image paths as they are.
 */
export interface RepoHost {
  /** Load an image into the workspace as a data URL. Safe to call repeatedly; never rejects. */
  loadImage: (key: string) => Promise<void>;
  /** Read a text file, from the workspace when it is there. Null when it can't be read. */
  readText: (key: string) => Promise<string | null>;
}

/** Loads a file with data into the workspace, from the first of the paths that has it. Tells whether there was one; never rejects. */
export type LoadData = (repo: string, candidates: string[]) => Promise<boolean>;

/** `loadData` is apart from the rest: VS Code reads data from its folder, but has no repository to store in. */
export const useRepoHost = create<{ host: RepoHost | null; loadData: LoadData | null }>(() => ({ host: null, loadData: null }));
