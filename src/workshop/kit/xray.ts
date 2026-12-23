import { riff } from './clean';
import { facts } from './facts';
import { join, segments } from './jpeg';
import { kindOf, KINDS, type Kind, type KindName } from './kind';
import { chunks, crc, encodePng, inflate, pngInfo } from './png';
import { untuck } from './stash';

/**
 * Looks for whatever is in a picture and is not the picture. There are only so many places: after its end, among
 * its notes, in the lowest bits of its colours, below its edge, and under the parts that are see-through.
 */
export interface Find {
  where: 'behind' | 'within' | 'bits' | 'below' | 'under' | 'faint';
  kind: KindName;
  data: Uint8Array;
  /** Where it begins, in bytes from the start of the file. */
  at?: number;
  /** The part of the file it is in, by the name it has there. */
  part?: string;
  /** Many pictures have this, and nobody meant to hide anything: a preview, a brighter twin, a short film, or a note from whoever made the camera or the program. */
  usual?: 'preview' | 'twin' | 'film' | 'maker';
  /** How it was written into the colours, for people. Or how many rows it has, or how much of the picture it takes. */
  how?: string;
  /** Somebody has written it down in letters, so that it gets through as text. */
  letters?: 'base64' | 'hex';
}

const text = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/* Words --------------------------------------------------------------------------------------- */

/** How many bytes from here on are letters and signs, of any language. */
export function readable(b: Uint8Array, from = 0, to = b.length): number {
  let i = from;
  while (i < to) {
    const v = b[i]!;
    if ((v >= 0x20 && v < 0x7f) || v === 9 || v === 10 || v === 13) i++;
    else {
      const more = v >= 0xc2 && v < 0xe0 ? 1 : v >= 0xe0 && v < 0xf0 ? 2 : v >= 0xf0 && v < 0xf5 ? 3 : 0;
      if (!more || i + more >= to) break;
      let k = 1;
      while (k <= more && (b[i + k]! & 0xc0) === 0x80) k++;
      if (k <= more) break;
      i += more + 1;
    }
  }
  return i - from;
}

/** Whether somebody may have written this. A clear sky makes letters too, but the same few over and over: DDC33433334DD. */
export function sensible(said: string): boolean {
  const signs = [...said].slice(0, 400);
  const n = signs.length;
  const many = (what: RegExp) => signs.filter((c) => what.test(c)).length;
  const twice = signs.filter((c, i) => c === signs[i - 1]).length;
  return many(/[\p{L}\p{N}\s]/u) >= n * 0.7 && many(/\p{L}/u) >= n * 0.35 && twice <= Math.max(1, n * 0.15) && new Set(signs).size >= Math.min(13, 2.5 + n * 0.3);
}

/* Files in files ------------------------------------------------------------------------------ */

const box = (b: Uint8Array): number => {
  const v = view(b);
  let i = 0;
  while (i + 8 <= b.length && /^[\w© -]{4}$/.test(text(b, i + 4, i + 8))) {
    const size = v.getUint32(i) === 1 && i + 16 <= b.length ? Number(v.getBigUint64(i + 8)) : v.getUint32(i) || b.length - i;
    if (size < 8 || i + size > b.length) break;
    i += size;
  }
  return i;
};
const wave = (b: Uint8Array): number => {
  const end = 8 + view(b).getUint32(4, true);
  return end > 20 && end <= b.length + 1 ? Math.min(b.length, end + (end & 1)) : 0;
};
const rest = (b: Uint8Array): number => b.length;

/**
 * Where a file is over that seems to begin here, and 0 if it is none after all. Two or three bytes look like
 * the start of something every now and then, so what follows has to make sense as well.
 */
const ENDS: Record<string, (b: Uint8Array) => number> = {
  jpeg(b) {
    let [i, sized] = [2, false];
    for (;;) {
      const marker = b[i + 1]!;
      if (b[i] !== 0xff || marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd9) || marker === 0xff) return 0;
      if (marker >= 0xc0 && marker <= 0xc3) sized = true;
      i += 2 + ((b[i + 2]! << 8) | b[i + 3]!);
      if (marker === 0xda) break;
    }
    if (!sized) return 0;
    while ((i = b.indexOf(0xff, i)) >= 0) if (b[++i] === 0xd9) return i + 1;
    return 0;
  },
  png(b) {
    const { list, end } = chunks(b);
    return list[0]?.name === 'IHDR' && list.at(-1)!.name === 'IEND' ? end : 0;
  },
  gif: (b) => facts(b, KINDS.gif).end ?? 0,
  webp: wave,
  wav: wave,
  avi: wave,
  bmp(b) {
    const v = view(b);
    const size = v.getUint32(2, true);
    return size <= b.length && v.getUint32(6, true) === 0 && [12, 40, 52, 56, 64, 108, 124].includes(v.getUint32(14, true)) ? size : 0;
  },
  zip(b) {
    const v = view(b);
    if (b[2] !== 3 || b[4]! > 63 || b[5]! > 10 || ![0, 8, 9, 12, 14, 93, 95, 98, 99].includes(v.getUint16(8, true))) return 0;
    const name = v.getUint16(26, true);
    if (!name || name > 400 || readable(b, 30, 30 + name) !== name) return 0;
    for (let i = b.length - 22; i > 30; i--) if (b[i] === 0x50 && v.getUint32(i, true) === 0x06054b50) return Math.min(b.length, i + 22 + v.getUint16(i + 20, true));
    // Its end is missing, but it is one.
    return b.length;
  },
  pdf(b) {
    if (!/^%PDF-[12]\.\d/.test(text(b, 0, 8))) return 0;
    for (let i = b.length - 5; i > 8; i--) if (b[i] === 0x25 && text(b, i, i + 5) === '%%EOF') return i + 5 + (b[i + 5] === 13 ? 1 : 0) + (b[i + 5] === 10 || b[i + 6] === 10 ? 1 : 0);
    return b.length;
  },
  '7z': (b) => Math.min(b.length, 32 + Number(view(b).getBigUint64(12, true) + view(b).getBigUint64(20, true))),
  gz: (b) => (b[3]! < 32 && [0, 2, 4].includes(b[8]!) && (b[9]! < 14 || b[9] === 255) ? b.length : 0),
  mp4: box, mov: box, '3gp': box, m4a: box, heic: box, avif: box,
  mp3: (b) => (text(b, 0, 3) === 'ID3' && b[3]! < 5 && b[4]! < 255 && [6, 7, 8, 9].every((i) => b[i]! < 128) ? b.length : 0),
  ogg: (b) => (b[4] === 0 && b[5]! < 8 ? b.length : 0),
  flac: (b) => ((b[4]! & 127) === 0 && b[7] === 34 ? b.length : 0),
  psd: (b) => (b[4] === 0 && b[5]! < 3 && b[5]! > 0 ? b.length : 0),
  webm: rest, mkv: rest, rar: rest, exe: rest, elf: rest, age: rest,
  pem(b) {
    const said = new TextDecoder('latin1').decode(b.subarray(0, 40_000));
    const [whole] = /^-----BEGIN ([A-Z0-9 ]+)-----[\s\S]*?-----END \1-----\r?\n?/.exec(said) ?? [''];
    return whole.length;
  },
};

/** The file that begins right here, if there is one, and where it is over. */
export function fileAt(b: Uint8Array): { kind: Kind; end: number } | null {
  if (b.length < 16) return null;
  const kind = kindOf(b.subarray(0, 4096));
  try {
    const end = ENDS[kind.id]?.(b) ?? 0;
    return end > 0 ? { kind, end } : null;
  } catch {
    return null;
  }
}

/** How files begin that say so clearly. */
const STARTS = ['\xff\xd8\xff', '\x89PNG\r\n', 'GIF8', 'RIFF', 'Rar!\x1a', '%PDF-', 'PK\x03\x04', '7z\xbc\xaf', '\x1f\x8b\x08', 'OggS\0', 'fLaC\0', 'ID3', 'MZ', '\x7fELF', 'age-encryption.org/v1', '-----BEGIN ', '8BPS\0', '\x1aE\xdf\xa3'];
const FIRST = new Map<number, number[][]>();
for (const s of STARTS) {
  const bytes = [...s].map((c) => c.charCodeAt(0));
  FIRST.set(bytes[0]!, [...(FIRST.get(bytes[0]!) ?? []), bytes]);
}

/** Whether a file may begin right here. Its first bytes say so, and nothing else has been looked at. */
const begins = (b: Uint8Array, i: number): boolean => FIRST.get(b[i]!)?.some((s) => s.every((v, k) => b[i + k] === v)) || (b[i] === 0 && b[i + 4] === 0x66 && text(b, i + 4, i + 8) === 'ftyp');

/** Every file that begins somewhere in here. Whatever is inside of one of them belongs to it. */
export function filesIn(b: Uint8Array, from = 0, to = b.length): { kind: Kind; from: number; to: number }[] {
  const out: { kind: Kind; from: number; to: number }[] = [];
  for (let i = from; i < to - 15; i++) {
    const it = begins(b, i) ? fileAt(b.subarray(i, to)) : null;
    if (!it) continue;
    out.push({ kind: it.kind, from: i, to: i + it.end });
    i += it.end - 1;
  }
  return out;
}

/* What the file says --------------------------------------------------------------------------- */

interface Part {
  name: string;
  /** Where it is in the file, or null when it had to be unpacked first. */
  at: number | null;
  data: Uint8Array;
}

/** Everything in a picture file that is not the picture. */
async function partsOf(b: Uint8Array, kind: Kind): Promise<Part[]> {
  const part = (name: string, from: number, to: number): Part => ({ name, at: from, data: b.subarray(from, to) });
  if (kind.id === 'jpeg') {
    const out: Part[] = [];
    for (let i = 2; b[i] === 0xff && b[i + 1] !== 0xda && i < b.length; ) {
      const to = Math.min(b.length, i + 2 + ((b[i + 2]! << 8) | b[i + 3]!));
      const marker = b[i + 1]!;
      if (marker === 0xfe) out.push(part('Comment', i + 4, to));
      else if (marker >= 0xe0 && marker <= 0xef) out.push(part(`APP${marker - 0xe0}`, i + 4, to));
      i = to;
    }
    return out;
  }
  if (kind.id === 'png') {
    const out: Part[] = [];
    for (const { name, from, to } of chunks(b).list) {
      if (/^(IHDR|PLTE|IDAT|IEND|tRNS|fdAT|iCCP)$/.test(name)) continue;
      // Some notes are packed. Unpacked they are the same as the others.
      const word = b.indexOf(0, from);
      const packed = name === 'zTXt' ? word + 2 : name === 'iTXt' && b[word + 1] === 1 ? b.indexOf(0, b.indexOf(0, word + 3) + 1) + 1 : 0;
      const data = packed > from && packed < to ? await inflate(b.subarray(packed, to)).catch(() => null) : null;
      out.push(data ? { name: 'tEXt', at: null, data: join([b.subarray(from, word + 1), data]) } : part(name, from, to));
    }
    return out;
  }
  if (kind.id === 'webp') return riff(b).list.filter((c) => !/^(VP8[ LX]|ANMF|ANIM|ALPH|ICCP)$/.test(c.name)).map((c) => part(c.name.trim(), c.from, c.to));
  // All the others get looked through from one end to the other.
  return [part('', Math.min(16, b.length), facts(b, kind).end ?? b.length)];
}

/** Things that were written down in letters: `iVBORw0KGgo…` is a PNG. */
function spelled(b: Uint8Array): { kind: Kind; data: Uint8Array; letters: 'base64' | 'hex' }[] {
  const said = new TextDecoder('latin1').decode(b);
  const out: ReturnType<typeof spelled> = [];
  for (const [run] of said.matchAll(/[A-Za-z0-9+/]{16,}={0,2}/g)) {
    const hex = run.length % 2 === 0 && /^([0-9a-f]+|[0-9A-F]+)$/.test(run);
    if (!hex && run.replace(/=+$/, '').length % 4 === 1) continue;
    const data = hex ? Uint8Array.from(run.match(/../g)!, (x) => parseInt(x, 16)) : Uint8Array.from(atob(run.replace(/=+$/, '')), (c) => c.charCodeAt(0));
    const file = fileAt(data);
    const words = readable(data) === data.length && sensible(new TextDecoder().decode(data));
    if (file || words) out.push({ kind: file?.kind ?? KINDS.text, data, letters: hex ? 'hex' : 'base64' });
  }
  return out;
}

const PICTURE = /^(jpeg|png|webp|gif|avif|heic)$/;
/** Programs like to say who they are. */
const MAKER = /^(created with|creator:|compressed (by|with)|optimi[sz]ed (by|with)|edited (by|with)|file (written|source)|made with|generated by|processed (by|with)|lead tech|intel\(|applemark|lavc|gimp|paint\.net|handmade software|software|photoshop|exif_)/i;
/** Notes everybody writes, and which say nothing about what is hidden. */
const NOTES = /^(software|xml:com\.adobe\.xmp|date:|creation ?time|raw profile type|author|copyright|source|title|dcterms|exif|xmp|icc|thumb::|mimetype|png:|signature|tiff:|svg:|jpeg:|disclaimer|warning)/i;
/** What a PNG may have in it. Whatever is called something else was put there by somebody. */
const KNOWN = /^(EXIF|IHDR|PLTE|IDAT|IEND|tRNS|fdAT|iCCP|gAMA|cHRM|sRGB|cICP|mDCV|mDCv|cLLI|cLLi|sBIT|bKGD|acTL|fcTL|tEXt|zTXt|iTXt|pHYs|tIME|hIST|sPLT|eXIf|oFFs|sCAL|pCAL|sTER|gIFg|gIFx|gIFt|dSIG|vpAg|caNv|orNT|iDOT|CgBI|caBX|npTc|npLb|npOl|prVW|mk[A-Z]{2}|cm[A-Z]{2}|sk[A-Z][a-z])$/;
/** Where cameras and programs keep a preview: next to the Exif, in Photoshop's notes, in signatures, and in files made of layers. */
const PREVIEWS = /^(APP1|APP2|APP11|APP13|eXIf|EXIF|XMP|caBX|C2PA|prVW|iTXt)$/;

/** Everything a file holds besides its picture. */
export async function lookInto(b: Uint8Array, kind: Kind): Promise<Find[]> {
  const out: Find[] = [];
  const parts = await partsOf(b, kind);
  for (const { name, at, data } of parts) {
    const before = out.length;
    for (const f of filesIn(data)) {
      const usual = PICTURE.test(f.kind.id) && (!name || PREVIEWS.test(name)) ? 'preview' : /^(mp4|mov)$/.test(f.kind.id) && kind.id === 'heic' ? 'film' : undefined;
      out.push({ where: 'within', kind: f.kind.id, data: data.slice(f.from, f.to), ...(at !== null && { at: at + f.from }), ...(name && { part: name }), ...(usual && { usual }) });
    }
    // Large files that are not made of text would only cost time.
    if (name || kind.id === 'svg') for (const s of spelled(data)) out.push({ where: 'within', ...s, kind: s.kind.id, ...(name && { part: name }), ...(kind.id === 'svg' && PICTURE.test(s.kind.id) && { usual: 'preview' as const }) });
    if (out.length === before) out.push(...note(name, data, at));
  }
  if (kind.id === 'gif') out.push(...facts(b, kind).comments.flatMap((c) => note('Comment', new TextEncoder().encode(c), null)));
  out.push(...behind(b, kind, parts));
  const more = kind.id === 'png' ? await below(b) : null;
  if (more) out.push(more);
  return out;
}

/** Letters as they are written today, or the way they were written in the nineties. */
function words(b: Uint8Array): string {
  let said: string;
  try {
    said = new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    said = new TextDecoder('latin1').decode(b);
  }
  return said.replace(/\0+$/, '').trim();
}

/** Words somebody has written down in a picture, and things in it that have a name nobody knows. */
function note(name: string, data: Uint8Array, at: number | null): Find[] {
  const place = { where: 'within' as const, part: name, ...(at !== null && { at }) };
  if (/^(tEXt|zTXt|iTXt|Comment)$/.test(name)) {
    const start = name === 'Comment' ? 0 : data.indexOf(0) + 1;
    const word = text(data, 0, Math.max(0, start - 1));
    // In between there may be how it is packed, and which language it is in.
    const from = name === 'iTXt' && start ? data.indexOf(0, data.indexOf(0, start + 2) + 1) + 1 : start;
    const said = words(data.subarray(from));
    if (!said || NOTES.test(word)) return [];
    return [{ ...place, kind: 'text', data: new TextEncoder().encode(said), ...(word && { part: word }), ...(MAKER.test(said) && { usual: 'maker' as const }) }];
  }
  if (!/^[A-Za-z]{4}$/.test(name) || KNOWN.test(name) || !/[^\0]/.test(text(data, 0, 4096)) || data.length < 4) return [];
  return [{ ...place, kind: readable(data) === data.length ? 'text' : 'file', data: data.slice() }];
}

/** What follows after the end of the picture, one thing after the other. */
function behind(b: Uint8Array, kind: Kind, parts: Part[]): Find[] {
  const { end } = facts(b, kind);
  if (end === null || end >= b.length) return [];
  const out: Find[] = [];
  const samsung = text(b, b.length - 4, b.length) === 'SEFT';
  const twins = parts.some((p) => text(p.data, 0, 4) === 'MPF\0' || (p.name === 'APP1' && new TextDecoder('latin1').decode(p.data).includes('hdrgm')));
  const loose = (from: number, to: number) => {
    // A few zeros fill up a block, and mean nothing. Neither do empty lines, if the rest is words.
    const trim = (empty: (v: number) => boolean) => {
      while (from < to && empty(b[from]!)) from++;
      while (to > from && empty(b[to - 1]!)) to--;
    };
    trim((v) => !v);
    const words = readable(b, from, to) === to - from;
    if (words) trim((v) => v <= 32);
    if (from < to) out.push({ where: 'behind', kind: words ? 'text' : 'file', data: b.slice(from, to), at: from, ...(samsung && { usual: 'maker' }) });
  };
  let at = end;
  for (const f of filesIn(b, end)) {
    loose(at, f.from);
    const usual = /^(mp4|mov)$/.test(f.kind.id) ? 'film' : f.kind.id === 'jpeg' && twins ? 'twin' : undefined;
    out.push({ where: 'behind', kind: f.kind.id, data: b.slice(f.from, f.to), at: f.from, ...(usual && { usual }) });
    at = f.to;
  }
  loose(at, b.length);
  return out;
}

/** A PNG says how high it is. If more rows follow, nobody ever draws them. */
async function below(b: Uint8Array): Promise<Find | null> {
  const info = pngInfo(b);
  if (!info || info.interlaced || info.frames > 1) return null;
  const { list } = chunks(b);
  const all = await inflate(list.filter((c) => c.name === 'IDAT').map((c) => b.subarray(c.from, c.to))).catch(() => null);
  if (!all) return null;
  const row = 1 + Math.ceil((info.width * { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[info.type as 0]! * info.bits) / 8);
  const high = Math.floor(all.length / row);
  if (high <= info.height) return null;
  // The same picture, only honest about its height.
  const data = b.slice(0, chunks(b).end);
  const head = list[0]!;
  view(data).setUint32(head.from + 4, high);
  view(data).setUint32(head.to, crc(data.subarray(head.from - 4, head.to)));
  return { where: 'below', kind: 'png', data, how: String(high - info.height) };
}

/**
 * A JPEG says how high it is as well, but not how much it holds. This one says it is twice as high. Whoever draws it
 * sees whether something follows. It has no notes, because one of them may say that the picture has to be turned.
 */
export function taller(b: Uint8Array): { data: Uint8Array<ArrayBuffer>; height: number } | null {
  const { list } = segments(b);
  const size = list.find((s) => s.marker >= 0xc0 && s.marker <= 0xc2);
  const picture = list.find((s) => s.marker === 0xda);
  if (!size || !picture) return null;
  const height = view(b).getUint16(size.from + 1);
  if (!height || height * 2 > 65_000) return null;
  const needed = list.filter((s) => s.at < picture.at && !(s.marker >= 0xe1 && s.marker <= 0xed));
  return { data: sized(join([b.subarray(0, 2), ...needed.map((s) => b.subarray(s.at, s.to)), b.subarray(picture.at)]), height * 2), height };
}

/** The same JPEG, with another height. */
export function sized(b: Uint8Array, height: number): Uint8Array<ArrayBuffer> {
  const out = b.slice();
  view(out).setUint16(segments(b).list.find((s) => s.marker >= 0xc0 && s.marker <= 0xc2)!.from + 1, height);
  return out;
}

/* What the colours say ------------------------------------------------------------------------- */

/** One of the ways to write bytes into the lowest bits of a picture. */
interface Way {
  /** Which colours, in which order: 0 is red, 3 how solid it is. */
  take: number[];
  /** How many bits of each. */
  wide: number;
  /** Whether a byte begins with its highest bit. */
  high: boolean;
  /** Column after column, instead of row after row. */
  down: boolean;
  /** Every ninth bit only says whether that was all. */
  nine?: boolean;
}
const COLOURS: [number[], string][] = [[[0, 1, 2], 'red, green and blue'], [[2, 1, 0], 'blue, green and red'], [[0], 'red'], [[1], 'green'], [[2], 'blue'], [[3], 'how see-through it is'], [[0, 1, 2, 3], 'all four numbers'], [[3, 2, 1, 0], 'all four numbers, backwards']];
const WAYS: Way[] = [
  ...COLOURS.flatMap(([take]) => [1, 2, 3, 4].flatMap((wide) => [true, false].flatMap((high) => [false, true].map((down) => ({ take, wide, high, down }))))),
  { take: [0, 1, 2], wide: 1, high: true, down: false, nine: true },
];
const LOWEST = ['', 'the lowest bit', 'the two lowest bits', 'the three lowest bits', 'the four lowest bits'];
const say = ({ take, wide, down, nine }: Way) => `in ${LOWEST[wide]} of ${COLOURS.find((c) => c[0].join() === take.join())![1]}, ${down ? 'column by column' : 'row by row'}${nine ? ', with a sign after every letter' : ''}`;

/** Reads some bytes out of a picture, one of these ways. */
export function readBits(px: Uint8Array, width: number, height: number, { take, wide, high, down, nine }: Way, most: number): Uint8Array<ArrayBuffer> {
  const all = width * height;
  const each = nine ? 9 : 8;
  const out = new Uint8Array(Math.min(most, Math.floor((all * take.length * wide) / each)));
  let [n, k] = [0, 0];
  for (let p = 0; p < all && n < out.length; p++) {
    const at = (down ? (p % height) * width + Math.floor(p / height) : p) * 4;
    for (const c of take) {
      const v = px[at + c]!;
      for (let i = 0; i < wide; i++) {
        const bit = (v >> (high ? wide - 1 - i : i)) & 1;
        if (k === 8 && bit) return out.slice(0, n + 1);
        if (bit && n < out.length) out[n]! |= high ? 128 >> k : 1 << k;
        if (++k === each) {
          k = 0;
          n++;
        }
      }
    }
  }
  return out;
}

/** Looks for a message at the beginning of `b`, with room for `most` bytes. Some write its length first, and some a sign after it. */
function message(b: Uint8Array, most: number): { from: number; to: number } | null {
  const v = view(b);
  const fits = (from: number, long: number) => {
    const seen = Math.min(b.length, from + long);
    return long >= 4 && from + long <= most && readable(b, from, seen) >= Math.min(seen - from - 3, long) && sensible(new TextDecoder().decode(b.subarray(from, seen)));
  };
  const said = /^(\d{1,8}):/.exec(text(b, 0, 9));
  if (said && fits(said[0].length, Number(said[1]))) return { from: said[0].length, to: said[0].length + Number(said[1]) };
  const run = readable(b);
  if (run >= 5) {
    const over = run === most || (run < b.length - 4 && !(b[run]! | b[run + 1]! | b[run + 2]! | b[run + 3]!));
    if ((run >= 16 || over) && sensible(new TextDecoder().decode(b.subarray(0, run)))) return { from: 0, to: run };
  }
  for (const [from, long] of [[2, v.getUint16(0)], [2, v.getUint16(0, true)], [4, v.getUint32(0)], [4, v.getUint32(0, true)], [8, Number(v.getBigUint64(0))], [8, Number(v.getBigUint64(0, true))]] as const) if (fits(from, long)) return { from, to: from + long };
  return null;
}

/**
 * Whether the picture itself is all there is. In a clear sky every number is close to the one before, and in a
 * pattern it is the same again after a few. Letters are neither.
 */
function itself(b: Uint8Array, { take, wide, high }: Way): boolean {
  const n = Math.min(b.length * 8, 1600);
  const bit = (i: number) => (b[i >> 3]! >> (high ? 7 - (i & 7) : i & 7)) & 1;
  for (let lag = 1; lag <= 24; lag++) {
    let same = 0;
    for (let i = lag; i < n; i++) if (bit(i) === bit(i - lag)) same++;
    if (same > (n - lag) * (lag % 8 ? 0.8 : 0.92)) return true;
  }
  if (wide < 2) return false;
  const all = Math.floor(n / wide);
  const number = (i: number) => {
    let v = 0;
    for (let k = 0; k < wide; k++) v |= bit(i * wide + k) << (high ? wide - 1 - k : k);
    return v;
  };
  let far = 0;
  for (let i = take.length; i < all; i++) far += Math.abs(number(i) - number(i - take.length));
  // As far apart as numbers are that have nothing to do with each other.
  const most = 1 << wide;
  return far / (all - take.length) < ((most * most - 1) / (3 * most)) * 0.62;
}

/** Tries all the ways anybody would write something into a picture, and keeps whatever makes sense. */
export function spell(px: Uint8Array, width: number, height: number): Find[] {
  const out: Find[] = [];
  const seen = new Set<string>();
  for (const way of WAYS) {
    const start = readBits(px, width, height, way, 1024);
    if (start.length < 16) continue;
    let whole: Uint8Array | null = null;
    const all = () => (whole ??= readBits(px, width, height, way, 1 << 28));
    let found: { kind: Kind; from: number; to: number } | null = null;
    // Some write down first how much there is.
    for (const from of [0, 1, 2, 4, 8]) {
      const file: ReturnType<typeof fileAt> = !found && (begins(start, from) || (from === 0 && text(start, 0, 2) === 'BM')) ? fileAt(all().subarray(from)) : null;
      if (file) found = { kind: file.kind, from, to: from + file.end };
    }
    const most = way.nine ? start.length : Math.floor((width * height * way.take.length * way.wide) / 8);
    const words = found ? null : message(start, most);
    if (words && !itself(start.subarray(words.from, words.to), way)) found = { kind: KINDS.text, from: words.from, to: words.to < start.length ? words.to : words.from + readable(all(), words.from, words.from === 0 ? undefined : words.to) };
    if (!found) continue;
    const data = all().slice(found.from, found.to);
    // One colour of grey is as good as the other two.
    const key = `${found.kind.id} ${data.length} ${data.subarray(0, 64).join()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ where: 'bits', kind: found.kind.id, data, how: say(way) });
  }
  return out;
}

export interface Noise {
  /** Rows that look as if somebody had written over their lowest bits, from the first one to the one after the last. */
  from: number;
  to: number;
  /** How many of the numbers in there were written over, from 0 to 1. */
  share: number;
}

/** How many of the numbers of one colour seem to be written over in some rows. Null where nobody can tell. */
function written(px: Uint8Array, width: number, top: number, end: number, c: number): number | null {
  let [x, y, near, same, all] = [0, 0, 0, 0, 0];
  for (let r = top; r < end; r++)
    for (let i = r * width * 4 + c, last = ((r + 1) * width - 1) * 4 + c; i < last; i += 4) {
      const [u, v] = [px[i]!, px[i + 4]!];
      all++;
      if (u === v) same++;
      if (u >> 1 === v >> 1) near++;
      if (v & 1 ? u > v : u < v) x++;
      else if (u !== v) y++;
    }
  // Hardly any of them differ, or too few to say something.
  if (all - same < 1500 || same > all * 0.9) return null;
  const [p, q, r] = [2 * near, 2 * (2 * x - all), y - x];
  const root = q * q - 4 * p * r;
  return root < 0 ? 1 : Math.min(1, Math.abs((-q + Math.sqrt(root)) / p), Math.abs((-q - Math.sqrt(root)) / p));
}

/**
 * Whether something was written over the lowest bits, even if nobody can read it. In a picture nobody has
 * touched, a number is as often a little more than its neighbour as it is a little less, no matter whether it is
 * odd or even. Writing over the lowest bit makes a difference between the two (sample pairs, Dumitrescu 2003).
 */
export function noise(px: Uint8Array, width: number, height: number): Noise | null {
  const bands = Math.max(1, Math.min(32, Math.floor((width * height) / 6000), Math.floor(height / 4)));
  const row = (k: number) => Math.floor((k * height) / bands);
  const shares = Array.from({ length: bands }, (_, k) => {
    const each = [0, 1, 2].map((c) => written(px, width, row(k), row(k + 1), c)).filter((v) => v !== null).sort((a, b) => a - b);
    // Two colours have to agree.
    return each.length < 2 ? null : each.at(-2)!;
  });
  const known = shares.filter((v) => v !== null).sort((a, b) => a - b);
  if (!known.length) return null;
  // Written over from the top down, as far as it went: that part stands out.
  let best: Noise | null = null;
  for (let a = 0; a < bands; a++) {
    let [sum, n, b] = [0, 0, a];
    for (; b < bands && (shares[b] === null || shares[b]! > 0.75); b++) if (shares[b] !== null) [sum, n] = [sum + shares[b]!, n + 1];
    if (n >= Math.min(2, bands) && (!best || b - a > best.to - best.from)) best = { from: a, to: b, share: sum / n };
    a = Math.max(a, b);
  }
  if (best) return { from: row(best.from), to: row(best.to), share: best.share };
  // Or here and there all over the picture, and then as often in one place as in every other. Nature is not that tidy.
  const [low, middle, high] = [0.25, 0.5, 0.75].map((q) => known[Math.floor(q * (known.length - 1))]!) as [number, number, number];
  return known.length > 7 && middle > 0.08 && low > middle * 0.8 && high < middle * 1.25 ? { from: 0, to: height, share: middle } : null;
}

export interface Inner {
  /** How many of the lowest bits belong to it. */
  bits: number;
  /** In which colour, if it is only one of them. */
  only?: number;
}

/**
 * Whether the lowest bits hold a picture of their own, which is the old trick of putting one picture into
 * another. The upper bits belong to one of them then, and the lower ones to the other. So neighbours often
 * differ by exactly 16, but hardly ever by 15 or 17.
 */
export function inner(px: Uint8Array, width: number, height: number): Inner | null {
  const steps = [0, 1, 2].map(() => new Uint32Array(256));
  const used = [0, 1, 2].map(() => new Uint32Array(256));
  const colours = new Set<number>();
  for (let y = 0; y < height; y++)
    for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
      if (!px[i + 3]) continue;
      if (colours.size < 257) colours.add((px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!);
      for (let c = 0; c < 3; c++) {
        used[c]![px[i + c]!]!++;
        if (x) steps[c]![Math.abs(px[i + c]! - px[i + c - 4]!)]!++;
      }
    }
  // A drawing with a few colours has steps of its own.
  if (colours.size < 257) return null;
  /** Whether neighbours differ by exactly this much, or twice, or three times, but hardly ever by one more or one less. */
  const exact = (c: number, bits: number): boolean => {
    const [far, d] = [1 << bits, steps[c]!];
    if (d[far]! < Math.max(30, width * height * 0.002)) return false;
    const sharp = (k: number, one: typeof Math.max = Math.max) => d[k]! > SHARP * one(d[k - 1]!, d[k + 1]!);
    // A soft picture may have nothing that differs by more than one step.
    const rare = (k: number) => d[k - 1]! + d[k]! + d[k + 1]! < Math.max(90, d[far]! / 50);
    // With a single bit, one and two say little. It does that by itself, and so does every soft picture.
    if (bits === 1) return !rare(4) && sharp(4) && (rare(6) || sharp(6));
    // Black next to white is one less than a step, and further out that may be the more frequent one.
    return sharp(far) && [far * 2, far * 3].every((k) => rare(k) || sharp(k, Math.min));
  };
  /** Whether the lower bits say anything the upper ones do not. */
  const free = (c: number, bits: number): boolean => {
    let [less, all] = [0, 0];
    for (let v = 0; v < 256; v += 1 << bits) {
      const group = used[c]!.subarray(v, v + (1 << bits));
      const sum = group.reduce((a, b) => a + b, 0);
      [less, all] = [less + sum - Math.max(...group), all + sum];
    }
    return less > all * 0.01;
  };
  const found = [1, 2, 3, 4].map((bits) => ({ bits, those: [] as number[], often: 0 }));
  for (const c of [0, 1, 2])
    for (const it of found) {
      if (!exact(c, it.bits)) continue;
      // Exact steps, and nothing in between: that is a picture with few shades, and there is no other one.
      if (!free(c, it.bits)) break;
      it.those.push(c);
      it.often += steps[c]![1 << it.bits]!;
    }
  // If it is in two bits, everything is exact with three as well, only not as often. And in the dark, one colour may do with fewer than the others.
  const [best] = found.sort((a, b) => b.those.length - a.those.length || b.often - a.often);
  if (!best!.those.length) return null;
  return { bits: best!.bits, ...(best!.those.length === 1 && { only: best!.those[0]! }) };
}
/** How much more often an exact step has to be than the one next to it. */
const SHARP = 1.6;

/** See-through pixels have a colour too. Now and then there is a whole picture under there. */
export async function under(px: Uint8Array, width: number, height: number): Promise<Find | null> {
  let [clear, edges] = [0, 0];
  const colours = new Set<number>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3]) continue;
    clear++;
    const c = (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!;
    if (colours.size < 64) colours.add(c);
    if (i % (width * 4) && !px[i - 1] && c !== ((px[i - 4]! << 16) | (px[i - 3]! << 8) | px[i - 2]!)) edges++;
  }
  if (clear < 200 || clear < width * height * 0.002 || colours.size < 8 || edges < clear * 0.03) return null;
  const solid = px.slice();
  for (let i = 3; i < solid.length; i += 4) solid[i] = 255;
  return { where: 'under', kind: 'png', data: new Uint8Array(await (await encodePng(solid, width, height)).arrayBuffer()), how: String(Math.round((clear / (width * height)) * 100)) };
}

/**
 * Writing in nearly the same colour as what is behind it. Where a picture is perfectly plain, somebody has drawn
 * thin lines next to each other that hardly differ from it, and nothing else is near.
 */
export function faint(px: Uint8Array, width: number, height: number): { left: number; top: number; wide: number; high: number } | null {
  const far = (i: number, k: number) => Math.max(Math.abs(px[i]! - px[k]!), Math.abs(px[i + 1]! - px[k + 1]!), Math.abs(px[i + 2]! - px[k + 2]!));
  const colour = (i: number) => (px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!;
  const lines: { y: number; left: number; right: number; plain: number }[] = [];
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    let [n, left, right, plain, loud] = [0, 0, 0, 0, -99];
    for (let x = 0; x < width; ) {
      // A plain stretch.
      let end = x + 1;
      while (end < width && !far(row + x * 4, row + end * 4)) end++;
      if (end - x < 4 || end >= width) {
        if (end < width && far(row + (end - 1) * 4, row + end * 4) > 20) loud = end;
        x = end;
        continue;
      }
      // Then a thin line that is a little different, and the same plain colour again.
      const base = row + x * 4;
      let back = end;
      let most = 0;
      while (back < width && back - end < 26 && far(base, row + back * 4)) most = Math.max(most, far(base, row + back++ * 4));
      const same = back < width && back > end && back - end < 26 && !far(base, row + back * 4);
      if (most > 20 || !same) loud = back;
      else if (end - loud > 24) {
        if (!n++) left = end;
        [right, plain] = [back, colour(base)];
      }
      x = back;
    }
    if (n > 2) lines.push({ y, left, right, plain });
  }
  // Letters have many such rows one after the other, and dust has one here and one there.
  let best: typeof lines = [];
  for (let a = 0; a < lines.length; ) {
    let b = a + 1;
    while (b < lines.length && lines[b]!.y - lines[b - 1]!.y < 5) b++;
    if (b - a > best.length) best = lines.slice(a, b);
    a = b;
  }
  if (best.length < 7 || best.length < (best.at(-1)!.y - best[0]!.y) * 0.5) return null;
  const [left, right] = best.reduce(([a, b], l) => [Math.min(a, l.left), Math.max(b, l.right)], [width, 0]);
  // Between the letters it is the same colour everywhere. In a clear sky, or in the shade, it never is.
  const { plain } = best[best.length >> 1]!;
  let same = 0;
  for (const { y } of best) for (let x = left; x < right; x++) if (colour((y * width + x) * 4) === plain) same++;
  if (same < (right - left) * best.length * 0.6) return null;
  const [l, t] = [Math.max(0, left - 24), Math.max(0, best[0]!.y - 24)];
  return { left: l, top: t, wide: Math.min(width, right + 24) - l, high: Math.min(height, best.at(-1)!.y + 25) - t };
}

/** A part of a picture, or all of it, with whatever is faint in it made strong. */
async function shown(px: Uint8Array, wide: number, high: number, how: Layer): Promise<Uint8Array> {
  return new Uint8Array(await (await encodePng(layer(px, wide, high, how), wide, high)).arrayBuffer());
}

/**
 * Everything the colours of a picture have to say besides what they show. `exact` is whether they are the ones
 * somebody has saved, to the last bit. If not, there is no point in reading the lowest of them.
 */
export async function lookAt(px: Uint8Array, width: number, height: number, exact: boolean): Promise<{ finds: Find[]; noise: Noise | null; inner: Inner | null }> {
  const finds: Find[] = [];
  let hidden: Inner | null = null;
  if (exact) {
    const own = untuck(px);
    if (own) finds.push({ where: 'bits', kind: kindOf(own).id, data: own, how: 'in its colours, the way “Files in a picture” does it' });
    else finds.push(...spell(px, width, height));
    if ((hidden = inner(px, width, height))) {
      const { bits, only } = hidden;
      finds.push({ where: 'bits', kind: 'png', data: await shown(px, width, height, { deep: 8 - bits, only }), how: `in ${LOWEST[bits]} of ${only === undefined ? 'its colours' : ['red', 'green', 'blue'][only]!}, in place of what was there` });
    }
    const more = await under(px, width, height);
    if (more) finds.push(more);
  }
  const pale = faint(px, width, height);
  if (pale) {
    const { left, top, wide, high } = pale;
    const part = new Uint8Array(wide * high * 4);
    for (let y = 0; y < high; y++) part.set(px.subarray(((top + y) * width + left) * 4, ((top + y) * width + left + wide) * 4), y * wide * 4);
    finds.push({ where: 'faint', kind: 'png', data: await shown(part, wide, high, { deep: 0, strong: true }), how: `${top} ${top + high}` });
  }
  return { finds, noise: exact ? noise(px, width, height) : null, inner: hidden };
}

/* Holding it against the light ----------------------------------------------------------------- */

/** What to look at: how many of the highest bits to take away, and in which colours. */
export interface Layer {
  deep: number;
  /** 0 to 3 for one of them, and nothing for all. */
  only?: number;
  /** Differences no eye would notice, made strong. */
  strong?: boolean;
}

/** One layer of a picture, bright enough to be seen. */
export function layer(px: Uint8Array | Uint8ClampedArray, width: number, height: number, { deep, only, strong }: Layer): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(px.length);
  const mask = 255 >> deep;
  const from = strong ? local(px, width, height) : null;
  const shown = Uint8ClampedArray.from({ length: 256 }, (_, v) => ((v & mask) * 255) / mask);
  for (let i = 0; i < px.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const k = only ?? c;
      out[i + c] = from && k < 3 ? 128 + (px[i + k]! - from[(i >> 2) * 3 + k]!) * 24 : shown[px[i + k]!]!;
    }
    // Whatever is see-through stays that way, unless somebody wants to know what is under it.
    out[i + 3] = deep || from || only !== undefined ? 255 : px[i + 3]!;
  }
  return out;
}

/** How bright it is around every pixel, in each colour. */
function local(px: Uint8Array | Uint8ClampedArray, width: number, height: number): Float32Array {
  const R = Math.max(4, Math.round(Math.min(width, height) / 90));
  const rows = new Float32Array(width * height * 3);
  const out = new Float32Array(width * height * 3);
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < height; y++) {
      const at = (x: number) => px[(y * width + Math.min(width - 1, Math.max(0, x))) * 4 + c]!;
      let sum = 0;
      for (let x = -R; x <= R; x++) sum += at(x);
      for (let x = 0; x < width; x++) {
        rows[(y * width + x) * 3 + c] = sum / (2 * R + 1);
        sum += at(x + R + 1) - at(x - R);
      }
    }
    for (let x = 0; x < width; x++) {
      const at = (y: number) => rows[(Math.min(height - 1, Math.max(0, y)) * width + x) * 3 + c]!;
      let sum = 0;
      for (let y = -R; y <= R; y++) sum += at(y);
      for (let y = 0; y < height; y++) {
        out[(y * width + x) * 3 + c] = sum / (2 * R + 1);
        sum += at(y + R + 1) - at(y - R);
      }
    }
  }
  return out;
}
