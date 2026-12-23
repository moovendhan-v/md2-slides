import { beforeEach, describe, expect, it } from "vitest";
import { restoreDrafts } from "@/features/drafts/restore";
import { ApiError } from "@/services/git/github-provider";
import { useRepoHost } from "@/stores/repo-host";
import { selectChanged, useWorkspace } from "@/stores/workspace";
import { DraftKeeper, recoverable, type Draft, type DraftStore } from "../keeper";

const A = "acme/decks::decks/a.md";
const N = "acme/decks::decks/new.md";
const ws = useWorkspace.getState;

function memory() {
  const map = new Map<string, Draft>();
  let writes = 0;
  const store: DraftStore = {
    all: async () => [...map],
    put: async (l) => l.forEach(([id, d]) => (writes++, map.set(id, d))),
    remove: async (ids) => ids.forEach((id) => map.delete(id)),
  };
  return { store, map, writes: () => writes, drafts: () => [...map.values()] };
}

const reset = () => {
  useWorkspace.setState({ files: {}, orig: {}, paths: {}, activeKey: "", repos: [{ id: "acme/decks", branch: "main", private: false, canPush: true, pushedAt: "" }] });
  ws().loadFile(A, "v1");
  ws().openFile(A);
};
beforeEach(reset);

describe("saving drafts", () => {
  it("keeps edited and new files, and drops them once pushed or undone", async () => {
    const m = memory();
    const k = new DraftKeeper(m.store, "me", "t1");
    await k.save(ws);
    expect(m.drafts()).toEqual([]);
    ws().setSource("v2");
    ws().putFile(N, "new");
    await k.save(ws);
    expect(m.drafts().map((d) => [d.key, d.content, d.base])).toEqual([[A, "v2", "v1"], [N, "new", null]]);
    await k.save(ws);
    expect(m.writes()).toBe(2);
    ws().markPushed({ [A]: "v2" });
    ws().discard([N]);
    await k.save(ws);
    expect(m.drafts()).toEqual([]);
  });

  it("never removes what another tab wrote", async () => {
    const m = memory();
    ws().setSource("other tab");
    await new DraftKeeper(m.store, "me", "t1").save(ws);
    reset();
    await new DraftKeeper(m.store, "me", "t2").save(ws);
    expect(m.drafts()).toHaveLength(1);
  });

  it("tries again after the browser refused", async () => {
    const m = memory();
    const put = m.store.put;
    m.store.put = () => Promise.reject(new Error("quota"));
    const k = new DraftKeeper(m.store, "me", "t1");
    ws().setSource("v2");
    await expect(k.save(ws)).rejects.toThrow("quota");
    m.store.put = put;
    await k.save(ws);
    expect(m.drafts()).toHaveLength(1);
  });
});

const draft = (over: Partial<Draft>): Draft => ({ login: "me", tab: "old", key: A, content: "mine", base: "v1", branch: "main", savedAt: 1, ...over });

describe("finding drafts", () => {
  it("takes the newest of each file, from closed tabs and this account only", () => {
    const list: [string, Draft][] = [
      ["1", draft({ content: "first", savedAt: 1 })],
      ["2", draft({ tab: "old2", content: "second", savedAt: 2 })],
      ["3", draft({ tab: "open", content: "still being edited", savedAt: 9 })],
      ["4", draft({ login: "someone", content: "not mine", savedAt: 9 })],
    ];
    const r = recoverable(list, "me", new Set(["open"]));
    expect(r.latest.map((d) => d.content)).toEqual(["second"]);
    expect(r.older.map((d) => d.content)).toEqual(["first"]);
    expect(r.ids).toEqual(["2", "1"]);
  });
});

describe("restoring drafts", () => {
  const github = (files: Record<string, string>, fail?: Error) =>
    useRepoHost.setState({
      host: {
        loadImage: async () => undefined,
        readText: async (key) => {
          if (fail) throw fail;
          if (files[key] == null) throw new ApiError(404, "Not Found");
          ws().loadFile(key, files[key]);
          return files[key];
        },
      },
    });
  beforeEach(() => useWorkspace.setState({ files: {}, orig: {}, paths: {}, activeKey: "" }));

  it("brings edits back as uncommitted changes", async () => {
    github({ [A]: "v1" });
    expect(await restoreDrafts({ latest: [draft({}), draft({ key: N, content: "new", base: null })], older: [] })).toEqual({ restored: [A, N], conflicts: [] });
    expect(ws().files[A]).toBe("mine");
    expect(ws().orig[A]).toBe("v1");
    expect(selectChanged(ws())).toEqual([A, N]);
  });
  it("points out files that changed on GitHub since", async () => {
    github({ [A]: "v2 by a colleague" });
    expect((await restoreDrafts({ latest: [draft({})], older: [] })).conflicts).toEqual([A]);
    expect(ws().orig[A]).toBe("v2 by a colleague");
  });
  it("works offline and for deleted files, and skips what is on GitHub already", async () => {
    github({}, new Error("offline"));
    expect((await restoreDrafts({ latest: [draft({})], older: [] })).conflicts).toEqual([]);
    expect(ws().orig[A]).toBe("v1");
    useWorkspace.setState({ files: {}, orig: {}, paths: {} });
    github({});
    await restoreDrafts({ latest: [draft({})], older: [] });
    expect(ws().files[A]).toBe("mine");
    useWorkspace.setState({ files: {}, orig: {}, paths: {} });
    github({ [A]: "mine" });
    expect((await restoreDrafts({ latest: [draft({})], older: [] })).restored).toEqual([]);
  });
  it("keeps both when the file was edited again, or two tabs left different versions", async () => {
    github({ [A]: "v1" });
    ws().loadFile(A, "v1");
    ws().putFile(A, "typed just now");
    const r = await restoreDrafts({ latest: [draft({})], older: [draft({ content: "older" })] });
    expect(ws().files[A]).toBe("typed just now");
    expect(r.restored.map((k) => ws().files[k]).sort()).toEqual(["mine", "older"]);
  });
});
