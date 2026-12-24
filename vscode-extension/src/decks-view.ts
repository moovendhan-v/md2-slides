import * as vscode from "vscode";
import { looksLikeDeck } from "./deck-detect";

const MAX_FILES = 2000;
/** A deck shows itself in its first lines; the rest of a long file isn't looked at. */
const HEAD_BYTES = 64 * 1024;
const SKIP = "**/{node_modules,.git,dist,build,out,vendor,.venv,.next}/**";

type Item = { kind: "group"; label: string; files: vscode.Uri[]; open: boolean } | { kind: "file"; uri: vscode.Uri };

const byPath = (a: vscode.Uri, b: vscode.Uri) => a.path.localeCompare(b.path, undefined, { numeric: true });
const same = (a: vscode.Uri | undefined, b: vscode.Uri | undefined) => a?.toString() === b?.toString();
const isMarkdown = (d: vscode.TextDocument) => d.uri.scheme !== "output" && (d.languageId === "markdown" || /\.(md|markdown)$/i.test(d.uri.path));

/** The md2slides sidebar: the file being edited, the workspace's decks, then its other Markdown files. A click opens slides. */
export class DecksView implements vscode.TreeDataProvider<Item>, vscode.Disposable {
  static readonly id = "slidewise.decks";
  private readonly changed = new vscode.EventEmitter<Item | undefined>();
  readonly onDidChangeTreeData = this.changed.event;
  private readonly subscriptions: vscode.Disposable[] = [this.changed];
  private files?: Promise<{ decks: vscode.Uri[]; others: vscode.Uri[] }>;
  private current?: vscode.Uri;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    const watcher = vscode.workspace.createFileSystemWatcher("**/*.{md,markdown}");
    const later = () => {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.refresh(), 400);
    };
    this.subscriptions.push(
      watcher,
      watcher.onDidCreate(later),
      watcher.onDidChange(later),
      watcher.onDidDelete(later),
      vscode.workspace.onDidChangeWorkspaceFolders(later),
      vscode.window.onDidChangeActiveTextEditor((e) => this.follow(e)),
    );
    this.follow(vscode.window.activeTextEditor);
  }

  refresh() {
    this.files = undefined;
    this.changed.fire(undefined);
  }

  /** Remember the last Markdown file edited: focusing the sidebar or the slides doesn't clear it. */
  private follow(editor: vscode.TextEditor | undefined) {
    if (!editor || !isMarkdown(editor.document) || same(this.current, editor.document.uri)) return;
    this.current = editor.document.uri;
    this.changed.fire(undefined);
  }

  async getChildren(item?: Item): Promise<Item[]> {
    if (item) return item.kind === "group" ? item.files.map((uri) => ({ kind: "file", uri })) : [];
    const { decks, others } = await (this.files ??= this.find());
    const groups: Item[] = [
      { kind: "group", label: "Current file", files: this.current ? [this.current] : [], open: true },
      { kind: "group", label: "Slide decks", files: decks, open: true },
      { kind: "group", label: "Other Markdown files", files: others, open: decks.length === 0 },
    ];
    return groups.filter((g) => g.kind === "group" && g.files.length > 0);
  }

  getTreeItem(item: Item): vscode.TreeItem {
    if (item.kind === "group") {
      const group = new vscode.TreeItem(item.label, item.open ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed);
      group.id = item.label;
      if (item.label !== "Current file") group.description = String(item.files.length);
      return group;
    }
    const file = new vscode.TreeItem(item.uri.path.split("/").pop() ?? "", vscode.TreeItemCollapsibleState.None);
    const folder = vscode.workspace.asRelativePath(item.uri).split("/").slice(0, -1).join("/");
    file.description = folder;
    file.tooltip = `${vscode.workspace.asRelativePath(item.uri)}\nClick to open as slides`;
    file.iconPath = new vscode.ThemeIcon("preview");
    file.contextValue = "markdown";
    file.command = { command: "slidewise.openPreview", title: "Open as Slides", arguments: [item.uri] };
    return file;
  }

  private async find() {
    const uris = (await vscode.workspace.findFiles("**/*.{md,markdown}", SKIP, MAX_FILES)).sort(byPath);
    const decks: vscode.Uri[] = [];
    const others: vscode.Uri[] = [];
    const deck = new Array<boolean>(uris.length).fill(false);
    let next = 0;
    // A few at a time, so a workspace with many files (or a remote one) stays quick.
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        while (next < uris.length) {
          const i = next++;
          try {
            const bytes = await vscode.workspace.fs.readFile(uris[i]);
            deck[i] = looksLikeDeck(new TextDecoder().decode(bytes.subarray(0, HEAD_BYTES)));
          } catch {
            // Deleted or unreadable since it was listed: treated as plain Markdown.
          }
        }
      }),
    );
    uris.forEach((uri, i) => (deck[i] ? decks : others).push(uri));
    return { decks, others };
  }

  dispose() {
    clearTimeout(this.timer);
    for (const s of this.subscriptions) s.dispose();
  }
}

/** The file a sidebar row stands for (its buttons get the row, not the address). */
export const uriOf = (target: unknown): vscode.Uri | undefined => {
  if (target instanceof vscode.Uri) return target;
  const uri = (target as { uri?: unknown } | undefined)?.uri;
  return uri instanceof vscode.Uri ? uri : undefined;
};
