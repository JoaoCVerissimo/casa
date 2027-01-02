import { afterEach, describe, expect, it, vi } from 'vitest';
import { streak } from '../sheets/cycles';
import { halving } from '../sheets/bitcoin';
import { worth } from '../sheets/gold';
import { exchange, first, OUNCE, remember } from './prices';

afterEach(() => void vi.useRealTimers());

describe('prices', () => {
  it('uses the rate of the day', () => {
    const rates = (EUR: number) => ({ USD: 1, EUR, GBP: 1 });
    expect(exchange({ times: [0, 5, 10, 15, 99], values: [100, 100, 100, 100, 100] }, 'EUR', [[0, rates(0.8)], [10, rates(0.9)], [20, rates(1)]]).map((v) => Math.round(v))).toEqual([80, 85, 90, 95, 100]);
  });
  it('knows what a ring is worth', () => {
    expect(worth(OUNCE, 'gram', 1000, 3600)).toBeCloseTo(3600, 6);
    expect(worth(10, 'gram', 750, 3600)).toBeCloseTo((10 / 31.1034768) * 0.75 * 3600, 6);
    expect(worth(1, 'kilo', 1000, 1)).toBeCloseTo(32.1507, 3);
  });
  it('knows that an ounce on a kitchen scale is not the one gold is weighed in', () => {
    expect(worth(1, 'ounce', 1000, 3600)).toBe(3600);
    // A pound of flour is 16 of them, or 453.59237 grams.
    expect(worth(16, 'kitchen', 1000, 3600)).toBeCloseTo(worth(453.59237, 'gram', 1000, 3600), 6);
    expect(worth(1, 'ounce', 1000, 1) / worth(1, 'kitchen', 1000, 1)).toBeCloseTo(1.097, 3);
  });
  it('asks the next one when somebody does not answer', async () => {
    const no = () => Promise.reject(new Error('down'));
    await expect(first(no, async () => 7)).resolves.toBe(7);
    await expect(first(no, no)).rejects.toThrow('down');
  });
  it('remembers answers, and forgets failures', async () => {
    vi.useFakeTimers();
    let asked = 0;
    const get = remember(1, async () => {
      asked++;
      if (asked === 1) throw new Error('down');
      return asked;
    });
    await expect(get()).rejects.toThrow();
    expect(await get()).toBe(2);
    expect(await get()).toBe(2);
    vi.advanceTimersByTime(61_000);
    expect(await get()).toBe(3);
  });
});

describe('bitcoin', () => {
  it('knows when the next halving is', () => {
    expect(halving(981_254, 0).left).toBe(68_746);
    expect(halving(840_000, 0)).toEqual({ left: 210_000, when: new Date(210_000 * 600_000) });
  });
  it('counts the days on one side of a line', () => {
    expect(streak([5, 1, 1, 1], [2, 2, 2, 2])).toBe(3);
    expect(streak([1, 5, 5], [2, 2, 2])).toBe(2);
  });
});
