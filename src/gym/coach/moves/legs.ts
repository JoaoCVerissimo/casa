/** Legs and hips. */
import type { Vec } from '../../../casa/plan.ts';
import { blend, type Arm, type Leg, type Pose } from '../body.ts';
import { BENCH } from '../move.ts';
import { arm, back, beside, curve, foot, HELD, hinge, HIPS, hold, leg, pose, SPINE, squat, step, swing, together, two, type Moves } from './base.ts';

const EACH = [{ kind: 'dumbbell', in: 'each' }] as const;
/** Weights at the sides, the backs of the hands ahead or outwards. */
const CARRY = two(arm(9, 85, 0, 6, HELD));
const AHEAD = two(arm(124, -4, 0, 10, { grip: 0.1 }));

/** On the back with bent knees, the hips off the floor: from the shoulders to the knees it is one line. The feet stay where they are. */
const FEET = 0.52;
const bridge = (up: number, legs: Pose['legs'] = two(foot(0.12, FEET, 0, 6, 0, [0.05, 1, 0.1]))): Pose => pose({ ...back(up), legs, arms: beside() });

/** One foot ahead, the other behind, and the hips in between. */
const lunge = (hips: Vec, front: Leg, rear: Leg, lean: number, arms: Pose['arms'] = HIPS): Pose => pose({ at: hips, lean, nod: -lean * 0.4, legs: [front, rear], arms });
const REAR = (z: number, heel = 60): Leg => foot(0.1, z, heel, 0, 0, [0, -1, 0.6]);

/** A foot that is carried from one place to another. */
const carried = (from: number, to: number, heel: number, lift = 0.07) => (share: number): Leg =>
  foot(0.1, from + (to - from) * share, heel * share, 6 * (1 - share), lift * Math.sin(Math.PI * share), [0, -share * 0.6, 1]);

const split = (() => {
  const [front, rear] = [foot(0.1, 0.4, 0, 4), REAR(-0.38)];
  return (arms: Pose['arms']) => swing(lunge([0, 0.872, 0.02], front, rear, 2, arms), lunge([0, 0.505, -0.02], front, rear, 8, arms), 1.5, 1.1, 0.15, 0.2);
})();

/** Standing with the weights in front of the thighs, and bent over with a flat back. The arms just hang. */
const lift = (lean: number, palm: number): Pose => pose({ ...hinge(lean), arms: two(arm(Math.max(9, lean * 0.96), lean ? 0 : 12, 0, 5, { ...HELD, palm })) });

const inAir = (y: number, more: Partial<Pose> = {}): Pose => pose({ at: [0, 0.933 + y, 0], legs: two(foot(0.11, 0.08, 46, 6, y - 0.075)), arms: two(arm(24, 160, 0, 10)), ...more });

export const LEGS_AND_HIPS: Moves = {
  squat: { from: 58, steps: swing(pose({ ...squat(0) }), pose({ ...squat(1), arms: AHEAD }), 1.5, 1.1, 0.15, 0.25) },
  'goblet-squat': (() => {
    const near = two(hold([0.05, 0.12, 0.235], [0.45, -1, 0.1], { grip: 0.4 }, 'chest'));
    return { from: 52, props: [{ kind: 'dumbbell', in: 'both', way: 'chest' }], steps: swing(pose({ ...squat(0, { wide: 0.16, out: 18 }), arms: near }), pose({ ...squat(1.05, { wide: 0.16, lean: 32, out: 18 }), arms: near }), 1.5, 1.1, 0.2, 0.25) };
  })(),
  'sit-to-stand': (() => {
    const crossed: readonly [Arm, Arm] = [hold([-0.1, 0.19, 0.13], [0.7, -1, 0.5], { grip: 0.1 }, 'chest'), hold([-0.1, 0.15, 0.15], [0.7, -1, 0.5], { grip: 0.1 }, 'chest')];
    const legs = two(foot(0.12, 0.3, 0, 8));
    const [sat, off, up] = [pose({ at: [0, 0.525, -0.16], lean: 2, legs, arms: crossed }), pose({ at: [0, 0.58, -0.06], lean: 38, nod: -20, legs, arms: crossed }), pose({ at: [0, 0.933, 0.17], legs, arms: crossed })];
    return { from: 66, props: [{ kind: 'bench', at: [0, -0.2] }], steps: [step(sat, 0.7, 0.3, 'fall'), step(off, 0.9, 0, 'throw'), step(up, 1, 0.3, 'fall'), step(off, 0.9, 0, 'throw')] };
  })(),
  'split-squat': { from: 74, steps: split(HIPS) },
  'loaded-split-squat': { from: 74, props: EACH, steps: split(CARRY) },
  'bench-split-squat': (() => {
    const [front, rear] = [foot(0.1, 0.34, 0, 4), foot(0.1, -0.64, 62, 0, BENCH.high, [0, -1, 0.5])];
    return { from: 74, props: [{ kind: 'bench', at: [0, -0.72] }], steps: swing(lunge([0, 0.845, 0], front, rear, 8), lunge([0, 0.55, -0.06], front, rear, 20), 1.6, 1.1, 0.15, 0.2) };
  })(),
  'reverse-lunge': (() => {
    const back1 = carried(0.13, -0.68, 60);
    const way = (share: number): Pose => pose({ at: [0.02 * Math.sin(Math.PI * share), 0.933 - 0.43 * share, -0.3 * share], lean: 8 * share, legs: [foot(0.1, 0.13, 0, 6), back1(share)], arms: HIPS });
    return { from: 74, alternate: true, steps: curve(way, 1.3, 1.1, 0.1, 0.2) };
  })(),
  'wall-sit': (() => {
    const it = pose({ at: [0, 0.505, -0.2], legs: two(foot(0.13, 0.355, 0, 4)), arms: two(hold([0.155, 0.555, 0.09], [0.6, -0.4, -0.8], { grip: 0.05 })) });
    return { from: 66, props: [{ kind: 'wall', z: -0.305 }], steps: [step(it, 1.7), step({ ...it, nod: 2, at: [0, 0.503, -0.2] }, 1.9)] };
  })(),
  'step-up': (() => {
    const { high } = BENCH;
    const on = foot(0.1, 0.5, 0, 4, high);
    const way = (share: number): Pose => {
      const up = Math.min(1, share * 1.12);
      return pose({ at: [0.03 * Math.sin(Math.PI * share), 0.885 + 0.488 * up, 0.13 + 0.24 * Math.sin((up * Math.PI) / 2)], lean: 20 * Math.sin(Math.PI * Math.min(1, 0.2 + share * 0.8)), legs: [on, foot(0.1, 0.06 + 0.44 * share, 26 * (1 - share) * Math.min(1, share * 6), 4, (high + 0.05 * Math.sin(Math.PI * share)) * share)], arms: CARRY });
    };
    return { from: 72, props: [{ kind: 'bench', at: [0, 0.5] }], steps: curve(way, 1.2, 1.5, 0.3, 0.2) };
  })(),
  'jump-squat': {
    from: 60,
    steps: [step(pose({ ...squat(0.85), arms: two(arm(40, 176, 0, 14)) }), 0.28, 0.18), step(inAir(-0.01, { at: [0, 0.985, 0], legs: two(foot(0.12, 0.1, 34, 8)) }), 0.24, 0, 'throw'), step(inAir(0.24), 0.25, 0, 'fall'), step(inAir(-0.01, { at: [0, 0.965, -0.01], legs: two(foot(0.12, 0.1, 24, 8)) }), 0.5, 0, 'throw')],
  },
  'jumping-lunge': (() => {
    const down = (arms: Pose['arms']) => lunge([0, 0.6, 0], foot(0.1, 0.36, 0, 4), REAR(-0.38), 10, arms);
    const [left, right] = [arm(38, 6, 0, 80), arm(30, 172, 0, 60)];
    const low = down([right, left]);
    const other: Pose = { ...low, arms: [low.arms[1], low.arms[0]], legs: [low.legs[1], low.legs[0]] };
    const air = inAir(0.2, { arms: two(arm(14, 40, 0, 74)) });
    return { from: 74, steps: [step(low, 0.34, 0.12, 'throw'), step(air, 0.34, 0, 'fall'), step(other, 0.34, 0.12, 'throw'), step(air, 0.34, 0, 'fall')] };
  })(),
  'romanian-deadlift': { from: 70, props: EACH, steps: swing(lift(0, -84), lift(74, -84), 1.8, 1.2, 0.15, 0.25) },
  'one-leg-deadlift': (() => {
    const at = (lean: number, y: number, z: number): Pose => pose({ at: [0.05, y, z], lean, nod: -lean * 0.2, legs: [foot(0.075, 0.13, 0, 4), lean ? leg(-2, 0, 8, 30) : leg(10, 0, 66, 0)], arms: two(arm(Math.max(9, lean), lean ? 0 : 60, 0, 5, { palm: -30 })) });
    return { from: 74, steps: swing(at(0, 0.928, 0.01), at(76, 0.86, -0.1), 1.8, 1.3, 0.2, 0.25) };
  })(),
  bridge: { from: 76, steps: swing(bridge(0), bridge(0.175), 0.9, 1.4, 0.6, 0.15) },
  'one-leg-bridge': { from: 76, steps: swing(bridge(0, [foot(0.12, FEET, 0, 6, 0, [0.05, 1, 0.1]), leg(38, 0, 0, 20)]), bridge(0.175, [foot(0.12, FEET, 0, 6, 0, [0.05, 1, 0.1]), leg(3, 0, 0, 20)]), 0.9, 1.4, 0.5, 0.15) },
  'hip-thrust': (() => {
    // The shoulder blades stay on the edge, and the rest turns around them.
    const at = (y: number): Pose => {
      const rise = Math.asin((0.55 - y) / SPINE);
      return pose({ at: [0, y, -0.42 + SPINE * Math.cos(rise)], lean: -90 + (rise * 180) / Math.PI, nod: 24, legs: two(foot(0.13, 0.52, 0, 8, 0, [0.05, 1, 0.1])), arms: two(hold([0.13, 0.045, 0.125], [1, 0.2, -0.6], { grip: 0.1 }, 'pelvis')) });
    };
    return { from: 74, props: [{ kind: 'bench', at: [0, -0.55] }], steps: swing(at(0.24), at(0.515), 0.9, 1.4, 0.5, 0.15) };
  })(),
  'hamstring-walkout': (() => {
    const at = (l: number, r: number): Pose => {
      const far = (l + r) / 2 - 0.55;
      const heel = (z: number): Leg => foot(0.11, z, -22, 4, 0, [0.03, 1, 0.1]);
      return bridge(0.165 - far * 0.18, [heel(l), heel(r)]);
    };
    const stops: [number, number][] = [[0.55, 0.55], [0.72, 0.55], [0.72, 0.89], [0.98, 0.89], [0.98, 0.98], [0.98, 0.72], [0.62, 0.72]];
    return { from: 76, steps: stops.map(([l, r]) => step(at(l, r), 0.5, 0.12)) };
  })(),
  swing: (() => {
    // The hips do it, and the arms only follow.
    const [low, high] = [pose({ ...hinge(62, { wide: 0.17 }) }), pose({ ...squat(0, { wide: 0.17 }) })];
    const way = (share: number): Pose => ({ ...blend(low, high, share), arms: two(together(30 + 54 * share)) });
    return { from: 70, props: [{ kind: 'dumbbell', in: 'both', way: 'on' }], steps: curve(way, 0.62, 0.72, 0.03, 0.02) };
  })(),
  'calf-raise': { from: 76, steps: swing(pose({ arms: HIPS }), pose({ at: [0, 0.996, 0.073], legs: two(foot(0.1, 0.13, 38)), arms: HIPS }), 0.8, 1.4, 0.5, 0.15) },
  skipping: (() => {
    const arms = two(arm(24, 70, 58, 62, { ...HELD, palm: 20 }));
    const at = (y: number, heel: number, soft: number): Pose => pose({ at: [0, 0.96 + y - soft, 0.03], legs: two(foot(0.075, 0.12, heel, 4, Math.max(0, y))), arms });
    return { from: 40, steps: [step(at(0, 18, 0.04), 0.12, 0, 'throw'), step(at(0.075, 34, 0), 0.14, 0, 'fall'), step(at(0, 26, 0), 0.14, 0, 'throw')] };
  })(),
};
