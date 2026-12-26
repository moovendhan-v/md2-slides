# md2slides

Markdown slide decks synced to GitHub. One `.md` file = one deck. Write Markdown, restyle any block
visually, present with a full presenter view, and push changes as commits.

Built with **Next.js (App Router)**, **shadcn/ui**, **Zustand**, **TanStack Query + Table**, and a
**Rust core compiled to WebAssembly** that runs in the browser and in Cloudflare Workers / server runtimes.

[**Documentation**](https://md2magic.cybertechmind.com/docs/slides)

## Quick start

```bash
cp .env.example .env.local   # fill in GitHub OAuth + AI keys (never commit .env.local)
npm install
npm run dev                  # http://localhost:3000 (landing) · /app (editor)
```

**GitHub OAuth App:** set the *Authorization callback URL* to `<your app URL>/api/auth/github/callback`
(e.g. `http://localhost:3000/api/auth/github/callback` locally, and your Cloudflare domain in production).

The compiled engine (`public/wasm/slide_engine_bg.wasm` + `src/engine/wasm/pkg/`) is committed, so
no Rust toolchain is needed to run or deploy. To change the engine:

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.100
npm run wasm:build   # rebuilds the .wasm and JS bindings
```

| Script | What it does |
| --- | --- |
| `npm run typecheck` / `lint` | TypeScript + ESLint |
| `npm test` | Vitest unit tests for the source-editing domain layer |
| `npm run test:engine` | Rust unit tests for the parser, template store and slot renderer |
| `npm run build` | Production build |

Environment variables (see `.env.example`):

| Variable | Purpose |
| --- | --- |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth App used for sign-in, reading repos and pushing commits. |
| `SESSION_SECRET` | Encrypts the http-only session cookie that holds the GitHub token (AES-256-GCM). |
| `WORKERS_AI_MODEL` | On Cloudflare Workers, AI generation uses the Workers AI `AI` binding (no API key). Defaults to `@cf/meta/llama-3.1-8b-instruct-fast`. |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | Used when the Workers AI binding is absent (local dev, other hosts): the one AI endpoint, in the OpenAI-compatible format. It works with OpenAI, Gemini, Cloudflare Workers AI, OpenRouter, Groq, Ollama and others (examples in `.env.example`). `AI_PROVIDER_NAME` optionally sets the name shown in the UI. |
| `DISCORD_WEBHOOK_URL` | Optional alerts: crashes in the browser, AI failures, OAuth failures, GitHub rate limits, pushes. No secrets, prompt text or deck content are sent. Without it, crashes are still written to the server log. |
| `NEXT_PUBLIC_TEMPLATE_SOURCE=remote` | Read/write templates through the Wasm-backed `/api/templates` function instead of the in-browser store. |

Cloudflare builds a preview of every branch at its own public address, with the settings under `previews` in `wrangler.jsonc`. Previews have no sign-in and no AI, so the secrets and the AI quota stay with the real site.

## Features

- **GitHub sign-in** (OAuth), then pick the repositories to work with — only those are shown, and trees/files load on demand. Live repository browser, per-file dirty state, commit dialog with line diffs — pushes a real commit or opens a pull request.
- **Editor**: colour-coded Markdown, `/` block inserter with live previews, ⌘K palette, problems panel, format, `.md`/PDF export.
- **Auto-split**: a slide whose content would overflow continues on the next one, numbered like any other slide (display only — the Markdown is unchanged; opt out per slide with `<!-- split: false -->`). Long code, lists, tables and terminals are cut between rows.
- **Elements** — drag cards, charts, code and more onto the slide, or drag a block that is already there to another place, a column of its own, or another page. Pull the handles at the edges to change padding, gaps and column widths. All of it is written into the Markdown (`pad`, `gap` and `cols`).
- **Pages** — a row of slides along the bottom: drag them left or right to arrange (or Alt+← →). Switch it off to see all slides below each other. The pages of a long slide can be moved, or given a transition, one by one: they then become slides of their own.
- **Editing on the slide** — click any text on a slide and type: titles, cards, list points, table cells. The tools beside it colour and size a card (or pull its corner), move, add and delete rows and columns, and open other styles. Everything is written to the Markdown as you go, and ⌘Z takes it back. Code: `src/features/editor/inline`, on top of the pure edits in `src/domain/source/{spots,rows,slide-text}.ts`.
- **Paste from Excel or Google Sheets** — copied cells become a table on the slide, or at the caret in the Markdown; from there "Show as chart" makes a chart of the numbers. Pasted into a table that is there, they fill it in from the cell you clicked and add the rows and columns they need. Ctrl+Shift+V in the Markdown pastes plain text.
- **Diagrams from md2arch** — Insert → "Diagram from md2arch…" lists the diagrams saved in the deck's repository and adds one as a normal image. Click it on the slide and choose "Edit in md2arch" to change it; the deck shows the new version the next time it loads.
- **Links to a deck** — `/app?repo=owner/name&file=decks/q3.md` opens that file after sign-in.
- **Links to a new deck** — `/app?repo=owner/name` starts one in that repository. With `&diagram=docs/architecture/shop.checkout.svg` it opens on that md2arch diagram.
- **Views** — Document (write slide by slide, the slide below), Split (Markdown beside the slide), Canvas (large slide, pages on the left, its Markdown and notes below), Filmstrip, All slides, Components and Markdown. The last one is remembered.
- **Customizer**: 32 deck styles (`style: blueprint`, `metro`, `notebook`…: a whole design in one word, in the deck's own colours), 4 palettes × dark/light, accents, 6 backgrounds, 5 font pairings, glass, radius, density, aspect ratio, per-slide layouts / colours / padding, 21 transitions and 8 block animations.
- **Charts from a `.csv`**: `:::csv style=line file=../data/sales.csv last=12` shows a file of the repository as a chart or table; when the file changes, so do the slides (Sync fetches it). Drop a `.csv` on a slide to store it in `data/` and add its chart, and press Data beside a chart to choose the file, columns and rows. Share links and exports take along only the columns and rows that are shown. Code: `src/domain/deck/csv.ts`.
- **PowerPoint import**: a `.pptx` (also from Google Slides or Keynote) becomes a deck you can edit — titles, nested lists, tables, charts, SmartArt, pictures, code, links and speaker notes. Boxes become cards, numbers stats, joined boxes a diagram. It shows the result and what could not be taken over before anything is created, and reads the file in the browser. Code: `src/domain/import` (pure: reader and Markdown writer) and `src/features/import`.
- **Comments for your team**: press Comment beside a block, or write one about the slide; answer, resolve and reopen in the panel (⌘⌥M). They are lines in the Markdown that no slide shows (`<!-- @ana 2026-12-25T10:30Z: Is this right? -->`), so they are committed with the deck, move with their block, and are left out of share links and exports. When a teammate committed in the meantime, their changes are merged with yours before a push; if both changed the same lines, nothing is pushed until you have looked. Code: `src/domain/source/{comments,merge}.ts` and `src/features/comments`.
- **Templates**: decks, single slides and community templates — searched and paged inside the Wasm store; save any deck as a template.
- **Template studio**: author HTML + Tailwind layouts with `{{slots}}`, live preview, validation, and publish as `<!-- layout: custom:id -->`.
- **Presenter**: timer + limit, notes, next slide, pen, laser, blackout, zoom, overview, click-to-reveal, code step-through, share link settings.
- **Read aloud** (V): says each slide point by point in a natural voice and highlights the point it is at. Choose whether it stops after every slide or point, click a point to read from there, and write `@audio 2: …`, `@pause 2: 3`, `@stop 2` or `@skip 2` in the notes. The voices are open models that run in the browser (Kitten TTS 2 Pico and Kokoro); the text is not sent anywhere. Code: `src/domain/deck/speech.ts` and `src/features/present/voice`.
- **AI**:
  - Uses one server-side, OpenAI-compatible endpoint (base URL, key and model come from env), so users never enter keys.
  - The AI dialog pings the endpoint and shows whether it is reachable, along with the provider, model and latency. `GET /api/ai/health` returns the same check.
  - Output is validated by the Wasm parser and retried once if it contains no slides.

The full Markdown syntax is in [`public/llms-full.txt`](public/llms-full.txt).

## Landing page and brand

- **Routes:** `/` is the landing page, `/app` is the editor (GitHub sign-in returns there), `/v#…` is the share viewer, and `/embed` shows a deck that the page around it sends (`src/app/embed/embed.tsx`), as Md2Magic does.
- **Audience and message:** the landing page is written for developers: the deck is a Markdown file in your repo, and updating it updates what the client sees.
- **Live demo:** its hero is a real editor-plus-preview. The Markdown types itself and the md2slides engine re-renders the slide on every keystroke, with a static version for reduced motion.
- **Sections:** the pain → fix grid, workflow, features, the MCP server, export, community templates, contribute and donate, and FAQ.
- **Where things live:**
  - All copy is in `src/features/landing/content.ts`.
  - Donation links (GitHub Sponsors, Buy Me a Coffee via `NEXT_PUBLIC_BMC_HANDLE`, Open Collective) are in `src/lib/brand.ts`.
  - The logo is `public/logo.svg`. `node scripts/brand-icons.mjs` regenerates the favicon set and the VS Code icon.
  - `node scripts/landing-assets.mjs` regenerates the workflow slide images and the demo link from `src/features/landing/showcase.md`.

## Claude plugin (`plugins/md2slides`)

The MCP server plus two skills, `/md2slides:deck` and `/md2slides:architecture`. This repository is its own marketplace (`.claude-plugin/marketplace.json`):

```bash
claude plugin install md2slides --marketplace moovendhan-v/md2-slides
```

Before Claude Code 2.1.292, run `claude plugin marketplace add moovendhan-v/md2-slides` and then `claude plugin install md2slides@md2slides`.

How to release it and submit it to Anthropic's directory: [docs/publishing.md](docs/publishing.md#claude-plugin).

## MCP server (`npx -y md2slides-mcp`)

`packages/mcp` is an MCP server that lets Claude write decks into your repo:

```bash
claude mcp add md2slides -- npx -y md2slides-mcp
```

- **Tools:** `get_syntax`, `search_library`, `get_example`, `list_blocks`, `list_templates`, `validate_deck`, `create_deck`, `update_deck`, `read_deck`, `preview_link`, plus a `new_deck` prompt.
- **Where decks go:** no path to configure. The server writes into the project the client has open (its working folder or MCP workspace roots). Claude Desktop has no project, so its decks go into `~/md2slides`; `--root` overrides both.
- **How decks are written:** each deck is validated by the same Wasm engine, then written inside the workspace. It refuses paths outside the workspace and won't overwrite by accident. Claude gets back a `/v#…` preview link.
- **To the dashboard:** push the file and it appears in the dashboard.
- **UTCP:** the website lists its tools at `/utcp.json` (`src/domain/utcp/manual.ts`, routes in `src/app/api/tools/`), and `npx md2slides-mcp utcp init` sets up a [UTCP](https://utcp.io) client.
- **Build:** `npm run mcp:build`. Details are in [packages/mcp/README.md](packages/mcp/README.md).

## Community templates

- **Adding one:** community templates live in `community/templates/<id>/` as `deck.md` plus `meta.json`, with the author's GitHub username.
- **From the app:** **Submit to community** (Template studio, or Design → Deck) opens the pull request for you, forking the repo when needed.
- **Validation:** `npm run community` validates them with the engine and regenerates `src/data/community.generated.json`. PR CI validates; after merge, CI (and every build) regenerates the catalog.
- **Credit:** in the app and on the landing page, each template shows its author's avatar, name and a link to their GitHub profile. A contributors wall lists everyone, including people in `community/CONTRIBUTORS.json`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Architecture diagrams

An ```` ```arch ```` block draws a system from a few lines of text, with logos, boxes and arrows:

````
```arch
User => Next.js: HTTPS
Vercel {
  Next.js | frontend
  Hono | api routes
}
Next.js => Hono => PostgreSQL: SQL
Hono -> Stripe: payments
GitHub Actions --> Vercel: deploy
```
````

- `=>` is the main path, `->` a normal arrow, `-->` a dashed one, `<->` goes both ways. The text after the colon is the label.
- `Name { … }` draws a box, `Name | text` adds a small line underneath, and `Name [logo]` picks a logo or [Phosphor](https://phosphoricons.com) icon.
- **Playground:** `/playground` draws diagrams without an account, on dark or white. Type, or work in the picture and the text follows: click a thing to change its icon, name or small text, drag it to move it or into a box, drag from one of its four sides to connect it, and drag the end of an arrow to point it somewhere else. Drag a line up, down or sideways to move it, and drag its end along the edge of a thing to say where it leaves or arrives. The text keeps that as `Hono @right+5-12 -> Stripe @top-left`; *Straighten* lets the arrow find its own way again. What was moved by hand gets a mark like `@+10-4` on its line; *Tidy up* removes them. Export them as PowerPoint (editable shapes), draw.io (connected arrows) or a PNG picture. Saving one as a slide asks to sign in with GitHub.
- **Code:** `src/domain/arch` reads the text (`parse.ts`), places everything (`layout.ts`) and finds the arrows' ways (`route.ts`). `edit.ts` turns changes in the picture into changes of the text. The slide component is `src/components/slide/blocks/arch-block.tsx`.
- **Logos:** `node scripts/arch-logos.mjs` builds them from [gilbarbara/logos](https://github.com/gilbarbara/logos) and [Simple Icons](https://simpleicons.org) (both CC0). The logos are trademarks of their owners and only name the products in a diagram.
- The look is inspired by [stack-diagram](https://github.com/caru-ini/stack-diagram).

## Share links (no server storage)

**Share** (editor toolbar, presenter, ⌘K) creates a view-only link that carries the deck itself:
- The Markdown and any imported files are compressed into the URL fragment (`/v#…`). Browsers never send the fragment to the server, so nothing is uploaded, stored or logged.
- **Password:** optional. The deck is encrypted in the browser (AES-GCM with a PBKDF2-derived key) and decrypted in the viewer's browser.
- **Expiry:** 1 hour to 30 days, or never. The viewer enforces it. Add a password if the content must stay private after expiry.
- **Viewer options:** show speaker notes (switched off, they are not in the link at all), allow `.md` download, open straight into present mode.
- **The `/v` viewer** is a static page:
  - Read-only slides and the full presenter: transitions, reveals, code steps, overview, pen, laser, timer.
  - `?slide=N` deep links.
  - A speaker window kept in sync over `BroadcastChannel`.
- **Link size:** typical decks produce links of a few KB. The dialog warns when a link gets long enough that chat apps may cut it off, and a QR code is available for rooms.
- **Images:** images with relative repo paths are not included; the dialog lists them.

## Phone as a remote

Press **Phone** in the presenter and scan the code with your phone's camera. No app and no sign-in needed.
- **On the phone:** next and back, the slide on the screen and the one after it, your notes, the clock, all slides to jump to, a black screen, and a laser pointer you move with your finger. Swiping the slide works too.
- **On the computer:** **Slide only** (S) shows nothing but the slide, so your notes are not on the projector.
- The phone comes back by itself after its screen was locked, and when you present again in the same tab. **Disconnect** makes the code useless.
- **Privacy:** the code holds a random secret in the URL fragment. Both sides derive the room and an AES-GCM key from it, and the relay (`worker/relay.js`, a Durable Object) passes on messages it can't read. It stores nothing.
- It works on the website, in the editor and in share links. The offline HTML export, the React package and the VS Code extension have no relay, so they don't show the button.
- The relay runs in the site's Worker. `next dev` and `next start` don't have it: use `npm run preview` to try it locally.

## Export

**Export** (editor toolbar or ⌘K) generates files in the browser:
- **HTML presentation:** one offline `.html` file you can double-click to open.
  - It contains the full presenter: transitions, reveals, code steps, overview, pen, laser, timer and speaker view.
  - Mermaid diagrams are pre-rendered, and the file can optionally be password-encrypted.
  - It inlines the standalone player built from `src/player` by `scripts/build-player.mjs`, which runs automatically before `dev` and `build`.
- **PDF:** a `.pdf` file built in the browser (no print dialog): every slide as it looks on screen, one per page, sized to the deck's aspect ratio.
- **PowerPoint (.pptx):** opens in PowerPoint, Keynote and Google Slides. Each slide is a lossless 2560px image of the slide exactly as it looks here (themes, gradients, code and custom layouts included), with speaker notes in the notes pane.
- **Markdown:** the deck source.

## VS Code extension

`vscode-extension/` packages the same app for VS Code. The webview bundles `src/embed/vscode/main.tsx`, which reuses the engine, preview, Components view, customizer and presenter from `src/`, and it is kept in sync with the open `.md` file. Opening a Markdown deck suggests "Open as Slides".

| Command | |
| --- | --- |
| `./scripts/vscode-dev.sh [deck.md]` | Build and open an Extension Development Host for testing (or press F5 in VS Code) |
| `./scripts/vscode-dev.sh --install` | Package a `.vsix` and install it into your VS Code |
| `npm run vscode:test` | Headless integration test in a downloaded VS Code |

## Publishing

Pushing to `main` publishes whatever changed: the website, the npm packages and the VS Code extension. Versions go up by themselves. One-time setup and details: [docs/publishing.md](docs/publishing.md).

## Architecture

```
crates/slide-engine/        Rust → Wasm: parser, TemplateStore (search, paging, SWT1 snapshots), mustache slots
src/
  engine/                   Typed facade over the Wasm bindings (browser loader, server loader, React provider)
  domain/                   Pure TS: look/theme tokens, slide layout maths, source transforms, file tree
  data/                     Built-in catalog JSON (templates, snippets, AI prompt ideas, code layouts)
  services/                 Interfaces + implementations: AuthProvider/GitProvider (GitHub), TemplateRepository, AiDeckService
  server/                   Server-only: env, encrypted session, GitHub client, OpenAI-compatible AI client + ping, Discord alerts, rate limit
  stores/                   Zustand slices: workspace, ui, editor, present, session, ai, studio, layouts
  hooks/                    TanStack Query hooks, deck/file actions, global shortcuts
  components/slide/         SlideView + block registry (one component per block family)
  components/shell/         Header, sidebar, file tree
  features/                 One folder per screen: auth, repo, editor, customize, templates, studio, present, ai, commit, palette, profile
  app/api/                  auth/github/{login,callback}, auth/{me,logout}, github/{repos,tree,file,commit}, ai, templates, parse
```

**Why WebAssembly.** Parsing runs on every keystroke and template search runs on every filter change,
so both live in Rust. The browser loads the 260 KB module once and parses decks with no network
round-trip. Server and API routes load the same binary, so CI, bots and the app all
use the same parser. Templates are stored in the Wasm `TemplateStore`. In the browser it is persisted
to IndexedDB as a compact `SWT1` binary snapshot. On the server it lives per worker/function instance. To
make it durable, save `store.snapshot()` bytes to Cloudflare KV or R2 in `src/server/template-store.ts`.

**Design principles.**
- *Single responsibility:* parsing (Rust), look tokens, layout maths, source edits and rendering each live in their own module.
- *Open/closed:* new block types register in `components/slide/blocks/registry.ts`. Screens and customizer tabs are registries too.
- *Dependency inversion:* UI depends on the `GitProvider`, `TemplateRepository` and `AiDeckService` interfaces. `app-shell/services.tsx` is the only place concrete classes are chosen.
- *DRY:* every document edit is a pure function in `domain/source`, shared by the toolbar, palette, preview and customizer through `useDeckActions`.

### Security notes

- The GitHub token never reaches the browser: it lives in an encrypted, http-only, SameSite=Lax cookie and every GitHub call goes through `/api/github/*`. OAuth uses a one-time `state` cookie against CSRF.
- The AI key stays on the server and is never sent to the browser or returned by `/api/ai/health`.
- `/api/ai` is rate limited to 10 requests/min per IP per instance, and `/api/ai/health` to 12 checks/min.

## Licence

[MIT](LICENSE). Names, logos and icons of other companies belong to them, and their own terms apply.
[How to contribute](CONTRIBUTING.md) and [how to report a security problem](SECURITY.md).
