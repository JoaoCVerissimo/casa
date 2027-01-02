import { cleanJpeg, join } from './jpeg';
import { cleanPng } from './png';
import { cleanTiff, tiffPages } from './tiff';

/* WebP: chunks in a RIFF file -------------------------------------------------------------- */

const le = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0;
const name = (b: Uint8Array, i: number) => String.fromCharCode(...b.subarray(i, i + 4));

export function riff(b: Uint8Array): { list: { name: string; at: number; from: number; to: number }[]; end: number } {
  const end = Math.min(b.length, 8 + le(b, 4) + (le(b, 4) & 1));
  const list = [];
  for (let i = 12; i + 8 <= end; ) {
    const size = le(b, i + 4);
    list.push({ name: name(b, i), at: i, from: i + 8, to: Math.min(end, i + 8 + size) });
    i += 8 + size + (size & 1);
  }
  return { list, end };
}

export function cleanWebp(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const { list, end } = riff(b);
  const kept = list.filter((c) => c.name !== 'EXIF' && c.name !== 'XMP ');
  const out = join([b.subarray(0, 12), ...kept.map((c) => b.subarray(c.at, Math.min(end, c.to + ((c.to - c.from) & 1))))]);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  // The header promises Exif and XMP. Now there is none.
  if (kept[0]?.name === 'VP8X') out[20]! &= ~0x0c;
  return out;
}

/* HEIC and AVIF: boxes in boxes --------------------------------------------------------------- */

interface Box {
  name: string;
  from: number;
  to: number;
}

/** Finds the boxes that carry Exif and XMP, and says which bytes of the file they are. */
export function heifNotes(b: Uint8Array): { kind: 'exif' | 'xmp'; from: number; to: number }[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const boxes = (from: number, to: number): Box[] => {
    const out: Box[] = [];
    for (let i = from; i + 8 <= to; ) {
      let size = v.getUint32(i);
      let head = 8;
      if (size === 1) {
        size = Number(v.getBigUint64(i + 8));
        head = 16;
      } else if (size === 0) size = to - i;
      if (size < head || i + size > to) break;
      out.push({ name: name(b, i + 4), from: i + head, to: i + size });
      i += size;
    }
    return out;
  };
  const meta = boxes(0, b.length).find((x) => x.name === 'meta');
  if (!meta) return [];
  const inside = boxes(meta.from + 4, meta.to);
  const [infos, places, data] = ['iinf', 'iloc', 'idat'].map((n) => inside.find((x) => x.name === n));
  if (!infos || !places) return [];
  const wanted = new Map<number, 'exif' | 'xmp'>();
  for (const x of boxes(infos.from + (b[infos.from] === 0 ? 6 : 8), infos.to)) {
    const version = b[x.from]!;
    if (x.name !== 'infe' || version < 2) continue;
    const wide = version === 2 ? 2 : 4;
    const id = wide === 2 ? v.getUint16(x.from + 4) : v.getUint32(x.from + 4);
    const type = name(b, x.from + 6 + wide);
    if (type === 'Exif') wanted.set(id, 'exif');
    else if (type === 'mime' && new TextDecoder().decode(b.subarray(x.from + 10 + wide, x.to)).includes('rdf+xml')) wanted.set(id, 'xmp');
  }
  const version = b[places.from]!;
  let i = places.from + 4;
  const read = (size: number): number => {
    const n = size === 0 ? 0 : size === 2 ? v.getUint16(i) : size === 4 ? v.getUint32(i) : Number(v.getBigUint64(i));
    i += size;
    return n;
  };
  const [sizes, more] = [b[i]!, b[i + 1]!];
  i += 2;
  const [offsetSize, lengthSize, baseSize, indexSize] = [sizes >> 4, sizes & 15, more >> 4, version ? more & 15 : 0];
  const out: ReturnType<typeof heifNotes> = [];
  for (let n = read(version < 2 ? 2 : 4); n > 0; n--) {
    const id = read(version < 2 ? 2 : 4);
    const how = version ? read(2) & 15 : 0;
    i += 2;
    const base = read(baseSize);
    for (let k = read(2); k > 0; k--) {
      read(indexSize);
      const at = base + read(offsetSize);
      const long = read(lengthSize);
      const kind = wanted.get(id);
      if (!kind || how > 1) continue;
      const from = at + (how === 1 ? (data?.from ?? 0) : 0);
      if (from + long <= b.length) out.push({ kind, from, to: from + long });
    }
  }
  return out;
}

/**
 * Overwrites the notes in place, because everything else in the file is found by counting bytes. An Exif
 * block without a single entry stays, so that nobody trips over it.
 */
export function cleanHeif(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = join([b]);
  for (const { kind, from, to } of heifNotes(b)) {
    out.fill(kind === 'xmp' ? 0x20 : 0, from, to);
    if (kind === 'exif') out.set([0, 0, 0, 6, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49, 0x2a, 0, 8, 0, 0, 0].slice(0, to - from), from);
  }
  return out;
}

/**
 * Cameras put a small preview of the whole picture into their notes. After cutting something off, that
 * preview would still show it. This takes the preview out, and leaves the notes alone.
 */
export function dropPreview(exif: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = join([exif]);
  const from = String.fromCharCode(...out.subarray(0, 6)) === 'Exif\0\0' ? 6 : 0;
  const v = new DataView(out.buffer, from);
  try {
    const little = v.getUint16(0) === 0x4949;
    const first = v.getUint32(4, little);
    const link = first + 2 + v.getUint16(first, little) * 12;
    const second = v.getUint32(link, little);
    if (!second) return out;
    let [at, size] = [0, 0];
    const n = v.getUint16(second, little);
    for (let i = 0; i < n; i++) {
      const entry = second + 2 + i * 12;
      const tag = v.getUint16(entry, little);
      if (tag === 0x0201) at = v.getUint32(entry + 8, little);
      if (tag === 0x0202) size = v.getUint32(entry + 8, little);
    }
    if (at && size) out.fill(0, from + at, from + at + size);
    out.fill(0, from + second, from + second + 2 + n * 12 + 4);
    v.setUint32(link, 0, little);
  } catch {
    // Not written the way it should be. Then nobody will find the preview either, but better safe than sorry.
    return new Uint8Array(0);
  }
  return out;
}

/** The kinds of pictures that can be cleaned without touching a single pixel. */
export const CLEANERS: Record<string, (b: Uint8Array) => Uint8Array<ArrayBuffer>> = { jpeg: cleanJpeg, png: cleanPng, webp: cleanWebp, heic: cleanHeif, avif: cleanHeif, tiff: cleanTiff };
/** Whether that works for this very file. Some TIFFs have something in them that I do not know, and I leave those alone. */
export const cleanable = (b: Uint8Array, kind: string): boolean => (kind === 'tiff' ? !!tiffPages(b) : kind in CLEANERS);
