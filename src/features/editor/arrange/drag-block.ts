import type { Block } from "@/engine/types";
import { blockIcon, blockName } from "@/domain/deck/block-names";
import type { useBlockActions } from "@/hooks/use-block-actions";
import { pressToDrag } from "./drag";

/** Take hold of a block of the deck. */
export function dragBlock(e: PointerEvent, b: Block, move: ReturnType<typeof useBlockActions>["move"]) {
  const whole = b.source ?? b;
  pressToDrag(e, { label: blockName(b), icon: blockIcon(b), line: whole.line }, (d) => move(whole, d.place, d.target));
}
