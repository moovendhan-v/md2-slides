# Publishing

Push to `main` (or merge a pull request) and everything that changed is published:

| What | Where | Who does it |
| --- | --- | --- |
| Website | md2slides.cybertechmind.com | Cloudflare, from the same push |
| `md2slides-mcp` (MCP server, UTCP setup) | npm | `.github/workflows/publish.yml` |
| `@cybertechmind/md2slides-react` | npm | `.github/workflows/publish.yml` |
| VS Code extension | VS Code Marketplace, plus a GitHub release with the `.vsix`; Open VSX when `OVSX_PAT` is set | `.github/workflows/publish.yml` |

Tests run first, including the [screen tests](screen-tests.md); if they fail, no package is published. (Cloudflare deploys the website from the push by itself. To hold that back too, see "Protect the website" there.) Then each package is built and compared with the published one. If nothing in it changed, it is skipped.

## Version numbers

You don't have to do anything: a changed package gets the next patch version (0.3.0 → 0.3.1). The workflow doesn't commit that number back, so `package.json` can be behind what is published.

For a bigger step, set a higher `version` in that package's `package.json` and push. For the extension, also add an entry to `vscode-extension/CHANGELOG.md`.

Check what would be released, without publishing (this changes `version` in the `package.json`; undo it with git):

```bash
node scripts/release.mjs vscode   # or mcp, react
```

## One-time setup

Trusted publishing needs no passwords or tokens in the repository.

**npm**, once for each of the two packages: npmjs.com → the package → Settings → Trusted Publisher → GitHub Actions:

- Organization or user: `moovendhan-v`
- Repository: `md2-slides`
- Workflow filename: `publish.yml`
- Allow `npm publish`

Until that is set, the workflow uses the `NPM_TOKEN` repository secret.

**VS Code Marketplace:** marketplace.visualstudio.com/manage → the publisher → Trusted Publishing → Create:

- Repository owner: `moovendhan-v`
- Repository: `md2-slides`
- Workflow: `publish.yml`
- Environment: leave empty

If a `VSCE_PAT` secret exists, the workflow uses it instead. Those tokens (global Azure DevOps ones) stop working on 27 January 2027, so prefer trusted publishing and delete the secret.

**Open VSX** (for Cursor, VSCodium and others; optional): add an open-vsx.org token as the `OVSX_PAT` repository secret, after creating the `moovendhan-the-cybertechmind` namespace there.

## Claude plugin

`plugins/md2slides` is published by being on `main`: Claude Code installs it from this repository. Users get a change only when `version` in `plugins/md2slides/.claude-plugin/plugin.json` goes up, so raise it with every change.

The plugin runs a fixed version of `md2slides-mcp` (`plugins/md2slides/.mcp.json`), as Anthropic's directory requires. After a new version of that package is on npm, set it there and raise the plugin's `version`.

Check it, and try it without installing:

```bash
claude plugin validate --profile directory --strict plugins/md2slides
claude --plugin-dir plugins/md2slides
```

**Anthropic's directory** (so people can find it inside Claude), once: [claude.ai/directory/manage](https://claude.ai/directory/manage) → Submit new → Plugin bundle.

- Needs a paid Claude plan, and GitHub connected on claude.ai
- Repository: `moovendhan-v/md2-slides`
- Plugin path: `plugins/md2slides`
- Branch: `main`

The form asks about data. The plugin's README says what it runs, sends and stores. A person at Anthropic looks at plugins that start an npm package, so allow time for that.
