import { expect, test } from 'vitest';
import { missions, moment } from './missions';
import { Ruler } from './ruler';

test('time only goes on, and every moment is where its mark is', () => {
  for (const { stops } of missions) {
    const times = [...stops.map(([when]) => moment(when)), Date.UTC(2050, 0, 1)];
    const it = new Ruler(times);
    times.forEach((t, i) => {
      expect(Math.abs(it.at(it.marks[i]!) - t)).toBeLessThan(60_000);
      expect(it.of(t)).toBeCloseTo(it.marks[i]!, 6);
    });
    let last = -Infinity;
    for (let x = 0; x <= 1; x += 1 / 3000) {
      expect(it.at(x)).toBeGreaterThanOrEqual(last);
      last = it.at(x);
    }
    expect([it.of(-1e15), it.of(1e15), it.at(-3), it.at(7)]).toEqual([0, 1, times[0], times.at(-1)]);
  }
});

test('a short time gets more room than it would on any other ruler', () => {
  const [year, week] = [365, 7].map((d) => d * 86_400_000) as [number, number];
  const { marks } = new Ruler([0, year, year + week, 2 * year]);
  expect(marks[2]! - marks[1]!).toBeGreaterThan(0.06);
});
