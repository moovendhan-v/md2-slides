import { beforeEach, describe, expect, it } from "vitest";
import { selectChanged, useWorkspace } from "../workspace";

const K = "acme/decks::a.md";
const ws = () => useWorkspace.getState();

describe("reloadFile", () => {
  beforeEach(() => {
    useWorkspace.setState({ files: {}, orig: {}, bases: {}, activeKey: K });
    ws().loadFile(K, "v1");
  });

  it("takes the remote version when there are no edits", () => {
    expect(ws().reloadFile(K, "v2")).toBe("updated");
    expect(ws().files[K]).toBe("v2");
    expect(selectChanged(ws())).toEqual([]);
  });

  it("keeps uncommitted edits when the remote is unchanged", () => {
    ws().setSource("mine");
    expect(ws().reloadFile(K, "v1")).toBe("kept");
    expect(ws().files[K]).toBe("mine");
  });

  it("keeps uncommitted edits and moves the base when the remote changed", () => {
    ws().setSource("mine");
    expect(ws().reloadFile(K, "v2")).toBe("conflict");
    expect(ws().files[K]).toBe("mine");
    expect(ws().orig[K]).toBe("v2");
    expect(selectChanged(ws())).toEqual([K]);
  });

  it("is clean when the remote already has the same edits", () => {
    ws().setSource("mine");
    expect(ws().reloadFile(K, "mine")).toBe("updated");
    expect(selectChanged(ws())).toEqual([]);
  });

  it("adds what others changed elsewhere", () => {
    ws().markPushed({ [K]: "a\n\nb\n" });
    ws().setSource("a mine\n\nb\n");
    expect(ws().reloadFile(K, "a\n\nb theirs\n")).toBe("merged");
    expect(ws().files[K]).toBe("a mine\n\nb theirs\n");
    expect(selectChanged(ws())).toEqual([K]);
  });

  it("does not undo a commit that GitHub does not show yet", () => {
    ws().reloadFile(K, "a\n\nb\n");
    ws().setSource("a1\n\nb\n");
    ws().markPushed({ [K]: "a1\n\nb\n" });
    ws().setSource("a1\n\nb2\n");
    expect(ws().reloadFile(K, "a\n\nb\n")).toBe("kept");
    expect(ws().files[K]).toBe("a1\n\nb2\n");
    expect(ws().reloadFile(K, "a1\n\nb\n")).toBe("kept");
  });

  it("does not undo what is in a pull request", () => {
    ws().reloadFile(K, "a\n\nb\n\nc\n");
    ws().setSource("a1\n\nb\n\nc\n");
    ws().markPushed({ [K]: "a1\n\nb\n\nc\n" }, true);
    ws().setSource("a1\n\nb2\n\nc\n");
    expect(ws().reloadFile(K, "a\n\nb\n\nc\n")).toBe("kept");
    // Someone else commits to the branch, then the pull request is merged.
    expect(ws().reloadFile(K, "a\n\nb\n\nc theirs\n")).toBe("merged");
    expect(ws().reloadFile(K, "a1\n\nb\n\nc theirs\n")).toBe("merged");
    expect(ws().files[K]).toBe("a1\n\nb2\n\nc theirs\n");
  });

  it("keeps a new, never pushed file", () => {
    useWorkspace.setState({ files: { [K]: "new" }, orig: {} });
    expect(ws().reloadFile(K, "remote")).toBe("conflict");
    expect(ws().files[K]).toBe("new");
  });

  it("discards edits and new files, and restores them", () => {
    ws().loadFile("a/b::x.md", "remote");
    ws().openFile("a/b::x.md");
    ws().setSource("edited");
    const added = ws().createFile("a/b", "new.md", "# New");
    const gone = ws().discard(["a/b::x.md", added]);
    expect(ws().files["a/b::x.md"]).toBe("remote");
    expect(ws().files[added]).toBeUndefined();
    expect(ws().paths["a/b"]).not.toContain("new.md");
    expect(ws().activeKey).toBe("");
    // A file edited again since is left alone; the other one comes back.
    ws().openFile("a/b::x.md");
    ws().setSource("newer");
    expect(ws().restore(gone)).toBe(1);
    expect(ws().files["a/b::x.md"]).toBe("newer");
    expect(ws().files[added]).toBe("# New");
    expect(ws().paths["a/b"]).toContain("new.md");
  });
});
