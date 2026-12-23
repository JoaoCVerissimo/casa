/** The back, the rear of the shoulders and the front of the arms. */
import type { Vec } from '../../../casa/plan.ts';
import type { Pose } from '../body.ts';
import { DOOR, TABLE, type Move } from '../move.ts';
import { ankle, arm, back, board, curve, flat, foot, HELD, hinge, hold, knees, leg, LEGS, plankUp, pose, SPINE, STAND, step, swing, table, together, two, wing, type Moves } from './base.ts';

const bent = hinge(62);
const EACH = [{ kind: 'dumbbell', in: 'each' }] as const;

/** Hanging from the edge of a table, and pulled up to it. */
const underTable = (wide: number, elbow: Vec, palm: number): Move => {
  const at = (high: number): Pose => {
    const lie = plankUp(high);
    return pose({ ...lie, arms: two(hold([wide, TABLE.high - 0.025, -0.6], elbow, { palm, grip: 0.9 })), nod: 6 });
  };
  return { from: 80, props: [{ kind: 'table', at: [0, -0.595 + TABLE.deep / 2] }], steps: swing(at(0.16), at(0.575), 1.2, 1.6, 0.3, 0.2) };
};

/** Leaning away from a door, with a towel around both handles. The body stays straight and swings around the ankles, and the towel stays as long as it is. */
const atDoor = (...[out, near, elbow, palm]: [out: [number, Vec], near: [number, Vec], elbow: Vec, palm: number]): Move => {
  const at = ([away, hand]: [number, Vec]): Pose => {
    const [s, c] = [Math.sin((away * Math.PI) / 180), Math.cos((away * Math.PI) / 180)];
    return pose({ at: [0, 0.075 + LEGS * c, -LEGS * s], lean: -away, nod: 4, legs: two(foot(0.15, 0.13, 0, 10)), arms: two(hold(hand, elbow, { ...HELD, palm })) });
  };
  const end = (x: number): Vec => [x, DOOR.knob, 0.3];
  return { from: 74, props: [{ kind: 'door', at: [0, 0.23] }, { kind: 'towel', from: 'handL', to: end(0.04) }, { kind: 'towel', from: 'handR', to: end(-0.04) }], steps: swing(at(out), at(near), 1.2, 1.6, 0.3, 0.2) };
};

/** On the belly, with the chest a little off the floor. */
const prone = (arms: Pose['arms'], more: Partial<Pose> = {}): Pose => pose({ at: [0, 0.1, -0.1], lean: 90, curl: -14, nod: -4, legs: two(leg(-1, 90, 0, 72)), arms, ...more });

const lying = (arms: Pose['arms'], more: Partial<Pose> = {}): Pose => pose({ ...back(), legs: two(foot(0.13, 0.5, 0, 6, 0, [0.05, 1, 0.1])), arms, ...more });

/** Sitting on something as high as a chair. */
const seat = (more: Partial<Pose>): Pose => pose({ at: [0, 0.525, -0.06], legs: two(foot(0.13, 0.47)), ...more });

export const PULL: Moves = {
  'one-arm-row': (() => {
    const at = (work: Pose['arms'][0], twist: number): Pose => pose({
      at: [0, 0.8, -0.1], lean: 72, nod: -14, twist,
      legs: [foot(0.13, -0.34, 22, 6), foot(0.12, 0.13)],
      arms: [work, flat([0.17, 0.44, 0.57], 0, [0.6, 0.1, -0.8])],
    });
    return { from: 66, props: [{ kind: 'bench', at: [-0.2, 0.66] }, { kind: 'dumbbell', in: 'L' }], steps: swing(at(arm(72, 4, 0, 6, HELD), -3), at(arm(-14, 4, 0, 88, HELD), 5), 1.1, 1.5, 0.3, 0.15) };
  })(),
  'bent-over-row': { from: 72, props: EACH, steps: swing(pose({ ...bent, arms: two(arm(62, 6, 0, 8, HELD)) }), pose({ ...bent, arms: two(arm(-14, 8, 0, 88, HELD)) }), 1.1, 1.5, 0.3, 0.15) },
  'table-row': underTable(0.27, [0.75, -1, 0.35], -90),
  'towel-row': atDoor([38, [0.09, 1.045, -0.215]], [14, [0.14, 1.11, -0.2]], [0.35, -0.8, -0.5], 0),
  'lying-pull-down': { from: 40, above: 34, props: [{ kind: 'towel', from: 'handL', to: 'handR' }], steps: swing(prone(two(arm(150, 92, 90, 26, HELD))), prone(two(arm(42, 98, 90, 134, HELD)), { curl: -18 }), 1.3, 1.5, 0.35, 0.1) },
  'slide-out': (() => {
    const way = (share: number): Pose => {
      const lie = knees(90 - 72 * share, 0.555 - 0.235 * share);
      return pose({ ...lie, nod: -4, arms: two(flat([0.18, 0.012, 0.09 + 0.88 * share], 0, [0.5, 0.6, -0.4])) });
    };
    return { from: 76, props: [{ kind: 'cloth', under: 'handL' }, { kind: 'cloth', under: 'handR' }], steps: curve(way, 1.9, 1.5, 0.1, 0.2) };
  })(),
  pullover: { from: 76, props: [{ kind: 'dumbbell', in: 'both', way: 'back' }], steps: curve((share) => lying(two(together(88 + 76 * share))), 1.8, 1.4) },
  'plank-row': (() => {
    const lie = board(0.652, { wide: 0.2 });
    const [y, z] = [0.054, lie.shoulder[1]];
    const down = hold([0.2, y, z], [0.6, 0.2, -0.8], HELD);
    const up = hold([0.235, 0.37, z - 0.3], [0.25, 1, -0.5], HELD);
    const it = (l: Pose['arms'][0], r: Pose['arms'][0], more: Partial<Pose> = {}): Pose => pose({ ...lie, nod: -6, arms: [l, r], ...more });
    return { from: 56, alternate: true, props: EACH, steps: [step(it(down, down), 1, 0.2), step(it(up, down, { at: [-0.03, lie.at[1], lie.at[2]], twist: -4 }), 1.2, 0.25)] };
  })(),

  'reverse-fly': { from: 24, props: EACH, steps: swing(pose({ ...hinge(66), arms: two(arm(64, 2, 0, 14, HELD)) }), pose({ ...hinge(66), arms: two(arm(84, 86, 0, 18, HELD)) }), 1.1, 1.6, 0.25, 0.15) },
  'snow-angel': { from: 40, above: 34, steps: curve((share) => prone(two(wing(162 - 146 * share, 3 + 17 * share, 5, { palm: 90, grip: 0.05 })), { curl: -14 - 3 * share }), 1.9, 1.9, 0.2, 0.2) },
  'y-raise': { from: 48, steps: swing(pose({ ...hinge(64), arms: two(arm(58, 0, 0, 6, { grip: 0.1 })) }), pose({ ...hinge(64), arms: two(arm(144, 84, 0, 4, { grip: 0.1 })) }), 1.2, 1.6, 0.4, 0.15) },
  'elbow-drive': (() => {
    // The elbows stay on the floor, and the shoulders come off it.
    const at = (up: number, elbow: number): Pose => {
      const lean = -90 + up;
      const s = (up * Math.PI) / 180;
      const z = 0.02 + elbow;
      return lying(two(hold([0.385, 0.36, z - SPINE * Math.cos(s) + 0.19 - elbow], [0.4, -1, 0.3], { grip: 0.9 })), { at: [0, 0.1, z], lean, nod: up });
    };
    return { from: 62, steps: swing(at(0, 0), at(9, 0.026), 0.9, 1.2, 0.5, 0.15) };
  })(),

  curl: { from: 38, props: EACH, steps: swing(pose({ arms: two(arm(9, 70, 0, 8, { ...HELD, palm: 82 })) }), pose({ arms: two(arm(15, 40, 0, 134, { ...HELD, palm: 82 })) }), 1.1, 1.6, 0.2, 0.15) },
  'hammer-curl': { from: 46, props: EACH, steps: swing(pose({ arms: two(arm(9, 70, 0, 8, HELD)) }), pose({ arms: two(arm(15, 40, 0, 128, HELD)) }), 1.1, 1.6, 0.2, 0.15) },
  'concentration-curl': (() => {
    const at = (bend: number): Pose => seat({ lean: 40, twist: -8, nod: 14, look: 12, legs: two(foot(0.34, 0.36, 0, 28)), arms: [arm(36, 4, 0, bend, { ...HELD, palm: 82 }), hold([0.28, 0.585, 0.2], [0.8, 0.5, -0.6], { grip: 0.2 })] });
    return { from: 24, props: [{ kind: 'bench', at: [0, -0.1] }, { kind: 'dumbbell', in: 'L' }], steps: swing(at(12), at(132), 1.1, 1.6, 0.25, 0.15) };
  })(),
  'door-curl': atDoor([34, [0.085, 1.075, -0.14]], [11, [0.12, 1.36, 0.005]], [0.15, -1, 0.35], 82),
  'towel-curl': (() => {
    const at = (hand: number, foot1: number): Pose => seat({
      lean: 6, nod: 8,
      legs: [ankle([0.1, foot1, 0.4], [0.05, 1, 0.5], 8), foot(0.14, 0.45)],
      arms: two(hold([0.12, hand, 0.27], [0.2, -1, -0.5], { ...HELD, palm: 40 })),
    });
    return {
      from: 62,
      props: [{ kind: 'bench', at: [0, -0.1] }, { kind: 'towel', from: 'handL', to: 'footL' }, { kind: 'towel', from: 'handR', to: 'footL' }],
      steps: swing(at(0.72, 0.17), at(0.98, 0.42), 1.8, 1.8, 0.2, 0.2),
    };
  })(),

  superman: { from: 74, steps: swing(prone(two(arm(168, 100, 0, 6, { grip: 0.05 })), { curl: -3, nod: -2, legs: two(leg(2, 90, 0, 72)) }), prone(two(arm(172, 60, 0, 4, { grip: 0.05 })), { curl: -26, nod: -2, legs: two(leg(-13, 0, 6, 72)) }), 1.1, 1.3, 0.8, 0.2) },
  'bird-dog': (() => {
    const on = table({ z: -0.2 });
    const palm = flat([0.18, 0, on.shoulder[1] + 0.06], 0, [0.6, 0.2, -0.8]);
    const rest: Pose = pose({ ...on, arms: two(palm), nod: -4 });
    const [near, far] = [ankle([0.092, 0.05, -0.645], [0, -1, 0.2], 72), leg(-6, 90, 3, 40)];
    return { from: 76, alternate: true, steps: [step(rest, 1.2, 0.2), step({ ...rest, arms: [palm, arm(170, 20, 0, 3, { grip: 0.05 })], legs: [far, near] }, 1.2, 0.9)] };
  })(),
  'suitcase-march': {
    from: 40,
    alternate: true,
    props: EACH,
    steps: [step(pose({ arms: two(arm(9, 85, 0, 6, HELD)) }), 0.7, 0.1), step(pose({ at: [0.025, 0.933, 0], arms: two(arm(9, 85, 0, 6, HELD)), legs: [STAND.legs[0], leg(78, 0, 84, 14)] }), 0.7, 0.25)],
  },
};
