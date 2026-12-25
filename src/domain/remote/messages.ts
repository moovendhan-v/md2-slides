import type { SharePayload } from "@/domain/share/payload";

/** What the phone may ask for. */
export type Command =
  | { do: "hello" }
  | { do: "next" | "prev" | "black" | "timer" }
  | { do: "goto"; index: number }
  /** Where the pointer is on the slide, in percent of it. Without a place it is gone. */
  | { do: "point"; at?: [number, number] };

/** What the computer shows right now. */
export interface Screen {
  presenting: boolean;
  index: number;
  click: number;
  black: boolean;
  /** Since the start, in milliseconds: the two clocks may differ. */
  elapsed: number;
  limitMin: number;
}

/** What the computer tells the phone. Images come apart from the text, so editing doesn't send them again. */
export type News = { screen: Screen } | { deck: SharePayload } | { images: Record<string, string> };

const DO = ["hello", "next", "prev", "black", "timer"];

/** A command that makes sense, or null. */
export function readCommand(m: unknown): Command | null {
  const c = m as { do?: string; index?: unknown; at?: unknown } | null;
  if (!c || typeof c !== "object") return null;
  if (c.do === "goto") return Number.isInteger(c.index) && (c.index as number) >= 0 ? { do: "goto", index: c.index as number } : null;
  if (c.do === "point") {
    if (c.at === undefined) return { do: "point" };
    const ok = Array.isArray(c.at) && c.at.length === 2 && c.at.every((v) => Number.isFinite(v));
    return ok ? { do: "point", at: (c.at as [number, number]).map((v) => Math.max(0, Math.min(100, v))) as [number, number] } : null;
  }
  return DO.includes(c.do ?? "") ? ({ do: c.do } as Command) : null;
}
