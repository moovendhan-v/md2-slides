import { LIBRARY_KINDS } from "@/domain/search/library";
import { BRAND } from "@/lib/brand";

/**
 * md2slides for UTCP (Universal Tool Calling Protocol, https://utcp.io): the public list of tools
 * the website serves at /utcp.json, and the client config that points at it. Used by the website
 * and by `npx md2slides-mcp utcp`.
 */

/** Said the same way by the MCP server (packages/mcp). */
export const SEARCH_ABOUT = "Find the decks, layouts and blocks that fit a topic. Returns a short list without Markdown, best match first. Then call get_example with an id.";
export const SEARCH_QUERY = "What the slides are about, in a few words, e.g. kubernetes rollout or incident review";
export const SEARCH_KIND = "deck = a whole talk, layout = one designed slide, block = a piece of a slide. Leave out for all";
export const EXAMPLE_ABOUT = "The Markdown of one deck, layout or block from search_library, and how to use it.";
export const TOPICS_ABOUT = "Only these parts, separated by commas, e.g. basics, chart, code. Leave out for the whole specification";

const text = (description: string) => ({ type: "string", description });
const object = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });
const SYNTAX_TOPICS = text(TOPICS_ABOUT);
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
    manual_version: "1.1.0",
    tools: [
      {
        name: "get_syntax",
        description: "The md2slides Markdown specification for slide decks. Read it before writing a deck. With topics you get only those parts, which saves context.",
        inputs: object({ topics: SYNTAX_TOPICS }),
        outputs: text("The specification, as Markdown"),
        tags,
        tool_call_template: http("GET", "/api/tools/syntax"),
      },
      {
        name: "search_library",
        description: SEARCH_ABOUT,
        inputs: object({ query: text(SEARCH_QUERY), kind: { type: "string", enum: LIBRARY_KINDS, description: SEARCH_KIND }, limit: { type: "number", description: "How many results, 1 to 20. Default 5" } }, ["query"]),
        outputs: { type: "array", items: object({ id: { type: "string" }, kind: { type: "string" }, name: { type: "string" }, category: { type: "string" }, description: { type: "string" }, slides: { type: "number" } }) },
        tags: [...tags, "search", "templates"],
        tool_call_template: http("GET", "/api/tools/search"),
      },
      {
        name: "get_example",
        description: EXAMPLE_ABOUT,
        inputs: object({ id: text("An id from search_library") }, ["id"]),
        outputs: object({ id: { type: "string" }, kind: { type: "string" }, name: { type: "string" }, description: { type: "string" }, slots: { type: "array", items: { type: "string" } }, use: { type: "string" }, markdown: { type: "string" } }),
        tags: [...tags, "templates"],
        tool_call_template: http("GET", "/api/tools/example"),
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
        description: "Browse slide deck templates page by page, with their full Markdown in `md`. This is long: to find one for a topic, use search_library.",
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
