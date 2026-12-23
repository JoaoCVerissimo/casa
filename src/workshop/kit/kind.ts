/** What a file really is, whatever its name says. */
export interface Kind {
  id: KindName;
  name: string;
  /** How names of such files end. The first one is the usual one. */
  ends: string[];
  mime: string;
  sort: 'picture' | 'video' | 'sound' | 'other';
}

const kind = <N extends string>(id: N, name: string, ends: string, mime: string, sort: Kind['sort']) => ({ id, name, ends: ends.split(' '), mime, sort });

export const KINDS = {
  jpeg: kind('jpeg', 'JPEG', 'jpg jpeg jpe jfif', 'image/jpeg', 'picture'),
  png: kind('png', 'PNG', 'png apng', 'image/png', 'picture'),
  gif: kind('gif', 'GIF', 'gif', 'image/gif', 'picture'),
  webp: kind('webp', 'WebP', 'webp', 'image/webp', 'picture'),
  avif: kind('avif', 'AVIF', 'avif', 'image/avif', 'picture'),
  heic: kind('heic', 'HEIC', 'heic heif hif', 'image/heic', 'picture'),
  jxl: kind('jxl', 'JPEG XL', 'jxl', 'image/jxl', 'picture'),
  jp2: kind('jp2', 'JPEG 2000', 'jp2 j2k jpf', 'image/jp2', 'picture'),
  tiff: kind('tiff', 'TIFF', 'tif tiff', 'image/tiff', 'picture'),
  raw: kind('raw', 'Camera raw', 'dng cr2 cr3 nef arw raf orf rw2 pef srw x3f erf 3fr iiq mrw rwl', 'image/x-raw', 'picture'),
  bmp: kind('bmp', 'BMP', 'bmp dib', 'image/bmp', 'picture'),
  ico: kind('ico', 'Icon', 'ico cur', 'image/x-icon', 'picture'),
  psd: kind('psd', 'Photoshop', 'psd psb', 'image/vnd.adobe.photoshop', 'picture'),
  exr: kind('exr', 'OpenEXR', 'exr', 'image/x-exr', 'picture'),
  hdr: kind('hdr', 'Radiance HDR', 'hdr', 'image/vnd.radiance', 'picture'),
  qoi: kind('qoi', 'QOI', 'qoi', 'image/qoi', 'picture'),
  tga: kind('tga', 'TGA', 'tga', 'image/x-tga', 'picture'),
  xcf: kind('xcf', 'GIMP', 'xcf', 'image/x-xcf', 'picture'),
  svg: kind('svg', 'SVG', 'svg', 'image/svg+xml', 'picture'),
  mp4: kind('mp4', 'MP4', 'mp4 m4v', 'video/mp4', 'video'),
  mov: kind('mov', 'QuickTime', 'mov qt', 'video/quicktime', 'video'),
  webm: kind('webm', 'WebM', 'webm', 'video/webm', 'video'),
  mkv: kind('mkv', 'Matroska', 'mkv', 'video/x-matroska', 'video'),
  avi: kind('avi', 'AVI', 'avi', 'video/x-msvideo', 'video'),
  wmv: kind('wmv', 'Windows Media', 'wmv asf wma', 'video/x-ms-wmv', 'video'),
  flv: kind('flv', 'Flash video', 'flv', 'video/x-flv', 'video'),
  mpeg: kind('mpeg', 'MPEG', 'mpg mpeg vob', 'video/mpeg', 'video'),
  ts: kind('ts', 'MPEG transport stream', 'ts mts m2ts', 'video/mp2t', 'video'),
  '3gp': kind('3gp', '3GP', '3gp 3g2', 'video/3gpp', 'video'),
  mp3: kind('mp3', 'MP3', 'mp3', 'audio/mpeg', 'sound'),
  m4a: kind('m4a', 'M4A', 'm4a m4b', 'audio/mp4', 'sound'),
  aac: kind('aac', 'AAC', 'aac', 'audio/aac', 'sound'),
  wav: kind('wav', 'WAV', 'wav', 'audio/wav', 'sound'),
  flac: kind('flac', 'FLAC', 'flac', 'audio/flac', 'sound'),
  ogg: kind('ogg', 'Ogg', 'ogg oga opus ogv', 'audio/ogg', 'sound'),
  pdf: kind('pdf', 'PDF', 'pdf', 'application/pdf', 'other'),
  zip: kind('zip', 'ZIP', 'zip', 'application/zip', 'other'),
  '7z': kind('7z', '7z', '7z', 'application/x-7z-compressed', 'other'),
  rar: kind('rar', 'RAR', 'rar', 'application/vnd.rar', 'other'),
  gz: kind('gz', 'gzip', 'gz tgz', 'application/gzip', 'other'),
  exe: kind('exe', 'program for Windows', 'exe dll', 'application/vnd.microsoft.portable-executable', 'other'),
  elf: kind('elf', 'program for Linux', 'elf so', 'application/x-elf', 'other'),
  pem: kind('pem', 'key or certificate', 'pem key crt asc', 'text/plain', 'other'),
  text: kind('text', 'text', 'txt', 'text/plain', 'other'),
  age: kind('age', 'age, a locked file', 'age', 'application/octet-stream', 'other'),
  file: kind('file', 'a file I do not know', '', 'application/octet-stream', 'other'),
};
export type KindName = keyof typeof KINDS;

const text = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
export const ending = (name: string): string => /\.([^./\\]{1,8})$/.exec(name)?.[1]?.toLowerCase() ?? '';
export const stem = (name: string): string => name.replace(/\.[^./\\]{1,8}$/, '') || name;

/** Looks at the first bytes of a file. The name only decides between things that begin alike. */
export function kindOf(b: Uint8Array, name = ''): Kind {
  const end = ending(name);
  const starts = (...bytes: number[]) => bytes.every((v, i) => b[i] === v);
  const raw = KINDS.raw.ends.includes(end);
  if (starts(0xff, 0xd8, 0xff)) return KINDS.jpeg;
  if (starts(0x89, 0x50, 0x4e, 0x47)) return KINDS.png;
  if (text(b, 0, 4) === 'GIF8') return KINDS.gif;
  if (text(b, 0, 4) === 'RIFF') {
    const what = text(b, 8, 12);
    return what === 'WEBP' ? KINDS.webp : what === 'WAVE' ? KINDS.wav : what === 'AVI ' ? KINDS.avi : KINDS.file;
  }
  if (text(b, 4, 8) === 'ftyp') {
    const brand = text(b, 8, 12);
    const size = Math.min(b.length, ((b[2] ?? 0) << 8) | (b[3] ?? 0));
    const all = [brand, ...Array.from({ length: Math.max(0, (size - 16) >> 2) }, (_, i) => text(b, 16 + i * 4, 20 + i * 4))];
    if (brand === 'crx ') return KINDS.raw;
    if (brand === 'qt  ') return KINDS.mov;
    if (/^M4[AB] /.test(brand)) return KINDS.m4a;
    if (/^3g/.test(brand)) return KINDS['3gp'];
    if (all.some((x) => /^avi[fs]$/.test(x))) return KINDS.avif;
    if (all.some((x) => /^(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(x))) return KINDS.heic;
    return KINDS.mp4;
  }
  if (starts(0x49, 0x49, 0x2a, 0) || starts(0x4d, 0x4d, 0, 0x2a) || starts(0x49, 0x49, 0x55, 0)) return raw ? KINDS.raw : KINDS.tiff;
  if (raw && (text(b, 0, 8) === 'FUJIFILM' || text(b, 0, 4) === 'IIRO' || text(b, 0, 4) === 'FOVb')) return KINDS.raw;
  if (starts(0xff, 0x0a) || starts(0, 0, 0, 0x0c, 0x4a, 0x58, 0x4c, 0x20)) return KINDS.jxl;
  if (starts(0, 0, 0, 0x0c, 0x6a, 0x50, 0x20, 0x20) || starts(0xff, 0x4f, 0xff, 0x51)) return KINDS.jp2;
  if (text(b, 0, 4) === '8BPS') return KINDS.psd;
  if (starts(0x76, 0x2f, 0x31, 0x01)) return KINDS.exr;
  if (/^#\?(RADIANCE|RGBE)/.test(text(b, 0, 10))) return KINDS.hdr;
  if (text(b, 0, 4) === 'qoif') return KINDS.qoi;
  if (text(b, 0, 9) === 'gimp xcf ') return KINDS.xcf;
  if (starts(0x1a, 0x45, 0xdf, 0xa3)) return text(b, 0, 64).includes('webm') ? KINDS.webm : KINDS.mkv;
  if (starts(0x30, 0x26, 0xb2, 0x75)) return KINDS.wmv;
  if (text(b, 0, 3) === 'FLV') return KINDS.flv;
  if (starts(0, 0, 1, 0xba) || starts(0, 0, 1, 0xb3)) return KINDS.mpeg;
  if (text(b, 0, 4) === 'OggS') return KINDS.ogg;
  if (text(b, 0, 4) === 'fLaC') return KINDS.flac;
  if (text(b, 0, 4) === '%PDF') return KINDS.pdf;
  if (starts(0x50, 0x4b, 3, 4) || starts(0x50, 0x4b, 5, 6)) return KINDS.zip;
  if (starts(0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return KINDS['7z'];
  if (text(b, 0, 6) === 'Rar!\x1a\x07') return KINDS.rar;
  if (starts(0x1f, 0x8b, 8)) return KINDS.gz;
  if (starts(0x7f, 0x45, 0x4c, 0x46)) return KINDS.elf;
  if (starts(0x4d, 0x5a)) {
    // Programs say where their real beginning is.
    const at = (b[0x3c] ?? 0) | ((b[0x3d] ?? 0) << 8);
    if (text(b, at, at + 4) === 'PE\0\0') return KINDS.exe;
  }
  if (text(b, 0, 21) === 'age-encryption.org/v1' || text(b, 0, 14) === '-----BEGIN AGE') return KINDS.age;
  if (text(b, 0, 11) === '-----BEGIN ') return KINDS.pem;
  if (text(b, 0, 3) === 'ID3') return KINDS.mp3;
  if (b[0] === 0xff && (b[1]! & 0xf6) === 0xf0) return KINDS.aac;
  if (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) return KINDS.mp3;
  if (b[0] === 0x47 && b[188] === 0x47) return KINDS.ts;
  if (b[4] === 0x47 && b[196] === 0x47) return KINDS.ts;
  if (starts(0x42, 0x4d) && end !== 'txt') return KINDS.bmp;
  if (starts(0, 0, 1, 0) || starts(0, 0, 2, 0)) return end === 'tga' ? KINDS.tga : KINDS.ico;
  if (/^\s*(<\?xml[^>]*>|<!--[\s\S]*?-->|<!DOCTYPE svg[^>]*>|\s)*<svg[\s>]/.test(new TextDecoder().decode(b.subarray(0, 4096)).replace(/^\ufeff/, ''))) return KINDS.svg;
  return end === 'tga' ? KINDS.tga : KINDS.file;
}

/** Reads just enough of a file to know what it is. */
export const look = async (file: Blob & { name?: string }): Promise<Kind> => kindOf(new Uint8Array(await file.slice(0, 4096).arrayBuffer()), file.name);
