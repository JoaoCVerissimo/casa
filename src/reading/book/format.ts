/** How the open book lies in a window: how large its pages are, and where the text is on them. All of it is in whole pixels. */
export interface Format {
  /** Both pages are in sight. On a phone there is only room for the right one. */
  two: boolean;
  /** One page. */
  wide: number;
  high: number;
  /** Where the spine is, and the upper edge of the pages. */
  x: number;
  y: number;
  /** Paper around the text: towards the outside, towards the spine, and above. */
  outer: number;
  inner: number;
  above: number;
  /** The text on one page. */
  text: number;
  tall: number;
  /** How large the letters are, and how far the lines are from each other. */
  size: number;
  line: number;
  /** What lies above the book, and below it. */
  strip: number;
  bar: number;
  /** How many pixels a metre takes. */
  scale: number;
}

/** How high a page is up in the room, in metres. How wide it is depends on the window somebody reads it in. */
export const HIGH = 0.3;
/** How much of the window stays free to both sides of the book, for the arrows. */
const ASIDE = 52;
/** What some phones keep for themselves: above it is the camera, and below it the line one swipes up to leave. */
export interface Edges {
  top: number;
  bottom: number;
}

export function format(width: number, height: number, zoom = 1, edges: Edges = { top: 0, bottom: 0 }): Format {
  const phone = width < 700;
  const low = height < 520;
  const strip = (low ? 50 : phone ? 58 : 66) + edges.top;
  const bar = (low ? 58 : phone ? 98 : 84) + edges.bottom;
  const free = height - strip - bar;
  const two = low ? width >= 700 : width >= 860 && width > free * 1.2;
  const high = Math.max(160, free);
  // A book is higher than it is wide. Only a phone that lies on its side gets one that lies on its side as well.
  const wide = Math.round(two ? Math.min(high * (low ? 1.15 : 0.75), width / 2 - (low ? 36 : ASIDE)) : phone && !low ? width - 7 : Math.min(high * (low ? 1.7 : 0.8), width - ASIDE * 2));
  const x = two ? Math.round(width / 2) : phone && !low ? 0 : Math.round((width - wide) / 2);
  const outer = Math.round(phone || low ? 24 : wide * 0.115);
  const inner = Math.round(phone || low ? 24 : wide * (two ? 0.105 : 0.115));
  const text = wide - outer - inner;
  const size = Math.round(Math.min(25, Math.max(phone ? 18 : 17, wide / 27)) * zoom * 2) / 2;
  const line = Math.round(size * 1.37);
  // The head of a page and its number take one line each.
  const [head, foot] = low ? [30, 26] : [Math.max(42, high * 0.082), Math.max(40, high * 0.078)];
  const lines = Math.max(3, Math.floor((high - head - foot) / line));
  const tall = lines * line;
  const above = Math.round(head + (high - head - foot - tall) / 2);
  return { two, wide, high, x, y: strip, outer, inner, above, text, tall, size, line, strip, bar, scale: high / HIGH };
}

/** From one page of text to the next one, if all of them stand next to each other. */
export const pitch = ({ two, text, inner, outer }: Format): number => text + (two ? inner * 2 : inner + outer);
/** How many pages are in sight. */
export const sides = ({ two }: Format): 1 | 2 => (two ? 2 : 1);
/** The part of the window that has text in it. */
export const pane = (f: Format): { x: number; y: number; w: number; h: number } => ({
  x: f.two ? f.x - f.wide + f.outer : f.x + f.inner,
  y: f.y + f.above,
  w: f.two ? pitch(f) + f.text : f.text,
  h: f.tall,
});
