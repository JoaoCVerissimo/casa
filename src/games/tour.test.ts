import { expect, test } from 'vitest';
import { TILED, tour } from './tour';

test('The knight on the wall comes past every tile once, and ends where it began.', () => {
  const way = tour();
  const { across, up } = TILED;
  expect(way.at(-1)).toEqual(way[0]);
  expect(new Set(way.slice(1).map(String)).size).toBe(across * up);
  for (const [x, y] of way) expect(x >= 0 && x < across && y >= 0 && y < up).toBe(true);
  way.slice(1).forEach(([x, y], i) => expect([Math.abs(x - way[i]![0]), Math.abs(y - way[i]![1])].sort()).toEqual([1, 2]));
});
