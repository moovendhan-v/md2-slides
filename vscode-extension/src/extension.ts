import * as vscode from "vscode";
import { SlideEditorProvider } from "./custom-editor";
import { SlidePanels } from "./panels";
import { DecksView, uriOf } from "./decks-view";
import { registerSuggestions } from "./suggest";
import { SlideColorProvider } from "./colors";
import { SlideCompletionItemProvider } from "./completions";

/** Resolve the Markdown document a command targets (explorer/title URI, a sidebar row, or the active editor). */
async function targetDocument(target?: unknown): Promise<vscode.TextDocument | undefined> {
  const uri = uriOf(target);
  if (uri) return vscode.workspace.openTextDocument(uri);
  const doc = vscode.window.activeTextEditor?.document;
  if (doc && (doc.languageId === "markdown" || /\.(md|markdown)$/i.test(doc.uri.path))) return doc;
  void vscode.window.showWarningMessage("Open a Markdown (.md) file first.");
  return undefined;
}

export function activate(context: vscode.ExtensionContext) {
  const panels = new SlidePanels(context.extensionUri);
  const decks = new DecksView();
  const open = (d: vscode.TextDocument) => panels.open(d);

  context.subscriptions.push(
    panels,
    decks,
    vscode.window.createTreeView(DecksView.id, { treeDataProvider: decks, showCollapseAll: true }),
    vscode.commands.registerCommand("slidewise.refreshDecks", () => decks.refresh()),
    vscode.commands.registerCommand("slidewise.openText", async (target?: unknown) => {
      const uri = uriOf(target);
      if (uri) await vscode.window.showTextDocument(uri);
    }),
    vscode.languages.registerColorProvider({ language: "markdown" }, new SlideColorProvider()),
    vscode.languages.registerCompletionItemProvider(
      { language: "markdown" },
      new SlideCompletionItemProvider(),
      ":", "=", " ", "-", "/"
    ),

    vscode.commands.registerCommand("slidewise.openPreview", async (uri?: unknown) => {
      const doc = await targetDocument(uri);
      if (doc) panels.open(doc);
    }),
    ...(
      [
        ["slidewise.present", { type: "present" }],
        ["slidewise.insertSlide", { type: "newSlide" }],
        ["slidewise.insertBlock", { type: "insertBlock" }],
        ["slidewise.insertIcon", { type: "pickIcon" }],
      ] as const
    ).map(([id, action]) =>
      vscode.commands.registerCommand(id, async (uri?: unknown) => {
        const doc = await targetDocument(uri);
        if (doc) panels.open(doc, action);
      }),
    ),
    vscode.commands.registerCommand("slidewise.openInEditor", async (uri?: unknown) => {
      const doc = await targetDocument(uri);
      if (doc) await vscode.commands.executeCommand("vscode.openWith", doc.uri, SlideEditorProvider.viewType);
    }),
    vscode.window.registerCustomEditorProvider(SlideEditorProvider.viewType, new SlideEditorProvider(context.extensionUri), {
      webviewOptions: { retainContextWhenHidden: true },
    }),
  );
  registerSuggestions(context, open);
}


export function deactivate() {}
