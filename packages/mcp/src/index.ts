import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { RootsListChangedNotificationSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import snippets from "../../../src/data/snippets.json";
import templates from "../../../src/data/templates.json";
import community from "../../../src/data/community.generated.json";
import spec from "../../../public/llms-full.txt";
import codeTemplates from "../../../src/data/code-templates.json";
import { createLibrary, example, libraryItems, LIBRARY_KINDS } from "../../../src/domain/search/library";
import { syntaxFor } from "../../../src/domain/search/syntax";
import { EXAMPLE_ABOUT, SEARCH_ABOUT, SEARCH_KIND, SEARCH_QUERY, TOPICS_ABOUT, utcpConfig } from "../../../src/domain/utcp/manual";
import { loadNodeEngine } from "../../../src/engine/node";
import { BRAND } from "../../../src/lib/brand";
import { previewLink, readData, readDeck, validateDeck, writeDeck, type Context } from "./handlers";

import { startLocalSlideServer } from "./local-server";
import { initUtcp } from "./utcp";
import pkg from "../package.json";
import { defaultRoot, rootFromClient } from "./workspace";

/** From package.json, which the release workflow sets. */
const VERSION = pkg.version;

function arg(name: string, short?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i > 0) return process.argv[i + 1];
  if (short) {
    const s = process.argv.indexOf(`-${short}`);
    if (s > 0) return process.argv[s + 1];
  }
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
}

/** An explicit workspace wins; otherwise the client's MCP roots (after connect), then defaultRoot(). */
const explicitRoot = arg("root") ?? process.env.MD2SLIDES_ROOT;

const ctx: Context = {
  engine: loadNodeEngine(() => readFileSync(fileURLToPath(new URL("./slide_engine_bg.wasm", import.meta.url)))),
  root: explicitRoot ?? defaultRoot(),
  appUrl: arg("app-url") ?? process.env.MD2SLIDES_APP_URL ?? BRAND.url,
};

// `md2slides-mcp utcp` prints a UTCP client config; `utcp init` writes it into this folder.
if (process.argv[2] === "utcp") {
  try {
    console.log(process.argv[3] === "init" ? initUtcp(process.cwd(), ctx.appUrl) : JSON.stringify(utcpConfig(ctx.appUrl), null, 2));
    process.exit(0);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}

// Check if user passed a file to open or preview directly via CLI
const directFile =
  arg("file", "f") ??
  arg("open", "o") ??
  process.argv.slice(2).find((a) => !a.startsWith("-") && a.endsWith(".md"));

if (directFile) {
  const portStr = arg("port", "p");
  const port = portStr ? parseInt(portStr, 10) : 4321;
  await startLocalSlideServer(ctx, directFile, {
    port,
    open: !process.argv.includes("--no-open"),
    version: VERSION,
  });
}

/** Settles once the workspace is known (the client's roots are read right after initialize). */
let workspaceReady: Promise<void> = Promise.resolve();

const json = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const fail = (e: unknown) => ({ isError: true, content: [{ type: "text" as const, text: (e as Error).message }] });

const server = new McpServer(
  { name: "md2slides", version: VERSION },
  {
    instructions:
      "md2slides turns Markdown files into slide decks. Before writing a deck, call get_syntax once, and search_library to find a deck, layout or block that fits the topic (get_example returns its Markdown). Write decks with create_deck (it validates with the md2slides engine and writes the .md into the user's workspace); fix any reported problems with update_deck. Share the returned preview link with the user.",
  },
);

server.registerTool("get_syntax", { title: "md2slides syntax", description: "The full md2slides Markdown specification (blocks, layouts, themes, diagrams, presenter features). Read before writing a deck. With topics you get only those parts, which saves context.", inputSchema: { topics: z.string().optional().describe(TOPICS_ABOUT) } }, async ({ topics }) => ({
  content: [{ type: "text", text: syntaxFor(spec, topics) }],
}));

const library = createLibrary(libraryItems({ templates: [...templates, ...community.templates], layouts: codeTemplates, blocks: snippets }));

server.registerTool(
  "search_library",
  {
    title: "Search decks, layouts and blocks",
    description: SEARCH_ABOUT,
    inputSchema: { query: z.string().describe(SEARCH_QUERY), kind: z.enum(LIBRARY_KINDS as [string, ...string[]]).optional().describe(SEARCH_KIND), limit: z.number().int().min(1).max(20).optional().describe("Default 5") },
    annotations: { readOnlyHint: true },
  },
  async ({ query, kind, limit }) => json(library.search(query, { kind: kind as (typeof LIBRARY_KINDS)[number] | undefined, limit })),
);

server.registerTool("get_example", { title: "Get an example", description: EXAMPLE_ABOUT, inputSchema: { id: z.string().describe("An id from search_library") }, annotations: { readOnlyHint: true } }, async ({ id }) => {
  const found = example(library, id);
  return found ? json(found) : fail(new Error("There is no example with this id. Use search_library to find one."));
});

server.registerTool(
  "list_blocks",
  { title: "List blocks", description: "Ready-made md2slides blocks (cards, stats, flows, timelines, code, charts, architecture and Mermaid diagrams…) with their Markdown.", inputSchema: { query: z.string().optional().describe("Filter by label or category") } },
  async ({ query }) => {
    const q = query?.toLowerCase();
    return json(snippets.filter((s) => !q || `${s.label} ${s.cat}`.toLowerCase().includes(q)).map(({ label, cat, md }) => ({ label, category: cat, markdown: md })));
  },
);

server.registerTool(
  "list_templates",
  { title: "List templates", description: "Browse built-in and community templates by category, without their Markdown. To find one for a topic, use search_library.", inputSchema: { category: z.string().optional().describe("e.g. Developer or Business"), page: z.number().int().min(1).optional().describe("30 per page") } },
  async ({ category, page = 1 }) => {
    const all = [...templates.map((t) => ({ ...t, authorGithub: undefined })), ...community.templates].filter((t) => !category || t.cat.toLowerCase() === category.toLowerCase());
    return json({
      total: all.length,
      page,
      pages: Math.ceil(all.length / 30),
      categories: [...new Set([...templates, ...community.templates].map((t) => t.cat))].sort(),
      items: all.slice((page - 1) * 30, page * 30).map((t) => ({ id: t.id.replace(/^community-/, ""), name: t.name, category: t.cat, author: t.author, ...(t.authorGithub ? { github: `https://github.com/${t.authorGithub}` } : {}) })),
    });
  },
);

server.registerTool(
  "validate_deck",
  { title: "Validate deck", description: "Parse deck Markdown with the md2slides engine and report slide count, titles and problems (line, severity, message).", inputSchema: { markdown: z.string() } },
  async ({ markdown }) => json(validateDeck(ctx, markdown)),
);

const writeSchema = {
  path: z.string().describe("File path relative to the workspace, ending in .md (e.g. decks/q3-review.md)"),
  markdown: z.string().describe("The complete deck in md2slides Markdown"),
  force: z.boolean().optional().describe("Write even if the deck has parser errors"),
};

server.registerTool(
  "create_deck",
  {
    title: "Create deck",
    description: "Validate and write a new deck .md file into the user's workspace/repo. Returns problems, a preview link and next steps. Refuses to overwrite unless overwrite is true.",
    inputSchema: { ...writeSchema, overwrite: z.boolean().optional() },
    annotations: { destructiveHint: false },
  },
  async (args) => workspaceReady.then(() => writeDeck(ctx, args, "create")).then(json, fail),
);

server.registerTool(
  "update_deck",
  { title: "Update deck", description: "Validate and replace the contents of an existing deck .md file in the workspace.", inputSchema: writeSchema, annotations: { destructiveHint: true } },
  async (args) => workspaceReady.then(() => writeDeck(ctx, args, "update")).then(json, fail),
);

server.registerTool(
  "read_deck",
  { title: "Read deck", description: "Read an existing deck .md file from the workspace.", inputSchema: { path: z.string() }, annotations: { readOnlyHint: true } },
  async ({ path }) => {
    try {
      await workspaceReady;
      return { content: [{ type: "text", text: readDeck(ctx, path) }] };
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "preview_link",
  { title: "Preview link", description: "A view-only link that opens the deck in the md2slides viewer (the deck travels inside the link; nothing is uploaded).", inputSchema: { markdown: z.string().optional(), path: z.string().optional() } },
  async ({ markdown, path }) => {
    try {
      await workspaceReady;
      const md = markdown ?? (path ? readDeck(ctx, path) : undefined);
      if (!md) throw new Error("Pass markdown or a workspace path");
      return json({ url: await previewLink(ctx, md, path, (p) => readData(ctx, p)) });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerPrompt(
  "new_deck",
  { title: "New md2slides deck", description: "Write a new deck about a topic and save it to the workspace.", argsSchema: { topic: z.string(), slides: z.string().optional(), path: z.string().optional() } },
  ({ topic, slides, path }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Write an md2slides deck of about ${slides ?? "8"} slides about: ${topic}.\nFirst call get_syntax, then create_deck with path "${path ?? "decks/new-deck.md"}". If problems are reported, fix them with update_deck. Finish by giving me the preview link.`,
        },
      },
    ],
  }),
);

/** Follow the client's workspace folder (MCP roots) when no --root was given. */
async function syncRootFromClient() {
  if (explicitRoot || !server.server.getClientCapabilities()?.roots) return;
  try {
    const root = rootFromClient((await server.server.listRoots()).roots);
    if (root) ctx.root = root;
  } catch (e) {
    console.error(`md2slides MCP: could not read the client's roots (${(e as Error).message})`);
  }
}

server.server.setNotificationHandler(RootsListChangedNotificationSchema, () => (workspaceReady = syncRootFromClient()));
server.server.oninitialized = () => {
  workspaceReady = syncRootFromClient().then(() => console.error(`md2slides MCP ${VERSION} ready · workspace ${ctx.root}`));
};

await server.connect(new StdioServerTransport());

