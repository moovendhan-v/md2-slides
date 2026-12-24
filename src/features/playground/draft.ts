import { EXAMPLES } from "./examples";

export interface Diagram {
  name: string;
  code: string;
}

const DRAFT = "md2slides-playground";
const PAPER = "md2slides-playground-paper";
const SAVE = "md2slides-playground-save";
/** Long enough to sign in and choose a repository; later it would only be a surprise. */
const VALID_MS = 60 * 60_000;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // Private window or storage full: playing still works.
  }
}
const valid = (d: Partial<Diagram> | null): d is Diagram => typeof d?.name === "string" && typeof d.code === "string";

/** What was in the playground last time in this browser. */
export function readDraft(): Diagram {
  const d = read<Diagram>(DRAFT);
  return valid(d) ? { name: d.name, code: d.code } : { name: EXAMPLES[0].name, code: EXAMPLES[0].code };
}
export const writeDraft = (d: Diagram) => write(DRAFT, d);

/** Is the picture on white? It is the look of every export too. */
export const readLight = () => read<string>(PAPER) === "light";
export const writeLight = (light: boolean) => write(PAPER, light ? "light" : "dark");

/** Hand a diagram to the app, across signing in with GitHub. False when this browser can't keep it. */
export const askToSave = (d: Diagram) => write(SAVE, { ...d, at: Date.now() });

/** The diagram waiting to become a deck, once. */
export function takeSaved(): Diagram | null {
  const d = read<Diagram & { at: number }>(SAVE);
  try {
    localStorage.removeItem(SAVE);
  } catch {
    return null;
  }
  return valid(d) && Date.now() - d.at < VALID_MS ? { name: d.name, code: d.code } : null;
}
