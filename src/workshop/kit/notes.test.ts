import { zipSync, strToU8 } from 'fflate';
import ExifReader from 'exifreader';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { mainColours } from './colours';
import { facts } from './facts';
import { join } from './jpeg';
import { kindOf } from './kind';
import { cameraName, dated, doubt, everything, inDegrees, know, sections, story, telling, timed, towards, when } from './notes';

const plate = (w: number, h: number, channels: 3 | 4 = 3) => sharp({ create: { width: w, height: h, channels, background: channels === 4 ? { r: 200, g: 90, b: 30, alpha: 0.5 } : '#c85a1e' } });
const u8 = (b: Buffer) => new Uint8Array(b);
const about = (b: Uint8Array) => facts(b, kindOf(b));

describe('what a picture is made of', () => {
  it('reads it out of every format', async () => {
    expect(about(u8(await plate(300, 200).jpeg({ quality: 71 }).toBuffer()))).toMatchObject({ width: 300, height: 200, bits: 8, clear: false, frames: 1, lossy: true });
    expect(about(u8(await plate(300, 200, 4).png().toBuffer()))).toMatchObject({ width: 300, height: 200, clear: true, lossy: false });
    expect(about(u8(await plate(300, 200).webp({ lossless: true }).toBuffer()))).toMatchObject({ width: 300, height: 200, clear: false, lossy: false });
    expect(about(u8(await plate(300, 200).webp().toBuffer()))).toMatchObject({ width: 300, height: 200, lossy: true });
    expect(about(u8(await plate(300, 200, 4).webp().toBuffer()))).toMatchObject({ width: 300, height: 200, clear: true });
    expect(about(u8(await plate(300, 200, 4).avif().toBuffer()))).toMatchObject({ width: 300, height: 200, clear: true });
    expect(about(u8(await plate(300, 200).avif().toBuffer()))).toMatchObject({ clear: false });
    expect(about(u8(await plate(300, 200).tiff({ compression: 'lzw' }).toBuffer()))).toMatchObject({ width: 300, height: 200, bits: 8, clear: false, frames: 1, lossy: false });
    expect(about(u8(await plate(300, 200).toColourspace('rgb16').png().toBuffer()))).toMatchObject({ bits: 16 });
  });
  it('counts the pictures of a film', async () => {
    const frames = await Promise.all(['#a00', '#0a0', '#00a'].map((c) => sharp({ create: { width: 40, height: 30, channels: 3, background: c } }).png().toBuffer()));
    const film = () => sharp(frames, { join: { animated: true } });
    for (const b of [await film().gif({ delay: [100, 200, 300] }).toBuffer(), await film().webp({ delay: [100, 200, 300] }).toBuffer()]) {
      const it = about(u8(b));
      expect(it).toMatchObject({ width: 40, height: 30, frames: 3 });
      expect(it.seconds).toBeCloseTo(0.6);
    }
    // Nobody plays a picture for a hundredth of a second. Browsers take a tenth.
    expect(about(u8(await film().gif({ delay: [10, 0, 200] }).toBuffer())).seconds).toBeCloseTo(0.4);
  });
  it('notices what comes after the end', async () => {
    const zip = zipSync({ 'a.txt': strToU8('hello') });
    for (const b of [await plate(9, 9).jpeg().toBuffer(), await plate(9, 9).png().toBuffer(), await plate(9, 9).gif().toBuffer(), await plate(9, 9).webp().toBuffer()]) expect(about(join([u8(b), zip])).end).toBe(b.length);
  });
  it('notices when its end is missing, and does not say so about a whole one', async () => {
    const film = () => sharp(Buffer.alloc(30 * 60 * 3, 90), { raw: { width: 30, height: 60, channels: 3, pageHeight: 20 } });
    const noise = () => sharp(Uint8Array.from({ length: 300 * 200 * 3 }, (_, i) => (i * i * 31) >> 5), { raw: { width: 300, height: 200, channels: 3 } });
    const all = {
      jpeg: await noise().withExif({ IFD0: { Make: 'Casa' } }).jpeg().toBuffer(), layers: await noise().jpeg({ progressive: true }).toBuffer(), png: await noise().png().toBuffer(), webp: await noise().webp().toBuffer(),
      gif: await noise().gif().toBuffer(), film: await film().gif({ delay: [100, 200, 300] }).toBuffer(), moving: await film().webp({ delay: [100, 200, 300] }).toBuffer(),
      avif: await noise().avif().toBuffer(), tiff: await noise().tiff({ compression: 'lzw' }).toBuffer(), tiles: await noise().tiff({ compression: 'deflate', tile: true }).toBuffer(),
    };
    const zip = zipSync({ 'a.txt': strToU8('hello') });
    for (const [name, b] of Object.entries(all)) {
      expect(about(u8(b)).cut, name).toBe(false);
      // What somebody has put behind it does not make it half a picture.
      expect(about(join([u8(b), zip])).cut, name).toBe(false);
      for (const part of [0.1, 0.6, 0.9, 0.999]) expect(about(u8(b.subarray(0, Math.max(40, Math.floor(b.length * part))))), `${name}, ${part * 100}%`).toMatchObject({ cut: true, end: null });
      // The last byte of a TIFF need not have anything to do with the picture.
      if (!name.startsWith('ti')) expect(about(u8(b.subarray(0, -1))).cut, name).toBe(true);
    }
    // Some PNGs are broken in the middle, and that is something else.
    const odd = u8(all.png).slice();
    odd.fill(1, 33, 41);
    expect(about(odd).cut).toBe(false);
  });
  it('does not mind when half of it is missing', async () => {
    for (const b of [await plate(300, 200).jpeg().toBuffer(), await plate(300, 200, 4).avif().toBuffer(), await plate(300, 200).tiff().toBuffer(), await plate(30, 20).gif().toBuffer()]) for (let n = 12; n < b.length; n += 37) expect(() => about(u8(b.subarray(0, n)))).not.toThrow();
  });
});

describe('what a picture says', () => {
  const exif = {
    IFD0: { Make: 'Canon', Model: 'Canon EOS R5', Artist: 'Ana', DateTime: '2025:06:13 09:00:00', Software: 'Darkroom 4' },
    IFD2: { DateTimeOriginal: '2025:06:12 18:42:07', OffsetTimeOriginal: '+01:00', ExposureTime: '1/1250', FNumber: '18/10', ISOSpeedRatings: '64', BodySerialNumber: '0123' },
    IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 42/1 3012/100', GPSLongitudeRef: 'W', GPSLongitude: '9/1 8/1 1840/100', GPSImgDirectionRef: 'T', GPSImgDirection: '2715/10', GPSAltitudeRef: '0', GPSAltitude: '312/10' },
  };
  it('tells it in plain words', async () => {
    const b = await plate(300, 200).withExif(exif).jpeg().toBuffer();
    const tags = await ExifReader.load(u8(b).buffer, { expanded: true, includeUnknown: true, async: true });
    const known = know(tags);
    expect(known).toMatchObject({ camera: 'Canon EOS R5', owner: 'Ana', serial: '0123', ai: null });
    expect(known.place!.lat).toBeCloseTo(38.70837, 4);
    expect(known.place!.lon).toBeCloseTo(-9.13844, 4);
    const text = story(known, { drawing: false, name: 'a.jpg', extra: 0, notes: 20 }).join(' ');
    expect(text).toContain('A photo, taken with a Canon EOS R5 on Thursday, 12 June 2025 at 18:42.');
    expect(text).toContain('It knows exactly where that was.');
    const all = Object.fromEntries(sections(tags, known).flatMap((s) => s.rows.map((r) => [`${s.name}/${r.name}`, r.value])));
    expect(all).toMatchObject({ 'Where/Looking': 'West (272°)', 'Where/Height': '31.2 metres above the sea', 'With what/Exposure': '1/1250 s', 'When/Taken': 'Thursday, 12 June 2025, 18:42 (UTC+01:00)', 'Programs/Software': 'Darkroom 4', 'With what/Aperture': 'f/1.8' });
    expect(everything(tags).length).toBeGreaterThan(20);
    expect(telling(everything(tags)).map((r) => r.name)).toEqual(expect.arrayContaining(['Artist', 'GPSLatitude', 'BodySerialNumber']));
    const scan = ExifReader.load(u8(await plate(30, 20).tiff().toBuffer()).buffer, { expanded: true, includeUnknown: true });
    expect(telling(everything(scan))).toEqual([]);
  });
  it('finds nothing where there is nothing', async () => {
    const tags = ExifReader.load(u8(await plate(30, 20).png().toBuffer()).buffer, { expanded: true });
    expect(sections(tags, know(tags))).toEqual([]);
    expect(story(know(tags), { drawing: false, name: 'a.png', extra: 0, notes: 0 })[0]).toContain('keeps everything to itself');
  });
  it('does not promise that the original has no place, if a phone may have taken it out', async () => {
    const tags = ExifReader.load(u8(await plate(30, 20).jpeg().toBuffer()).buffer, { expanded: true });
    const [none, phone] = [know(tags), { phone: true, apple: false }];
    expect(doubt(none, 'jpeg', phone)).toMatch(/the original may still know where that was\.$/);
    expect(doubt(none, 'heic', { phone: true, apple: true })).toContain('On an iPhone there is a switch for it');
    // With a mouse there is no phone in between, a place that is there has not been taken out, and nobody takes one out of a drawing.
    expect(doubt(none, 'jpeg', { phone: false, apple: true })).toBe('');
    expect(doubt({ ...none, place: { lat: 38.7, lon: -9.1 } }, 'jpeg', phone)).toBe('');
    for (const kind of ['png', 'svg', 'webp']) expect(doubt(none, kind, phone)).toBe('');
  });
  it('spells names, dates and places', () => {
    expect(cameraName('Canon', 'Canon EOS R5')).toBe('Canon EOS R5');
    expect(cameraName('NIKON CORPORATION', 'NIKON D850')).toBe('Nikon D850');
    expect(cameraName('Apple', 'iPhone 14 Pro')).toBe('iPhone 14 Pro');
    expect(cameraName('SONY', 'ILCE-7M4')).toBe('SONY ILCE-7M4');
    expect(when('0000:00:00 00:00:00')).toBeNull();
    expect([dated(when('2025-06-12T18:42:07')!), timed(when('2025:06:12 18:42:07')!)]).toEqual(['Thursday, 12 June 2025', '18:42']);
    expect(inDegrees(-9.138444, ['E', 'W'])).toBe('9°08′18.4″ W');
    expect([towards(0), towards(271.5), towards(359), towards(-45)]).toEqual(['north', 'west', 'north', 'north-west']);
  });
});

describe('colours', () => {
  it('finds the ones that matter', () => {
    const px = new Uint8Array(300 * 4);
    for (let i = 0; i < 300; i++) px.set(i < 200 ? [200, 30, 30, 255] : i < 290 ? [20, 40, 160, 255] : [255, 255, 255, 0], i * 4);
    const it = mainColours(px);
    expect(it.map((s) => s.hex)).toEqual(['#c81e1e', '#1428a0']);
    expect(it[0]!.share).toBeCloseTo(200 / 290);
  });
});
