/**
 * What balls do on a billiard table. In metres and seconds, seen from above: x goes along the table, y across, and
 * (0, 0) is its middle.
 *
 * A ball that has just been hit slides, and the cloth rubs on it until it rolls. That is all there is behind a ball that
 * comes back, or runs after the one it has hit: it still turns the way it did, and the cloth does the rest.
 *
 * Two people who play with each other only send how they have hit the white one. Everything after that is worked out three
 * times: by both of them, and by the server. So all of it has to come out the same to the last digit, see `exact.ts`. And
 * whoever changes anything in here changes how the games end that are going on right now, see the last test in `eight.test.ts`.
 */
import { far, fifth, towards } from '../exact.ts';

export const BALL = 0.0286;
/** From one cushion to the other. */
export const BED = { long: 2.24, wide: 1.12 } as const;
const [X, Y] = [BED.long / 2, BED.wide / 2];

/** How much the cloth rubs on a ball that slides, on one that rolls, and on one that turns on the spot. */
const [SLIDES, ROLLS, TURNS] = [0.2, 0.0105, 0.044];
const G = 9.81;
/** How much of its speed a ball keeps when it meets another one, or a cushion. */
const [HARD, SOFT] = [0.95, 0.78];
/** How well balls and cushions hold on to a ball that turns. */
const [SMOOTH, ROUGH] = [0.05, 0.16];
export const STEP = 1 / 1000;

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How fast it turns. `wz` is around itself, like a spinning top. */
  wx: number;
  wy: number;
  wz: number;
  /** It has gone down a pocket. */
  gone: boolean;
}
export const ball = (id: number, x: number, y: number): Ball => ({ id, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, gone: false });

type Point = readonly [x: number, y: number];
/** Half of the way into a pocket in a corner, along either cushion, and into one at the side. */
export const [CORNER, SIDE] = [0.087, 0.066];
const DEG = Math.PI / 180;
/** How deep the jaws go. */
const DEEP = 0.07;

/** Where the pockets are, and how close the middle of a ball has to get to fall into them. */
export const POCKETS: readonly { at: Point; r: number }[] = [-1, 1].flatMap((sy) => [
  ...[-1, 1].map((sx) => ({ at: [sx * (X + 0.02), sy * (Y + 0.02)] as const, r: 0.06 })),
  { at: [0, sy * (Y + 0.046)] as const, r: 0.052 },
]);

/** The edges of the cushions, and the jaws of the pockets, as straight lines. */
export const EDGES: readonly (readonly [Point, Point])[] = [-1, 1].flatMap((sy) => [-1, 1].flatMap((sx): [Point, Point][] => {
  const jaw = ([x, y]: Point, angle: number): [Point, Point] => {
    const [dx, dy] = towards(angle * DEG);
    return [[sx * x, sy * y], [sx * (x + dx * DEEP), sy * (y + dy * DEEP)]];
  };
  return [
    [[sx * SIDE, sy * Y], [sx * (X - CORNER), sy * Y]],
    jaw([X - CORNER, Y], 38),
    jaw([X, Y - CORNER], 52),
    jaw([SIDE, Y], 104),
    // The short sides only have one cushion each, so half of it comes from either side.
    [[sx * X, 0], [sx * X, sy * (Y - CORNER)]],
  ];
}));

/** Something one can hear, or that a rule wants to know about. */
export type Event =
  | { sort: 'ball'; a: number; b: number; hard: number }
  | { sort: 'cushion'; a: number; hard: number }
  | { sort: 'pot'; a: number; pocket: number; hard: number };

/** One thousandth of a second. True as long as anything moves. */
export function step(balls: readonly Ball[], tell?: (e: Event) => void): boolean {
  let moves = false;
  const still = (b: Ball) => !(b.vx || b.vy);
  for (const b of balls) {
    if (b.gone || !(b.vx || b.vy || b.wx || b.wy || b.wz)) continue;
    moves = true;
    // How fast the lowest point of it slides over the cloth.
    const [ux, uy] = [b.vx - BALL * b.wy, b.vy + BALL * b.wx];
    const slip = far(ux, uy);
    const slows = SLIDES * G * STEP;
    if (slip > slows * 3.5) {
      const [fx, fy] = [(-ux / slip) * slows, (-uy / slip) * slows];
      b.vx += fx;
      b.vy += fy;
      b.wx += (2.5 / BALL) * fy;
      b.wy -= (2.5 / BALL) * fx;
    } else {
      // Now it rolls, and from here on there is hardly anything that holds it back.
      b.vx -= ux * (2 / 7);
      b.vy -= uy * (2 / 7);
      const speed = far(b.vx, b.vy);
      const less = Math.max(0, speed - ROLLS * G * STEP) / (speed || 1);
      b.vx *= less;
      b.vy *= less;
      if (speed < 0.003) b.vx = b.vy = 0;
      b.wx = -b.vy / BALL;
      b.wy = b.vx / BALL;
    }
    const less = (2.5 * TURNS * G * STEP) / BALL / 2.2;
    b.wz = Math.abs(b.wz) < less ? 0 : b.wz - Math.sign(b.wz) * less;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
  }
  if (!moves) return false;

  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]!;
    if (a.gone) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]!;
      // Two that lie still have nothing to say to each other.
      if (!b.gone && !(still(a) && still(b))) meet(a, b, tell);
    }
  }
  for (const b of balls) {
    if (b.gone) continue;
    // Far from any cushion there is nothing to look for.
    if (Math.abs(b.x) < X - BALL && Math.abs(b.y) < Y - BALL) continue;
    const pocket = POCKETS.findIndex(({ at, r }) => far(b.x - at[0], b.y - at[1]) < r);
    if (pocket >= 0) {
      tell?.({ sort: 'pot', a: b.id, pocket, hard: far(b.vx, b.vy) });
      Object.assign(b, { gone: true, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 });
      continue;
    }
    for (const [p, q] of EDGES) bounce(b, p, q, tell);
  }
  return true;
}

/** Two balls that touch. */
function meet(a: Ball, b: Ball, tell?: (e: Event) => void): void {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const apart = dx * dx + dy * dy;
  if (apart >= 4 * BALL * BALL) return;
  const gap = Math.sqrt(apart) || 1e-9;
  const [nx, ny] = [dx / gap, dy / gap];
  // They may not be in each other.
  const push = BALL - gap / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (speed <= 0) return;
  const hit = (speed * (1 + HARD)) / 2;
  // And they rub on each other a little, which throws the other one off its line.
  const slip = (a.vx - b.vx) * -ny + (a.vy - b.vy) * nx + BALL * (a.wz + b.wz);
  const rub = Math.max(-SMOOTH * hit, Math.min(SMOOTH * hit, -slip / 7));
  a.vx += -nx * hit - ny * rub;
  a.vy += -ny * hit + nx * rub;
  b.vx += nx * hit + ny * rub;
  b.vy += ny * hit - nx * rub;
  a.wz += (2.5 * rub) / BALL;
  b.wz += (2.5 * rub) / BALL;
  // Nobody hears it if they hardly touch, but the rules want to know whom the white one has met first.
  if (speed > 0.02 || !a.id || !b.id) tell?.({ sort: 'ball', a: a.id, b: b.id, hard: speed });
}

/** A ball and a cushion. */
function bounce(b: Ball, [px, py]: Point, [qx, qy]: Point, tell?: (e: Event) => void): void {
  const [ex, ey] = [qx - px, qy - py];
  const t = Math.max(0, Math.min(1, ((b.x - px) * ex + (b.y - py) * ey) / (ex * ex + ey * ey)));
  const [dx, dy] = [b.x - px - ex * t, b.y - py - ey * t];
  const gap = far(dx, dy);
  if (gap >= BALL || !gap) return;
  const [nx, ny] = [dx / gap, dy / gap];
  b.x += nx * (BALL - gap);
  b.y += ny * (BALL - gap);
  const speed = -(b.vx * nx + b.vy * ny);
  if (speed <= 0) return;
  const hit = speed * (1 + SOFT);
  const slip = b.vx * -ny + b.vy * nx - BALL * b.wz;
  const rub = Math.max(-ROUGH * hit, Math.min(ROUGH * hit, -slip / 3.5));
  b.vx += nx * hit - ny * rub;
  b.vy += ny * hit + nx * rub;
  b.wz -= (2.5 * rub) / BALL;
  // A cushion is a little higher than the middle of a ball, and takes most of its roll away.
  const roll = BALL * (b.wy * nx - b.wx * ny) * 1.35;
  b.wy -= (roll * nx) / BALL;
  b.wx += (roll * ny) / BALL;
  if (speed > 0.03) tell?.({ sort: 'cushion', a: b.id, hard: speed });
}

/** How somebody hits the white ball. */
export interface Shot {
  /** Which way, in radians. 0 is along the table. */
  way: number;
  /** From 0 to 1. */
  power: number;
  /** Where the tip meets the ball, from its middle: to the right, and up. No further than 1. */
  side: number;
  high: number;
}
/** As fast as somebody can hit it, in metres a second. */
export const FASTEST = 6.6;

export function strike(b: Ball, { way, power, side, high }: Shot): void {
  // Whoever plays softly wants to do that exactly, so this is the power to its 1.6th.
  const root = fifth(power);
  const speed = 0.12 + FASTEST * power * root * root * root;
  const [dx, dy] = towards(way);
  // Any further out, and the tip slips off.
  const out = Math.max(1, far(side, high));
  const [a, h] = [(side / out) * 0.5, (high / out) * 0.5];
  b.vx = dx * speed;
  b.vy = dy * speed;
  const turns = (2.5 * speed) / BALL;
  b.wy = turns * h * dx;
  b.wx = -turns * h * dy;
  b.wz = turns * a;
}

/** What the white ball meets first if somebody hits it that way: where it is by then, and which ball it is. */
export function aimed(balls: readonly Ball[], way: number): { x: number; y: number; on: Ball | null } {
  const white = balls.find((b) => b.id === 0)!;
  const [dx, dy] = [Math.cos(way), Math.sin(way)];
  let [near, on]: [number, Ball | null] = [Infinity, null];
  for (const b of balls) {
    if (b.gone || b === white) continue;
    const [ex, ey] = [b.x - white.x, b.y - white.y];
    const along = ex * dx + ey * dy;
    const off = Math.abs(ex * dy - ey * dx);
    if (along <= 0 || off >= 2 * BALL) continue;
    const until = along - Math.sqrt(4 * BALL * BALL - off * off);
    if (until < near) [near, on] = [Math.max(0, until), b];
  }
  if (!on) {
    // Up to the cushion.
    const reach = (at: number, d: number, end: number) => (Math.abs(d) < 1e-9 ? Infinity : ((d > 0 ? end : -end) - at) / d);
    near = Math.min(reach(white.x, dx, X - BALL), reach(white.y, dy, Y - BALL));
  }
  return { x: white.x + dx * near, y: white.y + dy * near, on };
}

/** The spot the first of the fifteen lies on, and the one for the white ball. */
export const [FOOT, HEAD]: [Point, Point] = [[X / 2, 0], [-X / 2, 0]];

/** Fifteen in a triangle and the white one, as if somebody had just taken the frame away. Nobody ever puts them down perfectly, so `random` moves them by a hair. */
export function rack(random: () => number = Math.random): Ball[] {
  // The first in front, the eight in the middle, and the corners behind belong to different kinds.
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 6, 13, 14, 7, 15];
  const all = [ball(0, ...HEAD)];
  let n = 0;
  for (let row = 0; row < 5; row++)
    for (let i = 0; i <= row; i++) {
      const hair = () => (random() - 0.5) * 0.0004;
      all.push(ball(order[n++]!, FOOT[0] + row * (BALL * Math.sqrt(3) + 0.0003) + hair(), FOOT[1] + (i - row / 2) * (2 * BALL + 0.0003) + hair()));
    }
  return all.sort((a, b) => a.id - b.id);
}

/** Puts a ball back on its spot, or as close to it as there is room. That is the white one, unless somebody says otherwise. */
export function returned(balls: readonly Ball[], id = 0, [sx, sy]: Point = HEAD): void {
  const it = balls.find((b) => b.id === id)!;
  const free = (x: number, y: number) => balls.every((b) => b === it || b.gone || far(b.x - x, b.y - y) > 2 * BALL + 0.001);
  for (let i = 0; i < 900; i++) {
    // Around it in a spiral.
    const [dx, dy] = towards(i * 2.4);
    const out = 0.006 * Math.sqrt(i);
    const [x, y] = [sx + out * dx, sy + out * dy];
    if (!free(x, y)) continue;
    Object.assign(it, ball(id, x, y));
    return;
  }
}
