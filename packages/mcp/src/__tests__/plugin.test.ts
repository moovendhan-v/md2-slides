import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** The Claude plugin in plugins/md2slides: what Claude Code and Anthropic's directory insist on. */
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const dir = `${root}plugins/md2slides/`;
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

describe("Claude plugin", () => {
  const manifest = json(`${dir}.claude-plugin/plugin.json`);

  it("is the one the marketplace lists", () => {
    const [entry, ...others] = json(`${root}.claude-plugin/marketplace.json`).plugins;
    expect(others).toEqual([]);
    expect(entry).toMatchObject({ name: manifest.name, source: "./plugins/md2slides" });
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(existsSync(`${dir}.claude-plugin/icon.png`)).toBe(true);
  });

  it("starts an exact version of the MCP server", () => {
    const { command, args } = json(`${dir}.mcp.json`).mcpServers.md2slides;
    expect(command).toBe("npx");
    expect(args).toEqual(["-y", expect.stringMatching(/^md2slides-mcp@\d+\.\d+\.\d+$/)]);
  });

  it("only names tools the server has", () => {
    const server = readFileSync(`${root}packages/mcp/src/index.ts`, "utf8");
    const tools = [...server.matchAll(/registerTool\(\s*"(\w+)"/g)].map((m) => m[1]);
    for (const skill of readdirSync(`${dir}skills`)) {
      const text = readFileSync(`${dir}skills/${skill}/SKILL.md`, "utf8");
      expect(text).toMatch(new RegExp(`^---\\nname: ${skill}\\ndescription: .+\\n---\\n`));
      const named = [...text.matchAll(/`([a-z]+_[a-z]+)`/g)].map((m) => m[1]);
      expect(named.length).toBeGreaterThan(0);
      expect(tools).toEqual(expect.arrayContaining(named));
    }
  });
});
