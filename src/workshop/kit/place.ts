import { heifNotes, riff } from './clean';
import { join, segments } from './jpeg';
import { chunks, crc } from './png';
import { entriesAt, listAt, littleEnd, numbers, viewOf } from './tiff';

/**
 * Takes the place out of what a photo says about itself, and leaves the date, the camera and everything else alone. Nothing
 * moves: whatever says where it was gets overwritten where it stands.
 */

const starts = (b: Uint8Array, word: string) => [...word].every((c, i) => b[i] === c.charCodeAt(0));

/** Exif. What the satellites said is a list of its own. It stays, without a single entry, so that nobody trips over it. */
function emptyExif(b: Uint8Array): void {
  const v = viewOf(b);
  for (let at = v.getUint32(4, littleEnd(v)), n = 0; at && n < 99; n++) {
    const { entries, next } = listAt(v, at);
    for (const e of entries) {
      if (e.tag === 0x8825) {
        const there = numbers(v, e)[0]!;
        const all = entriesAt(v, there);
        for (const { from, to } of all) b.fill(0, from, to);
        b.fill(0, there, there + 2 + all.length * 12);
      } else if (e.tag === 700 || e.tag === 33723 || e.tag === 34377) emptyPlace(b.subarray(e.from, e.to));
    }
    at = next;
  }
}

const WHERE = String.raw`[\w.-]+:(?:GPS\w*|City|State|Country\w*|Location\w*|Sublocation|ProvinceState|WorldRegion)`;
/** What ImageMagick calls the same things, because it writes them into a PNG once more. */
export const SAYS_WHERE = new RegExp(`^${WHERE}$`);
const SAID = [new RegExp(String.raw`\s${WHERE}\s*=\s*(?:"[^"]*"|'[^']*')`, 'g'), new RegExp(String.raw`<(${WHERE})(?:\s[^>]*?)?(?:/>|>[\s\S]*?</\1\s*>)`, 'g')];
function emptyXmp(b: Uint8Array): void {
  // One letter for every byte, so that counting one is counting the other.
  const text = new TextDecoder('latin1').decode(b);
  for (const pattern of SAID) for (const m of text.matchAll(pattern)) b.fill(0x20, m.index, m.index + m[0].length);
}

/** IPTC, which newspapers use: the town, the part of it, the region, the country, and the codes for them. */
const TOWN = [26, 27, 90, 92, 95, 100, 101];
function emptyIptc(b: Uint8Array): void {
  for (let i = 0; i + 5 <= b.length && b[i] === 0x1c; ) {
    const to = i + 5 + ((b[i + 3]! << 8) | b[i + 4]!);
    if (b[i + 1] === 2 && TOWN.includes(b[i + 2]!)) b.fill(0x20, i + 5, to);
    i = to;
  }
}

/** Photoshop has a box for each of the others. */
function emptyPhotoshop(b: Uint8Array, from: number): void {
  const v = viewOf(b);
  for (let i = from; i + 12 <= b.length && starts(b.subarray(i), '8BIM'); ) {
    const at = i + 6 + ((b[i + 6]! + 2) & ~1);
    const to = at + 4 + v.getUint32(at);
    if ([1028, 1058, 1060].includes(v.getUint16(i + 4))) emptyPlace(b.subarray(at + 4, to));
    i = to + (to & 1);
  }
}

/** Empties one block of notes, whichever kind it is. */
export function emptyPlace(b: Uint8Array): void {
  const exif = starts(b, 'Exif\0\0') ? 6 : 0;
  if (starts(b.subarray(exif), 'II*\0') || starts(b.subarray(exif), 'MM\0*')) {
    try {
      emptyExif(b.subarray(exif));
    } catch {
      // Not written the way it should be, so I can't tell what is in there. Better safe than sorry.
      b.fill(0, exif);
      b.set([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0].slice(0, b.length - exif), exif);
    }
  } else if (starts(b, 'Photoshop 3.0\0')) emptyPhotoshop(b, 14);
  else if (starts(b, '8BIM')) emptyPhotoshop(b, 0);
  else if (b[0] === 0x1c) emptyIptc(b);
  else emptyXmp(b);
}

/** The same file without the place, bit by bit. Null if I don't know my way around in this format. */
export function leavePlace(b: Uint8Array, kind: string): Uint8Array<ArrayBuffer> | null {
  const out = join([b]);
  if (kind === 'jpeg') {
    for (const { marker, from, to } of segments(out).list) if (marker === 0xe1 || marker === 0xed) emptyPlace(out.subarray(from, to));
  } else if (kind === 'png') {
    for (const { name, at, from, to } of chunks(out).list) {
      if (name !== 'eXIf' && name !== 'iTXt') continue;
      emptyPlace(out.subarray(from, to));
      // Every piece of a PNG has a sum at its end that has to be right.
      viewOf(out).setUint32(to, crc(out.subarray(at + 4, to)));
    }
  } else if (kind === 'webp') {
    for (const { name, from, to } of riff(out).list) if (name === 'EXIF' || name === 'XMP ') emptyPlace(out.subarray(from, to));
  } else if (kind === 'heic' || kind === 'avif') {
    // Before the Exif it says how far away it is.
    for (const { kind: what, from, to } of heifNotes(out)) emptyPlace(out.subarray(what === 'exif' ? from + 4 + viewOf(out).getUint32(from) : from, to));
  } else if (kind === 'tiff') {
    try {
      emptyExif(out);
    } catch {
      return null;
    }
  } else return null;
  return out;
}
