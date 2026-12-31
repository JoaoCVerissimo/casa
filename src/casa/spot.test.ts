import { describe, expect, it } from 'vitest';
import { fading, spot } from './spot';

const STOPS = [[0, 1], [0.25, 0.4], [1, 0]] as const;
const at = (pixels: Uint8Array, size: number, x: number, y: number) => [...pixels.slice((y * size + x) * 4, (y * size + x) * 4 + 4)];

describe('a spot that gets thinner towards its edge', () => {
  it('is white everywhere, even where there is nothing left of it', () => {
    const it = fading(64, STOPS);
    expect(it).toHaveLength(64 * 64 * 4);
    expect(it.filter((v, i) => i % 4 < 3 && v !== 255)).toHaveLength(0);
  });

  it('has as much in every place as it was told to', () => {
    const it = fading(65, STOPS);
    expect(at(it, 65, 32, 32)[3]).toBe(255);
    // An eighth and five eighths of the way out: half of the first piece, and half of the second.
    expect(at(it, 65, 36, 32)[3]).toBeCloseTo(255 * 0.7, -1);
    expect(at(it, 65, 52, 32)[3]).toBeCloseTo(255 * 0.2, -1);
    expect(at(it, 65, 0, 0)[3]).toBe(0);
    expect(at(it, 65, 64, 32)[3]).toBeLessThan(4);
  });

  it('is round, and never gets thicker on the way out', () => {
    const it = fading(32, STOPS);
    for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) expect(at(it, 32, x, y)).toEqual(at(it, 32, 31 - y, x));
    for (let x = 17; x < 32; x++) expect(at(it, 32, x, 16)[3]).toBeLessThanOrEqual(at(it, 32, x - 1, 16)[3]!);
  });

  it('is smooth from close by and from far away', () => {
    const map = spot(16, STOPS);
    expect(map).toMatchObject({ generateMipmaps: true, image: { width: 16, height: 16 } });
    expect(map.version).toBeGreaterThan(0);
  });
});
