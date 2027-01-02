import {
  AlphaAction, ColorProfile, ColorSpace, CompressionMethod, DistortMethod, DistortSettings, initializeImageMagick, MagickColor, MagickGeometry, MagickImage, MagickImageCollection, MagickReadSettings,
  type IMagickImage, type IMagickImageCollection, type MagickFormat,
} from '@imagemagick/magick-wasm';
import { dropPreview } from './clean';
import { facts, HALF } from './facts';
import { ending, KINDS } from './kind';
import { emptyPlace, SAYS_WHERE } from './place';
import { srgb } from './profile';
import { Plainly } from '../../lib/plainly';

/** Everything ImageMagick does for the workshop. It takes megabytes and seconds, so this only runs in a worker. */

export type KindId = keyof typeof KINDS;

const FORMAT: Partial<Record<KindId, MagickFormat>> = { jpeg: 'JPEG', png: 'PNG', gif: 'GIF', webp: 'WEBP', avif: 'AVIF', heic: 'HEIC', jxl: 'JXL', jp2: 'JP2', tiff: 'TIFF', bmp: 'BMP', ico: 'ICO', psd: 'PSD', exr: 'EXR', hdr: 'HDR', qoi: 'QOI', tga: 'TGA', xcf: 'XCF' };

/** A picture as it comes from the outside. */
export interface Raw {
  bytes: Uint8Array;
  kind: KindId;
  name: string;
}

export const start = (wasm: Uint8Array | URL): Promise<void> => initializeImageMagick(wasm);

function settings({ kind, name }: Raw): MagickReadSettings {
  const it = new MagickReadSettings();
  // Raw photos all look alike from the outside. Their name tells them apart.
  it.format = kind === 'raw' ? (ending(name).toUpperCase() as MagickFormat) : FORMAT[kind];
  if (kind === 'raw') it.setDefine('DNG', 'use-camera-wb', 'true');
  return it;
}

/** Nobody understands what ImageMagick says about a broken file. So that is only for the console. */
function reading<T>(raw: Raw, read: () => T): T {
  try {
    return read();
  } catch (e) {
    // This one is not broken, it is only too large.
    if (/memory|allocation|exhausted|exceed/i.test(String(e))) throw e;
    console.info(e);
    throw new Plainly(facts(raw.bytes, KINDS[raw.kind]).cut ? HALF : 'I cannot read this one. It may be damaged, or not finished downloading.');
  }
}

/** All of its pictures. */
function openAll(raw: Raw): IMagickImageCollection {
  const all = MagickImageCollection.create();
  reading(raw, () => all.read(raw.bytes, settings(raw)));
  return all;
}

/** Reads the picture that counts: the first one, or the largest icon. */
function open(raw: Raw): IMagickImage {
  let it: IMagickImage;
  if (raw.kind === 'ico') {
    const all = openAll(raw);
    it = [...all].sort((a, b) => b.width - a.width)[0]!.clone((c) => own(c));
    all.dispose();
  } else it = reading(raw, () => MagickImage.create(raw.bytes, settings(raw)));
  it.autoOrient();
  return it;
}

/** Clones only live inside of a function. This one gets out. */
const own = (it: IMagickImage): IMagickImage => MagickImage.create(it.write('MIFF', (d) => new Uint8Array(d)));

/** Ink, light and whatever else there is become red, green and blue. */
function toRgb(it: IMagickImage): void {
  if (it.colorSpace === ColorSpace.sRGB || it.colorSpace === ColorSpace.Gray) return;
  const profile = it.colorSpace === ColorSpace.CMYK && it.getColorProfile();
  if (profile) it.transformColorSpace(profile, new ColorProfile(srgb()));
  else it.colorSpace = ColorSpace.sRGB;
}

/** For formats that cannot say which red they mean. */
function toStandard(it: IMagickImage): void {
  toRgb(it);
  const profile = it.getColorProfile();
  if (!profile) return;
  it.transformColorSpace(profile, new ColorProfile(srgb()));
  it.removeProfile('icc');
}

/** Its pixels, with one byte for every colour. A picture of few colours would rather use less than that. */
function rgba<T>(it: IMagickImage, then: (data: Uint8Array) => T): T {
  it.depth = 8;
  return it.write('RGBA', then);
}

export interface Plain {
  width: number;
  height: number;
  data: Uint8Array<ArrayBuffer>;
  /** What the numbers mean, when it is not sRGB. */
  profile: Uint8Array<ArrayBuffer> | null;
}

/** The plain pixels of a picture, the right way up. */
export function pixels(raw: Raw): Plain {
  const it = open(raw);
  toRgb(it);
  // A copy, because its memory moves as soon as there is more to do.
  const profile = it.getColorProfile()?.data.slice() ?? null;
  const out = { width: it.width, height: it.height, data: rgba(it, (d) => new Uint8Array(d)), profile };
  it.dispose();
  return out;
}

/** Something a browser can show, for pictures it cannot read itself. */
export function preview(raw: Raw, most: number): { width: number; height: number; data: Uint8Array<ArrayBuffer>; mime: string } {
  const it = open(raw);
  toRgb(it);
  const { width, height } = it;
  if (Math.max(width, height) > most) it.resize(new MagickGeometry(most, most));
  const clear = it.hasAlpha;
  it.quality = clear ? 15 : 92;
  const data = it.write(clear ? 'PNG' : 'JPEG', (d) => new Uint8Array(d));
  it.dispose();
  return { width, height, data, mime: clear ? 'image/png' : 'image/jpeg' };
}

export interface Wish {
  to: KindId;
  /** Keep every pixel, if the format can. */
  exact: boolean;
  /** From 1 to 100, when it does not have to be exact. */
  quality: number;
  /** The longest side may have so many pixels. */
  most?: number;
  /** Leave out where it was taken. */
  nowhere?: boolean;
}

/** Formats that hold more than one picture. */
export const MANY: readonly KindId[] = ['gif', 'webp', 'tiff'];

/** Takes the place out of everything that is written about it. The date and the camera stay. */
function unplace(it: IMagickImage): void {
  for (const name of ['exif', 'xmp', 'iptc', '8bim']) {
    const notes = it.getProfile(name)?.data.slice();
    if (!notes) continue;
    emptyPlace(notes);
    it.removeProfile(name);
    it.setProfile(name, notes);
  }
  for (const name of it.attributeNames) if (SAYS_WHERE.test(name)) it.removeAttribute(name);
}

function dress(it: IMagickImage, { to, exact, quality, nowhere }: Wish): void {
  if (nowhere) unplace(it);
  // AVIF listens to the name of its older brother.
  const say = (name: string, value: string) => it.settings.setDefine(to === 'avif' ? 'HEIC' : FORMAT[to]!, name, value);
  it.quality = quality;
  if (to === 'jpeg' || to === 'bmp') {
    toRgb(it);
    // Neither can be see-through. What was, turns white.
    if (it.hasAlpha) {
      it.backgroundColor = new MagickColor(255, 255, 255);
      it.alpha(AlphaAction.Remove);
      it.alpha(AlphaAction.Off);
    }
  }
  if (to === 'jpeg') say('sampling-factor', quality >= 90 ? '4:4:4' : '4:2:0');
  if (to === 'png') {
    toRgb(it);
    it.quality = 45;
  }
  if (to === 'webp') {
    toRgb(it);
    say('method', exact ? '1' : '4');
    if (exact) {
      it.quality = 10;
      say('lossless', 'true');
      say('exact', 'true');
    }
  }
  if (to === 'avif') {
    toRgb(it);
    say('speed', '8');
    if (exact) {
      it.quality = 100;
      say('chroma', '444');
      // Leaves red, green and blue as they are, instead of mixing them first.
      say('cicp', '1/13/0/1');
    }
  }
  if (to === 'jxl') {
    toRgb(it);
    if (exact) it.quality = 100;
    say('effort', '3');
  }
  if (to === 'tiff') it.settings.compression = CompressionMethod.Zip;
  if (to === 'gif' || to === 'ico') toStandard(it);
}

/** Turns a picture into another format. */
export function convert(raw: Raw, wish: Wish): Uint8Array<ArrayBuffer> {
  const format = FORMAT[wish.to]!;
  const most = wish.to === 'ico' ? Math.min(256, wish.most ?? 256) : wish.most;
  const fit = (it: IMagickImage) => {
    if (most && Math.max(it.width, it.height) > most) it.resize(new MagickGeometry(most, most));
  };
  if (MANY.includes(raw.kind) && MANY.includes(wish.to)) {
    const all = openAll(raw);
    if (all.length > 1) {
      // Films only say what changes from one picture to the next.
      if (raw.kind !== 'tiff') all.coalesce();
      for (const it of all) {
        fit(it);
        dress(it, wish);
      }
      if (wish.to === 'gif') all.optimize();
      const out = all.write(format, (d) => new Uint8Array(d));
      all.dispose();
      return out;
    }
    all.dispose();
  }
  const it = open(raw);
  fit(it);
  dress(it, wish);
  const out = it.write(format, (d) => new Uint8Array(d));
  it.dispose();
  return out;
}

/** Formats that can hold every pixel exactly as it is. */
export const EXACT: readonly KindId[] = ['png', 'webp', 'avif', 'jxl', 'tiff', 'bmp'];

/**
 * Converts a picture, and then opens the new one, to see whether every pixel is still the same. In here both have 8 bits
 * for every colour. So about a picture that had more, or may have had, it says nothing. Nor about half a picture, where
 * both are missing the same.
 */
export function checked(raw: Raw, wish: Wish): { data: Uint8Array<ArrayBuffer>; same: boolean | null } {
  const data = convert(raw, wish);
  const moves = MANY.includes(raw.kind) && MANY.includes(wish.to);
  const { bits, cut } = facts(raw.bytes, KINDS[raw.kind]);
  if (!wish.exact || wish.most || !EXACT.includes(wish.to) || moves || cut || (bits ?? 99) > 8) return { data, same: null };
  const before = pixels(raw).data;
  const it = open({ bytes: data, kind: wish.to, name: '' });
  toRgb(it);
  const same = rgba(it, (now) => {
    if (now.length !== before.length) return false;
    // What is under something nobody can see does not count.
    for (let i = 0; i < now.length; i += 4) if (now[i + 3] !== before[i + 3] || (now[i + 3] && (now[i] !== before[i] || now[i + 1] !== before[i + 1] || now[i + 2] !== before[i + 2]))) return false;
    return true;
  });
  it.dispose();
  return { data, same };
}

/** Pictures that move: each of them whole, and how long it stays. */
export interface Moving {
  width: number;
  height: number;
  frames: { data: Uint8Array<ArrayBuffer>; seconds: number }[];
}
export function frames(raw: Raw): Moving {
  const all = openAll(raw);
  all.coalesce();
  const out: Moving = { width: all[0]!.width, height: all[0]!.height, frames: [] };
  for (const it of all) {
    toStandard(it);
    it.backgroundColor = new MagickColor(255, 255, 255);
    it.alpha(AlphaAction.Remove);
    // Browsers take a tenth of a second for anything they find too short.
    const ticks = it.animationDelay / (it.animationTicksPerSecond || 100);
    out.frames.push({ data: rgba(it, (d) => new Uint8Array(d)), seconds: ticks <= 0.01 ? 0.1 : ticks });
  }
  all.dispose();
  return out;
}

/** The same picture without its notes. For formats that have to be packed again. */
export function strip(raw: Raw): Uint8Array<ArrayBuffer> {
  const all = openAll(raw);
  for (const it of all) {
    const profile = it.getColorProfile()?.data.slice();
    it.strip();
    if (profile) it.setProfile('icc', profile);
    if (raw.kind === 'tiff') it.settings.compression = CompressionMethod.Zip;
  }
  const out = all.write(FORMAT[raw.kind]!, (d) => new Uint8Array(d));
  all.dispose();
  return out;
}

/** What to cut, in this order: mirror it, turn it, straighten it, and take a piece. */
export interface Cut {
  mirror: boolean;
  /** Quarters of a turn to the right. */
  turns: number;
  /** Degrees to the right, for a crooked horizon. */
  angle: number;
  /** The piece, in pixels, after all of the above. The middle of the turned picture stays where it is. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** How large it should be in the end. */
  size?: [w: number, h: number];
  /** Cuts a circle, or an oval. */
  round: boolean;
}

/** Notes that may hold a small picture of everything, before anything was cut off. */
function forget(it: IMagickImage): void {
  const exif = it.getProfile('exif')?.data.slice();
  if (exif) {
    it.removeProfile('exif');
    const rest = dropPreview(exif);
    if (rest.length) it.setProfile('exif', rest);
  }
  for (const name of ['xmp', '8bim', 'iptc', 'mpf']) if (it.hasProfile(name)) it.removeProfile(name);
}

export function cut(raw: Raw, plan: Cut, wish: Wish): Uint8Array<ArrayBuffer> {
  const it = open(raw);
  forget(it);
  if (plan.mirror) it.flop();
  if (plan.turns % 4) it.rotate((plan.turns % 4) * 90);
  it.resetPage();
  if (plan.angle) {
    const how = new DistortSettings(DistortMethod.ScaleRotateTranslate);
    how.viewport = new MagickGeometry(plan.x, plan.y, plan.w, plan.h);
    it.distort(how, [it.width / 2, it.height / 2, 1, plan.angle]);
  } else it.crop(new MagickGeometry(plan.x, plan.y, plan.w, plan.h));
  it.resetPage();
  if (plan.size && (plan.size[0] !== it.width || plan.size[1] !== it.height)) {
    const size = new MagickGeometry(...plan.size);
    size.ignoreAspectRatio = true;
    it.resize(size);
  }
  if (!plan.round) {
    dress(it, wish);
    const out = it.write(FORMAT[wish.to]!, (d) => new Uint8Array(d));
    it.dispose();
    return out;
  }
  toRgb(it);
  const { width, height } = it;
  const data = rgba(it, (d) => new Uint8Array(d));
  const [profile, exif] = ['icc', 'exif'].map((name) => it.getProfile(name)?.data.slice());
  it.dispose();
  roundOff(data, width, height);
  const how = new MagickReadSettings({ format: 'RGBA', width, height });
  how.depth = 8;
  const piece = MagickImage.create(data, how);
  if (profile) piece.setProfile('icc', profile);
  if (exif) piece.setProfile('exif', exif);
  dress(piece, wish);
  const out = piece.write(FORMAT[wish.to]!, (d) => new Uint8Array(d));
  piece.dispose();
  return out;
}

/** Makes everything outside of an oval see-through, with a soft edge one pixel wide. */
export function roundOff(rgba: Uint8Array, width: number, height: number): void {
  const [a, b] = [width / 2, height / 2];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [u, v] = [(x + 0.5 - a) / a, (y + 0.5 - b) / b];
      const r = Math.hypot(u, v);
      // How far it is to the edge, in pixels.
      const slope = r ? Math.hypot(u / a, v / b) / r : 1;
      const inside = Math.min(1, Math.max(0, (1 - r) / slope + 0.5));
      if (inside < 1) rgba[(y * width + x) * 4 + 3]! *= inside;
    }
}
