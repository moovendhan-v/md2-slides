/** What a presentation holds, before it is written as Markdown. */

/** Place on the slide in percent of its width and height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  mark?: boolean;
  href?: string;
}

export interface Para {
  runs: Run[];
  level: number;
  bullet?: "dot" | "number";
  /** In points. */
  size: number;
  mono?: boolean;
  /** Stands in a box of its own above the text it belongs to. */
  heading?: boolean;
}

interface Base {
  id: string;
  box: Box;
}

export interface TextItem extends Base {
  kind: "text";
  paras: Para[];
  role?: "title" | "subtitle" | "body";
  /** Has a fill or an outline of its own, so it reads as a box. */
  boxed: boolean;
  /** PowerPoint's name of the shape: `rect`, `chevron`, `rightArrow`. */
  shape: string;
}

/** A shape without text. */
export interface ShapeItem extends Base {
  kind: "shape";
  boxed: boolean;
  shape: string;
}

export interface LineItem extends Base {
  kind: "line";
  /** Ids of the shapes it is glued to. */
  from?: string;
  to?: string;
  arrow: "none" | "end" | "start" | "both";
  dashed: boolean;
}

export interface Crop {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface ImageItem extends Base {
  kind: "image";
  /** Where the picture is in the file: `ppt/media/image1.png`. */
  media: string;
  alt: string;
  /** Cut off at each side, from 0 to 1. */
  crop?: Crop;
}

export interface TableItem extends Base {
  kind: "table";
  rows: Run[][][];
}

export interface ChartItem extends Base {
  kind: "chart";
  style: "column" | "bar" | "line" | "pie" | "donut";
  title: string;
  labels: string[];
  series: { name: string; values: string[] }[];
}

export interface DiagramItem extends Base {
  kind: "diagram";
  style: "list" | "pipeline" | "cycle" | "pyramid" | "funnel" | "hub";
  points: { text: string; level: number }[];
}

export type Item = TextItem | ShapeItem | LineItem | ImageItem | TableItem | ChartItem | DiagramItem;

export interface Background {
  /** A CSS colour or gradient. */
  css?: string;
  /** Hex, to choose a text colour that can be read on it. */
  color?: string;
  media?: string;
}

export interface SourceSlide {
  hidden: boolean;
  /** PowerPoint's name of the layout: `title`, `obj`, `secHead`. */
  layout: string;
  items: Item[];
  notes: string;
  background?: Background;
  /** Hex colours used on it. */
  colors?: string[];
  /** What could not be taken over, in the user's words. */
  lost: string[];
}

export interface Presentation {
  slides: SourceSlide[];
  /** Width divided by height. */
  ratio: number;
  /** The colour the slides use most, or else the first of the theme. */
  accent?: string;
  background?: Background;
}
