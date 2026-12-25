import { expect, it } from 'vitest';
import { course, overtaken, steps, type Plan } from './growth';

const plan = (it: Partial<Plan> = {}): Plan => ({ start: 1000, monthly: 100, years: 10, growth: 0, inflation: 0, raise: false, ...it });
const last = (it: Partial<Plan>) => {
  const { paid, worth, real } = course(plan(it));
  return { paid: paid.at(-1)!, worth: worth.at(-1)!, real: real.at(-1)! };
};

it('is what somebody has put in when nothing happens to it', () => {
  expect(last({})).toEqual({ paid: 13_000, worth: 13_000, real: 13_000 });
  expect(course(plan()).worth).toHaveLength(121);
});

it('grows in a year by exactly what a year is supposed to bring', () => {
  expect(last({ monthly: 0, years: 1, growth: 0.05 }).worth).toBeCloseTo(1050, 8);
  expect(last({ monthly: 0, years: 30, growth: 0.05 }).worth).toBeCloseTo(1000 * 1.05 ** 30, 6);
  expect(last({ monthly: 0, years: 2, growth: -0.5 }).worth).toBeCloseTo(250, 8);
});

it('agrees with the formula in every textbook', () => {
  // 100 at the end of every month for 20 years, at 4% a year.
  const i = 1.04 ** (1 / 12) - 1;
  expect(last({ start: 0, years: 20, growth: 0.04 }).worth).toBeCloseTo((100 * ((1 + i) ** 240 - 1)) / i, 6);
});

it('knows what it buys once everything costs more', () => {
  expect(last({ monthly: 0, years: 10, inflation: 0.02 }).real).toBeCloseTo(1000 / 1.02 ** 10, 8);
  // If it grows as fast as prices do, it buys what it always did.
  expect(last({ monthly: 0, years: 25, growth: 0.03, inflation: 0.03 }).real).toBeCloseTo(1000, 8);
});

it('puts in more every year, if somebody wants that', () => {
  expect(last({ start: 0, years: 3, inflation: 0.1, raise: true }).paid).toBeCloseTo(1200 + 1320 + 1452, 8);
});

it('finds the year in which it adds more than somebody puts in', () => {
  const it = course(plan({ start: 0, years: 40, growth: 0.05 }));
  const year = overtaken(it)!;
  const added = (y: number) => it.worth[y * 12]! - it.worth[(y - 1) * 12]! - 1200;
  expect(added(year)).toBeGreaterThan(1200);
  expect(added(year - 1)).toBeLessThanOrEqual(1200);
  expect(overtaken(course(plan()))).toBeNull();
  // Without anything new coming in, that is the first year.
  expect(overtaken(course(plan({ monthly: 0, growth: 0.01 })))).toBe(1);
});

it('picks moments that end with the end', () => {
  const all = steps(course(plan()), 8);
  expect(all).toHaveLength(8);
  expect(all.at(-1)).toEqual({ paid: 13_000, worth: 13_000 });
  expect(steps(course(plan({ years: 0.25 })), 8).at(-1)!.paid).toBe(1300);
});
