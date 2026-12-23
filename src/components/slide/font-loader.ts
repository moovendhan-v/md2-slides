import { googleFontUrl, googleFontUrlPlain } from "@/domain/deck/web-fonts";

const asked = new Set<string>();

/** Load a Google Font into the page once. Offline or unknown fonts leave the deck's fallback font. */
export function loadWebFont(name: string) {
  if (asked.has(name)) return;
  asked.add(name);
  const add = (href: string, retry?: () => void) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.crossOrigin = "anonymous"; // so exports can read and embed it
    link.href = href;
    if (retry) link.onerror = () => (link.remove(), retry());
    document.head.appendChild(link);
  };
  add(googleFontUrl(name), () => add(googleFontUrlPlain(name)));
}
