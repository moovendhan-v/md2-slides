import { BRAND } from "@/lib/brand";

/**
 * md2slides for UTCP (Universal Tool Calling Protocol, https://utcp.io): the public list of tools
 * the website serves at /utcp.json, and the client config that points at it. Used by the website
 * and by `npx md2slides-mcp utcp`.
 */

const text = (description: string) => ({ type: "string", description });
const object = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });
const markdown = text("The complete deck in md2slides Markdown");

const validation = {
  ok: { type: "boolean", description: "True when there are slides and no errors" },
  slides: { type: "number" },
  titles: { type: "array", items: { type: "string" } },
  problems: { type: "array", items: object({ line: { type: "number" }, severity: { type: "string" }, message: { type: "string" } }) },
};

export function utcpManual(baseUrl: string) {
  const base = baseUrl.replace(/\/+$/, "");
  const http = (http_method: "GET" | "POST", path: string) => ({
    call_template_type: "http",
    http_method,
    url: base + path,
    content_type: "application/json",
    ...(http_method === "POST" ? { body_field: "body" } : {}),
  });
  const tags = ["slides", "presentation", "markdown"];
  return {
    utcp_version: "1.0.1",
    manual_version: "1.0.0",
    tools: [
      {
        name: "get_syntax",
        description: "The full md2slides Markdown specification for slide decks. Read it before writing a deck.",
        inputs: object({}),
        outputs: text("The specification, as Markdown"),
        tags,
        tool_call_template: http("GET", "/llms-full.txt"),
      },
      {
        name: "list_blocks",
        description: "Ready-made slide blocks (cards, stats, flows, timelines, code, charts, architecture and Mermaid diagrams) with their Markdown.",
        inputs: object({ query: text("Filter by label or category") }),
        outputs: { type: "array", items: object({ label: { type: "string" }, category: { type: "string" }, markdown: { type: "string" } }) },
        tags,
        tool_call_template: http("GET", "/api/tools/blocks"),
      },
      {
        name: "list_templates",
        description: "Search slide deck templates. Each item's Markdown is in `md`.",
        inputs: object({ q: text("Search words"), category: text("Category, e.g. Business"), page: { type: "number" }, per: { type: "number", description: "Results per page, e.g. 10" } }),
        outputs: object({ items: { type: "array", items: { type: "object" } }, total: { type: "number" }, page: { type: "number" }, pages: { type: "number" } }),
        tags,
        tool_call_template: http("GET", "/api/templates"),
      },
      {
        name: "validate_deck",
        description: "Check a slide deck: slide count, titles and problems with line numbers.",
        inputs: object({ body: object({ markdown }, ["markdown"]) }, ["body"]),
        outputs: object(validation),
        tags,
        tool_call_template: http("POST", "/api/tools/validate"),
      },
      {
        name: "create_deck_link",
        description: "Turn a finished slide deck into a view-only link to give the user. The deck is checked first; with errors there is no link, so fix them and call again. The deck is stored inside the link, not on the server.",
        inputs: object({ body: object({ markdown, name: text("Short name for the deck, e.g. q3-review") }, ["markdown"]) }, ["body"]),
        outputs: object({ url: text("The link, or null when the deck has errors"), validation: object(validation) }),
        tags,
        tool_call_template: http("POST", "/api/tools/link"),
      },
    ],
  };
}

export const UTCP_MANUAL = "md2slides";
export const UTCP_LOCAL = "md2slides_files";

/** UTCP client config: the website's tools, plus the npm MCP server for reading and writing deck files. */
export function utcpConfig(appUrl: string = BRAND.url) {
  return {
    manual_call_templates: [
      { name: UTCP_MANUAL, call_template_type: "http", http_method: "GET", url: `${appUrl.replace(/\/+$/, "")}/utcp.json` },
      {
        name: UTCP_LOCAL,
        call_template_type: "mcp",
        config: { mcpServers: { local: { transport: "stdio", command: "npx", args: ["-y", BRAND.mcpPackage] } } },
      },
    ],
  };
}
