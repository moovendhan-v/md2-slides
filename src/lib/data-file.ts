import { isDataFile } from "@/domain/deck/csv";

/** Data stands in the deck's repository and is read whole: more than this belongs in a summary. */
const MOST = 1024 * 1024;

export const dataFilesIn = (data: DataTransfer | null): File[] => [...(data?.files ?? [])].filter((f) => isDataFile(f.name));

/** Text of a CSV file. Older Excel writes its own code page, some tools UTF-16. */
export async function readDataFile(file: File): Promise<string> {
  if (file.size > MOST) throw new Error(`${file.name} is larger than 1 MB. Export only the rows and columns you need.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : null;
  if (wide) return new TextDecoder(wide).decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
