# md2slides-mcp

An [MCP](https://modelcontextprotocol.io) server for **md2slides**, with setup for [UTCP](https://utcp.io) clients. It lets Claude (or any MCP client) write Markdown slide decks straight into your repo. Every deck is validated by the same Rust/Wasm engine the md2slides app uses.

```bash
npx -y md2slides-mcp
```

## Connect it

**Claude Code**: install the [plugin](https://github.com/moovendhan-v/md2-slides/tree/main/plugins/md2slides), which brings this server and two skills (`/md2slides:deck`, `/md2slides:architecture`):

```bash
claude plugin install md2slides --marketplace moovendhan-v/md2-slides
```

Before Claude Code 2.1.292, run `claude plugin marketplace add moovendhan-v/md2-slides` and then `claude plugin install md2slides@md2slides`.

Or add only the server:

```bash
claude mcp add md2slides -- npx -y md2slides-mcp
```

**Claude Desktop** (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "md2slides": { "command": "npx", "args": ["-y", "md2slides-mcp"] }
  }
}
```

**Cursor** (`.cursor/mcp.json`): the same as Claude Desktop. **VS Code** (`.vscode/mcp.json`): the same, with `servers` instead of `mcpServers`.

No path to configure: decks go into the project the client has open (its working folder, or its MCP workspace roots). Claude Desktop has no project, so its decks go into `~/md2slides`; pass `--root /path/to/repo` to write into a repo instead. Every write reports the full path of the file.

## Then ask

> Make a 6-slide deck about our Q3 platform migration in decks/q3.md, with an architecture diagram and a stats slide.

Claude reads the syntax, writes `decks/q3.md` with `create_deck`, fixes anything the engine reports, and gives you a **preview link**. Commit and push, and the deck shows up in the md2slides dashboard and the VS Code extension.

## Tools

| Tool | What it does |
| --- | --- |
| `get_syntax` | The md2slides Markdown spec, or only the parts you name (`basics, chart`) |
| `search_library` | The decks, layouts and blocks that fit a topic: a short list, without Markdown |
| `get_example` | The Markdown of one of them |
| `list_blocks` | Ready-made blocks (cards, stats, flows, code, charts, architecture, Mermaid…) |
| `list_templates` | Browse all templates by category, with author GitHub profiles |
| `validate_deck` | Parse with the engine: slide count, titles, problems |
| `create_deck` / `update_deck` | Validate, then write the `.md` inside the workspace (never outside it, never overwriting by accident) |
| `read_deck` | Read an existing deck |
| `preview_link` | A view-only link; the deck travels inside the link and nothing is uploaded |

The `new_deck` prompt runs the whole flow for a topic.

## UTCP

[UTCP](https://utcp.io) (Universal Tool Calling Protocol) lets an agent call tools directly, next to your other UTCP tools. In your project folder:

```bash
npx -y md2slides-mcp utcp init
```

```bash
claude mcp add utcp -e UTCP_CONFIG_FILE="$PWD/.utcp_config.json" -- npx -y @utcp/code-mode-mcp
```

`utcp init` adds two entries to `.utcp_config.json` and keeps everything else in it. (`md2slides-mcp utcp` only prints them.)

| Entry | What it gives the agent |
| --- | --- |
| `md2slides` | The website's tools, listed at [`/utcp.json`](https://md2slides.cybertechmind.com/utcp.json): `get_syntax`, `search_library`, `get_example`, `list_blocks`, `list_templates`, `validate_deck`, `create_deck_link`. The deck is sent to the website to be checked; it is not stored. |
| `md2slides_files` | This package, for reading and writing `.md` files on your computer (all the tools above). Remove it if you only want links. |

`@utcp/code-mode-mcp` is made by the UTCP project. It runs code that the agent writes, so only add tools you trust to its config.

## Options

| Flag / env | Default | |
| --- | --- | --- |
| `--root` / `MD2SLIDES_ROOT` | the client's project (MCP roots or working folder); `~/md2slides` when that is `/` or your home folder | Workspace the decks are written under |
| `--app-url` / `MD2SLIDES_APP_URL` | `https://md2slides.cybertechmind.com` | App used for preview links (use your own deployment) |

With MCP, everything runs locally. Needs Node 18.17+.
