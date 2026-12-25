import type { Block, BlockType } from "@/engine/types";

/** What people call a block, and its icon. */
const NAMES: Partial<Record<BlockType, [string, string]>> = {
  heading: ["Heading", "text-h"], para: ["Text", "text-t"], list: ["List", "list-bullets"], cards: ["Cards", "squares-four"], stats: ["Numbers", "hash"],
  flow: ["Diagram", "flow-arrow"], timeline: ["Timeline", "clock-counter-clockwise"], terminal: ["Terminal", "terminal-window"], code: ["Code", "code"], table: ["Table", "table"],
  callout: ["Callout", "lightbulb"], quote: ["Quote", "quotes"], chart: ["Chart", "chart-bar"], csv: ["Chart", "chart-bar"], gallery: ["Gallery", "images-square"], image: ["Image", "image"],
  math: ["Formula", "function"], counter: ["Counter", "timer"], anim: ["Animation", "sparkle"], animation: ["Animation", "sparkle"], motion: ["Animation", "sparkle"],
};
const of = (b: Block): [string, string] => (b.mermaid || b.arch ? ["Diagram", "tree-structure"] : NAMES[b.type] ?? ["Block", "cube"]);

export const blockName = (b: Block) => of(b)[0];
export const blockIcon = (b: Block) => of(b)[1];
