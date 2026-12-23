import { describe, expect, it } from 'vitest';
import { below, draw, exact } from './dice';

const ask = (from: string, to: string, many = 1, once = false, sorted = false) => draw({ from, to, many, once, sorted });

describe('the drum', () => {
  it('is fair', () => {
    const seen = new Array<number>(6).fill(0);
    for (let i = 0; i < 60_000; i++) seen[Number(below(6n))]!++;
    // Four standard deviations: about one run in three thousand would fail by chance.
    for (const n of seen) expect(Math.abs(n - 10_000)).toBeLessThan(4 * Math.sqrt(60_000 * (1 / 6) * (5 / 6)));
  });
  it('reaches both ends, and never leaves them', () => {
    const seen = new Set(ask('1', '3', 300) as string[]);
    expect([...seen].sort()).toEqual(['1', '2', '3']);
    expect(new Set(ask('2', '−1', 400) as string[])).toEqual(new Set(['−1', '0', '1', '2']));
  });
  it('gives every number once when asked to', () => {
    expect(ask('1', '50', 50, true, true)).toEqual(Array.from({ length: 50 }, (_, i) => String(i + 1)));
    expect(ask('1', '6', 7, true)).toBe('There are only 6 numbers to choose from.');
  });
  it('knows decimals', () => {
    const all = ask('0', '1.00', 2000) as string[];
    for (const n of all) expect(n).toMatch(/^(0\.\d\d|1\.00)$/);
    expect(new Set(all).size).toBeGreaterThan(80);
    expect(ask('0.5', '0,5')).toEqual(['0.5']);
  });
  it('has no upper end', () => {
    const [n] = ask('1', '1000000000000000000000000000000') as string[];
    expect(n!.length).toBeGreaterThan(20);
    expect(exact('-0.50')).toEqual({ units: -50n, decimals: 2 });
    expect(exact('-0')).toEqual({ units: 0n, decimals: 0 });
  });
  it('says what is wrong', () => {
    expect(ask('one', '6')).toBe('One of them is not a number.');
    expect(ask('1', '6', 0)).toBe('How many numbers do you need?');
  });
});
