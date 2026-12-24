/**
 * The coach, on paper: a figure with joints, and where every part of it ends up when it stands, bends
 * or lies some way. `figure.ts` carves it out of wood, and `ink.ts` draws it with a pen.
 *
 * Metres and degrees. The floor is at 0. The figure looks towards +z, and +x is to its left.
 */
import { Quaternion, Vector3 } from 'three';
import type { Vec } from '../../casa/plan.ts';

/** How long everything is. */
export const SIZE = {
  shin: 0.4,
  thigh: 0.42,
  /** How high the ankle is, how far behind it the foot begins, how far ahead the ball of it is, and the toes after that. */
  ankle: 0.075,
  heel: 0.05,
  ball: 0.13,
  toes: 0.065,
  /** From the middle of the pelvis: to the side, and down. */
  hip: [0.092, 0.045],
  /** Up the back: from the middle of the pelvis to the first joint, to the second one, and to the neck. */
  waist: 0.085,
  belly: 0.12,
  chest: 0.3,
  /** From the second joint: to the side, and up. */
  shoulder: [0.182, 0.235],
  neck: 0.08,
  /** From the top of the neck to the middle of the head. */
  head: 0.105,
  upper: 0.285,
  fore: 0.25,
  /** From the wrist to the middle of the palm, and to the knuckles. */
  palm: 0.07,
  knuckles: 0.095,
  fingers: 0.085,
} as const;

/** What it is made of. */
export const PARTS = [
  'pelvis', 'belly', 'chest', 'neck', 'head',
  'upperL', 'foreL', 'handL', 'fingersL', 'upperR', 'foreR', 'handR', 'fingersR',
  'thighL', 'shinL', 'footL', 'toesL', 'thighR', 'shinR', 'footR', 'toesR',
] as const;
export type Part = (typeof PARTS)[number];

/** Something halfway between two ways to hold an arm or a leg that have nothing in common. */
interface Between<T> {
  from: T;
  to: T;
  share: number;
}

/**
 * An arm. Either it is free, and the angles say how, or its hand is somewhere, and the rest follows.
 * To the side is always away from the body, so the same numbers do for the left and the right.
 */
export type Arm = ({ palm?: number; wrist?: number; grip?: number } & (
  /** How far it is lifted, which way (0 ahead, 90 to the side, 180 behind), how far it is rolled outwards, and how far the elbow bends. */
  | { lift: number; way: number; roll: number; bend: number }
  /** Where the palm lies on something flat, where the fingers point (0 ahead, 90 to the side), and where the elbow does. */
  | { on: Vec; fingers: number; elbow: Vec }
  /** What the hand holds on to, and where the elbow points. Measured from a part of the body, if it says so. */
  | { hold: Vec; elbow: Vec; by?: Part }
)) | Between<Arm>;

/** A leg. The same as with arms: free, or with the foot somewhere. */
export type Leg =
  /** `point` is how far the foot is stretched. */
  | { lift: number; way: number; roll: number; bend: number; point: number }
  /** Where the ball of the foot stands, how far the heel is up (below 0 the toes are), how far it points outwards, and where the knee points. */
  | { on: Vec; heel: number; out: number; knee?: Vec }
  /** Where the ankle is, for feet that do not stand on anything. */
  | { ankle: Vec; knee: Vec; point: number }
  | Between<Leg>;

export interface Pose {
  /** The middle of the pelvis. */
  at: Vec;
  /** How the pelvis leans ahead, turns to its left and tips to its left. */
  lean: number;
  turn: number;
  tip: number;
  /** How the back rounds, twists to its left and bends to its left. */
  curl: number;
  twist: number;
  side: number;
  /** The head, measured from the chest: down, and to its left. */
  nod: number;
  look: number;
  /** The left one, and the right one. */
  arms: readonly [Arm, Arm];
  legs: readonly [Leg, Leg];
}

/** Where every part is: the joint it hangs on, and how it is turned. Arms and legs hang down when they are not. */
export interface Joint {
  at: Vector3;
  turn: Quaternion;
}
export type Body = Record<Part, Joint>;

const RAD = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const about = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, degrees * RAD);
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const vec = ([x, y, z]: Vec, s = 1) => new Vector3(x * s, y, z);

/** A point on a part, given in the part's own directions. */
export const pointOn = ({ at, turn }: Joint, x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(turn).add(at);

/** The turn that makes a part's own x, y and z point where they are told to. */
export function frame(x: Vector3, y: Vector3, z: Vector3): Quaternion {
  // The same as going through a matrix, without one.
  const q = new Quaternion();
  const trace = x.x + y.y + z.z;
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1);
    q.set((y.z - z.y) / s, (z.x - x.z) / s, (x.y - y.x) / s, s / 4);
  } else if (x.x > y.y && x.x > z.z) {
    const s = 2 * Math.sqrt(1 + x.x - y.y - z.z);
    q.set(s / 4, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s);
  } else if (y.y > z.z) {
    const s = 2 * Math.sqrt(1 + y.y - x.x - z.z);
    q.set((y.x + x.y) / s, s / 4, (z.y + y.z) / s, (z.x - x.z) / s);
  } else {
    const s = 2 * Math.sqrt(1 + z.z - x.x - y.y);
    q.set((z.x + x.z) / s, (z.y + y.z) / s, s / 4, (x.y - y.x) / s);
  }
  return q.normalize();
}

/** Lifts something that hangs down, towards `way`, and rolls it outwards. `s` is 1 on the left and -1 on the right. */
const swing = (lift: number, way: number, roll: number, s: number) => {
  const a = way * RAD;
  return about(new Vector3(-Math.cos(a), 0, Math.sin(a) * s), lift).multiply(about(Y, roll * s));
};

/**
 * Two bones from `from` to `to`, and how each of them is turned. The joint in between points towards
 * `pole`. `front` is 1 when that is the front of the bones, as with knees, and -1 with elbows.
 */
function reach(from: Vector3, to: Vector3, a: number, b: number, pole: Vector3, front: 1 | -1): [Quaternion, Quaternion] {
  const way = to.clone().sub(from);
  const far = clamp(way.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  way.normalize();
  const out = pole.clone().addScaledVector(way, -pole.dot(way));
  if (out.lengthSq() < 1e-9) out.copy(Math.abs(way.y) < 0.9 ? Y : Z).addScaledVector(way, -(Math.abs(way.y) < 0.9 ? way.y : way.z));
  out.normalize();
  const along = (a * a - b * b + far * far) / (2 * far);
  const aside = Math.sqrt(Math.max(0, a * a - along * along));
  const middle = way.clone().multiplyScalar(along).addScaledVector(out, aside);
  const last = way.clone().multiplyScalar(far).sub(middle).normalize();
  middle.normalize();
  // Both bones bend around the same hinge, which is square to the plane they lie in.
  const x = way.clone().negate().cross(out).multiplyScalar(front).normalize();
  return [middle, last].map((d) => {
    const y = d.negate();
    return frame(x, y, x.clone().cross(y));
  }) as [Quaternion, Quaternion];
}

/** Where the rest of a foot is when the ball of it stands at `on`: the ankle, and how the foot and its toes are turned. */
function stepped({ on, heel, out }: { on: Vec; heel: number; out: number }, s: number): { ankle: Vector3; foot: Quaternion; toes: Quaternion } {
  const yaw = about(Y, out * s);
  const foot = yaw.clone().multiply(about(X, heel));
  const { ankle, ball, heel: back } = SIZE;
  // Heels go up around the ball of the foot, and toes around the heel.
  const at = heel >= 0 ? new Vector3(0, ankle, -ball).applyAxisAngle(X, heel * RAD) : new Vector3(0, ankle, back).applyAxisAngle(X, heel * RAD).add(new Vector3(0, 0, -ball - back));
  return { ankle: at.applyQuaternion(yaw).add(vec(on, s)), foot, toes: heel > 0 ? yaw.clone().multiply(about(X, Math.max(0, heel - 78))) : foot.clone() };
}

type Four = [Quaternion, Quaternion, Quaternion, Quaternion];
const halfway = (a: Four, b: Four, t: number) => a.map((q, i) => q.clone().slerp(b[i]!, t)) as Four;

/** How the parts of an arm are turned: upper, lower, hand and fingers. */
function armOf(arm: Arm, shoulder: Vector3, body: Body, s: number): Four {
  if ('share' in arm) return halfway(armOf(arm.from, shoulder, body, s), armOf(arm.to, shoulder, body, s), arm.share);
  const { palm = 0, wrist = 0, grip = 0.25 } = arm;
  const curled = (hand: Quaternion) => hand.clone().multiply(about(Z, -s * grip * 100));
  if ('on' in arm) {
    // Flat on something: fingers ahead, and the palm down.
    const ahead = Z.clone().applyAxisAngle(Y, arm.fingers * s * RAD);
    const x = new Vector3(0, s, 0);
    const y = ahead.clone().negate();
    const goal = vec(arm.on, s).addScaledVector(ahead, -SIZE.palm);
    goal.y += 0.032;
    const hand = frame(x, y, x.clone().cross(y));
    return [...reach(shoulder, goal, SIZE.upper, SIZE.fore, vec(arm.elbow, s), -1), hand, curled(hand)];
  }
  let upper: Quaternion;
  let fore: Quaternion;
  if ('hold' in arm) {
    const by = arm.by && body[arm.by];
    const goal = by ? vec(arm.hold, s).applyQuaternion(by.turn).add(by.at) : vec(arm.hold, s);
    const pole = by ? vec(arm.elbow, s).applyQuaternion(by.turn) : vec(arm.elbow, s);
    [upper, fore] = reach(shoulder, goal, SIZE.upper, SIZE.fore + SIZE.palm, pole, -1);
  } else {
    upper = body.chest.turn.clone().multiply(swing(arm.lift, arm.way, arm.roll, s));
    fore = upper.clone().multiply(about(X, -arm.bend));
  }
  const hand = fore.clone().multiply(about(Y, palm * s)).multiply(about(Z, -wrist * s));
  return [upper, fore, hand, curled(hand)];
}

/** How the parts of a leg are turned: thigh, shin, foot and toes. */
function legOf(leg: Leg, hip: Vector3, body: Body, s: number): Four {
  if ('share' in leg) return halfway(legOf(leg.from, hip, body, s), legOf(leg.to, hip, body, s), leg.share);
  if ('on' in leg) {
    const { ankle, foot, toes } = stepped(leg, s);
    return [...reach(hip, ankle, SIZE.thigh, SIZE.shin, leg.knee ? vec(leg.knee, s) : Z.clone().applyAxisAngle(Y, leg.out * s * RAD), 1), foot, toes];
  }
  const [thigh, shin] = 'ankle' in leg
    ? reach(hip, vec(leg.ankle, s), SIZE.thigh, SIZE.shin, vec(leg.knee, s), 1)
    : ((up) => [up, up.clone().multiply(about(X, leg.bend))] as const)(body.pelvis.turn.clone().multiply(swing(leg.lift, leg.way, leg.roll, s)));
  const foot = shin.clone().multiply(about(X, leg.point));
  return [thigh, shin, foot, foot.clone()];
}

/** What hangs on what, and where. */
const SIDES = [['L', 1], ['R', -1]] as const;
const hang = (it: Body, part: Part, on: Part, turn: Quaternion, x: number, y: number, z = 0) => (it[part] = { at: pointOn(it[on], x, y, z), turn });
const arms = (it: Body, side: 'L' | 'R', s: number, [upper, fore, hand, fingers]: Four) => {
  hang(it, `upper${side}`, 'chest', upper, SIZE.shoulder[0] * s, SIZE.shoulder[1]);
  hang(it, `fore${side}`, `upper${side}`, fore, 0, -SIZE.upper);
  hang(it, `hand${side}`, `fore${side}`, hand, 0, -SIZE.fore);
  hang(it, `fingers${side}`, `hand${side}`, fingers, 0, -SIZE.knuckles);
};
const legs = (it: Body, side: 'L' | 'R', s: number, [thigh, shin, foot, toes]: Four) => {
  hang(it, `thigh${side}`, 'pelvis', thigh, SIZE.hip[0] * s, -SIZE.hip[1]);
  hang(it, `shin${side}`, `thigh${side}`, shin, 0, -SIZE.thigh);
  hang(it, `foot${side}`, `shin${side}`, foot, 0, -SIZE.shin);
  hang(it, `toes${side}`, `foot${side}`, toes, 0, -SIZE.ankle, SIZE.ball);
};
const back = (it: Body, belly: Quaternion, chest: Quaternion, neck: Quaternion, head: Quaternion) => {
  hang(it, 'belly', 'pelvis', belly, 0, SIZE.waist);
  hang(it, 'chest', 'belly', chest, 0, SIZE.belly);
  hang(it, 'neck', 'chest', neck, 0, SIZE.chest);
  hang(it, 'head', 'neck', head, 0, SIZE.neck);
};

/** Works out where everything is. */
export function solve(p: Pose): Body {
  const it = {} as Body;
  const pelvis = about(Y, p.turn).multiply(about(X, p.lean)).multiply(about(Z, -p.tip));
  it.pelvis = { at: vec(p.at), turn: pelvis };
  const half = about(Y, p.twist / 2).multiply(about(X, p.curl / 2)).multiply(about(Z, -p.side / 2));
  const bow = about(Y, p.look / 2).multiply(about(X, p.nod / 2));
  const belly = pelvis.clone().multiply(half);
  const chest = belly.clone().multiply(half);
  const neck = chest.clone().multiply(bow);
  back(it, belly, chest, neck, neck.clone().multiply(bow));
  SIDES.forEach(([side, s], k) => {
    arms(it, side, s, armOf(p.arms[k]!, pointOn(it.chest, SIZE.shoulder[0] * s, SIZE.shoulder[1], 0), it, s));
    legs(it, side, s, legOf(p.legs[k]!, pointOn(it.pelvis, SIZE.hip[0] * s, -SIZE.hip[1], 0), it, s));
  });
  return it;
}

/** Something between two bodies, however different they are. The bones keep their length. */
export function mix(a: Body, b: Body, t: number): Body {
  const it = {} as Body;
  const turn = (part: Part) => a[part].turn.clone().slerp(b[part].turn, t);
  it.pelvis = { at: a.pelvis.at.clone().lerp(b.pelvis.at, t), turn: turn('pelvis') };
  back(it, turn('belly'), turn('chest'), turn('neck'), turn('head'));
  for (const [side, s] of SIDES) {
    arms(it, side, s, [turn(`upper${side}`), turn(`fore${side}`), turn(`hand${side}`), turn(`fingers${side}`)]);
    legs(it, side, s, [turn(`thigh${side}`), turn(`shin${side}`), turn(`foot${side}`), turn(`toes${side}`)]);
  }
  return it;
}

/** The same body, turned around the middle of the mat and moved. */
export function moved(body: Body, turn: number, at: Vec = [0, 0, 0]): Body {
  const q = about(Y, turn);
  const by = vec(at);
  const it = {} as Body;
  for (const part of PARTS) it[part] = { at: body[part].at.clone().applyQuaternion(q).add(by), turn: q.clone().multiply(body[part].turn) };
  return it;
}

/* Poses --------------------------------------------------------------------------------------- */

const line = (a: Vec, b: Vec, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Vec;
const kind = (limb: Arm | Leg) => ('share' in limb ? 'between' : 'on' in limb ? 'on' : 'hold' in limb ? `hold ${limb.by ?? ''}` : 'ankle' in limb ? 'ankle' : 'free');
/** What nobody has said about a hand. */
const USUAL: Record<string, number> = { grip: 0.25, palm: 0, wrist: 0 };

function limb<T extends Arm | Leg>(a: T, b: T, t: number): T {
  if (kind(a) !== kind(b) || 'share' in a || ('knee' in a) !== ('knee' in b)) return { from: a, to: b, share: t } as unknown as T;
  const [p, q] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const it: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) {
    const [u, v] = [p[k] ?? USUAL[k], q[k] ?? USUAL[k]];
    it[k] = Array.isArray(u) ? line(u as Vec, v as Vec, t) : typeof u === 'number' ? u + ((v as number) - u) * t : u;
  }
  return it as T;
}

/** Something between two poses. Hands and feet that stand still in both of them stand still in between. */
export function blend(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const n = (k: 'lean' | 'turn' | 'tip' | 'curl' | 'twist' | 'side' | 'nod' | 'look') => a[k] + (b[k] - a[k]) * t;
  return {
    at: line(a.at, b.at, t),
    lean: n('lean'), turn: n('turn'), tip: n('tip'), curl: n('curl'), twist: n('twist'), side: n('side'), nod: n('nod'), look: n('look'),
    arms: [limb(a.arms[0], b.arms[0], t), limb(a.arms[1], b.arms[1], t)],
    legs: [limb(a.legs[0], b.legs[0], t), limb(a.legs[1], b.legs[1], t)],
  };
}

/** The same pose the other way round. */
export const mirrored = (p: Pose): Pose => ({
  ...p,
  at: [-p.at[0], p.at[1], p.at[2]],
  turn: -p.turn,
  tip: -p.tip,
  twist: -p.twist,
  side: -p.side,
  look: -p.look,
  arms: [p.arms[1], p.arms[0]],
  legs: [p.legs[1], p.legs[0]],
});

/* How thick it is ----------------------------------------------------------------------------- */

type Ball = readonly [x: number, y: number, z: number, r: number];
type Twice<T> = { [K in keyof T as `${K & string}L` | `${K & string}R`]: readonly Ball[] };
const both = <T extends Record<string, readonly Ball[]>>(it: T) => Object.fromEntries(Object.entries(it).flatMap(([k, v]) => [[`${k}L`, v], [`${k}R`, v]])) as Twice<T>;

/** Every part as a few balls with a skin around them. Good enough for a pen, a shadow, and to see that nothing goes through the floor. */
export const BULK: Record<Part, readonly Ball[]> = {
  pelvis: [[0.072, -0.03, 0, 0.082], [-0.072, -0.03, 0, 0.082], [0, 0.055, 0, 0.09]],
  belly: [[0, 0, 0, 0.09], [0, 0.1, 0, 0.094]],
  chest: [[0.115, 0.205, 0, 0.072], [-0.115, 0.205, 0, 0.072], [0, 0.05, 0.004, 0.105], [0, 0.17, 0.006, 0.108], [0, 0.265, 0, 0.055]],
  neck: [[0, -0.01, 0, 0.05], [0, 0.07, 0.004, 0.044]],
  head: [[0, 0.06, 0.012, 0.062], [0, 0.125, 0, 0.086]],
  ...both({
    upper: [[0, 0, 0, 0.054], [0, -0.285, 0, 0.037]],
    fore: [[0, 0, 0, 0.038], [0, -0.07, 0, 0.039], [0, -0.25, 0, 0.025]],
    hand: [[0, -0.012, 0, 0.024], [0, -0.09, 0.006, 0.026], [0, -0.09, -0.008, 0.026]],
    fingers: [[0, 0, 0.004, 0.022], [0, -0.065, 0, 0.016]],
    thigh: [[0, 0, 0, 0.076], [0, -0.12, 0.004, 0.076], [0, -0.42, 0, 0.049]],
    shin: [[0, 0, 0, 0.049], [0, -0.13, -0.012, 0.052], [0, -0.4, 0, 0.032]],
    foot: [[0, -0.035, -0.018, 0.034], [0, -0.012, 0.004, 0.032], [0, -0.05, 0.125, 0.025]],
    toes: [[0, 0.022, 0, 0.022], [0, 0.016, 0.05, 0.016]],
  }),
};

export const MUSCLES = ['chest', 'shoulders', 'triceps', 'back', 'rear', 'biceps', 'forearms', 'lower', 'core', 'sides', 'glutes', 'quads', 'hamstrings', 'calves'] as const;
export type Muscle = (typeof MUSCLES)[number];

/** Where the muscles are: a part, and two ends on it. Those on arms and legs, and to the side of the middle, are there twice. */
export const FLESH: Record<Muscle, readonly (readonly [part: string, from: Ball, to: Ball])[]> = {
  chest: [['chest', [0.115, 0.165, 0.052, 0.045], [0.04, 0.15, 0.076, 0.046]]],
  shoulders: [['upper', [0.012, 0.012, 0.004, 0.049], [0.01, -0.085, 0.006, 0.036]]],
  triceps: [['upper', [0.002, -0.07, -0.022, 0.034], [0, -0.21, -0.014, 0.028]]],
  back: [['chest', [0.088, 0.14, -0.056, 0.05], [0.05, -0.01, -0.055, 0.044]]],
  rear: [['chest', [0.105, 0.215, -0.045, 0.043], [0.04, 0.175, -0.072, 0.044]], ['upper', [0.004, 0.006, -0.02, 0.043], [0.004, -0.05, -0.018, 0.036]]],
  biceps: [['upper', [0, -0.1, 0.018, 0.034], [0, -0.225, 0.014, 0.028]]],
  forearms: [['fore', [0, -0.03, 0.006, 0.036], [0, -0.15, 0.004, 0.029]]],
  lower: [['belly', [0.032, 0.1, -0.062, 0.038], [0.034, -0.02, -0.06, 0.038]]],
  core: [['belly', [0.026, 0.13, 0.062, 0.038], [0.024, -0.03, 0.058, 0.036]], ['chest', [0.028, 0.035, 0.086, 0.032], [0.026, -0.03, 0.066, 0.036]], ['pelvis', [0.02, 0.075, 0.062, 0.034], [0.006, -0.02, 0.086, 0.022]]],
  sides: [['belly', [0.07, 0.11, 0.022, 0.034], [0.066, -0.01, 0.022, 0.034]]],
  glutes: [['pelvis', [0.066, 0.012, -0.045, 0.055], [0.07, -0.045, -0.042, 0.058]]],
  quads: [['thigh', [0, -0.08, 0.034, 0.054], [0, -0.33, 0.016, 0.042]]],
  hamstrings: [['thigh', [0, -0.12, -0.034, 0.05], [0, -0.33, -0.016, 0.038]]],
  calves: [['shin', [0, -0.055, -0.024, 0.042], [0, -0.21, -0.018, 0.032]]],
};
