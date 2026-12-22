// Package version of src/components/slide/blocks/katex-loader.ts: KaTeX is bundled (its
// stylesheet is in the package's styles.css), so nothing loads from a CDN.
export type KaTeXAPI = {
  renderToString(expr: string, opts: { displayMode: boolean; throwOnError: boolean; output: string }): string;
};

let katexPromise: Promise<KaTeXAPI> | null = null;

export function loadKaTeX(): Promise<KaTeXAPI> {
  katexPromise ??= import("katex").then((m) => m.default as unknown as KaTeXAPI);
  return katexPromise;
}
