/** The deck's images, small enough for a phone's screen and connection. */

const WIDTH = 900;
const SMALL = 60_000;
/** All images of a deck together. */
const TOTAL = 6_000_000;

async function shrink(url: string): Promise<string> {
  if (url.length < SMALL || url.startsWith("data:image/svg")) return url;
  try {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob());
    const scale = Math.min(1, WIDTH / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const small = canvas.toDataURL("image/webp", 0.7);
    return small.length < url.length ? small : url;
  } catch {
    return url;
  }
}

export async function phoneImages(assets: Record<string, string> = {}): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let left = TOTAL;
  for (const [ref, url] of Object.entries(assets)) {
    const small = await shrink(url);
    if (small.length > left) continue;
    left -= small.length;
    out[ref] = small;
  }
  return out;
}
