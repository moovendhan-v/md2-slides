import { describe, expect, it } from "vitest";
import { pageNumbers } from "../paging";

describe("pageNumbers", () => {
  it("shows every page when there are few", () => expect(pageNumbers(0, 3)).toEqual([0, 1, 2]));
  it("keeps first, last and neighbours", () => {
    expect(pageNumbers(0, 90)).toEqual([0, 1, 2, 3, 4, null, 89]);
    expect(pageNumbers(40, 90)).toEqual([0, null, 39, 40, 41, null, 89]);
    expect(pageNumbers(89, 90)).toEqual([0, null, 85, 86, 87, 88, 89]);
  });
  it("always includes the current page and never needs more than seven places", () => {
    for (let pages = 1; pages < 40; pages++)
      for (let p = 0; p < pages; p++) {
        const n = pageNumbers(p, pages);
        expect(n).toContain(p);
        expect(n.length).toBeLessThanOrEqual(7);
      }
  });
});
