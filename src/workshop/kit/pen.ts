/** A drawing made of lines. They have a few widths, and every line has one of them. */
export interface Drawing {
  w: number;
  h: number;
  /** The points of every line: x, y, x, y, from the top left corner. */
  strokes: { wide: number; lines: number[][] }[];
}
export interface Dot {
  x: number;
  y: number;
  /** In milliseconds. */
  at: number;
  /** How hard somebody presses, from 0 to 1, if their pen can tell. */
  press?: number;
}
/** A short piece of a line. */
export type Bit = [x: number, y: number, x2: number, y2: number, wide: number];

const between = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n));

/**
 * A fountain pen: slow is thick and fast is thin, and there are no corners where the hand did not make any.
 * It hands out every piece as soon as it is there, so that somebody can watch.
 */
export class Pen {
  private dots: Dot[] = [];
  private speed = 0;
  private wide: number;
  constructor(readonly nib: number) {
    this.wide = nib;
  }

  down(dot: Dot): void {
    this.dots = [dot];
    this.speed = 0.35;
    this.wide = this.width(dot) * 0.7;
  }

  move(dot: Dot): Bit[] {
    const last = this.dots.at(-1);
    if (!last || Math.hypot(dot.x - last.x, dot.y - last.y) < 1.2) return [];
    this.speed += (Math.hypot(dot.x - last.x, dot.y - last.y) / Math.max(1, dot.at - last.at) - this.speed) * 0.3;
    this.dots.push(dot);
    const [a, b, c] = this.dots.slice(-3);
    // From the middle of one piece to the middle of the next, around the point in between.
    if (!c) return this.curve(a!, a!, middle(a!, b!), this.width(b!));
    return this.curve(middle(a!, b!), b!, middle(b!, c), this.width(c));
  }

  up(): Bit[] {
    const [a, b] = this.dots.slice(-2);
    this.dots = [];
    if (!a) return [];
    // Somebody has only made a dot.
    if (!b) return [[a.x, a.y, a.x + 0.01, a.y, this.nib * 1.25]];
    return this.curve(middle(a, b), b, b, this.wide * 0.55);
  }

  private width({ press }: Dot): number {
    return this.nib * (press === undefined ? between(1.4 - 0.45 * this.speed, 0.45, 1.4) : 0.4 + 1.2 * press);
  }
  private curve(from: { x: number; y: number }, by: { x: number; y: number }, to: { x: number; y: number }, wide: number): Bit[] {
    const steps = Math.max(1, Math.ceil((Math.hypot(by.x - from.x, by.y - from.y) + Math.hypot(to.x - by.x, to.y - by.y)) / 2.5));
    const out: Bit[] = [];
    let [x, y] = [from.x, from.y];
    const was = this.wide;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const s = 1 - t;
      const [x2, y2] = [s * s * from.x + 2 * s * t * by.x + t * t * to.x, s * s * from.y + 2 * s * t * by.y + t * t * to.y];
      this.wide = was + (wide - was) * t;
      out.push([x, y, x2, y2, this.wide]);
      [x, y] = [x2, y2];
    }
    return out;
  }
}
const middle = (a: Dot, b: Dot) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Puts the pieces together, and cuts away the paper around them. Null if there is nothing on it. */
export function drawing(bits: readonly Bit[]): Drawing | null {
  if (!bits.length) return null;
  const step = Math.max(...bits.map((b) => b[4])) / 8;
  const edge = (i: 0 | 1, way: 1 | -1) => way * Math.max(...bits.flatMap((b) => [way * b[i]! + b[4] / 2, way * b[i + 2]! + b[4] / 2]));
  const [left, top] = [edge(0, -1), edge(1, -1)];
  const tidy = (n: number) => Math.round(n * 100) / 100;
  const all = new Map<number, number[][]>();
  let line: number[] = [];
  let [was, x, y] = [NaN, NaN, NaN];
  for (const [x1, y1, x2, y2, wide] of bits) {
    const now = Math.max(1, Math.round(wide / step));
    const end = [tidy(x2 - left), tidy(y2 - top)];
    if (now === was && x1 === x && y1 === y) line.push(...end);
    else {
      line = [tidy(x1 - left), tidy(y1 - top), ...end];
      all.set(now, [...(all.get(now) ?? []), line]);
    }
    [was, x, y] = [now, x2, y2];
  }
  return { w: tidy(edge(0, 1) - left), h: tidy(edge(1, 1) - top), strokes: [...all].map(([n, lines]) => ({ wide: tidy(n * step), lines })) };
}

/** The same for a drawing on the screen. */
export const path = (lines: readonly number[][]): string => lines.map((line) => line.reduce((d, n, i) => `${d}${i === 0 ? 'M' : i === 2 ? 'L' : ' '}${n}`, '')).join('');

/** For the boxes on a form. */
export const TICK: Drawing = { w: 12, h: 12, strokes: [{ wide: 1.7, lines: [[1.6, 6.8, 4.6, 10, 10.4, 1.8]] }] };
export const CROSS: Drawing = { w: 12, h: 12, strokes: [{ wide: 1.7, lines: [[2, 2, 10, 10], [10, 2, 2, 10]] }] };

/** Ink without the paper: how much of it there is on every pixel. */
export interface Ink {
  w: number;
  h: number;
  mask: Uint8Array<ArrayBuffer>;
}

/**
 * Takes a signature off a photo of a sheet of paper. The paper may be grey, and darker in one corner than in
 * the other, so every place gets compared with the brightest one near it. Null when there is no ink on it.
 */
export function lift(rgba: Uint8ClampedArray, w: number, h: number): Ink | null {
  const light = new Float32Array(w * h);
  const clear = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    light[i] = 0.3 * rgba[i * 4]! + 0.59 * rgba[i * 4 + 1]! + 0.11 * rgba[i * 4 + 2]!;
    clear[i] = rgba[i * 4 + 3]! / 255;
    // Where there is nothing at all, it is as white as paper.
    light[i] = light[i]! * clear[i]! + 255 * (1 - clear[i]!);
  }
  // How bright the paper is, field by field: brighter than nine out of ten places in it.
  const field = Math.max(8, Math.round(Math.max(w, h) / 24));
  const [across, down] = [Math.ceil(w / field), Math.ceil(h / field)];
  const paper = new Float32Array(across * down);
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++) {
      const here: number[] = [];
      for (let y = j * field; y < Math.min(h, (j + 1) * field); y += 2) for (let x = i * field; x < Math.min(w, (i + 1) * field); x += 2) here.push(light[y * w + x]!);
      here.sort((a, b) => a - b);
      paper[j * across + i] = here[Math.floor(here.length * 0.9)]!;
    }
  // A field that is full of ink asks the ones around it.
  const wide = paper.map((_, k) => {
    let most = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const [x, y] = [(k % across) + i, Math.floor(k / across) + j];
      if (x >= 0 && y >= 0 && x < across && y < down) most = Math.max(most, paper[y * across + x]!);
    }
    return most;
  });
  // Paper is bright, even in a dark room. This is a picture of something else.
  if ([...wide].sort((a, b) => a - b)[wide.length >> 1]! < 80) return null;
  const at = (x: number, y: number): number => {
    const [fx, fy] = [between(x / field - 0.5, 0, across - 1), between(y / field - 0.5, 0, down - 1)];
    const [i, j] = [Math.floor(fx), Math.floor(fy)];
    const [i2, j2] = [Math.min(across - 1, i + 1), Math.min(down - 1, j + 1)];
    const [u, v] = [fx - i, fy - j];
    return (wide[j * across + i]! * (1 - u) + wide[j * across + i2]! * u) * (1 - v) + (wide[j2 * across + i]! * (1 - u) + wide[j2 * across + i2]! * u) * v;
  };
  const mask = new Uint8Array(w * h);
  const [rows, columns] = [new Uint32Array(h), new Uint32Array(w)];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dark = 1 - light[y * w + x]! / Math.max(1, at(x, y));
      const ink = between((dark - 0.14) / 0.3, 0, 1);
      mask[y * w + x] = Math.round(ink * 255);
      if (ink > 0.4) {
        rows[y]!++;
        columns[x]!++;
      }
    }
  const ends = (all: Uint32Array): [number, number] => [all.findIndex((n) => n > 1), all.findLastIndex((n) => n > 1)];
  const [[top, bottom], [left, right]] = [ends(rows), ends(columns)];
  if (top < 0 || left < 0 || bottom - top < 3 || right - left < 3) return null;
  const [x0, y0] = [Math.max(0, left - 3), Math.max(0, top - 3)];
  const [cw, ch] = [Math.min(w, right + 4) - x0, Math.min(h, bottom + 4) - y0];
  const cut = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) cut.set(mask.subarray((y0 + y) * w + x0, (y0 + y) * w + x0 + cw), y * cw);
  return { w: cw, h: ch, mask: cut };
}
