import { jpegInfo, plainParts } from './jpeg';
import { chunks, deflate, pngInfo, profileOf, samples } from './png';

/** Points, 72 to an inch, the way PDF counts. */
const MM = 72 / 25.4;
export const SHEETS = { a4: [210 * MM, 297 * MM], letter: [612, 792] } as const;

export interface Paper {
  /** The page gets the shape of the picture, or the other way around. */
  size: 'picture' | keyof typeof SHEETS;
  /** In millimetres. */
  margin: number;
  /** All of them on one page. */
  together: boolean;
}

/** A page, and where the pictures go, from its top left corner. */
export interface Page {
  w: number;
  h: number;
  items: { i: number; x: number; y: number; w: number; h: number }[];
}

/** Decides where the pictures go. */
export function layout(pictures: readonly { w: number; h: number }[], { size, margin, together }: Paper): Page[] {
  const m = margin * MM;
  const gap = pictures.length > 1 ? 9 : 0;
  if (size === 'picture') {
    const long = SHEETS.a4[1];
    if (!together)
      return pictures.map(({ w, h }, i) => {
        const s = long / Math.max(w, h);
        return { w: w * s + 2 * m, h: h * s + 2 * m, items: [{ i, x: m, y: m, w: w * s, h: h * s }] };
      });
    // One below the other, all as wide as the page.
    let wide: number = SHEETS.a4[0];
    const high = pictures.reduce((sum, { w, h }) => sum + (h / w) * wide, 0);
    // No reader opens a page that is longer than five metres.
    const most = 14_300 - 2 * m - gap * (pictures.length - 1);
    if (high > most) wide *= most / high;
    let y = m;
    const items = pictures.map(({ w, h }, i) => {
      const it = { i, x: m, y, w: wide, h: (h / w) * wide };
      y += it.h + gap;
      return it;
    });
    return [{ w: wide + 2 * m, h: y - gap + m, items }];
  }
  const fit = (w: number, h: number, box: { x: number; y: number; w: number; h: number }, i: number) => {
    const s = Math.min(box.w / w, box.h / h);
    return { i, x: box.x + (box.w - w * s) / 2, y: box.y + (box.h - h * s) / 2, w: w * s, h: h * s };
  };
  const [short, long] = SHEETS[size];
  if (!together)
    return pictures.map(({ w, h }, i) => {
      const [pw, ph] = w > h ? [long, short] : [short, long];
      return { w: pw, h: ph, items: [fit(w, h, { x: m, y: m, w: pw - 2 * m, h: ph - 2 * m }, i)] };
    });
  // Tries every grid, and takes the one that covers the most paper.
  let best: Page | null = null;
  let most = -1;
  for (const [pw, ph] of [[short, long], [long, short]] as const)
    for (let cols = 1; cols <= pictures.length; cols++) {
      const rows = Math.ceil(pictures.length / cols);
      const [w, h] = [(pw - 2 * m - gap * (cols - 1)) / cols, (ph - 2 * m - gap * (rows - 1)) / rows];
      if (w < 4 || h < 4) continue;
      const items = pictures.map((p, i) => {
        const row = Math.floor(i / cols);
        // A last row that is not full goes to the middle.
        const left = row === rows - 1 ? ((rows * cols - pictures.length) * (w + gap)) / 2 : 0;
        return fit(p.w, p.h, { x: m + left + (i % cols) * (w + gap), y: m + row * (h + gap), w, h }, i);
      });
      const area = items.reduce((sum, it) => sum + it.w * it.h, 0);
      if (area > most + 1) [most, best] = [area, { w: pw, h: ph, items }];
    }
  return best ? [best] : [];
}

/** A picture on its way into a PDF. */
export interface Print {
  /** Size in pixels, as it is stored. */
  width: number;
  height: number;
  /** Which way is up, from 1 to 8. */
  turn: number;
  /** What PDF needs to know about it. */
  dict: string;
  data: Uint8Array | Blob;
  size: number;
  profile?: { data: Uint8Array; channels: number };
  /** How see-through it is, where. */
  mask?: { dict: string; data: Uint8Array };
}

/** A JPEG goes in as it is, bit by bit. Only its notes stay behind: a PDF does not read them, but whoever gets it can. */
export function printJpeg(b: Uint8Array, file: Blob): Print | null {
  const it = jpegInfo(b);
  if (!it || it.bits !== 8) return null;
  const space = it.channels === 1 ? 'Gray' : it.channels === 4 ? 'CMYK' : 'RGB';
  const data = new Blob(plainParts(b).map(([from, to]) => file.slice(from, to)));
  return {
    width: it.width, height: it.height, turn: it.turn, size: data.size,
    dict: `/ColorSpace /Device${space} /BitsPerComponent 8 /Filter /DCTDecode${it.channels === 4 && it.adobe ? ' /Decode [1 0 1 0 1 0 1 0]' : ''}`,
    data,
    profile: it.profile ? { data: it.profile, channels: it.channels } : undefined,
  };
}

/** A PNG goes in with the same numbers, packed again when it has transparency. Null when it is interlaced. */
export async function printPng(b: Uint8Array): Promise<Print | null> {
  const info = pngInfo(b);
  if (!info || info.interlaced) return null;
  const { width, height, bits, type } = info;
  const { list } = chunks(b);
  const part = (name: string) => list.filter((c) => c.name === name).map((c) => b.subarray(c.from, c.to));
  const said = await profileOf(b);
  const profile = said ? { data: said, channels: type === 0 || type === 4 ? 1 : 3 } : undefined;
  const base = { width, height, turn: 1, profile };
  const colours = part('PLTE')[0];
  const space = type === 3 ? `[/Indexed /DeviceRGB ${colours!.length / 3 - 1} <${[...colours!].map((v) => v.toString(16).padStart(2, '0')).join('')}>]` : type === 0 || type === 4 ? '/DeviceGray' : '/DeviceRGB';
  if (!info.clear) {
    const channels = type === 2 ? 3 : 1;
    const parts = part('IDAT');
    const data = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    parts.reduce((at, p) => (data.set(p, at), at + p.length), 0);
    return { ...base, dict: `/ColorSpace ${space} /BitsPerComponent ${bits} /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors ${channels} /BitsPerComponent ${bits} /Columns ${width} >>`, data, size: data.length };
  }
  const { data: raw, row } = (await samples(b))!;
  const wide = bits === 16 ? 2 : 1;
  let plain: Uint8Array = raw;
  let mask: Uint8Array;
  const clear = part('tRNS')[0];
  if (type >= 4) {
    const n = type === 6 ? 3 : 1;
    plain = new Uint8Array(width * height * n * wide);
    mask = new Uint8Array(width * height * wide);
    for (let i = 0, p = 0, m = 0; i < raw.length; ) {
      for (let k = 0; k < n * wide; k++) plain[p++] = raw[i++]!;
      for (let k = 0; k < wide; k++) mask[m++] = raw[i++]!;
    }
  } else {
    // One colour, or some entries of the palette, are see-through.
    mask = new Uint8Array(width * height);
    const n = type === 2 ? 3 : 1;
    const gone = type === 3 ? null : Array.from({ length: n }, (_, k) => (clear![k * 2]! << 8) | clear![k * 2 + 1]!);
    const at = (x: number, y: number, k: number): number => {
      if (bits === 16) return (raw[y * row + (x * n + k) * 2]! << 8) | raw[y * row + (x * n + k) * 2 + 1]!;
      if (bits === 8) return raw[y * row + x * n + k]!;
      return (raw[y * row + ((x * bits) >> 3)]! >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1);
    };
    for (let y = 0, m = 0; y < height; y++) for (let x = 0; x < width; x++) mask[m++] = gone ? (gone.every((v, k) => at(x, y, k) === v) ? 0 : 255) : (clear![at(x, y, 0)] ?? 255);
  }
  const data = await deflate(plain);
  const maskBits = type >= 4 ? bits : 8;
  return { ...base, dict: `/ColorSpace ${space} /BitsPerComponent ${bits} /Filter /FlateDecode`, data, size: data.length, mask: { dict: `/ColorSpace /DeviceGray /BitsPerComponent ${maskBits} /Filter /FlateDecode`, data: await deflate(mask) } };
}

/** Anything else, as plain pixels. */
export async function printPixels(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, profile: Uint8Array | null = null): Promise<Print> {
  const plain = new Uint8Array(width * height * 3);
  const mask = new Uint8Array(width * height);
  let clear = false;
  for (let i = 0, p = 0, m = 0; i < rgba.length; i += 4) {
    plain[p++] = rgba[i]!;
    plain[p++] = rgba[i + 1]!;
    plain[p++] = rgba[i + 2]!;
    mask[m++] = rgba[i + 3]!;
    clear ||= rgba[i + 3] !== 255;
  }
  const data = await deflate(plain);
  return { width, height, turn: 1, profile: profile ? { data: profile, channels: 3 } : undefined, dict: '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode', data, size: data.length, mask: clear ? { dict: '/ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode', data: await deflate(mask) } : undefined };
}

/** How to lay a picture into a box when its top is not on top. */
export function placed(turn: number, x: number, y: number, w: number, h: number): number[] {
  return [[w, 0, 0, h, x, y], [-w, 0, 0, h, x + w, y], [-w, 0, 0, -h, x + w, y + h], [w, 0, 0, -h, x, y + h], [0, -h, -w, 0, x + w, y + h], [0, -h, w, 0, x, y + h], [0, h, w, 0, x, y], [0, h, -w, 0, x + w, y]][turn - 1] ?? [w, 0, 0, h, x, y];
}

/** Writes the file. */
export function writePdf(pages: readonly Page[], prints: readonly Print[]): Blob {
  const parts: BlobPart[] = [];
  const starts: number[] = [];
  let at = 0;
  const encoder = new TextEncoder();
  const put = (it: string | Uint8Array | Blob) => {
    const part = typeof it === 'string' ? encoder.encode(it) : it;
    parts.push(part as BlobPart);
    at += part instanceof Blob ? part.size : part.length;
  };
  let next = 3;
  const object = (id: number, dict: string, data?: Uint8Array | Blob) => {
    starts[id] = at;
    const size = data ? (data instanceof Blob ? data.size : data.length) : 0;
    put(`${id} 0 obj\n<< ${dict}${data ? ` /Length ${size}` : ''} >>\n`);
    if (data) {
      put('stream\n');
      put(data);
      put('\nendstream\n');
    }
    put('endobj\n');
    return id;
  };
  put('%PDF-1.7\n');
  // Tells programs that this is not only text.
  put(Uint8Array.from([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const images = prints.map((p) => {
    const mask = p.mask && object(next++, `/Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} ${p.mask.dict}`, p.mask.data);
    const profile = p.profile && object(next++, `/N ${p.profile.channels}`, p.profile.data);
    const dict = profile ? p.dict.replace(/\/Device\w+/, `[/ICCBased ${profile} 0 R]`) : p.dict;
    return object(next++, `/Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} ${dict}${mask ? ` /SMask ${mask} 0 R` : ''}`, p.data);
  });
  const n = (v: number) => String(Number(v.toFixed(3)));
  const kids = pages.map(({ w, h, items }) => {
    const drawing = items.map(({ i, x, y, w: iw, h: ih }) => `q ${placed(prints[i]!.turn, x, h - y - ih, iw, ih).map(n).join(' ')} cm /P${i} Do Q`).join('\n');
    const contents = object(next++, '', encoder.encode(drawing));
    return object(next++, `/Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(w)} ${n(h)}] /Resources << /XObject << ${items.map(({ i }) => `/P${i} ${images[i]} 0 R`).join(' ')} >> >> /Contents ${contents} 0 R`);
  });
  object(1, '/Type /Catalog /Pages 2 0 R');
  object(2, `/Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length}`);
  const table = at;
  put(`xref\n0 ${next}\n0000000000 65535 f \n${Array.from({ length: next - 1 }, (_, i) => `${String(starts[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
