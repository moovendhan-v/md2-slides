import { describe, expect, it } from "vitest";
import { keepKeys, type Keyed } from "@/domain/deck/units";
import { moveSlideAt } from "@/domain/source/outline-edit";
import { diagramDeck } from "@/domain/source/diagram-deck";

const start = (s: string): Keyed[] => [...s].map((text, i) => ({ key: i + 1, text }));
const keys = (before: string, after: string) => keepKeys(start(before), [...after]).map((k) => k.key).join(" ");

describe("which slide is which after an edit", () => {
  it("follows moved, added, removed and edited slides", () => {
    expect(keys("ABCD", "BCAD")).toBe("2 3 1 4");
    expect(keys("ABC", "ANBC")).toBe("1 4 2 3");
    expect(keys("ABC", "AC")).toBe("1 3");
    expect(keys("ABC", "AXC")).toBe("1 2 3");
    expect(keys("AAB", "ABA")).toBe("1 3 2");
    expect(keys("AB", "XNB")).toBe("1 3 2");
  });
  it("never gives a key twice", () => {
    for (const [a, b] of [["", "AB"], ["ABAB", "BBAAX"], ["AAAA", "A"], ["ABC", "XYZW"]]) {
      const k = keepKeys(start(a), [...b]).map((x) => x.key);
      expect(new Set(k).size).toBe(b.length);
    }
  });
});

describe("moving a slide by its line", () => {
  const src = "---\ntitle: T\n---\n# A\n\n---\n# B\ntext\n\n---\n# C\n";
  it("leaves what is written inside a slide alone", () => {
    expect(moveSlideAt("^ K\n# A\ntext\n---\n# B\n- x\n\n\n- y\n", 0, 4).src).toBe("# B\n- x\n\n\n- y\n\n---\n\n^ K\n# A\ntext\n");
  });
  it("moves it and says where it is", () => {
    const r = moveSlideAt(src, 3, 10);
    expect([...r.src.matchAll(/^# (.)/gm)].map((m) => m[1]).join("")).toBe("BCA");
    expect(r.src.split("\n").slice(r.line).join("\n").trim()).toBe("# A");
    expect(r.src.startsWith("---\ntitle: T\n---\n")).toBe(true);
  });
});

describe("a diagram as a deck", () => {
  it("names the file after it", () => {
    expect(diagramDeck("  Café: orders & más ", "A -> B\n\n")).toMatchObject({ id: "cafe-orders-mas", md: "## Café: orders & más\n```arch\nA -> B\n```" });
    expect(diagramDeck(" ", "A").id).toBe("untitled-diagram");
    expect(diagramDeck("🎉", "A").id).toBe("diagram");
  });
});
