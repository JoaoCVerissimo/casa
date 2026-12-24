import { look, type Kind } from './kind';
import type { KindId } from './magick';
import { Plainly } from '../../lib/plainly';
import { magick } from './workers';

/** A picture somebody has brought along, ready to be looked at. */
export interface Opened {
  file: File;
  kind: Kind;
  /** The right way up, in real pixels. */
  width: number;
  height: number;
  /** Something every browser can show. For most pictures it is the file itself. */
  url: string;
  el: HTMLImageElement;
}

async function show(url: string): Promise<HTMLImageElement> {
  const el = new Image();
  el.decoding = 'async';
  el.src = url;
  await el.decode();
  if (!el.naturalWidth) throw new Error('empty');
  return el;
}

/** How large a drawing wants to be. Some only say what shape they have. */
async function sizeOfSvg(file: File, el: HTMLImageElement): Promise<[number, number]> {
  const root = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement;
  const plain = (v: string | null) => (v && /^[\d.]+(px)?$/.test(v.trim()) ? parseFloat(v) : 0);
  const [w, h] = [plain(root.getAttribute('width')), plain(root.getAttribute('height'))];
  if (w && h) return [w, h];
  const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  return box?.length === 4 && box[2]! > 0 && box[3]! > 0 ? [box[2]!, box[3]!] : [el.naturalWidth || 300, el.naturalHeight || 150];
}

/** Opens a picture. `wait` hears about it when that is going to take a while. */
export async function open(file: File, wait?: (why: string) => void): Promise<Opened> {
  const kind = await look(file);
  if (kind.sort !== 'picture') throw new Plainly(`${file.name} is ${kind.id === 'file' ? 'not a picture I know' : `not a picture, it is ${/^[aeiou]|^(MP|M4|HEIC)/i.test(kind.name) ? 'an' : 'a'} ${kind.name}`}.`);
  // The browser goes by what it gets told, and names are often wrong.
  const url = URL.createObjectURL(file.type === kind.mime ? file : file.slice(0, file.size, kind.mime));
  try {
    const el = await show(url);
    const [width, height] = kind.id === 'svg' ? await sizeOfSvg(file, el) : [el.naturalWidth, el.naturalHeight];
    return { file, kind, width, height, url, el };
  } catch {
    URL.revokeObjectURL(url);
  }
  if (kind.id === 'svg') throw new Plainly(`${file.name} is a drawing with a mistake in it. Your browser cannot show it.`);
  wait?.(`Your browser cannot read ${kind.name} by itself. Getting what I need for it (5 MB, only once).`);
  try {
    const it = await magick.do('preview', [await raw(file, kind), 2400]);
    const other = URL.createObjectURL(new Blob([it.data], { type: it.mime }));
    return { file, kind, width: it.width, height: it.height, url: other, el: await show(other) };
  } catch (e) {
    if (e instanceof Plainly) throw e;
    console.error(e);
    throw new Plainly(`I could not open ${file.name}. It may be damaged, or not finished downloading.`);
  }
}

export const raw = async (file: File, kind: Kind) => ({ bytes: new Uint8Array(await file.arrayBuffer()), kind: kind.id as KindId, name: file.name });

export const close = (it: Opened): void => URL.revokeObjectURL(it.url);

/** Draws a picture on a canvas, as large as asked for. */
export function draw(el: CanvasImageSource, width: number, height: number, paper?: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const g = canvas.getContext('2d')!;
  if (paper) {
    g.fillStyle = paper;
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  g.imageSmoothingQuality = 'high';
  g.drawImage(el, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export const blobOf = (canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> =>
  new Promise((done, failed) => canvas.toBlob((b) => (b ? done(b) : failed(new Plainly('The picture is too large for this browser.'))), mime, quality));

/** What to accept in a window for choosing files. The endings are for formats the computer has no name for. */
export const PICTURES = 'image/*,.heic,.heif,.avif,.jxl,.jp2,.tif,.tiff,.psd,.exr,.hdr,.qoi,.tga,.xcf,.dng,.cr2,.cr3,.nef,.arw,.raf,.orf,.rw2,.pef,.srw';
