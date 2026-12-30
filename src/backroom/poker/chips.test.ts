import { describe, expect, it } from 'vitest';
import { CHAIRS, START } from './game';
import { piles, STEP, stepped, WORTH } from './chips';

const sum = (all: number[][]) => all.flat().reduce((n, kind) => n + WORTH[kind]!, 0);

describe('chips', () => {
  it('are always worth exactly what somebody has, down to a single one', () => {
    for (let n = 0; n <= 3000; n++) for (const change of [false, true]) expect(sum(piles(n, change)), `${n}`).toBe(n);
  });

  it('come in all sizes for whoever sits down', () => {
    expect(piles(START, true).map((p) => p.length)).toEqual([0, 8, 7, 5]);
  });

  it('are as few as possible in the middle', () => {
    expect(piles(10)).toEqual([[], [], [], [4, 4]]);
    expect(piles(1631)).toEqual([[0, 1], [2], [3], [4, 5]]);
  });

  it('never stand too high for a table with six people who began again twice', () => {
    for (let n = 0; n <= CHAIRS * START * 3; n += 5) expect(Math.max(...piles(n, true).map((p) => p.length)), `${n}`).toBeLessThanOrEqual(20);
  });
});

describe('the slider', () => {
  it('goes from the least to all of it, in steps of small chips', () => {
    const range = [20, 995] as const;
    expect([0, 20, 21, 24, 27, 500, 994, 995, 2000].map((to) => stepped(to, range))).toEqual([20, 20, 20, 25, 25, 500, 995, 995, 995]);
  });

  it('reaches both ends, even if somebody has an odd number of chips', () => {
    for (let least = 1; least < 60; least++)
      for (let most = least; most < 90; most++) {
        const all = Array.from({ length: most + STEP * 2 }, (_, to) => stepped(to, [least, most]));
        expect(all[0]).toBe(least);
        expect(all.at(-1)).toBe(most);
        expect(all.every((n) => n >= least && n <= most && (n === least || n === most || n % STEP === 0))).toBe(true);
      }
  });
});
