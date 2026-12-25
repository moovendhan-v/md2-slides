import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadNodeEngine } from "@/engine/node";
import { toNumber } from "@/domain/deck/csv";
import { fillTable, gridChart, gridMarkdown, limit, pasteGrid, readTsv, square, tidy, tsvGrid } from "@/domain/source/paste-table";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
const blocks = (src: string) => engine.parse(src).slides.flatMap((s) => s.groups.flat());
const SALES = square([["City", "2023", "2024"], ["Berlin", "1,200", "1,450"], ["Paris", "900", "1,100"]]);
const TABLE = "| City | 2023 | 2024 |\n|---|---|---|\n| Berlin | 1,200 | 1,450 |\n| Paris | 900 | 1,100 |";
/** `^` is the caret. */
const paste = (text: string, grid = SALES) => {
  const at = text.indexOf("^");
  return pasteGrid(text.replace("^", ""), at, at, grid);
};

describe("reading cells", () => {
  it("text of a spreadsheet, with line breaks and quotes in cells", () => {
    expect(readTsv('a\t"two\nlines"\r\n"say ""hi"""\t"New" offer\r\n')).toEqual([["a", "two\nlines"], ['say "hi"', '"New" offer']]);
    expect(readTsv("a\t\tb\n")).toEqual([["a", "", "b"]]);
    expect(readTsv("a\t")).toEqual([["a", ""]]);
  });
  it("a text with a tab in it is no table", () => {
    expect(tsvGrid("all:\n\tgo build\n\tgo test")).toBeNull();
    expect(tsvGrid("one\ttwo")).toBeNull();
    expect(tsvGrid("plain text")).toBeNull();
    expect(tsvGrid("a\tb\n1\t2")?.rows).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("leaves empty edges and more than fits out", () => {
    expect(tidy(square([["", "", ""], ["", "a", "b"], ["", "", "c"]])).rows).toEqual([["a", "b"], ["", "c"]]);
    const big = limit(square(Array.from({ length: 103 }, () => Array(13).fill("x"))));
    expect([big.grid.rows.length, big.grid.rows[0].length, big.left]).toEqual([100, 12, "3 rows and 1 column"]);
  });
  it("numbers as different countries write them", () => {
    const cases: [string, number | null][] = [["1,200", 1200], ["$1,200.50", 1200.5], ["1.200,50 €", 1200.5], ["12%", 12], ["1,5", 1.5], ["1.234.567", 1234567], ["12,34,567", 1234567], ["1 200", 1200], ["-5", -5], ["Q1", null], ["1.2M", null], ["", null], ["2024-01-02", null]];
    for (const [text, n] of cases) expect(toNumber(text), text).toBe(n);
  });
});

describe("writing a table", () => {
  it("the first row is the head", () => expect(gridMarkdown(SALES)).toEqual({ md: TABLE, what: "table" }));

  it("cells read as they did, whatever is in them", () => {
    const cells = ["a|b", "${x}", "2**3**4", "wide {w=2}", "---", "- item", "# no title", "```", ":::", "---"];
    const md = gridMarkdown(square([["Name", "Value"], ...cells.map((c, i) => [`r${i}`, c]), ["---", "---"], ["end", "x"]])).md;
    const [b, ...more] = blocks(md);
    expect(more).toEqual([]);
    expect(b.tableRows!.map((r) => r[1])).toEqual(["a/b", "$ {x}", "2* *3* *4", "wide (w=2)", "–", "- item", "# no title", "```", ":::", "–", "–", "x"]);
  });
  it("numbers without names above them get an empty head", () => {
    expect(gridMarkdown(square([["Berlin", "12"], ["Paris", "9"]])).md).toBe("|   |   |\n|---|---|\n| Berlin | 12 |\n| Paris | 9 |");
    expect(blocks(gridMarkdown(square([["Berlin", "12"], ["Paris", "9"]])).md)[0].tableRows).toHaveLength(2);
  });
  it("keeps bold cells, unless everything is bold", () => {
    const rows = [["Item", "Cost"], ["Rent", "10"], ["Total", "10"]];
    expect(gridMarkdown(square(rows, [[true, true], [false, false], [true, true]])).md).toContain("| Total | **10** |");
    expect(gridMarkdown(square(rows, rows.map(() => [true, true]))).md).not.toContain("**");
  });
  it("long texts get a wider column", () => {
    expect(gridMarkdown(square([["Id", "What we agreed on"], ["1", "Send the offer to the customer by Friday"]])).md).toMatch(/^\| Id \| What we agreed on \{w=3\} \|/);
  });
  it("one column is a list, one cell a text", () => {
    expect(gridMarkdown(square([["Milk"], ["Bread"]]))).toEqual({ md: "- Milk\n- Bread", what: "list" });
    expect(gridMarkdown(square([["# Hello"]]))).toEqual({ md: "– # Hello", what: "text" });
  });
});

describe("as a chart", () => {
  it("one series, several, and over time", () => {
    expect(gridChart(square([["City", "Sales"], ["Berlin", "$1,200"], ["Paris", "900"], ["Total", "2,100"]]))).toBe("### Sales\n\n:::chart style=column\n- Berlin | 1200\n- Paris | 900\n:::");
    expect(gridChart(SALES)).toBe(":::csv style=column\nCity,2023,2024\nBerlin,1200,1450\nParis,900,1100\n:::");
    expect(gridChart(square([["Month", "A", "B"], ["Jan", "1", "2"], ["Feb", "2", "3"], ["Mar", "3", "4"], ["Apr", "4", "5"]]))).toMatch(/^:::csv style=line/);
  });
  it("not where it would show nothing sensible", () => {
    expect(gridChart(square([["Name", "Role"], ["Ada", "CEO"], ["Bo", "CTO"]]))).toBeNull();
    expect(gridChart(square([["Name", "Profit"], ["A", "-5"], ["B", "7"]]))).toBeNull();
    expect(gridChart(square([["Name", "N"], ["A", "5"]]))).toBeNull();
  });
});

describe("filling a table in", () => {
  it("writes over cells and grows, keeping colours and widths", () => {
    const src = "# T\n\n| A | B {w=2} |\n|---|---|\n| 1 | 2 {color=accent} |\n\nAfter";
    expect(fillTable(src, 2, 0, 1, [["x"], ["y|z"]])).toBe("# T\n\n| A | B {w=2} |\n|---|---|\n| 1 | x {color=accent} |\n|   | y/z |\n\nAfter");
    const wider = blocks(fillTable(src, 2, -1, 1, [["H1", "H2"], ["a", "b"], ["c", "d"]]))[0];
    expect(wider.head).toEqual(["A", "H1 {w=2}", "H2"]);
    expect(wider.tableRows).toEqual([["1", "a", "b {color=accent}"], ["", "c", "d"]]);
  });
  it("a table with only a head", () => expect(fillTable("| A |\n|---|", 0, 0, 0, [["x"]])).toBe("| A |\n|---|\n| x |"));
});

describe("pasting into the Markdown", () => {
  it("on lines of its own", () => {
    expect(paste("# Plan\n^")).toBe(`# Plan\n\n${TABLE}`);
    expect(paste("# Plan\n\n^\n\n---\n# B")).toBe(`# Plan\n\n${TABLE}\n\n---\n# B`);
    expect(paste("Some ^text")).toBe(`Some\n\n${TABLE}\n\ntext`);
    expect(paste("^")).toBe(TABLE);
    expect(paste("# A\n^\n---\n# B")).toBe(`# A\n\n${TABLE}\n\n---\n# B`);
  });
  it("over what is chosen", () => expect(pasteGrid("One\n\nold\n\nTwo", 5, 8, SALES)).toBe(`One\n\n${TABLE}\n\nTwo`));
  it("below a slide whose title is selected, as after going to it", () => {
    expect(pasteGrid("# One\nText\n\n---\n# Two", 0, 5, SALES)).toBe(`# One\nText\n\n${TABLE}\n\n---\n# Two`);
  });
  it("onto the first slide when the caret is in the settings", () => {
    expect(paste("---\ntheme: dark^\n---\n# A\nText\n---\n# B")).toBe(`---\ntheme: dark\n---\n# A\nText\n\n${TABLE}\n\n---\n# B`);
  });
  it("stays text in code, notes, comments and other blocks", () => {
    for (const s of ["```\n^\n```", "# A\n\nNote: say\n^", "<!-- a\n^ -->", ":::cards\n^\n:::", "```js\nlet a^"]) expect(paste(s), s).toBeNull();
  });
  it("right behind or before a block is not in it", () => {
    expect(paste("```\nx\n```^")).toBe(`\`\`\`\nx\n\`\`\`\n\n${TABLE}`);
    expect(paste("^```\nx\n```")).toBe(`${TABLE}\n\n\`\`\`\nx\n\`\`\``);
  });
  it("as more rows of a table, without its head again", () => {
    expect(paste("| City | 2023 | 2024 |\n|---|---|---|\n| Rome | 1 | 2^ |\n| Oslo | 3 | 4 |\n\nEnd")).toBe("| City | 2023 | 2024 |\n|---|---|---|\n| Rome | 1 | 2 |\n| Berlin | 1,200 | 1,450 |\n| Paris | 900 | 1,100 |\n| Oslo | 3 | 4 |\n\nEnd");
    expect(paste("| A^ |\n|---|", square([["1", "2"]]))).toBe("| A | New |\n|---|---|\n| 1 | 2 |");
    expect(paste("| A |\n|---^|\n| z |", square([["1"]]))).toBe("| A |\n|---|\n| 1 |\n| z |");
  });
  it("as rows of a :::csv block", () => {
    expect(paste(":::csv style=bar\nCity,Sales^\n:::", square([["Berlin, DE", "5"]]))).toBe(':::csv style=bar\nCity,Sales\n"Berlin, DE",5\n:::');
    expect(paste(":::csv\n^\n:::", square([["a", "b"]]))).toBe(":::csv\na,b\n:::");
  });
});
