import * as vscode from "vscode";
import { suggest, type SuggestionKind } from "../../src/domain/suggest";
import { fuzzy } from "../../src/domain/suggest/fuzzy";

const KIND: Record<SuggestionKind, vscode.CompletionItemKind> = {
  block: vscode.CompletionItemKind.Snippet,
  value: vscode.CompletionItemKind.Value,
  key: vscode.CompletionItemKind.Keyword,
  name: vscode.CompletionItemKind.Module,
  arrow: vscode.CompletionItemKind.Operator,
};

/** Letters too: VS Code doesn't suggest while typing words in Markdown unless a provider asks for each one. */
export const TRIGGERS = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:= -/[!`,"];

/** The same suggestions as in the web editor (src/domain/suggest), shown by VS Code. */
export class SlideCompletionItemProvider implements vscode.CompletionItemProvider {
  provideCompletionItems(document: vscode.TextDocument, position: vscode.Position, _token: vscode.CancellationToken, context: vscode.CompletionContext): vscode.CompletionList | undefined {
    const asked = context.triggerKind === vscode.CompletionTriggerKind.Invoke;
    const lines = document.getText().split(/\r?\n/);
    const found = suggest(lines, position.line, position.character, { asked });
    if (!found) return undefined;
    const range = new vscode.Range(position.line, found.from, position.line, position.character);
    const typed = document.getText(range);
    const item = (label: string, order: number) => {
      const c = new vscode.CompletionItem(label);
      c.range = range;
      // Ranked and filtered here, so VS Code only has to keep the order.
      c.filterText = fuzzy(typed, label) ? label : typed || label;
      c.sortText = String(order).padStart(3, "0");
      return c;
    };
    const items = found.items.map((s, i) => {
      const c = item(s.label, i + 1);
      c.kind = KIND[s.kind];
      c.insertText = new vscode.SnippetString(s.insert);
      c.detail = s.detail;
      if (s.doc) c.documentation = new vscode.MarkdownString(s.doc);
      if (i === 0 && found.sure) c.preselect = true;
      if (s.kind === "arrow" || (s.kind === "key" && s.insert.endsWith(": "))) c.command = { command: "editor.action.triggerSuggest", title: "Suggest" };
      return c;
    });
    // A new name in a diagram: Enter keeps it as typed, as VS Code always has something selected.
    if (!found.sure && typed.trim() && found.items[0].kind === "name" && found.items[0].label !== typed) {
      const own = item(typed, 0);
      own.kind = vscode.CompletionItemKind.Text;
      own.detail = "as typed";
      own.preselect = true;
      items.unshift(own);
    }
    return new vscode.CompletionList(items, true);
  }
}
