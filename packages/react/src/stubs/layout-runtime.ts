// Package version of src/domain/deck/layout-runtime.ts: custom-layout frames use Tailwind CSS
// generated at build time (from every built-in layout) and the bundled icon font, so the frame
// loads nothing from a CDN and runs no script. It keeps the host's origin only so it can load
// that font from the host.
import layoutCss from "./layouts.generated.css";
import phosphorCss from "@phosphor-icons/web/regular/style.css";

const PHOSPHOR_WOFF2 = new URL("./Phosphor.woff2", import.meta.url).href;

// The icon CSS, with its font pointed at the copy served next to the bundle.
const ICONS = phosphorCss.replace(/@font-face\s*{[^}]*}/, `@font-face{font-family:"Phosphor";src:url("${PHOSPHOR_WOFF2}") format("woff2");font-weight:normal;font-style:normal;font-display:block}`);

export const LAYOUT_SANDBOX = "allow-same-origin";

/** The app passes its Play CDN config; prebuilt styles don't need it. */
export const LAYOUT_HEAD = (): string => `<style>${layoutCss}</style><style>${ICONS}</style>`;

export const LAYOUT_SCRIPT = "";
