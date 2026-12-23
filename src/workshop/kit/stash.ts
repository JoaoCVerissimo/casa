import { join } from './jpeg';

/* Behind the picture --------------------------------------------------------------------------- */

const END = [0x50, 0x4b, 5, 6];

/** Where a ZIP at the end of a file keeps its table of contents, and where it really begins. */
function zipAt(b: Uint8Array): { end: number; table: number; many: number; start: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // Its last block has at least 22 bytes, and up to 65535 for a comment.
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) {
    if (!END.every((x, k) => b[i + k] === x)) continue;
    const [many, size, said] = [v.getUint16(i + 10, true), v.getUint32(i + 12, true), v.getUint32(i + 16, true)];
    const table = i - size;
    if (table < 0 || (many && v.getUint32(table, true) !== 0x02014b50)) continue;
    // The first file it lists sits at the start. Offsets count from there, or from the start of the whole file.
    const first = many ? v.getUint32(table + 42, true) : said;
    const start = many && table - said + first < b.length && v.getUint32(table - said + first, true) === 0x04034b50 ? table - said + first : first;
    return { end: i, table, many, start };
  }
  return null;
}

/** Moves a ZIP along, by telling it how far. */
function shift(zip: Uint8Array, by: number): Uint8Array<ArrayBuffer> {
  const out = join([zip]);
  const v = new DataView(out.buffer);
  const it = zipAt(out);
  if (!it) throw new Error('This is not a ZIP');
  for (let i = it.table, n = it.many; n > 0; n--) {
    v.setUint32(i + 42, v.getUint32(i + 42, true) + by, true);
    i += 46 + v.getUint16(i + 28, true) + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  v.setUint32(it.end + 16, v.getUint32(it.end + 16, true) + by, true);
  return out;
}

/** Puts a ZIP behind a picture. The file is both then: programs for pictures see one, and programs for ZIP files the other. */
export const behind = (picture: Uint8Array, zip: Uint8Array): Uint8Array<ArrayBuffer> => join([picture, shift(zip, picture.length)]);

/** The ZIP behind a picture, on its own again. */
export function findBehind(b: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const it = zipAt(b);
  if (!it || it.start === 0 || !it.many) return null;
  const zip = join([b.subarray(it.start)]);
  const v = new DataView(zip.buffer);
  const own = v.getUint32(it.table - it.start + 42, true);
  return own === 0 ? zip : shift(zip, -own);
}

/* In the pixels -------------------------------------------------------------------------------- */

const MARK = [0x43, 0x41, 0x53, 0x41];
/** What says how much there is, one bit in every colour of the first pixels. */
const HEAD = 72;

/** How many bytes fit into a picture that has so many pixels which are not see-through. */
export const room = (solid: number, bits: number): number => Math.max(0, Math.floor(((solid * 3 - HEAD) * bits) / 8));

/** Counts the pixels that can carry something. */
export function solid(rgba: Uint8Array | Uint8ClampedArray): number {
  let n = 0;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] === 255) n++;
  return n;
}

/** Walks over the colours of a picture, and leaves out what is see-through. */
function* spots(rgba: Uint8Array | Uint8ClampedArray): Generator<number> {
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] !== 255) continue;
    yield i;
    yield i + 1;
    yield i + 2;
  }
}

/** Hides bytes in the lowest bits of the colours, where nobody sees a difference. */
export function tuck(rgba: Uint8Array | Uint8ClampedArray, data: Uint8Array, bits: number): void {
  const head = new Uint8Array(9);
  head.set(MARK);
  head[4] = bits;
  new DataView(head.buffer).setUint32(5, data.length);
  const walk = spots(rgba);
  const put = (from: Uint8Array, wide: number) => {
    const mask = (1 << wide) - 1;
    let held = 0;
    let n = 0;
    let i = 0;
    while (i < from.length || n > 0) {
      while (n < wide && i < from.length) {
        held = (held << 8) | from[i++]!;
        n += 8;
      }
      // The last piece may be short. Then zeros follow it.
      const v = n >= wide ? (held >>> (n - wide)) & mask : (held << (wide - n)) & mask;
      n = Math.max(0, n - wide);
      held &= (1 << n) - 1;
      const at = walk.next().value as number | undefined;
      if (at === undefined) throw new Error('It does not fit');
      const old = rgba[at]!;
      let now = (old & ~mask) | v;
      // The nearest colour that carries the same bits.
      const far = mask + 1;
      if (now - old > far >> 1 && now - far >= 0) now -= far;
      else if (old - now > far >> 1 && now + far <= 255) now += far;
      rgba[at] = now;
    }
  };
  put(head, 1);
  put(data, bits);
}

/** Finds what somebody has hidden there. */
export function untuck(rgba: Uint8Array | Uint8ClampedArray): Uint8Array<ArrayBuffer> | null {
  const walk = spots(rgba);
  const take = (many: number, wide: number): Uint8Array<ArrayBuffer> | null => {
    const out = new Uint8Array(many);
    const mask = (1 << wide) - 1;
    let held = 0;
    let n = 0;
    for (let i = 0; i < many; ) {
      const at = walk.next().value as number | undefined;
      if (at === undefined) return null;
      held = (held << wide) | (rgba[at]! & mask);
      n += wide;
      if (n < 8) continue;
      n -= 8;
      out[i++] = held >>> n;
      held &= (1 << n) - 1;
    }
    return out;
  };
  const head = take(9, 1);
  if (!head || !MARK.every((v, i) => head[i] === v) || head[4]! < 1 || head[4]! > 4) return null;
  const many = new DataView(head.buffer).getUint32(5);
  return many > rgba.length * 2 ? null : take(many, head[4]!);
}
