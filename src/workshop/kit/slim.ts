import { greyJpeg } from './grey';
import { bareJpeg, jpegInfo } from './jpeg';
import { contents, isDict, letters, Op, peel, Reader, Ref, sheets, Stream, write, type Dict, type Pdf, type Thing } from './objects';
import { deflate } from './png';

/** How much of the pictures may get lost. `dots` is for every inch of the page, and `quality` is what a JPEG means by it. */
export interface Diet {
  dots: number;
  quality: number;
}
export const DIETS = {
  none: null,
  print: { dots: 220, quality: 84 },
  screen: { dots: 150, quality: 74 },
  small: { dots: 96, quality: 52 },
} satisfies Record<string, Diet | null>;
export type DietId = keyof typeof DIETS;

/** Whoever can open pictures and make them smaller. In a browser that is a canvas. */
export interface Painter<P> {
  /** As large as somebody wants it, in exactly the colours that are in the file: no profile, and no turning. */
  open(jpeg: Uint8Array<ArrayBuffer>, w: number, h: number): Promise<P>;
  /** The same out of plain numbers, four for every dot. There are `wide` dots in a row. */
  from(rgba: Uint8ClampedArray<ArrayBuffer>, wide: number, w: number, h: number): Promise<P>;
  rgba(it: P): Uint8ClampedArray;
  jpeg(it: P, quality: number): Promise<Uint8Array>;
}

type Matrix = readonly [number, number, number, number, number, number];
const times = (m: Matrix, [a, b, c, d, e, f]: Matrix): Matrix => [a * m[0] + b * m[2], a * m[1] + b * m[3], c * m[0] + d * m[2], c * m[1] + d * m[3], e * m[0] + f * m[2] + m[4], e * m[1] + f * m[3] + m[5]];
const matrix = (it: number[] | null): Matrix => (it?.length === 6 ? (it as unknown as Matrix) : [1, 0, 0, 1, 0, 0]);

/** Every step of a drawing that has to do with pictures: what comes before it, and its name. */
export function* steps(b: Uint8Array): Generator<[name: string, before: Thing[]]> {
  const r = new Reader(b);
  let before: Thing[] = [];
  for (;;) {
    const it = r.next();
    if (it === undefined) {
      if (r.at >= b.length) return;
      // A bracket that nobody has opened.
      r.at++;
    } else if (!(it instanceof Op)) before.push(it);
    else {
      if (it.name === 'ID') {
        // A small picture in the middle of the drawing. Its bytes could look like anything.
        r.at++;
        while (r.at < b.length && !(b[r.at] === 69 && b[r.at + 1] === 73 && b[r.at - 1]! <= 32 && (b[r.at + 2] ?? 32) <= 32)) r.at++;
        r.at += 2;
      } else yield [it.name, before];
      before = [];
    }
  }
}

/**
 * How many dots every picture has for an inch of paper, where it is shown the largest. One that I cannot be sure
 * about, because it is in a pattern or on a note, is not in here.
 */
export async function density(pdf: Pdf): Promise<Map<number, number>> {
  const found = new Map<number, number>();
  const unsure = new Set<number>();
  const drawings = new Map<Stream, Uint8Array | null>();
  const drawing = async (it: Stream) => {
    if (!drawings.has(it)) drawings.set(it, await contents(pdf, it).catch(() => null));
    return drawings.get(it)!;
  };
  /** Everything in there that is a picture could be of any size. */
  const doubt = (resources: Dict | null, deep = 0) => {
    for (const it of pdf.dict(resources?.get('/XObject'))?.values() ?? []) {
      const got = pdf.get(it);
      if (it instanceof Ref && got instanceof Stream && !unsure.has(it.n)) {
        unsure.add(it.n);
        if (deep < 12) doubt(pdf.dict(got.dict.get('/Resources')), deep + 1);
      }
    }
  };
  const walk = async (parts: Uint8Array[], resources: Dict, start: Matrix, deep: number): Promise<void> => {
    const pictures = pdf.dict(resources.get('/XObject'));
    for (const it of pdf.dict(resources.get('/Pattern'))?.values() ?? []) doubt(pdf.dict(pdf.dict(it)?.get('/Resources')));
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length + 1, 0)).fill(10);
    parts.reduce((at, p) => (all.set(p, at), at + p.length + 1), 0);
    let now = start;
    const kept: Matrix[] = [];
    for (const [name, before] of steps(all)) {
      if (name === 'q') kept.push(now);
      else if (name === 'Q') now = kept.pop() ?? now;
      else if (name === 'cm' && before.length >= 6 && before.slice(-6).every((n) => typeof n === 'number')) now = times(now, before.slice(-6) as unknown as Matrix);
      else if (name === 'Do') {
        const ref = pictures?.get(String(before.at(-1)));
        const it = pdf.get(ref);
        if (!(ref instanceof Ref) || !(it instanceof Stream)) continue;
        if (it.dict.get('/Subtype') === '/Image') {
          const [w, h] = [Number(pdf.get(it.dict.get('/Width'))), Number(pdf.get(it.dict.get('/Height')))];
          const dots = Math.min((w / Math.hypot(now[0], now[1])) * 72, (h / Math.hypot(now[2], now[3])) * 72);
          if (dots > 0) found.set(ref.n, Math.min(found.get(ref.n) ?? Infinity, dots));
        } else if (deep < 12) {
          const own = pdf.dict(it.dict.get('/Resources')) ?? resources;
          const inside = await drawing(it);
          if (inside) await walk([inside], own, times(now, matrix(pdf.numbers(it.dict.get('/Matrix')))), deep + 1);
          else doubt(own);
        }
      }
    }
  };
  for (const { dict, resources } of sheets(pdf)) {
    const had = pdf.get(dict.get('/Contents'));
    const streams = (Array.isArray(had) ? had.map((it) => pdf.get(it)) : [had]).filter((it) => it instanceof Stream);
    const parts = await Promise.all(streams.map(drawing));
    const unit = Number(pdf.get(dict.get('/UserUnit')) ?? 1) || 1;
    if (parts.every((p) => p !== null)) await walk(parts, resources, [unit, 0, 0, unit, 0, 0], 0);
    else doubt(resources);
    for (const note of pdf.list(dict.get('/Annots')) ?? [])
      for (const look of pdf.dict(pdf.dict(note)?.get('/AP'))?.values() ?? []) {
        const it = pdf.get(look);
        for (const one of it instanceof Stream ? [it] : isDict(it) ? it.values() : []) doubt(pdf.dict(pdf.dict(one)?.get('/Resources')));
      }
  }
  for (const n of unsure) found.delete(n);
  return found;
}

/** How many colours a picture is made of, or null if it is none of the ordinary kinds. */
function channels(pdf: Pdf, it: Thing | undefined): 1 | 3 | null {
  const space = pdf.get(it);
  const name = Array.isArray(space) ? pdf.get(space[0]) : space;
  if (name === '/ICCBased' && Array.isArray(space)) {
    const n = pdf.get(pdf.dict(space[1])?.get('/N'));
    return n === 1 || n === 3 ? n : null;
  }
  return name === '/DeviceGray' || name === '/G' || name === '/CalGray' ? 1 : name === '/DeviceRGB' || name === '/RGB' || name === '/CalRGB' ? 3 : null;
}

/** Plain numbers with four to a pixel, or null if they are not written down in an ordinary way. */
function spread(data: Uint8Array, count: number, each: 1 | 3, bits: unknown): Uint8ClampedArray<ArrayBuffer> | null {
  const wide = bits === 16 ? 2 : bits === 8 ? 1 : 0;
  if (!wide || data.length < count * each * wide) return null;
  const out = new Uint8ClampedArray(count * 4).fill(255);
  // Of sixteen bits, the first eight are the ones that a JPEG can keep.
  for (let i = 0, k = 0; i < count * 4; i += 4) for (let c = 0; c < 3; c++) out[i + c] = data[each === 3 ? k++ * wide : c < 2 ? k * wide : k++ * wide]!;
  return out;
}
const first = (rgba: Uint8ClampedArray): Uint8Array<ArrayBuffer> => Uint8Array.from({ length: rgba.length / 4 }, (_, i) => rgba[i * 4]!);

export interface Slimmed {
  data: Uint8Array<ArrayBuffer>;
  /** How many pictures there are, and how many of them are smaller now. */
  pictures: number;
  smaller: number;
  /** The numbers of the ones that have changed. */
  changed: Set<number>;
}

/** Makes a PDF as small as it goes, without anything on its pages looking worse than the diet allows. */
export async function slim<P>(pdf: Pdf, diet: Diet | null, painter: Painter<P>, step: (share: number) => void = () => {}): Promise<Slimmed> {
  const all: [number, Stream][] = [];
  const masks = new Set<number>();
  for (const n of pdf.places.keys()) {
    let it: Thing;
    try {
      it = pdf.get(new Ref(n));
    } catch {
      // Nothing points at it, or writing it down will fail as well.
      continue;
    }
    if (!(it instanceof Stream) || it.dict.get('/Subtype') !== '/Image') continue;
    all.push([n, it]);
    for (const name of ['/SMask', '/Mask']) {
      const mask = it.dict.get(name);
      if (mask instanceof Ref) masks.add(mask.n);
    }
  }
  const pictures = all.filter(([n]) => !masks.has(n));
  const swap = new Map<number, Thing>();
  const changed = new Set<number>();
  if (diet) {
    const dots = await density(pdf);
    for (const [i, [n, it]] of pictures.entries()) {
      step(i / pictures.length);
      const share = Math.min(1, dots.has(n) && dots.get(n)! > diet.dots * 1.2 ? diet.dots / dots.get(n)! : 1);
      const made = await lighter(pdf, it, share, diet.quality, painter).catch((e: unknown) => (console.warn(e), null));
      if (made) {
        swap.set(n, made);
        changed.add(n);
      }
      // What shines through does not have to be sharper than the picture itself.
      const mask = it.dict.get('/SMask');
      const thin = made && share < 1 && mask instanceof Ref && !swap.has(mask.n) ? await thinner(pdf, mask, made, painter) : null;
      if (thin) swap.set((mask as Ref).n, thin);
    }
  }
  step(1);
  return { data: await write(pdf, swap, new Set(['/PieceInfo', '/Thumb'])), pictures: pictures.length, smaller: changed.size, changed };
}

async function lighter<P>(pdf: Pdf, it: Stream, share: number, quality: number, painter: Painter<P>): Promise<Stream | null> {
  const { dict } = it;
  const get = (name: string) => pdf.get(dict.get(name));
  const [w, h, each] = [Number(get('/Width')), Number(get('/Height')), channels(pdf, dict.get('/ColorSpace'))];
  const mask = get('/SMask');
  if (!each || !(w * h > 4096) || get('/ImageMask') === true || Array.isArray(get('/Mask')) || get('/SMaskInData') || (mask instanceof Stream && mask.dict.has('/Matte'))) return null;
  const { data, left } = await peel(pdf, it);
  if (left.length > 1 || (left[0] && (left[0].name !== '/DCTDecode' || left[0].how?.has('/ColorTransform')))) return null;
  const [w2, h2] = [Math.max(1, Math.round(w * share)), Math.max(1, Math.round(h * share))];
  let picture: P;
  if (left.length) {
    const info = jpegInfo(data);
    if (!info || info.bits !== 8 || info.channels !== each || info.width !== w || info.height !== h) return null;
    // It has been through this before. Once more would only make it worse.
    if (share === 1 && (info.quality ?? 100) <= quality + 6) return null;
    picture = await painter.open(bareJpeg(data), w2, h2);
  } else {
    const plain = spread(data, w * h, each, get('/BitsPerComponent'));
    if (!plain) return null;
    picture = await painter.from(plain, w, w2, h2);
  }
  const made = each === 1 ? greyJpeg(first(painter.rgba(picture)), w2, h2, quality) : await painter.jpeg(picture, quality);
  // Plain numbers are how screenshots and drawings come. A JPEG does not suit them, so it has to be worth it.
  if (made.length > it.data.length * (left.length ? 0.85 : 0.6)) return null;
  const said = new Map([...dict].filter(([name]) => !['/Filter', '/F', '/DecodeParms', '/DP', '/Length', '/Metadata'].includes(name)));
  return new Stream(said.set('/Width', w2).set('/Height', h2).set('/BitsPerComponent', 8).set('/Filter', '/DCTDecode'), made);
}

async function thinner<P>(pdf: Pdf, ref: Ref, { dict }: Stream, painter: Painter<P>): Promise<Stream | null> {
  const it = pdf.get(ref);
  if (!(it instanceof Stream)) return null;
  const [w, h, w2, h2] = [Number(pdf.get(it.dict.get('/Width'))), Number(pdf.get(it.dict.get('/Height'))), Number(dict.get('/Width')), Number(dict.get('/Height'))];
  if (w <= w2 || h <= h2 || channels(pdf, it.dict.get('/ColorSpace')) !== 1) return null;
  const { data, left } = await peel(pdf, it);
  const plain = left.length ? null : spread(data, w * h, 1, pdf.get(it.dict.get('/BitsPerComponent')));
  if (!plain) return null;
  const made = await deflate(first(painter.rgba(await painter.from(plain, w, w2, h2))));
  if (made.length >= it.data.length) return null;
  const said = new Map([...it.dict].filter(([name]) => !['/Filter', '/DecodeParms', '/Length', '/Metadata'].includes(name)));
  return new Stream(said.set('/Width', w2).set('/Height', h2).set('/BitsPerComponent', 8).set('/Filter', '/FlateDecode'), made);
}

/** The pages on which something has changed, the first one is 0. */
export function touched(pdf: Pdf, changed: ReadonlySet<number>): number[] {
  const has = (resources: Dict | null, deep = 0): boolean =>
    [...(pdf.dict(resources?.get('/XObject'))?.values() ?? [])].some((it) => (it instanceof Ref && changed.has(it.n)) || (deep < 6 && has(pdf.dict(pdf.dict(it)?.get('/Resources')), deep + 1)));
  return sheets(pdf).flatMap(({ resources }, i) => (has(resources) ? [i] : []));
}

/** Whether it says that it is made to be kept for a hundred years. */
export async function archived(pdf: Pdf): Promise<boolean> {
  const it = pdf.get(pdf.dict(pdf.trailer.get('/Root'))?.get('/Metadata'));
  const text = it instanceof Stream ? await contents(pdf, it).catch(() => null) : null;
  return !!text && letters(text).includes('pdfaid:part');
}
