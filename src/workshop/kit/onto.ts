import { append, bytes, plainly, Ref, sheets, Stream, type Dict, type Pdf, type Thing } from './objects';
import type { Drawing, Ink } from './pen';
import { deflate } from './png';

/** From 0 to 1: red, green, blue. */
export type Colour = readonly [number, number, number];
/** `base` is where the letters of the first line stand, from the top. All in points. */
export interface Letters {
  w: number;
  h: number;
  lines: string[];
  size: number;
  lead: number;
  base: number;
}
/** What somebody puts on a page. */
export type Look = { colour: Colour } & (({ sort: 'words' } & Letters) | ({ sort: 'drawing' } & Drawing) | ({ sort: 'ink' } & Ink));
export interface Mark {
  /** The first page is 0. */
  page: number;
  look: Look;
  /** Three of its corners, the way the page counts: below left, below right, above left. A page can lie on its side. */
  corners: readonly [readonly [number, number], readonly [number, number], readonly [number, number]];
}

/** The letters every PDF program has from the beginning, and where they are, from 128 to 159. The others are where they are everywhere. */
const ODD = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ';
function code(c: string): number | null {
  const n = c.codePointAt(0)!;
  if ((n >= 32 && n < 127) || (n >= 160 && n <= 255)) return n;
  const at = ODD.indexOf(c);
  return at >= 0 && c !== '\0' ? 128 + at : null;
}
/** Whether the letters that every PDF program has are enough for this. If not, it has to go in as a picture. */
export const ordinary = (text: string): boolean => [...text.replace(/\n/g, '')].every((c) => code(c) !== null);

const words = (line: string): string => `(${[...line].map((c) => String.fromCharCode(code(c) ?? 63)).join('').replace(/[\\()]/g, '\\$&')})`;

const dict = (all: Record<string, Thing>): Dict => new Map(Object.entries(all).map(([name, it]) => [`/${name}`, it]));

/** What to draw, in a box of its own that is as large as the look says. */
function strokes(look: Look): string {
  const colour = look.colour.map(plainly).join(' ');
  if (look.sort === 'words') return `BT /Helv ${plainly(look.size)} Tf ${colour} rg ${plainly(look.lead)} TL 0 ${plainly(look.h - look.base)} Td ${look.lines.map((line) => `${words(line)} Tj`).join(' T* ')} ET`;
  if (look.sort === 'ink') return `q ${look.w} 0 0 ${look.h} 0 0 cm /Ink Do Q`;
  return `${colour} RG 1 J 1 j ${look.strokes.map(({ wide, lines }) => `${plainly(wide)} w ${lines.map((line) => {
    let out = '';
    for (let i = 0; i < line.length; i += 2) out += `${plainly(line[i]!)} ${plainly(look.h - line[i + 1]!)} ${i ? 'l' : 'm'} `;
    return `${out}S`;
  }).join(' ')}`).join(' ')}`;
}

/**
 * Writes on the pages, so that it belongs to them like everything else on there, and cannot be pushed around in
 * another program. Everything that was in the file stays in it, byte by byte. What is new comes after it.
 */
export async function press(pdf: Pdf, marks: readonly Mark[]): Promise<Uint8Array<ArrayBuffer>> {
  const changes = new Map<number, Thing>();
  let next = pdf.size;
  const add = (it: Thing) => (changes.set(next, it), new Ref(next++));
  const drawn = async (text: string, more: Dict = new Map()) => add(new Stream(new Map([...more, ['/Filter', '/FlateDecode']]), await deflate(bytes(text))));

  let font: Ref | null = null;
  const looks = new Map<Look, Ref>();
  for (const { look } of marks) {
    if (looks.has(look)) continue;
    const resources: Dict = new Map();
    if (look.sort === 'words') resources.set('/Font', dict({ Helv: (font ??= add(dict({ Type: '/Font', Subtype: '/Type1', BaseFont: '/Helvetica', Encoding: '/WinAnsiEncoding' }))) }));
    if (look.sort === 'ink') {
      // One pixel of ink, and how much of it goes where.
      const mask = add(new Stream(dict({ Type: '/XObject', Subtype: '/Image', Width: look.w, Height: look.h, ColorSpace: '/DeviceGray', BitsPerComponent: 8, Filter: '/FlateDecode' }), await deflate(look.mask)));
      resources.set('/XObject', dict({ Ink: add(new Stream(dict({ Type: '/XObject', Subtype: '/Image', Width: 1, Height: 1, ColorSpace: '/DeviceRGB', BitsPerComponent: 8, SMask: mask }), Uint8Array.from(look.colour, (c) => Math.round(c * 255)))) }));
    }
    looks.set(look, await drawn(strokes(look), dict({ Type: '/XObject', Subtype: '/Form', BBox: [0, 0, look.w, look.h], Resources: resources })));
  }

  const all = sheets(pdf);
  /** What was on the page before may have moved everything, so that gets put back first. */
  const before = await drawn('q');
  for (const page of new Set(marks.map((m) => m.page))) {
    const sheet = all[page];
    if (!sheet) throw new Error(`There is no page ${page + 1}.`);
    const pictures: Dict = new Map(pdf.dict(sheet.resources.get('/XObject')) ?? []);
    const lines = ['Q'];
    for (const { look, corners: [[x, y], [rx, ry], [tx, ty]] } of marks.filter((m) => m.page === page)) {
      let n = 1;
      while (pictures.has(`/Casa${n}`)) n++;
      pictures.set(`/Casa${n}`, looks.get(look)!);
      lines.push(`q ${[(rx - x) / look.w, (ry - y) / look.w, (tx - x) / look.h, (ty - y) / look.h, x, y].map(plainly).join(' ')} cm /Casa${n} Do Q`);
    }
    const had = pdf.get(sheet.dict.get('/Contents'));
    const old = Array.isArray(had) ? had : had ? [sheet.dict.get('/Contents')!] : [];
    changes.set(sheet.ref.n, new Map(sheet.dict)
      .set('/Resources', new Map(sheet.resources).set('/XObject', pictures))
      .set('/Contents', [before, ...old, await drawn(lines.join('\n'))]));
  }
  return append(pdf, changes);
}
