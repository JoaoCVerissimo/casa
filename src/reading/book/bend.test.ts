import { expect, test } from 'vitest';
import { along, bend, reach } from './bend';

const SHARES = Array.from({ length: 41 }, (_, i) => i / 40);

test('a leaf begins flat on the right and ends flat on the left', () => {
  expect(along(0, 1)).toEqual([1, 0]);
  const [x, y] = along(1, 1);
  expect(x).toBeCloseTo(-1, 6);
  expect(y).toBeCloseTo(0, 6);
});

test('its edge goes to the left all the way, and never through the pages below', () => {
  let last = Infinity;
  for (const share of SHARES) {
    const [x] = along(share, 1);
    expect(x, `at ${share}`).toBeLessThanOrEqual(last + 1e-9);
    last = x;
    for (let s = 0; s <= 1; s += 0.05) expect(along(share, s)[1], `${s} of the leaf at ${share}`).toBeGreaterThanOrEqual(-1e-9);
  }
});

test('paper bends, but nobody makes it longer', () => {
  for (const share of SHARES) {
    let [long, px, py] = [0, 0, 0];
    for (let i = 1; i <= 400; i++) {
      const [x, y] = along(share, i / 400);
      long += Math.hypot(x - px, y - py);
      [px, py] = [x, y];
    }
    expect(long, `at ${share}`).toBeCloseTo(1, 3);
    const [a, b] = bend(share);
    expect(b, `at ${share}`).toBeGreaterThanOrEqual(a);
  }
});

test('the edge stays below the finger', () => {
  for (const x of [0.98, 0.5, 0.1, -0.3, -0.9]) expect(along(reach(x), 1)[0]).toBeCloseTo(x, 4);
});
