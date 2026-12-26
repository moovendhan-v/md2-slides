import type { Metadata } from "next";
import { Embed } from "./embed";

export const metadata: Metadata = { title: "md2slides", robots: { index: false, follow: false } };

/** Slides inside another page, such as Md2Magic's. That page sends the deck; nothing here reads an account. */
export default function EmbedPage() {
  return <Embed />;
}
