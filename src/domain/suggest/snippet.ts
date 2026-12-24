/** Reads a VS Code snippet (`${1:text}`, `${1|a,b|}`, `$1`) as plain text, with the first stop to select. */
export function plainSnippet(snippet: string): { text: string; select: [number, number] } {
  let text = "";
  let stop: [number, number] | null = null;
  const re = /\\([$}\\])|\$\{(\d+)(?::((?:\\[$}\\]|[^}\\]|\\(?![$}\\]))*)|\|([^|]*)\|)?\}|\$(\d+)/g;
  let from = 0;
  for (let m = re.exec(snippet); m; m = re.exec(snippet)) {
    text += snippet.slice(from, m.index);
    from = re.lastIndex;
    if (m[1]) {
      text += m[1];
      continue;
    }
    const value = m[3]?.replace(/\\([$}\\])/g, "$1") ?? m[4]?.split(",")[0] ?? "";
    stop ??= [text.length, text.length + value.length];
    text += value;
  }
  text += snippet.slice(from);
  return { text, select: stop ?? [text.length, text.length] };
}

/** Text that is inserted exactly as it is. */
export const literal = (s: string) => s.replace(/[$}\\]/g, "\\$&");
