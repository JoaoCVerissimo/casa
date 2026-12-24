import { expect, test } from 'vitest';
import { dice } from '../../lib/dice';
import { type Xyz, wayTo } from '../sky/heaven';
import { Meteors } from './meteors';

const R = 5;
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: ArrayLike<number>, b: ArrayLike<number>): Xyz => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
/** Where the last piece of it begins and ends, on a ball with the size of one. */
const head = (it: Meteors): [Xyz, Xyz] => {
  const { from, to } = it.traces.mesh.geometry.attributes;
  const i = (it.traces.many - 1) * 4;
  return [from!, to!].map(({ array }) => [array[i]! / R, array[i + 1]! / R, array[i + 2]! / R]) as [Xyz, Xyz];
};

test('a shooting star comes, and is gone after a moment', () => {
  const it = new Meteors(R);
  expect(it.update(0.016)).toBe(false);
  it.fly(wayTo(100, 40), null, dice(3));
  expect(it.flying).toBe(true);
  let time = 0;
  while (it.flying && time < 5) {
    expect(it.update(1 / 60)).toBe(true);
    time += 1 / 60;
  }
  expect(time).toBeGreaterThan(0.4);
  expect(time).toBeLessThan(1.2);
  expect(it.traces.many).toBe(0);
  expect(it.update(0.016)).toBe(false);
});

test('in a shower, all of them come from the same place in the sky', () => {
  const home = wayTo(230, 49);
  const random = dice(8);
  for (let i = 0; i < 40; i++) {
    const it = new Meteors(R);
    const around = wayTo(random() * 360, random() * 160 - 80);
    it.fly(around, home, random);
    it.update(0.16);
    const [a, b] = head(it);
    // It stays on the dome, and somewhere near the place where somebody looks.
    expect(Math.hypot(...a)).toBeCloseTo(1, 4);
    expect(dot(a, around)).toBeGreaterThan(Math.cos(0.9));
    // Drawn on backwards, its way goes through the place they come from, and it moves away from there.
    const n = cross(a, b);
    expect(Math.abs(dot(n, home)) / Math.hypot(...n)).toBeLessThan(0.02);
    expect(dot(b, home)).toBeLessThan(dot(a, home));
  }
});

test('stops at once when somebody leaves', () => {
  const it = new Meteors(R);
  it.fly([0, 0, 1], null);
  it.update(0.1);
  it.stop();
  expect([it.flying, it.traces.many]).toEqual([false, 0]);
});
