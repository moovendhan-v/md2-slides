import type { Metadata } from "next";
import { PlaygroundPage } from "@/features/playground/playground-page";

export const metadata: Metadata = {
  title: "Architecture diagram playground",
  description: "Type a few lines and get an architecture diagram with logos, boxes and arrows. No account needed.",
  alternates: { canonical: "/playground" },
};

export default function Page() {
  return <PlaygroundPage />;
}
