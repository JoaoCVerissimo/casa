import type { MetadataTags } from 'mediabunny';

/**
 * The chapters inside a sound file. An audiobook is often one file with many of them, and it can be larger than what
 * somebody's computer can remember at once. So this reads its way through to the list, and leaves the rest alone.
 */

/** Where a chapter begins, in seconds. */
export interface Cut {
  title: string;
  at: number;
}

const bytes = async (file: Blob, from: number, many: number): Promise<DataView> => new DataView(await file.slice(from, from + many).arrayBuffer());
const text = (v: DataView, at: number, long: number, how = 'utf-8') => new TextDecoder(how).decode(new Uint8Array(v.buffer, v.byteOffset + at, Math.max(0, Math.min(long, v.byteLength - at))));
/** Programs that write UTF-16 say so with the first two bytes. */
const marked = (v: DataView, at: number, long: number): string => {
  const sign = long > 1 ? v.getUint16(at) : 0;
  return sign === 0xfeff ? text(v, at + 2, long - 2, 'utf-16be') : sign === 0xfffe ? text(v, at + 2, long - 2, 'utf-16le') : text(v, at, long);
};

/* m4b, m4a: boxes in boxes --------------------------------------------------------------------------- */

/** What is in a box, without the name on it. */
interface Box {
  type: string;
  from: number;
  to: number;
}
async function* boxes(file: Blob, { from, to }: Omit<Box, 'type'>): AsyncGenerator<Box> {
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
async function inside(file: Blob, box: Omit<Box, 'type'>, ...path: string[]): Promise<Box | null> {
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
const all = (file: Blob, box: Box) => bytes(file, box.from, box.to - box.from);
/** A table: how many rows there are, and then the rows. */
const rows = <T>(v: DataView, from: number, wide: number, row: (at: number) => T): T[] => Array.from({ length: Math.min(v.getUint32(from), Math.floor((v.byteLength - from - 4) / wide)) }, (_, i) => row(from + 4 + i * wide));

/** The way Nero began it: one short list. It has room for 255. */
async function listed(file: Blob, moov: Box): Promise<Cut[]> {
  const box = await inside(file, moov, 'udta', 'chpl');
  if (!box) return [];
  const v = await all(file, box);
  const cuts: Cut[] = [];
  let at = v.getUint8(0) ? 8 : 4;
  for (let left = v.getUint8(at++); left > 0 && at + 9 <= v.byteLength; left--) {
    const long = v.getUint8(at + 8);
    cuts.push({ at: Number(v.getBigUint64(at)) / 1e7, title: text(v, at + 9, long) });
    at += 9 + long;
  }
  return cuts;
}

/** The way Apple does it: a track that says the title of each chapter for as long as it lasts, like subtitles. */
async function subtitled(file: Blob, moov: Box): Promise<Cut[]> {
  const tracks = new Map<number, Box>();
  const wanted: number[] = [];
  for await (const trak of boxes(file, moov)) {
    if (trak.type !== 'trak') continue;
    const head = await inside(file, trak, 'tkhd');
    if (!head) continue;
    const v = await all(file, head);
    tracks.set(v.getUint32(v.getUint8(0) ? 20 : 12), trak);
    const chap = await inside(file, trak, 'tref', 'chap');
    if (chap) {
      const ids = await all(file, chap);
      for (let i = 0; i + 4 <= ids.byteLength; i += 4) wanted.push(ids.getUint32(i));
    }
  }
  for (const id of wanted) {
    const mdia = tracks.has(id) ? await inside(file, tracks.get(id)!, 'mdia') : null;
    const [mdhd, hdlr, stbl] = mdia ? await Promise.all([inside(file, mdia, 'mdhd'), inside(file, mdia, 'hdlr'), inside(file, mdia, 'minf', 'stbl')]) : [];
    if (!mdhd || !hdlr || !stbl) continue;
    // There can be a second one, with a picture for each chapter.
    if (!['text', 'sbtl'].includes(text(await all(file, hdlr), 8, 4, 'latin1'))) continue;
    const time = await all(file, mdhd);
    const second = time.getUint32(time.getUint8(0) ? 20 : 12) || 1;
    const table = async (...names: string[]) => {
      for (const name of names) {
        const box = await inside(file, stbl, name);
        if (box) return { name, v: await all(file, box) };
      }
      throw new Error(`A track without ${names.join(' or ')}`);
    };
    const [stts, stsz, stsc, places] = await Promise.all([table('stts'), table('stsz'), table('stsc'), table('stco', 'co64')]);
    const lasts = rows(stts.v, 4, 8, (at) => [stts.v.getUint32(at), stts.v.getUint32(at + 4)] as const);
    const same = stsz.v.getUint32(4);
    const sizes = same ? Array.from({ length: stsz.v.getUint32(8) }, () => same) : rows(stsz.v, 8, 4, (at) => stsz.v.getUint32(at));
    const groups = rows(stsc.v, 4, 12, (at) => ({ chunk: stsc.v.getUint32(at) - 1, many: stsc.v.getUint32(at + 4) }));
    const chunks = places.name === 'co64' ? rows(places.v, 4, 8, (at) => Number(places.v.getBigUint64(at))) : rows(places.v, 4, 4, (at) => places.v.getUint32(at));

    const cuts: Cut[] = [];
    let [sample, now, group] = [0, 0, 0];
    /** How long each of them lasts: so many times the same, and then the next. */
    const long = lasts.flatMap(([many, each]) => Array.from({ length: Math.min(many, sizes.length) }, () => each));
    for (const [c, chunk] of chunks.entries()) {
      while (groups[group + 1] && groups[group + 1]!.chunk <= c) group++;
      let from = chunk;
      for (let i = 0; i < (groups[group]?.many ?? 1) && sample < sizes.length; i++, sample++) {
        const size = sizes[sample]!;
        const v = await bytes(file, from, Math.min(size, 2048));
        cuts.push({ at: now / second, title: v.byteLength > 2 ? marked(v, 2, Math.min(v.getUint16(0), v.byteLength - 2)) : '' });
        from += size;
        now += long[sample] ?? 0;
      }
    }
    return cuts;
  }
  return [];
}

/* mp3: frames at the beginning of the file ----------------------------------------------------------- */

/** Seven bits to a byte, so that nobody mistakes it for sound. */
const synchsafe = (v: DataView, at: number) => (v.getUint8(at) << 21) | (v.getUint8(at + 1) << 14) | (v.getUint8(at + 2) << 7) | v.getUint8(at + 3);
/** A title in a frame says in its first byte how it is written. */
const written = (v: DataView, at: number, long: number): string => {
  const how = v.getUint8(at);
  const it = how === 1 ? marked(v, at + 1, long - 1) : text(v, at + 1, long - 1, how === 2 ? 'utf-16be' : how === 3 ? 'utf-8' : 'latin1');
  return it.replace(/\0[\s\S]*$/, '');
};

async function framed(file: Blob): Promise<Cut[]> {
  const head = await bytes(file, 0, 10);
  if (text(head, 0, 3, 'latin1') !== 'ID3') return [];
  const version = head.getUint8(3);
  // Before version 3 there were no chapters.
  if (version < 3) return [];
  const v = await bytes(file, 10, synchsafe(head, 6));
  const size = (at: number) => (version > 3 ? synchsafe(v, at) : v.getUint32(at));
  /** All frames from here to there, with their name. */
  const frames = function* (from: number, to: number) {
    while (from + 10 <= to) {
      const name = text(v, from, 4, 'latin1');
      const long = size(from + 4);
      if (!/^[A-Z0-9]{4}$/.test(name) || from + 10 + long > to) return;
      yield { name, from: from + 10, to: from + 10 + long };
      from += 10 + long;
    }
  };
  const cuts: Cut[] = [];
  const more = head.getUint8(5) & 0x40 ? size(0) + (version > 3 ? 0 : 4) : 0;
  for (const it of frames(more, v.byteLength)) {
    if (it.name !== 'CHAP') continue;
    // First comes a name for other programs, then when it begins and ends, and then more frames.
    let at = it.from;
    while (at < it.to && v.getUint8(at)) at++;
    if (at + 17 > it.to) continue;
    const title = [...frames(at + 17, it.to)].find((f) => f.name === 'TIT2');
    cuts.push({ at: v.getUint32(at + 1) / 1000, title: title ? written(v, title.from, title.to - title.from) : '' });
  }
  return cuts;
}

/* ogg, opus, flac: lines in the comments --------------------------------------------------------------- */

function commented({ raw }: MetadataTags): Cut[] {
  const cuts = new Map<string, Cut>();
  const names = new Map<string, string>();
  for (const [key, value] of Object.entries(raw ?? {})) {
    const [, number, name] = /^chapter(\d{2,4})(name)?$/i.exec(key) ?? [];
    const it = Array.isArray(value) ? value[0] : value;
    if (!number || typeof it !== 'string') continue;
    if (name) names.set(number, it);
    else {
      const [, h, m, s] = /^(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(it) ?? [];
      if (s) cuts.set(number, { at: Number(h) * 3600 + Number(m) * 60 + Number(s), title: '' });
    }
  }
  return [...cuts].map(([number, it]) => ({ ...it, title: names.get(number) ?? '' }));
}

/* All of them ------------------------------------------------------------------------------------------- */

/** Two of them that are closer together than this are one, in seconds. */
const CLOSE = 0.5;

/** The chapters of a file that is so many seconds long. Empty if there is only one, or if nobody has written them down. */
export async function chaptersIn(file: Blob, tags: MetadataTags, seconds: number): Promise<Cut[]> {
  const some = await (async () => {
    const moov = await inside(file, { from: 0, to: file.size }, 'moov');
    if (!moov) return commented(tags).length ? commented(tags) : framed(file);
    const [short, long] = [await listed(file, moov), await subtitled(file, moov).catch(() => [])];
    return long.length > short.length ? long : short;
  })().catch(() => []);
  const cuts: Cut[] = [];
  for (const { at, title } of some.toSorted((a, b) => a.at - b.at)) {
    if (!(at >= 0 && at < seconds - CLOSE) || (cuts.length && at - cuts.at(-1)!.at < CLOSE)) continue;
    cuts.push({ at, title: title.replace(/[\s\0]+/g, ' ').trim() || `Chapter ${cuts.length + 1}` });
  }
  if (cuts.length < 2) return [];
  // Whatever comes before the first one belongs to somebody as well.
  if (cuts[0]!.at < CLOSE) cuts[0]!.at = 0;
  else cuts.unshift({ at: 0, title: 'The beginning' });
  return cuts;
}
