/**
 * The notes: what they are called, how high they are, where they are on a staff, and which key of a keyboard plays them.
 * A key is a number, the way MIDI counts them: 60 is the C in the middle, and a piano goes from 21 to 108.
 */

export const LOW = 21;
export const HIGH = 108;
export const MIDDLE = 60;

/** A note the way it is written. C sharp and D flat are the same key, but not the same note. */
export interface Pitch {
  /** C is 0, and B is 6. */
  step: number;
  /** −1 for a flat, 1 for a sharp. */
  shift: -1 | 0 | 1;
  /** The middle C begins the fourth one. */
  octave: number;
}

const LETTERS = 'CDEFGAB';
const ABOVE = [0, 2, 4, 5, 7, 9, 11] as const;
/** What they are called where people sing them. */
const SUNG = ['dó', 'ré', 'mi', 'fá', 'sol', 'lá', 'si'] as const;
export type Names = 'letters' | 'sung';

/** Reads `F#4`. */
export function pitch(text: string): Pitch {
  const found = /^([A-G])([#b]?)([0-8])$/.exec(text);
  if (!found) throw new Error(`“${text}” is not a note`);
  return { step: LETTERS.indexOf(found[1]!), shift: found[2] === '#' ? 1 : found[2] === 'b' ? -1 : 0, octave: Number(found[3]) };
}
export const keyOf = ({ step, shift, octave }: Pitch): number => 12 * (octave + 1) + ABOVE[step]! + shift;
/** How many steps of a staff it is above the lowest C there is. */
export const rung = ({ step, octave }: Pitch): number => octave * 7 + step;

export const black = (key: number): boolean => [1, 3, 6, 8, 10].includes(key % 12);
/** In hertz. The A above the middle C has 440. */
export const hertz = (key: number): number => 440 * 2 ** ((key - 69) / 12);

/** How somebody would write a key down who does not know what it is for. In a piece with flats, the black ones are flats. */
export function written(key: number, flats = false): Pitch {
  const octave = Math.floor(key / 12) - 1;
  const at = ABOVE.indexOf((key % 12) as 0);
  if (at >= 0) return { step: at, shift: 0, octave };
  return flats ? { step: ABOVE.indexOf(((key % 12) + 1) as 0), shift: -1, octave } : { step: ABOVE.indexOf(((key % 12) - 1) as 0), shift: 1, octave };
}

/** What is written on a key, and next to a note: `F♯`, or `fá♯`. */
export const short = ({ step, shift }: Pitch, names: Names = 'letters'): string => `${names === 'sung' ? SUNG[step] : LETTERS[step]}${['♭', '', '♯'][shift + 1]}`;
/** The same for whoever has it read to them: “F sharp”. */
export const said = ({ step, shift }: Pitch, names: Names = 'letters'): string => `${names === 'sung' ? SUNG[step] : LETTERS[step]}${['\u00a0flat', '', '\u00a0sharp'][shift + 1]}`;

/** How many white keys there are below it, counted from the lowest A. A black one counts as the white one to its left. */
export const whites = (key: number): number => {
  const white = black(key) ? key - 1 : key;
  return Math.floor(white / 12) * 7 + ABOVE.indexOf((white % 12) as 0) - (Math.floor(LOW / 12) * 7 + 5);
};
/** The white key with so many white ones below it. */
export const white = (many: number): number => {
  const all = many + 5;
  return 12 * (Math.floor(all / 7) + Math.floor(LOW / 12)) + ABOVE[((all % 7) + 7) % 7]!;
};

/**
 * Where the black keys are, in widths of a white one from the gap they lie over. They are not in the middle of it: the two
 * and the three stand a bit further apart, so that there is room for fingers between them.
 */
const ASIDE: Record<number, number> = { 1: -0.1, 3: 0.1, 6: -0.14, 8: 0, 10: 0.14 };
export const BLACK = { wide: 0.58, long: 0.63 } as const;
/** The left edge of a key and how wide it is, in white keys from the lowest A. */
export const placeOf = (key: number): { from: number; wide: number } => (black(key) ? { from: whites(key) + 1 + ASIDE[key % 12]! - BLACK.wide / 2, wide: BLACK.wide } : { from: whites(key), wide: 1 });

/** Which key is at a place: `across` in white keys from the lowest A, and `down` from 0 at the back to 1 at the front. */
export function keyAt(across: number, down: number): number | null {
  const many = Math.floor(across);
  if (down <= BLACK.long) {
    for (const key of [white(many) - 1, white(many) + 1]) {
      if (!black(key) || key < LOW || key > HIGH) continue;
      const { from, wide } = placeOf(key);
      if (across >= from && across < from + wide) return key;
    }
  }
  const key = white(many);
  return key >= LOW && key <= HIGH ? key : null;
}

/**
 * A computer has two rows of keys that look a bit like a piano, if one counts the row above each of them as the black
 * ones. What counts is where a key is, and not what is printed on it: that is another one in every country.
 * There is no slash in here, because that is how people look for something in this house.
 */
const LOWER = { KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14 } as const;
const UPPER = { KeyQ: 0, Digit2: 1, KeyW: 2, Digit3: 3, KeyE: 4, KeyR: 5, Digit5: 6, KeyT: 7, Digit6: 8, KeyY: 9, Digit7: 10, KeyU: 11, KeyI: 12, Digit9: 13, KeyO: 14, Digit0: 15, KeyP: 16, BracketLeft: 17, Equal: 18, BracketRight: 19 } as const;
export const ROWS = { lower: LOWER, upper: UPPER } as const;
/** What is printed on them, as long as nobody knows better. */
export const PRINTED: Record<string, string> = { Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']', Equal: '=' };
export const printed = (code: string): string => PRINTED[code] ?? code.replace(/^(Key|Digit)/, '');

/** The C each of the two rows begins with. */
export interface Rows {
  lower: number;
  upper: number;
}
export const USUAL: Rows = { lower: 48, upper: 60 };
/** What a key of the computer plays. */
export function typed(code: string, { lower, upper }: Rows): number | null {
  const key = code in LOWER ? lower + LOWER[code as keyof typeof LOWER] : code in UPPER ? upper + UPPER[code as keyof typeof UPPER] : null;
  return key !== null && key >= LOW && key <= HIGH ? key : null;
}
/** Moves one row so that as much as possible of what a hand has to play is under it. If it all fits in the usual place, it stays there. */
export function rowFor(keys: readonly number[], row: keyof Rows): number {
  const reach = Math.max(...Object.values(ROWS[row]));
  const fits = (c: number) => keys.filter((key) => key >= c && key <= c + reach).length;
  return [0, -12, 12, -24, 24].map((by) => USUAL[row] + by).reduce((best, c) => (fits(c) > fits(best) ? c : best));
}

/** From which white key to which a keyboard goes, so that it has all of `keys` and is at least `least` white ones wide. */
export function rangeOf(keys: readonly number[], least: number): [from: number, to: number] {
  let [from, to] = keys.length ? [whites(Math.min(...keys)), whites(Math.max(...keys)) + (black(Math.max(...keys)) ? 1 : 0)] : [whites(MIDDLE), whites(MIDDLE) + 7];
  // The black key on the right of the last one would be cut in half.
  const last = whites(HIGH);
  for (let turn = 0; to - from + 1 < Math.min(least, last + 1); turn++) {
    if ((turn % 2 && from > 0) || to >= last) from--;
    else to++;
  }
  return [white(from), white(to)];
}
