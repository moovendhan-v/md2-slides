import { execFile } from "node:child_process";
import { userInfo } from "node:os";
import * as vscode from "vscode";
import type { EmbedSettings, HostMessage, WebviewMessage } from "../../src/embed/vscode/protocol";
import { webviewHtml } from "./html";

export interface BindOptions {
  /** Messages to send once the webview has loaded the deck (e.g. present, newSlide). */
  afterInit?: HostMessage[];
}

const settings = (): EmbedSettings => ({ view: vscode.workspace.getConfiguration("slidewise").get("defaultView", "preview") });

/** Who comments: the name on their Git commits, or on this computer. */
const author = (folder: vscode.Uri | undefined) =>
  new Promise<string>((done) => {
    const cwd = folder?.scheme === "file" && vscode.workspace.isTrusted ? folder.fsPath : undefined;
    execFile("git", ["config", "user.name"], { cwd, timeout: 2000 }, (_, out) => done(out?.trim() || userInfo().username));
  }).catch(() => "me");

/** Replace the whole document with `text` (no-op when unchanged). */
async function applyText(document: vscode.TextDocument, text: string) {
  if (document.getText() === text) return;
  const edit = new vscode.WorkspaceEdit();
  edit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), text);
  await vscode.workspace.applyEdit(edit);
}

/** Reveal `line` in the text editor showing `document`, opening one beside if needed. */
async function reveal(document: vscode.TextDocument, line: number) {
  const pos = new vscode.Position(Math.min(line, document.lineCount - 1), 0);
  const shown = vscode.window.visibleTextEditors.find((e) => e.document === document);
  const editor = shown ?? (await vscode.window.showTextDocument(document, { viewColumn: vscode.ViewColumn.One, preserveFocus: false }));
  editor.selection = new vscode.Selection(pos, pos);
  editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
}

/** Insert `text` at the cursor of the editor showing `document` (or its last known cursor). */
async function insertText(document: vscode.TextDocument, fallback: vscode.Position, text: string) {
  const editor = vscode.window.visibleTextEditors.find((e) => e.document === document);
  if (editor) {
    await editor.edit((b) => b.insert(editor.selection.active, text));
    return;
  }
  const edit = new vscode.WorkspaceEdit();
  edit.insert(document.uri, fallback, text);
  await vscode.workspace.applyEdit(edit);
}

/**
 * Connect a webview to a Markdown document: render the md2slides app, keep
 * both sides in sync (the document is the source of truth), and follow the
 * text cursor. Shared by the side panel and the custom editor.
 */
export function bindWebview(webview: vscode.Webview, document: vscode.TextDocument, extensionUri: vscode.Uri, opts: BindOptions = {}): vscode.Disposable {
  const folders = (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri);
  webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(extensionUri, "dist"), vscode.Uri.joinPath(document.uri, ".."), ...folders] };
  webview.html = webviewHtml(webview, extensionUri, document);

  // Paths are as in the workspace. A file opened on its own has its whole address, and only its folder is read.
  const root = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
  const several = folders.length > 1;
  const nameOf = (uri: vscode.Uri) => vscode.workspace.asRelativePath(uri);
  const uriOf = (path: string) => {
    if (!root) return vscode.Uri.joinPath(document.uri.with({ path: "/" }), path);
    const folder = several ? vscode.workspace.workspaceFolders?.find((f) => path.startsWith(`${f.name}/`)) : undefined;
    return folder ? vscode.Uri.joinPath(folder.uri, path.slice(folder.name.length + 1)) : vscode.Uri.joinPath(root, path);
  };
  const inside = (uri: vscode.Uri) => (root ? folders : [vscode.Uri.joinPath(document.uri, "..")]).some((f) => uri.path.startsWith(`${f.path.replace(/\/$/, "")}/`));
  /** Files the slides show data from, by address. */
  const reading = new Map<string, string>();
  const sendData = async (uri: vscode.Uri, path: string) => {
    let text: string | null = null;
    try {
      const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
      text = open ? open.getText() : new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
    } catch {
      // Not there.
    }
    send({ type: "data", path, text });
  };
  const readData = (path: string) => {
    const uri = uriOf(path);
    if (!/\.(csv|tsv)$/i.test(path) || !inside(uri)) return send({ type: "data", path, text: null });
    reading.set(uri.toString(), path);
    void sendData(uri, path);
  };
  const listData = async () => send({ type: "dataFiles", paths: root ? (await vscode.workspace.findFiles("**/*.{csv,tsv}", "**/node_modules/**", 500)).map(nameOf).sort() : [] });
  const watcher = vscode.workspace.createFileSystemWatcher("**/*.{csv,tsv}");
  const changed = (uri: vscode.Uri) => {
    const path = reading.get(uri.toString());
    if (path) void sendData(uri, path);
  };
  const listed = (uri: vscode.Uri) => {
    changed(uri);
    void listData();
  };

  const send = (m: HostMessage) => void webview.postMessage(m);
  let pending = Promise.resolve();
  let cursor = vscode.window.visibleTextEditors.find((e) => e.document === document)?.selection.active ?? new vscode.Position(0, 0);

  const subs = [
    watcher,
    watcher.onDidChange(changed),
    watcher.onDidCreate(listed),
    watcher.onDidDelete(listed),
    webview.onDidReceiveMessage((m: WebviewMessage) => {
      if (m.type === "ready") {
        void author(root).then((name) => {
          send({ type: "init", text: document.getText(), fileName: vscode.workspace.asRelativePath(document.uri), settings: { ...settings(), author: name } });
          send({ type: "cursor", line: cursor.line });
          void listData();
          for (const msg of opts.afterInit ?? []) send(msg);
        });
      } else if (m.type === "edit") pending = pending.then(() => applyText(document, m.text));
      else if (m.type === "reveal") void reveal(document, m.line);
      else if (m.type === "readData") readData(m.path);
      else if (m.type === "insertText") pending = pending.then(() => insertText(document, cursor, m.text));
      else if (m.type === "openExternal") void vscode.env.openExternal(vscode.Uri.parse(m.url));
    }),
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document === document && e.contentChanges.length) send({ type: "update", text: document.getText() });
      // A chart follows its file while it is typed in.
      else if (e.contentChanges.length) changed(e.document.uri);
    }),
    vscode.window.onDidChangeTextEditorSelection((e) => {
      if (e.textEditor.document !== document) return;
      cursor = e.selections[0].active;
      send({ type: "cursor", line: cursor.line });
    }),
  ];
  return vscode.Disposable.from(...subs);
}
