/** Images chosen, pasted or dropped by the user, read in the browser. */

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg", "image/avif": "avif" };

/** Images above this make a repository and its share links slow, and GitHub's limit is not far off. */
export const MAX_IMAGE_MB = 10;

export const isImageFile = (f: File) => f.type in EXT;

export interface ImageFile {
  dataUrl: string;
  ext: string;
}

/** Read an image file. Throws an error with a message for the user when it can't be used. */
export async function readImageFile(file: File): Promise<ImageFile> {
  const ext = EXT[file.type];
  if (!ext) throw new Error(`${file.name || "This file"} is not a supported image. Use PNG, JPG, GIF, WebP, AVIF or SVG.`);
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) throw new Error(`${file.name || "This image"} is larger than ${MAX_IMAGE_MB} MB.`);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error(`Could not read ${file.name || "the image"}.`));
    r.readAsDataURL(file);
  });
  return { dataUrl, ext };
}

const SHRINK_ABOVE = 1.2 * 1024 * 1024;
/** Twice a full-HD slide: sharp on 4K screens. */
const MAX_SIDE = 3840;

/** Re-encode large photos and screenshots, which otherwise make the repository and share links heavy. Never makes one bigger. */
export async function shrink(image: ImageFile): Promise<ImageFile> {
  if (!["png", "jpg"].includes(image.ext) || image.dataUrl.length * 0.75 < SHRINK_ABOVE) return image;
  try {
    const bitmap = await createImageBitmap(await (await fetch(image.dataUrl)).blob());
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/webp", 0.9);
    // Browsers without WebP encoding return a PNG.
    if (dataUrl.startsWith("data:image/webp") && dataUrl.length < image.dataUrl.length) return { dataUrl, ext: "webp" };
  } catch {
    // Keep the original.
  }
  return image;
}

/** File name (without extension) for an image: its own when it has a telling one, the time for pasted ones. */
export function assetName(file: Pick<File, "name">, now: Date): string {
  const own = file.name
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);
  if (own && own !== "image") return own;
  const two = (n: number) => String(n).padStart(2, "0");
  return `pasted-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
}

/** `stem.ext`, or `stem-2.ext` and so on when that is another image. */
export function freePath(stem: string, ext: string, taken: (path: string) => boolean): string {
  let path = `${stem}.${ext}`;
  for (let n = 2; taken(path); n++) path = `${stem}-${n}.${ext}`;
  return path;
}

/** Image files in a paste or drop. */
export const imagesIn = (data: DataTransfer | null): File[] => [...(data?.files ?? [])].filter((f) => f.type.startsWith("image/"));

/** Size in pixels, or zero when the browser can't tell. */
export async function pixelSize(file: Blob): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return { width: 0, height: 0 };
  } finally {
    URL.revokeObjectURL(url);
  }
}
