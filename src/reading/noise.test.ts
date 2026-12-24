import { describe, expect, it } from 'vitest';
import { noise, ROUND, SEAM, type Sort } from './noise';

/** Nobody listens in here, so this measures what an ear would notice. */
const RATE = 24_000;
const power = (all: Float32Array, from = 0, to = all.length) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += all[i]! ** 2;
  return sum / (to - from);
};
const db = (v: number) => 10 * Math.log10(v);

describe.each<Sort>(['fire', 'rain'])('the sound of the %s', (sort) => {
  const [left, right] = noise(sort, RATE);

  it('is as long as it should be, and the same every time', () => {
    expect(left.length).toBe(RATE * ROUND[sort]);
    expect(right.length).toBe(left.length);
    expect(noise(sort, RATE)[1]).toEqual(right);
  });

  it('is softer than a voice, and never too loud for a loudspeaker', () => {
    for (const side of [left, right]) {
      expect(db(power(side))).toBeGreaterThan(-38);
      expect(db(power(side))).toBeLessThan(-26);
      expect(side.reduce((most, v) => Math.max(most, Math.abs(v)), 0)).toBeLessThan(0.7);
    }
  });

  it('goes on without a crack once a round is over', () => {
    const all = left.reduce((sum, v, i) => (i ? sum + Math.abs(v - left[i - 1]!) : 0), 0) / left.length;
    expect(Math.abs(left.at(-1)! - left[RATE * SEAM]!)).toBeLessThan(all * 12);
  });

  it('comes from both sides, and never stops', () => {
    const both = left.reduce((sum, v, i) => sum + v * right[i]!, 0) / left.length;
    // Something that sounds the same on both sides seems to be in the middle of the head.
    expect(both / Math.sqrt(power(left) * power(right))).toBeLessThan(0.5);
    const parts = Array.from({ length: ROUND[sort] }, (_, i) => db(power(left, i * RATE, (i + 1) * RATE)));
    expect(Math.max(...parts) - Math.min(...parts)).toBeLessThan(8);
  });
});
