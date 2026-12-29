import { deflateSync } from 'node:zlib';
import sharp from 'sharp';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it, vi } from 'vitest';
import { form, paper } from '../../../test/paper';
import { jpegInfo } from './jpeg';
import { bytes, isDict, read, Ref, sheets, Stream, type Pdf } from './objects';
import { archived, density, DIETS, slim, steps, touched, type Painter } from './slim';

/** Does with sharp what a browser does with a canvas. */
interface Raw {
  data: Uint8ClampedArray;
  w: number;
  h: number;
}
const size = async (data: Uint8Array | Uint8ClampedArray, wide: number, w: number, h: number): Promise<Raw> => {
  const made = await sharp(data, { raw: { width: wide, height: data.length / 4 / wide, channels: 4 } }).resize(w, h, { fit: 'fill' }).raw().toBuffer();
  return { data: new Uint8ClampedArray(made), w, h };
};
const painter: Painter<Raw> = {
  async open(jpeg, w, h) {
    const { data, info } = await sharp(jpeg).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return size(data, info.width, w, h);
  },
  from: size,
  rgba: (it) => it.data,
  jpeg: async ({ data, w, h }, quality) => new Uint8Array(await sharp(data, { raw: { width: w, height: h, channels: 4 } }).removeAlpha().jpeg({ quality }).toBuffer()),
};

const [W, H] = [900, 600];
const photo = (channels: 1 | 3) => Uint8Array.from({ length: W * H * channels }, (_, i) => {
  const [p, c] = [Math.floor(i / channels), i % channels];
  const [x, y] = [p % W, Math.floor(p / W)];
  return Math.min(255, Math.max(0, 120 + 80 * Math.sin(x / 40 + c) * Math.cos(y / 30) + ((i * 7919) % 31)));
});
const jpeg = (channels: 1 | 3, quality = 95) => sharp(photo(channels), { raw: { width: W, height: H, channels } }).toColourspace(channels === 1 ? 'b-w' : 'srgb').jpeg({ quality }).toBuffer();
type Entry = { dict: string; data: Uint8Array | string };
const image = (space: string, filter: string, data: Uint8Array, more = '', w = W, h = H): Entry => ({ dict: `/Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace ${space} /BitsPerComponent 8 ${filter} ${more}`, data });
/** A page with this drawing on it, and pictures from the sixth thing on. */
const album = (drawing: string, pictures: (Entry | string)[], names = pictures.map((_, i) => `/P${i} ${6 + i} 0 R`).join(' ')) => paper([
  '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Resources << /XObject << ${names} >> /Font << /F 5 0 R >> >> >>`,
  { dict: '', data: drawing }, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', ...pictures,
]);
/** The pictures that are in a file, by how they are packed. */
const inside = (pdf: Pdf) => {
  const names = pdf.dict(sheets(pdf)[0]!.resources.get('/XObject'))!;
  return Object.fromEntries([...names].map(([name, ref]) => [name.slice(1), pdf.get(ref) as Stream]));
};
const sizeOf = ({ dict }: Stream) => [dict.get('/Width'), dict.get('/Height')];

describe('how large a picture is on the page', () => {
  it('follows everything that moves it, in boxes inside of boxes as well', async () => {
    const it = image('/DeviceRGB', '/Filter /DCTDecode', new Uint8Array(await jpeg(3)));
    const box: Entry = { dict: '/Type /XObject /Subtype /Form /BBox [0 0 1 1] /Matrix [2 0 0 2 0 0] /Resources << /XObject << /In 6 0 R >> >>', data: '100 0 0 100 0 0 cm /In Do' };
    // 900 dots on 216 points are 300 for an inch. The second time it is larger, and lies on its side.
    const once = await density(await read(album('q 216 0 0 144 10 10 cm /P0 Do Q', [it])));
    expect(once.get(6)).toBeCloseTo(300);
    const twice = await density(await read(album('q 216 0 0 144 10 10 cm /P0 Do Q q 0 432 -288 0 0 0 cm /P0 Do Q', [it])));
    expect(twice.get(6)).toBeCloseTo(150);
    const nested = await density(await read(album('q 0.5 0 0 0.5 0 0 cm /P1 Do Q', [it, box])));
    // Half as large, twice as large, and then a hundred points: six dots for each of them, from top to bottom.
    expect(nested.get(6)).toBeCloseTo(6 * 72);
  });

  it('is not fooled by a small picture in the middle of a drawing', () => {
    const all = [...steps(bytes('q BI /W 2 /H 2 ID \x01Q EIEI)) q\x00 EI Q 1 0 0 1 5 5 cm /P0 Do'))].map(([name]) => name);
    expect(all).toEqual(['q', 'BI', 'Q', 'cm', 'Do']);
  });

  it('does not guess about one that is in a pattern', async () => {
    const it = image('/DeviceRGB', '/Filter /DCTDecode', new Uint8Array(await jpeg(3)));
    const data = paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Resources << /XObject << /P0 6 0 R >> /Pattern << /T 5 0 R >> >> >>', { dict: '', data: 'q 20 0 0 20 0 0 cm /P0 Do Q' }, { dict: '/PatternType 1 /PaintType 1 /TilingType 1 /BBox [0 0 500 500] /XStep 500 /YStep 500 /Resources << /XObject << /X 6 0 R >> >>', data: '500 0 0 500 0 0 cm /X Do' }, it]);
    expect((await density(await read(data))).has(6)).toBe(false);
  });
});

describe('making a PDF smaller', () => {
  it('leaves as many dots as somebody can see, and keeps grey pictures grey', async () => {
    const data = album('q 216 0 0 144 10 10 cm /P0 Do Q q 216 0 0 144 10 210 cm /P1 Do Q BT /F 12 Tf 10 700 Td (Words stay words) Tj ET', [
      image('/DeviceRGB', '/Filter /DCTDecode', new Uint8Array(await jpeg(3))),
      image('/DeviceGray', '/Filter /DCTDecode', new Uint8Array(await jpeg(1))),
    ]);
    const { data: made, pictures, smaller } = await slim(await read(data), DIETS.screen, painter);
    expect([pictures, smaller]).toEqual([2, 2]);
    expect(made.length).toBeLessThan(data.length * 0.3);
    const { P0, P1 } = inside(await read(made));
    // 300 dots for an inch become 150.
    expect(sizeOf(P0!)).toEqual([450, 300]);
    expect(jpegInfo(P0!.data)).toMatchObject({ width: 450, height: 300, channels: 3 });
    expect(jpegInfo(P1!.data)).toMatchObject({ width: 450, height: 300, channels: 1 });
    expect(P1!.dict.get('/ColorSpace')).toBe('/DeviceGray');
    const doc = await getDocument({ data: made.slice(), verbosity: 0 }).promise;
    const page = await doc.getPage(1);
    expect((await page.getTextContent()).items.map((t) => ('str' in t ? t.str : ''))).toEqual(['Words stay words']);
    expect((await page.getOperatorList()).fnArray.filter((f) => f === OPS.paintImageXObject)).toHaveLength(2);
  });

  it('does not touch a single dot when nothing may get lost', async () => {
    const it = new Uint8Array(await jpeg(3));
    const twin = album('/P0 Do /P1 Do', [image('/DeviceRGB', '/Filter /DCTDecode', it), image('/DeviceRGB', '/Filter /DCTDecode', it)]);
    const { data: made, smaller } = await slim(await read(twin), DIETS.none, painter);
    expect(smaller).toBe(0);
    expect(inside(await read(made)).P0!.data).toEqual(it);
    // The same picture was in there twice.
    expect(made.length).toBeLessThan(twin.length * 0.55);
  });

  it('never makes a picture worse for nothing', async () => {
    const tired = new Uint8Array(await jpeg(3, 60));
    const drawing = new Uint8Array(W * H * 3).fill(250);
    for (let i = 0; i < drawing.length; i += 97) drawing[i] = 0;
    const flat = new Uint8Array(W * H * 3).fill(200);
    const data = album('q 432 0 0 288 0 0 cm /P0 Do /P1 Do /P2 Do Q', [
      image('/DeviceRGB', '/Filter /DCTDecode', tired),
      image('/DeviceRGB', '/Filter /FlateDecode', deflateSync(flat)),
      // Ink for a printing press, and a colour that means "nothing here".
      image('/DeviceCMYK', '/Filter /FlateDecode', deflateSync(new Uint8Array(W * H * 4).fill(9))),
      image('/DeviceRGB', '/Filter /FlateDecode', deflateSync(photo(3)), '/Mask [0 0 0 0 0 0]'),
    ]);
    const { data: made, pictures, smaller } = await slim(await read(data), DIETS.screen, painter);
    expect([pictures, smaller]).toEqual([4, 0]);
    expect(inside(await read(made)).P0!.data).toEqual(tired);
  });

  it('turns plain numbers into a JPEG when that is worth it, and what shines through comes along', async () => {
    const clear = Uint8Array.from({ length: W * H }, (_, i) => (i % W < W / 2 ? 0 : 255));
    const data = album('q 216 0 0 144 0 0 cm /P0 Do Q', [
      image('/DeviceRGB', '/Filter /FlateDecode', deflateSync(photo(3)), '/SMask 7 0 R'),
      image('/DeviceGray', '/Filter /FlateDecode', deflateSync(clear, { level: 1 })),
    ], '/P0 6 0 R');
    const pdf = await read((await slim(await read(data), DIETS.screen, painter)).data);
    const { P0 } = inside(pdf);
    expect(P0!.dict.get('/Filter')).toBe('/DCTDecode');
    const mask = pdf.get(P0!.dict.get('/SMask')) as Stream;
    expect(sizeOf(mask)).toEqual([450, 300]);
  });

  it('keeps a form a form', async () => {
    const { data } = await slim(await read(form()), DIETS.small, painter);
    const doc = await getDocument({ data: data.slice(), verbosity: 0 }).promise;
    const fields = (await (await doc.getPage(1)).getAnnotations()) as { fieldName: string; fieldValue: string }[];
    expect(fields.map((f) => f.fieldName)).toEqual(['name', 'street', 'else', 'agree', 'way', 'way', 'country', 'sign']);
    expect(fields[1]!.fieldValue).toBe('Rua do Ouro 1');
  });

  it('leaves behind what a drawing program keeps for itself', async () => {
    const data = paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] /PieceInfo << /Drawing << /Private 4 0 R >> >> /Thumb 5 0 R >>', { dict: '', data: 'a lot '.repeat(3000) }, { dict: '', data: 'a small one '.repeat(200) }]);
    const { data: made } = await slim(await read(data), DIETS.none, painter);
    expect(made.length).toBeLessThan(700);
  });

  it('goes on when one of the pictures is broken', async () => {
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const half = new Uint8Array(await jpeg(3)).slice(0, 700);
    const data = album('q 216 0 0 144 0 0 cm /P0 Do /P1 Do Q', [image('/DeviceRGB', '/Filter /DCTDecode', half), image('/DeviceRGB', '/Filter /DCTDecode', new Uint8Array(await jpeg(3)))]);
    const { data: made, smaller } = await slim(await read(data), DIETS.screen, painter);
    expect(smaller).toBeGreaterThanOrEqual(1);
    expect(isDict(inside(await read(made)).P0!.dict)).toBe(true);
    quiet.mockRestore();
  });

  it('knows which pages to look at afterwards, and whether a file is meant for an archive', async () => {
    const data = paper(['<< /Type /Catalog /Pages 2 0 R /Metadata 8 0 R >>', '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] /Resources << /XObject << /A 5 0 R >> >> >>', { dict: '/Subtype /Form /Resources << /XObject << /B 6 0 R >> >>', data: '' }, { dict: '/Subtype /Image', data: '' }, 'null', { dict: '/Type /Metadata /Subtype /XML', data: '<rdf:li pdfaid:part="2"/>' }]);
    const pdf = await read(data);
    expect(touched(pdf, new Set([6]))).toEqual([1]);
    expect(await archived(pdf)).toBe(true);
    expect(await archived(await read(form()))).toBe(false);
    expect(pdf.get(new Ref(7))).toBeNull();
  });
});
