import { GAP, LEAD, type Side } from './groove.ts';

/**
 * What the needle hears: the music in the groove, at whatever speed the record goes past, and the dust in it.
 * Dust stays where it is, so the same crackle comes at the same place every time.
 */

/** The music arrives in pieces of so many samples. */
export const BLOCK = 65536;

/* Between two samples ------------------------------------------------------------------------- */

/** To know what is between two samples, the needle looks at the eight on both sides. That keeps bells bright at any speed. */
const TAPS = 16;
const PHASES = 256;
const TABLE = (() => {
  const table = new Float32Array((PHASES + 1) * TAPS);
  const bessel = (x: number) => {
    let [sum, term] = [1, 1];
    for (let k = 1; k < 20; k++) sum += term *= (x / 2 / k) ** 2;
    return sum;
  };
  const [cut, sharp] = [0.94, 7.5];
  for (let p = 0; p <= PHASES; p++) {
    let sum = 0;
    for (let t = 0; t < TAPS; t++) {
      const x = t - (TAPS / 2 - 1) - p / PHASES;
      const y = x * cut * Math.PI;
      const edge = Math.max(0, 1 - (x / (TAPS / 2)) ** 2);
      sum += table[p * TAPS + t] = (Math.abs(y) < 1e-9 ? 1 : Math.sin(y) / y) * (bessel(sharp * Math.sqrt(edge)) / bessel(sharp));
    }
    for (let t = 0; t < TAPS; t++) table[p * TAPS + t]! /= sum;
  }
  return table;
})();

/** A number from 0 to 1 that belongs to two others, and always the same one. */
function chance(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

/** Something that rings for a moment after it was hit. */
class Bell {
  private a = 0;
  private b = 0;
  private y = 0;
  private z = 0;
  private gain = 0;

  /** How high it is, and how many seconds it takes to die away. */
  constructor(rate: number, pitch: number, long: number) {
    const r = Math.exp(-1 / (long * rate));
    const w = (2 * Math.PI * pitch) / rate;
    this.a = 2 * r * Math.cos(w);
    this.b = -r * r;
    this.gain = Math.sin(w);
  }

  ring(x: number): number {
    const y = x * this.gain + this.a * this.y + this.b * this.z;
    this.z = this.y;
    // Numbers that are almost nothing are slow.
    this.y = Math.abs(y) < 1e-12 ? 0 : y;
    return y;
  }
}

/** So many places in every second of the groove where there could be some dust, and how many of them have it. */
const [CELLS, DUSTY] = [36, 0.17];
/** Music is never faster than this, however hard somebody pulls. */
const FASTEST = 12;

interface Reel {
  rate: number;
  blocks: Map<number, Int16Array[]>;
}

export class Needle {
  /** Whether anybody wants to hear the dust. */
  dusty = true;
  private rate: number;
  private side: Side | null = null;
  private seed = 1;
  private reels: Reel[] = [];
  /** How much of the needle is in the groove. That takes a few thousandths of a second. */
  private touch = 0;
  private was = false;
  /** The samples around the needle, both sides of them. */
  private near = [new Float32Array(4096), new Float32Array(4096)];
  private hits = [new Float32Array(1024), new Float32Array(1024)];
  private ticks: Bell[];
  private thumps: Bell;
  private noise = 0x12345678;
  private hiss = [0, 0, 0, 0];
  private rumble = 0;

  constructor(rate: number) {
    this.rate = rate;
    this.ticks = [new Bell(rate, 2500, 0.00028), new Bell(rate, 2900, 0.00024)];
    this.thumps = new Bell(rate, 62, 0.045);
  }

  /** Another side of a record. Its dust goes by the `seed`. */
  put(side: Side | null, seed = 1): void {
    this.side = side;
    this.seed = seed;
    this.reels = side?.tracks.map(() => ({ rate: 1, blocks: new Map() })) ?? [];
  }

  /** Some of the music has arrived: one channel, or two, with so many samples a second. */
  feed(track: number, block: number, rate: number, sound: Int16Array[]): void {
    const reel = this.reels[track];
    if (!reel) return;
    reel.rate = rate;
    reel.blocks.set(block, sound);
  }

  /** Nobody is going to need that for a while. */
  forget(track: number, block: number): void {
    this.reels[track]?.blocks.delete(block);
  }

  /** Whether the music at that second is here. Where there is none for a while, nobody has to wait for it. */
  has(at: number): boolean {
    const side = this.side;
    if (!side) return false;
    // Whoever puts the needle down right before a piece wants to hear how it begins.
    const i = side.tracks.findIndex(({ from, to }) => at + LEAD > from && at < to);
    if (i < 0) return true;
    const { rate, blocks } = this.reels[i]!;
    return blocks.has(Math.floor((Math.max(0, at - side.tracks[i]!.from) * rate) / BLOCK));
  }

  /** Adds up what there is to hear in the next moment, on top of what is in `left` and `right`. The needle starts at second `at`, and the record speeds up or slows down from `a` to `b`. */
  play(left: Float32Array, right: Float32Array, at: number, a: number, b: number, down: boolean): void {
    const many = left.length;
    a = Math.min(FASTEST, Math.max(-FASTEST, a));
    b = Math.min(FASTEST, Math.max(-FASTEST, b));
    const landed = down && !this.was;
    const left_ = !down && this.was;
    this.was = down;
    if (!down && this.touch <= 0 && !left_) return this.rest(left, right, 0);

    // Music.
    const { side } = this;
    const long = many / this.rate;
    const until = at + ((a + b) / 2) * long;
    const track = side ? side.tracks.findIndex(({ from, to }) => Math.max(at, until) >= from && Math.min(at, until) < to) : -1;
    const step = down ? 1 / (0.005 * this.rate) : -1 / (0.012 * this.rate);
    const [near, far] = this.near as [Float32Array, Float32Array];
    let [x, dx, ddx, first] = [0, 0, 0, 0];
    if (track >= 0) {
      const reel = this.reels[track]!;
      const k = reel.rate / this.rate;
      x = (at - side!.tracks[track]!.from) * reel.rate;
      dx = a * k;
      ddx = ((b - a) * k) / many;
      const end = x + ((a + b) / 2) * k * many;
      first = Math.floor(Math.min(x, end, x + dx * many)) - TAPS / 2;
      this.gather(reel, first, Math.ceil(Math.max(x, end, x + dx * many)) + TAPS / 2 + 2 - first);
    }
    let touch = this.touch;
    for (let i = 0; i < many; i++) {
      touch = Math.min(1, Math.max(0, touch + step));
      if (track < 0) continue;
      // A record that hardly moves hardly makes a sound.
      const loud = touch * Math.min(1, Math.abs(a + ((b - a) * i) / many) * 1.7);
      const place = x + dx * i + (ddx * i * i) / 2 - first;
      const whole = Math.floor(place);
      const part = (place - whole) * PHASES;
      const row = Math.floor(part);
      const t = part - row;
      const from = whole - (TAPS / 2 - 1);
      let [l, r] = [0, 0];
      for (let n = 0, c = row * TAPS; n < TAPS; n++, c++) {
        const w = TABLE[c]! + (TABLE[c + TAPS]! - TABLE[c]!) * t;
        l += near[from + n]! * w;
        r += far[from + n]! * w;
      }
      left[i]! += l * loud;
      right[i]! += r * loud;
    }
    const before = this.touch;
    this.touch = touch;

    // Dust, and the needle itself.
    this.hits[0]!.fill(0, 0, many);
    this.hits[1]!.fill(0, 0, many);
    if (this.dusty && side) this.sweep(side, at, until, many);
    this.rest(left, right, (before + touch) / 2 * Math.min(1, (Math.abs(a) + Math.abs(b)) / 2), landed ? 0.2 : left_ ? 0.05 : 0);
  }

  /** Finds the samples around the needle. What has not arrived yet is silent. */
  private gather({ blocks }: Reel, first: number, many: number): void {
    many = Math.min(many, this.near[0]!.length);
    for (let done = 0; done < many;) {
      const i = first + done;
      const block = Math.floor(i / BLOCK);
      const inside = i - block * BLOCK;
      const some = Math.min(many - done, BLOCK - inside);
      const sound = blocks.get(block);
      for (const ear of [0, 1] as const) {
        const to = this.near[ear]!;
        const from = sound?.[ear] ?? sound?.[0];
        if (!from) to.fill(0, done, done + some);
        else for (let n = 0; n < some; n++) to[done + n] = (from[inside + n] ?? 0) / 32768;
      }
      done += some;
    }
  }

  /** Looks for dust between two seconds of the groove. */
  private sweep(side: Side, at: number, until: number, many: number): void {
    const [low, high] = at < until ? [at, until] : [until, at];
    if (high <= low) return;
    const hit = (when: number, size: number, ear: number) => {
      if (when <= low || when > high) return;
      const i = Math.min(many - 1, Math.floor((Math.abs(when - at) / (high - low)) * many));
      this.hits[0]![i]! += size * Math.min(1, 2 - ear * 2);
      this.hits[1]![i]! += size * Math.min(1, ear * 2);
    };
    for (let k = Math.floor(low * CELLS) - 1; k <= Math.floor(high * CELLS); k++) {
      if (chance(k, this.seed) > DUSTY) continue;
      const size = 0.006 + 0.012 * chance(k, this.seed + 1) + 0.075 * chance(k, this.seed + 2) ** 22;
      hit((k + chance(k, this.seed + 3)) / CELLS, chance(k, this.seed + 4) < 0.5 ? -size : size, chance(k, this.seed + 5));
    }
    // One scratch, across a few turns. It comes back every time the record has gone around.
    const scratch = side.end * (0.2 + 0.6 * chance(7, this.seed));
    for (let k = 0; k < 6; k++) hit(scratch + k * side.turn, 0.055 * Math.sin(((k + 0.7) / 6.4) * Math.PI), 0.4);
    // The last groove, which has no end.
    if (high > side.end + GAP / 4) for (let k = 0; k < 2; k++) hit(side.out + (0.35 + k) * side.turn, 0.09, 0.55);
  }

  /** Whatever there is to hear without any music. `much` is from 0 to 1. */
  private rest(left: Float32Array, right: Float32Array, much: number, thump = 0): void {
    const [ticks, others] = this.ticks as [Bell, Bell];
    const [l, r] = this.hits as [Float32Array, Float32Array];
    const { hiss } = this;
    const quiet = this.dusty ? much : 0;
    for (let i = 0; i < left.length; i++) {
      const low = this.thumps.ring(i ? 0 : thump);
      const [x, y] = much > 0 ? [ticks.ring(l[i]! * much * 2.3), others.ring(r[i]! * much * 2.3)] : [ticks.ring(0), others.ring(0)];
      let [p, q] = [0, 0];
      if (quiet > 0) {
        const [m, n] = [this.random(), this.random()];
        // Hiss, darker than white noise, and the bearing of the platter underneath.
        hiss[0] = 0.86 * hiss[0]! + 0.14 * m;
        hiss[1] = 0.86 * hiss[1]! + 0.14 * n;
        hiss[2] = 0.995 * hiss[2]! + 0.005 * hiss[0]!;
        hiss[3] = 0.995 * hiss[3]! + 0.005 * hiss[1]!;
        this.rumble = 0.997 * this.rumble + 0.003 * (m + n);
        p = ((hiss[0]! - hiss[2]!) * 0.0026 + this.rumble * 0.012) * quiet;
        q = ((hiss[1]! - hiss[3]!) * 0.0026 + this.rumble * 0.012) * quiet;
      }
      left[i]! += low + x + p;
      right[i]! += low + y + q;
    }
  }

  /** From -1 to 1. */
  private random(): number {
    let x = this.noise;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.noise = x;
    return x / 2 ** 31;
  }
}
