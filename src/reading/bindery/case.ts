import { LOOK } from '../text/blocks.ts';
import type { Text } from '../text/chapters.ts';
import { type Glyph, Type } from './type.ts';

/**
 * Every letter a book needs, from whichever font has it. The fonts come in pieces, one for each alphabet, and only
 * the pieces that a book has letters of are sent for. A letter that is in none of them gets drawn by the browser.
 */

export type Face = 'plain' | 'italic' | 'bold' | 'both' | 'code';
const ENDS: Record<Face, string> = { plain: '400-normal', italic: '400-italic', bold: '700-normal', both: '700-italic', code: '400-normal' };
export const faceOf = (look = 0): Face => (look & LOOK.code ? 'code' : look & LOOK.bold ? (look & LOOK.italic ? 'both' : 'bold') : look & LOOK.italic ? 'italic' : 'plain');

/** Which letters are in which piece, the way whoever cut them up has written it down. */
const ALPHABETS: [name: string, letters: RegExp][] = [
  ['latin', /[\0-\xff\u0131\u0152\u0153\u02bb\u02bc\u02c6\u02da\u02dc\u2000-\u206f\u20ac\u2122\u2191\u2193\u2212\u2215]/],
  ['latin-ext', /[\u0100-\u02ba\u02bd-\u02ff\u1d00-\u1dbf\u1e00-\u1e9f\u1ef2-\u1eff\u20a0-\u20c0\u2113\u2c60-\u2c7f\ua720-\ua7ff]/],
  ['greek', /[\u0370-\u03ff]/],
  ['greek-ext', /[\u1f00-\u1fff]/],
  ['cyrillic', /[\u0400-\u045f\u0490\u0491\u04b0\u04b1\u2116]/],
  ['cyrillic-ext', /[\u0460-\u052f\u1c80-\u1c8a\u20b4\u2de0-\u2dff\ua640-\ua69f]/],
  ['vietnamese', /[\u0300-\u0309\u0323\u0329\u1ea0-\u1ef9]/],
];

/** What the browser has drawn. Sizes are in thousandths of the size of the letters, counted from where they stand. */
export interface Drawing {
  wide: number;
  left: number;
  bottom: number;
  right: number;
  top: number;
  /** Its size in pixels, and eight of them in each byte, row by row. Ink is 1. */
  w: number;
  h: number;
  ink: Uint8Array;
  /** Red, green, blue and how much of it there is, for the ones that come in colours. */
  colours?: Uint8ClampedArray;
}
export type Draws = (text: string, face: Face) => Drawing | null;

/** One font, or as many drawn letters as fit in something like one. */
export interface Font {
  name: string;
  type?: Type;
  drawn?: Drawing[];
  /** What is needed of it, and what it says. */
  used: Map<number, string>;
}
/** Some letters from the same font. */
export interface Piece {
  font: Font;
  glyphs: readonly Glyph[];
  /** In thousandths of their size. */
  wide: number;
}
export interface Setting {
  pieces: readonly Piece[];
  wide: number;
}

/** What nobody sees. And some letters that look like another one. */
const UNSEEN = /[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\0-\x1f\x7f-\x9f]/g;
const LIKE: Record<string, string> = { '\u2010': '-', '\u2011': '-', '\u2043': '-', '\u2015': '—', '\u2024': '.', '\u2027': '·', '\u22c5': '·', '\u2219': '·', '\u25cf': '•', '\u02b9': '′', '\u2003': ' ', '\u2002': ' ' };
/** Written from right to left. */
export const LEFTWARD = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
/** A font of drawings has room for this many. */
const MOST = 255;

/** Gets a file with letters, by its name. */
export type Gets = (file: string) => Promise<Uint8Array>;

export class Case {
  private fonts = new Map<string, Font>();
  private boxes: Font[] = [];
  private known = new Map<string, Setting>();

  private constructor(private draws: Draws) {}

  /** Gets everything that is needed for these words. */
  static async of(wanted: ReadonlyMap<Face, ReadonlySet<string>>, gets: Gets, draws: Draws): Promise<Case> {
    const it = new Case(draws);
    const files = new Set<string>();
    for (const [face, letters] of wanted) {
      for (const [name, has] of ALPHABETS) {
        if (![...letters].some((c) => has.test(c))) continue;
        files.add(`eb-garamond-${name}-${ENDS[face]}`);
        if (face === 'code' && name.startsWith('latin')) files.add(`courier-prime-${name}-${ENDS.code}`);
      }
    }
    await Promise.all([...files].map(async (file) => it.fonts.set(file, { name: file, type: new Type(await gets(file)), used: new Map() })));
    return it;
  }

  /** Whoever has this letter. If it is the one that had the letter before, that is the best: accents fit their letters. */
  private whose(letter: string, face: Face, before?: Font): Font | undefined {
    if (before?.type?.has(letter)) return before;
    for (const family of face === 'code' ? ['courier-prime', 'eb-garamond'] : ['eb-garamond']) {
      for (const [name, has] of ALPHABETS) {
        const font = has.test(letter) ? this.fonts.get(`${family}-${name}-${ENDS[face]}`) : undefined;
        if (font?.type!.has(letter)) return font;
      }
    }
    return undefined;
  }

  /** How high and how deep the letters go, in thousandths of their size. */
  reach(face: Face): { up: number; down: number } {
    const type = this.fonts.get(`eb-garamond-latin-${ENDS[face]}`)?.type;
    return { up: type?.up ?? 1000, down: type?.down ?? -300 };
  }

  /** Puts the letters of one word next to each other. */
  set(word: string, face: Face): Setting {
    const key = `${face} ${word}`;
    const had = this.known.get(key);
    if (had) return had;
    const text = word.replace(UNSEEN, '').normalize('NFC').replace(/./gsu, (c) => LIKE[c] ?? c);
    const pieces: Piece[] = [];
    let some = '';
    let font: Font | undefined;
    const done = () => {
      if (some && font) pieces.push(this.piece(font, font.type!.set(some)));
      some = '';
    };
    const lost = (it: string) => {
      done();
      font = undefined;
      const drawn = this.drawn(it, face);
      if (drawn) pieces.push(drawn);
    };
    // Letters that are written from right to left hold on to each other, so only all of them together can be drawn.
    if (LEFTWARD.test(text)) lost(text);
    else
      for (const it of graphemes(text)) {
        const whose = [...it].map((c) => this.whose(c, face, font));
        if (whose.some((f) => !f)) {
          lost(it);
          continue;
        }
        [...it].forEach((c, i) => {
          if (whose[i] !== font) done();
          font = whose[i];
          some += c;
        });
      }
    done();
    const out = { pieces, wide: pieces.reduce((sum, p) => sum + p.wide, 0) };
    this.known.set(key, out);
    return out;
  }

  private piece(font: Font, glyphs: readonly Glyph[]): Piece {
    for (const g of glyphs) if (!font.used.has(g.id)) font.used.set(g.id, g.text);
    return { font, glyphs, wide: glyphs.reduce((sum, g) => sum + g.wide, 0) };
  }

  private drawn(text: string, face: Face): Piece | null {
    const it = this.draws(text, face);
    if (!it) return null;
    let box = this.boxes.at(-1);
    if (!box || box.drawn!.length >= MOST) this.boxes.push((box = { name: `drawn-${this.boxes.length + 1}`, drawn: [], used: new Map() }));
    return this.piece(box, [{ id: box.drawn!.push(it), wide: it.wide, text }]);
  }

  /** Every font that is needed in the end. */
  all(): Font[] {
    return [...this.fonts.values(), ...this.boxes].filter((f) => f.used.size);
  }
}

const cutter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
/** What people call a letter, even if a computer needs several numbers for it. */
const graphemes = (text: string): string[] => (/^[\x20-\u02ff\u0370-\u052f\u1e00-\u206f]*$/.test(text) || !cutter ? [...text] : [...cutter.segment(text)].map((s) => s.segment));

/** Which letters a book has, by how they look. What the pages need beyond that has to be in `more`. */
export function lettersIn({ chapters }: Pick<Text, 'chapters'>, more: Partial<Record<Face, string>>): Map<Face, Set<string>> {
  const out = new Map<Face, Set<string>>();
  const add = (face: Face, text: string) => {
    const all = out.get(face) ?? new Set();
    out.set(face, all);
    for (const c of text) all.add(c);
  };
  for (const [face, text] of Object.entries(more)) add(face as Face, text);
  for (const c of chapters)
    for (const { kind, runs, mark } of c.blocks) {
      for (const { text, look = 0 } of runs) add(kind === 'pre' ? 'code' : faceOf(look), (look & LOOK.small ? text + text.toUpperCase() : text).normalize('NFC'));
      if (mark) add('plain', mark);
    }
  return out;
}
