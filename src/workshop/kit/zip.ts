import { ending } from './kind';
import { Plainly } from '../../lib/plainly';
import { crcOn } from './png';

/** Something to put into a ZIP. */
export interface Packed {
  name: string;
  blob: Blob;
  /** When it was changed, in milliseconds. */
  date?: number;
}
/** Something that is in a ZIP. */
export interface Entry {
  name: string;
  size: number;
  blob(): Promise<Blob>;
}

/** These are packed already. Trying again would only take time. */
const DENSE = /^(jpe?g|png|apng|gif|webp|avif|hei[cf]|hif|jxl|jp2|mp[34]|m4[abv]|mov|webm|mkv|avi|wmv|flv|aac|og[gav]|opus|flac|zip|gz|7z|rar|xz|bz2|zst|br|age|docx|xlsx|pptx|epub|jar|apk|dmg|woff2?)$/;
const MOST = 0xffff_ffff;

/** Hours and days the way they were counted in 1980. */
function dos(ms: number): [time: number, date: number] {
  const d = new Date(ms);
  const year = Math.min(2107, Math.max(1980, d.getFullYear()));
  return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()];
}

/** Packs files into one, without ever holding all of them in the memory at once. */
export async function writeZip(files: readonly Packed[], report?: (share: number) => void): Promise<Blob> {
  const total = files.reduce((sum, f) => sum + f.blob.size, 0) || 1;
  if (total > MOST - 1e6) throw new Plainly('More than 4 GB do not fit into one ZIP. Take fewer files at a time.');
  const parts: BlobPart[] = [];
  const table: BlobPart[] = [];
  let [at, listed, done] = [0, 0, 0];
  for (const { name, blob, date = 0 } of files) {
    let sum = 0;
    const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, on) {
        sum = crcOn(sum, chunk);
        done += chunk.length;
        report?.(done / total);
        on.enqueue(chunk);
      },
    });
    const through = blob.stream().pipeThrough(count);
    let data = blob;
    if (DENSE.test(ending(name)) || blob.size < 64) await through.pipeTo(new WritableStream());
    else {
      const less = await new Response(through.pipeThrough(new CompressionStream('deflate-raw') as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).blob();
      if (less.size < blob.size) data = less;
    }
    const called = new TextEncoder().encode(name);
    const [time, day] = dos(date || Date.now());
    const about = new DataView(new ArrayBuffer(26));
    // Names are written in UTF-8, so that they survive in every language.
    [20, 0x0800, data === blob ? 0 : 8, time, day].forEach((v, i) => about.setUint16(i * 2, v, true));
    [sum, data.size, blob.size].forEach((v, i) => about.setUint32(10 + i * 4, v, true));
    about.setUint16(22, called.length, true);
    parts.push(Uint8Array.of(0x50, 0x4b, 3, 4), about.buffer, called, data);
    const where = new DataView(new ArrayBuffer(14));
    where.setUint32(10, at, true);
    table.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), about.buffer, where.buffer, called);
    at += 30 + called.length + data.size;
    listed += 46 + called.length;
  }
  const end = new DataView(new ArrayBuffer(18));
  end.setUint16(4, files.length, true);
  end.setUint16(6, files.length, true);
  end.setUint32(8, listed, true);
  end.setUint32(12, at, true);
  return new Blob([...parts, ...table, Uint8Array.of(0x50, 0x4b, 5, 6), end.buffer], { type: 'application/zip' });
}

const read = async (b: Blob, from: number, to: number) => new DataView(await b.slice(from, to).arrayBuffer());

/** Looks into a ZIP. Each file only gets unpacked when somebody asks for it. */
export async function readZip(zip: Blob): Promise<Entry[]> {
  const damaged = new Plainly('This ZIP is damaged, or not finished downloading.');
  const start = Math.max(0, zip.size - 65_557);
  const tail = await read(zip, start, zip.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw damaged;
  let [many, size, from] = [tail.getUint16(end + 10, true), tail.getUint32(end + 12, true), tail.getUint32(end + 16, true)];
  if (from === MOST || many === 0xffff) {
    // A very large one keeps its numbers in another place.
    if (end < 20 || tail.getUint32(end - 20, true) !== 0x07064b50) throw damaged;
    const at = Number(tail.getBigUint64(end - 12, true));
    const more = await read(zip, at, at + 56);
    [many, size, from] = [Number(more.getBigUint64(32, true)), Number(more.getBigUint64(40, true)), Number(more.getBigUint64(48, true))];
  }
  const v = await read(zip, from, from + size);
  const list: Entry[] = [];
  for (let i = 0, n = 0; n < many && i + 46 <= v.byteLength; n++) {
    if (v.getUint32(i, true) !== 0x02014b50) throw damaged;
    const [flags, how, called, extra, said] = [v.getUint16(i + 8, true), v.getUint16(i + 10, true), v.getUint16(i + 28, true), v.getUint16(i + 30, true), v.getUint16(i + 32, true)];
    let [less, full, at] = [v.getUint32(i + 20, true), v.getUint32(i + 24, true), v.getUint32(i + 42, true)];
    for (let k = i + 46 + called, stop = k + extra; k + 4 <= stop; k += 4 + v.getUint16(k + 2, true)) {
      if (v.getUint16(k, true) !== 1) continue;
      let p = k + 4;
      const next = () => Number(v.getBigUint64((p += 8) - 8, true));
      if (full === MOST) full = next();
      if (less === MOST) less = next();
      if (at === MOST) at = next();
    }
    const bytes = new Uint8Array(v.buffer, i + 46, called);
    let name: string;
    try {
      name = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      name = new TextDecoder('latin1').decode(bytes);
    }
    i += 46 + called + extra + said;
    if (name.endsWith('/')) continue;
    list.push({
      name,
      size: full,
      async blob() {
        if (flags & 1) throw new Plainly(`${name} is locked with a password of the old ZIP kind. I cannot open those.`);
        if (how !== 0 && how !== 8) throw new Plainly(`${name} is packed in a way I do not know.`);
        const head = await read(zip, at, at + 30);
        const begin = at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        const data = zip.slice(begin, begin + less);
        return how ? new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw') as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).blob() : data;
      },
    });
  }
  return list;
}
