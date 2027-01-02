/** A piece of a JPEG file: a marker, and what follows it. */
export interface Segment {
  marker: number;
  /** Where the marker begins, where its contents begin, and where they end. */
  at: number;
  from: number;
  to: number;
}

const word = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const text = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Takes a JPEG apart. `end` is where the picture is over. Whatever comes after that does not belong to it. It is `whole` if it says so itself at the end. */
export function segments(b: Uint8Array): { list: Segment[]; end: number; whole: boolean } {
  const list: Segment[] = [];
  let i = 2;
  while (i >= 0 && i < b.length - 1) {
    if (b[i] !== 0xff) {
      i = b.indexOf(0xff, i);
      continue;
    }
    const marker = b[i + 1]!;
    if (marker === 0xff) i++;
    else if (marker === 0xd9) return { list, end: i + 2, whole: true };
    else if (marker === 0 || marker === 1 || (marker >= 0xd0 && marker <= 0xd8)) i += 2;
    else {
      const to = Math.min(b.length, i + 2 + word(b, i + 2));
      list.push({ marker, at: i, from: i + 4, to });
      i = to;
      // The picture itself follows, until there is another marker that means something.
      if (marker === 0xda) while ((i = b.indexOf(0xff, i)) >= 0 && i < b.length - 1 && (b[i + 1] === 0 || (b[i + 1]! >= 0xd0 && b[i + 1]! <= 0xd7))) i += 2;
    }
  }
  return { list, end: b.length, whole: false };
}

export interface JpegInfo {
  width: number;
  height: number;
  /** 1 is grey, 3 is colour, 4 is ink. */
  channels: number;
  bits: number;
  progressive: boolean;
  /** How much of the colour was kept: 4:4:4 is all of it. */
  sampling: string | null;
  /** About what somebody chose when they saved it, from 1 to 100. */
  quality: number | null;
  /** Saved by something from Adobe, which writes ink upside down. */
  adobe: boolean;
  profile: Uint8Array<ArrayBuffer> | null;
  /** Which way is up, from 1 to 8. */
  turn: number;
  comments: string[];
  /** Where the picture is over. */
  end: number;
}

/** The table everybody starts from, in the order it is written down. */
const LUMA = [16, 11, 12, 14, 12, 10, 16, 14, 13, 14, 18, 17, 16, 19, 24, 40, 26, 24, 22, 22, 24, 49, 35, 37, 29, 40, 58, 51, 61, 60, 57, 51, 56, 55, 64, 72, 92, 78, 64, 68, 87, 69, 55, 56, 80, 109, 81, 87, 95, 98, 103, 104, 103, 62, 77, 113, 121, 112, 100, 120, 92, 101, 103, 99];

/** Finds the setting whose table looks most like this one. */
export function qualityOf(table: ArrayLike<number>): number {
  let best = 0;
  let least = Infinity;
  for (let q = 1; q <= 100; q++) {
    const scale = q < 50 ? 5000 / q : 200 - 2 * q;
    let off = 0;
    for (let i = 0; i < 64; i++) off += Math.abs(Math.min(255, Math.max(1, Math.floor((LUMA[i]! * scale + 50) / 100))) - table[i]!);
    if (off < least) [least, best] = [off, q];
  }
  return best;
}

/** Which way is up, out of a block of Exif. */
export function turnOf(exif: Uint8Array): number {
  const v = new DataView(exif.buffer, exif.byteOffset, exif.byteLength);
  try {
    const little = v.getUint16(0) === 0x4949;
    const dir = v.getUint32(4, little);
    for (let k = v.getUint16(dir, little); k > 0; k--) {
      const at = dir + 2 + (k - 1) * 12;
      if (v.getUint16(at, little) !== 0x0112) continue;
      const turn = v.getUint16(at + 8, little);
      return turn >= 1 && turn <= 8 ? turn : 1;
    }
  } catch {
    // Broken. Then the picture is as it is.
  }
  return 1;
}

export function jpegInfo(b: Uint8Array): JpegInfo | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const { list, end } = segments(b);
  const it: JpegInfo = { width: 0, height: 0, channels: 0, bits: 8, progressive: false, sampling: null, quality: null, adobe: false, profile: null, turn: 1, comments: [], end };
  const profile: [number, Uint8Array][] = [];
  for (const { marker, from, to } of list) {
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && !it.width) {
      it.bits = b[from]!;
      it.height = word(b, from + 1);
      it.width = word(b, from + 3);
      it.channels = b[from + 5]!;
      it.progressive = marker === 0xc2 || marker === 0xc6 || marker === 0xca;
      if (it.channels === 3) {
        const [y, c] = [b[from + 7]!, b[from + 10]!];
        const [h, v] = [(y >> 4) / (c >> 4), (y & 15) / (c & 15)];
        it.sampling = h === 1 && v === 1 ? '4:4:4' : h === 2 && v === 1 ? '4:2:2' : h === 2 && v === 2 ? '4:2:0' : h === 1 && v === 2 ? '4:4:0' : h === 4 && v === 1 ? '4:1:1' : `${h}×${v}`;
      }
    } else if (marker === 0xdb && it.quality === null) {
      const wide = b[from]! >> 4 ? 2 : 1;
      if ((b[from]! & 15) === 0) it.quality = qualityOf(Array.from({ length: 64 }, (_, i) => (wide === 2 ? word(b, from + 1 + i * 2) : b[from + 1 + i]!)));
    } else if (marker === 0xe1 && text(b, from, from + 6) === 'Exif\0\0') it.turn = turnOf(b.subarray(from + 6, to));
    else if (marker === 0xe2 && text(b, from, from + 12) === 'ICC_PROFILE\0') profile.push([b[from + 12]!, b.subarray(from + 14, to)]);
    else if (marker === 0xee && text(b, from, from + 5) === 'Adobe') it.adobe = true;
    else if (marker === 0xfe) it.comments.push(new TextDecoder().decode(b.subarray(from, to)).replace(/\0+$/, ''));
  }
  if (profile.length) {
    profile.sort((x, y) => x[0] - y[0]);
    it.profile = join(profile.map(([, p]) => p));
  }
  return it.width ? it : null;
}

/** Puts pieces one after the other. */
export function join(parts: ArrayLike<number>[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Only the picture. A PDF does not listen to what a JPEG says about its colours or about which way is up, but a browser would. */
export function bareJpeg(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const { list, end } = segments(b);
  const parts: ArrayLike<number>[] = [b.subarray(0, 2)];
  let at = 2;
  for (const { marker, at: start, to } of list)
    if (marker === 0xe1 || marker === 0xe2) {
      parts.push(b.subarray(at, start));
      at = to;
    }
  parts.push(b.subarray(at, end));
  return join(parts);
}

/** The same for a file nobody wants to copy: which bytes of it are the picture. Everything that says something about it is left out, whoever has written it. */
export function plainParts(b: Uint8Array): [from: number, to: number][] {
  const { list, end } = segments(b);
  const parts: [number, number][] = [];
  let at = 0;
  for (const { marker, at: start, from, to } of list) {
    // Adobe has to say how the ink is meant.
    if ((marker !== 0xfe && !(marker >= 0xe1 && marker <= 0xef)) || (marker === 0xee && text(b, from, from + 5) === 'Adobe')) continue;
    parts.push([at, start]);
    at = to;
  }
  return [...parts, [at, end]];
}

/** The smallest note that says which way is up. */
const upright = (turn: number): number[] => [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0];

/**
 * The same picture, to the last pixel, without anything it says about itself. What stays is what is needed
 * to show it right: the colour profile, and which way is up.
 */
export function cleanJpeg(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const { list, end } = segments(b);
  const turn = jpegInfo(b)?.turn ?? 1;
  const parts: ArrayLike<number>[] = [b.subarray(0, 2)];
  if (turn !== 1) parts.push(upright(turn));
  let at = list[0]?.at ?? 2;
  for (const { marker, at: start, from, to } of list) {
    const keep = !(marker === 0xfe || (marker >= 0xe1 && marker <= 0xef)) || (marker === 0xe2 && text(b, from, from + 12) === 'ICC_PROFILE\0') || (marker === 0xee && text(b, from, from + 5) === 'Adobe');
    if (keep) continue;
    parts.push(b.subarray(at, start));
    at = to;
  }
  parts.push(b.subarray(at, end));
  return join(parts);
}
