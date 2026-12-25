import { create } from "zustand";
import { mergeText } from "@/domain/source/merge";
import { formatSource } from "@/domain/source/slides";
import type { Repo } from "@/services/git/types";

/** Files are addressed as `${repoId}::${path}`. */
export const fileKey = (repo: string, path: string) => `${repo}::${path}`;
export const splitKey = (key: string) => {
  const [repo = "", path = ""] = key.split("::");
  return { repo, path };
};

/** `merged`: edits kept, with what changed in the remote version added. `conflict`: edits kept, and the same lines changed there. */
export type ReloadResult = "updated" | "kept" | "merged" | "conflict";

/** Working copies taken away by `discard`, to put back with `restore`. */
export type Discarded = Record<string, string>;

/**
 * Local working copy of the user's repositories. Everything is loaded lazily
 * from GitHub: the repo list at sign-in, a repo's file tree when it is
 * expanded, and a file's content when it is opened.
 */
export interface WorkspaceState {
  repos: Repo[];
  /** Working copy and last pushed content per loaded file. */
  files: Record<string, string>;
  orig: Record<string, string>;
  /**
   * The version on the branch that the edits of a file started from, to merge with, where that isn't `orig`
   * (which is also what went into a pull request); and the one before it, which GitHub may still answer
   * with just after a commit.
   */
  bases: Record<string, { text: string; before?: string }>;
  /** All file paths per repo, once its tree has been fetched. */
  paths: Record<string, string[]>;
  activeKey: string;
  expanded: Record<string, boolean>;
  setRepos: (repos: Repo[]) => void;
  setBranch: (repoId: string, branch: string) => void;
  setPaths: (repo: string, paths: string[]) => void;
  /** Add fetched content (never overwrites local edits). */
  loadFile: (key: string, content: string) => void;
  /**
   * Take the latest remote version of a file. Uncommitted edits are never replaced: the file keeps
   * them, with the changes of others merged in where they touch other lines, and its base moves.
   */
  reloadFile: (key: string, content: string) => ReloadResult;
  setSource: (value: string) => void;
  updateSource: (fn: (src: string) => string) => void;
  openFile: (key: string) => void;
  createFile: (repo: string, path: string, content: string) => string;
  /** Add or replace a file that is not the open deck (an image, the brand kit). */
  putFile: (key: string, content: string) => void;
  /** `pushed`: the content that was sent, by key. Edits made during the push stay uncommitted. `asPullRequest`: the branch itself is as it was. */
  markPushed: (pushed: Record<string, string>, asPullRequest?: boolean) => void;
  /** Go back to the last version from GitHub. Files that were never pushed are removed. */
  discard: (keys: string[]) => Discarded;
  /** Undo `discard`. Files edited or created again since are left alone. Returns how many came back. */
  restore: (gone: Discarded) => number;
  toggleExpanded: (id: string, value?: boolean) => void;
}

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  repos: [],
  files: {},
  orig: {},
  bases: {},
  paths: {},
  activeKey: "",
  expanded: {},
  setRepos: (repos) => set({ repos }),
  setBranch: (repoId, branch) =>
    set((s) => ({
      repos: s.repos.map((r) => (r.id === repoId ? { ...r, branch } : r)),
    })),
  setPaths: (repo, paths) =>
    set((s) => {
      // Keep locally created files that are not on GitHub yet.
      const local = (s.paths[repo] ?? []).filter((p) => !paths.includes(p) && s.orig[fileKey(repo, p)] == null && s.files[fileKey(repo, p)] != null);
      return { paths: { ...s.paths, [repo]: [...paths, ...local] } };
    }),
  loadFile: (key, content) =>
    set((s) => (s.files[key] != null ? s : { files: { ...s.files, [key]: content }, orig: { ...s.orig, [key]: content } })),
  reloadFile: (key, content) => {
    const { files, orig, bases } = get();
    const local = files[key];
    const edited = local != null && local !== orig[key] && local !== content;
    const base = bases[key] ?? { text: orig[key] };
    // What we committed over: an old answer, not a change by someone else. Merging it would undo that commit.
    const stale = base.before !== undefined && (content === base.before || content === formatSource(base.before));
    const changed = edited && !stale && content !== base.text;
    const merged = changed && base.text != null && !content.startsWith("data:") ? mergeText(base.text, local, content) : null;
    if (!stale) set({ bases: { ...bases, [key]: { text: content } } });
    set({ files: edited ? (merged === null ? files : { ...files, [key]: merged }) : { ...files, [key]: content }, orig: { ...orig, [key]: content } });
    if (!edited) return "updated";
    return !changed ? "kept" : merged === null ? "conflict" : "merged";
  },
  setSource: (value) => set((s) => (s.activeKey ? { files: { ...s.files, [s.activeKey]: value } } : s)),
  updateSource: (fn) => set((s) => (s.activeKey ? { files: { ...s.files, [s.activeKey]: fn(s.files[s.activeKey] ?? "") } } : s)),
  openFile: (key) => set({ activeKey: key }),
  createFile: (repo, base, content) => {
    const s = get();
    const stem = base.replace(/\.md$/, "");
    const taken = (p: string) => s.files[fileKey(repo, p)] != null || (s.paths[repo] ?? []).includes(p);
    let path = `${stem}.md`;
    for (let n = 2; taken(path); n++) path = `${stem}-${n}.md`;
    const key = fileKey(repo, path);
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    set({
      files: { ...s.files, [key]: content },
      paths: { ...s.paths, [repo]: [...(s.paths[repo] ?? []), path] },
      expanded: { ...s.expanded, [repo]: true, ...(dir ? { [fileKey(repo, dir)]: true } : {}) },
      activeKey: key,
    });
    return key;
  },
  putFile: (key, content) =>
    set((s) => {
      const { repo, path } = splitKey(key);
      const paths = s.paths[repo] ?? [];
      return { files: { ...s.files, [key]: content }, paths: paths.includes(path) ? s.paths : { ...s.paths, [repo]: [...paths, path] } };
    }),
  markPushed: (pushed, asPullRequest) =>
    set((s) => {
      const bases = { ...s.bases };
      for (const [k, text] of Object.entries(pushed)) {
        const before = bases[k]?.text ?? s.orig[k];
        if (!asPullRequest) bases[k] = { text, before };
        else if (before != null) bases[k] ??= { text: before };
      }
      return { orig: { ...s.orig, ...pushed }, bases };
    }),
  discard: (keys) => {
    const s = get();
    const gone: Discarded = {};
    const files = { ...s.files };
    const paths = { ...s.paths };
    for (const k of keys) {
      if (files[k] == null || files[k] === s.orig[k]) continue;
      gone[k] = files[k];
      if (s.orig[k] != null) files[k] = s.orig[k];
      else {
        delete files[k];
        const { repo, path } = splitKey(k);
        paths[repo] = (paths[repo] ?? []).filter((p) => p !== path);
      }
    }
    set({ files, paths, activeKey: files[s.activeKey] == null ? "" : s.activeKey });
    return gone;
  },
  restore: (gone) => {
    const s = get();
    const back = Object.keys(gone).filter((k) => s.files[k] === s.orig[k]);
    const paths = { ...s.paths };
    for (const k of back) {
      const { repo, path } = splitKey(k);
      if (!(paths[repo] ?? []).includes(path)) paths[repo] = [...(paths[repo] ?? []), path];
    }
    set({ files: { ...s.files, ...Object.fromEntries(back.map((k) => [k, gone[k]])) }, paths });
    return back.length;
  },
  toggleExpanded: (id, value) => set((s) => ({ expanded: { ...s.expanded, [id]: value ?? !s.expanded[id] } })),
}));

/** Keys whose working copy differs from the pushed version (including new files). */
export const selectChanged = (s: Pick<WorkspaceState, "files" | "orig">) => Object.keys(s.files).filter((k) => s.files[k] !== s.orig[k]);

export const useActiveSource = () => useWorkspace((s) => s.files[s.activeKey] ?? "");
