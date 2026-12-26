import { strFromU8, strToU8, unzipSync, unzlibSync, zipSync } from 'fflate';
import sharp, { type Sharp } from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLEANERS, heifNotes, riff } from './clean';
import { jpegInfo, join, segments } from './jpeg';
import { kindOf } from './kind';
import { chunks, encodePng, pngInfo, rgba as plainPng, samples } from './png';
import { behind, findBehind, room, solid, tuck, untuck } from './stash';

const WIDE = 97;
const HIGH = 61;
/** A picture with soft and hard parts, and with some transparency if asked for. */
const pixels = (n: 3 | 4) => Uint8Array.from({ length: WIDE * HIGH * n }, (_, i) => {
  const [x, y, c] = [Math.floor(i / n) % WIDE, Math.floor(i / n / WIDE), i % n];
  return c === 3 ? (x < 20 ? 0 : x < 40 ? 128 : 255) : (x * (c + 1) * 2 + y * 3 + (x > 50 && y > 30 ? 90 : 0)) & 255;
});
const from = (n: 3 | 4) => sharp(pixels(n), { raw: { width: WIDE, height: HIGH, channels: n } });
const note = { IFD0: { Make: 'Casa', Model: 'Test', Copyright: 'nobody' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 42/1 36/1', GPSLongitudeRef: 'W', GPSLongitude: '9/1 8/1 0/1' } };
const bytes = (b: Buffer) => new Uint8Array(b);
const raw = async (b: Uint8Array) => bytes(await sharp(b).raw().toBuffer());
const said = async (b: Uint8Array) => {
  const { exif, xmp, icc, orientation } = await sharp(b).metadata();
  return { exif: !!exif, xmp: !!xmp, icc: !!icc, orientation };
};
/** Everything that can be read in a file. A PNG may have packed its notes. */
const words = (b: Uint8Array, k: string) => {
  const packed = k === 'png' ? chunks(b).list.filter((it) => it.name === 'zTXt') : [];
  return [b, ...packed.map(({ from, to }) => unzlibSync(b.subarray(b.indexOf(0, from) + 2, to)))].map((it) => strFromU8(it, true)).join('\n');
};

const files: Record<string, Uint8Array> = {};
beforeAll(async () => {
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:source="here"/></rdf:RDF></x:xmpmeta>';
  const talk = (s: Sharp) => s.withExif(note).withXmp(xmp).withIccProfile('p3');
  files.jpeg = bytes(await talk(from(3)).jpeg({ quality: 82 }).toBuffer());
  files.turned = bytes(await from(3).withMetadata({ orientation: 6 }).jpeg({ quality: 60, chromaSubsampling: '4:4:4', progressive: true }).toBuffer());
  files.png = bytes(await talk(from(4)).png().toBuffer());
  files.webp = bytes(await talk(from(4)).webp({ lossless: true }).toBuffer());
  files.avif = bytes(await talk(from(3)).avif({ quality: 70 }).toBuffer());
});

describe('what a file is', () => {
  it('knows by its first bytes', () => {
    for (const k of ['jpeg', 'png', 'webp', 'avif']) expect(kindOf(files[k]!).id).toBe(k);
    expect(kindOf(strToU8('GIF89a...')).id).toBe('gif');
    expect(kindOf(strToU8('<?xml version="1.0"?>\n<!-- hi -->\n<svg xmlns="…">')).id).toBe('svg');
    expect(kindOf(strToU8('age-encryption.org/v1\n-> scrypt')).id).toBe('age');
    expect(kindOf(Uint8Array.from([0x49, 0x49, 0x2a, 0, 8]), 'IMG_1.CR2').id).toBe('raw');
    expect(kindOf(Uint8Array.from([0x49, 0x49, 0x2a, 0, 8]), 'scan.tif').id).toBe('tiff');
    expect(kindOf(strToU8('hello')).id).toBe('file');
  });
});

describe('a JPEG', () => {
  it('says how it was made', () => {
    expect(jpegInfo(files.jpeg!)).toMatchObject({ width: WIDE, height: HIGH, channels: 3, quality: 82, sampling: '4:2:0', progressive: false, turn: 1 });
    expect(jpegInfo(files.turned!)).toMatchObject({ quality: 60, sampling: '4:4:4', progressive: true, turn: 6 });
    expect(jpegInfo(files.jpeg!)!.profile!.length).toBeGreaterThan(300);
  });
  it('ends where it ends', () => {
    const more = join([files.jpeg!, strToU8('and a secret')]);
    expect(segments(more).end).toBe(files.jpeg!.length);
    expect(segments(join([files.turned!, [1, 2, 3]])).end).toBe(files.turned!.length);
  });
});

describe('cleaning', () => {
  it('takes away the notes, and not a single pixel', async () => {
    for (const k of ['jpeg', 'png', 'webp', 'avif'] as const) {
      const clean = CLEANERS[k]!(files[k]!);
      expect(await said(files[k]!), k).toMatchObject({ exif: true, xmp: true, icc: true });
      const after = await said(clean);
      expect(after.icc, k).toBe(true);
      expect(after.xmp && k !== 'avif', k).toBe(false);
      expect(after.exif && k !== 'avif', k).toBe(false);
      expect(await raw(clean), k).toEqual(await raw(files[k]!));
      for (const word of ['Casa', 'nobody', 'xmpmeta', 'dc:source']) {
        expect(words(files[k]!, k).includes(word), `${k} ${word}`).toBe(true);
        expect(words(clean, k).includes(word), `${k} ${word}`).toBe(false);
      }
    }
  });
  it('leaves a picture the right way up', async () => {
    const clean = CLEANERS.jpeg!(files.turned!);
    expect((await said(clean)).orientation).toBe(6);
    expect(await raw(clean)).toEqual(await raw(files.turned!));
  });
  it('drops what is behind the picture', () => {
    expect(CLEANERS.jpeg!(join([files.jpeg!, [1, 2, 3]])).length).toBe(CLEANERS.jpeg!(files.jpeg!).length);
    expect(CLEANERS.png!(join([files.png!, [1, 2, 3]])).length).toBe(CLEANERS.png!(files.png!).length);
  });
  it('finds its way through boxes and chunks', () => {
    expect(heifNotes(files.avif!).map((n) => n.kind).sort()).toEqual(['exif', 'xmp']);
    expect(riff(files.webp!).list.map((c) => c.name)).toContain('EXIF');
    expect(chunks(files.png!).list.at(-1)!.name).toBe('IEND');
  });
});

describe('a PNG', () => {
  it('can be read and written without a difference', async () => {
    const rgba = pixels(4);
    const file = new Uint8Array(await (await encodePng(rgba, WIDE, HIGH)).arrayBuffer());
    expect(pngInfo(file)).toMatchObject({ width: WIDE, height: HIGH, type: 6, bits: 8 });
    expect((await samples(file))!.data).toEqual(rgba);
    expect(await raw(file)).toEqual(rgba);
    const opaque = rgba.map((v, i) => (i % 4 === 3 ? 255 : v));
    const small = new Uint8Array(await (await encodePng(opaque, WIDE, HIGH)).arrayBuffer());
    expect(pngInfo(small)!.type).toBe(2);
    expect(await raw(small)).toEqual(opaque.filter((_, i) => i % 4 !== 3));
    // Four numbers for every pixel again, and its colour profile.
    expect(await plainPng(small)).toMatchObject({ width: WIDE, height: HIGH, data: opaque, profile: null });
    const profile = Uint8Array.from({ length: 600 }, (_, i) => i & 63);
    const wide = new Uint8Array(await (await encodePng(rgba, WIDE, HIGH, profile)).arrayBuffer());
    expect(await plainPng(wide)).toMatchObject({ data: rgba, profile });
    const { icc } = await sharp(await from(3).withIccProfile('p3').png().toBuffer()).metadata();
    const p3 = new Uint8Array(await (await encodePng(opaque, WIDE, HIGH, icc)).arrayBuffer());
    expect((await sharp(p3).metadata()).icc).toEqual(icc);
    // Others can read it, and I can read theirs, whatever filter they have used.
    for (const adaptiveFiltering of [true, false]) expect((await samples(bytes(await from(3).png({ adaptiveFiltering }).toBuffer())))!.data).toEqual(pixels(3));
  });
});

describe('hiding', () => {
  const zip = zipSync({ 'letter.txt': strToU8('Meet me at noon.'), 'more/ünï.bin': Uint8Array.from({ length: 5000 }, (_, i) => (i * 7919) & 255) });
  it('puts files behind any picture, and finds them again', () => {
    for (const k of ['jpeg', 'png', 'webp', 'avif']) {
      const both = behind(files[k]!, zip);
      expect(kindOf(both).id).toBe(k);
      expect(findBehind(both), k).toEqual(join([zip]));
      // It is a proper ZIP as it stands.
      expect(strFromU8(unzipSync(both)['letter.txt']!)).toBe('Meet me at noon.');
      expect(findBehind(files[k]!)).toBeNull();
    }
    expect(findBehind(zip)).toBeNull();
  });
  it('finds a ZIP that somebody else has put there without telling it', () => {
    expect(findBehind(join([files.jpeg!, zip]))).toEqual(join([zip]));
  });
  it('puts files into the pixels, and hardly changes them', async () => {
    for (const bits of [1, 2, 3, 4]) {
      const rgba = pixels(4);
      const space = room(solid(rgba), bits);
      const secret = Uint8Array.from({ length: space }, (_, i) => (i * 31 + 7) & 255);
      tuck(rgba, secret, bits);
      expect(untuck(rgba), `${bits} bits`).toEqual(secret);
      const before = pixels(4);
      expect(Math.max(...rgba.map((v, i) => Math.abs(v - before[i]!)))).toBeLessThanOrEqual(1 << bits);
      const file = new Uint8Array(await (await encodePng(rgba, WIDE, HIGH)).arrayBuffer());
      expect(untuck((await samples(file))!.data)).toEqual(secret);
      expect(() => tuck(pixels(4), new Uint8Array(space + 1), bits)).toThrow('fit');
    }
    expect(untuck(pixels(4))).toBeNull();
  });
});
