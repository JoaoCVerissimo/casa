/** The middle of the body, and the ones that use all of it. */
import { SIZE, type Arm, type Leg, type Pose } from '../body.ts';
import { along, ankle, arm, ARMS, back, beside, board, curve, flat, foot, HELD, hold, kneeling, leaning, leg, pose, SPINE, step, still, swing, together, two, wing, type Moves } from './base.ts';

const RAD = Math.PI / 180;

/** Lying on the lower arms, the hands on their edges. */
const onElbows = (lie: ReturnType<typeof board>): Pose => pose({ ...lie, nod: -4, arms: two(hold([0.17, 0.04, lie.shoulder[1] + 0.32], [0.05, -1, -0.4], { grip: 0.15 })) });

/** On the left side, the elbow under the shoulder. `up` is how steep the body lies, and `high` where the pelvis is. */
const onSide = (up: number, high: number, legs: Pose['legs']): Pose => {
  const [s, c] = [Math.sin(up * RAD), Math.cos(up * RAD)];
  const elbow = SPINE * c + SIZE.shoulder[0] * s - 0.12;
  return pose({ at: [-0.12, high, 0], tip: 90 - up, look: 0, legs, arms: [hold([elbow, 0.04, 0.32], [0, -1, -0.3], { grip: 0.15 }), arm(90 + up, 90, 0, 3, { grip: 0.05 })] });
};

const lying = (more: Partial<Pose>): Pose => pose({ ...back(), legs: two(foot(0.13, 0.5, 0, 6, 0, [0.05, 1, 0.1])), arms: beside(), ...more });
/** Fingertips next to the ears. */
const EARS = two(hold([0.138, 0.1, -0.02], [1, 0.1, 0.25], { grip: 0.1 }, 'head'));

const hands = (z: number): readonly [Arm, Arm] => two(flat([0.21, 0, z], 0, [0.7, 0.25, -0.75]));

/** Leaning on straight arms, with one knee or the other on its way to the chest. */
const climbing = (l: number, r: number): Pose => {
  const lie = board(ARMS);
  const heel = 66;
  const [s, c] = [Math.sin(heel * RAD), Math.cos(heel * RAD)];
  // Where the ankle is when the foot stands on its toes, and where it is with the knee under the chest.
  const [y, z] = [SIZE.ankle * c + SIZE.ball * s, -0.72 - SIZE.ball * c + SIZE.ankle * s];
  const to = lie.at[2] + 0.02;
  const way = (share: number): Leg => share <= 0 ? foot(0.08, -0.72, heel, 0, 0, [0, -0.35, 1]) : ankle([0.08, y + 0.03 * share + 0.1 * Math.sin(Math.PI * share), z + (to - z) * share], [0.12 * share, -0.35 + 0.6 * share, 1], heel - lie.lean + (22 - heel + lie.lean) * share);
  const it = pose({ ...lie, at: [0, lie.at[1] + 0.06 * Math.min(1, l + r), lie.at[2] - 0.03 * Math.min(1, l + r)], nod: -8, arms: hands(lie.shoulder[1] + 0.06), legs: [way(l), way(r)] });
  return leaning(it, (high) => high - ARMS, 60, 120);
};

export const CORE: Moves = {
  plank: { from: 74, steps: still(onElbows(board(0.325))) },
  'knee-plank': { from: 74, steps: still(onElbows(kneeling(0.325))) },
  'side-plank': { from: 12, steps: still(onSide(16.4, 0.3775, [leg(0, 0, 0, 4), leg(6.2, -78, 0, 4)])) },
  'knee-side-plank': { from: 12, steps: still(onSide(23.4, 0.319, [leg(0, 0, 90, 60), leg(9, -90, 90, 60)])) },
  'dead-bug': (() => {
    const [up, bent] = [arm(90, 0, 0, 3, { grip: 0.05 }), leg(90, 0, 90, 10)];
    return {
      from: 72,
      alternate: true,
      steps: [step(lying({ arms: two(up), legs: two(bent) }), 1.5, 0.2), step(lying({ arms: [arm(166, 10, 0, 3, { grip: 0.05 }), up], legs: [bent, leg(9, 0, 6, 20)] }), 1.4, 0.4)],
    };
  })(),
  bicycle: (() => {
    const at = (twist: number, l: Leg, r: Leg): Pose => lying({ curl: 40, twist, nod: 6, arms: EARS, legs: [l, r] });
    const [near, far] = [leg(104, 0, 112, 30), leg(24, 0, 8, 34)];
    return { from: 62, steps: [step(at(34, near, far), 0.95, 0.15), step(at(-34, far, near), 0.95, 0.15)] };
  })(),
  'leg-lowers': { from: 76, steps: swing(lying({ legs: two(leg(86, 0, 6, 24)) }), lying({ legs: two(leg(14, 0, 6, 30)) }), 2, 1.2, 0.1, 0.15) },
  'hollow-hold': { from: 76, steps: still(lying({ curl: 34, nod: 4, arms: two(arm(163, 20, 0, 3, { grip: 0.05 })), legs: two(leg(20, 0, 3, 40)) })) },
  crunch: { from: 74, steps: swing(lying({ arms: EARS, nod: 4 }), lying({ arms: EARS, curl: 46, nod: 6 }), 0.9, 1.4, 0.35, 0.15) },
  'russian-twist': (() => {
    const at = (twist: number): Pose => pose({ at: [0, 0.108, -0.12], lean: -38, curl: 14, nod: 10, twist, look: twist * 0.2, legs: two(foot(0.1, 0.62, -14, 5, 0, [0.05, 1, 0.1])), arms: two(together(66, 0.46)) });
    return { from: 34, props: [{ kind: 'dumbbell', in: 'both', way: 'across' }], steps: [step(at(46), 1, 0.12), step(at(-46), 1, 0.12)] };
  })(),
  'mountain-climbers': { from: 74, steps: [...along((share) => climbing(1 - share, share), 0, 1, 0.36, 0.03), ...along((share) => climbing(share, 1 - share), 0, 1, 0.36, 0.03)] },
  'slow-climbers': { from: 74, alternate: true, steps: curve((share) => climbing(0, share), 0.9, 0.9, 0.35, 0.15) },
  burpee: (() => {
    const lie = board(ARMS, { z: -0.78 });
    const down = hands(lie.shoulder[1] + 0.06);
    const crouch: Pose = pose({ at: [0, 0.45, 0], lean: 70, nod: -18, legs: two(foot(0.17, 0.18, 26, 12)), arms: down });
    const long: Pose = pose({ ...lie, nod: -8, arms: down });
    // The feet leave the floor on the way to there and back.
    const fly: Pose = pose({ at: [0, 0.51, 0.03], lean: 82, nod: -12, legs: two(foot(0.12, -0.3, 48, 6, 0.09, [0, -0.2, 1])), arms: down });
    const up = (y: number, heel: number, lift: number): Pose => pose({ at: [0, 0.933 + y, 0.1], lean: Math.max(0, -y * 90), legs: two(foot(0.13, 0.2, heel, 8, Math.max(0, y - 0.075))), arms: two(arm(lift, 20, 0, 6, { grip: 0.05 })) });
    return {
      from: 62,
      steps: [
        step(up(0, 0, 8), 0.6, 0.15), step(crouch, 0.17, 0.08, 'fall'), step(fly, 0.17, 0, 'throw'), step(long, 0.17, 0.16, 'fall'), step(fly, 0.17, 0, 'throw'), step(crouch, 0.24, 0.08, 'fall'),
        step(up(-0.2, 10, 64), 0.2, 0, 'even'), step(up(0.04, 32, 140), 0.2, 0, 'throw'), step(up(0.2, 46, 168), 0.22, 0, 'fall'), step(up(0.04, 32, 140), 0.45, 0, 'throw'),
      ],
    };
  })(),
  'jumping-jacks': (() => {
    const at = (share: number): Pose => {
      const y = 0.055 * Math.sin(Math.PI * ((share * 2) % 1 || 0));
      return pose({ at: [0, 0.955 - 0.075 * share ** 2 + y, 0.02], legs: two(foot(0.08 + 0.33 * share, 0.12, 24, 10 + 8 * share, y * 0.8)), arms: two(wing(12 + 152 * share, 0, 12 - 6 * share, { grip: 0.1 }, 40 * share)) });
    };
    const way = (from: number, to: number): Pose[] => Array.from({ length: 6 }, (_, i) => at(from + ((to - from) * i) / 6));
    return { from: 10, steps: [...way(0, 1), ...way(1, 0)].map((it) => step(it, 0.075, 0, 'even')) };
  })(),
  'step-jacks': (() => {
    const wide = pose({ at: [-0.06, 0.888, 0], legs: [foot(0.355, 0.13, 10, 14), foot(0.1, 0.13)], arms: two(wing(158, 0, 8, { grip: 0.1 })) });
    return { from: 10, alternate: true, steps: swing(pose({ arms: two(wing(10, 0, 12, { grip: 0.1 })) }), wide, 0.6, 0.6, 0.06, 0.06) };
  })(),
  'high-knees': (() => {
    const [fore, aft] = [arm(34, 8, 0, 92, HELD), arm(26, 172, 0, 82, HELD)];
    const air = (l: Leg, r: Leg, arms: Pose['arms']): Pose => pose({ at: [0, 0.985, 0], lean: 3, legs: [l, r], arms });
    const [knee, down] = [leg(88, 0, 96, 16), foot(0.09, 0.11, 34, 4)];
    return { from: 52, steps: [step(air(knee, down, [aft, fore]), 0.3, 0.02), step(air(down, knee, [fore, aft]), 0.3, 0.02)] };
  })(),
};
