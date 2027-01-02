import { riff } from './clean';
import { HALF, type Facts } from './facts';
import type { Kind } from './kind';
import { plain } from '../../lib/numbers';

/** What gets lost when a picture turns into another format. In plain words, and before it happens. */

export type PictureGoal = 'jpeg' | 'png' | 'webp' | 'avif' | 'jxl' | 'tiff' | 'gif' | 'bmp' | 'ico' | 'mp4' | 'webm';
export interface Wanted {
  to: PictureGoal;
  /** Every pixel, if the format can. */
  exact: boolean;
  /** The longest side may have so many pixels. */
  most?: number;
  /** Only one picture comes out, whatever the format has room for. */
  still?: boolean;
  /** It says where it was taken, and nobody else should know. */
  nowhere?: boolean;
}

/** These can keep every pixel exactly as it is. */
export const EXACT_NAMES: readonly string[] = ['png', 'webp', 'avif', 'jxl', 'tiff', 'bmp'];
/** These have room for more than one picture. */
const MOVES: readonly string[] = ['gif', 'webp', 'tiff'];
/** These have room for what a camera writes about a photo. */
export const NOTES: readonly string[] = ['jpeg', 'png', 'webp', 'avif', 'jxl'];
const FILMS: readonly string[] = ['mp4', 'webm'];

export const NOWHERE = 'Where it was taken stays behind.';
/** I have looked again, and it was not true. */
export const STILL = 'I could not take out where this was taken, so I have not saved it.';

/** The longest side it is going to have. */
export const longest = ({ width, height }: Pick<Facts, 'width' | 'height'>, { to, most }: Wanted, drawing = false): number => {
  const now = Math.max(width ?? 0, height ?? 0);
  // A drawing has no pixels yet, so it can have as many as anybody likes.
  return Math.min(drawing ? Infinity : now || Infinity, most ?? (drawing ? now : Infinity), to === 'ico' ? 256 : Infinity);
};

/** Whether anything would come out at all. */
export function impossible(it: Facts, want: Wanted): string | null {
  if (want.to === 'webp' && longest(it, want) > 16383) return 'A WebP is never longer than 16,383 pixels. This picture is.';
  return null;
}

/** Everything that is not going to be the same afterwards. Empty when nothing changes. */
export function lost(from: Kind, it: Facts, noted: boolean, want: Wanted): string[] {
  const { to, exact } = want;
  const out: string[] = [];
  const now = Math.max(it.width ?? 0, it.height ?? 0);
  const then = longest(it, want, from.id === 'svg');
  const film = FILMS.includes(to);

  if (it.cut) out.push(HALF);
  if (from.id === 'svg') out.push(`Its lines turn into pixels, ${plain(then)} on the longest side. Enlarged after that, they get blurred.`);
  if (from.id === 'raw') out.push('What the camera saw gets developed into a picture. Keep the original if you want to work on it.');
  if (from.id === 'psd' || from.id === 'xcf') out.push('Its layers turn into one picture.');

  if (film) out.push('It gets saved again as a film, which nobody will see.');
  else if (to === 'gif') {
    if (from.id !== 'gif') out.push('A GIF has 256 colours, and no more.');
  } else if (to === 'jpeg') out.push(exact ? 'A JPEG always changes the pixels a little. This much nobody will see.' : 'The pixels change a little, and the file gets much smaller.');
  else if (!exact && (to === 'webp' || to === 'avif' || to === 'jxl')) out.push('The pixels change a little, and the file gets much smaller.');

  if (from.id !== 'svg' && now && then < now) out.push(to === 'ico' && !(want.most && want.most <= 256) ? 'An icon is 256 pixels long at most, so it shrinks.' : `It shrinks to ${plain(then)} pixels on its longest side.`);
  if (it.clear && (to === 'jpeg' || to === 'bmp' || film)) out.push('What is see-through turns white.');
  if (it.clear && to === 'gif' && from.id !== 'gif') out.push('What is half see-through will be all or nothing.');
  if (from.id === 'exr' || from.id === 'hdr') out.push('Everything brighter than white turns white.');
  else if ((it.bits ?? 8) > 8 && from.id !== 'raw') out.push(`${it.bits} bits for every colour become 8. That only matters if you want to edit it.`);
  if (it.frames > 1 && !film && (want.still || !(MOVES.includes(from.id) && MOVES.includes(to)))) out.push(from.id === 'ico' ? 'Only the largest of its sizes stays.' : `Only the first of its ${plain(it.frames)} pictures stays.`);
  if (noted && !NOTES.includes(to)) out.push('What the camera has written about it stays behind.');
  else if (want.nowhere) out.push(NOWHERE);
  return out;
}

/** Whether somebody, mostly a camera, has written something into it. */
export function noted(b: Uint8Array, kind: Kind): boolean {
  if (kind.id === 'webp') return riff(b).list.some((c) => c.name === 'EXIF');
  if (kind.id === 'raw') return true;
  if (!['jpeg', 'png', 'heic', 'avif', 'jxl', 'tiff', 'psd'].includes(kind.id)) return false;
  // It stands near the beginning, under one of two names.
  const end = Math.min(b.length - 4, 400_000);
  for (let i = 0; i < end; i++) if ((b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66) || (b[i] === 0x65 && b[i + 1] === 0x58 && b[i + 2] === 0x49 && b[i + 3] === 0x66)) return true;
  return false;
}
