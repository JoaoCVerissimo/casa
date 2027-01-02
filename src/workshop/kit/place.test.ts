import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ExifReader from 'exifreader';
import sharp, { type Sharp } from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { join } from './jpeg';
import { checked, convert, cut, start, type KindId, type Raw } from './magick';
import { know } from './notes';
import { layout, printJpeg, writePdf } from './pdf';
import { emptyPlace, leavePlace } from './place';
import { placed } from './tags';

const [WIDE, HIGH] = [64, 48];
const paint = () => sharp(Uint8Array.from({ length: WIDE * HIGH * 3 }, (_, i) => (i * 7) & 255), { raw: { width: WIDE, height: HIGH, channels: 3 } });
/** Somewhere in the middle of the South Atlantic. */
const exif = { IFD0: { Make: 'Casa', Model: 'Test 1' }, IFD2: { DateTimeOriginal: '2026:03:21 15:00:00' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '30/1 15/1 1234/100', GPSLongitudeRef: 'W', GPSLongitude: '15/1 45/1 4321/100' } };
const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" exif:GPSLatitude="30,15.2057S" photoshop:City="Nowhere" dc:source="a boat"><exif:GPSLongitude>15,45.7202W</exif:GPSLongitude></rdf:Description></rdf:RDF></x:xmpmeta>`;
const photo = (made: Sharp = paint()) => made.withExif(exif).withXmp(xmp);
const u8 = (b: Uint8Array) => new Uint8Array(b);
const raw = (b: Uint8Array, kind: KindId): Raw => ({ bytes: u8(b), kind, name: `it.${kind}` });
const tags = (b: Uint8Array) => ExifReader.load(u8(b).buffer, { expanded: true, includeUnknown: true, async: true });
const plan = { mirror: false, turns: 0, angle: 0, x: 4, y: 4, w: 40, h: 30 };
/** The seconds of both numbers, a town, and how XMP writes it down. Whoever finds one of them knows too much. */
const TRACES = ['Nowhere', '30,15.2', '15,45.7', String.fromCharCode(0, 0, 4, 210, 0, 0, 0, 100), String.fromCharCode(210, 4, 0, 0, 100, 0, 0, 0), String.fromCharCode(0, 0, 16, 225, 0, 0, 0, 100), String.fromCharCode(225, 16, 0, 0, 100, 0, 0, 0)];
const traces = (b: Uint8Array) => TRACES.filter((t) => Buffer.from(b).includes(Buffer.from(t, 'latin1')));

let jpeg: Uint8Array;
beforeAll(async () => {
  await start(readFileSync(createRequire(import.meta.url).resolve('@imagemagick/magick-wasm/magick.wasm')));
  jpeg = u8(await photo().jpeg({ quality: 95 }).toBuffer());
});

describe('where a photo was taken', () => {
  it('is in there to begin with', async () => {
    expect(await placed(jpeg)).toBe(true);
    expect(traces(jpeg).length).toBeGreaterThan(3);
    expect(await placed(u8(await paint().withExif({ IFD0: { Make: 'Casa' } }).jpeg().toBuffer()))).toBe(false);
  });
  it('stays behind in every format, whether it gets cut or converted, and the camera and the date do not', async () => {
    for (const to of ['jpeg', 'png', 'webp', 'avif', 'jxl', 'tiff', 'gif'] as const) {
      const wish = { to, exact: to !== 'jpeg', quality: 95 };
      const along = checked(raw(jpeg, 'jpeg'), wish).data;
      const without = checked(raw(jpeg, 'jpeg'), { ...wish, nowhere: true }).data;
      expect(await placed(without), to).toBe(false);
      expect(traces(without), to).toEqual([]);
      // With the tick off it goes along, wherever there is room for it.
      if (to === 'tiff' || to === 'gif') continue;
      expect(await placed(along), to).toBe(true);
      expect(know(await tags(without)), to).toMatchObject({ camera: 'Casa Test 1', place: null, taken: { exact: true } });
    }
    for (const to of ['jpeg', 'png', 'webp'] as const)
      for (const round of [false, true]) {
        const wish = { to, exact: to !== 'jpeg', quality: 95 };
        expect(await placed(cut(raw(jpeg, 'jpeg'), { ...plan, round }, wish)), to).toBe(true);
        const without = cut(raw(jpeg, 'jpeg'), { ...plan, round }, { ...wish, nowhere: true });
        expect(traces(without), to).toEqual([]);
        expect(know(await tags(without)), to).toMatchObject({ camera: 'Casa Test 1', place: null });
      }
  });
  it('stays behind, wherever it came from', async () => {
    const all = { png: await photo().png().toBuffer(), webp: await photo().webp().toBuffer(), avif: await photo().avif().toBuffer(), jxl: convert(raw(jpeg, 'jpeg'), { to: 'jxl', exact: true, quality: 100 }) };
    for (const [kind, b] of Object.entries(all) as [KindId, Uint8Array][]) {
      expect(await placed(u8(b)), kind).toBe(true);
      const without = convert(raw(b, kind), { to: 'jpeg', exact: false, quality: 90, nowhere: true });
      expect(await placed(without), kind).toBe(false);
      expect(traces(without), kind).toEqual([]);
    }
  });
  it('can be taken out of a file that stays what it is, and not a dot of the picture changes', async () => {
    const all = { jpeg, png: await photo().png().toBuffer(), webp: await photo().webp().toBuffer(), avif: await photo().avif().toBuffer(), tiff: await photo().tiff({ compression: 'lzw' }).toBuffer() };
    for (const [kind, b] of Object.entries(all)) {
      const before = u8(b);
      expect(await placed(before), kind).toBe(true);
      const rest = leavePlace(before, kind)!;
      expect(rest.length, kind).toBe(before.length);
      expect(await placed(rest), kind).toBe(false);
      // A PNG may have packed some of it, and then it says so itself that it is not gone.
      expect(traces(rest), kind).toEqual([]);
      expect(u8(await sharp(rest).raw().toBuffer()), kind).toEqual(u8(await sharp(before).raw().toBuffer()));
      if (kind !== 'tiff') expect(know(await tags(rest)), kind).toMatchObject({ camera: 'Casa Test 1', place: null });
      // And what somebody has brought along is still what it was.
      expect(before, kind).toEqual(u8(b));
    }
    expect(leavePlace(u8([1, 2, 3] as unknown as Uint8Array), 'jxl')).toBeNull();
  });
  it('is the name of a town as well, the way newspapers write it', () => {
    const said = (n: number, text: string) => [0x1c, 2, n, 0, text.length, ...Buffer.from(text)];
    const iptc = Uint8Array.from([...said(5, 'A title'), ...said(90, 'Nowhere'), ...said(101, 'Atlantis'), ...said(120, 'What it shows')]);
    const box = (id: number, data: Uint8Array) => join([Buffer.from('8BIM'), [id >> 8, id & 255, 0, 0, 0, 0, data.length >> 8, data.length & 255], data, data.length & 1 ? [0] : []]);
    for (const block of [iptc.slice(), join([box(1005, Uint8Array.from([1, 2, 3])), box(1028, iptc)]), join([Buffer.from('Photoshop 3.0\0'), box(1028, iptc)])]) {
      const long = block.length;
      emptyPlace(block);
      const text = Buffer.from(block).toString('latin1');
      expect(text).toMatch(/A title.*What it shows/s);
      expect(text).not.toMatch(/Nowhere|Atlantis/);
      expect(block.length).toBe(long);
    }
  });
  it('goes together with everything else if the notes are broken', () => {
    const block = Uint8Array.from([0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x25, 0x88, 4, 0, 1, 0, 0, 0, 0xff, 0xff, 0, 0, 0, 0, 0, 0, 77, 77, 77]);
    emptyPlace(block);
    expect([...block.subarray(14)].every((v) => v === 0)).toBe(true);
  });
  it('does not get into a PDF, and the picture does, bit by bit', async () => {
    for (const b of [jpeg, u8(await photo(paint().toColourspace('cmyk')).withIccProfile('cmyk').jpeg().toBuffer())]) {
      const print = printJpeg(b, new Blob([new Uint8Array(b)]))!;
      const file = u8(new Uint8Array(await writePdf(layout([{ w: WIDE, h: HIGH }], { size: 'picture', margin: 0, together: false }), [print]).arrayBuffer()));
      expect(traces(file)).toEqual([]);
      expect(Buffer.from(file).includes('Casa')).toBe(false);
      // Everything from the first table on is what the camera has saved.
      expect(Buffer.from(file).includes(Buffer.from(b.subarray(Buffer.from(b).lastIndexOf(Buffer.from([0xff, 0xdb, 0, 0x43, 0])))))).toBe(true);
    }
  });
});
