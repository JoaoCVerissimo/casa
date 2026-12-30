import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { greyJpeg } from './grey';
import { jpegInfo } from './jpeg';

/** A picture with soft and with hard parts in it, and some noise. */
const picture = (w: number, h: number) => Uint8Array.from({ length: w * h }, (_, i) => {
  const [x, y] = [i % w, Math.floor(i / w)];
  return Math.min(255, Math.max(0, 128 + 90 * Math.sin(x / 11) * Math.cos(y / 17) + ((x >> 4) + (y >> 4)) % 2 * 24 + ((i * 7919) % 13) - 6));
});
const off = (a: Uint8Array, b: Uint8Array) => a.reduce((n, v, i) => n + Math.abs(v - b[i]!), 0) / a.length;

describe('a JPEG that is only grey', () => {
  it.each([[160, 120], [161, 123], [1, 1], [7, 40]])('can be read by others, %i by %i', async (w, h) => {
    const plain = picture(w, h);
    const made = greyJpeg(plain, w, h, 92);
    expect(jpegInfo(made)).toMatchObject({ width: w, height: h, channels: 1, bits: 8, quality: 92 });
    const { data, info } = await sharp(made).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([w, h]);
    const grey = info.channels === 1 ? data : data.filter((_, i) => i % info.channels === 0);
    expect(off(plain, new Uint8Array(grey))).toBeLessThan(2.5);
  });

  it('is as small as the ones that others make, and smaller when it may be worse', async () => {
    const [w, h] = [640, 480];
    const plain = picture(w, h);
    const theirs = await sharp(plain, { raw: { width: w, height: h, channels: 1 } }).toColourspace('b-w').jpeg({ quality: 75, optimiseCoding: false }).toBuffer();
    const mine = greyJpeg(plain, w, h, 75);
    expect(mine.length / theirs.length).toBeGreaterThan(0.95);
    expect(mine.length / theirs.length).toBeLessThan(1.05);
    expect(greyJpeg(plain, w, h, 40).length).toBeLessThan(mine.length * 0.8);
  });

  it('gets through a whole scan before anybody gets bored', () => {
    const [w, h] = [1240, 1754];
    const plain = picture(w, h);
    const from = performance.now();
    greyJpeg(plain, w, h, 70);
    expect(performance.now() - from).toBeLessThan(1500);
  });
});
