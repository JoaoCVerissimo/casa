import { bytes, type Dict, Pdf, Reader, Ref, Stream, type Thing, Words, write } from '../../workshop/kit/objects';
import { placed, type Print } from '../../workshop/kit/pdf';
import { deflate } from '../../workshop/kit/png';
import type { Text } from '../text/chapters';
import type { Case, Font } from './case';
import type { Laid, Line, Page } from './pages';

/** Prints the pages: everything that `pages.ts` has laid out, written down as a PDF. */

const dict = (all: Record<string, Thing | undefined>): Dict => new Map(Object.entries(all).flatMap(([name, it]) => (it === undefined ? [] : [[`/${name}`, it] as const])));
const plain = (n: number): string => String(Number(n.toFixed(2)));
const hex = (n: number, long: number) => n.toString(16).padStart(long, '0');
/** What something is called, in the only way that takes every letter there is. */
const called = (text: string) => new Words(`<feff${Array.from({ length: text.length }, (_, i) => hex(text.charCodeAt(i), 4)).join('')}>`);

/** Things with numbers that point at each other. */
class Pile {
  readonly things = new Map<number, Thing>();
  add(it: Thing, at = this.place()): Ref {
    this.things.set(at.n, it);
    return at;
  }
  /** A number for something that comes later. */
  place(): Ref {
    const it = new Ref(this.things.size + 1);
    this.things.set(it.n, null);
    return it;
  }
  async packed(data: Uint8Array, more: Record<string, Thing | undefined> = {}): Promise<Ref> {
    return this.add(new Stream(dict({ ...more, Filter: '/FlateDecode' }), await deflate(data)));
  }
}

/* Letters ---------------------------------------------------------------------------------------- */

/** Which letter a number stands for, so that somebody can search for a word, or copy it. */
function says({ used, drawn }: Font): string {
  const long = drawn ? 2 : 4;
  const all = [...used].sort(([a], [b]) => a - b).map(([id, text]) => `<${hex(id, long)}> ${called(text).raw.replace('feff', '')}`);
  const parts = Array.from({ length: Math.ceil(all.length / 100) }, (_, i) => all.slice(i * 100, i * 100 + 100));
  return `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def
1 begincodespacerange <${hex(0, long)}> <${'f'.repeat(long)}> endcodespacerange
${parts.map((some) => `${some.length} beginbfchar\n${some.join('\n')}\nendbfchar`).join('\n')}
endcmap CMapName currentdict /CMap defineresource pop end end`;
}

/** What the font is called. Every copy with only some of the letters in it needs six letters of its own in front. */
function name(file: string, i: number): string {
  const [, family, look] = /^(.+?)-(?:latin|greek|cyrillic|vietnamese)(?:-ext)?-(.+)$/.exec(file)!;
  const own = Array.from({ length: 6 }, (_, k) => String.fromCharCode(65 + (Math.floor(i / 26 ** k) % 26))).join('');
  return `/${own}+${family === 'courier-prime' ? 'CourierPrime' : 'EBGaramond'}-${{ '400-normal': 'Regular', '400-italic': 'Italic', '700-normal': 'Bold', '700-italic': 'BoldItalic' }[look!]}`;
}

async function cast(pile: Pile, font: Font, i: number): Promise<Ref> {
  const ToUnicode = await pile.packed(bytes(says(font)));
  const { type, drawn, used } = font;
  if (drawn) return drawings(pile, font, ToUnicode);
  const ids = [...used.keys()].sort((a, b) => a - b);
  const file = type!.only(ids);
  const own = name(font.name, i);
  const slanted = /italic$/.test(font.name);
  const FontDescriptor = pile.add(dict({
    Type: '/FontDescriptor', FontName: own, Flags: 4 | (slanted ? 64 : 0) | (font.name.startsWith('courier') ? 1 : 2), ItalicAngle: slanted ? -12 : 0,
    FontBBox: [-400, Math.round(type!.down), 1400, Math.round(type!.up)], Ascent: Math.round(type!.up), Descent: Math.round(type!.down), CapHeight: 650, StemV: /700/.test(font.name) ? 120 : 75,
    FontFile2: await pile.packed(file, { Length1: file.length }),
  }));
  const Descendant = pile.add(dict({
    Type: '/Font', Subtype: '/CIDFontType2', BaseFont: own, CIDSystemInfo: dict({ Registry: new Words('(Adobe)'), Ordering: new Words('(Identity)'), Supplement: 0 }),
    FontDescriptor, CIDToGIDMap: '/Identity', DW: 500, W: ids.flatMap((id): Thing[] => [id, [Number(type!.wide(id).toFixed(2))]]),
  }));
  return pile.add(dict({ Type: '/Font', Subtype: '/Type0', BaseFont: own, Encoding: '/Identity-H', DescendantFonts: [Descendant], ToUnicode }));
}

/** Letters that are little pictures. For a PDF that is a font as well, and one can copy them like any other. */
async function drawings(pile: Pile, { drawn, used }: Font, ToUnicode: Ref): Promise<Ref> {
  const names = drawn!.map((_, i) => `/d${i + 1}`);
  const [procs, pictures]: [Dict, Dict] = [new Map(), new Map()];
  for (const [i, { wide, left, bottom, right, top, w, h, ink, colours }] of drawn!.entries()) {
    const size = { Type: '/XObject', Subtype: '/Image', Width: w, Height: h } as const;
    if (colours) {
      const [paint, mask] = [new Uint8Array(w * h * 3), new Uint8Array(w * h)];
      for (let p = 0; p < w * h; p++) {
        for (let k = 0; k < 3; k++) paint[p * 3 + k] = colours[p * 4 + k]!;
        mask[p] = colours[p * 4 + 3]!;
      }
      pictures.set(names[i]!, await pile.packed(paint, { ...size, ColorSpace: '/DeviceRGB', BitsPerComponent: 8, SMask: await pile.packed(mask, { ...size, ColorSpace: '/DeviceGray', BitsPerComponent: 8 }) }));
    } else pictures.set(names[i]!, await pile.packed(ink, { ...size, ImageMask: true, BitsPerComponent: 1, Decode: [1, 0] }));
    const how = colours ? `${plain(wide)} 0 d0` : `${[wide, 0, left, bottom, right, top].map(plain).join(' ')} d1`;
    procs.set(names[i]!, await pile.packed(bytes(`${how} q ${[right - left, 0, 0, top - bottom, left, bottom].map(plain).join(' ')} cm ${names[i]} Do Q`)));
  }
  const box = [Math.min(0, ...drawn!.map((d) => d.left)), Math.min(0, ...drawn!.map((d) => d.bottom)), Math.max(...drawn!.map((d) => d.right)), Math.max(...drawn!.map((d) => d.top))].map(Math.round);
  return pile.add(dict({
    Type: '/Font', Subtype: '/Type3', FontBBox: box, FontMatrix: [0.001, 0, 0, 0.001, 0, 0], FirstChar: 1, LastChar: drawn!.length,
    Widths: drawn!.map((d) => Number(d.wide.toFixed(2))), Encoding: dict({ Type: '/Encoding', Differences: [1, ...names] }), CharProcs: procs, Resources: dict({ XObject: pictures }), ToUnicode: used.size ? ToUnicode : undefined,
  }));
}

/* Pages ------------------------------------------------------------------------------------------ */

/** Writes lines, and remembers how the last letters looked. */
class Pen {
  readonly out: string[] = [];
  readonly fonts = new Set<Font>();
  private now = { font: null as Font | null, size: 0, rise: 0 };
  private row = '';
  private open = false;

  constructor(private high: number, private names: Map<Font, string>, private type: Case) {}

  private end(): void {
    if (this.open) this.row += '>';
    this.open = false;
    if (this.row) this.out.push(`[${this.row}] TJ`);
    this.row = '';
  }
  private letter(id: number, wide: number, want: number): void {
    const { font } = this.now;
    if (!this.open) this.row += '<';
    this.open = true;
    this.row += hex(id, font!.drawn ? 2 : 4);
    const closer = Math.round(wide - want);
    if (!closer) return;
    this.row += `>${closer}`;
    this.open = false;
  }
  private look(font: Font, size: number, rise: number): void {
    const { now } = this;
    if (font === now.font && size === now.size && rise === now.rise) return;
    this.end();
    if (font !== now.font || size !== now.size) this.out.push(`${this.name(font)} ${plain(size)} Tf`);
    if (rise !== now.rise) this.out.push(`${plain(rise)} Ts`);
    this.now = { font, size, rise };
  }
  private name(font: Font): string {
    this.fonts.add(font);
    if (!this.names.has(font)) this.names.set(font, `/F${this.names.size + 1}`);
    return this.names.get(font)!;
  }

  line({ x, y, space, words }: Line): void {
    this.out.push(`1 0 0 1 ${plain(x)} ${plain(this.high - y)} Tm`);
    for (const { inks, gap } of words) {
      for (const { set, size, rise } of inks)
        for (const { font, glyphs } of set.pieces) {
          this.look(font, size, rise);
          for (const g of glyphs) this.letter(g.id, font.type?.wide(g.id) ?? g.wide, g.wide);
        }
      if (!gap) continue;
      // A space is a letter too. Otherwise nobody could copy two words.
      const { font, size, rise } = this.now;
      const has = font?.type?.has(' ') ? { font, glyphs: font.type.set(' ') } : this.type.set(' ', 'plain').pieces[0]!;
      const blank = has.glyphs[0]!;
      has.font.used.set(blank.id, ' ');
      if (has.font !== font) this.look(has.font, size || 10, rise);
      this.letter(blank.id, blank.wide, (space * 1000) / (size || 10));
    }
    this.end();
  }
}

/** Where a link goes that leads out of the book. */
function address(to: string): Words | null {
  try {
    return new Words(`(${new URL(to).href.replace(/[\\()]/g, '\\$&')})`);
  } catch {
    return null;
  }
}

/** `report` says how far it is, from 0 to 1. */
export async function press(laid: Laid, type: Case, prints: ReadonlyMap<string, Print>, { title, author, lang, places }: Pick<Text, 'title' | 'author' | 'lang' | 'places'>, report: (share: number) => void = () => {}): Promise<Uint8Array<ArrayBuffer>> {
  const pile = new Pile();
  const [root, parent, resources] = [pile.place(), pile.place(), pile.place()];
  const kids = laid.pages.map(() => pile.place());
  const names = new Map<Font, string>();
  const to = ({ page, y }: { page: number; y: number }): Thing => [kids[page]!, '/XYZ', null, Math.round(laid.high - y + 6), null];

  const pictures: Dict = new Map();
  const shown = new Map<string, { name: string; turn: number }>();
  for (const src of new Set(laid.pages.flatMap((p) => p.pictures.map((it) => it.src)))) {
    const it = prints.get(src);
    if (!it) continue;
    const at = `/P${shown.size + 1}`;
    shown.set(src, { name: at, turn: it.turn });
    pictures.set(at, await framed(pile, it));
  }

  const ink = async ({ lines, pictures: some, links }: Page, i: number) => {
    const pen = new Pen(laid.high, names, type);
    for (const { src, x, y, w, h } of some) {
      const it = shown.get(src);
      if (it) pen.out.push(`q ${placed(it.turn, x, laid.high - y - h, w, h).map(plain).join(' ')} cm ${it.name} Do Q`);
    }
    if (lines.length) {
      pen.out.push('BT');
      for (const line of lines) pen.line(line);
      pen.out.push('ET');
    }
    const annotations = links.flatMap(({ to: where, x, y, w, h }): Thing[] => {
      const Rect = [x, laid.high - y - h, x + w, laid.high - y].map((n) => Number(plain(n)));
      const it = dict({ Type: '/Annot', Subtype: '/Link', Rect, Border: [0, 0, 0] });
      if (/^(?:https?|mailto):/.test(where)) {
        const URI = address(where);
        return URI ? [pile.add(it.set('/A', dict({ S: '/URI', URI })))] : [];
      }
      const lies = places.get(where.replace(/^(?:note|in):/, ''));
      const spot = lies && laid.spots[lies[0]]?.[lies[1]];
      return spot ? [pile.add(it.set('/Dest', to(spot)))] : [];
    });
    pile.add(dict({ Type: '/Page', Parent: parent, Contents: await pile.packed(bytes(pen.out.join('\n'))), Annots: annotations.length ? annotations : undefined }), kids[i]);
  };
  for (const [i, page] of laid.pages.entries()) {
    await ink(page, i);
    if (i % 16 === 0) report((i / laid.pages.length) * 0.8);
  }

  const fonts: Dict = new Map();
  for (const [i, font] of [...names.keys()].entries()) fonts.set(names.get(font)!, await cast(pile, font, i));
  pile.add(dict({ Font: fonts, XObject: pictures.size ? pictures : undefined }), resources);
  pile.add(dict({ Type: '/Pages', Kids: kids, Count: kids.length, MediaBox: [0, 0, laid.wide, laid.high].map((n) => Number(plain(n))), Resources: resources }), parent);
  const Outlines = outlined(pile, laid.contents, to);
  pile.add(dict({
    Type: '/Catalog', Pages: parent, Outlines, PageMode: Outlines && '/UseOutlines', ViewerPreferences: dict({ DisplayDocTitle: true }),
    Lang: /^[\w-]+$/.test(lang) ? new Words(`(${lang})`) : undefined,
  }), root);
  report(0.9);

  const file = new Pdf(bytes('%PDF-1.7\n'));
  file.trailer.set('/Root', root).set('/Info', pile.add(dict({ Title: called(title), Author: author ? called(author) : undefined })));
  return write(file, pile.things);
}

/** Puts a picture into the file, with everything that belongs to it. */
async function framed(pile: Pile, { width, height, dict: about, data, mask, profile }: Print): Promise<Ref> {
  const read = (text: string) => new Reader(bytes(`<<${text}>>`)).next() as Dict;
  const size = { Type: '/XObject', Subtype: '/Image', Width: width, Height: height };
  const it: Dict = new Map([...dict(size), ...read(about)]);
  if (profile) {
    const based: Thing = ['/ICCBased', await pile.packed(profile.data, { N: profile.channels })];
    const space = it.get('/ColorSpace');
    it.set('/ColorSpace', Array.isArray(space) ? space.map((s, i) => (i === 1 ? based : s)) : based);
  }
  if (mask) it.set('/SMask', pile.add(new Stream(new Map([...dict(size), ...read(mask.dict)]), mask.data)));
  return pile.add(new Stream(it, data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data));
}

/** The table of contents that a reader shows next to the pages. */
function outlined(pile: Pile, contents: Laid['contents'], to: (spot: { page: number; y: number }) => Thing): Ref | undefined {
  if (!contents.length) return undefined;
  interface Entry {
    at: Ref;
    it: Dict;
    kids: Entry[];
    level: number;
  }
  const top: Entry = { at: pile.place(), it: dict({ Type: '/Outlines' }), kids: [], level: 0 };
  const path = [top];
  for (const { title, level, ...spot } of contents) {
    while (path.length > 1 && path.at(-1)!.level >= level) path.pop();
    const entry: Entry = { at: pile.place(), it: dict({ Title: called(title), Parent: path.at(-1)!.at, Dest: to(spot) }), kids: [], level };
    path.at(-1)!.kids.push(entry);
    path.push(entry);
  }
  const close = ({ at, it, kids }: Entry): void => {
    kids.forEach((kid, i) => {
      if (i) kid.it.set('/Prev', kids[i - 1]!.at);
      if (kids[i + 1]) kid.it.set('/Next', kids[i + 1]!.at);
      close(kid);
    });
    // Only the first level is open. A minus says that there is more below it.
    if (kids.length) it.set('/First', kids[0]!.at).set('/Last', kids.at(-1)!.at).set('/Count', at === top.at ? kids.length : -kids.length);
    pile.add(it, at);
  };
  close(top);
  return top.at;
}
