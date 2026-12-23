/** How the coach moves: poses, one after the other, and how long it takes from each to the next. */
import { Vector3 } from 'three';
import type { Vec } from '../../casa/plan.ts';
import { blend, BULK, mirrored, PARTS, pointOn, solve, type Body, type Part, type Pose } from './body.ts';

export interface Step {
  pose: Pose;
  /** How many seconds it takes to get to the next one, and how many it waits before that. */
  long: number;
  hold?: number;
  /** Things that fly slow down on the way up, and get faster on the way down. What is part of a longer way does neither. */
  how?: 'throw' | 'fall' | 'even';
}

/** Things to hold, to lean on, and to stand next to. Places are measured the way the figure's are. */
export type Prop =
  /** Something to sit on or lean on, as high as a chair. `turn` in degrees. */
  | { kind: 'bench'; at: [x: number, z: number]; turn?: number }
  | { kind: 'table'; at: [x: number, z: number] }
  | { kind: 'door'; at: [x: number, z: number] }
  | { kind: 'wall'; z: number }
  /** In the left hand, in the right one, or in each. */
  | { kind: 'dumbbell'; in: 'L' | 'R' | 'each' }
  /** One that both hands hold: by its end, with the rest of it hanging along the chest, towards the elbows or beyond the hands, or by both ends. */
  | { kind: 'dumbbell'; in: 'both'; way: 'chest' | 'back' | 'on' | 'across' }
  /** From a hand to a place, a foot, or the other hand. */
  | { kind: 'towel'; from: Part; to: Part | Vec }
  /** On the floor, underneath something. */
  | { kind: 'cloth'; under: Part };

export interface Move {
  steps: readonly Step[];
  /** Every other time, the other way round. */
  alternate?: boolean;
  props?: readonly Prop[];
  /** Where it is best looked at from: 0 is the front, 90 its left side. */
  from: number;
  /** And how far from above, in degrees, when that is more than usual. */
  above?: number;
}

export const BENCH = { high: 0.44, long: 1.05, deep: 0.36 } as const;
export const TABLE = { high: 0.74, long: 1.4, deep: 0.8, thick: 0.04 } as const;
export const DOOR = { high: 2.02, wide: 0.78, thick: 0.045, knob: 1.02 } as const;

const EASE = {
  usual: (t: number) => t * t * (3 - 2 * t),
  throw: (t: number) => 1 - (1 - t) ** 2,
  fall: (t: number) => t * t,
  even: (t: number) => t,
};

export const palmOf = (body: Body, side: 'L' | 'R'): Vector3 => pointOn(body[`hand${side}`], 0, -0.075, 0);

/** Where the dumbbells are: the middle of each, and which way its bar goes. */
export function dumbbells(body: Body, prop: Extract<Prop, { kind: 'dumbbell' }>): { at: Vector3; way: Vector3 }[] {
  const along = (side: 'L' | 'R', x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(body[`hand${side}`].turn);
  if (prop.in !== 'both') return (prop.in === 'each' ? (['L', 'R'] as const) : [prop.in]).map((side) => ({ at: palmOf(body, side), way: along(side, 0, 0, 1) }));
  const [l, r] = [palmOf(body, 'L'), palmOf(body, 'R')];
  const middle = l.clone().add(r).multiplyScalar(0.5);
  if (prop.way === 'across') return [{ at: middle, way: l.sub(r).normalize() }];
  if (prop.way === 'chest') {
    const up = new Vector3(0, 1, 0).applyQuaternion(body.chest.turn);
    return [{ at: middle.addScaledVector(up, -0.05), way: up }];
  }
  const way = along('L', 0, -1, 0).add(along('R', 0, -1, 0)).normalize();
  return [{ at: middle.addScaledVector(way, prop.way === 'on' ? 0.09 : -0.075), way }];
}

/** How long it takes to do it once. */
export const lengthOf = ({ steps }: Move): number => steps.reduce((sum, s) => sum + s.long + (s.hold ?? 0), 0);

/** The pose it is in after some seconds. */
export function poseAt(move: Move, seconds: number): Pose {
  const { steps, alternate } = move;
  const long = lengthOf(move);
  if (steps.length === 1 || !long) return steps[0]!.pose;
  const times = Math.floor(seconds / long);
  let t = seconds - times * long;
  let pose = steps[0]!.pose;
  for (let i = 0; i < steps.length; i++) {
    const { pose: from, long: way, hold = 0, how = 'usual' } = steps[i]!;
    const to = steps[(i + 1) % steps.length]!.pose;
    if (t < hold) {
      pose = from;
      break;
    }
    t -= hold;
    if (t < way) {
      pose = blend(from, to, EASE[how](t / way));
      break;
    }
    t -= way;
    pose = to;
  }
  return alternate && times % 2 ? mirrored(pose) : pose;
}

export const bodyAt = (move: Move, seconds: number): Body => solve(poseAt(move, seconds));

export interface Extent {
  low: Vec;
  high: Vec;
}

/** How much room it takes to do it, things included. */
export function extentOf(move: Move): Extent {
  const low: Vec = [Infinity, 0, Infinity];
  const high: Vec = [-Infinity, -Infinity, -Infinity];
  const add = (at: Vector3 | Vec, r = 0) => {
    const p = Array.isArray(at) ? at : at.toArray();
    p.forEach((v, i) => {
      low[i] = Math.min(low[i]!, v - r);
      high[i] = Math.max(high[i]!, v + r);
    });
  };
  const long = lengthOf(move) * (move.alternate ? 2 : 1);
  for (let i = 0; i < 24; i++) {
    const body = bodyAt(move, (i / 24) * long);
    for (const part of PARTS) for (const [x, y, z, r] of BULK[part]) add(pointOn(body[part], x, y, z), r);
  }
  for (const p of move.props ?? []) {
    if (p.kind === 'bench') {
      const across = Math.abs((p.turn ?? 0) % 180) > 45;
      const [w, d] = across ? [BENCH.deep, BENCH.long] : [BENCH.long, BENCH.deep];
      add([p.at[0] - w / 2, 0, p.at[1] - d / 2]);
      add([p.at[0] + w / 2, BENCH.high, p.at[1] + d / 2]);
    } else if (p.kind === 'table') {
      add([p.at[0] - TABLE.long / 2, 0, p.at[1] - TABLE.deep / 2]);
      add([p.at[0] + TABLE.long / 2, TABLE.high, p.at[1] + TABLE.deep / 2]);
    } else if (p.kind === 'door') {
      add([p.at[0], 0, p.at[1]]);
      add([p.at[0], DOOR.high, p.at[1] + DOOR.wide]);
    } else if (p.kind === 'wall') add([0, 1.5, p.z]);
  }
  return { low, high };
}

const rooms = new WeakMap<Move, Extent>();
/** The same, worked out once. */
export function roomFor(move: Move): Extent {
  let it = rooms.get(move);
  if (!it) rooms.set(move, (it = extentOf(move)));
  return it;
}
