"use client";

import { useEffect, useState } from "react";

export function QrCode({ url, label, className }: { url: string; label: string; className?: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let alive = true;
    void import("qrcode")
      .then((q) => q.toDataURL(url, { margin: 2, width: 480, errorCorrectionLevel: "M" }))
      .then((d) => alive && setSrc(d));
    return () => {
      alive = false;
    };
  }, [url]);
  // eslint-disable-next-line @next/next/no-img-element -- a generated data: URL
  return src ? <img src={src} alt={label} className={className} /> : <div className={className} />;
}
