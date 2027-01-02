/** A TIFF is made of lists of entries, and everything in it is found by counting bytes. A block of Exif is one as well. */

export interface Entry {
  tag: number;
  type: number;
  count: number;
  /** Where the entry is in the file, where its value begins, and where that ends. */
  at: number;
  from: number;
  to: number;
}

/** How many bytes one of each type takes. */
const SIZES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4];

export const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** Two letters at the beginning say which end of a number comes first. */
export const littleEnd = (v: DataView): boolean => v.getUint16(0) === 0x4949;

/** What is in one of its lists. Throws when it is not all there. */
export function entriesAt(v: DataView, at: number): Entry[] {
  const little = littleEnd(v);
  return Array.from({ length: v.getUint16(at, little) }, (_, i) => {
    const e = at + 2 + i * 12;
    const [tag, type, count] = [v.getUint16(e, little), v.getUint16(e + 2, little), v.getUint32(e + 4, little)];
    const size = (SIZES[type] ?? 0) * count;
    // What fits into four bytes stands right there.
    const from = size > 4 ? v.getUint32(e + 8, little) : e + 8;
    return { tag, type, count, at: e, from, to: from + size };
  });
}
/** The same, and where the next list is. */
export function listAt(v: DataView, at: number): { entries: Entry[]; next: number } {
  const entries = entriesAt(v, at);
  return { entries, next: v.getUint32(at + 2 + entries.length * 12, littleEnd(v)) };
}

export const numbers = (v: DataView, { type, count, from }: Entry): number[] =>
  Array.from({ length: count }, (_, i) => (type === 3 ? v.getUint16(from + i * 2, littleEnd(v)) : v.getUint32(from + i * 4, littleEnd(v))));

/** What it takes to show the picture the way it is: its size, its colours, how it is packed and where. Everything else is talk. */
const NEEDED = new Set([
  254, 255, 256, 257, 258, 259, 262, 263, 264, 265, 266, 273, 274, 277, 278, 279, 280, 281, 282, 283, 284, 286, 287, 290, 291, 292, 293, 296, 297, 301, 317, 318, 319, 320, 321, 322, 323, 324, 325,
  332, 334, 336, 338, 339, 340, 341, 342, 347, 529, 530, 531, 532, 34675,
]);
/** More pictures inside of this one, the layers of Photoshop, and what only the camera of a raw photo understands. */
const STRANGE = [330, 37724, 50706];
/** Every usual way to pack it, and every usual meaning of its numbers. An old kind of JPEG (6) keeps its tables somewhere else. */
const PACKED = [1, 2, 3, 4, 5, 7, 8, 32773, 32946, 34925, 50000, 50001];
const MEANS = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10];

interface Page {
  at: number;
  kept: Entry[];
  next: number;
  /** Which bytes of the file are the picture, and what there is to know about it. */
  bytes: [from: number, to: number][];
}

/** All of its pictures, if I understand every one of them. Otherwise null, and then nobody should touch it. */
export function tiffPages(b: Uint8Array): Page[] | null {
  const pages: Page[] = [];
  try {
    const v = viewOf(b);
    if (v.getUint16(2, littleEnd(v)) !== 42) return null;
    for (let at = v.getUint32(4, littleEnd(v)); at; at = pages.at(-1)!.next) {
      // Some go round in circles.
      if (pages.length > 998 || pages.some((p) => p.at === at)) return null;
      const { entries, next } = listAt(v, at);
      const get = (tag: number, otherwise?: number[]) => {
        const it = entries.find((e) => e.tag === tag);
        return it ? numbers(v, it) : otherwise;
      };
      const [starts, sizes] = [get(324) ?? get(273), get(325) ?? get(279)];
      const [wide, high, packed, means] = [get(256)?.[0], get(257)?.[0], get(259, [1])![0]!, get(262)?.[0] ?? -1];
      if (!starts?.length || starts.length !== sizes?.length || !wide || !high || !PACKED.includes(packed) || !MEANS.includes(means) || entries.some((e) => STRANGE.includes(e.tag))) return null;
      // Some programs write down fewer bytes than there are. Readers know better, and I would lose the rest.
      const bits = get(258, [1])!;
      const all = Math.ceil((wide * bits[0]! * get(277, [1])![0]!) / 8) * high;
      if (packed === 1 && sizes.reduce((sum, n) => sum + n, 0) < all) return null;
      const kept = entries.filter((e) => NEEDED.has(e.tag));
      const bytes = [...kept.filter((e) => e.to - e.from > 4).map((e): [number, number] => [e.from, e.to]), ...starts.map((from, i): [number, number] => [from, from + sizes[i]!])];
      if (kept.some((e) => !SIZES[e.type]) || bytes.some(([, to]) => to > b.length)) return null;
      pages.push({ at, kept, next, bytes });
    }
  } catch {
    // It ends too soon, or it points at something that is not there.
    return null;
  }
  return pages.length ? pages : null;
}

/**
 * The same picture, bit by bit, without anything it says about itself. Everything stays where it is, because it is found by
 * counting bytes, and only what belongs to the picture is taken over. So nothing stays behind in a gap either.
 */
export function cleanTiff(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const pages = tiffPages(b);
  if (!pages) throw new Error('This TIFF has something in it that I do not know.');
  const out = new Uint8Array(pages.reduce((end, { at, kept, bytes }) => bytes.reduce((most, [, to]) => Math.max(most, to), Math.max(end, at + 6 + kept.length * 12)), 8));
  out.set(b.subarray(0, 8));
  const v = viewOf(out);
  for (const { bytes } of pages) for (const [from, to] of bytes) out.set(b.subarray(from, to), from);
  for (const { at, kept, next } of pages) {
    v.setUint16(at, kept.length, littleEnd(v));
    kept.forEach((e, i) => out.set(b.subarray(e.at, e.at + 12), at + 2 + i * 12));
    v.setUint32(at + 2 + kept.length * 12, next, littleEnd(v));
  }
  return out;
}
