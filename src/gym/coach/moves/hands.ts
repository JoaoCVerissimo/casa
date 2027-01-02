/**
 * For hands and wrists that need a rest. Nothing lies in the hands, nothing leans on them, and no wrist bends back under
 * a weight: the elbows, the lower arms and the floor do all of it. `test/hands.test.ts` has a look at every moment of them.
 */
import type { Vec } from '../../../casa/plan.ts';
import { SIZE, type Arm, type Pose } from '../body.ts';
import { BENCH, TABLE, type Prop } from '../move.ts';
import { ankle, arm, back, beside, board, foot, hold, knees, leaning, leg, pose, SPINE, step, still, swing, two, wing, type Moves } from './base.ts';

const RAD = Math.PI / 180;
const OPEN = { grip: 0.15 };
/** How long a lower arm is up to the middle of the hand, and how high it lies. */
const FORE = SIZE.fore + SIZE.palm;
const LOW = 0.04;

/** The lower arm flat on the floor and the hand on its edge, with the elbow at `z`. */
const lowerArm = (z: number, wide = 0.17): Arm => hold([wide, LOW, z + FORE], [0.05, -1, -0.4], OPEN);

/** Standing with the face to the wall, so many metres away from it. Turned around like that, the left side is at -x. */
const WALL = -0.3;
const facing = (shoulder: number, lean: number, more: Partial<Pose> = {}): Pose => {
  const z = WALL + shoulder + SPINE * Math.sin(lean * RAD);
  return pose({ at: [0, 0.93, z], turn: 180, lean, legs: two(foot(-0.1, WALL + 0.17, 0, 174)), ...more });
};

/** The elbows next to each other in front of the chest, so many metres higher or lower than the shoulders, and the hands above them. */
const joined = (up: number): readonly [Arm, Arm] => {
  const [x, y] = [0.042, SIZE.shoulder[1] + up];
  const z = Math.sqrt(SIZE.upper ** 2 - (SIZE.shoulder[0] - x) ** 2 - up ** 2);
  // The hands are a bit further apart, because they have nothing to do with it.
  return two(hold([x + 0.03, y + FORE - 0.004, z], [x - SIZE.shoulder[0], up, z], OPEN, 'chest'));
};

/** One lower arm across the other in front of the belly: the left one on top, or below. `up` is how high they are. */
const crossed = (left: 'over' | 'under', up: number): readonly [Arm, Arm] => {
  const at = (over: boolean): Arm => hold([-0.095, up + (over ? 0.036 : -0.036), 0.25], [0.55, -1, -0.25], OPEN, 'chest');
  return [at(left === 'over'), at(left !== 'over')];
};
const duel = (left: 'over' | 'under') => swing(pose({ arms: crossed(left, -0.11), nod: 8 }), pose({ arms: crossed(left, 0.07), nod: 4 }), 2, 2, 0.15, 0.15);

/** Sitting at a table, the lower arms on top of it or against it from below. */
const atTable = (y: number, z: number, lean: number): Pose => pose({ at: [0, 0.525, -0.3], lean, nod: 6, legs: two(foot(0.13, 0.17)), arms: two(hold([0.17, y, z], [0.35, -1, -0.5], OPEN)) });
const TABLE_AT: readonly Prop[] = [{ kind: 'bench', at: [0, -0.34] }, { kind: 'table', at: [0, 0.23] }];

const prone = (arms: Pose['arms'], more: Partial<Pose> = {}): Pose => pose({ at: [0, 0.1, -0.1], lean: 90, curl: -14, nod: -4, legs: two(leg(-1, 90, 0, 72)), arms, ...more });

export const HANDS_FREE: Moves = {
  /* Push */
  'squeeze-and-lift': { from: 36, steps: swing(pose({ arms: joined(-0.1) }), pose({ arms: joined(0.1), nod: -4 }), 1.6, 1.8, 0.4, 0.2) },
  'elbow-squeeze': { from: 58, steps: still(pose({ ...back(), legs: two(foot(0.13, 0.5, 0, 6, 0, [0.05, 1, 0.1])), arms: joined(0) })) },
  'wall-press': (() => {
    // The elbows are out at the sides, as high as the shoulders, and the lower arms point up.
    const at = (lean: number): Pose => facing(0.13, lean, { arms: two(hold([-0.45, 1.34 + FORE * 0.98, WALL + 0.045], [-1, -0.08, -0.35], OPEN)), nod: -4 });
    return { from: 5, props: [{ kind: 'wall', z: WALL }], steps: [{ pose: at(3), long: 1.7 }, { pose: at(4), long: 1.9 }] };
  })(),
  dolphin: (() => {
    // The elbows stay, and the shoulders go over them and back.
    const at = (ahead: number, lean: number): Pose => {
      const [y, z] = [LOW + SIZE.upper * Math.cos(ahead * RAD), 0.16 + SIZE.upper * Math.sin(ahead * RAD)];
      return pose({ at: [0, y - SPINE * Math.cos(lean * RAD), z - SPINE * Math.sin(lean * RAD)], lean, nod: -16 - ahead * 0.5, arms: two(lowerArm(0.16)), legs: two(foot(0.1, -0.56, 34, 0, 0, [0, -0.3, 1])) });
    };
    return { from: 78, steps: swing(at(-8, 156), at(24, 136), 1.6, 1.6, 0.25, 0.25) };
  })(),
  wings: { from: 18, steps: swing(pose({ arms: two(wing(16, -12, 8, OPEN)) }), pose({ arms: two(wing(86, -14, 8, OPEN)) }), 2.2, 2.4, 0.4, 0.05) },
  'plank-push': (() => {
    const lie = board(0.325);
    const at = (curl: number): Pose => leaning(pose({ ...lie, curl, nod: -4 - curl * 0.2, arms: two(lowerArm(lie.shoulder[1])) }), (y) => 0.325 - y, 60, 110);
    return { from: 74, steps: swing(at(-12), at(26), 1.3, 1.5, 0.6, 0.2) };
  })(),
  'wall-side-press': (() => {
    // The left side next to the wall.
    const it = pose({ at: [0, 0.93, WALL + 0.33], turn: 90, legs: [foot(0.13, WALL + 0.24, 0, 90), foot(-0.13, WALL + 0.42, 0, -90)], arms: [hold([0.3, 1.11, WALL + 0.05], [-0.6, -1, -0.9], OPEN), arm(8, 80, 0, 14)] });
    return { from: 62, props: [{ kind: 'wall', z: WALL }], steps: still(it) };
  })(),
  'arm-over': { from: 34, steps: duel('over') },
  'table-press': { from: 62, props: TABLE_AT, steps: still(atTable(TABLE.high + LOW, 0.3, 14)) },

  /* Pull */
  'lying-w': { from: 40, above: 34, steps: swing(prone(two(arm(150, 92, 90, 26, { grip: 0.1 }))), prone(two(arm(42, 98, 90, 128, { grip: 0.1 })), { curl: -18 }), 1.5, 1.7, 0.6, 0.1) },
  'chair-press': (() => {
    // On the knees, the elbows on a chair as far ahead as they get, and the hands up.
    const at = (high: number): Pose => {
      const lie = knees(82, high, { z: -0.52 });
      const elbow = lie.shoulder[1] + Math.sqrt(SIZE.upper ** 2 - (high - BENCH.high - LOW) ** 2);
      return pose({ ...lie, nod: -10, arms: two(hold([0.15, BENCH.high + LOW + FORE * 0.94, elbow + FORE * 0.3], [0.1, -1, 0.5], OPEN)) });
    };
    return { from: 76, props: [{ kind: 'bench', at: [0, 0.4] }], steps: [{ pose: at(0.59), long: 1.7 }, { pose: at(0.58), long: 1.9 }] };
  })(),
  'arm-under': { from: 34, steps: duel('under') },
  'table-lift': { from: 62, props: TABLE_AT, steps: still(atTable(TABLE.high - TABLE.thick - LOW, 0.04, 0)) },
  'elbow-bird-dog': (() => {
    const on = knees(118, 0.325, { z: -0.12 });
    const near = lowerArm(on.shoulder[1]);
    const long = arm(178, 10, 0, 3, { grip: 0.05 });
    const rest: Pose = pose({ ...on, arms: two(near), nod: -8 });
    // The foot comes off the floor before the leg gets long.
    const half: Pose = { ...rest, arms: [near, { from: near, to: long, share: 0.3 }], legs: [ankle([0.088, 0.16, -0.62], [0, -1, 0.2], 60), on.legs[1]] };
    const far: Pose = { ...rest, arms: [near, long], legs: [leg(14, 0, 3, 40), on.legs[1]] };
    return { from: 76, alternate: true, steps: [step(rest, 0.6, 0.2, 'fall'), step(half, 0.9, 0, 'throw'), step(far, 0.9, 0.9, 'fall'), step(half, 0.6, 0, 'throw')] };
  })(),

  /* Legs */
  'long-bridge': (() => {
    const at = (up: number): Pose => pose({ ...back(up), legs: two(foot(0.11, 0.88, -24, 4, 0, [0.03, 1, 0.1])), arms: beside() });
    return { from: 76, steps: swing(at(0), at(0.125), 1, 1.5, 0.7, 0.15) };
  })(),

  /* To calm down */
  shell: (() => {
    // A child's pose with the arms back, next to the legs.
    const z = 0.12;
    return { from: 68, steps: still(pose({ at: [0, 0.2, z - 0.355], lean: 76, curl: 18, nod: 12, legs: two(ankle([0.08, 0.05, z - 0.4], [0.45, 0, 1], 84)), arms: two(hold([0.27, 0.045, z - 0.37], [0.8, 0.3, 0.1], OPEN)) })) };
  })(),
  'open-book': (() => {
    // On the left side with the knees bent. The right arm opens to the other side, and the chest goes along.
    const at = (open: number): Pose => pose({
      at: [-0.1, 0.175, 0], tip: 84, twist: -open * 78, look: -open * 20,
      legs: [leg(82, 0, 88, 20), leg(82, 0, 88, 20)],
      arms: [hold([0.36, 0.045, 0.55], [-1, 0.4, 0], OPEN), arm(84, -12 + open * 96, 0, 5, OPEN)],
    });
    return { from: 30, above: 30, steps: swing(at(0), at(1), 2.6, 2.4, 2, 0.4) };
  })(),
  'wall-chest-stretch': (() => {
    // The left arm on the wall, a little behind the body, which turns away from it.
    const x = 0.35;
    const at = (turn: number): Pose => pose({
      at: [x, 0.93, WALL + 0.36], turn,
      legs: [foot(x + 0.12, WALL + 0.27, 0, turn), foot(-x - 0.12, WALL + 0.45, 0, -turn)],
      arms: [hold([x - 0.2, 1.33 + FORE * 0.96, WALL + 0.05], [-0.7, -0.5, -0.4], OPEN), arm(8, 80, 0, 14)],
    });
    return { from: 76, props: [{ kind: 'wall', z: WALL }], steps: swing(at(88), at(70), 2.4, 2.4, 1.8, 0.3) };
  })(),
  'calf-stretch': (() => {
    const at = (lean: number): Pose => {
      const shoulder: Vec = [0, 1.18, WALL + 0.3];
      const [y, z] = [shoulder[1] - SPINE * Math.cos(lean * RAD), shoulder[2] + SPINE * Math.sin(lean * RAD)];
      return pose({ at: [0, y, z], turn: 180, lean, nod: -4, legs: [foot(-0.1, 0.56, 0, 180), foot(-0.1, 0.02, 0, 180)], arms: two(hold([-0.16, 1.16 + FORE * 0.9, WALL + 0.045], [-0.1, -1, -0.5], OPEN)) });
    };
    return { from: 278, props: [{ kind: 'wall', z: WALL }], steps: still(at(24)) };
  })(),
};
