"use client";

/**
 * Loads KaTeX for :::math blocks. The app loads it from jsDelivr; embeds that bundle KaTeX
 * (the React package) replace this module.
 */

// KaTeX version pinned for reproducibility.
const KATEX_VERSION = "0.16.11";
const KATEX_CSS = `https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/katex.min.css`;
const KATEX_JS = `https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/katex.min.js`;

export type KaTeXAPI = {
  renderToString(expr: string, opts: { displayMode: boolean; throwOnError: boolean; output: string }): string;
};

let katexPromise: Promise<KaTeXAPI> | null = null;

export function loadKaTeX(): Promise<KaTeXAPI> {
  if (katexPromise) return katexPromise;
  katexPromise = new Promise((resolve, reject) => {
    // Inject CSS once
    if (!document.getElementById("katex-css")) {
      const link = document.createElement("link");
      link.id = "katex-css";
      link.rel = "stylesheet";
      link.href = KATEX_CSS;
      document.head.appendChild(link);
    }
    // KaTeX JS already loaded (window.katex)
    if ((window as unknown as Record<string, unknown>).katex) {
      resolve((window as unknown as Record<string, KaTeXAPI>).katex);
      return;
    }
    const script = document.createElement("script");
    script.src = KATEX_JS;
    script.onload = () => resolve((window as unknown as Record<string, KaTeXAPI>).katex);
    script.onerror = () => reject(new Error("Failed to load KaTeX"));
    document.head.appendChild(script);
  });
  return katexPromise;
}
