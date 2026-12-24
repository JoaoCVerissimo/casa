/** What most poses begin with. Everything is worked out from how long the bones are, so hands and feet end up where they belong. */
import type { Vec } from '../../../casa/plan.ts';
import { pointOn, SIZE, solve, type Arm, type Leg, type Pose } from '../body.ts';
import type { Move, Step } from '../move.ts';

export type Moves = Record<string, Move>;

/** The same on the left and on the right. */
export const two = <T>(it: T): readonly [T, T] => [it, it];

type Hand = { palm?: number; wrist?: number; grip?: number };
/** A fist around something. */
export const HELD: Hand = { grip: 0.92 };
export const arm = (lift: number, way: number, roll: number, bend: number, hand: Hand = {}): Arm => ({ lift, way, roll, bend, ...hand });
export const flat = (on: Vec, fingers = 0, elbow: Vec = [0.7, 0.3, -0.7]): Arm => ({ on, fingers, elbow, grip: 0 });
export const hold = (at: Vec, elbow: Vec, hand: Hand = {}, by?: 'chest' | 'pelvis' | 'head'): Arm => ({ hold: at, elbow, ...hand, ...(by && { by }) });

/** An arm that moves like a wing: how far from the side of the body, and how far behind it, both in degrees. */
export function wing(up: number, behind: number, bend: number, hand: Hand = {}, roll = 0): Arm {
  const [u, b] = [(up * Math.PI) / 180, (behind * Math.PI) / 180];
  return arm((Math.acos(Math.cos(u) * Math.cos(b)) * 180) / Math.PI, 90 + (Math.atan2(Math.sin(b), Math.sin(u) * Math.cos(b)) * 180) / Math.PI, roll, bend, hand);
}
/** Both hands together in front of the chest, on arms that are nearly straight: how far they are up. 0 is hanging down, and 90 is ahead. */
export const together = (up: number, long = 0.575, hand: Hand = { grip: 0.6 }): Arm =>
  hold([0.036, SIZE.shoulder[1] - long * Math.cos((up * Math.PI) / 180), long * Math.sin((up * Math.PI) / 180)], [0.8, 0.1, -0.4], hand, 'chest');

/** Hands on the hips. */
export const HIPS = two(hold([0.192, 0.045, 0.01], [1, 0.1, -0.5], { grip: 0.35 }, 'pelvis'));

export const leg = (lift: number, way = 0, bend = 0, point = 0, roll = 0): Leg => ({ lift, way, roll, bend, point });
export const foot = (x: number, z: number, heel = 0, out = 8, y = 0, knee: Vec = [Math.sin((out * Math.PI) / 180), 0, Math.cos((out * Math.PI) / 180)]): Leg => ({ on: [x, y, z], heel, out, knee });
export const ankle = (at: Vec, knee: Vec, point: number): Leg => ({ ankle: at, knee, point });

/** Arms that just hang there. */
export const HANG = arm(8, 80, 0, 14);
export const STAND: Pose = { at: [0, 0.933, 0], lean: 0, turn: 0, tip: 0, curl: 0, twist: 0, side: 0, nod: 0, look: 0, arms: two(HANG), legs: two(foot(0.1, 0.13)) };
export const pose = (more: Partial<Pose>, from: Pose = STAND): Pose => ({ ...from, ...more });

export const step = (it: Pose, long: number, hold = 0, how?: Step['how']): Step => ({ pose: it, long, hold, ...(how && { how }) });
/** There and back: how long it takes to go, to come back, and to wait at each end. */
export const swing = (from: Pose, to: Pose, go = 1.5, back = 1.1, there = 0.15, here = 0.25): Step[] => [step(from, go, here), step(to, back, there)];
/** From one end of a way to the other, slow at both ends. For hands and feet that go in curves. */
export function along(way: (share: number) => Pose, from: number, to: number, long: number, hold = 0, parts = 8): Step[] {
  // When a movement that starts and stops gently has got this far.
  const when = (u: number) => 0.5 - Math.sin(Math.asin(1 - 2 * u) / 3);
  return Array.from({ length: parts }, (_, i) => step(way(from + ((to - from) * i) / parts), (when((i + 1) / parts) - when(i / parts)) * long, i ? 0 : hold, 'even'));
}
/** The same there and back. */
export const curve = (way: (share: number) => Pose, go = 1.5, comes = 1.1, there = 0.15, here = 0.25): Step[] => [...along(way, 0, 1, go, here), ...along(way, 1, 0, comes, there)];
/** Somebody who holds still still breathes. */
export const still = (it: Pose, more: Partial<Pose> = {}): Step[] => [step(it, 1.7), step({ ...it, curl: it.curl + 1.6, nod: it.nod - 1.2, ...more }, 1.9)];

const RAD = Math.PI / 180;
/** From the middle of the pelvis up to the shoulders, and from the ankles all the way. */
export const SPINE = SIZE.waist + SIZE.belly + SIZE.shoulder[1];
export const LEGS = SIZE.shin + SIZE.thigh + SIZE.hip[1];
/** How high the shoulders are above straight arms whose hands lie flat. */
export const ARMS = SIZE.upper + SIZE.fore + 0.027;

/** Leans the body until the shoulders are as far from something as they should be. `far` says by how much they are too far. */
export function leaning(it: Pose | ((lean: number) => Pose), far: (y: number, z: number) => number, from = 60, to = 175): Pose {
  const at = typeof it === 'function' ? it : (lean: number) => ({ ...it, lean });
  const off = (lean: number) => {
    const { y, z } = pointOn(solve(at(lean)).chest, 0, SIZE.shoulder[1], 0);
    return far(y, z);
  };
  let [low, high] = [from, to];
  const start = Math.sign(off(low));
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (Math.sign(off(middle)) === start) low = middle;
    else high = middle;
  }
  return at((low + high) / 2);
}

type Lies = Pick<Pose, 'at' | 'lean' | 'legs'> & { /** Where the shoulders are: how high, and how far ahead. */ shoulder: [y: number, z: number] };

/** Face down and straight as a board, on the balls of the feet, with the shoulders at some height. The feet are at `z`, and stand on something `up` high. */
export function board(high: number, { up = 0, z = -0.72, wide = 0.08, heel = 66 } = {}): Lies {
  const [c, s] = [Math.cos(heel * RAD), Math.sin(heel * RAD)];
  const y0 = up + SIZE.ankle * c + SIZE.ball * s;
  const z0 = z + SIZE.ankle * s - SIZE.ball * c;
  const rise = Math.asin((high - y0) / (LEGS + SPINE));
  return {
    at: [0, y0 + LEGS * Math.sin(rise), z0 + LEGS * Math.cos(rise)],
    lean: 90 - rise / RAD,
    legs: two(foot(wide, z, heel, 0, up, [0, -1, 0])),
    shoulder: [high, z0 + (LEGS + SPINE) * Math.cos(rise)],
  };
}

/** On the knees, which stay where they are: how far the thighs are up from the floor, and how high the shoulders are. */
export function knees(up: number, high: number, { z = -0.42, wide = 0.088, point = 72 } = {}): Lies {
  const thigh = SIZE.thigh + SIZE.hip[1];
  const [y, ahead] = [0.05 + thigh * Math.sin(up * RAD), z + thigh * Math.cos(up * RAD)];
  const rise = Math.asin(Math.max(-1, Math.min(1, (high - y) / SPINE)));
  return { at: [0, y, ahead], lean: 90 - rise / RAD, legs: two(ankle([wide, 0.05, z - SIZE.shin], [0, -1, 0.2], point)), shoulder: [high, ahead + SPINE * Math.cos(rise)] };
}
/** The same, straight as a board from the knees up. */
export const kneeling = (high: number, { z = -0.42 } = {}): Lies => knees(Math.asin((high - 0.05) / (SIZE.thigh + SIZE.hip[1] + SPINE)) / RAD, high, { z });
/** And on hands and knees: the hips above the knees, and the shoulders above the hands. */
export const table = ({ z = -0.24, high = 0.55 } = {}): Lies => knees(90, high, { z });

/** Face up and straight, on the heels, which stay where they are, with the shoulders at some height. */
export function plankUp(high: number, { z = 0.62, wide = 0.09 } = {}): Lies {
  const ankleUp = 0.073;
  const rise = Math.asin((high - ankleUp) / (LEGS + SPINE));
  return {
    at: [0, ankleUp + LEGS * Math.sin(rise), z - LEGS * Math.cos(rise)],
    lean: rise / RAD - 90,
    legs: two(foot(wide, z + 0.053 + SIZE.heel + SIZE.ball, rise / RAD - 86, 6, 0, [0, 1, 0])),
    shoulder: [high, z - (LEGS + SPINE) * Math.cos(rise)],
  };
}

/** On the back, the head away from where the figure looked. The shoulders are at `z`, and the hips `up` from the floor. */
export function back(up = 0, z = -0.42): Pick<Pose, 'at' | 'lean' | 'nod'> {
  const rise = Math.asin(up / SPINE);
  return { at: [0, 0.1 + up, z + SPINE * Math.cos(rise)], lean: -90 - rise / RAD, nod: (rise / RAD) * 1.45 };
}

/** Arms that lie next to somebody who lies on the back with the shoulders at `z`, the palms on the floor. They stay there when the hips go up. */
export const beside = (z = -0.42): readonly [Arm, Arm] => two(flat([0.3, 0, z + 0.56], 0, [1, -0.3, -0.2]));

/** Sitting down: how deep, from 0 for standing to 1 with the thighs level. */
export function squat(deep: number, { wide = 0.13, lean = 42, out = 14, z = 0.1 } = {}): Pick<Pose, 'at' | 'lean' | 'nod' | 'legs' | 'curl'> {
  // The hips go back before they go down.
  return {
    at: [0, 0.93 - 0.45 * deep, z - 0.13 - 0.235 * Math.sin(Math.min(1, deep) * 1.45)],
    lean: lean * Math.sin(Math.min(1, deep) * 1.4),
    nod: -18 * deep,
    curl: 0,
    legs: two(foot(wide, z, 0, out)),
  };
}

/** Bent over at the hips with a flat back, the knees a little soft. */
export function hinge(lean: number, { wide = 0.11, z = 0.09 } = {}): Pick<Pose, 'at' | 'lean' | 'nod' | 'legs' | 'curl'> {
  const share = lean / 80;
  return { at: [0, 0.93 - 0.075 * share, z - 0.13 - 0.26 * share], lean, nod: -16 * share, curl: 0, legs: two(foot(wide, z, 0, 6)) };
}
