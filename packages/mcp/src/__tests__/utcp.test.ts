import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { utcpManual } from "@/domain/utcp/manual";
import { initUtcp } from "../utcp";

const dir = () => mkdtempSync(join(tmpdir(), "m2s-utcp-"));
const names = (d: string) => JSON.parse(readFileSync(join(d, ".utcp_config.json"), "utf8")).manual_call_templates.map((t: { name: string }) => t.name);

describe("UTCP", () => {
  it("lists tools on the host that serves them", () => {
    const m = utcpManual("https://example.test/");
    expect(m.tools.map((t) => t.name)).toEqual(["get_syntax", "search_library", "get_example", "list_blocks", "list_templates", "validate_deck", "create_deck_link"]);
    expect(m.tools.every((t) => t.tool_call_template.url.startsWith("https://example.test/") && !t.tool_call_template.url.includes("test//"))).toBe(true);
  });

  it("adds itself to a config once and keeps the rest", () => {
    const d = dir();
    writeFileSync(join(d, ".utcp_config.json"), JSON.stringify({ variables: { A: "1" }, manual_call_templates: [{ name: "other", call_template_type: "http" }] }));
    initUtcp(d, "https://example.test");
    initUtcp(d, "https://example.test");
    expect(names(d)).toEqual(["other", "md2slides", "md2slides_files"]);
    expect(JSON.parse(readFileSync(join(d, ".utcp_config.json"), "utf8")).variables).toEqual({ A: "1" });
  });

  it("does not touch a broken config", () => {
    const d = dir();
    writeFileSync(join(d, ".utcp_config.json"), "{ nope");
    expect(() => initUtcp(d, "https://example.test")).toThrow("not valid JSON");
    expect(readFileSync(join(d, ".utcp_config.json"), "utf8")).toBe("{ nope");
  });
});
