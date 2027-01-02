import type { PDFPageProxy } from 'pdfjs-dist';
import type { Ink } from './print.ts';

/**
 * Finds the pictures on a printed page. A photograph says that it is one. A chart does not: it is a few hundred lines
 * that somebody has drawn close to each other. So this looks at where all of them are, and which ones belong together.
 */

/** In points, from the bottom left of the page, the way printers count. */
export interface Box {
  x: number;
  y: number;
  wide: number;
  high: number;
}
/** Something that gets painted: a photograph, something with curves or slopes in it, or only straight lines. */
export interface Shape extends Box {
  kind: 'photo' | 'drawn' | 'straight';
}

/** What Mozilla's reader calls the things it does. Its own list only comes with all the rest of it, and a test looks whether these are still right. */
export const DOES = {
  save: 10, restore: 11, transform: 12, endPath: 28, clip: 29, eoClip: 30, paintFormXObjectBegin: 74, paintFormXObjectEnd: 75, beginAnnotation: 80, endAnnotation: 81,
  paintImageMaskXObject: 83, paintImageXObject: 85, paintInlineImageXObject: 86, paintImageXObjectRepeat: 88, paintImageMaskXObjectRepeat: 89, constructPath: 91,
} as const;

type Matrix = [number, number, number, number, number, number];
type Edges = [left: number, low: number, right: number, high: number];
const onto = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: readonly number[] | Matrix): Matrix => [a * g! + c * h!, b * g! + d * h!, a * i! + c * j!, b * i! + d * j!, a * k! + c * l! + e, b * k! + d * l! + f];
function seen([a, b, c, d, e, f]: Matrix, [x0, y0, x1, y1]: Edges): Edges {
  const xs = [a * x0 + c * y0 + e, a * x1 + c * y0 + e, a * x0 + c * y1 + e, a * x1 + c * y1 + e];
  const ys = [b * x0 + d * y0 + f, b * x1 + d * y0 + f, b * x0 + d * y1 + f, b * x1 + d * y1 + f];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const within = (a: Edges, b: Edges): Edges => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];

/** Whether a path only goes straight up, down and across. It comes as numbers: 0 and 1 are a point, 2 is a curve with three, 3 one with two, 4 the way back. */
function straight(path: ArrayLike<number>): boolean {
  let [x, y] = [0, 0];
  for (let i = 0; i < path.length; ) {
    const does = path[i++]!;
    if (does === 2 || does === 3) return false;
    if (does > 1) continue;
    const [u, v] = [path[i++]!, path[i++]!];
    if (does === 1 && Math.abs(u - x) > 0.5 && Math.abs(v - y) > 0.5) return false;
    [x, y] = [u, v];
  }
  return true;
}

/** Everything that is painted on a page, besides its letters. */
export async function shapesOn(page: PDFPageProxy): Promise<Shape[]> {
  const { fnArray, argsArray } = await page.getOperatorList();
  const [left, low, right, high] = page.view as Edges;
  const out: Shape[] = [];
  let now: { at: Matrix; clip: Edges } = { at: [1, 0, 0, 1, 0, 0], clip: [left, low, right, high] };
  const before: (typeof now)[] = [];
  let cutting = false;
  /** Buttons and notes that somebody has stuck on the page. */
  let stuck = 0;
  const add = (kind: Shape['kind'], box: Edges) => {
    const [x0, y0, x1, y1] = within(seen(now.at, box), now.clip);
    if (!stuck && x1 >= x0 && y1 >= y0) out.push({ kind, x: x0 - left, y: y0 - low, wide: x1 - x0, high: y1 - y0 });
  };
  const ONE: Edges = [0, 0, 1, 1];
  fnArray.forEach((does, i) => {
    const args = argsArray[i] as unknown[];
    switch (does) {
      case DOES.save:
        return void before.push({ ...now });
      case DOES.restore:
      case DOES.paintFormXObjectEnd:
        return void (now = before.pop() ?? now);
      case DOES.transform:
        return void (now.at = onto(now.at, args as number[]));
      case DOES.paintFormXObjectBegin:
        before.push({ ...now });
        if (args[0]) now.at = onto(now.at, args[0] as number[]);
        if (args[1]) now.clip = within(seen(now.at, args[1] as Edges), now.clip);
        return;
      case DOES.beginAnnotation:
        return void stuck++;
      case DOES.endAnnotation:
        return void stuck--;
      case DOES.clip:
      case DOES.eoClip:
        return void (cutting = true);
      case DOES.paintImageXObject:
      case DOES.paintInlineImageXObject:
      case DOES.paintImageMaskXObject:
        return add('photo', ONE);
      case DOES.paintImageXObjectRepeat:
      case DOES.paintImageMaskXObjectRepeat: {
        // The same one in many places: a pattern, or little marks.
        const places = Array.from((does === DOES.paintImageXObjectRepeat ? args[3] : args[5]) as ArrayLike<number>);
        for (let k = 0; k + 1 < places.length; k += 2) add('straight', [places[k]!, places[k + 1]!, places[k]! + Number(args[1]), places[k + 1]! + Number(args[does === DOES.paintImageXObjectRepeat ? 2 : 4])]);
        return;
      }
      case DOES.constructPath: {
        const [paints, [path], box] = args as [number, [ArrayLike<number> | null], ArrayLike<number> | null];
        if (box && paints !== DOES.endPath) add(path && straight(path) ? 'straight' : 'drawn', [...Array.from(box)] as Edges);
        if (box && cutting) now.clip = within(seen(now.at, Array.from(box) as Edges), now.clip);
        cutting = false;
      }
    }
  });
  return out;
}

/** Things that are closer to each other than this belong together, in points. */
const NEAR = 6;
/** Nobody puts anything smaller on a page to be looked at. */
const [LEAST_WIDE, LEAST_HIGH] = [44, 30];

/** Which parts of a page are pictures. `body` is how large most of the letters in the book are. */
export function figures(shapes: readonly Shape[], ink: readonly Ink[], { wide, high }: { wide: number; high: number }, body: number): Box[] {
  const letters = ink.reduce((n, it) => n + it.text.trim().length, 0);
  // Something behind everything else is paper. But without any words on it, it is all there is to see.
  const some = shapes.filter((s) => s.wide < wide * 0.9 || s.high < high * 0.85 || (s.kind === 'photo' && letters < 30));
  if (!some.some((s) => s.kind !== 'straight')) return [];

  const [cols, rows] = [Math.ceil(wide / NEAR) + 1, Math.ceil(high / NEAR) + 1];
  const grid = new Int32Array(cols * rows).fill(-1);
  const cell = (n: number, most: number) => Math.min(most - 1, Math.max(0, Math.floor(n / NEAR)));
  for (const { x, y, wide: w, high: h } of some) for (let r = cell(y, rows); r <= cell(y + h, rows); r++) grid.fill(0, r * cols + cell(x, cols), r * cols + cell(x + w, cols) + 1);
  // Every patch of it gets a number of its own.
  let patches = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i]) continue;
    grid[i] = ++patches;
    for (const queue = [i]; queue.length; ) {
      const at = queue.pop()!;
      const [r, c] = [Math.floor(at / cols), at % cols];
      for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) if (!grid[y * cols + x]) queue.push(((grid[y * cols + x] = patches), y * cols + x));
    }
  }

  const all = Array.from({ length: patches }, () => ({ edges: [Infinity, Infinity, -Infinity, -Infinity] as Edges, photo: false, drawn: 0 }));
  for (const { kind, x, y, wide: w, high: h } of some) {
    const it = all[grid[cell(y, rows) * cols + cell(x, cols)]! - 1]!;
    it.edges = [Math.min(it.edges[0], x), Math.min(it.edges[1], y), Math.max(it.edges[2], x + w), Math.max(it.edges[3], y + h)];
    if (kind === 'photo') it.photo = true;
    if (kind === 'drawn') it.drawn++;
  }
  return all.flatMap(({ edges, photo, drawn }): Box[] => {
    // One curve is the round corner of something. A chart has a few more strokes in it, or a photograph.
    if (!photo && !drawn) return [];
    let [x0, y0, x1, y1] = edges;
    if (x1 - x0 < LEAST_WIDE || y1 - y0 < LEAST_HIGH) return [];
    if (!photo) {
      // What is written next to the lines of a chart belongs to it. It is smaller than the rest of the page.
      for (const { text, x, y, wide: w, size } of ink) {
        if (size > body * 0.95 || text.length > 24 || !text.trim()) continue;
        if (x + w < x0 - size * 1.5 || x > x1 + size * 1.5 || y + size < y0 - size * 1.2 || y > y1 + size * 1.2) continue;
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y - size * 0.25), Math.max(x1, x + w), Math.max(y1, y + size)];
      }
    }
    const box = { x: Math.max(0, x0), y: Math.max(0, y0), wide: Math.min(wide, x1) - Math.max(0, x0), high: Math.min(high, y1) - Math.max(0, y0) };
    // A coloured box with a few paragraphs in it is not a picture.
    const words = ink.filter((it) => covers(box, it)).reduce((sum, it) => sum + it.wide * it.size, 0);
    return words > box.wide * box.high * 0.22 ? [] : [box];
  });
}

/** Whether these letters are a part of the picture. */
export const covers = (box: Box, { x, y, wide, size }: Pick<Ink, 'x' | 'y' | 'wide' | 'size'>): boolean => x + wide / 2 > box.x && x + wide / 2 < box.x + box.wide && y + size * 0.3 > box.y && y + size * 0.3 < box.y + box.high;

/** What a picture in a PDF is called: the page it is on, and where. A page on its own is all of it. */
export const called = (page: number, { x, y, wide, high }: Box): string => `${page}:${[x, y, wide, high].map((n) => Number(n.toFixed(1))).join(',')}`;
export function whereIs(src: string): { page: number; box?: Box } {
  const [page, rest] = src.split(':') as [string, string?];
  const [x, y, wide, high] = (rest?.split(',').map(Number) ?? []) as [number, number, number, number];
  return { page: Number(page), ...(rest && { box: { x, y, wide, high } }) };
}
