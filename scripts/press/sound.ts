import { dice } from '../../src/lib/dice.ts';

/** Samples a second, for everything that gets pressed. */
export const RATE = 44100;

export type Ear = Float32Array<ArrayBuffer>;
/** What the left ear hears, and what the right one does. */
export type Stereo = [left: Ear, right: Ear];

export const quiet = (seconds: number): Ear => new Float32Array(Math.ceil(seconds * RATE));
export const both = (seconds: number): Stereo => [quiet(seconds), quiet(seconds)];

export const TURN = Math.PI * 2;
/** From decibels to how many times as much, and back. */
export const loud = (db: number): number => 10 ** (db / 20);
export const decibels = (x: number): number => 20 * Math.log10(Math.max(1e-12, x));
export const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t));
/** From the number of a key on the piano, with 69 for the A in the middle, to how often it swings a second. */
export const pitch = (key: number): number => 440 * 2 ** ((key - 69) / 12);

/** Reads a curve through a few points. With `even` it goes in equal ratios instead of equal steps. */
export function curve(points: readonly (readonly [at: number, value: number])[], even = false): (x: number) => number {
  return (x) => {
    let i = points.findIndex(([at]) => at >= x);
    if (i === 0) return points[0]![1];
    if (i < 0) return points.at(-1)![1];
    const [[a, p], [b, q]] = [points[i - 1]!, points[i]!];
    const t = (x - a) / (b - a);
    return even ? p * (q / p) ** t : p + (q - p) * t;
  };
}

/** Numbers that lie around zero, most of them close to it. */
export const bell = (random: () => number): number => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(TURN * random());

/** Everything at once, and nothing in particular. */
export function noise(seconds: number, seed: number): Ear {
  const random = dice(seed);
  const it = quiet(seconds);
  for (let i = 0; i < it.length; i++) it[i] = random() * 2 - 1;
  return it;
}

/** Adds one thing to another. */
export function add(to: Ear, what: Ear, gain = 1, at = 0): void {
  const from = Math.round(at * RATE);
  const end = Math.min(what.length, to.length - from);
  for (let i = Math.max(0, -from); i < end; i++) to[from + i]! += what[i]! * gain;
}

/* Filters ----------------------------------------------------------------------------------------- */

type Kind = 'low' | 'high' | 'band' | 'bell' | 'low shelf' | 'high shelf';

/** Lets some of it through. The one from the audio cookbook, that everybody uses. */
export class Filter {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private z1 = 0;
  private z2 = 0;
  private kind: Kind;

  constructor(kind: Kind, hertz: number, q = Math.SQRT1_2, gain = 0) {
    this.kind = kind;
    this.set(hertz, q, gain);
  }

  set(hertz: number, q = Math.SQRT1_2, gain = 0): this {
    const w = (TURN * clamp(hertz, 5, RATE * 0.49)) / RATE;
    const [c, s] = [Math.cos(w), Math.sin(w)];
    const alpha = s / (2 * q);
    const A = 10 ** (gain / 40);
    let [b0, b1, b2, a0, a1, a2] = [1, 0, 0, 1, 0, 0];
    if (this.kind === 'low') [b0, b1, b2, a0, a1, a2] = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + alpha, -2 * c, 1 - alpha];
    if (this.kind === 'high') [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + alpha, -2 * c, 1 - alpha];
    if (this.kind === 'band') [b0, b1, b2, a0, a1, a2] = [alpha, 0, -alpha, 1 + alpha, -2 * c, 1 - alpha];
    if (this.kind === 'bell') [b0, b1, b2, a0, a1, a2] = [1 + alpha * A, -2 * c, 1 - alpha * A, 1 + alpha / A, -2 * c, 1 - alpha / A];
    const r = 2 * Math.sqrt(A) * alpha;
    if (this.kind === 'low shelf') [b0, b1, b2, a0, a1, a2] = [A * (A + 1 - (A - 1) * c + r), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - r), A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r];
    if (this.kind === 'high shelf') [b0, b1, b2, a0, a1, a2] = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r];
    [this.b0, this.b1, this.b2, this.a1, this.a2] = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
    return this;
  }

  next(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

/** Sends all of it through one filter after the other. */
export function through(it: Ear, ...filters: (readonly [kind: Kind, hertz: number, q?: number, gain?: number])[]): Ear {
  for (const [kind, hertz, q, gain] of filters) {
    const f = new Filter(kind, hertz, q, gain);
    for (let i = 0; i < it.length; i++) it[i] = f.next(it[i]!);
  }
  return it;
}

/* Rooms ------------------------------------------------------------------------------------------- */

/** Takes a sound apart into its frequencies, or puts it together again. The length has to be a power of two. */
export function spectrum(re: Float64Array, im: Float64Array, back = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let long = 2; long <= n; long <<= 1) {
    const half = long >> 1;
    const a = ((back ? 1 : -1) * TURN) / long;
    const [c, s] = [new Float64Array(half), new Float64Array(half)];
    for (let k = 0; k < half; k++) [c[k], s[k]] = [Math.cos(a * k), Math.sin(a * k)];
    for (let i = 0; i < n; i += long) {
      for (let k = 0; k < half; k++) {
        const [p, q] = [i + k, i + k + half];
        const x = re[q]! * c[k]! - im[q]! * s[k]!;
        const y = re[q]! * s[k]! + im[q]! * c[k]!;
        re[q] = re[p]! - x;
        im[q] = im[p]! - y;
        re[p]! += x;
        im[p]! += y;
      }
    }
  }
  if (back) for (let i = 0; i < n; i++) [re[i], im[i]] = [re[i]! / n, im[i]! / n];
}

/** What something sounds like in a place, once somebody has clapped their hands there. */
export function within(it: Ear, place: Ear): Ear {
  let n = 1024;
  while (n < place.length * 2) n *= 2;
  n = Math.max(n, 65536);
  const step = n - place.length;
  const [pr, pi] = [new Float64Array(n), new Float64Array(n)];
  pr.set(place);
  spectrum(pr, pi);
  const out = new Float32Array(it.length);
  for (let at = 0; at < it.length; at += step) {
    const [re, im] = [new Float64Array(n), new Float64Array(n)];
    re.set(it.subarray(at, at + step));
    spectrum(re, im);
    for (let i = 0; i < n; i++) [re[i], im[i]] = [re[i]! * pr[i]! - im[i]! * pi[i]!, re[i]! * pi[i]! + im[i]! * pr[i]!];
    spectrum(re, im, true);
    const end = Math.min(n, out.length - at);
    for (let i = 0; i < end; i++) out[at + i]! += re[i]!;
  }
  return out;
}

export interface Place {
  /** How many seconds it takes to get a thousand times softer: for some frequencies. Those in between are in between. */
  lasts: readonly (readonly [hertz: number, seconds: number])[];
  /** How loud each of them is there. */
  gains?: readonly (readonly [hertz: number, db: number])[];
  /** How many seconds it takes until the first echo arrives, and how long until there are so many that nobody can tell them apart. */
  first?: number;
  builds?: number;
  /** From 0, where both ears hear the same, to 1. The low notes always come from everywhere. */
  wide?: number;
  seed: number;
}

/** Makes up a room. Its echoes are noise that fades away, every band of it at its own pace. */
export function place({ lasts, gains = [[100, 0]], first = 0.006, builds = 0.02, wide = 0.85, seed }: Place): Stereo {
  const long = Math.max(...lasts.map(([, s]) => s)) * 1.1 + first;
  const [time, level] = [curve(lasts.map(([f, s]) => [Math.log(f), s])), curve(gains.map(([f, db]) => [Math.log(f), db]))];
  const all = both(long);
  const [middle, left, right] = [0, 1, 2].map((k) => noise(long, seed * 7 + k + 1)) as [Ear, Ear, Ear];
  for (let hertz = 44; hertz < 19000; hertz *= Math.SQRT2) {
    const fades = Math.log(1000) / time(Math.log(hertz));
    const gain = loud(level(Math.log(hertz)));
    const apart = wide * smooth((hertz - 90) / 500);
    [left, right].forEach((side, ear) => {
      const [a, b] = [Math.sqrt(1 - apart / 2), Math.sqrt(apart / 2)];
      // Twice through the same filter, so that a band has steep sides.
      const [f, g] = [new Filter('band', hertz, 2.2), new Filter('band', hertz, 2.2)];
      const out = all[ear]!;
      for (let i = 0; i < out.length; i++) {
        const t = i / RATE - first;
        const x = g.next(f.next(middle[i]! * a + side[i]! * b));
        if (t > 0) out[i]! += x * gain * Math.exp(-fades * t) * Math.min(1, 0.25 + (t / builds) * 0.75);
      }
    });
  }
  // As loud as what goes in, all in all.
  const power = Math.sqrt((all[0].reduce((s, x) => s + x * x, 0) + all[1].reduce((s, x) => s + x * x, 0)) / 2);
  for (const ear of all) for (let i = 0; i < ear.length; i++) ear[i]! /= power;
  return all;
}

/* The last steps before it gets pressed ------------------------------------------------------------ */

/** How loud it is for people, in LUFS. The way broadcasters measure it, so quiet passages do not count. */
export function loudness([left, right]: Stereo): number {
  const heard = [left, right].map((ear) => through(ear.slice(), ['high shelf', 1500, 0.71, 4], ['high', 38, 0.5]));
  const [long, step] = [Math.round(RATE * 0.4), Math.round(RATE * 0.1)];
  const blocks: number[] = [];
  for (let at = 0; at + long <= left.length; at += step) {
    let sum = 0;
    for (const ear of heard) for (let i = at; i < at + long; i += 2) sum += ear[i]! ** 2;
    blocks.push((sum * 2) / long);
  }
  const level = (some: number[]) => -0.691 + 10 * Math.log10(some.reduce((a, b) => a + b, 0) / Math.max(1, some.length) || 1e-12);
  const heardAtAll = blocks.filter((b) => level([b]) > -70);
  const least = level(heardAtAll) - 10;
  return level(heardAtAll.filter((b) => level([b]) > least));
}

export const peak = (it: Stereo): number => it.reduce((most, ear) => ear.reduce((m, x) => Math.max(m, Math.abs(x)), most), 0);

/** Warm, and a bit rounder where it is loud. */
export function warm(it: Stereo, drive: number): void {
  for (const ear of it) for (let i = 0; i < ear.length; i++) ear[i] = Math.tanh(ear[i]! * drive) / drive;
}

/** Turns it down for a moment wherever it would be too loud, and begins with that a little before. */
export function limit([left, right]: Stereo, most: number, lets = 0.12): void {
  const ahead = Math.round(RATE * 0.003);
  const n = left.length;
  const need = new Float32Array(n + ahead);
  for (let i = 0; i < n; i++) {
    // What lies between two samples can be louder than both of them.
    const between = Math.max(Math.abs(left[i]! * 1.27 - ((left[i - 1] ?? 0) + (left[i + 1] ?? 0)) * 0.135), Math.abs(right[i]! * 1.27 - ((right[i - 1] ?? 0) + (right[i + 1] ?? 0)) * 0.135));
    need[i] = Math.min(1, most / Math.max(1e-9, Math.abs(left[i]!), Math.abs(right[i]!), between));
  }
  need.fill(1, n);
  // The least of the next few thousandths of a second, without looking at all of them every time.
  const line: number[] = [];
  let head = 0;
  let gain = 1;
  let glide = 1;
  const back = 1 - Math.exp(-1 / (lets * RATE));
  const into = 1 - Math.exp(-3.2 / ahead);
  for (let i = 0; i < n + ahead; i++) {
    while (line.length > head && need[line.at(-1)!]! >= need[i]!) line.pop();
    line.push(i);
    if (line[head]! <= i - ahead) head++;
    if (head > 4096) line.splice(0, head), (head = 0);
    const at = i - ahead + 1;
    if (at < 0 || at >= n) continue;
    const least = need[line[head]!]!;
    gain = least < gain ? least : gain + (least - gain) * back;
    glide += (gain - glide) * (gain < glide ? into : 1);
    const g = Math.min(glide, need[at]!);
    left[at]! *= g;
    right[at]! *= g;
  }
}

/** Makes it as loud as records like it are, and no louder than the groove can take. */
export function master(it: Stereo, { lufs, most = -1.6 }: { lufs: number; most?: number }): Stereo {
  for (let round = 0; round < 3; round++) {
    const gain = loud(lufs - loudness(it));
    for (const ear of it) for (let i = 0; i < ear.length; i++) ear[i]! *= gain;
    if (peak(it) > loud(most)) limit(it, loud(most));
  }
  return it;
}
