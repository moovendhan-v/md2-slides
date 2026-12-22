import DOMPurify from "dompurify";

/**
 * Mermaid SVG, with its labels (HTML inside <foreignObject>). Mermaid already runs in strict
 * mode; this is a second check before the markup reaches the page.
 */
export const sanitizeSvg = (svg: string): string =>
  DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true, html: true },
    ADD_TAGS: ["style", "foreignObject"],
    HTML_INTEGRATION_POINTS: { foreignobject: true },
  });

/** KaTeX output: HTML and MathML, no scripts or handlers. */
export const sanitizeMath = (html: string): string => DOMPurify.sanitize(html, { USE_PROFILES: { html: true, mathMl: true, svg: true } });
