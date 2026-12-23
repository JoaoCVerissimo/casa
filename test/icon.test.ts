import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ico, icon } from '../src/lib/icon';

describe('the icon in the tab', () => {
  it('is drawn at every size, and see-through at the corners', async () => {
    for (const size of [16, 32, 180]) {
      const { data, info } = await sharp(await icon(size)).raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height, info.channels]).toEqual([size, size, 4]);
      expect(data[3]).toBeLessThan(128);
      expect(data[((size / 2) * size + size / 2) * 4 + 3]).toBe(255);
    }
  });

  it('has wood right into the corners on a phone', async () => {
    const { data, info } = await sharp(await icon(180, '#3b2415')).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    expect([...data.subarray(0, 3)]).toEqual([0x3b, 0x24, 0x15]);
  });

  it('fits into one file with several sizes, and every one of them can be found again', async () => {
    const sizes = [16, 32, 48];
    const all = ico(await Promise.all(sizes.map(async (size) => ({ size, data: await icon(size) }))));
    expect([all.readUInt16LE(0), all.readUInt16LE(2), all.readUInt16LE(4)]).toEqual([0, 1, sizes.length]);
    let end = 6 + 16 * sizes.length;
    for (const [i, size] of sizes.entries()) {
      const line = 6 + 16 * i;
      const [long, at] = [all.readUInt32LE(line + 8), all.readUInt32LE(line + 12)];
      expect(at).toBe(end);
      end += long;
      const { width, format } = await sharp(all.subarray(at, end)).metadata();
      expect([all.readUInt8(line), width, format]).toEqual([size, size, 'png']);
    }
    expect(end).toBe(all.length);
  });
});
