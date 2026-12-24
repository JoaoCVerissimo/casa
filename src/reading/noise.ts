import { dice } from '../lib/dice.ts';

/**
 * The sound of the fire and of the rain. Nobody has recorded them: a computer can throw dice fast enough to sound like
 * water, and a fire is the same with a few loud ones in between.
 */
export type Sort = 'fire' | 'rain';
export type Sides = [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>];

/** How long one round of it is, in seconds. Two rounds of different length never sound the same twice. */
export const ROUND: Record<Sort, number> = { fire: 17, rain: 11 };
/** For so long, the end of a round turns into its beginning. The next one goes on from there. */
export const SEAM = 0.4;
/** Both are equally loud that way, and about half as loud as somebody who talks. */
const LOUD: Record<Sort, number> = { fire: 3.25, rain: 2.05 };

/** Keeps only what is below a height, or above it, in hertz. This is how a window sounds that is shut. */
function filter(all: Float32Array, rate: number, kind: 'below' | 'above', height: number): void {
  const w = (2 * Math.PI * height) / rate;
  const [c, a] = [Math.cos(w), Math.sin(w) / Math.SQRT2];
  const [b0, b1] = kind === 'below' ? [(1 - c) / 2, 1 - c] : [(1 + c) / 2, -1 - c];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < all.length; i++) {
    const x = all[i]!;
    const y = (b0 * (x + x2) + b1 * x1 + 2 * c * y1 - (1 - a) * y2) / (1 + a);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    all[i] = y;
  }
}

type Dice = () => number;
const hiss = (long: number, some: Dice): Float32Array => Float32Array.from({ length: long }, () => some() * 2 - 1);

/** Something that swells and fades by itself, around 1: `often` times a second, and not by more than `much`. */
function swell(long: number, rate: number, often: number, much: number, some: Dice): (i: number) => number {
  const step = rate / often;
  const at = Array.from({ length: Math.ceil(long / step) + 2 }, () => 1 + much * (some() * 2 - 1));
  return (i) => {
    const [n, t] = [Math.floor(i / step), (i / step) % 1];
    return at[n]! + (at[n + 1]! - at[n]!) * t * t * (3 - 2 * t);
  };
}

/** Puts something short in there, somewhere between left and right. What goes beyond the end goes on at the beginning. */
function put([l, r]: Sides, at: number, long: number, side: number, sound: (i: number) => number): void {
  const [a, b] = [Math.cos((side * Math.PI) / 2), Math.sin((side * Math.PI) / 2)];
  for (let i = 0; i < long; i++) {
    const [k, v] = [(at + i) % l.length, sound(i)];
    l[k]! += v * a;
    r[k]! += v * b;
  }
}

/** Far away it is a hiss, and only the drops on the glass can be told apart. */
function rain(sides: Sides, rate: number, some: Dice): void {
  const long = sides[0].length;
  const gust = swell(long, rate, 0.45, 0.22, some);
  for (const out of sides) {
    const [near, far] = [hiss(long, some), hiss(long, some)];
    filter(near, rate, 'below', 3400);
    filter(near, rate, 'above', 500);
    filter(far, rate, 'below', 800);
    filter(far, rate, 'above', 130);
    for (let i = 0; i < long; i++) out[i] = (near[i]! * 0.032 + far[i]! * 0.085) * gust(i);
  }
  for (let n = 0; n < (long / rate) * 38; n++) {
    const kind = some();
    // On the glass, on the frame, and now and then into the gutter.
    const [pitch, fades] = kind < 0.72 ? [1700 + some() ** 2 * 3300, 0.0022 + some() * 0.003] : kind < 0.94 ? [380 + some() * 520, 0.007 + some() * 0.009] : [520 + some() * 300, 0.022];
    // Bubbles get smaller, so what falls into water sounds higher at the end.
    const up = kind < 0.94 ? -0.15 : 0.5;
    const loud = (0.012 + some() ** 6 * 0.11) * (kind < 0.94 ? 1 : 0.5);
    const lasts = Math.floor(rate * fades * 6);
    put(sides, Math.floor(some() * long), lasts, 0.12 + some() * 0.76, (i) => {
      const t = i / rate;
      return Math.sin(2 * Math.PI * pitch * t * (1 + (up * i) / lasts / 2)) * loud * Math.min(1, i / 12) * Math.exp(-t / fades);
    });
  }
}

/** Flames breathe, embers hiss, and wood cracks: one loud crack, and a few small ones right after it. */
function fire(sides: Sides, rate: number, some: Dice): void {
  const long = sides[0].length;
  const [flutter, breath] = [swell(long, rate, 7, 0.55, some), swell(long, rate, 0.7, 0.35, some)];
  for (const out of sides) {
    const [low, high] = [hiss(long, some), hiss(long, some)];
    filter(low, rate, 'below', 230);
    filter(low, rate, 'above', 55);
    filter(high, rate, 'below', 5200);
    filter(high, rate, 'above', 1300);
    for (let i = 0; i < long; i++) out[i] = low[i]! * 0.17 * flutter(i) * breath(i) + high[i]! * 0.0042 * breath(i) ** 3;
  }
  const crack = (at: number, loud: number, side: number) => {
    const [pitch, fades] = [900 + some() * 2600, 0.0006 + some() * 0.0016];
    const body = loud > 0.1 ? 170 + some() * 200 : 0;
    put(sides, at % long, Math.floor(rate * (body ? 0.09 : fades * 7)), side, (i) => {
      const t = i / rate;
      return ((some() * 2 - 1) * 0.6 + Math.sin(2 * Math.PI * pitch * t) * 0.6) * loud * Math.exp(-t / fades) + (body && Math.sin(2 * Math.PI * body * t) * loud * 0.3 * Math.exp(-t / 0.014));
    });
  };
  const seconds = long / rate;
  for (let n = 0; n < seconds * 8; n++) crack(Math.floor(some() * long), 0.008 + some() ** 4 * 0.05, 0.25 + some() * 0.5);
  for (let n = 0; n < seconds * 0.8; n++) {
    const [at, side, loud] = [Math.floor(some() * long), 0.3 + some() * 0.4, 0.05 + some() ** 3 * 0.24];
    crack(at, loud, side);
    for (let k = Math.floor(some() * 8); k > 0; k--) crack(at + Math.floor(-Math.log(1 - some()) * 0.13 * rate), loud * (0.08 + some() * 0.3), side + (some() - 0.5) * 0.2);
  }
}

/** One round of it, for both ears. */
export function noise(sort: Sort, rate: number, seed = 7): Sides {
  const long = Math.round(rate * ROUND[sort]);
  const sides: Sides = [new Float32Array(long), new Float32Array(long)];
  (sort === 'fire' ? fire : rain)(sides, rate, dice(seed));
  const seam = Math.round(rate * SEAM);
  for (const all of sides) {
    for (let i = 0; i < seam; i++) {
      const [t, k] = [i / seam, long - seam + i];
      all[k] = all[k]! * Math.sqrt(1 - t) + all[i]! * Math.sqrt(t);
    }
    for (let i = 0; i < long; i++) all[i]! *= LOUD[sort];
  }
  return sides;
}
