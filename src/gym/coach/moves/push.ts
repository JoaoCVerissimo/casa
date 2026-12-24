/** Chest, shoulders and the back of the arms. */
import type { Vec } from '../../../casa/plan.ts';
import type { Pose } from '../body.ts';
import { BENCH } from '../move.ts';
import { arm, ARMS, back, board, curve, flat, foot, HELD, hinge, hold, kneeling, pose, step, swing, two, type Moves } from './base.ts';

const DOWN = 0.165;

/** Up and down on straight or bent arms, with the hands where the shoulders are when it is up. */
const press = (lie: typeof board | typeof kneeling, hands: { wide: number; fingers: number; elbow: Vec; low: number }): [Pose, Pose] => {
  const [up, down] = [lie(ARMS), lie(hands.low)];
  const arms = two(flat([hands.wide, 0, up.shoulder[1] + 0.07], hands.fingers, hands.elbow));
  return [pose({ ...up, arms, nod: -8 }), pose({ ...down, arms, nod: -8 })];
};
const USUAL = { wide: 0.23, fingers: 4, elbow: [0.75, 0.2, -0.7] as Vec, low: DOWN };
const CLOSE = { wide: 0.075, fingers: -30, elbow: [0.45, 0.2, -0.9] as Vec, low: 0.19 };

const [upPush, downPush] = press(board, USUAL);
const [upClose, downClose] = press(board, CLOSE);
/** On the knees, which do not move, so the rest goes around them. */
const onKnees = (hands: typeof CLOSE) => {
  const [arms, low] = [press(kneeling, hands)[0].arms, hands.low];
  return curve((share) => pose({ ...kneeling(ARMS + (low - ARMS) * share), arms, nod: -8 }));
};

/** Hands on a bench. */
const bench = (() => {
  const { high } = BENCH;
  const [up, down] = [board(high + ARMS, { z: -0.62 }), board(high + 0.17, { z: -0.62 })];
  const z = up.shoulder[1] + 0.03;
  const arms = two(flat([0.24, high, z + 0.07], 0, [0.7, 0.2, -0.75]));
  return { steps: swing(pose({ ...up, arms, nod: -8 }), pose({ ...down, arms, nod: -8 })), at: [0, z + 0.1] as [number, number] };
})();

const feetUp = (() => {
  const { high } = BENCH;
  const options = { up: high, z: -0.72 };
  const [up, down] = [board(ARMS, options), board(DOWN, options)];
  const arms = two(flat([0.23, 0, up.shoulder[1] + 0.05], 4, [0.75, 0.2, -0.7]));
  return swing(pose({ ...up, arms, nod: -10 }), pose({ ...down, arms, nod: -14 }));
})();

/** Hips up in the air, like a roof. Given: where the hips are, how far the body leans, and the hands. */
const roof = (hips: [y: number, z: number], lean: number, hands: number, up = 0, heel = 30): Pose => pose({
  at: [0, ...hips], lean, nod: -4,
  legs: two(foot(0.1, up ? -0.42 : -0.3, heel, 0, up, [0, -0.5, 1])),
  arms: two(flat([0.24, 0, hands], 0, [0.7, 0.45, -0.75])),
});

const lying = (arms: Pose['arms'], more: Partial<Pose> = {}): Pose => pose({ ...back(), legs: two(foot(0.13, 0.5, 0, 6, 0, [0.05, 1, 0.1])), arms, ...more });

/** Standing with the weights at the shoulders, and then above the head. The lower arms stay upright. */
const overhead = (lift: number, more: Partial<Pose> = {}): Pose => pose({ arms: two(arm(lift, 72, 90, 178 - lift, { ...HELD, palm: 0 })), ...more });

const bent = hinge(58);

export const PUSH: Moves = {
  'push-up': { from: 72, steps: swing(upPush, downPush) },
  'knee-push-up': { from: 72, steps: onKnees(USUAL) },
  'bench-push-up': { from: 72, steps: bench.steps, props: [{ kind: 'bench', at: bench.at }] },
  'feet-up-push-up': { from: 72, steps: feetUp, props: [{ kind: 'bench', at: [0, -0.8] }] },
  'explosive-push-up': (() => {
    const air = board(0.71);
    const arms = two(flat([0.2, 0.15, board(0.71).shoulder[1] + 0.07], 4, [0.75, 0.2, -0.7]));
    return { from: 72, steps: [step(upPush, 0.9, 0.25), step(downPush, 0.24), step(pose({ ...board(0.62), arms: upPush.arms, nod: -8 }), 0.17, 0, 'throw'), step(pose({ ...air, arms, nod: -8 }), 0.2, 0, 'fall'), step(upPush, 0.05)] };
  })(),
  'close-push-up': { from: 62, steps: swing(upClose, downClose) },
  'close-knee-push-up': { from: 62, steps: onKnees(CLOSE) },
  'pike-push-up': { from: 78, steps: swing(roof([0.85, -0.03], 146, 0.565), roof([0.77, 0.04], 151, 0.565)) },
  'pike-hold': { from: 78, steps: swing(roof([0.85, -0.03], 146, 0.565), roof([0.842, -0.025], 146, 0.565), 1.6, 1.8, 0, 0) },
  'feet-up-pike-push-up': { from: 78, props: [{ kind: 'bench', at: [0, -0.5] }], steps: swing(roof([0.985, 0.16], 166, 0.38, BENCH.high, 40), roof([0.83, 0.23], 171, 0.38, BENCH.high, 40)) },
  'floor-press': {
    from: 58,
    props: [{ kind: 'dumbbell', in: 'each' }],
    steps: swing(lying(two(hold([0.41, 0.37, -0.235], [0.5, -1, 0.45], { ...HELD }))), lying(two(hold([0.15, 0.695, -0.4], [0.6, -1, 0.45], { ...HELD }))), 1.1, 1.6, 0.2, 0.2),
  },
  'floor-fly': {
    from: 30,
    props: [{ kind: 'dumbbell', in: 'each' }],
    steps: swing(lying(two(arm(88, 10, -80, 14, HELD))), lying(two(arm(80, 92, -4, 16, HELD))), 1.8, 1.4),
  },
  'overhead-press': { from: 32, props: [{ kind: 'dumbbell', in: 'each' }], steps: swing(overhead(38), overhead(171), 1.1, 1.6, 0.2, 0.2) },
  'side-raise': { from: 14, props: [{ kind: 'dumbbell', in: 'each' }], steps: swing(pose({ arms: two(arm(10, 78, 0, 14, HELD)) }), pose({ arms: two(arm(86, 78, 0, 14, HELD)) }), 1.2, 1.8, 0.15, 0.2) },
  'shoulder-taps': (() => {
    const wide = board(ARMS, { wide: 0.2 });
    const hands = upPush.arms[0];
    const rest = pose({ ...wide, arms: two(hands), nod: -6 });
    const tap = pose({ ...wide, at: [0.035, wide.at[1], wide.at[2]], arms: [hands, hold([-0.15, 0.2, 0.09], [0.4, -0.4, 0.8], { grip: 0.1 }, 'chest')], nod: -6, twist: 3 });
    return { from: 40, alternate: true, steps: [step(rest, 0.55, 0.12), step(tap, 0.55, 0.12)] };
  })(),
  'chair-dip': (() => {
    const { high } = BENCH;
    const sit = (y: number, z: number, lean: number): Pose => pose({ at: [0, y, z], lean, nod: 6, legs: two(foot(0.1, 0.92, -18, 4, 0, [0, 1, 0.2])), arms: two(flat([0.21, high, 0.035], 0, [0.12, 0.2, -1])) });
    return { from: 78, props: [{ kind: 'bench', at: [0, -0.1] }], steps: swing(sit(0.55, 0.14, -4), sit(0.33, 0.17, -3)) };
  })(),
  'overhead-extension': (() => {
    const it = (y: number, z: number): Pose => pose({ arms: two(hold([0.035, y, z], [0.35, 1, 0.55], { ...HELD, palm: 10 }, 'chest')) });
    return { from: 62, props: [{ kind: 'dumbbell', in: 'both', way: 'back' }], steps: swing(it(0.825, 0.03), it(0.36, -0.215), 1.7, 1.2) };
  })(),
  kickback: { from: 74, props: [{ kind: 'dumbbell', in: 'each' }], steps: swing(pose({ ...bent, arms: two(arm(12, 172, 0, 92, HELD)) }), pose({ ...bent, arms: two(arm(16, 172, 0, 6, HELD)) }), 1.1, 1.5, 0.3, 0.1) },
  'lying-extension': { from: 74, props: [{ kind: 'dumbbell', in: 'each' }], steps: swing(lying(two(arm(97, 0, 0, 6, HELD))), lying(two(arm(103, 0, 0, 112, HELD))), 1.6, 1.2) },
  'plank-up-down': (() => {
    const [high, low] = [board(ARMS, { wide: 0.16 }), board(0.325, { wide: 0.16 })];
    const middle = board(0.44, { wide: 0.16 });
    const palm = flat([0.19, 0, high.shoulder[1] + 0.07], 0, [0.4, 0.3, -1]);
    const fore = flat([0.17, 0, low.shoulder[1] + 0.32], 0, [0.05, -1, -0.4]);
    const at = (lie: typeof high, arms: Pose['arms'], tip = 0) => pose({ ...lie, arms, tip, nod: -6 });
    return {
      from: 66,
      alternate: true,
      steps: [step(at(high, two(palm)), 0.7, 0.25), step(at(middle, [fore, palm], 7), 0.6), step(at(low, two(fore)), 0.7, 0.25), step(at(middle, [palm, fore], -7), 0.6)],
    };
  })(),
};
