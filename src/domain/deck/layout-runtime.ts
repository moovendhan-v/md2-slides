/**
 * How custom-layout frames get their styles. The app uses the Tailwind Play CDN, Google Fonts
 * and the Phosphor CDN, and lets the frame run scripts; embeds that can't load from CDNs (the
 * React package) replace this module with styles built ahead of time and a frame with no scripts.
 */

import { googleFontUrl } from "./web-fonts";

const close = "</scr" + "ipt>";

const FONT_CSS =
  "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono&family=Space+Grotesk:wght@500;700&family=Instrument+Serif&family=IBM+Plex+Sans:wght@400;600&family=JetBrains+Mono&display=swap";

/**
 * PDF export can't read this sandboxed iframe, so on a `m2s-capture` message it posts back its
 * own HTML, with the Tailwind styles already generated, for the exporter to render script-free.
 */
const CAPTURE =
  `addEventListener("message",function(e){var m=e.data;if(!m||m.type!=="m2s-capture")return;` +
  `document.fonts.ready.then(function(){parent.postMessage({type:"m2s-captured",id:m.id,html:"<!doctype html>"+document.documentElement.outerHTML},"*")})});`;

/** `sandbox` attribute of the layout frame. */
export const LAYOUT_SANDBOX = "allow-scripts";

/** `<head>` content: Tailwind (configured with `tailwindConfig`), fonts and icons. */
export const LAYOUT_HEAD = (tailwindConfig: string, webFonts: string[]): string =>
  `<script src="https://cdn.tailwindcss.com">${close}<script>${tailwindConfig}${close}` +
  `<link rel="stylesheet" crossorigin="anonymous" href="${FONT_CSS}">` +
  webFonts.map((f) => `<link rel="stylesheet" crossorigin="anonymous" href="${googleFontUrl(f)}">`).join("") +
  `<link rel="stylesheet" crossorigin="anonymous" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.1/src/regular/style.css">`;

/** Script at the end of the frame's body. */
export const LAYOUT_SCRIPT = `<script>${CAPTURE}${close}`;
