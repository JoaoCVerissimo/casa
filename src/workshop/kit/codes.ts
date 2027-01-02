import { Plainly } from '../../lib/plainly';

/**
 * Base64 and the way addresses are written, in both directions. Browsers have something for all of it, but `btoa` only
 * knows 256 letters, and what the others say when something is wrong does not help anybody.
 */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const OUT = Uint8Array.from(LETTERS, (c) => c.charCodeAt(0));
/** The same for addresses and names of files, where a plus and a slash mean something else. */
const SAFE = OUT.with(62, 45).with(63, 95);
/** What each letter is worth. 64 is nothing at all, 65 a space, and 66 the end. */
const IN = new Uint8Array(256).fill(64);
OUT.forEach((c, i) => (IN[c] = i));
SAFE.forEach((c, i) => (IN[c] = i));
for (const c of [9, 10, 12, 13, 32]) IN[c] = 65;
IN[61] = 66;

/** So many bytes at a time. Three of them make four letters, so nothing is left over in between. */
export const SLICE = 3 * 2 ** 20;

/** Bytes as letters, which are bytes again: that takes half the memory of a text. The `safe` ones have no signs at the end either. */
export function encode64(bytes: Uint8Array, safe = false): Uint8Array<ArrayBuffer> {
  const letters = safe ? SAFE : OUT;
  const out = new Uint8Array(Math.ceil(bytes.length / 3) * 4);
  let [i, o] = [0, 0];
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    out[o++] = letters[n >> 18]!;
    out[o++] = letters[(n >> 12) & 63]!;
    out[o++] = letters[(n >> 6) & 63]!;
    out[o++] = letters[n & 63]!;
  }
  if (i < bytes.length) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8);
    out[o++] = letters[n >> 18]!;
    out[o++] = letters[(n >> 12) & 63]!;
    out[o++] = i + 1 < bytes.length ? letters[(n >> 6) & 63]! : 61;
    out[o++] = 61;
  }
  return safe ? out.slice(0, Math.ceil((bytes.length * 4) / 3)) : out;
}

/** A whole file, a slice after the other. */
export async function encodeFile(file: Blob, safe = false, report: (share: number) => void = () => {}): Promise<Blob> {
  const parts: Blob[] = [];
  for (let at = 0; at < file.size; at += SLICE) {
    // A blob may lie on the disk, and an array never does.
    parts.push(new Blob([encode64(new Uint8Array(await file.slice(at, at + SLICE).arrayBuffer()), safe)]));
    report(Math.min(1, (at + SLICE) / file.size));
  }
  return new Blob(parts, { type: 'text/plain' });
}

const place = (text: string, at: number): string => {
  const before = text.slice(0, at).split('\n');
  return before.length > 1 ? `in line ${before.length}, letter ${[...before.at(-1)!].length + 1}` : `at letter ${[...before[0]!].length + 1}`;
};
const seen = (text: string, at: number): string => {
  const c = String.fromCodePoint(text.codePointAt(at)!);
  return /[\p{C}\p{Z}]/u.test(c) ? 'Something nobody can see' : c;
};

export interface Decoded {
  bytes: Uint8Array<ArrayBuffer>;
  /** What it says it is, if it comes from an address that begins with `data:`. */
  type: string | null;
}

/** The bytes again. Both kinds of letters are fine, and so are spaces, lines and missing signs at the end. */
export function decode64(text: string): Decoded {
  const head = /^\s*data:([^,]*?)(;base64)?,/i.exec(text);
  if (head && !head[2]) throw new Plainly('This address has its data in it, but not as Base64. Take it apart as an address.');
  const start = head?.[0].length ?? 0;
  const out = new Uint8Array(Math.ceil(((text.length - start) * 3) / 4));
  let [n, many, o, end] = [0, 0, 0, -1];
  for (let i = start; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const v = code < 256 ? IN[code]! : 64;
    if (v === 65) continue;
    if (v === 64) throw new Plainly(`${seen(text, i)} is not a letter of Base64. It is ${place(text, i)}.`);
    if (v === 66) {
      if (end < 0) end = i;
      continue;
    }
    if (end >= 0) throw new Plainly(`It ends with a = ${place(text, end)}, but something comes after that. Maybe there are two of them, one after the other.`);
    n = (n << 6) | v;
    if (++many % 4) continue;
    out[o++] = n >> 16;
    out[o++] = n >> 8;
    out[o++] = n;
    n = 0;
  }
  const rest = many % 4;
  if (rest === 1) throw new Plainly('One letter is missing, or there is one too many. Base64 comes in groups of four.');
  if (rest) out[o++] = rest === 2 ? n >> 4 : n >> 10;
  if (rest === 3) out[o++] = n >> 2;
  return { bytes: out.slice(0, o), type: head?.[1] || null };
}

/** What the bytes say, if they are a text. Null when they are something else, like a picture. */
export function words(bytes: Uint8Array): string | null {
  // No text has these letters in it. A picture does, sooner or later.
  if (bytes.subarray(0, 100_000).some((c) => c < 9 || (c > 13 && c < 27) || (c > 27 && c < 32))) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** Half of a letter: many of them take two places, and sometimes one gets cut off. */
const HALF = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

/**
 * For addresses. As a `part` of one, nothing is left that could mean something, like a slash or a question mark. A
 * `whole` one keeps those, and everything in it that has been written this way before.
 */
export function encodeUrl(text: string, how: 'part' | 'whole'): string {
  const half = HALF.exec(text);
  if (half) throw new Plainly(`There is only half of a letter ${place(text, half.index)}. Nobody can write that down.`);
  if (how === 'whole') return encodeURI(text).replace(/%25([\da-f]{2})/gi, '%$1').replace(/%5B/gi, '[').replace(/%5D/gi, ']');
  // Browsers leave these five alone, and some servers stumble over them.
  return encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** And back again. In forms, a `plus` is a space. */
export function decodeUrl(text: string, plus: boolean): string {
  const wrong = /%(?![\da-f]{2})/i.exec(text);
  if (wrong) throw new Plainly(`There is a % ${place(text, wrong.index)}, and no two digits after it.`);
  const reader = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  return (plus ? text.replaceAll('+', ' ') : text).replace(/(?:%[\da-f]{2})+/gi, (all, at: number) => {
    try {
      return reader.decode(Uint8Array.from(all.slice(1).split('%'), (v) => parseInt(v, 16)));
    } catch {
      throw new Plainly(`${all.length > 24 ? `${all.slice(0, 24)}…` : all} is not UTF-8. It is ${place(text, at)}. Something very old may have written it.`);
    }
  });
}
