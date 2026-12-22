import { candles } from '../../lib/market';
import { border, rgb, ring, strip, type Band, type RGB } from './lathe';

/**
 * The rosette in the middle of the certificate. One ring for each year on GitHub, the first at the
 * centre. A ring is as wide as the year was busy, and it swells and narrows with the months.
 */

export interface Ring {
  year: string;
  total: number;
  months: number[];
  /** Where it starts and ends, as a share of the whole radius. */
  inner: number;
  outer: number;
}

const HOLE = 0.055;
const LEAST = 0.03;

const byYear = new Map<string, number[]>();
for (const c of candles) {
  const [year, month] = c.month.split('-') as [string, string];
  const months = byYear.get(year) ?? Array<number>(12).fill(0);
  months[Number(month) - 1] = c.volume;
  byYear.set(year, months);
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const roots = [...byYear.values()].map((m) => Math.sqrt(sum(m)));
const share = (1 - HOLE - LEAST * roots.length) / sum(roots);

let edge = HOLE;
export const rings: Ring[] = [...byYear].map(([year, months], i) => {
  const inner = edge;
  edge += LEAST + roots[i]! * share;
  return { year, months, total: sum(months), inner, outer: edge };
});

const TAU = Math.PI * 2;

/** Slides smoothly from one month to the next, and from December back to January. */
function swell(months: number[], u: number): number {
  const most = Math.max(...months, 1);
  const at = u * 12 - 0.5;
  const i = Math.floor(at);
  const t = (1 - Math.cos((at - i) * Math.PI)) / 2;
  const value = (n: number) => Math.sqrt(months[((n % 12) + 12) % 12]! / most);
  return value(i) * (1 - t) + value(i + 1) * t;
}

const GREEN = rgb('#0a6b4c');
const BLUE = rgb('#1b559c');
const PLUM = rgb('#a02a5e');
const SPLIT: [RGB, RGB, RGB] = [GREEN, BLUE, PLUM];

const GLOWS = ['#ff4d3d', '#ffd23e', '#c8ff3e', '#3effa8', '#3ed8ff', '#ff6ad5', '#ffb03e', '#c8ff3e'].map(rgb);

/** Ribbons of evenly spaced lines, cut to suit the size of the ring they run in. */
function weave(reach: number, gap: number) {
  const each = Math.max(3, Math.min(14, Math.round(2 + reach / 6)));
  const ribbons = reach > 40 ? 6 : 4;
  return { ribbons, curves: ribbons * each, lag: Math.min(0.05, gap / (TAU * reach)) };
}

export function rosette(cx: number, cy: number, radius: number): Band[] {
  return rings.flatMap((r, i): Band[] => {
    const middle = ((r.inner + r.outer) / 2) * radius;
    const half = ((r.outer - r.inner) / 2) * radius;
    const start = i / (rings.length + 3);
    const steps = Math.round(700 + middle * 6);
    const reach = (u: number) => half * (0.42 + 0.64 * swell(r.months, u));
    const waves = Math.max(6, Math.round((TAU * middle) / (half * 3.2)));
    const common = { ink: SPLIT, glow: GLOWS[i]!, from: start, to: Math.min(1, start + 0.36) };
    const bands: Band[] = [
      { points: ring(cx, cy, () => middle, reach, steps), waves, sway: i % 2 ? 1.5 : -1.5, ...weave(half, 2.6), ...common },
    ];
    if (half > radius * 0.05) {
      // The busy years get a second, tighter braid down the middle.
      bands.push({
        points: ring(cx, cy, () => middle, (u) => reach(u) * 0.58, steps),
        waves: waves * 4,
        ribbons: 2,
        curves: 12,
        lag: 0.03,
        sway: i % 2 ? -1.1 : 1.1,
        ...common,
      });
    }
    return bands;
  });
}

/** Long slow waves across a sheet, too fine to copy. */
export function waves(width: number, height: number, ink: [RGB, RGB, RGB] = SPLIT, gap = 6, strength = 0.2): Band {
  return {
    points: strip(0, width, height / 2, (u) => 15 + 9 * Math.sin(u * 9), Math.ceil(width / 7)),
    curves: Math.ceil(height / gap) + 8,
    spread: gap,
    waves: width / 420,
    lag: 0.028,
    ink,
    strength,
    glow: [0.2, 0.13, 0.5],
    sway: 0.9,
  };
}

/** The woven border around a sheet. */
export function frame(width: number, height: number, inset: number, reach: number): Band[] {
  const { points, length } = border(width, height, inset, inset * 1.1, reach);
  const lines = border(width, height, inset, inset * 1.1, 0, 6).points;
  const common = { ink: SPLIT, glow: rgb('#5a3cff') };
  return [
    { points, waves: Math.round(length / (reach * 5.2)), ribbons: 4, curves: 28, lag: 0.018, sway: 1.8, ...common },
    { points, waves: Math.round(length / (reach * 1.3)), ribbons: 1, curves: 2, lag: 0.5, strength: 0.6, ...common },
    { points: lines, waves: 0, curves: 2, spread: reach * 2.5, ...common },
    { points: lines, waves: 0, curves: 2, spread: reach * 2.5 + 6, strength: 0.6, ...common },
  ];
}

/** Every note gets a flower of its own, grown from its name. */
export function flower(name: string, cx: number, cy: number, radius: number, ink: [RGB, RGB, RGB]): Band[] {
  let seed = 2166136261;
  for (const ch of name) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const random = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    seed ^= seed >>> 16;
    return (seed >>> 0) / 2 ** 32;
  };
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
  const petals = pick([5, 6, 7, 8, 9, 10, 12]);
  const layers = 3;
  return Array.from({ length: layers }, (_, i): Band => {
    const middle = radius * [0.26, 0.52, 0.8][i]!;
    const half = radius * [0.14, 0.17, 0.17][i]!;
    const depth = 0.25 + random() * 0.4;
    const push = (random() - 0.5) * radius * 0.13;
    const turn = pick([0, 0.5]) / petals;
    return {
      points: ring(
        cx,
        cy,
        (u) => middle + push * Math.cos(TAU * petals * (u + turn)),
        (u) => half * (1 - depth + depth * Math.cos(TAU * petals * (u + turn))),
        Math.round(500 + middle * 7),
      ),
      waves: petals * pick([1, 2, 3]) + pick([0, 0, 1]),
      ink,
      glow: GLOWS[Math.floor(random() * GLOWS.length)]!,
      sway: i % 2 ? 1.8 : -1.8,
      ...weave(half, 2.1),
    };
  });
}
