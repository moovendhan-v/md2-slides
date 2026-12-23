import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { utcpConfig } from "../../../src/domain/utcp/manual";

const FILE = ".utcp_config.json";

/** Add md2slides to the folder's UTCP config, keeping everything else in it. Returns what to do next. */
export function initUtcp(dir: string, appUrl: string): string {
  const file = join(dir, FILE);
  let current: { manual_call_templates?: { name?: string }[] } = {};
  if (existsSync(file)) {
    try {
      current = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      throw new Error(`${file} is not valid JSON, so it was left alone. Fix it and run this again.`);
    }
  }
  const ours = utcpConfig(appUrl).manual_call_templates;
  const others = (current.manual_call_templates ?? []).filter((t) => !ours.some((o) => o.name === t.name));
  writeFileSync(file, JSON.stringify({ ...current, manual_call_templates: [...others, ...ours] }, null, 2) + "\n");
  return [
    `Added md2slides to ${file}`,
    "",
    "Connect it to Claude Code (once per project):",
    `  claude mcp add utcp -e UTCP_CONFIG_FILE="${file}" -- npx -y @utcp/code-mode-mcp`,
    "",
    "Then ask: Make a 6-slide deck about our Q3 results and give me the link.",
  ].join("\n");
}
