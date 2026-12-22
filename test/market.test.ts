import { describe, expect, it } from 'vitest';
import { candles, last, total } from '../src/lib/market';

describe('market', () => {
  it('has one candle per month and loses no contribution', () => {
    expect(new Set(candles.map((c) => c.month)).size).toBe(candles.length);
    expect(candles.reduce((a, c) => a + c.volume, 0)).toBe(total);
  });

  it('opens each month where the last one closed, inside its own range', () => {
    candles.forEach((c, i) => {
      if (i) expect(c.open).toBe(candles[i - 1]!.close);
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
    });
    expect(last.month).toBe('2026-12');
  });
});
