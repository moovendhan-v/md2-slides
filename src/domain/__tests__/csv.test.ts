import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chartStyle, collectData, dataUses, fillData, parseCsv, pickData, valueOf } from "@/domain/deck/csv";
import { setData } from "@/domain/source/data";
import { loadNodeEngine } from "@/engine/node";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
const SALES = "Month,Region,Revenue,Costs,Secret\nJan,EU,\"1,200\",800,x\nFeb,EU,1450,900,y\nMar,US,1700,950,z\n";
const read = (files: Record<string, string>) => (c: string[]) => c.map((p) => files[p]).find((t) => t !== undefined) ?? null;
const block = (md: string, files: Record<string, string> = { "data/sales.csv": SALES }) => {
  const deck = fillData(engine.parse(md), "decks/q3.md", read(files));
  return { b: deck.slides[0].groups.flat()[0], problems: deck.problems.filter((p) => !/no title/.test(p.msg)) };
};
const HEAD = "# T\n\n:::csv style=column file=../data/sales.csv";

describe("reading CSV", () => {
  it("quotes, line breaks, other separators and a byte order mark", () => {
    expect(parseCsv('\uFEFFName;Price\r\n"Tea; green";"1,50"\r\n\r\n"say ""hi""";"a\nb"')).toEqual([["Name", "Price"], ["Tea; green", "1,50"], ['say "hi"', "a b"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a,b\n,\n1,")).toEqual([["a", "b"], ["1", ""]]);
    expect(parseCsv('Size,N\n5" pipe,2')).toEqual([["Size", "N"], ['5" pipe', "2"]]);
  });
  it("values with units keep working", () => {
    expect(["1.2M", "12ms", "$1,200", "15%", "+15%", "", "n/a"].map(valueOf)).toEqual([1.2, 12, 1200, 15, 15, 0, 0]);
  });
  it("suggests a line for months, bars for long names", () => {
    expect(chartStyle(["Jan", "Feb", "Mar", "Apr"])).toBe("line");
    expect(chartStyle(["2024-01-01", "2024-02-01", "2024-03-01", "2024-04-01"])).toBe("line");
    expect(chartStyle(["A", "B"])).toBe("column");
    expect(chartStyle(["A very long product name", "B"])).toBe("bar");
  });
});

describe("a chart from a file", () => {
  it("shows the columns with numbers, or those that are named", () => {
    expect(block(`${HEAD}\n:::`).b).toMatchObject({ rows: ["Month,Revenue,Costs", 'Jan,"1,200",800', "Feb,1450,900", "Mar,1700,950"], data: { state: "ready", total: 3, columns: ["Month", "Revenue", "Costs"] } });
    expect(block(`${HEAD}\nregion, costs\n:::`).b.rows).toEqual(["Region,Costs", "EU,800", "EU,900", "US,950"]);
    expect(block("# T\n\n:::csv file=/data/sales.csv\n:::").b.rows![0]).toBe("Month,Region,Revenue,Costs,Secret");
  });
  it("shows the first or last rows, and no more than fit", () => {
    expect(block(`${HEAD} last=1\n:::`).b.rows).toHaveLength(2);
    expect(block(`${HEAD} first=2\n:::`).b.rows!.at(-1)).toMatch(/^Feb/);
    const long = `N,V\n${Array.from({ length: 500 }, (_, i) => `r${i},${i}`).join("\n")}`;
    const r = block(`${HEAD}\n:::`, { "data/sales.csv": long });
    expect(r.b.rows).toHaveLength(25);
    const table = HEAD.replace("column", "table");
    expect(block(`${table}\n:::`, { "data/sales.csv": long }).b.rows).toHaveLength(13);
    expect(block(`${table} last=20\n:::`, { "data/sales.csv": long }).b.rows).toHaveLength(21);
    expect(r.problems[0]).toMatchObject({ sev: "info", line: 2 });
    expect(pickData(long, { style: "line", columns: [] }).rows.at(-1)).toEqual(["r499", "499"]);
  });
  it("says what is wrong", () => {
    expect(block(`${HEAD}\n:::`, {})).toMatchObject({ b: { data: { state: "missing" } }, problems: [{ sev: "error", msg: "Can't find ../data/sales.csv" }] });
    expect(block(`${HEAD}\nMonth,Profit\n:::`).problems[0].msg).toContain("has no column “Profit”");
    expect(block(HEAD.replace(".csv last", "").replace("sales.csv", "secret.env") + "\n:::").problems[0].msg).toContain("not a .csv");
    expect(fillData(engine.parse(`${HEAD}\n:::`), "decks/q3.md", () => undefined).slides[0].groups.flat()[0].data!.state).toBe("loading");
  });
  it("leaves decks without files alone", () => {
    const deck = engine.parse("# T\n\n:::csv\na,b\n1,2\n:::");
    expect(fillData(deck, "a.md", () => null)).toBe(deck);
  });
});

describe("sharing", () => {
  it("takes only what the slides show along", () => {
    const files = { "data/sales.csv": SALES };
    const get = (p: string) => files[p as keyof typeof files];
    const md = `${HEAD} last=2\nMonth,Revenue\n:::`;
    const shared = collectData(md, "decks/q3.md", get);
    expect(shared).toEqual({ "data/sales.csv": "Month,Revenue\nFeb,1450\nMar,1700" });
    // The one who opens the link sees the same.
    expect(block(md, shared).b.rows).toEqual(block(md).b.rows);
    const twice = collectData(`${md}\n\n:::csv style=bar file=../data/sales.csv\nRegion,Costs\n:::`, "decks/q3.md", get)["data/sales.csv"];
    expect(twice.split("\n")).toHaveLength(4);
    expect(twice).not.toContain("Secret");
  });
  it("finds the files of a deck", () => {
    expect(dataUses(`${HEAD}\n:::\n\n:::csv\na,b\n:::\n:::csv file=my%20data.csv\n:::`, "decks/q3.md").map((u) => u.candidates[0])).toEqual(["data/sales.csv", "decks/my data.csv"]);
  });
});

describe("changing the block", () => {
  const src = `${HEAD}\nMonth\n:::\n\nAfter`;
  it("columns, rows and file", () => {
    expect(setData(src, 2, { columns: ["Month", "Sales, net"] })).toBe(`${HEAD}\nMonth,"Sales, net"\n:::\n\nAfter`);
    expect(setData(src, 2, { columns: null, last: 12 })).toBe(`${HEAD} last=12\n:::\n\nAfter`);
    expect(setData(setData(src, 2, { last: 12 }), 2, { last: null, first: 5 })).toBe(src.replace("sales.csv", "sales.csv first=5"));
    expect(setData(src, 2, { file: "../data/new one.csv" })).toContain(":::csv style=column file=../data/new%20one.csv\n");
    expect(setData(src, 0, { last: 1 })).toBe(src);
  });
});
