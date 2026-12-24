import type { Xyz } from '../sky/heaven';

/** How the paths are kept: where something was and how fast, at a few moments. `scripts/refresh-space.mjs` writes them. */
interface Packed {
  from: number;
  path: number[];
}
export interface Paths {
  asked: string;
  paths: Record<string, Packed & { goals?: Record<string, Packed> }>;
}

const DAY = 86_400_000;

/**
 * The way that something takes through space. Between two of the moments that are known, it is a curve that leaves the
 * first place with the speed it had there, and comes to the next one with the speed it has there.
 */
export class Course {
  /** When it begins, and up to when somebody knows it. */
  readonly from: number;
  readonly till: number;
  /** When, where, and how far that goes in a day. */
  private knots: Float64Array;
  private many: number;

  /** `unit` is how much one step in the list is. */
  constructor({ from, path }: Packed, unit: number) {
    const n = (this.many = path.length / 7);
    this.knots = Float64Array.from(path, (v, i) => {
      const k = i % 7;
      return k === 0 ? from + v * 60_000 : (v * unit) / (k > 3 ? 100 : 1);
    });
    this.from = this.knots[0]!;
    this.till = this.knots[(n - 1) * 7]!;
  }

  /** The knot before that moment. */
  private before(ms: number): number {
    let [low, high] = [0, this.many - 2];
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (this.knots[mid * 7]! <= ms) low = mid;
      else high = mid - 1;
    }
    return low;
  }

  /** Where it is, or where it was last, or where it is going to begin. */
  at(ms: number): Xyz {
    return this.look(ms, false);
  }
  /** How far it goes in a day, and in which direction. */
  way(ms: number): Xyz {
    return this.look(ms, true);
  }
  private look(ms: number, speed: boolean): Xyz {
    const { knots: k } = this;
    const i = this.before(ms) * 7;
    const long = (k[i + 7]! - k[i]!) / DAY;
    const s = Math.min(1, Math.max(0, (ms - k[i]!) / DAY / long));
    const [s2, s3] = [s * s, s * s * s];
    const [a, b, c, d] = speed
      ? [(6 * s2 - 6 * s) / long, 3 * s2 - 4 * s + 1, (6 * s - 6 * s2) / long, 3 * s2 - 2 * s]
      : [2 * s3 - 3 * s2 + 1, (s3 - 2 * s2 + s) * long, 3 * s2 - 2 * s3, (s3 - s2) * long];
    return [1, 2, 3].map((n) => a * k[i + n]! + b * k[i + n + 3]! + c * k[i + 7 + n]! + d * k[i + 10 + n]!) as Xyz;
  }

  /** So many moments along it that a line through them looks round: more of them where it turns, and few where it goes straight on. */
  moments(turn = 0.06): number[] {
    const all = [this.from];
    for (let i = 0; i + 1 < this.many; i++) {
      const [t, u] = [this.knots[i * 7]!, this.knots[i * 7 + 7]!];
      // How far it turns in between is only known to somebody who goes along.
      let bends = 0;
      let last: Xyz | undefined;
      for (let k = 0; k <= 8; k++) {
        const way = this.way(t + ((u - t) * k) / 8);
        const long = Math.hypot(...way) || 1;
        const now: Xyz = [way[0] / long, way[1] / long, way[2] / long];
        if (last) bends += Math.acos(Math.min(1, now[0] * last[0] + now[1] * last[1] + now[2] * last[2]));
        last = now;
      }
      const n = Math.min(60, Math.max(1, Math.ceil(bends / turn)));
      for (let k = 1; k <= n; k++) all.push(t + ((u - t) * k) / n);
    }
    return all;
  }

  /** How close it comes to the middle, and how far away from it, up to some moment. */
  reach(till = Infinity): [near: number, far: number] {
    let [near, far] = [Infinity, 0];
    for (const t of this.moments(0.2)) {
      if (t > till) break;
      const r = Math.hypot(...this.at(t));
      [near, far] = [Math.min(near, r), Math.max(far, r)];
    }
    const r = Math.hypot(...this.at(Math.min(till, this.till)));
    return [Math.min(near, r), Math.max(far, r)];
  }
}

/** What one step is: a hundred-thousandth of an astronomical unit around the sun, and ten kilometres around the earth, in thousands of them. */
export const STEP = { sun: 1e-5, earth: 0.01, behind: 0.01 } as const;
