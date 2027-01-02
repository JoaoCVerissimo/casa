import ExifReader from 'exifreader';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { cleanable } from './clean';
import { facts } from './facts';
import { join } from './jpeg';
import { KINDS } from './kind';
import { everything, telling } from './notes';
import { cleanTiff, tiffPages } from './tiff';

const WIDE = 160;
const HIGH = 120;
/** Three colours with 16 bits each, and nearly every value is there only once. */
const deep = Uint16Array.from({ length: WIDE * HIGH * 3 }, (_, i) => (i * 40_503) & 0xffff);
const scan = () => sharp(deep, { raw: { width: WIDE, height: HIGH, channels: 3 } }).toColourspace('rgb16');
/** Somewhere in the middle of the South Atlantic. */
const note = { IFD0: { Make: 'Casa', Model: 'Test', Artist: 'Nobody' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '30/1 0/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '15/1 0/1 0/1' } };
const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:source="Casa"/></rdf:RDF></x:xmpmeta>';
const u8 = (b: Uint8Array) => new Uint8Array(b);
const values = async (b: Uint8Array, page = 0) => new Uint16Array(u8(await sharp(b, { page }).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer()).buffer);
const left = (b: Uint8Array) => telling(everything(ExifReader.load(u8(b).buffer, { expanded: true, includeUnknown: true })));
const holds = (b: Uint8Array, word: string) => Buffer.from(b).includes(word);

/** A TIFF written by hand, with one grey picture of 4 by 2 dots on every page. What has no number in it is a word. */
function written(pages: [tag: number, value: number | string][][], big = false): Uint8Array {
  const b = new Uint8Array(4096);
  const v = new DataView(b.buffer);
  b.set(big ? [0x4d, 0x4d, 0, 42] : [0x49, 0x49, 42, 0]);
  let link = 4;
  let at = 8;
  pages.forEach((more, k) => {
    const dots = at;
    for (let i = 0; i < 8; i++) b[at++] = k * 100 + i * 9;
    const all: [number, number | string][] = [[256, 4], [257, 2], [258, 8], [259, 1], [262, 1], [273, dots], [277, 1], [278, 2], [279, 8], ...more];
    const entries = all.sort((x, y) => x[0] - y[0]).map(([tag, value]) => {
      if (typeof value === 'number') return [tag, 4, 1, value] as const;
      const from = at;
      for (const c of `${value}\0`) b[at++] = c.charCodeAt(0);
      at += at & 1;
      return [tag, 2, value.length + 1, from] as const;
    });
    v.setUint32(link, at, !big);
    v.setUint16(at, entries.length, !big);
    at += 2;
    for (const [tag, type, count, value] of entries) {
      v.setUint16(at, tag, !big);
      v.setUint16(at + 2, type, !big);
      v.setUint32(at + 4, count, !big);
      v.setUint32(at + 8, value, !big);
      at += 12;
    }
    link = at;
    at += 4;
  });
  return b.slice(0, at);
}

describe('cleaning a TIFF', () => {
  it('leaves every shade of a scan with 16 bits as it was', async () => {
    for (const compression of ['none', 'lzw', 'deflate'] as const)
      for (const tile of [false, true]) {
        const b = u8(await scan().withExif(note).withXmp(xmp).withIccProfile('p3').tiff({ compression, tile, predictor: compression === 'none' ? 'none' : 'horizontal' }).toBuffer());
        const name = `${compression}${tile ? ', in tiles' : ''}`;
        expect(facts(b, KINDS.tiff).bits, name).toBe(16);
        expect(holds(b, 'Casa'), name).toBe(true);
        expect(left(b).length, name).toBeGreaterThan(0);
        const clean = cleanTiff(b);
        const now = await values(clean);
        expect(now, name).toEqual(await values(b));
        expect(new Set(now).size, name).toBeGreaterThan(50_000);
        expect((await sharp(clean).metadata()).icc, name).toEqual((await sharp(b).metadata()).icc);
        for (const word of ['Casa', 'Nobody', 'xmpmeta']) expect(holds(clean, word), `${name}: ${word}`).toBe(false);
        expect(left(clean), name).toEqual([]);
      }
  });
  it('can do it with ink, with a palette, with JPEG inside, and with one bit', async () => {
    const all = {
      ink: await sharp(u8(await scan().png().toBuffer())).toColourspace('cmyk').withIccProfile('cmyk').withExif(note).tiff().toBuffer(),
      jpeg: await sharp(u8(await scan().png().toBuffer())).withExif(note).tiff({ compression: 'jpeg' }).toBuffer(),
      fax: await sharp(u8(await scan().png().toBuffer())).withExif(note).threshold().toColourspace('b-w').tiff({ compression: 'ccittfax4', bitdepth: 1 }).toBuffer(),
      clear: await sharp(u8(await scan().png().toBuffer())).ensureAlpha(0.5).withExif(note).tiff().toBuffer(),
    };
    for (const [name, b] of Object.entries(all)) {
      const clean = cleanTiff(b);
      expect(u8(await sharp(clean).raw().toBuffer()), name).toEqual(u8(await sharp(b).raw().toBuffer()));
      expect(holds(clean, 'Casa'), name).toBe(false);
      expect(left(clean), name).toEqual([]);
    }
  });
  it('keeps every page, whichever end of a number comes first, and leaves nothing in the gaps', async () => {
    for (const big of [false, true]) {
      const b = written([[[271, 'Casa Camera'], [305, 'Darkroom']], [[315, 'Nobody'], [65_000, 'A secret of its maker']], []], big);
      expect(facts(b, KINDS.tiff).frames).toBe(3);
      // Programs that change a note write the new one behind the old one, and leave that where it is.
      const clean = cleanTiff(join([b, Buffer.from('An older note')]));
      expect(facts(clean, KINDS.tiff).frames).toBe(3);
      for (const word of ['Casa', 'Darkroom', 'Nobody', 'secret', 'older']) expect(holds(clean, word), word).toBe(false);
      for (const page of [0, 1, 2]) expect([...(await sharp(clean, { page }).raw().toBuffer())]).toEqual([...(await sharp(b, { page }).raw().toBuffer())]);
    }
  });
  it('keeps its hands off whatever it does not understand', () => {
    expect(cleanable(written([[]]), 'tiff')).toBe(true);
    // Pictures inside of the picture, the layers of Photoshop, a raw photo, and numbers that mean something else.
    for (const strange of [[330, 8], [37_724, 1], [50_706, 1]] as [number, number][]) expect(cleanable(written([[strange]]), 'tiff'), String(strange[0])).toBe(false);
    const b = written([[]]);
    const change = (tag: number, value: number) => {
      const it = b.slice();
      const v = new DataView(it.buffer);
      v.setUint32(tiffPages(b)![0]!.kept.find((e) => e.tag === tag)!.at + 8, value, true);
      return it;
    };
    expect(cleanable(change(262, 32_803), 'tiff')).toBe(false);
    expect(cleanable(change(259, 6), 'tiff')).toBe(false);
    // Fewer bytes than there are dots, and dots that are not there.
    expect(cleanable(change(279, 5), 'tiff')).toBe(false);
    expect(cleanable(change(273, 4000), 'tiff')).toBe(false);
    for (let n = 0; n < b.length; n++) expect(cleanable(b.slice(0, n), 'tiff')).toBe(false);
    expect(() => cleanTiff(b.slice(0, 40))).toThrow('do not know');
  });
});
