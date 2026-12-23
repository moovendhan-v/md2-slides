import { selectChanged, splitKey, type WorkspaceState } from "@/stores/workspace";

/** One uncommitted file, kept in this browser until it is on GitHub. */
export interface Draft {
  login: string;
  /** The browser tab that wrote it. */
  tab: string;
  /** `owner/repo::path`. */
  key: string;
  content: string;
  /** The GitHub version it was edited from; null for a new file. */
  base: string | null;
  branch: string;
  savedAt: number;
}

export interface DraftStore {
  all(): Promise<[id: string, draft: Draft][]>;
  put(entries: [id: string, draft: Draft][]): Promise<void>;
  remove(ids: string[]): Promise<void>;
}

/** Tabs write their own copies, so two tabs with the same deck never overwrite each other's. */
const draftId = (d: Pick<Draft, "login" | "tab" | "key">) => [d.login, d.tab, d.key].join("|");

type Files = Pick<WorkspaceState, "files" | "orig" | "repos">;

/** Mirrors a tab's uncommitted files into the store: writes what changed, removes what was pushed or discarded. */
export class DraftKeeper {
  private written = new Map<string, { content: string; base: string | null }>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private store: DraftStore, private login: string, private tab: string, private now = Date.now) {}

  /** Bring the store in line with the workspace. Runs one at a time; rejects when the browser can't save. */
  save(read: () => Files): Promise<void> {
    const run = this.queue.catch(() => undefined).then(() => this.sync(read()));
    this.queue = run;
    return run;
  }

  /** Edits that are not in the store yet. */
  unsaved(s: Files): [id: string, draft: Draft][] {
    const put: [string, Draft][] = [];
    for (const key of selectChanged(s)) {
      const content = s.files[key];
      const base = s.orig[key] ?? null;
      const w = this.written.get(key);
      if (w && w.content === content && w.base === base) continue;
      const branch = s.repos.find((r) => r.id === splitKey(key).repo)?.branch ?? "main";
      put.push([draftId({ login: this.login, tab: this.tab, key }), { login: this.login, tab: this.tab, key, content, base, branch, savedAt: this.now() }]);
    }
    return put;
  }

  private async sync(s: Files) {
    const changed = new Set(selectChanged(s));
    const put = this.unsaved(s);
    // Only files this tab wrote: another tab's drafts, and ones not restored yet, are not ours to remove.
    const gone = [...this.written.keys()].filter((k) => !changed.has(k));
    if (put.length) await this.store.put(put);
    for (const [, d] of put) this.written.set(d.key, { content: d.content, base: d.base });
    if (gone.length) await this.store.remove(gone.map((key) => draftId({ login: this.login, tab: this.tab, key })));
    gone.forEach((k) => this.written.delete(k));
  }
}

export interface Recovered {
  /** The newest draft of each file. */
  latest: Draft[];
  /** Different, older versions of the same files, left by other tabs. */
  older: Draft[];
  /** Every stored entry behind them. */
  ids: string[];
}

/** Drafts left by tabs that are no longer open (closed, refreshed or crashed). */
export function recoverable(entries: [string, Draft][], login: string, openTabs: ReadonlySet<string>): Recovered {
  const mine = entries.filter(([, d]) => d.login === login && !openTabs.has(d.tab)).sort((a, b) => b[1].savedAt - a[1].savedAt);
  const latest = new Map<string, Draft>();
  const older: Draft[] = [];
  for (const [, d] of mine) {
    const newest = latest.get(d.key);
    if (!newest) latest.set(d.key, d);
    else if (d.content !== newest.content && !older.some((o) => o.key === d.key && o.content === d.content)) older.push(d);
  }
  return { latest: [...latest.values()], older, ids: mine.map(([id]) => id) };
}
