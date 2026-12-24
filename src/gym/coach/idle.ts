/** What the coach does when nobody trains. */
import { arm, foot, HANG, HIPS, pose, step, still, two } from './moves/base';
import type { Move } from './move';

const easy = pose({ at: [-0.028, 0.928, 0], tip: 2.6, side: -4.5, arms: HIPS, legs: [foot(0.15, 0.17, 0, 20), foot(0.085, 0.12, 0, 7)] });

/** Hands on the hips, one foot a bit ahead. */
export const WAIT: Move = { from: 0, steps: still(easy, { look: 3 }) };

const hello = (way: number, look: number) => pose({ ...easy, look, nod: -3, arms: [HIPS[0], arm(148, 88, 0, way, { palm: -80, grip: 0 })] });
/** Somebody comes closer. */
export const WAVE: Move = { from: 0, steps: [step(hello(18, -2), 0.34), step(hello(58, 2), 0.34)] };

/** Shakes everything loose once in a while. */
export const LOOSE: Move = {
  from: 0,
  alternate: true,
  steps: [
    step(pose({ arms: two(HANG), legs: two(foot(0.11, 0.13, 0, 9)) }), 0.5, 0.1),
    step(pose({ at: [0.03, 0.925, 0], tip: -3, side: 6, look: 14, arms: [arm(14, 80, 0, 26), arm(20, 84, 0, 12)], legs: [foot(0.11, 0.13, 0, 9), foot(0.11, 0.13, 24, 9)] }), 0.5, 0.05),
  ],
};
