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
