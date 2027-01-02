import { expect, test } from 'vitest';
import { type Aim, aimed, type Angles, LOWEST, northOf, short } from './aim';

const RAD = Math.PI / 180;
const at = (alpha: number, beta: number, gamma: number): Angles => ({ alpha, beta, gamma });
const close = (is: Aim, az: number, up: number, roll = 0) => {
  expect(Math.abs(short(is.az - az)), `az ${is.az}`).toBeLessThan(1e-6);
  expect(is.up).toBeCloseTo(up, 6);
  expect(Math.abs(short(is.roll - roll)), `roll ${is.roll}`).toBeLessThan(1e-6);
};

test('an upright phone looks straight ahead, wherever that is', () => {
  // The standard says so itself: upright, and facing north, is beta 90 and everything else nought.
  close(aimed(at(0, 90, 0)), 0, 0);
  // Alpha counts the other way around than a compass.
  close(aimed(at(270, 90, 0)), 90, 0);
  close(aimed(at(90, 90, 0)), 270, 0);
});

test('leaning back, it looks up', () => {
  close(aimed(at(0, 130, 0)), 0, 40);
  close(aimed(at(200, 155, 0)), 160, 65);
});

test('right overhead, it goes on around and does not jump', () => {
  // Somebody looks south, further and further up, and then over their head.
  for (let beta = 100; beta < 180; beta += 5) close(aimed(at(180, beta, 0)), 180, beta - 90);
  // Lying on its face above somebody's head, the top of the phone points behind them.
  const { az, up, roll } = aimed(at(180, 180, 0));
  expect(up).toBeCloseTo(90, 6);
  expect(short(az - 180)).toBeCloseTo(0, 5);
  expect(roll).toBe(0);
});

test('on its side, it sees the same thing, and the horizon stays level', () => {
  // Upright and facing north, and then turned to the left by a quarter: now its right side is on top.
  const onSide = at(90, 0, -90);
  close(aimed(onSide, 0, 90), 0, 0);
  // Somebody who has locked the picture sees it lie on its side.
  close(aimed(onSide, 0, 0), 0, 0, 90);
});

test('held crooked, the picture leans against it by as much', () => {
  // On its edge, `beta` is how far the top is up. Twenty degrees are missing until it stands.
  const is = aimed(at(20, 70, -90));
  expect(is.up).toBeCloseTo(0, 6);
  expect(is.roll).toBeCloseTo(20, 6);
});

test('a phone that sinks leaves the sky at the horizon', () => {
  close(aimed(at(0, 40, 0)), 0, LOWEST);
  // Flat on the table, its top says which way somebody stands.
  close(aimed(at(315, 0, 0)), 45, LOWEST);
  // Nothing jumps on the way down, not even for somebody who holds it a bit crooked.
  let was = aimed(at(10, 95, 12));
  for (let beta = 94.5; beta >= 0; beta -= 0.5) {
    const is = aimed(at(10, beta, 12));
    expect(Math.abs(short(is.az - was.az)), `at ${beta}`).toBeLessThan(1.5);
    expect(Math.abs(is.roll - was.roll), `at ${beta}`).toBeLessThan(1.5);
    was = is;
  }
});

test('whatever it says, the three angles put the picture back where the phone is', () => {
  // The same turn, made out of one matrix for each axis, the long way.
  type M = number[][];
  const by = (a: M, b: M): M => a.map((r) => b[0]!.map((_, j) => r.reduce((s, v, k) => s + v * b[k]![j]!, 0)));
  const [c, s] = [(d: number) => Math.cos(d * RAD), (d: number) => Math.sin(d * RAD)];
  const X = (d: number): M => [[1, 0, 0], [0, c(d), -s(d)], [0, s(d), c(d)]];
  const Y = (d: number): M => [[c(d), 0, s(d)], [0, 1, 0], [-s(d), 0, c(d)]];
  const Z = (d: number): M => [[c(d), -s(d), 0], [s(d), c(d), 0], [0, 0, 1]];
  // In the room, x is east, y is up and z is south.
  const room: M = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
  let many = 0;
  for (let alpha = 0; alpha < 360; alpha += 37) for (let beta = -175; beta < 180; beta += 23) for (let gamma = -85; gamma < 90; gamma += 19) for (const screen of [0, 90, 180, 270]) {
    const { az, up, roll } = aimed(at(alpha, beta, gamma), 25, screen);
    if (up <= LOWEST) continue;
    many++;
    const phone = by(by(by(by(room, Z(alpha - 25)), X(beta)), Y(gamma)), Z(-screen));
    const ours = by(by(Y(-az), X(up)), Z(roll));
    phone.flat().forEach((v, i) => expect(ours.flat()[i]).toBeCloseTo(v, 9));
  }
  expect(many).toBeGreaterThan(1000);
});

test('the compass says where an alpha counts from', () => {
  // The top points east, and the phone calls that 30.
  const north = northOf(at(30, 20, 0), 90, true)!;
  expect(north).toBeCloseTo(120);
  // Then it is lifted up, and looks the same way.
  close(aimed(at(30, 90, 0), north), 90, 0);
  close(aimed(at(30, 135, 0), north), 90, 45);
  // Beyond upright, its top points back at somebody, and the compass follows the top.
  expect(northOf(at(30, 150, 0), 270, true)).toBeCloseTo(120);
});

test('nobody asks the compass of an upright phone', () => {
  expect(northOf(at(0, 88, 0), 123, true)).toBeNull();
  expect(northOf(at(0, 88, 0), 123, false)).toBeNull();
  // At arm's length it is good enough for a start, but nothing to go by later on.
  expect(northOf(at(0, 75, 0), 123, true)).toBeNull();
  expect(northOf(at(0, 75, 0), 123, false)).toBeCloseTo(123);
});
