import type { Metadata, Viewport } from "next";
import { RemotePage } from "@/features/remote/remote-page";

export const metadata: Metadata = {
  title: "Phone remote",
  description: "Control a running md2slides presentation from your phone.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#09090b", width: "device-width", initialScale: 1, viewportFit: "cover" };

/** Opened by the QR code in the presenter. The secret is in the URL fragment, which never reaches this server. */
export default function Page() {
  return <RemotePage />;
}
