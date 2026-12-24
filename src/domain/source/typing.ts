export interface Edit {
  from: number;
  to: number;
  text: string;
}

const ITEM = /^(\s*)([-*]|(\d+)\.)(\s+)(\[[ xX]\]\s+)?/;

/** Enter in a list starts the next item (an open box in a checklist); on an empty item it ends the list. */
export function continueList(src: string, caret: number): Edit | null {
  const start = src.lastIndexOf("\n", caret - 1) + 1;
  const before = src.slice(start, caret);
  const m = before.match(ITEM);
  if (!m) return null;
  const end = src.indexOf("\n", caret);
  const line = src.slice(start, end < 0 ? src.length : end);
  if (!line.slice(m[0].length).trim()) return { from: start, to: start + line.length, text: "" };
  return { from: caret, to: caret, text: `\n${m[1]}${m[3] ? `${+m[3] + 1}.` : m[2]}${m[4]}${m[5] ? "[ ] " : ""}` };
}
