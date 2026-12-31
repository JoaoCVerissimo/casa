import { describe, expect, it } from 'vitest';
import { Sharp } from './sharp';

const sharpOf = (full: number, all = 1e6): Sharp => {
  const sharp = new Sharp();
  sharp.fit(full, all);
  return sharp;
};
/** A graphics card that needs so many milliseconds for a sharp picture, on a screen that shows sixty a second. Says how sharp each picture was. */
const card = (sharp: Sharp, full: number, needs: number, pictures: number): number[] =>
  Array.from({ length: pictures }, () => {
    const dots = sharp.dots(true);
    sharp.took(Math.max(1, Math.ceil((needs * (dots / full) ** 2) / (1000 / 60))) * (1000 / 60));
    return dots;
  });
const steps = (seen: number[]): number[] => seen.filter((it, i) => it !== seen[i - 1]);

describe('how sharp the picture is', () => {
  it('is as sharp as the screen when the graphics card keeps up', () => {
    const sharp = sharpOf(2);
    card(sharp, 2, 12, 400);
    expect(sharp.dots(true)).toBe(2);
  });

  it('gets coarser on the way when pictures keep coming late, and never at rest', () => {
    const sharp = sharpOf(2);
    card(sharp, 2, 32, 200);
    expect(sharp.dots(true)).toBeCloseTo(Math.SQRT2);
    expect(sharp.dots(false)).toBe(2);
  });

  it('never has fewer than half the dots, and does not go back and forth, however slow it is', () => {
    for (const needs of [18, 25, 33, 40, 60, 100, 200, 500])
      for (const full of [1, 1.5, 2]) {
        const seen = steps(card(sharpOf(full), full, needs, 400));
        // There and back again is the most, and only if it was no help.
        expect(seen.length, `${needs} ms`).toBeLessThanOrEqual(3);
        for (const it of seen) expect((it / full) ** 2, `${needs} ms`).toBeGreaterThan(0.499);
      }
  });

  it('does not mind a few late ones', () => {
    const sharp = sharpOf(2);
    for (let i = 0; i < 20; i++) for (const ms of [120, 60, 17, 17, 17, 17, 17, 17]) sharp.took(ms);
    expect(sharp.dots(true)).toBe(2);
  });

  it('is not fooled by something that only takes long the first time', () => {
    const sharp = sharpOf(2);
    for (const ms of [17, 400, 90, 60, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17, 17]) sharp.took(ms);
    expect(sharp.dots(true)).toBe(2);
  });

  it('stays sharp on a phone that saves its battery, and only shows 30 pictures a second', () => {
    const sharp = sharpOf(2);
    sharp.beat = 33.3;
    for (let i = 0; i < 400; i++) {
      sharp.took(33.3);
      expect(sharp.dots(true)).toBe(2);
    }
    expect(sharp.slow).toBe(false);
  });

  it('knows when this is no walk any more, whatever it does', () => {
    for (const [needs, slow] of [[17, false], [33, false], [60, false], [100, true], [500, true]] as const) {
      const sharp = sharpOf(2);
      card(sharp, 2, needs, 40);
      expect(sharp.slow, `${needs} ms`).toBe(slow);
    }
  });

  it('is sharp again after a moment when that has not helped, and stays that way', () => {
    // It has begun to save its battery since somebody came in.
    const sharp = sharpOf(2);
    const seen = Array.from({ length: 400 }, () => {
      sharp.took(33.3);
      return sharp.dots(true);
    });
    expect(steps(seen)).toEqual([2, 2 * Math.SQRT1_2, 2]);
    expect(seen.filter((it) => it < 2).length).toBeLessThanOrEqual(8);
  });

  it('remembers what it has found out when a phone gets turned, and starts again in a much larger window', () => {
    const sharp = sharpOf(2);
    card(sharp, 2, 32, 200);
    sharp.fit(2, 1.02e6);
    expect(sharp.dots(true)).toBeCloseTo(Math.SQRT2);
    sharp.fit(1, 3e6);
    expect(sharp.dots(true)).toBe(1);
  });
});
