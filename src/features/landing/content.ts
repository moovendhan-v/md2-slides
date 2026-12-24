import { BRAND } from "@/lib/brand";

/** All landing-page copy, in one place (edit words here, not in components). */

export const HERO = {
  badge: "Open source · Markdown → slides · synced to GitHub",
  title: ["Your slides are", "just a Markdown file."],
  sub: "Stop fighting slide tools. Edit the .md in your repo, push, and the deck you show your client updates itself. Code, diagrams and data stay in sync with the code they describe.",
};

/** The live demo types these versions of one file, in order, then loops. */
export const DEMO_SCRIPT = [
  "---\ntheme: zinc\n---\n\n# Q3 platform review\nWhat we shipped for Acme Corp\n",
  "---\ntheme: zinc\n---\n\n# Q3 platform review\nWhat we shipped for Acme Corp\n\n---\n\n## Results\n\n:::stats style=big\n- 4 min | CI time, was 38\n- 0 | Incidents in 90 days\n- 12 | Releases per week\n:::\n",
  "---\ntheme: midnight\naccent: #a78bfa\n---\n\n# Q3 platform review\nWhat we shipped for Acme Corp\n\n---\n\n## Results\n\n:::stats style=big\n- 4 min | CI time, was 38\n- 0 | Incidents in 90 days\n- 12 | Releases per week\n:::\n",
  "---\ntheme: midnight\naccent: #a78bfa\n---\n\n# Q3 platform review\nWhat we shipped for Acme Corp\n\n---\n\n## Results\n\n:::stats style=big\n- 4 min | CI time, was 38\n- 0 | Incidents in 90 days\n- 12 | Releases per week\n:::\n\n---\n\n## Next quarter\n\n:::cards style=glass cols=3\n- rocket | Multi-region | Active-active in EU + US\n- shield-check | SOC 2 | Audit in November\n- gauge | p99 < 100ms | Edge caching\n:::\n",
];

export const WORKS_WITH: [string, string][] = [
  ["github-logo", "GitHub"],
  ["code", "VS Code"],
  ["sparkle", "Claude plugin"],
  ["flow-arrow", "Mermaid"],
  ["cloud", "Cloudflare"],
  ["file-html", "Any browser"],
];

export const PAINS: { pain: string; fix: string; icon: string; detail: string }[] = [
  { icon: "copy", pain: "Copy-pasting code into slides that are stale by Friday", fix: "Code blocks live in the deck file", detail: "Highlighted lines, click-to-step walkthroughs, even imports straight from your repo with <<<." },
  { icon: "git-diff", pain: "“Which version did we send the client?”", fix: "The deck is a file in Git", detail: "Every change is a commit you can review, diff and roll back. Pull requests for slides." },
  { icon: "paint-brush", pain: "Waiting on design for every tweak", fix: "Themes, layouts and components", detail: "Pick a theme, drag blocks around, and it looks designed. The Markdown stays readable." },
  { icon: "paperclip", pain: "Emailing a 40 MB .pptx", fix: "A link, or one HTML file", detail: "Share a view-only link (nothing stored on a server) or export an offline HTML presentation." },
];

/** Shared look for the workflow slides (front matter, as in any deck). */
const WORKFLOW_LOOK = "---\ntheme: zinc\naccent: #3b82f6\nbg: mesh\nglass: true\nnums: false\n---\n";

export const WORKFLOW: { n: string; title: string; text: string; code: string; slide: string }[] = [
  {
    n: "01",
    title: "Write (or let Claude write)",
    text: "Plain Markdown with blocks for cards, stats, timelines, code and Mermaid.",
    code: "## Everything is a block\n\n:::cards style=glass cols=3\n- lightning | Live preview | …\n- squares-four | Components | …\n:::",
    slide: `${WORKFLOW_LOOK}^ Write\n## Everything is a block\n:::cards style=glass cols=3\n- lightning | Live preview | Every keystroke re-renders\n- squares-four | Components | Cards, stats, charts, Mermaid\n- git-branch | In your repo | One .md file per deck\n:::`,
  },
  {
    n: "02",
    title: "Push to your repo",
    text: "The dashboard syncs with GitHub. Your deck sits next to the code it explains.",
    code: "git add decks/q3.md\ngit commit -m \"Q3 review: add results\"\ngit push",
    slide: `${WORKFLOW_LOOK}^ Q3 review\n## Results\n:::stats style=boxed\n- 42% | Faster deploys | +12%\n- 99.9% | Uptime\n- 3x | Release cadence | +1x\n:::`,
  },
  {
    n: "03",
    title: "Present or share",
    text: "Full presenter with notes, pen and timer, a share link or one offline HTML file.",
    code: "```ts deck.ts {2|3}\nconst deck = await parse(\"q3.md\");\nconst link = await share(deck);\npresent(deck);\n```",
    slide: `${WORKFLOW_LOOK}^ Present\n## One deck, three ways out\n:::cards style=outline cols=3\n- presentation | Presenter | Notes, pen, laser and timer\n- share-network | Share link | The deck travels in the link\n- file-html | HTML file | Works offline, anywhere\n:::`,
  },
];

const MCP_JSON = '"md2slides": {\n  "command": "npx",\n  "args": ["-y", "md2slides-mcp"]\n}';

export interface SetupClient {
  name: string;
  /** What to do with the code, in one line. */
  how: string;
  code: string;
}

export const AI_SETUP: { id: "plugin" | "mcp" | "utcp"; name: string; hint: string; about: string; clients: SetupClient[]; steps: [string, string][]; prompt: string; result: string[] }[] = [
  {
    id: "plugin",
    name: "Claude plugin",
    hint: "Easiest: one command",
    about: "For Claude Code. Free, no md2slides account needed. It adds two commands: /md2slides:deck writes slides, /md2slides:architecture draws your project’s architecture.",
    clients: [
      { name: "Install", how: "Run this in a terminal, then open Claude Code in your project.", code: BRAND.pluginInstall },
      { name: "Older Claude Code", how: "Before version 2.1.292, run these two lines instead.", code: "claude plugin marketplace add moovendhan-v/md2-slides\nclaude plugin install md2slides@md2slides" },
      { name: "Update", how: "Get the newest version.", code: "claude plugin marketplace update md2slides\nclaude plugin update md2slides@md2slides" },
    ],
    steps: [
      ["terminal-window", "Install the plugin once"],
      ["chat-circle-text", "Ask for a deck or a diagram"],
      ["check-circle", "Claude writes it and fixes any problems"],
      ["file-md", "You get the .md file and a link"],
    ],
    prompt: "/md2slides:deck a 6-slide intro to this project for new team members",
    result: ["create_deck decks/team-intro.md · 6 slides · 0 problems", "preview: md2slides.cybertechmind.com/v#AQBVj1F…"],
  },
  {
    id: "mcp",
    name: "MCP",
    hint: "Claude Desktop, Cursor, VS Code",
    about: "Runs on your computer with npx. Claude writes the .md file straight into your project.",
    clients: [
      { name: "Claude Desktop", how: "Settings → Developer → Edit Config, paste this, then restart Claude.", code: `{\n  "mcpServers": {\n    ${MCP_JSON.replace(/\n/g, "\n    ")}\n  }\n}` },
      { name: "Cursor", how: "Put this in .cursor/mcp.json.", code: `{\n  "mcpServers": {\n    ${MCP_JSON.replace(/\n/g, "\n    ")}\n  }\n}` },
      { name: "VS Code", how: "Put this in .vscode/mcp.json.", code: `{\n  "servers": {\n    ${MCP_JSON.replace(/\n/g, "\n    ")}\n  }\n}` },
      { name: "Claude Code", how: "Without the plugin: run this in your project folder.", code: "claude mcp add md2slides -- npx -y md2slides-mcp" },
    ],
    steps: [
      ["chat-circle-text", "You ask Claude"],
      ["check-circle", "Engine validates"],
      ["file-md", "decks/acme-q3.md written"],
      ["squares-four", "Shows in your dashboard"],
    ],
    prompt: "Make a 6-slide client update in decks/acme-q3.md: results as stats, the new architecture as a Mermaid diagram, and next quarter's plan.",
    result: ["create_deck decks/acme-q3.md · 6 slides · 0 problems", "preview: md2slides.cybertechmind.com/v#AQBVj1F…"],
  },
  {
    id: "utcp",
    name: "UTCP",
    hint: "Agents with many tools",
    about: "The Universal Tool Calling Protocol lets an agent call this website’s tools directly, next to your other UTCP tools. It can write files too.",
    clients: [
      { name: "Claude Code", how: "Run both lines in your project folder.", code: 'npx -y md2slides-mcp utcp init\nclaude mcp add utcp -e UTCP_CONFIG_FILE="$PWD/.utcp_config.json" -- npx -y @utcp/code-mode-mcp' },
      { name: "Claude Desktop", how: "Run “npx -y md2slides-mcp utcp init” in a folder, then add this with the path it prints.", code: '{\n  "mcpServers": {\n    "utcp": {\n      "command": "npx",\n      "args": ["-y", "@utcp/code-mode-mcp"],\n      "env": {\n        "UTCP_CONFIG_FILE": "/path/to/.utcp_config.json"\n      }\n    }\n  }\n}' },
      { name: "Config file", how: "Already using UTCP? Add this to manual_call_templates.", code: `{\n  "name": "md2slides",\n  "call_template_type": "http",\n  "http_method": "GET",\n  "url": "${BRAND.url}/utcp.json"\n}` },
    ],
    steps: [
      ["chat-circle-text", "You ask Claude"],
      ["plugs-connected", "It finds the tools in utcp.json"],
      ["check-circle", "Engine validates"],
      ["share-network", "You get a link to the deck"],
    ],
    prompt: "Make a 6-slide client update for Acme: results as stats, the new architecture as a Mermaid diagram, and next quarter's plan. Give me the link.",
    result: ["md2slides.create_deck_link · 6 slides · 0 problems", "md2slides.cybertechmind.com/v#AQBVj1F…"],
  },
];

export const AI_INTRO = {
  title: "Let Claude write the deck.",
  sub: "Connect Claude once. It reads the syntax, writes the slides, fixes anything the engine flags, and hands you a link.",
};

export const VSCODE = {
  title: "Slides next to your code.",
  sub: "Open any .md file as slides without leaving VS Code. Edit the text or the slide; both stay in sync.",
  points: [
    ["squares-four", "The same editor as the web app", "Live preview, components, themes and layouts."],
    ["presentation", "Present from VS Code", "Full presenter with notes, timer, pen and laser."],
    ["wifi-slash", "Works offline", "Slides render on your computer. No sign-in needed."],
  ] as [string, string, string][],
};

export const EXPORTS: [string, string, string][] = [
  ["share-network", "Share link", "The deck travels inside the link. Optional password, expiry, QR code."],
  ["file-html", "HTML presentation", "One offline file with the full presenter and speaker view."],
  ["file-pdf", "PDF", "One slide per page, for the client who needs an attachment."],
  ["code", "VS Code", "Open any .md as slides beside your code."],
];

export const FAQ: [string, string][] = [
  ["Is it free?", "Yes. md2slides is open source. If it saves you time, you can support development through GitHub Sponsors, Buy Me a Coffee or Open Collective."],
  ["Where are my decks stored?", "In your own GitHub repositories. md2slides reads and commits through the GitHub API; there is no md2slides database."],
  ["Do share links upload my deck?", "No. The deck is compressed into the link itself (the part after #, which browsers never send to servers). Add a password to encrypt it."],
  ["Is it just Markdown?", "Yes, plus a few readable extensions: :::cards, :::stats, :::timeline, Mermaid diagrams, <!-- layout: … --> and front matter for themes. See the syntax reference."],
  ["Can AI generate decks?", "Yes. In the app, or from Claude Code with the free md2slides plugin, which writes checked .md files into your project. Claude Desktop, Cursor and VS Code can use the MCP server instead. Agents that use UTCP can call the tools at /utcp.json."],
  ["Does it work offline?", "The HTML export is a single offline file with the full presenter. The VS Code extension renders locally too."],
];
