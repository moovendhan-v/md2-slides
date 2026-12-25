import type { Crop, ImageItem, Presentation } from "@/domain/import/types";
import type { WriteOptions, Written } from "@/domain/import/to-markdown";
import { MAX_IMAGE_MB, shrink, type ImageFile } from "@/lib/image-file";

/** A PowerPoint file opened in the browser. Nothing of it is sent anywhere. */
export interface OpenedPresentation {
  /** File name without its extension. */
  name: string;
  presentation: Presentation;
  write: (options: WriteOptions) => Written;
  /** A picture of the file, ready for the repository, or small for a preview. Null: browsers can't show it. */
  picture: (it: PictureOf, small?: boolean) => Promise<ImageFile | null>;
}

export type PictureOf = Pick<ImageItem, "media" | "crop">;
export const pictureKey = (it: PictureOf) => `${it.media}#${it.crop ? [it.crop.l, it.crop.t, it.crop.r, it.crop.b].join() : ""}`;


const MAX_MB = 200;
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", jpe: "image/jpeg", jfif: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp", bmp: "image/bmp" };
const extOf = (path: string) => path.split(".").pop()!.toLowerCase();
export const isShowable = (it: PictureOf) => extOf(it.media) in TYPES;

/** Opens a .pptx. Throws an error with a message for the user when it can't be read. */
export async function openPresentation(file: File): Promise<OpenedPresentation> {
  const other = file.name.match(/\.(odp|key)$/i)?.[1].toLowerCase();
  if (other) throw new Error(`${other === "key" ? "Keynote" : "LibreOffice"} files can't be read. Export it as PowerPoint (.pptx) first, then import that.`);
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`This file is larger than ${MAX_MB} MB.`);
  const start = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  // Files from before 2007, and those with a password, share a container that isn't a zip.
  if (start[0] === 0xd0 && start[1] === 0xcf) throw new Error("This file has a password or is in the old .ppt format. Save it in PowerPoint as .pptx without a password, then import that.");
  const [{ default: JSZip }, { readPptx }, { toMarkdown }] = await Promise.all([import("jszip"), import("@/domain/import/pptx"), import("@/domain/import/to-markdown")]);
  const zip = await JSZip.loadAsync(file).catch(() => {
    throw new Error("This file is damaged or not a PowerPoint file.");
  });
  const parts: Record<string, string> = {};
  let size = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !/\.(xml|rels)$/i.test(entry.name)) continue;
    parts[entry.name] = await entry.async("string");
    size += parts[entry.name].length;
    if (size > MAX_MB * 1024 * 1024) throw new Error("This file is too large to import.");
  }
  const presentation = readPptx(parts);
  return {
    name: file.name.replace(/\.[^.]+$/, ""),
    presentation,
    write: (options) => toMarkdown(presentation, options),
    picture: async (it, small) => {
      const entry = zip.file(it.media);
      const type = TYPES[extOf(it.media)];
      if (!entry || !type) return null;
      try {
        return await prepare(new Blob([await entry.async("arraybuffer")], { type }), it.crop, small);
      } catch {
        return null;
      }
    },
  };
}

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/svg+xml": "svg", "image/webp": "webp" };
const THUMB = 640;

async function prepare(blob: Blob, crop: Crop | undefined, small?: boolean): Promise<ImageFile | null> {
  // Drawings stay drawings, and moving pictures keep moving.
  const keep = blob.type === "image/svg+xml" || (blob.type === "image/gif" && !small);
  if (keep || (!crop && !small && blob.type !== "image/bmp" && blob.size < MAX_IMAGE_MB * 1024 * 1024)) {
    if (blob.size > MAX_IMAGE_MB * 1024 * 1024) return null;
    return shrink({ dataUrl: await dataUrl(blob), ext: EXT[blob.type] });
  }
  const bitmap = await createImageBitmap(blob);
  const { l, t, r, b } = crop ?? { l: 0, t: 0, r: 0, b: 0 };
  const [w, h] = [bitmap.width * (1 - l - r), bitmap.height * (1 - t - b)];
  const scale = Math.min(1, (small ? THUMB : 3840) / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext("2d")!.drawImage(bitmap, bitmap.width * l, bitmap.height * t, w, h, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const photo = small || blob.type === "image/jpeg" || blob.size > MAX_IMAGE_MB * 1024 * 1024;
  const url = photo ? canvas.toDataURL("image/webp", small ? 0.7 : 0.9) : canvas.toDataURL("image/png");
  // Browsers without WebP encoding return a PNG.
  return shrink({ dataUrl: url, ext: url.startsWith("data:image/webp") ? "webp" : "png" });
}

const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
