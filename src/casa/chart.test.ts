import { describe, expect, it } from 'vitest';
import { dates, rounds, thin } from './chart';

describe('a chart', () => {
  it('finds round numbers', () => {
    expect(rounds(3520, 3710, 4)).toEqual([3550, 3600, 3650, 3700]);
    expect(rounds(0, 10, 5)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(rounds(0.05, 400_000, 5, true)).toEqual([0.1, 1, 10, 100, 1000, 10_000, 100_000]);
    expect(rounds(300, 40_000, 4, true)).toEqual([300, 1000, 3000, 10_000, 30_000]);
    expect(rounds(30_000, 130_000, 4, true)).toEqual([40_000, 60_000, 80_000, 100_000, 120_000]);
    expect(rounds(0.05, 400_000, 3, true)).toEqual([1, 100, 10_000]);
  });
  it('keeps every peak when there are more points than pixels', () => {
    const values = Array.from({ length: 5000 }, (_, i) => (i === 1234 ? 99 : i === 4321 ? -99 : Math.sin(i)));
    const kept = thin(values, 200);
    expect(kept.length).toBeLessThanOrEqual(800);
    expect(kept).toContain(1234);
    expect(kept).toContain(4321);
    expect(kept).toEqual([...kept].sort((a, b) => a - b));
  });
  it('never writes more dates than fit', () => {
    const now = +new Date(2026, 11, 23);
    for (const days of [1, 7, 30, 365, 1500, 6000, 14_600, 36_525]) {
      const found = dates(now - days * 86_400_000, now, 7);
      expect(found.length, `${days} days`).toBeGreaterThan(1);
      expect(found.length, `${days} days`).toBeLessThanOrEqual(9);
    }
  });
  it('writes at least two dates, on narrow charts too', () => {
    // Every day of a year, because it depends on where the first of a month falls.
    for (let day = 0; day < 366; day++) for (const days of [1, 7, 30, 365, 1500, 6000, 14_600, 36_525]) {
      const now = +new Date(2026, 0, 1 + day, 9, 40);
      const found = dates(now - days * 86_400_000, now, 3.4);
      expect(found.length, `${days} days until ${new Date(now).toDateString()}`).toBeGreaterThan(1);
      expect(found.length, `${days} days until ${new Date(now).toDateString()}`).toBeLessThanOrEqual(5);
    }
  });
});
