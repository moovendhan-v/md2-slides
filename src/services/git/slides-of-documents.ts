import { putSlides, slidesIn } from "@/domain/source/parts";
import type { GitProvider } from "./types";

const STORE = "md2-slides:documents";
const isMarkdown = (path: string) => /\.md$/i.test(path);

/** Paths that were read as the slides of a document. They outlast a reload, as unsaved edits do. */
const known = {
  all(): Set<string> {
    try {
      return new Set(JSON.parse(localStorage.getItem(STORE) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  },
  set(key: string, on: boolean) {
    const all = this.all();
    if (all.has(key) === on) return;
    if (on) all.add(key);
    else all.delete(key);
    try {
      localStorage.setItem(STORE, JSON.stringify([...all].slice(-200)));
    } catch {
      // Without storage a reload forgets it; the document is still read again before each commit.
    }
  },
};
export const isDocument = (repo: string, path: string) => known.all().has(`${repo}::${path}`);

/**
 * A document with slides in it is a deck of just those slides here. A commit puts them into the document as it is
 * on GitHub at that moment. `edited` tells whether a file has changes that are not committed.
 */
export function withSlidesOfDocuments(git: GitProvider, edited: (repo: string, path: string) => boolean): GitProvider {
  const gone = (path: string) => new Error(`The slides were taken out of ${path} on GitHub. Copy yours, then discard the changes and open the file again.`);
  return {
    listRepos: () => git.listRepos(),
    listBranches: (repo) => git.listBranches(repo),
    listPaths: (repo, branch) => git.listPaths(repo, branch),
    readImage: (repo, path, ref) => git.readImage(repo, path, ref),
    submitCommunity: (s) => git.submitCommunity(s),
    async readFile(repo, path, ref) {
      const text = await git.readFile(repo, path, ref);
      if (!isMarkdown(path)) return text;
      const slides = slidesIn(text);
      if (slides === null && isDocument(repo, path) && edited(repo, path)) throw gone(path);
      known.set(`${repo}::${path}`, slides !== null);
      return slides ?? text;
    },
    async commit(req) {
      const changes = await Promise.all(
        req.changes.map(async (c) => {
          // A whole document, from a draft made before its slides were edited on their own.
          if (!isMarkdown(c.path) || slidesIn(c.content) !== null) return c;
          const document = isDocument(req.repo, c.path);
          const now = await git.readFile(req.repo, c.path, req.branch).catch((e: unknown) => {
            if (document) throw e;
            return "";
          });
          const content = putSlides(now, c.content);
          if (content === null && document) throw gone(c.path);
          return content === null ? c : { ...c, content };
        }),
      );
      return git.commit({ ...req, changes });
    },
  };
}
