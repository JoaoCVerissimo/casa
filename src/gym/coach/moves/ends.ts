/** To warm up before it, and to calm down after it. */
import { SIZE, type Pose } from '../body.ts';
import { along, ankle, arm, back, beside, board, curve, flat, foot, hinge, hold, leaning, leg, type Moves, pose, squat, step, still, swing, table, two, wing, ARMS, HANG, HIPS, STAND } from './base.ts';

const lying = (more: Partial<Pose>): Pose => pose({ ...back(), legs: two(foot(0.13, 0.5, 0, 6, 0, [0.05, 1, 0.1])), arms: beside(), ...more });

export const WARM_UP: Moves = {
  march: (() => {
    const [fore, aft] = [arm(34, 8, 0, 84), arm(24, 172, 0, 70)];
    return { from: 48, alternate: true, steps: [step(pose({ arms: two(arm(6, 60, 0, 72)) }), 0.45, 0.02), step(pose({ at: [0.022, 0.933, 0], legs: [STAND.legs[0], leg(80, 0, 86, 12)], arms: [fore, aft] }), 0.45, 0.08)] };
  })(),
  'arm-circles': {
    from: 40,
    // All the way round, up in front and down behind.
    steps: Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const [ahead, up] = [Math.sin(a), -Math.cos(a)];
      // A circle that is wider to the side than a real wheel would be, the way shoulders like it.
      const side = 0.32 + 0.2 * Math.max(0, -ahead);
      const long = Math.hypot(ahead, up, side);
      return step(pose({ arms: two(hold([0.182 + (0.59 * side) / long, 0.235 + (0.59 * up) / long, (0.59 * ahead) / long], [1, -0.2, -0.6], { grip: 0.05 }, 'chest')) }), 0.2, 0, 'even');
    }),
  },
  'cat-cow': (() => {
    const on = table({ z: -0.24 });
    const hands = on.shoulder[1] + 0.05;
    const arms = two(flat([0.18, 0, hands], 0, [0.7, 0.2, -0.6]));
    // The arms stay straight, whatever the back does.
    const at = (y0: number, z: number, curl: number, nod: number) => leaning(pose({ ...on, arms, at: [0, y0, z], curl, nod }), (y, ahead) => Math.hypot(y - 0.032, ahead - hands + 0.07) - 0.528, 20, 110);
    return { from: 78, steps: swing(at(0.46, -0.24, -26, -30), at(0.497, -0.225, 54, 44), 1.9, 1.9, 0.3, 0.3) };
  })(),
  inchworm: (() => {
    // The feet stay, the legs are straight, and the hands walk out and back.
    const lie = board(ARMS, { z: -0.5, heel: 62 });
    const near = -0.33;
    const far = lie.shoulder[1] + 0.06;
    const palm = (share: number, up = 0) => flat([0.18, up, near + (far - near) * share], 0, [0.6, 0.3, -0.7]);
    const at = (l: number, r: number, up: readonly [number, number] = [0, 0]): Pose => {
      const share = (l + r) / 2;
      const heel = 62 * share ** 1.3;
      const [s, c] = [Math.sin((heel * Math.PI) / 180), Math.cos((heel * Math.PI) / 180)];
      const legs = two(foot(0.1, -0.5, heel, 0, 0, [0, 0, 1]));
      const tilt = ((2 + (lie.lean - 2) * share) * Math.PI) / 180;
      // The hips are at the end of the legs, and the middle of the pelvis a little further, wherever it leans to.
      const [y, z] = [0.075 * c + 0.13 * s + 0.812 * Math.cos(tilt), -0.5 - 0.13 * c + 0.075 * s + 0.812 * Math.sin(tilt)];
      const it = (lean: number) => pose({ at: [0, y + SIZE.hip[1] * Math.cos((lean * Math.PI) / 180), z + SIZE.hip[1] * Math.sin((lean * Math.PI) / 180)], lean, curl: 40 * (1 - share), nod: 8 - 16 * share, legs, arms: [palm(l, up[0]), palm(r, up[1])] });
      return leaning(it, (high, ahead) => Math.hypot(high - 0.032, ahead + 0.07 - (near + (far - near) * share)) - 0.5);
    };
    const stand = pose({ at: [0, 0.933, -0.62], legs: two(foot(0.1, -0.5, 0, 0, 0, [0, 0, 1])), arms: two(HANG) });
    // One hand after the other. The one that moves comes off the floor a little.
    const walk: [number, number][] = [[0, 0], [0.3, 0], [0.3, 0.55], [0.75, 0.55], [0.75, 1], [1, 1], [1, 0.72], [0.45, 0.72], [0.45, 0.25], [0, 0.25], [0, 0]];
    const steps = walk.slice(1).flatMap(([l, r], i) => {
      const [l0, r0] = walk[i]!;
      const up = (u: number, from: number, to: number) => (from === to ? 0 : 0.04 * Math.sin(Math.PI * u));
      return along((u) => at(l0 + (l - l0) * u, r0 + (r - r0) * u, [up(u, l0, l), up(u, r0, r)]), 0, 1, 0.4, i === 5 ? 0.6 : 0.03, 4);
    });
    return { from: 78, steps: [step(stand, 1.1, 0.25), ...steps, step(at(0, 0), 1, 0.1)] };
  })(),
  'good-morning': { from: 70, steps: swing(pose({ arms: HIPS }), pose({ ...hinge(68), arms: HIPS }), 1.6, 1.3, 0.15, 0.2) },
  'squat-and-reach': (() => {
    const low = pose({ ...squat(0.9), arms: two(arm(56, 0, 0, 6, { grip: 0.1 })) });
    return { from: 58, steps: swing(low, pose({ ...squat(0), arms: two(arm(172, 0, 0, 5, { grip: 0.1 })), nod: -8 }), 1.2, 1.3, 0.25, 0.15) };
  })(),
  'lunge-and-turn': (() => {
    const arms = two(hold([0.07, 0.17, 0.25], [1, -0.2, 0.1], { grip: 0.2 }, 'chest'));
    const low = (twist: number): Pose => pose({ at: [0, 0.56, 0.1], lean: 4, twist, look: twist * 0.3, legs: [foot(0.1, 0.5, 0, 4), foot(0.1, -0.3, 60, 0, 0, [0, -1, 0.6])], arms });
    const rest = pose({ arms });
    const carry = pose({ at: [0.01, 0.86, 0.06], arms, legs: [foot(0.1, 0.4, -8, 4, 0.09), foot(0.1, 0.02, 30)] });
    return { from: 62, alternate: true, steps: [step(rest, 0.5, 0.15), step(carry, 0.6), step(low(0), 0.7), step(low(42), 0.7, 0.25), step(low(0), 0.6), step(carry, 0.5)] };
  })(),
};

export const COOL_DOWN: Moves = {
  child: (() => {
    // Sitting on the heels, with the chest between the thighs.
    const z = 0.12;
    const it = pose({ at: [0, 0.2, z - 0.355], lean: 76, curl: 18, nod: 8, legs: two(ankle([0.08, 0.05, z - 0.4], [0.45, 0, 1], 84)), arms: two(flat([0.2, 0, z + 0.55], 0, [0.8, 0.2, -0.4])) });
    return { from: 68, steps: still(it) };
  })(),
  'chest-opener': { from: 60, steps: swing(pose({ arms: two(arm(20, 196, 0, 10, { grip: 0.3 })) }), pose({ curl: -10, nod: -8, arms: two(arm(38, 196, 0, 6, { grip: 0.3 })) }), 2.2, 2.2, 1.2, 0.4) },
  'forward-fold': { from: 76, steps: still(pose({ at: [0, 0.862, -0.06], lean: 104, curl: 44, nod: 14, legs: two(foot(0.1, 0.13)), arms: two(hold([0.14, 0.2, 0.16], [0.7, 0.2, 0.5], { grip: 0.1 })) }), { lean: 107 }) },
  'hip-stretch': (() => {
    const at = (z: number, y: number): Pose => pose({ at: [0, y, z], lean: -2, curl: -4, legs: [foot(0.1, 0.44, 0, 4), ankle([0.1, 0.05, -0.62], [0, -1, 0.35], 72)], arms: HIPS });
    return { from: 76, steps: swing(at(-0.08, 0.535), at(0.06, 0.475), 2.4, 2.4, 1.6, 0.3) };
  })(),
  'figure-four': (() => {
    // One ankle lies on the other thigh, and both hands hold on behind that one.
    const it = lying({ curl: 16, nod: 10, legs: [leg(104, 0, 84, 8), ankle([-0.08, 0.43, -0.09], [1, 0.1, -0.1], 12)], arms: [hold([0.15, 0.3, 0.075], [1, -0.4, 0], { grip: 0.6 }), hold([-0.03, 0.3, 0.09], [1, -0.4, 0], { grip: 0.6 })] });
    return { from: 40, steps: still(it) };
  })(),
  cobra: { from: 76, steps: still(pose({ at: [0, 0.1, -0.25], lean: 78, curl: -46, nod: -14, legs: two(leg(-11, 0, 0, 76)), arms: two(flat([0.21, 0, 0.2], 0, [0.3, 0.2, -1])) })) },
  'side-bend': (() => {
    const at = (side: number): Pose => pose({ at: [side * 0.0012, 0.93, 0], side, nod: 0, arms: [hold([0.165, 0.035, 0.02], [1, 0.1, -0.5], { grip: 0.35 }, 'pelvis'), wing(172, 0, 12, { grip: 0.05 })] });
    return { from: 8, steps: swing(at(4), at(30), 2.2, 2, 1.6, 0.3) };
  })(),
  'thigh-stretch': (() => {
    const it = pose({ at: [0.055, 0.93, 0], legs: [foot(0.075, 0.13, 0, 4), leg(-10, 0, 148, 34)], arms: [arm(72, 70, 0, 6, { grip: 0.05 }), hold([0.06, 0.865, -0.265], [0.4, 0.1, -1], { grip: 0.7 })] });
    return { from: 292, steps: still(it) };
  })(),
  'arm-across': (() => {
    const it = pose({ arms: [arm(86, -52, 0, 4, { grip: 0.1 }), hold([-0.03, 0.2, 0.3], [0.7, -1, 0.3], { grip: 0.5 }, 'chest')], twist: 0 });
    return { from: 20, steps: still(it) };
  })(),
  breathing: (() => {
    const at = (up: number): Pose => lying({ at: [0, 0.104 - up * 0.003, 0.02], curl: up, nod: 6 - up, arms: two(hold([0.075, 0.232 + up * -0.004, -0.14], [0.85, -0.46, 0], { grip: 0.08, palm: 60 })) });
    return { from: 74, steps: [step(at(0), 3.6, 0.3), step(at(-3), 4.6, 0.3)] };
  })(),
};
