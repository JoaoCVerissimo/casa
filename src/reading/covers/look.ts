import { dice } from '../../lib/dice';
import type { Book } from '../books';
import type { Card } from '../own/store';

/** What a book looks like from the outside. */
export interface Look {
  id: string;
  title: string;
  /** For its back, if there is no room for all of that. */
  short: string;
  author: string;
  cloth: string;
  foil: string;
  /** A few lines in a square of 100 by 100. */
  stamp: string;
  /** Which of the frames it has. */
  frame: number;
  /** How large it is, in metres. */
  wide: number;
  high: number;
  thick: number;
  /** Nobody has brought it yet, so there is only a card for it. */
  waiting: boolean;
}

/** What the bookbinder has for books that come without a cover: cloth, and foil that goes with it. */
const CLOTHS = [
  ['#6e2f2a', '#dfb866'], ['#2f4450', '#d8b56c'], ['#3c4a30', '#dcc07a'], ['#574026', '#e6c67c'], ['#4a2c3a', '#d9b27a'],
  ['#28403f', '#d2ab62'], ['#7c5430', '#f0d596'], ['#343a4f', '#cfb583'], ['#5d3b22', '#deb970'], ['#40353a', '#d6b88a'],
] as const;
/** And what can be stamped onto it. */
const STAMPS = [
  // A feather, a key, a lamp, a leaf, the sun, an anchor, a moon with a star, and a sailing boat.
  'M24 84C30 62 44 34 78 14C80 38 66 62 38 70M24 84L62 34M44 62L64 58M52 50L70 44M34 72L44 40',
  'M36 22A16 16 0 1 1 35.9 22M48 50L80 82M70 72L78 64M62 64L69 57M36 32A6 6 0 1 1 35.9 32',
  'M38 84H62M50 84V70M30 70H70C70 56 62 52 60 44H40C38 52 30 56 30 70ZM50 40C40 32 48 24 50 12C54 24 60 30 50 40Z',
  'M50 90V40M50 58C34 58 24 46 24 30C42 32 50 42 50 58M50 48C50 30 58 18 76 14C78 34 68 46 50 48M50 72C62 72 70 64 72 54C60 54 52 62 50 72',
  'M50 34A16 16 0 1 1 49.9 34M50 24V10M50 76V90M24 50H10M76 50H90M32 32L22 22M68 32L78 22M32 68L22 78M68 68L78 78',
  'M50 26V86M50 26A8 8 0 1 0 49.9 26M34 38H66M20 60C22 78 36 86 50 86C64 86 78 78 80 60M20 60L14 70M20 60L30 66M80 60L86 70M80 60L70 66',
  'M60 16A36 36 0 1 0 84 62A30 30 0 1 1 60 16M78 22L81 31L90 32L83 38L85 47L78 42L70 47L73 38L66 32L75 31Z',
  'M18 68H84C80 80 72 86 62 86H38C28 86 22 80 18 68ZM48 62V12M48 16C66 24 76 40 78 60H48M42 24C34 36 28 48 26 60H42Z',
] as const;

/** A number that is always the same for the same words. */
function seedOf(text: string): number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
  return seed >>> 0;
}

/** How thick so many letters are. Nobody would carry the whole truth: the longest one is twenty times as long as the shortest. */
const thickOf = (letters: number) => 0.012 + 0.032 * Math.min(1, Math.sqrt(letters / 1_600_000));

function sized(id: string, letters: number): Pick<Look, 'frame' | 'wide' | 'high' | 'thick'> {
  const random = dice(seedOf(id));
  const high = 0.212 + random() * 0.036;
  return { frame: Math.floor(random() * 4), wide: high * (0.655 + random() * 0.03), high, thick: thickOf(letters) };
}

export const lookOfBook = ({ id, title, short, author, cloth, foil, stamp, letters, bring }: Book): Look =>
  ({ id, title, short: short ?? title, author, cloth, foil, stamp, waiting: !!bring, ...sized(id, letters ?? 700_000) });

/** Whatever somebody brings along gets a cover as well. The same title always gets the same one. */
export function lookOfCard({ id, title, author, letters }: Card): Look {
  const random = dice(seedOf(title + author));
  const [cloth, foil] = CLOTHS[Math.floor(random() * CLOTHS.length)]!;
  return { id, title, short: title, author, cloth, foil, stamp: STAMPS[Math.floor(random() * STAMPS.length)]!, waiting: false, ...sized(id, letters) };
}
