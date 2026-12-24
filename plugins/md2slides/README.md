# md2slides for Claude

Ask Claude for a slide deck or an architecture diagram. It writes a Markdown file into your project, checks it with the md2slides engine, fixes what is wrong and gives you a link to look at it.

## Install

In Claude Code:

```bash
claude plugin install md2slides --marketplace moovendhan-v/md2-slides
```

Before Claude Code 2.1.292, run `claude plugin marketplace add moovendhan-v/md2-slides` and then `claude plugin install md2slides@md2slides`.

It needs Node.js 18.17 or newer.

## Use

Ask in your own words, or call a skill directly:

- `/md2slides:deck a 6-slide review of our Q3 migration`
- `/md2slides:architecture of this repository`

Open the file later at [md2slides.cybertechmind.com](https://md2slides.cybertechmind.com) or in the md2slides VS Code extension, to edit, present or export it.

## What it runs, sends and stores

- **Runs:** a local MCP server, the npm package [`md2slides-mcp`](https://www.npmjs.com/package/md2slides-mcp), started with `npx` at a fixed version. The first start downloads it from npm.
- **Writes:** only `.md` files, inside the project you have open. In an app without a project they go into the `md2slides` folder in your home folder.
- **Sends:** nothing. The server makes no network requests, and there is no tracking or account.
- **Preview links:** the deck is packed into the part of the link after `#`, which browsers don't send to the website. Anyone who has the link can read the deck.

Your conversation with Claude is handled by Claude as usual.

## Help

[Open an issue](https://github.com/moovendhan-v/md2-slides/issues). MIT licence.
