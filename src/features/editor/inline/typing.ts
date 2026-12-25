import type { Chosen } from "@/components/slide/render-context";
import { readSpot, spotKey, staysText, writeSpot, type Spot } from "@/domain/source/spots";
import { useHistory } from "@/stores/history";
import { useInline, type Caret } from "@/stores/inline";
import { useWorkspace } from "@/stores/workspace";

/** Typing in a text of a slide: what is typed goes into the Markdown letter by letter. */

const source = () => {
  const s = useWorkspace.getState();
  return s.files[s.activeKey] ?? "";
};
const setSource = (src: string) => src !== source() && useWorkspace.getState().setSource(src);

let steps = 0;

/** Open the text at `spot`. False when it isn't there (any more). */
export function startTyping(spot: Spot, caret: Caret): boolean {
  stopTyping();
  const before = source();
  const value = readSpot(before, spot);
  if (value === null) return false;
  useHistory.getState().setGroup(`typing ${++steps}`);
  useInline.setState({ typing: { spot, key: spotKey(spot), value, caret, before, written: before }, source: false });
  return true;
}

export function type(value: string, caret: number) {
  const t = useInline.getState().typing;
  if (!t) return;
  const written = staysText(t.spot, value) ? writeSpot(source(), t.spot, value) : source();
  // First the state: the text may move to another page, and opens there with it.
  useInline.setState({ typing: { ...t, value, caret, written } });
  setSource(written);
}

/** Done; `cancel` puts back what was there before. */
export function stopTyping(cancel = false) {
  const t = useInline.getState().typing;
  if (!t) return;
  useInline.setState({ typing: null });
  const now = source();
  if (cancel) {
    if (now === t.written) setSource(t.before);
  } else setSource(writeSpot(now, t.spot, t.value, true));
  useHistory.getState().setGroup(null);
}

export function choose(chosen: Chosen | null) {
  const { typing, chosen: was } = useInline.getState();
  if (!chosen && typing) stopTyping();
  if (was !== chosen) useInline.setState({ chosen, source: false });
}

let nextCaret: Caret | null = null;
export const takeCaret = () => {
  const c = nextCaret;
  nextCaret = null;
  return c;
};

/** Open the text shown in `el`, the way a click on it does. */
export function openText(el: HTMLElement, caret: Caret) {
  nextCaret = caret;
  el.click();
}

const slideOf = (el: Element) => el.closest("[data-slide-frame]");

/** The text before or after the one in `el`, on the same slide. */
export function neighbour(el: Element, by: 1 | -1): HTMLElement | undefined {
  const all = [...(slideOf(el)?.querySelectorAll<HTMLElement>("[data-spot]") ?? [])];
  return all[all.findIndex((x) => x.dataset.spot === (el as HTMLElement).dataset.spot) + by];
}

/** Open a text as soon as the slide shows it, after an edit that adds it. */
export function openSoon(line: number, row: number | undefined, caret: Caret = "all", skip = 0) {
  let tries = 90;
  const look = () => {
    const block = `[data-current-slide] [data-block="${line}"]`;
    const el = document.querySelectorAll<HTMLElement>(`${block}${row === undefined ? "" : ` [data-row="${row}"]`} [data-spot]`)[skip];
    if (el) openText(el, caret);
    else if (tries--) requestAnimationFrame(look);
  };
  // Not in the slide that is about to be replaced.
  setTimeout(() => requestAnimationFrame(look), 30);
}

/** Texts that can hold `**bold**` and the like; the others are shown as they are written. */
export const isRich = (s: Spot) => s.part === "title" || s.part === "body" || s.part === "text" || (s.part === "cell" && (s.type === "cards" || s.type === "list"));
