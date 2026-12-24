import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { archTokens } from "../arch/highlight";
import { highlightDeck } from "../deck/highlight";

const read = (line: string) => archTokens(line).map(([t, k]) => `${k}:${t.trim()}`).filter((s) => !/^\w+:$/.test(s));
const text = (segs: { t: string }[]) => segs.map((s) => s.t).join("");

describe("colours in the Markdown editor", () => {
  it("tells the parts of an architecture diagram apart", () => {
    expect(read("App [mobile] => API Gateway: HTTPS")).toEqual(["name:App", "icon:[mobile]", "main:=>", "name:API Gateway", "mark::", "label:HTTPS"]);
    expect(read("  Lambda | handler")).toEqual(["name:Lambda", "mark:|", "role:handler"]);
    expect(read("AWS [aws] {")).toEqual(["box:AWS", "icon:[aws]", "box:{"]);
    expect(read("api = Hono [hono] | routes")).toEqual(["short:api", "mark:=", "name:Hono", "icon:[hono]", "mark:|", "role:routes"]);
    expect(read("CI --> Web, Api")).toEqual(["name:CI", "dashed:-->", "name:Web", "mark:,", "name:Api"]);
    expect(read("direction: down")).toEqual(["keyword:direction", "label:: down"]);
    expect(read("# later")).toEqual(["comment:# later"]);
  });

  it("doesn't read code as Markdown", () => {
    const [, comment, , heading] = highlightDeck(["```bash", "# install", "```", "# Title"]);
    expect(comment[0].c).not.toBe(heading[0].c);
    expect(highlightDeck(["```arch", "A -> B", "```", "A -> B"]).map((l) => l.length > 1)).toEqual([false, true, false, false]);
  });

  // The colours are drawn under the text box, so one missing character would shift the line.
  it("keeps every character of every template", () => {
    for (const id of readdirSync("community/templates")) {
      let md: string;
      try { md = readFileSync(`community/templates/${id}/deck.md`, "utf8"); } catch { continue; }
      const lines = md.split("\n");
      expect(highlightDeck(lines).map(text)).toEqual(lines.map((l) => l || " "));
    }
  });
});
