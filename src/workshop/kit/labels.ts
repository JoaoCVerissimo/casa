import { all, boxes, bytes, inside, marked, text, type Box } from '../../lib/boxes';
import { bytes as sized } from '../../lib/numbers';

/** Something that is written in a film, the way it is written there. */
export interface Label {
  group: string;
  name: string;
  value: string;
}
export interface Labels {
  labels: Label[];
  /** What runs alongside picture and sound: the kind of track, and what it says it writes down. */
  beside: { id: string; keys: string[] }[];
  /** Whether it starts to play before all of it has arrived. Null when that is no question. */
  ready: boolean | null;
  /** The signed note about where it comes from, if there is one. */
  signed: string | null;
}

/** More than that is a picture, or something for a machine. Nobody wants to read it. */
const LONG = 200_000;

/** The words in there, or how large it is when there are none. */
function guess(v: DataView): string {
  try {
    const it = new TextDecoder('utf-8', { fatal: true }).decode(v).replace(/\0+$/, '');
    if (it && !/[\u0000-\u0008\u000e-\u001f\u007f]/.test(it)) return it;
  } catch {
    // No words.
  }
  return v.byteLength ? sized(v.byteLength) : '';
}

/** Phones write down what kind of thing follows, and then the thing. */
function valueOf(v: DataView, name: string): string {
  const kind = v.getUint32(0) & 0xffffff;
  const it = new DataView(v.buffer, v.byteOffset + 8, v.byteLength - 8);
  const n = it.byteLength;
  // Track 3 of 12.
  if ((name === 'trkn' || name === 'disk') && n >= 6) return [it.getUint16(2), it.getUint16(4)].filter(Boolean).join(' of ');
  if (kind === 1) return text(it, 0, n).replace(/\0+$/, '');
  if (kind === 2) return text(it, 0, n, 'utf-16be');
  if ([13, 14, 27].includes(kind)) return `a picture, ${sized(n)}`;
  if (kind === 23 && n === 4) return String(+it.getFloat32(0).toPrecision(7));
  if (kind === 24 && n === 8) return String(it.getFloat64(0));
  if ([21, 65, 66, 67, 74].includes(kind)) return n === 1 ? String(it.getInt8(0)) : n === 2 ? String(it.getInt16(0)) : n === 4 ? String(it.getInt32(0)) : n === 8 ? String(it.getBigInt64(0)) : sized(n);
  if ([22, 75, 76, 77, 78].includes(kind)) return n === 1 ? String(it.getUint8(0)) : n === 2 ? String(it.getUint16(0)) : n === 4 ? String(it.getUint32(0)) : n === 8 ? String(it.getBigUint64(0)) : sized(n);
  return guess(it);
}

/** The newer way: a list of names, and then a list of what they are. */
async function meta(file: Blob, box: Box, group: string): Promise<Label[]> {
  const head = await bytes(file, box.from, 4);
  // Some begin with a version, some do not.
  const here = { ...box, from: box.from + (head.byteLength === 4 && head.getUint32(0) === 0 ? 4 : 0) };
  const out: Label[] = [];
  const names: string[] = [];
  for await (const it of boxes(file, here)) {
    if (it.type === 'keys' && it.to - it.from < LONG) {
      const v = await all(file, it);
      for (let at = 8, left = v.getUint32(4); left > 0 && at + 8 <= v.byteLength; left--) {
        const size = v.getUint32(at);
        if (size < 8) break;
        names.push(text(v, at + 8, size - 8));
        at += size;
      }
    } else if (it.type === 'xml ' && it.to - it.from < LONG) out.push({ group, name: 'xml', value: guess(await all(file, it)).trim() });
    else if (it.type === 'ilst') {
      for await (const one of boxes(file, it)) {
        const number = [...one.type].reduce((n, c) => n * 256 + c.charCodeAt(0), 0);
        const data = await inside(file, one, 'data');
        if (!data || data.to - data.from < 8) continue;
        const own = one.type === '----' ? await inside(file, one, 'name') : null;
        const name = own ? text(await all(file, own), 4, own.to - own.from - 4) : (names[number - 1] ?? one.type);
        out.push({ group, name, value: data.to - data.from > LONG ? sized(data.to - data.from - 8) : valueOf(await all(file, data), name) });
      }
    }
  }
  return out;
}

/** What a GoPro says about itself: a name of four letters, what kind of thing it is, how large and how many. */
function gopro(v: DataView): Label[] {
  const out: Label[] = [];
  for (let at = 0; at + 8 <= v.byteLength; ) {
    const [name, kind, size] = [text(v, at, 4, 'latin1'), v.getUint8(at + 4), v.getUint8(at + 5) * v.getUint16(at + 6)];
    at += 8;
    // Some only hold others.
    if (!kind) continue;
    if (kind === 0x63 && at + size <= v.byteLength) out.push({ group: 'GoPro', name, value: text(v, at, size).replace(/\0[\s\S]*$/, '').trim() });
    at += Math.ceil(size / 4) * 4;
  }
  return out;
}

/** Where it was filmed, the way old phones wrote it. It becomes what everybody else writes. */
function located(v: DataView): string {
  let at = 6;
  while (at < v.byteLength && v.getUint8(at)) at++;
  if (at + 14 > v.byteLength) return '';
  const [lon, lat, high] = [2, 6, 10].map((k) => v.getInt32(at + k) / 65536) as [number, number, number];
  const signed = (n: number, wide: number) => `${n < 0 ? '-' : '+'}${Math.abs(n).toFixed(4).padStart(wide, '0')}`;
  return `${signed(lat, 7)}${signed(lon, 8)}${high ? signed(high, 8) : ''}/`;
}

/** The older way: every note is a box of its own, with four letters on it. */
async function udta(file: Blob, box: Box, group: string): Promise<Label[]> {
  const out: Label[] = [];
  for await (const it of boxes(file, box)) {
    const { type } = it;
    const long = it.to - it.from;
    if (type === 'meta') out.push(...(await meta(file, it, group)));
    else if (!long || type === 'free' || type === 'chpl' || type.startsWith('\0')) continue;
    else if (long > LONG) out.push({ group, name: type, value: sized(long) });
    else {
      const v = await all(file, it);
      if (type === 'XMP_') out.push(...xmp(text(v, 0, long)));
      else if (type === 'GPMF') out.push(...gopro(v));
      else if (type === 'loci') out.push({ group, name: type, value: located(v) });
      else if (type.startsWith('\u00a9') && long > 4) {
        // Before the words it says how many there are, and in which language.
        const n = Math.min(v.getUint16(0), long - 4);
        out.push({ group, name: type, value: guess(new DataView(v.buffer, v.byteOffset + 4, n)) });
      } else if (/^(titl|auth|cprt|dscp|perf|gnre|albm|kywd)$/.test(type) && long > 6) out.push({ group, name: type, value: marked(v, 6, long - 6).replace(/\0[\s\S]*$/, '') });
      else out.push({ group, name: type, value: guess(v) });
    }
  }
  return out;
}

/** What Premiere and its friends write. It is a whole tree, and only its leaves say something. */
export function xmp(tree: string): Label[] {
  const plain = (s: string) => s.replace(/&(lt|gt|amp|quot|apos|#x([\da-f]+)|#(\d+));/gi, (all, name: string, hex, number) => (hex || number ? String.fromCodePoint(parseInt(hex ?? number, hex ? 16 : 10)) : ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[name.toLowerCase()] ?? all)));
  const out: Label[] = [];
  let within = '';
  for (const m of tree.matchAll(/<([\w-]+):([\w-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*\/?>([^<]*)/g)) {
    const [, space, name, more, words] = m as unknown as [string, string, string, string, string];
    if (space !== 'rdf' && space !== 'x') within = name;
    for (const [, their, own, a, b] of more.matchAll(/([\w-]+):([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) if (!/^(xmlns|rdf|xml|x)$/.test(their!) && (a ?? b)) out.push({ group: 'XMP', name: own!, value: plain((a ?? b)!) });
    if (words.trim() && within) out.push({ group: 'XMP', name: within, value: plain(words.trim()) });
  }
  return out;
}

const hex = (v: DataView, n: number) => Array.from({ length: Math.min(n, v.byteLength) }, (_, i) => v.getUint8(i).toString(16).padStart(2, '0')).join('');

/** MP4, QuickTime, M4A and 3GP. */
export async function boxed(file: Blob): Promise<Labels> {
  const it: Labels = { labels: [], beside: [], ready: null, signed: null };
  let film = false;
  for await (const box of boxes(file, { from: 0, to: file.size })) {
    if (box.type === 'mdat') film = true;
    else if (box.type === 'meta') it.labels.push(...(await meta(file, box, 'File')));
    else if (box.type === 'uuid') {
      const v = await bytes(file, box.from, Math.min(box.to - box.from, 4e6));
      const id = hex(v, 16);
      if (id === 'be7acfcb97a942e89c71999491e3afac') it.labels.push(...xmp(text(v, 16, v.byteLength)));
      if (id === 'd8fec3d61b0e483c92975828877ec481') it.signed ??= text(v, 16, v.byteLength, 'latin1');
    } else if (box.type === 'moov') {
      it.ready ??= !film;
      let n = 0;
      for await (const part of boxes(file, box)) {
        if (part.type === 'udta') it.labels.push(...(await udta(file, part, 'File')));
        else if (part.type === 'meta') it.labels.push(...(await meta(file, part, 'File')));
        else if (part.type === 'trak') {
          const group = `Track ${++n}`;
          for await (const p of boxes(file, part)) {
            if (p.type === 'udta') it.labels.push(...(await udta(file, p, group)));
            if (p.type === 'meta') it.labels.push(...(await meta(file, p, group)));
          }
          const [hdlr, stsd] = await Promise.all([inside(file, part, 'mdia', 'hdlr'), inside(file, part, 'mdia', 'minf', 'stbl', 'stsd')]);
          const kind = hdlr && text(await all(file, hdlr), 8, 4, 'latin1');
          if (!kind || kind === 'vide' || kind === 'soun' || !stsd) continue;
          const words = text(await bytes(file, stsd.from, Math.min(stsd.to - stsd.from, LONG)), 0, LONG, 'latin1');
          it.beside.push({ id: words.slice(12, 16), keys: [...words.matchAll(/keydmdta([\w.-]+)/g)].map((m) => m[1]!) });
        }
      }
    }
  }
  return it;
}

/** Matroska and WebM. Its boxes have numbers instead of names, and whoever packed it writes that down at the beginning. */
export async function numbered(file: Blob): Promise<Label[]> {
  const out: Label[] = [];
  /** How many bytes a number takes is in its first bits. Names keep those, sizes do not. */
  const number = (v: DataView, at: number, keep: boolean): [value: number, long: number] => {
    const first = v.getUint8(at);
    const long = Math.clz32(first) - 23;
    let value = keep ? first : first & (0xff >> long);
    for (let i = 1; i < long; i++) value = value * 256 + v.getUint8(at + i);
    return [value, long];
  };
  const WORDS: Record<number, string> = { 0x7ba9: 'Title', 0x4d80: 'Packed with', 0x5741: 'Written with' };
  const walk = async (from: number, to: number): Promise<void> => {
    for (let left = 64; left > 0 && from + 2 < to; left--) {
      const v = await bytes(file, from, 16);
      if (v.byteLength < 12) return;
      const [id, a] = number(v, 0, true);
      const [size, b] = number(v, a, false);
      const at = from + a + b;
      // From here on it is only film.
      if (id === 0x1f43b675) return;
      if (id === 0x18538067) return walk(at, file.size);
      if (id === 0x1549a966) return walk(at, Math.min(file.size, at + size));
      if (WORDS[id] && size < LONG) out.push({ group: 'File', name: WORDS[id], value: guess(await bytes(file, at, size)) });
      from = at + size;
    }
  };
  await walk(0, file.size);
  return out;
}
