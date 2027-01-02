import { join } from './jpeg';

export interface Chunk {
  name: string;
  /** Where it begins, where its contents begin, and where they end. Its checksum follows. */
  at: number;
  from: number;
  to: number;
}

const long = (b: Uint8Array, i: number) => (((b[i] ?? 0) << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0;
const four = (n: number): number[] => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

/** Takes a PNG apart. `end` is where the picture is over. It is `cut` if the file stops in the middle of it. */
export function chunks(b: Uint8Array): { list: Chunk[]; end: number; cut: boolean } {
  const list: Chunk[] = [];
  let i = 8;
  while (i + 12 <= b.length) {
    const to = i + 8 + long(b, i);
    const name = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (to + 4 > b.length || !/^[A-Za-z]{4}$/.test(name)) break;
    list.push({ name, at: i, from: i + 8, to });
    i = to + 4;
    if (name === 'IEND') break;
  }
  return { list, end: i, cut: list.at(-1)?.name !== 'IEND' && (i + 12 > b.length || /^[A-Za-z]{4}$/.test(String.fromCharCode(...b.subarray(i + 4, i + 8)))) };
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
/** Carries a checksum on. It starts with 0. */
export function crcOn(c: number, p: Uint8Array): number {
  c = ~c;
  for (let i = 0; i < p.length; i++) c = TABLE[(c ^ p[i]!) & 255]! ^ (c >>> 8);
  return ~c >>> 0;
}
export const crc = (...parts: Uint8Array[]): number => parts.reduce(crcOn, 0);

const chunk = (name: string, data: Uint8Array): Uint8Array[] => {
  const tag = Uint8Array.from(name, (c) => c.charCodeAt(0));
  return [Uint8Array.from(four(data.length)), tag, data, Uint8Array.from(four(crc(tag, data)))];
};

const pipe = async (data: Uint8Array | Uint8Array[], through: GenericTransformStream): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob((Array.isArray(data) ? data : [data]) as BlobPart[]).stream().pipeThrough(through as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer());
export const deflate = (data: Uint8Array | Uint8Array[]): Promise<Uint8Array<ArrayBuffer>> => pipe(data, new CompressionStream('deflate'));
export const inflate = (data: Uint8Array | Uint8Array[]): Promise<Uint8Array<ArrayBuffer>> => pipe(data, new DecompressionStream('deflate'));

export interface PngInfo {
  width: number;
  height: number;
  bits: number;
  /** 0 grey, 2 colour, 3 a palette, 4 grey with transparency, 6 colour with transparency. */
  type: number;
  interlaced: boolean;
  /** Some of it is see-through, or may be. */
  clear: boolean;
  frames: number;
  profile: boolean;
  end: number;
}

export function pngInfo(b: Uint8Array): PngInfo | null {
  const { list, end } = chunks(b);
  const head = list[0];
  if (head?.name !== 'IHDR') return null;
  const type = b[head.from + 9]!;
  const film = list.find((c) => c.name === 'acTL');
  return { width: long(b, head.from), height: long(b, head.from + 4), bits: b[head.from + 8]!, type, interlaced: b[head.from + 12] === 1, clear: type >= 4 || list.some((c) => c.name === 'tRNS'), frames: film ? long(b, film.from) : 1, profile: list.some((c) => c.name === 'iCCP'), end };
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** Its colour profile, unpacked. */
export async function profileOf(b: Uint8Array): Promise<Uint8Array<ArrayBuffer> | null> {
  const it = chunks(b).list.find((c) => c.name === 'iCCP');
  // Its name, a zero, how it is packed, and then the profile.
  return it ? inflate(b.subarray(b.indexOf(0, it.from) + 2, it.to)) : null;
}

/** Its pixels, with four numbers each. Null when it is not one of the ordinary kinds, with 8 bits for every colour. */
export async function rgba(b: Uint8Array): Promise<{ data: Uint8Array<ArrayBuffer>; width: number; height: number; profile: Uint8Array<ArrayBuffer> | null } | null> {
  const info = pngInfo(b);
  if (!info || info.bits !== 8 || (info.type !== 2 && info.type !== 6) || info.interlaced) return null;
  const { data } = (await samples(b))!;
  const it = { width: info.width, height: info.height, profile: await profileOf(b) };
  if (info.type === 6) return { ...it, data };
  const out = new Uint8Array((data.length / 3) * 4).fill(255);
  for (let i = 0, k = 0; i < data.length; i += 3, k += 4) {
    out[k] = data[i]!;
    out[k + 1] = data[i + 1]!;
    out[k + 2] = data[i + 2]!;
  }
  return { ...it, data: out };
}

/** The plain numbers of a PNG, row by row, as they are in the file. Null when it is interlaced. */
export async function samples(b: Uint8Array): Promise<{ info: PngInfo; data: Uint8Array<ArrayBuffer>; row: number } | null> {
  const info = pngInfo(b);
  if (!info || info.interlaced) return null;
  const { list } = chunks(b);
  const raw = await inflate(list.filter((c) => c.name === 'IDAT').map((c) => b.subarray(c.from, c.to)));
  const step = Math.max(1, (CHANNELS[info.type]! * info.bits) >> 3);
  const row = Math.ceil((info.width * CHANNELS[info.type]! * info.bits) / 8);
  return { info, data: unfilter(raw, row, step, info.height), row };
}

/** Every row only says how it differs from what is next to it, or above it. The first byte says which. A PDF does the same. */
export function unfilter(raw: Uint8Array, row: number, step: number, high: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(row * high);
  for (let y = 0; y < high; y++) {
    const from = y * (row + 1);
    const how = raw[from];
    const at = y * row;
    out.set(raw.subarray(from + 1, from + 1 + row), at);
    if (how === 1) for (let i = step; i < row; i++) out[at + i]! += out[at + i - step]!;
    else if (how === 2 && y) for (let i = 0; i < row; i++) out[at + i]! += out[at + i - row]!;
    else if (how === 3) for (let i = 0; i < row; i++) out[at + i]! += ((i >= step ? out[at + i - step]! : 0) + (y ? out[at + i - row]! : 0)) >> 1;
    else if (how === 4)
      for (let i = 0; i < row; i++) {
        const a = i >= step ? out[at + i - step]! : 0;
        const u = y ? out[at + i - row]! : 0;
        const c = y && i >= step ? out[at + i - row - step]! : 0;
        const [pa, pb, pc] = [Math.abs(u - c), Math.abs(a - c), Math.abs(a + u - 2 * c)];
        out[at + i]! += pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
  }
  return out;
}

/** Writes a PNG. Only the numbers go in, so what comes out again is the same to the last bit. */
export async function encodePng(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, profile?: Uint8Array | null): Promise<Blob> {
  let clear = false;
  for (let i = 3; i < rgba.length && !clear; i += 4) clear = rgba[i] !== 255;
  const n = clear ? 4 : 3;
  const row = width * n;
  const plain = new Uint8Array(row * height);
  for (let i = 0, k = 0; i < rgba.length; i += 4) {
    plain[k++] = rgba[i]!;
    plain[k++] = rgba[i + 1]!;
    plain[k++] = rgba[i + 2]!;
    if (clear) plain[k++] = rgba[i + 3]!;
  }
  const out = new Uint8Array((row + 1) * height);
  const tries = Array.from({ length: 5 }, () => new Uint8Array(row));
  for (let y = 0; y < height; y++) {
    const at = y * row;
    let best = 0;
    let least = Infinity;
    for (let how = 0; how < 5; how++) {
      const line = tries[how]!;
      let sum = 0;
      for (let i = 0; i < row && sum < least; i++) {
        const a = i >= n ? plain[at + i - n]! : 0;
        const u = y ? plain[at + i - row]! : 0;
        let guess = 0;
        if (how === 1) guess = a;
        else if (how === 2) guess = u;
        else if (how === 3) guess = (a + u) >> 1;
        else if (how === 4) {
          const c = y && i >= n ? plain[at + i - row - n]! : 0;
          const [pa, pb, pc] = [Math.abs(u - c), Math.abs(a - c), Math.abs(a + u - 2 * c)];
          guess = pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
        }
        const v = (plain[at + i]! - guess) & 255;
        line[i] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < least) [least, best] = [sum, how];
    }
    out[y * (row + 1)] = best;
    out.set(tries[best]!, y * (row + 1) + 1);
  }
  const head = Uint8Array.from([...four(width), ...four(height), 8, clear ? 6 : 2, 0, 0, 0]);
  return new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), ...chunk('IHDR', head), ...(profile ? chunk('iCCP', join([Uint8Array.from([0x49, 0x43, 0x43, 0, 0]), await deflate(profile)])) : chunk('sRGB', new Uint8Array(1))), ...chunk('IDAT', await deflate(out)), ...chunk('IEND', new Uint8Array(0))] as BlobPart[], { type: 'image/png' });
}

/** Chunks a picture needs to look the way it does. Everything else is talk. */
const NEEDED = /^(IHDR|PLTE|IDAT|IEND|tRNS|gAMA|cHRM|sRGB|iCCP|cICP|mDCV|cLLI|sBIT|bKGD|acTL|fcTL|fdAT)$/;

/** The same picture without anything it says about itself. */
export function cleanPng(b: Uint8Array): Uint8Array<ArrayBuffer> {
  return join([b.subarray(0, 8), ...chunks(b).list.filter((c) => NEEDED.test(c.name)).map((c) => b.subarray(c.at, c.to + 4))]);
}
