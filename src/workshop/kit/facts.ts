import { riff } from './clean';
import { jpegInfo, segments } from './jpeg';
import type { Kind } from './kind';
import { chunks, pngInfo } from './png';
import { listAt, numbers } from './tiff';

/** What to say about half a picture. */
export const HALF = 'The end of this picture is missing. It may not have finished downloading.';

/** What a picture is made of. Null when its format does not say. */
export interface Facts {
  /** As they are stored, before turning. */
  width: number | null;
  height: number | null;
  /** Steps of brightness for every colour, as a power of two: 8 are 256 steps. */
  bits: number | null;
  /** Some of it may be see-through. */
  clear: boolean | null;
  /** How many pictures there are in it. */
  frames: number;
  /** How long it moves, in seconds. */
  seconds: number | null;
  /** Whether saving it has lost something. */
  lossy: boolean | null;
  /** Where the picture is over. What comes after that does not belong to it. */
  end: number | null;
  /** The file stops before the picture does. Not every format tells. */
  cut: boolean;
  /** What it says in the file, for people. */
  comments: string[];
  /** Sentences about how it was saved. */
  how: string[];
}

/** How long a picture of a film really stays. Browsers take 0.1 seconds for anything they find too short. */
const stays = (seconds: number) => (seconds <= 0.01 ? 0.1 : seconds);
const text = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
const say = (b: Uint8Array) => new TextDecoder().decode(b).replace(/\0+$/, '').trim();

export function facts(b: Uint8Array, kind: Kind): Facts {
  const it: Facts = { width: null, height: null, bits: null, clear: null, frames: 1, seconds: null, lossy: null, end: null, cut: false, comments: [], how: [] };
  try {
    READ[kind.id]?.(b, it, new DataView(b.buffer, b.byteOffset, b.byteLength));
  } catch (e) {
    // It ends too soon. What was there until then is still true.
    it.cut ||= e instanceof RangeError;
  }
  // Half of it can't say where the other half would have been over.
  if (it.cut) it.end = null;
  return it;
}

const READ: Record<string, (b: Uint8Array, it: Facts, v: DataView) => void> = {
  jpeg(b, it) {
    const { list, whole } = segments(b);
    it.cut = !whole;
    const info = jpegInfo(b);
    if (!info) return;
    const { width, height, bits, end, comments, quality, sampling, progressive, channels } = info;
    Object.assign(it, { width, height, bits, end, comments, clear: false, lossy: true });
    if (quality) it.how.push(`Quality: about ${quality} out of 100`);
    if (channels === 1) it.how.push('Shades of grey, no colour');
    if (channels === 4) it.how.push('Four inks, for printing (CMYK)');
    if (sampling) it.how.push(sampling === '4:4:4' ? 'Every pixel has its own colour (4:4:4)' : sampling === '4:2:0' ? 'Four pixels share a colour (4:2:0), which hardly anybody can see' : `Some pixels share a colour (${sampling})`);
    it.how.push(progressive ? 'Loads in layers, blurred at first (progressive)' : 'Loads from top to bottom (baseline)');
    if (list.some((s) => s.marker === 0xe2 && text(b, s.from, s.from + 4) === 'MPF\0')) it.how.push('Holds more than one picture (a depth map, a brighter version, or a preview)');
  },
  png(b, it, v) {
    it.cut = chunks(b).cut;
    const info = pngInfo(b);
    if (!info) return;
    Object.assign(it, { width: info.width, height: info.height, bits: info.type === 3 ? 8 : info.bits, clear: info.clear, frames: info.frames, end: info.end, lossy: false });
    if (info.type === 3) it.how.push('A palette of up to 256 colours');
    if (info.type === 0 || info.type === 4) it.how.push('Shades of grey, no colour');
    if (info.interlaced) it.how.push('Loads in layers, coarse at first (interlaced)');
    if (info.frames > 1) it.seconds = chunks(b).list.filter((c) => c.name === 'fcTL').reduce((sum, c) => sum + stays(v.getUint16(c.from + 20) / (v.getUint16(c.from + 22) || 100)), 0);
  },
  gif(b, it, v) {
    Object.assign(it, { width: v.getUint16(6, true), height: v.getUint16(8, true), bits: 8, clear: false, frames: 0, seconds: 0, lossy: false });
    const table = (flags: number) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
    let i = 13 + table(b[10]!);
    const blocks = (from: number, take?: number[]) => {
      let at = from;
      while (b[at]) {
        take?.push(...b.subarray(at + 1, at + 1 + b[at]!));
        at += b[at]! + 1;
      }
      return at + 1;
    };
    while (i < b.length) {
      if (b[i] === 0x21) {
        const said: number[] = [];
        if (b[i + 1] === 0xf9) {
          it.seconds! += stays(v.getUint16(i + 4, true) / 100);
          if (b[i + 3]! & 1) it.clear = true;
        }
        i = blocks(i + 2, b[i + 1] === 0xfe ? said : undefined);
        if (said.length) it.comments.push(say(Uint8Array.from(said)));
      } else if (b[i] === 0x2c) {
        it.frames++;
        i = blocks(i + 11 + table(b[i + 9]!));
      } else {
        if (b[i] === 0x3b) it.end = i + 1;
        break;
      }
    }
    it.cut = it.end === null && i >= b.length;
    if (it.frames < 2) it.seconds = null;
    it.how.push('A palette of up to 256 colours');
  },
  webp(b, it, v) {
    const { list, end } = riff(b);
    it.end = end;
    it.cut = 8 + v.getUint32(4, true) > b.length;
    it.bits = 8;
    it.clear = false;
    let lossless = 0;
    let lossy = 0;
    const picture = (name: string, from: number) => {
      if (name === 'VP8 ') {
        lossy++;
        it.width ??= v.getUint16(from + 6, true) & 0x3fff;
        it.height ??= v.getUint16(from + 8, true) & 0x3fff;
      } else if (name === 'VP8L') {
        lossless++;
        const bits = v.getUint32(from + 1, true);
        it.width ??= (bits & 0x3fff) + 1;
        it.height ??= ((bits >>> 14) & 0x3fff) + 1;
        if ((bits >>> 28) & 1) it.clear = true;
      }
    };
    for (const { name, from } of list) {
      if (name === 'VP8X') {
        it.width = 1 + (v.getUint32(from + 4, true) & 0xffffff);
        it.height = 1 + (v.getUint32(from + 6, true) >>> 8);
        if (b[from]! & 0x10) it.clear = true;
        if (b[from]! & 2) Object.assign(it, { frames: 0, seconds: 0 });
      } else if (name === 'ANMF') {
        it.frames++;
        it.seconds! += stays((v.getUint32(from + 12, true) & 0xffffff) / 1000);
        const inner = text(b, from + 16, from + 20);
        picture(inner === 'ALPH' ? text(b, from + 24 + v.getUint32(from + 20, true), from + 28 + v.getUint32(from + 20, true)) : inner, from + 24);
      } else picture(name, from);
    }
    it.lossy = lossy > 0 || !lossless;
    it.how.push(it.lossy ? 'Saved the way that loses a little' : 'Saved without losing anything');
  },
  tiff(b, it, v) {
    const little = v.getUint16(0) === 0x4949;
    let at = v.getUint32(4, little);
    it.frames = 0;
    for (; at && it.frames < 999; it.frames++) {
      const n = v.getUint16(at, little);
      for (let i = 0; i < n && !it.frames; i++) {
        const e = at + 2 + i * 12;
        const [tag, type, count] = [v.getUint16(e, little), v.getUint16(e + 2, little), v.getUint32(e + 4, little)];
        const value = type === 3 ? v.getUint16(count > 2 ? v.getUint32(e + 8, little) : e + 8, little) : v.getUint32(e + 8, little);
        if (tag === 256) it.width = value;
        if (tag === 257) it.height = value;
        if (tag === 258) it.bits = value;
        if (tag === 338) it.clear = true;
        if (tag === 259) {
          it.lossy = value === 6 || value === 7;
          it.how.push(value === 1 ? 'Not packed at all' : it.lossy ? 'Packed as JPEG' : 'Packed without losing anything');
        }
      }
      const { entries, next } = listAt(v, at);
      const get = (...tags: number[]) => entries.filter((e) => tags.includes(e.tag)).flatMap((e) => numbers(v, e));
      const sizes = get(279, 325);
      it.cut ||= get(273, 324).some((from, i) => from + (sizes[i] ?? 0) > b.length);
      at = next;
    }
    it.clear ??= false;
  },
  heic: heif,
  avif: heif,
  psd(_, it, v) {
    Object.assign(it, { width: v.getUint32(18), height: v.getUint32(14), bits: v.getUint16(22), clear: v.getUint16(12) > (v.getUint16(24) === 4 ? 4 : 3), lossy: false });
  },
  bmp(_, it, v) {
    const deep = v.getUint16(28, true);
    Object.assign(it, { width: v.getInt32(18, true), height: Math.abs(v.getInt32(22, true)), bits: 8, clear: deep === 32, lossy: false });
  },
  ico(b, it, v) {
    const n = v.getUint16(4, true);
    const sizes = Array.from({ length: n }, (_, i) => b[6 + i * 16] || 256);
    Object.assign(it, { width: Math.max(...sizes), height: Math.max(...sizes), bits: 8, clear: true, lossy: false });
    if (n > 1) it.how.push(`${n} sizes: ${sizes.join(', ')} pixels`);
  },
  qoi(b, it, v) {
    Object.assign(it, { width: v.getUint32(4), height: v.getUint32(8), bits: 8, clear: b[12] === 4, lossy: false });
  },
  exr(_, it) {
    Object.assign(it, { bits: 16, lossy: false });
  },
  hdr(_, it) {
    Object.assign(it, { bits: 16, clear: false, lossy: false });
  },
  raw(_, it) {
    Object.assign(it, { bits: 14, clear: false });
  },
};

function heif(b: Uint8Array, it: Facts, v: DataView): void {
  const boxes = (from: number, to: number): [name: string, from: number, to: number][] => {
    const out: [string, number, number][] = [];
    for (let i = from; i + 8 <= to; ) {
      let size = v.getUint32(i);
      let head = 8;
      if (size === 1) [size, head] = [Number(v.getBigUint64(i + 8)), 16];
      if (size === 0) size = to - i;
      if (size < head || i + size > to) break;
      out.push([text(b, i + 4, i + 8), i + head, i + size]);
      i += size;
    }
    it.end ??= out.at(-1)?.[2] ?? null;
    return out;
  };
  const find = (list: ReturnType<typeof boxes>, name: string) => list.find((x) => x[0] === name);
  const top = boxes(0, b.length);
  const last = top.at(-1)?.[2] ?? 0;
  // Something else may follow after the last box. Half a box still has its name.
  it.cut = /^(ftyp|meta|mdat|moov|moof|free|skip|uuid)$/.test(text(b, last + 4, last + 8));
  const meta = find(top, 'meta');
  const props = meta && find(boxes(meta[1] + 4, meta[2]), 'iprp');
  const all = props && find(boxes(props[1], props[2]), 'ipco');
  it.lossy = true;
  it.clear = false;
  if (!all) return;
  for (const [name, from, to] of boxes(all[1], all[2])) {
    // The picture may be made of tiles. The largest one is the whole.
    if (name === 'ispe' && v.getUint32(from + 4) > (it.width ?? 0)) [it.width, it.height] = [v.getUint32(from + 4), v.getUint32(from + 8)];
    if (name === 'pixi') it.bits ??= b[from + 5]!;
    if (name === 'auxC' && /auxid:1|alpha/.test(text(b, from + 4, to))) it.clear = true;
  }
}
