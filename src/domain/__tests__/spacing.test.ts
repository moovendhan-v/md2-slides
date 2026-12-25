import { describe, expect, it } from "vitest";
import { columnShares } from "@/domain/deck/slide-frame";
import { pullColumn, readPad, settle, writePad } from "@/domain/deck/spacing";

describe("spacing of a slide", () => {
  it("is read like CSS and written as short as it goes", () => {
    for (const [text, sides] of [["4", [4, 4, 4, 4]], ["4 6", [4, 6, 4, 6]], ["4 6 2", [4, 6, 2, 6]], ["4 6 2 8.4", [4, 6, 2, 8.4]]] as const) {
      expect(readPad(text, [1, 1, 1, 1])).toEqual(sides);
      expect(writePad([...sides])).toBe(text);
    }
    expect(readPad("wide", [1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
  });
  it("settles on round sizes, and on that of the other side", () => {
    expect(settle(5.13, 0, 20)).toBe(5.2);
    expect(settle(5.4, 0, 20, 5.6)).toBe(5.6);
    expect(settle(-3, 0, 20)).toBe(0);
  });
  it("shares the width between two columns, and leaves the third", () => {
    expect(pullColumn([300, 300], 0, 11)).toBe("60 40");
    expect(pullColumn([300, 300], 0, 1)).toBe("50 50");
    expect(pullColumn([200, 200, 400], 0, -90)).toBe("10 40 50");
    expect(columnShares("60 40", 2)).toEqual([60, 40]);
    // Written for another number of columns, or not widths at all.
    expect(columnShares("60 40", 3)).toEqual([]);
    expect(columnShares("a b", 2)).toEqual([]);
  });
});
