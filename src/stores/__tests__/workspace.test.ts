import { beforeEach, describe, expect, it } from "vitest";
import { selectChanged, useWorkspace } from "../workspace";

const K = "acme/decks::a.md";
const ws = () => useWorkspace.getState();

describe("reloadFile", () => {
  beforeEach(() => {
    useWorkspace.setState({ files: {}, orig: {}, activeKey: K });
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

  it("keeps a new, never pushed file", () => {
    useWorkspace.setState({ files: { [K]: "new" }, orig: {} });
    expect(ws().reloadFile(K, "remote")).toBe("conflict");
    expect(ws().files[K]).toBe("new");
  });
});
