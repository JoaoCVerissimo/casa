import { bring } from '../../lib/bring';
import figuresOf from './figures.json';
import { wayTo, type Xyz } from './heaven';
import starsUrl from './stars.bin?url';

/** The stars and the figures people see in them. `scripts/sky.mjs` has put them together, and says where they are from. */

export interface Star {
  /** The way to it, how bright it is, and how blue or red: from -0.4 for the hottest to 2 for the coolest. */
  way: Xyz;
  mag: number;
  hue: number;
  name?: string;
  /** How far away it is, in light years, for those who have a name. Less than zero means that nobody knows it any better than that. */
  far?: number;
}
export interface Figure {
  latin: string;
  name: string;
  /** 1 for the ones everybody knows, 3 for the ones nobody does. */
  rank: number;
  /** Where its name goes. */
  way: Xyz;
  lines: Xyz[][];
}

/** All the figures, right away. */
export const figures: Figure[] = (figuresOf.figures as [string, string, number, number, number, number[][]][]).map(([latin, name, rank, ra, dec, lines]) => ({
  latin, name, rank,
  way: wayTo(ra / 100, dec / 100),
  lines: lines.map((line) => Array.from({ length: line.length / 2 }, (_, i) => wayTo(line[i * 2]! / 100, line[i * 2 + 1]! / 100))),
}));

/** Unpacks the stars. Six bytes are enough for one. */
export function unpacked(file: ArrayBuffer): Star[] {
  const view = new DataView(file);
  const names = new Map((figuresOf.stars as [number, string, number?][]).map(([i, ...rest]) => [i, rest]));
  const given = new Set<string>();
  return Array.from({ length: file.byteLength / 6 }, (_, i) => {
    const at = i * 6;
    const star: Star = {
      way: wayTo((view.getInt16(at, true) * 180) / 32767, (view.getInt16(at + 2, true) * 90) / 32767),
      mag: view.getUint8(at + 4) / 30 - 2,
      hue: (view.getUint8(at + 5) - 40) / 80,
    };
    const [name, far] = names.get(i) ?? [];
    // Some names have been given twice. The brighter one keeps it.
    if (!name || given.has(name)) return star;
    given.add(name);
    return { ...star, name, ...(far && { far }) };
  });
}

let coming: Promise<Star[]> | undefined;
/** All the stars somebody can see without a telescope, the brightest one first. */
export const stars = (): Promise<Star[]> => (coming ??= bring(starsUrl).then((r) => r.arrayBuffer()).then(unpacked));

/** The colour of a star, as the eye sees it, but a bit more of it. */
export function colourOf(hue: number): [r: number, g: number, b: number] {
  const COLOURS: [number, [number, number, number]][] = [[-0.4, [0.62, 0.72, 1]], [0, [0.78, 0.85, 1]], [0.4, [0.97, 0.97, 1]], [0.65, [1, 0.95, 0.86]], [1, [1, 0.84, 0.64]], [1.5, [1, 0.7, 0.44]], [2, [1, 0.58, 0.32]]];
  const next = COLOURS.findIndex(([v]) => v > hue);
  if (next === 0) return COLOURS[0]![1];
  if (next < 0) return COLOURS.at(-1)![1];
  const [[low, a], [high, b]] = [COLOURS[next - 1]!, COLOURS[next]!];
  const t = (hue - low) / (high - low);
  return a.map((v, i) => v + (b[i]! - v) * t) as [number, number, number];
}

/** The stars that the lines of the figures lead to from this one. */
export function linked(way: Xyz): Xyz[] {
  const same = (it: Xyz) => it[0] * way[0] + it[1] * way[1] + it[2] * way[2] > 0.999995;
  return figures.flatMap(({ lines }) => lines.flatMap((line) => line.flatMap((it, i) => (same(it) ? [line[i - 1], line[i + 1]].filter((to) => to !== undefined) : []))));
}
