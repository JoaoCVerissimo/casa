/**
 * A steel ball on a sloping board. In metres and seconds: x goes to the right and y up the board, away from whoever
 * plays. What is on the board is in `board.ts`.
 *
 * Whoever wants to be on the list of the best has their game played again by the server, so all of this has to come out
 * the same to the last digit everywhere, see `exact.ts`.
 */
import { far, towards } from '../exact.ts';

export type Point = readonly [x: number, y: number];
/** Half as wide as the ball. */
export const R = 0.0135;
export const STEP = 1 / 2000;
/** How fast it gets, down the slope. The old machines leaned back less than the ones that came after them. */
const PULL = 0.65;
/** Nothing on a board is faster than that. */
const FASTEST = 4.2;

interface Named {
  /** What the rules call it. */
  id?: string;
}
/** A rail, a piece of rubber or a target: a straight line, `r` to either side of it. */
export interface Wall extends Named {
  sort: 'wall';
  from: Point;
  to: Point;
  r: number;
  /** How much of its speed the ball keeps. */
  give: number;
  /** It hits back that fast, once the ball is faster than a crawl. */
  kick?: number;
  /** The ball only notices it from its left, looking along it. */
  gate?: boolean;
}
export interface Post extends Named {
  sort: 'post';
  at: Point;
  r: number;
  give: number;
  kick?: number;
}
/** Something the ball rolls over. */
export interface Spot extends Named {
  sort: 'spot';
  at: Point;
  r: number;
}
/** The ball falls in, stays for a moment, and gets thrown out again. */
export interface Hole extends Named {
  sort: 'hole';
  at: Point;
  r: number;
  out: Point;
}
export type Part = Wall | Post | Spot | Hole;

export interface Flipper {
  at: Point;
  long: number;
  /** Half as thick at the end it turns around, and at the other one. */
  thick: readonly [number, number];
  /** Where it lies and where it goes to, in radians. */
  rest: number;
  up: number;
  angle: number;
  speed: number;
  held: boolean;
}

export type Event =
  | { sort: 'hit'; id: string; hard: number }
  | { sort: 'over'; id: string; hard: number }
  | { sort: 'in' | 'out'; id: string }
  /** Something without a name, for whoever listens. */
  | { sort: 'knock'; hard: number }
  | { sort: 'flip' }
  | { sort: 'lost' };

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** How long a ball stays in a hole, in seconds. */
const STAYS = 0.9;

export class Board {
  ball: Ball | null = null;
  readonly flippers: Flipper[];
  /** The hole it is in, and for how much longer. */
  private inside: { hole: Hole; left: number } | null = null;
  /** What it rolls over right now. That only counts once. */
  private on = new Set<Part>();
  private slow = 0;

  private parts: readonly Part[];
  /** From where to where the ball can touch each of them: x, x, y and y. Most of the time it is nowhere near. */
  private reach: Float64Array;

  constructor(parts: readonly Part[], flippers: readonly Omit<Flipper, 'angle' | 'speed' | 'held'>[]) {
    this.parts = parts;
    this.reach = Float64Array.from(parts.flatMap((it) => {
      const [a, b] = it.sort === 'wall' ? [it.from, it.to] : [it.at, it.at];
      const r = it.r + R;
      return [Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r];
    }));
    this.flippers = flippers.map((f) => ({ ...f, angle: f.rest, speed: 0, held: false }));
  }

  put(x: number, y: number): void {
    this.ball = { x, y, vx: 0, vy: 0 };
    this.inside = null;
    this.on.clear();
    this.slow = 0;
  }

  /** The way it is when nobody has touched it yet. */
  calm(): void {
    this.ball = this.inside = null;
    this.on.clear();
    this.slow = 0;
    for (const f of this.flippers) Object.assign(f, { angle: f.rest, speed: 0, held: false });
  }

  /** One two-thousandth of a second. */
  step(tell: (e: Event) => void): void {
    for (const f of this.flippers) this.swing(f, tell);
    const { ball: b } = this;
    if (!b) return;
    if (this.inside) {
      const { hole } = this.inside;
      if ((this.inside.left -= STEP) > 0) return;
      this.inside = null;
      this.on.add(hole);
      [b.vx, b.vy] = hole.out;
      tell({ sort: 'out', id: hole.id! });
    }
    b.vy -= PULL * STEP;
    const keeps = 1 - 0.09 * STEP;
    const speed = far(b.vx, b.vy);
    const k = speed > FASTEST ? FASTEST / speed : keeps;
    b.vx *= k;
    b.vy *= k;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    const { parts, reach, on } = this;
    for (let i = 0; i < parts.length; i++) {
      const k = i * 4;
      if (b.x > reach[k]! && b.x < reach[k + 1]! && b.y > reach[k + 2]! && b.y < reach[k + 3]!) this.touch(b, parts[i]!, tell);
      else if (on.size) on.delete(parts[i]!);
    }
    for (const f of this.flippers) this.carry(b, f, tell);
    if (b.y < -0.04) {
      this.ball = null;
      return tell({ sort: 'lost' });
    }
    this.watch(b);
  }

  /** It should never lie somewhere for good. If it does, somebody gives the machine a little push. */
  private watch(b: Ball): void {
    this.slow = far(b.vx, b.vy) < 0.03 && !this.flippers.some((f) => f.held) && this.free(b) ? this.slow + STEP : 0;
    if (this.slow < 3) return;
    this.slow = 0;
    this.push(b.x > 0.23 ? -0.3 : 0.3, 0.35);
  }
  /** Whoever is about to play may take their time. */
  free: (b: Ball) => boolean = () => true;

  push(x: number, y: number): void {
    if (!this.ball || this.inside) return;
    this.ball.vx += x;
    this.ball.vy += y;
  }

  private swing(f: Flipper, tell: (e: Event) => void): void {
    const way = Math.sign(f.up - f.rest);
    const goal = f.held ? f.up : f.rest;
    if (f.angle === goal) {
      f.speed = 0;
      return;
    }
    if (f.held && f.angle === f.rest) tell({ sort: 'flip' });
    const to = f.held ? way : -way;
    f.speed = to * Math.min(f.held ? 21 : 13, Math.abs(f.speed * to > 0 ? f.speed : 0) + (f.held ? 2600 : 900) * STEP);
    f.angle += f.speed * STEP;
    if ((goal - f.angle) * to <= 0) f.angle = goal;
  }

  private carry(b: Ball, f: Flipper, tell: (e: Event) => void): void {
    const [dx, dy] = [b.x - f.at[0], b.y - f.at[1]];
    // Most of the time it is nowhere near.
    if (Math.abs(dx) + Math.abs(dy) > 2 * (f.long + R + f.thick[0])) return;
    const [cx, cy] = towards(f.angle);
    const along = Math.max(0, Math.min(f.long, dx * cx + dy * cy));
    const thick = f.thick[0] + ((f.thick[1] - f.thick[0]) * along) / f.long;
    const [ox, oy] = [dx - cx * along, dy - cy * along];
    const gap = far(ox, oy);
    if (gap >= R + thick || !gap) return;
    // Where it touches, the flipper moves as well.
    this.meet(b, ox / gap, oy / gap, R + thick - gap, 0.42, -f.speed * cy * along, f.speed * cx * along, 0, undefined, tell);
  }

  private touch(b: Ball, it: Part, tell: (e: Event) => void): void {
    if (it.sort === 'wall') {
      const [ex, ey] = [it.to[0] - it.from[0], it.to[1] - it.from[1]];
      const [dx, dy] = [b.x - it.from[0], b.y - it.from[1]];
      const t = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (ex * ex + ey * ey)));
      const [ox, oy] = [dx - ex * t, dy - ey * t];
      const gap = far(ox, oy);
      if (gap >= R + it.r || !gap) return void (it.gate && this.on.delete(it));
      if (it.gate && (ex * dy - ey * dx < 0 || this.on.has(it))) {
        // It came from the other side, and has not got through yet.
        this.on.add(it);
        return;
      }
      this.meet(b, ox / gap, oy / gap, R + it.r - gap, it.give, 0, 0, it.kick ?? 0, it.id, tell);
      return;
    }
    const [dx, dy] = [b.x - it.at[0], b.y - it.at[1]];
    const gap = far(dx, dy);
    if (it.sort === 'post') {
      if (gap < R + it.r && gap) this.meet(b, dx / gap, dy / gap, R + it.r - gap, it.give, 0, 0, it.kick ?? 0, it.id, tell);
      return;
    }
    if (gap >= it.r) return void this.on.delete(it);
    if (this.on.has(it)) return;
    const speed = far(b.vx, b.vy);
    if (it.sort === 'spot') {
      this.on.add(it);
      tell({ sort: 'over', id: it.id!, hard: speed });
    } else if (speed < 1.5) {
      // Any faster, and it jumps across.
      this.inside = { hole: it, left: STAYS };
      Object.assign(b, { x: it.at[0], y: it.at[1], vx: 0, vy: 0 });
      tell({ sort: 'in', id: it.id! });
    }
  }

  /** The ball touches something that may move itself, and that may hit back. */
  private meet(b: Ball, nx: number, ny: number, deep: number, give: number, sx: number, sy: number, kick: number, id: string | undefined, tell: (e: Event) => void): void {
    b.x += nx * deep;
    b.y += ny * deep;
    const speed = -((b.vx - sx) * nx + (b.vy - sy) * ny);
    if (speed <= 0) return;
    // Whatever comes in slowly stays down.
    const back = speed * (1 + (speed < 0.05 ? 0 : give));
    b.vx += nx * back;
    b.vy += ny * back;
    const hits = speed > 0.12;
    if (kick && hits) {
      const now = b.vx * nx + b.vy * ny;
      b.vx += nx * Math.max(0, kick - now);
      b.vy += ny * Math.max(0, kick - now);
    }
    if (id && hits) tell({ sort: 'hit', id, hard: speed });
    else if (speed > 0.25) tell({ sort: 'knock', hard: speed });
  }
}
