import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { blend, type Pose } from './pose';

const turned = (from: number, up: number, tilt = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler((up * Math.PI) / 180, (from * Math.PI) / 180, (tilt * Math.PI) / 180, 'YXZ'));
const pose = (turn: THREE.Quaternion, more: Partial<Pose> = {}): Pose => ({ at: new THREE.Vector3(), turn, lens: 0.5, shift: [0, 0], exposure: 1, ...more });
/** Which way somebody looks, how high, and how much they tilt their head. In degrees. */
const looks = (turn: THREE.Quaternion) => {
  const { x, y, z } = new THREE.Euler().setFromQuaternion(turn, 'YXZ');
  return [y, x, z].map((v) => Math.round((v * 1800) / Math.PI) / 10 + 0);
};

describe('on the way from one place to another', () => {
  test('nobody tilts their head, however far they turn', () => {
    const [a, b] = [pose(turned(10, 5)), pose(turned(-165, 60))];
    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const [from, up, tilt] = looks(blend(a, b, t).turn);
      expect(tilt).toBeCloseTo(0, 5);
      expect(from).toBeCloseTo(10 - 175 * t, 0);
      expect(up).toBeCloseTo(5 + 55 * t, 0);
    }
  });
  test('it takes the shorter way around', () => {
    const [from] = looks(blend(pose(turned(170, 0)), pose(turned(-170, 0)), 0.25).turn);
    expect(from).toBeCloseTo(175, 5);
  });
  test('whoever has their head tilted already gets there without a jump', () => {
    const [a, b] = [pose(turned(0, 0, 20)), pose(turned(40, 10))];
    expect(looks(blend(a, b, 0).turn)).toEqual([0, 0, 20]);
    expect(looks(blend(a, b, 1).turn)).toEqual([40, 10, 0]);
    const steps = Array.from({ length: 21 }, (_, i) => blend(a, b, i / 20).turn);
    for (let i = 1; i < steps.length; i++) expect(steps[i]!.angleTo(steps[i - 1]!)).toBeLessThan(0.06);
  });
  test('everything else goes along', () => {
    const it = blend(pose(turned(0, 0), { lens: 0.25, shift: [-1, 0.5], exposure: 1 }), pose(turned(0, 0), { at: new THREE.Vector3(2, 4, 6), lens: 1, shift: [0, 0], exposure: 2 }), 0.5);
    expect(it.at.toArray()).toEqual([1, 2, 3]);
    // Getting twice as close takes as long as getting twice as close again.
    expect(it.lens).toBeCloseTo(0.5, 9);
    expect(it.shift).toEqual([-0.5, 0.25]);
    expect(it.exposure).toBe(1.5);
  });
});
