import { describe, expect, it } from 'vitest';
import { blend, BULK, mirrored, mix, PARTS, pointOn, SIZE, solve, type Arm, type Leg } from '../src/gym/coach/body';
import { extentOf, lengthOf, poseAt } from '../src/gym/coach/move';
import { MOVES } from '../src/gym/coach/moves';
import { exercise, type Id } from '../src/gym/training/exercises';

const STEPS = 48;
/** Goes through all of a move, and hands over the pose and the body of each moment. */
const through = (id: string, see: (pose: ReturnType<typeof poseAt>, body: ReturnType<typeof solve>, at: number) => void) => {
  const move = MOVES[id]!;
  const long = lengthOf(move) * (move.alternate ? 2 : 1);
  for (let i = 0; i <= STEPS; i++) {
    const pose = poseAt(move, (i / STEPS) * long);
    see(pose, solve(pose), i);
  }
};
const LIMBS = [[0, 'L', 1], [1, 'R', -1]] as const;
const all = Object.keys(MOVES);

describe('the coach', () => {
  it('has bones that keep their length', () => {
    for (const id of all) {
      through(id, (_, b) => {
        for (const [, s] of LIMBS) {
          expect(b[`upper${s}`].at.distanceTo(b[`fore${s}`].at)).toBeCloseTo(SIZE.upper, 6);
          expect(b[`thigh${s}`].at.distanceTo(b[`shin${s}`].at)).toBeCloseTo(SIZE.thigh, 6);
        }
      });
    }
  });

  it('never goes through the floor', () => {
    for (const id of all) {
      let low = 1;
      through(id, (_, b) => {
        for (const part of PARTS) for (const [x, y, z, r] of BULK[part]) low = Math.min(low, pointOn(b[part], x, y, z).y - r);
      });
      expect(low, id).toBeGreaterThan(-0.03);
      // And nobody floats, unless they jump.
      if (!exercise(id as Id).impact) expect(low, id).toBeLessThan(0.02);
    }
  });

  it('keeps hands and feet where they are said to be', () => {
    for (const id of all) {
      const off = { hand: 0, foot: 0 };
      through(id, (p, b) => {
        for (const [k, s, way] of LIMBS) {
          const arm: Arm = p.arms[k];
          const leg: Leg = p.legs[k];
          const palm = pointOn(b[`hand${s}`], 0, -SIZE.palm, 0);
          if ('on' in arm) off.hand = Math.max(off.hand, Math.hypot(palm.x - arm.on[0] * way, palm.y - arm.on[1] - 0.032, palm.z - arm.on[2]));
          if ('hold' in arm && !arm.by) off.hand = Math.max(off.hand, Math.hypot(palm.x - arm.hold[0] * way, palm.y - arm.hold[1], palm.z - arm.hold[2]));
          const toes = b[`toes${s}`].at;
          if ('on' in leg && leg.heel >= 0) off.foot = Math.max(off.foot, Math.hypot(toes.x - leg.on[0] * way, toes.y - leg.on[1], toes.z - leg.on[2]));
        }
      });
      // In the air it does not matter, and on the way from one place to the next it hardly does.
      expect(off.hand, id).toBeLessThan(id === 'explosive-push-up' ? 0.06 : id === 'inchworm' ? 0.08 : id === 'burpee' ? 0.04 : 0.02);
      expect(off.foot, id).toBeLessThan(0.02);
    }
  });

  it('bends no joint further than it goes', () => {
    const degrees = (r: number) => (r * 180) / Math.PI;
    for (const id of all) {
      let [elbow, knee] = [0, 0];
      through(id, (_, b) => {
        for (const [, s] of LIMBS) {
          elbow = Math.max(elbow, degrees(b[`upper${s}`].turn.angleTo(b[`fore${s}`].turn)));
          knee = Math.max(knee, degrees(b[`thigh${s}`].turn.angleTo(b[`shin${s}`].turn)));
        }
      });
      expect(elbow, id).toBeLessThan(150);
      expect(knee, id).toBeLessThan(id === 'child' || id === 'shell' ? 165 : 152);
    }
  });

  it('does not jump from one pose to another', () => {
    for (const id of all) {
      const move = MOVES[id]!;
      const long = lengthOf(move) * (move.alternate ? 2 : 1);
      let before: ReturnType<typeof solve> | undefined;
      let fast = 0;
      const steps = Math.ceil(long / 0.04);
      for (let i = 0; i <= steps; i++) {
        const b = solve(poseAt(move, (i / steps) * long));
        for (const part of PARTS) if (before) fast = Math.max(fast, b[part].at.distanceTo(before[part].at) / (long / steps));
        before = b;
      }
      expect(fast, id).toBeLessThan(exercise(id as Id).impact ? 9 : 4.5);
    }
  });

  it('fits on the mat', () => {
    for (const id of all) {
      const { low, high } = extentOf(MOVES[id]!);
      expect(Math.max(high[0] - low[0], high[2] - low[2]), id).toBeLessThan(2.5);
      expect(high[1], id).toBeLessThan(2.35);
    }
  });

  it('does the same on the other side', () => {
    const pose = poseAt(MOVES['one-arm-row']!, 1);
    const [a, b] = [solve(pose), solve(mirrored(pose))];
    for (const part of ['head', 'chest'] as const) expect(b[part].at.x).toBeCloseTo(-a[part].at.x, 6);
    expect(b.handR.at.x).toBeCloseTo(-a.handL.at.x, 6);
    expect(b.handR.at.y).toBeCloseTo(a.handL.at.y, 6);
  });

  it('gets from anything to anything else', () => {
    const [a, b] = [poseAt(MOVES.plank!, 0), poseAt(MOVES.curl!, 0.6)];
    for (const [t, want] of [[0, a], [1, b]] as const) {
      const it = mix(solve(a), solve(b), t);
      const same = solve(blend(a, b, t));
      for (const part of PARTS) expect(it[part].at.distanceTo(solve(want)[part].at) + same[part].at.distanceTo(solve(want)[part].at), part).toBeLessThan(1e-6);
    }
  });
});
