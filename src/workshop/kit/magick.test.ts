import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HALF } from './facts';
import { checked, convert, cut, frames, pixels, preview, roundOff, start, strip, type Cut, type KindId, type Raw, type Wish } from './magick';
import { profileName, srgb } from './profile';

const WIDE = 120;
const HIGH = 80;
const noise = (n: 3 | 4) => Uint8Array.from({ length: WIDE * HIGH * n }, (_, i) => {
  const [x, y, c] = [Math.floor(i / n) % WIDE, Math.floor(i / n / WIDE), i % n];
  return c === 3 ? (x < 12 ? x * 20 : 255) : Math.round(Math.sin(x / (7 + c * 3)) * 60 + Math.cos(y / 11) * 60 + 128);
});
const from = (n: 3 | 4) => sharp(noise(n), { raw: { width: WIDE, height: HIGH, channels: n } });
const raw = (b: Uint8Array, kind: KindId, name = `it.${kind}`): Raw => ({ bytes: new Uint8Array(b), kind, name });
const exact = (to: KindId): Wish => ({ to, exact: true, quality: 95 });
const rgba = (b: Uint8Array) => sharp(b).ensureAlpha().raw().toBuffer();
const plan = (it: Partial<Cut>): Cut => ({ mirror: false, turns: 0, angle: 0, x: 0, y: 0, w: WIDE, h: HIGH, round: false, ...it });

let png: Uint8Array;
let clear: Uint8Array;
beforeAll(async () => {
  await start(readFileSync(createRequire(import.meta.url).resolve('@imagemagick/magick-wasm/magick.wasm')));
  png = await from(3).withExif({ IFD0: { Make: 'Casa' } }).withIccProfile('p3').png().toBuffer();
  clear = await from(4).png().toBuffer();
});

describe('ImageMagick', () => {
  it('keeps every pixel when it says so', () => {
    for (const source of [png, clear]) {
      const before = pixels(raw(source, 'png'));
      for (const to of ['png', 'webp', 'avif', 'jxl', 'tiff'] as const) {
        const after = pixels(raw(convert(raw(source, 'png'), exact(to)), to));
        expect([after.width, after.height], to).toEqual([WIDE, HIGH]);
        // Whatever is under something you cannot see may differ.
        const worst = before.data.reduce((most, v, i) => (before.data[i | 3] ? Math.max(most, Math.abs(v - after.data[i]!)) : most), 0);
        expect(worst, to).toBe(0);
        // A profile stays. Without one it is sRGB, and some formats like to say so.
        if (before.profile) expect(profileName(after.profile!), to).toBe(profileName(before.profile));
      }
    }
  });
  it('looks again, to be sure', async () => {
    // Two colours only need one bit, and that must not confuse anybody.
    const two = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#285aa0' } }).composite([{ input: { create: { width: 10, height: 10, channels: 3, background: '#ffd34d' } }, left: 3, top: 5 }]).gif().toBuffer();
    for (const [source, kind] of [[png, 'png'], [clear, 'png'], [two, 'gif']] as const) {
      expect(pixels(raw(source, kind)).data.length).toBe(kind === 'gif' ? 40 * 20 * 4 : WIDE * HIGH * 4);
      for (const to of ['png', 'webp', 'avif', 'jxl', 'tiff'] as const) if (!(kind === 'gif' && (to === 'webp' || to === 'tiff'))) expect(checked(raw(source, kind), exact(to)).same, `${kind} ${to}`).toBe(true);
    }
    expect(checked(raw(png, 'png'), exact('bmp')).same).toBe(true);
    expect(checked(raw(png, 'png'), exact('jpeg')).same).toBeNull();
    expect(checked(raw(png, 'png'), { to: 'webp', exact: false, quality: 80 }).same).toBeNull();
  });
  it('does not say that every pixel is the same when it only looked at half of each', async () => {
    const deep = Uint16Array.from({ length: WIDE * HIGH * 3 }, (_, i) => (i * 40_503) & 0xffff);
    const scan = () => sharp(deep, { raw: { width: WIDE, height: HIGH, channels: 3 } }).toColourspace('rgb16');
    for (const [b, kind] of [[await scan().png().toBuffer(), 'png'], [await scan().tiff({ compression: 'lzw' }).toBuffer(), 'tiff']] as const)
      for (const to of ['png', 'webp', 'jxl'] as const) {
        const { data, same } = checked(raw(b, kind), exact(to));
        expect(same, `${kind} ${to}`).toBeNull();
        // In here nothing has more than 256 values, whatever the file says about itself.
        if (to === 'png') expect(new Set(new Uint16Array(new Uint8Array(await sharp(data).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer()).buffer)).size).toBeLessThanOrEqual(256);
      }
    // Nobody knows how many bits this one had.
    expect(checked(raw(convert(raw(png, 'png'), exact('jxl')), 'jxl'), exact('png')).same).toBeNull();
  });
  it('says in plain words that half of a picture is missing', async () => {
    const loud = vi.spyOn(console, 'info').mockImplementation(() => {});
    const all = { png, webp: await from(3).webp().toBuffer(), gif: await from(3).gif().toBuffer(), tiff: await from(3).tiff({ compression: 'lzw' }).toBuffer(), avif: await from(3).avif().toBuffer() };
    for (const [kind, b] of Object.entries(all) as [KindId, Uint8Array][]) {
      expect(() => checked(raw(b, kind), exact('png')), kind).not.toThrow();
      const half = raw(b.subarray(0, Math.floor(b.length * 0.6)), kind);
      for (const job of [() => checked(half, exact('png')), () => pixels(half), () => strip(half), () => cut(half, plan({}), exact('png'))]) expect(job, kind).toThrow(HALF);
    }
    // What it says itself is still there for whoever looks for it.
    expect(String(loud.mock.calls[0]![0])).toMatch(/@ error\//);
    // A JPEG opens all the same, and both are missing the same half then. That is no reason to call them equal.
    const jpeg = await from(3).jpeg().toBuffer();
    expect(checked(raw(jpeg, 'jpeg'), exact('png')).same).toBe(true);
    expect(checked(raw(jpeg.subarray(0, Math.floor(jpeg.length * 0.6)), 'jpeg'), exact('png')).same).toBeNull();
    // And some are only broken.
    const odd = new Uint8Array(png);
    odd.fill(1, 33, 41);
    expect(() => pixels(raw(odd, 'png'))).toThrow('It may be damaged');
    loud.mockRestore();
  });
  it('takes a moving picture apart', async () => {
    const reel = await sharp(Buffer.concat([0, 90, 180].map((v) => Buffer.alloc(30 * 20 * 3, v))), { raw: { width: 30, height: 60, channels: 3, pageHeight: 20 } }).gif({ delay: [200, 10, 500] }).toBuffer();
    const it = frames(raw(reel, 'gif'));
    expect([it.width, it.height, it.frames.length]).toEqual([30, 20, 3]);
    // Browsers play what is too short for them slower.
    expect(it.frames.map((f) => f.seconds)).toEqual([0.2, 0.1, 0.5]);
    expect(it.frames.map((f) => f.data[0]!)).toEqual([0, 90, 180]);
  });
  it('comes close when it cannot', () => {
    const before = pixels(raw(png, 'png')).data;
    for (const to of ['jpeg', 'webp', 'avif', 'bmp', 'gif'] as const) {
      const after = pixels(raw(convert(raw(png, 'png'), { to, exact: false, quality: 92 }), to)).data;
      const mean = before.reduce((sum, v, i) => sum + Math.abs(v - after[i]!), 0) / before.length;
      expect(mean, to).toBeLessThan(to === 'gif' ? 16 : 2);
    }
  });
  it('turns what is see-through white where it has to', async () => {
    const out = await rgba(convert(raw(clear, 'png'), { to: 'jpeg', exact: false, quality: 95 }));
    expect([...out.subarray(0, 4)].every((v) => v > 245)).toBe(true);
  });
  it('knows which way is up', async () => {
    const turned = await from(3).withMetadata({ orientation: 6 }).jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toBuffer();
    const out = convert(raw(turned, 'jpeg'), exact('png'));
    const now = await sharp(out).metadata();
    expect([now.width, now.height, now.orientation ?? 1]).toEqual([HIGH, WIDE, 1]);
  });
  it('makes icons, and reads the largest one', async () => {
    const big = await from(3).resize(600, 600, { fit: 'fill' }).png().toBuffer();
    const icon = convert(raw(big, 'png'), exact('ico'));
    expect(pixels(raw(icon, 'ico'))).toMatchObject({ width: 256, height: 256 });
  });
  it('keeps a film a film', async () => {
    const frame = (c: string) => sharp({ create: { width: 40, height: 30, channels: 3, background: c } }).png().toBuffer();
    const film = await sharp(await Promise.all(['#a00', '#0a0', '#00a'].map(frame)), { join: { animated: true } }).gif({ delay: [100, 200, 300] }).toBuffer();
    const out = await sharp(convert(raw(film, 'gif'), exact('webp')), { animated: true }).metadata();
    expect(out).toMatchObject({ pages: 3, delay: [100, 200, 300] });
  });
  it('turns ink into light', async () => {
    const ink = await from(3).toColourspace('cmyk').withIccProfile('cmyk').jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toBuffer();
    expect((await sharp(ink).metadata()).channels).toBe(4);
    const out = await sharp(convert(raw(ink, 'jpeg'), exact('png'))).metadata();
    expect([out.space, out.channels]).toEqual(['srgb', 3]);
  });
  it('forgets everything but the picture', async () => {
    const tiff = await from(3).withExif({ IFD0: { Make: 'Casa' } }).withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/">Casa</x:xmpmeta>').withIccProfile('p3').tiff().toBuffer();
    expect(Buffer.from(tiff).includes('Casa')).toBe(true);
    const out = strip(raw(tiff, 'tiff'));
    expect(Buffer.from(out).includes('Casa')).toBe(false);
    expect(pixels(raw(out, 'tiff'))).toEqual(pixels(raw(tiff, 'tiff')));
  });
  it('cleans a moving picture without losing one of its pictures, or a dot in them', async () => {
    const reel = await sharp(Buffer.concat([7, 90, 180].map((v) => Buffer.from(noise(3).map((n) => (n >> 5) * 30 + (v >> 4))))), { raw: { width: WIDE, height: HIGH * 3, channels: 3, pageHeight: HIGH } }).gif({ delay: [200, 100, 500], dither: 0 }).toBuffer();
    const out = strip(raw(reel, 'gif'));
    expect(frames(raw(out, 'gif'))).toEqual(frames(raw(reel, 'gif')));
    const dots = async (b: Uint8Array) => new Uint8Array(await sharp(b, { animated: true }).removeAlpha().raw().toBuffer());
    expect(await dots(out)).toEqual(await dots(reel));
  });
  it('makes a small one to look at', async () => {
    const big = await from(3).resize(3000, 2000).png().toBuffer();
    const small = preview(raw(big, 'png'), 1000);
    expect([small.width, small.height, small.mime]).toEqual([3000, 2000, 'image/jpeg']);
    expect((await sharp(small.data).metadata()).width).toBe(1000);
  });
});

describe('cutting', () => {
  it('takes exactly the piece it was asked for', async () => {
    const out = cut(raw(png, 'png'), plan({ x: 17, y: 5, w: 60, h: 41 }), exact('png'));
    const want = await sharp(png).extract({ left: 17, top: 5, width: 60, height: 41 }).raw().toBuffer();
    expect(new Uint8Array(await sharp(out).raw().toBuffer())).toEqual(new Uint8Array(want));
  });
  it('mirrors first, then turns, then cuts', async () => {
    const out = cut(raw(png, 'png'), plan({ mirror: true, turns: 1, x: 4, y: 9, w: 50, h: 70 }), exact('png'));
    const turned = await sharp(await sharp(await sharp(png).flop().png().toBuffer()).rotate(90).png().toBuffer()).extract({ left: 4, top: 9, width: 50, height: 70 }).raw().toBuffer();
    expect(new Uint8Array(await sharp(out).raw().toBuffer())).toEqual(new Uint8Array(turned));
  });
  it('straightens around the middle', async () => {
    // A red dot to the right of the middle goes down when the picture turns right.
    const dot = await sharp({ create: { width: 200, height: 200, channels: 3, background: '#fff' } }).composite([{ input: { create: { width: 6, height: 6, channels: 3, background: '#f00' } }, left: 157, top: 97 }]).png().toBuffer();
    const out = await sharp(cut(raw(dot, 'png'), plan({ angle: 15, x: 20, y: 30, w: 160, h: 140 }), exact('png'))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([out.info.width, out.info.height]).toEqual([160, 140]);
    let [x, y, n] = [0, 0, 0];
    for (let i = 0; i < out.data.length; i += 3) if (out.data[i + 1]! < 128) [x, y, n] = [x + ((i / 3) % 160) + 0.5, y + Math.floor(i / 3 / 160) + 0.5, n + 1];
    expect(x / n).toBeCloseTo(100 + 60 * Math.cos(Math.PI / 12) - 20, 0);
    expect(y / n).toBeCloseTo(100 + 60 * Math.sin(Math.PI / 12) - 30, 0);
  });
  it('resizes, and cuts circles', async () => {
    const out = cut(raw(png, 'png'), plan({ x: 20, w: 80, size: [400, 400], round: true }), exact('png'));
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height, info.channels]).toEqual([400, 400, 4]);
    const alpha = (x: number, y: number) => data[(y * 400 + x) * 4 + 3];
    expect([alpha(0, 0), alpha(200, 200), alpha(200, 1), alpha(399, 399)]).toEqual([0, 255, 255, 0]);
    expect((await sharp(out).metadata()).icc).toBeTruthy();
  });
  it('does not give away what was cut off', async () => {
    // A block of notes with a small preview in it, the way cameras write them.
    const thumb = await from(3).resize(16).jpeg().toBuffer();
    const b = new Uint8Array(6 + 8 + 2 + 12 + 4 + 2 + 24 + 4 + thumb.length);
    b.set([0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8]);
    const v = new DataView(b.buffer, 6);
    const entry = (at: number, tag: number, type: number, value: number) => (v.setUint16(at, tag), v.setUint16(at + 2, type), v.setUint32(at + 4, 1), type === 3 ? v.setUint16(at + 8, value) : v.setUint32(at + 8, value));
    v.setUint16(8, 1);
    entry(10, 0x0112, 3, 1);
    v.setUint32(22, 26);
    v.setUint16(26, 2);
    entry(28, 0x0201, 4, 56);
    entry(40, 0x0202, 4, thumb.length);
    b.set(thumb, 6 + 56);
    const jpeg = new Uint8Array(await sharp(png).jpeg().toBuffer());
    const both = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, (b.length + 2) >> 8, (b.length + 2) & 255, ...b, ...jpeg.subarray(2)]);
    const holds = (x: Uint8Array) => Buffer.from(x).includes(thumb);
    expect(holds(both)).toBe(true);
    expect((await sharp(both).metadata()).exif).toBeTruthy();
    for (const round of [false, true]) {
      const out = cut(raw(both, 'jpeg'), plan({ w: 60, h: 40, round }), { to: 'jpeg', exact: false, quality: 95 });
      expect(holds(out)).toBe(false);
      expect((await sharp(out).metadata()).exif).toBeTruthy();
    }
  });
  it('has a soft edge', () => {
    const it = new Uint8Array(100 * 60 * 4).fill(255);
    roundOff(it, 100, 60);
    const sum = it.reduce((s, v, i) => (i % 4 === 3 ? s + v / 255 : s), 0);
    expect(sum / (Math.PI * 50 * 30)).toBeCloseTo(1, 2);
  });
});

describe('the profile I wrote', () => {
  it('means the same as sRGB', async () => {
    expect(profileName(srgb())).toBe('sRGB');
    const with3 = await sharp(png).metadata();
    expect(profileName(new Uint8Array(with3.icc!))).toMatch(/P3/);
  });
});
