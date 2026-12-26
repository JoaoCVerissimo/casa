import { aimed, ball, BALL, POCKETS, rack, step, STEP, strike, type Ball, type Event } from '../../pool/physics';
import { dice } from '../../../lib/dice';
import { reads, type Scene } from '../film';

/** One shot in the book about pool, and what comes of it. */
export interface PoolScene extends Scene {
  /** The balls that are on the table: their number, and where they lie. The white one is 0. Without any, they are all in their triangle. */
  balls?: readonly (readonly [id: number, x: number, y: number])[];
  /** They lie where the last shot has left them. */
  on?: true;
  /** What the white one should do: send a ball into a pocket, meet it off its middle (from -1 to 1), or just go somewhere, in degrees. */
  aim: { ball: number; pocket: number } | { ball: number; off: number } | { way: number };
  power: number;
  /** Where the tip meets it, from its middle: to the right, and up. */
  side?: number;
  high?: number;
  /** The picture does not have to wait until everybody lies still. So many seconds are enough. */
  lasts?: number;
  /** Nobody plays yet, one only sees where it would go. */
  waits?: boolean;
  /** What has to come of it. The tests hold the picture to it. */
  ends?: { pots?: readonly number[]; white?: 'stays' | 'follows' | 'comes back' };
}
export type PoolFilm = readonly PoolScene[];

/** So many moments a second are written down. In between, whoever draws it takes the middle. */
export const RATE = 60;
export interface Track {
  id: number;
  /** x, y and how much of it can still be seen, one after the other for every moment. */
  way: Float32Array;
}
export interface PoolFrame {
  say: string;
  long: number;
  /** When the tip meets the white one, and when everybody has stopped. */
  hit: number;
  still: number;
  start: readonly (readonly [id: number, x: number, y: number])[];
  tracks: readonly Track[];
  /** Where a dot on the white one is, for every moment: x, y and z from its middle. That is how one sees that it turns. */
  turns: Float32Array;
  way: number;
  side: number;
  high: number;
  /** Where the white one is when it meets the first ball, and where that one goes. */
  ghost: { x: number; y: number; on: number | null; to: readonly [number, number] | null };
  pots: readonly number[];
  events: readonly (Event & { at: number })[];
}

/** Which way the white one has to go so that a ball ends up in a pocket: it has to be right behind it when they meet. */
export function behind(white: { x: number; y: number }, on: { x: number; y: number }, pocket: number): number {
  const { at } = POCKETS[pocket]!;
  // Nobody aims at the back of the leather. The middle of the opening is a little further inside.
  const goal = [Math.sign(at[0]) * (Math.abs(at[0]) - 0.03), Math.sign(at[1]) * (Math.abs(at[1]) - 0.03)] as const;
  const far = Math.hypot(goal[0] - on.x, goal[1] - on.y);
  const [gx, gy] = [on.x - ((goal[0] - on.x) / far) * 2 * BALL, on.y - ((goal[1] - on.y) / far) * 2 * BALL];
  return Math.atan2(gy - white.y, gx - white.x);
}

/** Plays every shot, and writes down where everybody was. `off` moves the white one by that much, so that the tests can see whether a hair makes a difference: browsers do not all round the same way. */
export function played(film: PoolFilm, off = 0): PoolFrame[] {
  let left: Ball[] = [];
  return film.map(({ say, balls, on: goesOn, aim, power, side = 0, high = 0, lasts = Infinity, waits }): PoolFrame => {
    const all: Ball[] = goesOn ? left.filter((b) => !b.gone).map((b) => ball(b.id, b.x, b.y)) : balls ? balls.map((b) => ball(...b)) : rack(dice(7));
    const start = all.map((b) => [b.id, b.x, b.y] as const);
    const white = all.find((b) => b.id === 0)!;
    white.x += off;
    white.y += off;
    let way = 'way' in aim ? (aim.way * Math.PI) / 180 : 0;
    if ('ball' in aim) {
      const on = all.find((b) => b.id === aim.ball)!;
      if ('pocket' in aim) way = behind(white, on, aim.pocket);
      else way = Math.atan2(on.y - white.y, on.x - white.x) + Math.asin((aim.off * 2 * BALL) / Math.hypot(on.x - white.x, on.y - white.y));
    }
    const first = aimed(all, way);
    const ghost = { x: first.x, y: first.y, on: first.on?.id ?? null, to: first.on ? ([first.on.x - first.x, first.on.y - first.y].map((d) => d / (2 * BALL)) as [number, number]) : null };
    const hit = 0.4 + reads(say);
    const none = { say, start, way, side, high, ghost };
    left = all;
    if (waits) return { ...none, long: hit, hit, still: hit, tracks: [], turns: new Float32Array(), pots: [], events: [] };

    strike(white, { way, power, side, high });
    const events: (Event & { at: number })[] = [];
    const ways = all.map((): number[] => []);
    const turns: number[] = [];
    // It begins a little in front of the top.
    let dot: [number, number, number] = [Math.cos(way) * 0.5, Math.sin(way) * 0.5, Math.sqrt(0.75)];
    const seen = all.map(() => 1);
    const note = () => {
      all.forEach((b, i) => {
        if (b.gone) seen[i] = Math.max(0, seen[i]! - 1 / (RATE * 0.22));
        ways[i]!.push(b.x, b.y, seen[i]!);
      });
      turns.push(...dot);
    };
    note();
    const every = Math.round(1 / STEP / RATE);
    let rolls = true;
    let n = 0;
    for (; rolls && n < 20_000; ) {
      for (let k = 0; k < every && rolls; k++) {
        const { wx, wy, wz } = white;
        const [x, y, z] = dot;
        dot = [x + (wy * z - wz * y) * STEP, y + (wz * x - wx * z) * STEP, z + (wx * y - wy * x) * STEP];
        const far = Math.hypot(...dot);
        dot = dot.map((d) => d / far) as typeof dot;
        rolls = step(all, (e) => events.push({ ...e, at: n / every / RATE }));
        n++;
      }
      note();
    }
    // Whoever falls in last needs a moment as well.
    for (let i = 0; i < 16; i++) note();
    const still = hit + Math.min(lasts, ways[0]!.length / 3 / RATE);
    return { ...none, long: still + 1.1, hit, still, tracks: all.map(({ id }, i) => ({ id, way: Float32Array.from(ways[i]!) })), turns: Float32Array.from(turns), pots: events.flatMap((e) => (e.sort === 'pot' ? [e.a] : [])), events };
  });
}
