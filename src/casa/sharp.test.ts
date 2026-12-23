import { describe, expect, it } from 'vitest';
import { Sharp } from './sharp';

/** A graphics card that needs so many milliseconds for a sharp picture, on a screen that shows sixty a second. */
const card = (sharp: Sharp, full: number, needs: number, pictures: number) => {
  for (let i = 0; i < pictures; i++) {
    const takes = needs * (sharp.dots(true) / full) ** 2;
    sharp.took(Math.max(1, Math.ceil(takes / (1000 / 60))) * (1000 / 60));
  }
};

describe('how sharp the picture is', () => {
  it('is as sharp as the screen when the graphics card keeps up', () => {
    const sharp = new Sharp(2);
    card(sharp, 2, 12, 400);
    expect(sharp.dots(true)).toBe(2);
  });

  it('gets coarser on the way until pictures are on time again, and never at rest', () => {
    const sharp = new Sharp(2);
    card(sharp, 2, 32, 200);
    expect(sharp.dots(true)).toBeGreaterThan(1.2);
    expect(sharp.dots(true)).toBeLessThan(1.45);
    expect(sharp.dots(false)).toBe(2);
  });

  it('does not mind a few late ones', () => {
    const sharp = new Sharp(2);
    for (let i = 0; i < 20; i++) for (const ms of [120, 60, 17, 17, 17, 17, 17, 17]) sharp.took(ms);
    expect(sharp.dots(true)).toBe(2);
  });

  it('goes as far as it may for a very slow one, and stays there', () => {
    const sharp = new Sharp(1);
    card(sharp, 1, 200, 400);
    expect(sharp.dots(true)).toBeCloseTo(0.64);
  });

  it('is sharp again when that has not helped', () => {
    const sharp = new Sharp(2);
    for (let i = 0; i < 400; i++) sharp.took(33.3);
    expect(sharp.dots(true)).toBe(2);
  });
});
