// Runs inside VS Code (see run.mjs). Throws on the first failed check.
const assert = require("node:assert/strict");
const path = require("node:path");
const vscode = require("vscode");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, what, ms = 10000) {
  for (let t = 0; t < ms; t += 100) {
    if (await check()) return;
    await wait(100);
  }
  throw new Error(`Timed out waiting for ${what}`);
}
const tabs = () => vscode.window.tabGroups.all.flatMap((g) => g.tabs);

exports.run = async function run() {
  const file = vscode.Uri.file(path.join(__dirname, "..", "sample", "demo.md"));
  const doc = await vscode.workspace.openTextDocument(file);
  await vscode.window.showTextDocument(doc);

  const ext = vscode.extensions.all.find((e) => e.packageJSON.name === "md2slides");
  assert.ok(ext, "extension is installed");
  await until(() => ext.isActive, "activation on a Markdown file");

  const commands = await vscode.commands.getCommands(true);
  for (const c of ["slidewise.openPreview", "slidewise.present", "slidewise.openInEditor", "slidewise.insertSlide", "slidewise.insertBlock", "slidewise.insertIcon", "slidewise.openText", "slidewise.refreshDecks"]) assert.ok(commands.includes(c), `${c} is registered`);

  await vscode.commands.executeCommand("slidewise.openPreview");
  await until(() => tabs().some((t) => t.label === "Slides · demo.md"), "the slides panel");

  // Opening again reuses the panel.
  await vscode.commands.executeCommand("slidewise.openPreview", file);
  await wait(300);
  assert.equal(tabs().filter((t) => t.label === "Slides · demo.md").length, 1, "one panel per file");

  await vscode.commands.executeCommand("slidewise.openInEditor", file);
  await until(() => tabs().some((t) => t.input instanceof vscode.TabInputCustom && t.input.viewType === "slidewise.editor"), "the custom slides editor");
  // The sidebar opens, and its rows (not addresses) work as targets of its buttons.
  await vscode.commands.executeCommand("workbench.view.extension.md2slides");
  await vscode.commands.executeCommand("slidewise.openText", { kind: "file", uri: file });
  await until(() => vscode.window.activeTextEditor?.document.uri.toString() === file.toString(), "the Markdown from a sidebar row");
  for (const t of tabs().filter((t) => t.label === "Slides · demo.md")) await vscode.window.tabGroups.close(t);
  await vscode.commands.executeCommand("slidewise.openPreview", { kind: "file", uri: file });
  await until(() => tabs().some((t) => t.label === "Slides · demo.md"), "slides from a sidebar row");
  // Suggestions while typing: the same ones as in the web editor, ranked by loose letters.
  const suggested = async (text) => {
    const d = await vscode.workspace.openTextDocument({ language: "markdown", content: text });
    await vscode.window.showTextDocument(d, vscode.ViewColumn.One);
    const list = await vscode.commands.executeCommand("vscode.executeCompletionItemProvider", d.uri, d.positionAt(text.length), text.slice(-1));
    return list.items.filter((i) => /^\d{3}$/.test(i.sortText ?? "")).sort((a, b) => (a.sortText < b.sortText ? -1 : 1)).map((i) => (typeof i.label === "string" ? i.label : i.label.label));
  };
  assert.equal((await suggested("# Hi\n\ntmln"))[0], "timeline");
  assert.equal((await suggested("```arch\nUser => postg"))[0], "PostgreSQL");
  assert.deepEqual((await suggested("```arch\nUser => Shop")).slice(0, 2), ["Shop", "Shopify"], "a name of your own stays first");
  assert.deepEqual(await suggested("Just some prose"), []);

  // Charts from .csv files: read on request, sent again when they change, and nothing else is readable.
  const { bindWebview } = require("../.vscode-test/bind.cjs");
  const sent = [];
  let say;
  const webview = { asWebviewUri: (u) => u, cspSource: "", postMessage: async (m) => sent.push(m), onDidReceiveMessage: (fn) => ((say = fn), { dispose() {} }) };
  const bound = bindWebview(webview, doc, ext.extensionUri);
  const last = (p) => sent.filter((m) => m.type === "data" && m.path === p).at(-1);
  say({ type: "ready" });
  await until(() => sent.some((m) => m.type === "dataFiles" && m.paths.includes("data/sales.csv")), "the list of .csv files");
  assert.ok(sent.find((m) => m.type === "init").settings.author, "comments have a name");
  say({ type: "readData", path: "data/sales.csv" });
  await until(() => last("data/sales.csv")?.text?.startsWith("Month,Revenue"), "the contents of a .csv file");
  for (const p of ["data/none.csv", "demo.md", "../package.json", "../outside.csv"]) {
    say({ type: "readData", path: p });
    await until(() => last(p), p);
    assert.equal(last(p).text, null, `${p} is not read`);
  }
  const csv = await vscode.workspace.openTextDocument(vscode.Uri.file(path.join(__dirname, "..", "sample", "data", "sales.csv")));
  const edit = new vscode.WorkspaceEdit();
  edit.insert(csv.uri, new vscode.Position(csv.lineCount, 0), "May,260,101\n");
  await vscode.workspace.applyEdit(edit);
  await until(() => last("data/sales.csv").text.includes("May,260"), "the numbers being typed");
  await vscode.window.showTextDocument(csv);
  await vscode.commands.executeCommand("workbench.action.files.revert");
  bound.dispose();
  console.log("md2slides VS Code integration tests passed");
};
