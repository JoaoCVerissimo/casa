import { describe, expect, it } from 'vitest';
import { fit, GRIPS, inside, largest, mirrored, move, pull, reshape, turned, whole, type Box, type Field } from './frame';
import { dice } from '../../lib/dice';

const flat: Field = { w: 4000, h: 3000, angle: 0 };
const all: Field[] = [flat, { ...flat, angle: 7.3 }, { ...flat, angle: -15 }, { w: 900, h: 2100, angle: 12 }];

describe('the frame', () => {
  it('takes all it can get', () => {
    expect(largest(flat, 1)).toEqual({ x: 500, y: 0, w: 3000, h: 3000 });
    expect(largest(flat, 4 / 3)).toMatchObject({ w: 4000, h: 3000 });
    const { w, h } = largest(all[1]!, 4 / 3);
    expect(w).toBeLessThan(4000);
    expect(w / h).toBeCloseTo(4 / 3);
    expect(inside({ x: 0, y: 0, w: 4000, h: 3000 }, all[1]!)).toBe(false);
  });
  it('never leaves the picture, whatever somebody does with it', () => {
    const random = dice(4);
    for (const field of all) {
      let box: Box = largest(field, 1);
      for (let i = 0; i < 1500; i++) {
        const [dx, dy] = [(random() - 0.5) * 2400, (random() - 0.5) * 2400];
        const ratio = random() < 0.5 ? null : box.w / box.h;
        const now = random() < 0.4 ? move(box, dx, dy, field) : pull(box, GRIPS[Math.floor(random() * 8)]!, dx, dy, field, ratio, 40);
        expect(inside(now, field)).toBe(true);
        expect(Math.min(now.w, now.h)).toBeGreaterThan(20);
        expect(inside(whole(now, field), field)).toBe(true);
        if (ratio) expect(now.w / now.h).toBeCloseTo(ratio, 4);
        box = Math.min(now.w, now.h) < 60 ? largest(field, 0.5 + random()) : now;
      }
    }
  });
  it('pulls one side, and leaves the others alone', () => {
    const box = { x: 1000, y: 1000, w: 800, h: 600 };
    expect(pull(box, [-1, 0], -200, 999, flat, null)).toEqual({ x: 800, y: 1000, w: 1000, h: 600 });
    expect(pull(box, [1, 1], 100, -100, flat, null)).toEqual({ x: 1000, y: 1000, w: 900, h: 500 });
    expect(pull(box, [1, 0], 9999, 0, flat, null)).toMatchObject({ x: 1000 });
    expect(pull(box, [1, 0], 9999, 0, flat, null).w).toBeCloseTo(3000, 3);
    // With a fixed shape the other corner stays where it is.
    const large = pull(box, [-1, -1], -400, 0, flat, 4 / 3);
    expect([large.x + large.w, large.y + large.h, large.w]).toEqual([1800, 1600, 1200]);
  });
  it('slides along the edge', () => {
    const box = { x: 100, y: 100, w: 500, h: 500 };
    const it = move(box, -900, 250, flat);
    expect(it.x).toBeCloseTo(0, 3);
    expect(it.y).toBe(350);
  });
  it('comes back in when the picture turns below it', () => {
    const corner = { x: 0, y: 0, w: 1500, h: 1500 };
    for (const field of all.slice(1, 3)) {
      const it = fit(corner, field);
      expect(inside(it, field)).toBe(true);
      expect(it.w).toBeGreaterThan(1400);
    }
  });
  it('changes its shape without jumping', () => {
    const it = reshape({ x: 1000, y: 1000, w: 900, h: 400 }, 1, flat);
    expect([it.w, it.h]).toEqual([600, 600]);
    expect([it.x + 300, it.y + 300]).toEqual([1450, 1200]);
  });
  it('turns along', () => {
    let box: Box = { x: 100, y: 200, w: 300, h: 400 };
    let field = flat;
    for (let i = 0; i < 4; i++) {
      box = turned(box, field);
      field = { w: field.h, h: field.w, angle: 0 };
      if (i === 0) expect(box).toEqual({ x: 2400, y: 100, w: 400, h: 300 });
    }
    expect(box).toEqual({ x: 100, y: 200, w: 300, h: 400 });
    expect(mirrored(box, flat)).toEqual({ x: 3600, y: 200, w: 300, h: 400 });
  });
});
