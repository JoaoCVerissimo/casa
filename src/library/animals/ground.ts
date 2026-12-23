import type { Box } from '../../casa/plan';

/** A place on the floor: to the east, and towards the visitor. */
export type Spot = [x: number, z: number];

const apart = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Something round that stands in the way. */
export interface Round {
  at: Spot;
  r: number;
}

/** The floor, for whoever walks around on it: where there is room, and how to get from one place to another. */
export class Ground {
  /** 0 is taken. Otherwise it is how much of a detour somebody would make to stay away from it. */
  private cells: Uint8Array;
  readonly wide: number;
  readonly deep: number;

  constructor(
    boxes: readonly Box[],
    private area: { west: number; east: number; north: number; south: number },
    { rounds = [], dear = [], gap = 0.24, high = 0.42, size = 0.125 }: {
      rounds?: Round[];
      /** Places nobody would walk through without a reason, like the one under the table. */
      dear?: { at: Spot; wide: number; deep: number }[];
      /** How much room there has to be to each side, and up to which height. */
      gap?: number;
      high?: number;
      size?: number;
    } = {},
  ) {
    this.size = size;
    this.wide = Math.ceil((area.east - area.west) / size);
    this.deep = Math.ceil((area.south - area.north) / size);
    this.cells = new Uint8Array(this.wide * this.deep).fill(1);
    const near = (x: number, z: number, reach: number, take: (at: Spot) => number | null) => {
      const [i0, j0] = this.cellOf([x - reach, z - reach]);
      const [i1, j1] = this.cellOf([x + reach, z + reach]);
      for (let j = Math.max(0, j0); j <= Math.min(this.deep - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(this.wide - 1, i1); i++) {
          const worth = take(this.middleOf(i, j));
          const k = j * this.wide + i;
          if (worth !== null && this.cells[k]) this.cells[k] = worth;
        }
      }
    };
    for (const { at, size: [w, h, d], turn } of boxes) {
      if (at[1] - h / 2 > high || at[1] + h / 2 < 0.04) continue;
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      near(at[0], at[2], Math.hypot(w, d) / 2 + gap, ([x, z]) => {
        const [dx, dz] = [x - at[0], z - at[2]];
        const out = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - w / 2), Math.max(0, Math.abs(dx * s + dz * c) - d / 2));
        return out < gap ? 0 : null;
      });
    }
    for (const { at, r } of rounds) near(...at, r + gap, (p) => (apart(p, at) < r + gap ? 0 : null));
    for (const { at, wide, deep } of dear) near(...at, Math.hypot(wide, deep) / 2, ([x, z]) => (Math.abs(x - at[0]) < wide / 2 && Math.abs(z - at[1]) < deep / 2 ? 5 : null));
  }

  private size: number;

  private cellOf([x, z]: Spot): Spot {
    return [Math.floor((x - this.area.west) / this.size), Math.floor((z - this.area.north) / this.size)];
  }
  private middleOf(i: number, j: number): Spot {
    return [this.area.west + (i + 0.5) * this.size, this.area.north + (j + 0.5) * this.size];
  }

  private worth(at: Spot): number {
    const [i, j] = this.cellOf(at);
    return i < 0 || j < 0 || i >= this.wide || j >= this.deep ? 0 : this.cells[j * this.wide + i]!;
  }

  /** Whether there is room to stand here. */
  free(at: Spot): boolean {
    return this.worth(at) > 0;
  }

  /** Whether there is room to stand here, and nobody would mind. */
  good(at: Spot): boolean {
    return this.worth(at) === 1;
  }

  /** The nearest place with room, or null if there is none within two metres. */
  near(at: Spot): Spot | null {
    if (this.free(at)) return at;
    let best: Spot | null = null;
    const [ci, cj] = this.cellOf(at);
    const most = Math.ceil(2 / this.size);
    for (let j = Math.max(0, cj - most); j <= Math.min(this.deep - 1, cj + most); j++) {
      for (let i = Math.max(0, ci - most); i <= Math.min(this.wide - 1, ci + most); i++) {
        const p = this.middleOf(i, j);
        if (this.cells[j * this.wide + i] && (!best || apart(p, at) < apart(best, at))) best = p;
      }
    }
    return best;
  }

  /** Whether the straight line between two places is free, and not dearer than the places themselves. */
  private straight(a: Spot, b: Spot): boolean {
    const steps = Math.ceil(apart(a, b) / (this.size * 0.4));
    const most = Math.max(this.worth(a), this.worth(b));
    for (let k = 1; k < steps; k++) {
      const worth = this.worth([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
      if (!worth || worth > most) return false;
    }
    return true;
  }

  /** The way from one place to another, around everything. Only the corners of it, or null if there is no way. */
  way(from: Spot, to: Spot): Spot[] | null {
    const start = this.near(from);
    const end = this.near(to);
    if (!start || !end) return null;
    const { wide, deep, cells } = this;
    const cell = (at: Spot) => {
      const [i, j] = this.cellOf(at);
      return j * wide + i;
    };
    const [first, last] = [cell(start), cell(end)];
    const [ti, tj] = [last % wide, Math.floor(last / wide)];
    const cost = new Float32Array(wide * deep).fill(Infinity);
    const came = new Int32Array(wide * deep).fill(-1);
    /** A heap: the cheapest is on top. */
    const heap: [number, number][] = [];
    const push = (worth: number, k: number) => {
      let i = heap.push([worth, k]) - 1;
      while (i) {
        const up = (i - 1) >> 1;
        if (heap[up]![0] <= heap[i]![0]) break;
        [heap[up], heap[i]] = [heap[i]!, heap[up]!];
        i = up;
      }
    };
    const pop = (): number => {
      const top = heap[0]!;
      const end_ = heap.pop()!;
      if (heap.length) {
        heap[0] = end_;
        for (let i = 0; ; ) {
          let small = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[small]![0]) small = c;
          if (small === i) break;
          [heap[small], heap[i]] = [heap[i]!, heap[small]!];
          i = small;
        }
      }
      return top[1];
    };
    const left = (k: number) => {
      const [dx, dz] = [Math.abs((k % wide) - ti), Math.abs(Math.floor(k / wide) - tj)];
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
    };
    const done = new Uint8Array(wide * deep);
    cost[first] = 0;
    push(left(first), first);
    while (heap.length) {
      const k = pop();
      if (k === last) break;
      if (done[k]) continue;
      done[k] = 1;
      const [i, j] = [k % wide, Math.floor(k / wide)];
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if ((!di && !dj) || i + di < 0 || j + dj < 0 || i + di >= wide || j + dj >= deep) continue;
          const n = k + dj * wide + di;
          // Not between two corners that touch.
          if (!cells[n] || !cells[k + di] || !cells[k + dj * wide]) continue;
          const now = cost[k]! + (di && dj ? 1.414 : 1) * cells[n]!;
          if (now >= cost[n]!) continue;
          cost[n] = now;
          came[n] = k;
          push(now + left(n), n);
        }
      }
    }
    if (first !== last && came[last] === -1) return null;
    const all: Spot[] = [];
    for (let k = last; k !== -1; k = came[k]!) all.push(this.middleOf(k % wide, Math.floor(k / wide)));
    all.reverse();
    all[0] = start;
    all[all.length - 1] = end;
    // As a cat would have it: straight on, whenever that is possible.
    const out: Spot[] = [start];
    for (let i = 0; i < all.length - 1; ) {
      let k = all.length - 1;
      while (k > i + 1 && !this.straight(all[i]!, all[k]!)) k--;
      out.push(all[k]!);
      i = k;
    }
    return out;
  }
}

/** A line on the floor with soft corners. Knows where it is after so many metres, and which way it goes there. */
export class Way {
  private spots: Spot[] = [];
  private far: number[] = [0];

  /**
   * `out` and `into` are how somebody is turned when they set out, and when they arrive. Where `free` says that
   * there is no room for a circle, it does without one, and they have to turn on the spot.
   */
  constructor(corners: Spot[], out: number, into: number | null, free: (at: Spot) => boolean = () => true) {
    const start = corners[0]!;
    const end = corners.at(-1)!;
    const ahead = ([x, z]: Spot, turn: number, far: number, left = 0): Spot =>
      [x + Math.sin(turn) * far + Math.cos(turn) * left, z + Math.cos(turn) * far - Math.sin(turn) * left];
    const angle = (turn: number, from: Spot, to: Spot) => {
      const a = Math.atan2(to[0] - from[0], to[1] - from[1]) - turn;
      return Math.atan2(Math.sin(a), Math.cos(a));
    };
    // Whoever has to go back the way they came needs a small circle for it. Not at the end, though: once you
    // are there, it is easier to turn around.
    const round = (from: Spot, turn: number, to: Spot, last = false): Spot[] => {
      const a = angle(turn, from, to);
      if (Math.abs(a) < 0.03 || (last && Math.abs(a) >= 1.7)) return [];
      const s = Math.sign(a);
      const some = Math.abs(a) < 1.7 ? [[ahead(from, turn, 0.16)]]
        : [s, -s].map((s) => [ahead(from, turn, 0.16), ahead(from, turn, 0.2, s * 0.3), ahead(from, turn, -0.04, s * 0.42)]);
      return some.find((all) => all.every(free)) ?? [];
    };
    // A corner that sends you back where you came from is not one that anybody could walk around.
    const sharp = (all: Spot[]) => all.some((b, i) => {
      const [a, c] = [all[i - 1], all[i + 1]];
      return !!a && !!c && Math.abs(angle(Math.atan2(b[0] - a[0], b[1] - a[1]), b, c)) > 1.9;
    });
    // Whoever starts in a tight spot may leave it.
    const open = (all: Spot[]) => all.every((b, i) => {
      const a = all[i - 1] ?? b;
      const steps = Math.ceil(apart(a, b) / 0.05);
      return Array.from({ length: steps }, (_, k): Spot => [a[0] + ((b[0] - a[0]) * (k + 1)) / steps, a[1] + ((b[1] - a[1]) * (k + 1)) / steps]).every((p) => apart(p, start) < 0.12 || free(p));
    });
    const inner = corners.slice(1, -1);
    const begin = round(start, out, corners[1] ?? end);
    const finish = into === null || corners.length < 2 ? [] : round(end, into + Math.PI, inner.at(-1) ?? begin.at(-1) ?? start, true);
    const all = [[begin, finish], [begin, []], [[], finish]].map(([a, b]) => [start, ...a!, ...inner, ...b!, end]).find((some) => !sharp(some) && open(some)) ?? [start, ...inner, end];

    // Every corner becomes a bend.
    const soft: Spot[] = [start];
    for (let i = 1; i < all.length - 1; i++) {
      const [a, b, c] = [all[i - 1]!, all[i]!, all[i + 1]!];
      const [la, lc] = [apart(a, b), apart(b, c)];
      if (la < 1e-4 || lc < 1e-4) continue;
      // The softer the better, but there has to be room for it.
      let bend: Spot[] = [];
      for (let r = Math.min(0.45, la / 2, lc / 2); ; r *= 0.6) {
        const [p, q]: Spot[] = [[b[0] + ((a[0] - b[0]) / la) * r, b[1] + ((a[1] - b[1]) / la) * r], [b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r]];
        bend = Array.from({ length: 11 }, (_, k) => k / 10).map((t) => [0, 1].map((n) => p![n]! * (1 - t) ** 2 + 2 * b[n]! * t * (1 - t) + q![n]! * t * t) as Spot);
        if (r < 0.06 || bend.every(free)) break;
      }
      soft.push(...bend);
    }
    soft.push(end);
    for (const p of soft) {
      const before = this.spots.at(-1);
      if (before && apart(before, p) < 1e-4) continue;
      if (before) this.far.push(this.far.at(-1)! + apart(before, p));
      this.spots.push(p);
    }
    if (this.spots.length < 2) {
      this.spots.push(ahead(start, out, 1e-3));
      this.far.push(1e-3);
    }
  }

  get long(): number {
    return this.far.at(-1)!;
  }

  /** Beyond both ends it goes straight on. */
  at(s: number): Spot {
    const { spots, far } = this;
    let i = 0;
    let k = far.length - 2;
    while (i < k) {
      const m = (i + k + 1) >> 1;
      if (far[m]! <= s) i = m;
      else k = m - 1;
    }
    const t = (s - far[i]!) / (far[i + 1]! - far[i]!);
    const [a, b] = [spots[i]!, spots[i + 1]!];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  /** Which way it goes: 0 is towards the visitor, and a quarter turn from there is east. */
  turn(s: number, reach = 0.06): number {
    const [a, b] = [this.at(s - reach), this.at(s + reach)];
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }
}
