import { Vector3 } from 'three';
import type { Vec } from '../../casa/plan';

/**
 * How a cat stands, sits and lies. In centimetres of the cat, seen from the cat: to its left, up from the
 * floor, and ahead of its middle. Angles are in radians: to the left, up, and tipped to the left.
 */
export interface Hold {
  /** Halfway between the hips, and halfway between the shoulders. */
  hip: Vec;
  chest: Vec;
  /** How far the back is bent, up and to the left. */
  arch: number;
  side: number;
  /** The middle of the head, and which way it points. */
  head: Vec;
  look: Vec;
  /** Where the paws are: left and right in front, left and right behind. */
  paws: [Vec, Vec, Vec, Vec];
  /** Front paws hang from the wrist at 1. Hind feet are flat on the floor at 1, up to the heel. */
  bent: [number, number, number, number];
  /** The tail: how steeply it leaves, how that changes on the way, and at the end. The same for sideways. */
  tail: { rise: Vec; turn: Vec };
  /** How far the eyes are open, from 0 to 1. */
  eyes: number;
}

/** The same paw on the other side. */
const both = ([x, y, z]: Vec): [Vec, Vec] => [[x, y, z], [-x, y, z]];
const hold = (it: Omit<Hold, 'paws' | 'bent' | 'eyes' | 'side'> & { front: Vec; hind: Vec; flat?: number; hang?: number; side?: number; eyes?: number }): Hold => ({
  side: 0,
  eyes: 1,
  ...it,
  paws: [...both(it.front), ...both(it.hind)],
  bent: [it.hang ?? 0, it.hang ?? 0, it.flat ?? 0, it.flat ?? 0],
});

/** A tail that says hello: straight up, with a hook at the end. */
const UP = { rise: [1.25, 0.5, -1.5], turn: [0, 0, 0] } satisfies Hold['tail'];

export const HOLDS = {
  stand: hold({ hip: [0, 20.6, -11], chest: [0, 19.6, 11], arch: 0.5, head: [0, 27.8, 20.4], look: [0, 0, 0], front: [3, 0, 9.6], hind: [3.3, 0, -13.6], tail: UP }),
  sit: hold({ hip: [0, 6.4, -7], chest: [0, 19.4, 4.4], arch: 3, head: [0, 30.4, 8.4], look: [0, 0, 0], front: [2.4, 0, 4.8], hind: [5.3, 0, 3.4], flat: 1, tail: { rise: [-0.5, 0.5, 0], turn: [-0.6, -3.4, -0.4] } }),
  /** On its belly, with the front paws ahead. */
  lie: hold({ hip: [0, 7, -10], chest: [0, 9.4, 8], arch: 1.4, head: [0, 18.4, 14.4], look: [0, 0, 0], front: [3, 0, 18.5], hind: [6.6, 0, -2.4], flat: 1, tail: { rise: [-0.45, 0.45, 0], turn: [0.3, 1.9, 0.9] } }),
  /** Round, with the nose under the tail. */
  sleep: hold({ hip: [3.4, 6, -8.2], chest: [3, 6.2, 8.4], arch: 0, side: 5.4, head: [-7.4, 4.8, 8.2], look: [-1.9, -0.1, -0.5], front: [-1, 0, 8], hind: [-2.4, 0, 0.4], flat: 1, tail: { rise: [-0.3, 0.3, 0], turn: [-1.2, -2, -0.4] }, eyes: 0 }),
  /** What every cat does after a nap: down in front, up behind. */
  stretch: hold({ hip: [0, 22.4, -13], chest: [0, 10.4, 9], arch: -2.4, head: [0, 17.4, 19], look: [0, 0.3, 0], front: [3.6, 0, 27.5], hind: [3.4, 0, -14.8], tail: { rise: [1.5, -0.4, -1.2], turn: [0, 0, 0] }, eyes: 0.1 }),
  /** Low on all fours, before a jump. */
  crouch: hold({ hip: [0, 12.6, -10.5], chest: [0, 13.4, 9.4], arch: 1.6, head: [0, 21.4, 19.6], look: [0, 0.25, 0], front: [3.2, 0, 11.6], hind: [4.2, 0, -8.4], flat: 0.5, tail: { rise: [0.1, 0.1, 0.3], turn: [0, 0, 0] } }),
  /** All of it in the air. */
  leap: hold({ hip: [0, 19, -14], chest: [0, 23, 12], arch: -0.6, head: [0, 32, 21.6], look: [0, 0.15, 0], front: [2.8, 9, 21], hind: [3.4, 3, -27], hang: 0.5, tail: { rise: [0.25, -0.5, 0.3], turn: [0, 0, 0] } }),
} satisfies Record<string, Hold>;
export type HoldName = keyof typeof HOLDS;

const mixed = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Somewhere between two ways to hold itself. */
export const between = (a: Hold, b: Hold, t: number): Hold => ({
  hip: mixed(a.hip, b.hip, t),
  chest: mixed(a.chest, b.chest, t),
  arch: a.arch + (b.arch - a.arch) * t,
  side: a.side + (b.side - a.side) * t,
  head: mixed(a.head, b.head, t),
  look: mixed(a.look, b.look, t),
  paws: a.paws.map((p, i) => mixed(p, b.paws[i]!, t)) as Hold['paws'],
  bent: a.bent.map((v, i) => v + (b.bent[i]! - v) * t) as Hold['bent'],
  tail: { rise: mixed(a.tail.rise, b.tail.rise, t), turn: mixed(a.tail.turn, b.tail.turn, t) },
  eyes: a.eyes + (b.eyes - a.eyes) * t,
});

/** One of a cat's centimetres, in metres. A bit larger than life, or nobody would see it from across the room. */
export const CM = 0.0125;

/** The same as a `Hold`, but where all of it is in the room. */
export interface Body {
  hip: Vector3;
  chest: Vector3;
  arch: number;
  side: number;
  head: Vector3;
  /** Turned from the south to the east, up, and tipped to its left. */
  look: Vec;
  paws: [Vector3, Vector3, Vector3, Vector3];
  bent: [number, number, number, number];
  tail: { rise: Vec; turn: Vec };
  eyes: number;
}

/** Ahead, for somebody who is turned like this. 0 looks at the visitor. */
export const ahead = (turn: number): Vector3 => new Vector3(Math.sin(turn), 0, Math.cos(turn));

/** Puts a cat somewhere in the room. */
export function placed({ hip, chest, head, look, paws, ...rest }: Hold, at: Vector3, turn: number): Body {
  const [s, c] = [Math.sin(turn) * CM, Math.cos(turn) * CM];
  const there = ([x, y, z]: Vec) => new Vector3(at.x + x * c + z * s, at.y + y * CM, at.z - x * s + z * c);
  return {
    ...rest,
    hip: there(hip),
    chest: there(chest),
    head: there(head),
    look: [turn + look[0], look[1], look[2]],
    paws: paws.map(there) as Body['paws'],
  };
}

/** The other way around: how a cat holds itself, for somebody who only sees where all of it is. */
export function taken({ hip, chest, head, look, paws, ...rest }: Body, at: Vector3, turn: number): Hold {
  const [s, c] = [Math.sin(turn) / CM, Math.cos(turn) / CM];
  const here = ({ x, y, z }: Vector3): Vec => [(x - at.x) * c - (z - at.z) * s, (y - at.y) / CM, (x - at.x) * s + (z - at.z) * c];
  const off = look[0] - turn;
  return {
    ...rest,
    hip: here(hip),
    chest: here(chest),
    head: here(head),
    look: [Math.atan2(Math.sin(off), Math.cos(off)), look[1], look[2]],
    paws: paws.map(here) as Hold['paws'],
  };
}
