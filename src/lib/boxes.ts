/**
 * MP4 and QuickTime files are boxes in boxes, and most of them hold a film or a book that is larger than what somebody's
 * computer can remember at once. So this reads the labels of the boxes, goes into the right ones, and leaves the rest alone.
 */

export const bytes = async (file: Blob, from: number, many: number): Promise<DataView> => new DataView(await file.slice(from, from + many).arrayBuffer());
export const text = (v: DataView, at: number, long: number, how = 'utf-8') => new TextDecoder(how).decode(new Uint8Array(v.buffer, v.byteOffset + at, Math.max(0, Math.min(long, v.byteLength - at))));
/** Programs that write UTF-16 say so with the first two bytes. */
export const marked = (v: DataView, at: number, long: number): string => {
  const sign = long > 1 ? v.getUint16(at) : 0;
  return sign === 0xfeff ? text(v, at + 2, long - 2, 'utf-16be') : sign === 0xfffe ? text(v, at + 2, long - 2, 'utf-16le') : text(v, at, long);
};
/** MP3s write down sizes with seven bits to a byte, so that nobody mistakes them for sound. */
export const synchsafe = (v: DataView, at: number) => (v.getUint8(at) << 21) | (v.getUint8(at + 1) << 14) | (v.getUint8(at + 2) << 7) | v.getUint8(at + 3);

/** What is in a box, without the name on it. */
export interface Box {
  type: string;
  from: number;
  to: number;
}
export async function* boxes(file: Blob, { from, to }: Omit<Box, 'type'>): AsyncGenerator<Box> {
  while (from + 8 <= to) {
    const head = await bytes(file, from, 16);
    const small = head.getUint32(0);
    // Large ones have their size further back, and the last one may just say "all the rest".
    const [size, skip] = small === 1 ? [Number(head.getBigUint64(8)), 16] : [small || to - from, 8];
    if (size < skip || from + size > to) return;
    yield { type: text(head, 4, 4, 'latin1'), from: from + skip, to: from + size };
    from += size;
  }
}
/** Goes into one box after the other. */
export async function inside(file: Blob, box: Omit<Box, 'type'>, ...path: string[]): Promise<Box | null> {
  let now: Box | null = { type: '', ...box };
  for (const type of path) {
    let found: Box | null = null;
    for await (const it of boxes(file, now)) {
      if (it.type !== type) continue;
      found = it;
      break;
    }
    if (!(now = found)) return null;
  }
  return now;
}
/** Everything in a box. */
export const all = (file: Blob, box: Box) => bytes(file, box.from, box.to - box.from);
