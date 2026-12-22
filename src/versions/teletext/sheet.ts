import { dots, glyph, has, HIGH, WIDE } from './rom';

export const COLS = 40;
export const ROWS = 25;
/** The size of a drawn page, in dots. */
export const WIDTH = COLS * WIDE;
export const HEIGHT = ROWS * HIGH;

/** Teletext has eight colours, in this order: every mix of red, green and blue, on or off. */
export const BLACK = 0;
export const RED = 1;
export const GREEN = 2;
export const YELLOW = 3;
export const BLUE = 4;
export const MAGENTA = 5;
export const CYAN = 6;
export const WHITE = 7;

const PHOSPHOR = [
  [0, 0, 0],
  [255, 52, 48],
  [38, 232, 86],
  [255, 232, 46],
  [38, 62, 236],
  [255, 66, 214],
  [48, 230, 246],
  [246, 246, 255],
] as const;

/** A page number, or a full address. */
export type Target = number | string;

export interface Cell {
  ch: string;
  /** Six blocks, two by three, one bit each. -1 when the cell holds a character instead. */
  blocks: number;
  fg: number;
  bg: number;
  /** Double height: 1 is the upper half, 2 the lower. */
  tall: 0 | 1 | 2;
  flash: boolean;
  /** Hidden until Reveal is pressed. */
  secret: boolean;
  /** Keeps its background when the picture shows through. */
  boxed: boolean;
  go: Target | null;
}

const blank = (): Cell => ({ ch: ' ', blocks: -1, fg: WHITE, bg: BLACK, tall: 0, flash: false, secret: false, boxed: false, go: null });

export interface Style {
  bg?: number;
  tall?: boolean;
  flash?: boolean;
  secret?: boolean;
  boxed?: boolean;
  go?: Target;
}

/** The same words as plain HTML would say them, for screen readers and for reading without JavaScript. */
export interface Said {
  tag: 'h2' | 'p' | 'li';
  text: string;
  go?: Target;
  secret?: boolean;
}

/** Teletext never had curly quotes. */
const plain = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** One screen of forty columns by twenty-five rows, and the few ways there are of drawing on it. */
export class Sheet {
  readonly cells: Cell[] = Array.from({ length: COLS * ROWS }, blank);
  readonly said: Said[] = [];
  /** Text that did not fit. The tests insist this stays empty. */
  readonly lost: string[] = [];

  at(row: number, col: number): Cell | undefined {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS ? this.cells[row * COLS + col] : undefined;
  }

  /** Writes a line of text and returns the column after it. */
  put(row: number, col: number, text: string, fg = WHITE, style: Style = {}): number {
    for (const ch of plain(text)) {
      for (const half of style.tall ? [1, 2] : [0]) {
        const cell = this.at(half === 2 ? row + 1 : row, col);
        if (!cell || !has(ch)) {
          if (ch !== ' ') this.lost.push(ch);
          continue;
        }
        cell.ch = ch;
        cell.blocks = -1;
        cell.fg = fg;
        if (style.bg !== undefined) cell.bg = style.bg;
        cell.tall = half as 0 | 1 | 2;
        cell.flash = !!style.flash;
        cell.secret = !!style.secret;
        cell.boxed = !!style.boxed;
        cell.go = style.go ?? null;
      }
      col++;
    }
    return col;
  }

  /** Right-aligned, ending just before `col`. */
  right(row: number, col: number, text: string, fg = WHITE, style: Style = {}): void {
    this.put(row, col - [...text].length, text, fg, style);
  }

  middle(row: number, text: string, fg = WHITE, style: Style = {}): void {
    this.put(row, (COLS - [...text].length) >> 1, text, fg, style);
  }

  /** Wraps text into a column and returns the next free row. */
  flow(row: number, text: string, fg = WHITE, { left = 1, width = 38, ...style }: Style & { left?: number; width?: number } = {}): number {
    let line = '';
    const flush = () => {
      if (row >= ROWS - 1) this.lost.push(line);
      else this.put(row, left, line, fg, style);
      row += style.tall ? 2 : 1;
      line = '';
    };
    for (const word of plain(text).split(' ')) {
      if (line && line.length + 1 + word.length > width) flush();
      line += line ? ` ${word}` : word;
    }
    flush();
    return row;
  }

  /** Paints the background of a block of cells. */
  fill(row: number, col: number, wide: number, high: number, bg: number): void {
    for (let r = row; r < row + high; r++) for (let c = col; c < col + wide; c++) this.at(r, c)!.bg = bg;
  }

  /** Lights one block. The screen is 80 blocks wide and 75 high, but only one colour fits in a cell. */
  block(x: number, y: number, fg: number): void {
    const cell = this.at(Math.floor(y / 3), x >> 1);
    if (!cell || x < 0) return;
    if (cell.blocks < 0) cell.blocks = 0;
    cell.blocks |= 1 << ((y % 3) * 2 + (x & 1));
    cell.fg = fg;
  }

  /** Big letters built from blocks, each as wide as it needs to be. Returns where the next one would go. */
  sign(x: number, y: number, text: string, fg: number, size = 1): number {
    for (const ch of text) {
      if (ch === ' ') {
        x += 3 * size;
        continue;
      }
      const rows = dots(ch);
      const used = [0, 1, 2, 3, 4].filter((c) => rows.some((r) => r[c] === '#'));
      const from = used[0]!;
      rows.forEach((r, dy) =>
        used.forEach((c) => {
          if (r[c] !== '#') return;
          for (let i = 0; i < size * size; i++) {
            this.block(x + (c - from) * size + (i % size), y + dy * size + Math.floor(i / size), fg);
          }
        }),
      );
      x += (used[used.length - 1]! - from + 2) * size;
    }
    return x;
  }

  /** How many blocks a sign would take up. */
  static width(text: string, size = 1): number {
    return new Sheet().sign(0, 0, text, WHITE, size) - size;
  }

  say(tag: Said['tag'], text: string, go?: Target, secret = false): void {
    this.said.push({ tag, text, ...(go !== undefined && { go }), secret });
  }
}

export interface Look {
  /** Is the flashing text showing right now? */
  lit: boolean;
  revealed: boolean;
  /** What shows through instead of black, if anything. */
  picture: Uint8ClampedArray | null;
  /** How bright that picture is, from 0 to 1. Text over it needs it dimmer. */
  level: number;
  /** The target under the pointer, drawn back to front. */
  over: Target | null;
}

/** Turns cells into dots. */
export function develop(cells: Cell[], look: Look, into: ImageData): void {
  const out = into.data;
  cells.forEach((cell, i) => {
    const left = (i % COLS) * WIDE;
    const top = Math.floor(i / COLS) * HIGH;
    const shown = !(cell.secret && !look.revealed) && !(cell.flash && !look.lit);
    const letter = cell.blocks < 0 && shown && cell.ch !== ' ' ? glyph(cell.ch) : null;
    const turned = look.over !== null && cell.go === look.over;
    const fg = PHOSPHOR[turned && cell.bg !== BLACK ? cell.bg : turned ? BLACK : cell.fg]!;
    const bg = PHOSPHOR[turned ? cell.fg : cell.bg]!;
    const clear = look.picture !== null && !cell.boxed && !turned && cell.bg === BLACK;
    for (let y = 0; y < HIGH; y++) {
      const from = cell.tall ? (cell.tall === 1 ? y >> 1 : 10 + (y >> 1)) : y;
      const band = y < 7 ? 0 : y < 13 ? 1 : 2;
      let at = ((top + y) * WIDTH + left) * 4;
      for (let x = 0; x < WIDE; x++, at += 4) {
        const on = letter
          ? letter[from * WIDE + x] === 1
          : cell.blocks > 0 && shown && (cell.blocks >> (band * 2 + (x < 6 ? 0 : 1))) & 1;
        const ink = on ? fg : clear ? null : bg;
        out[at] = ink ? ink[0] : look.picture![at]! * look.level;
        out[at + 1] = ink ? ink[1] : look.picture![at + 1]! * look.level;
        out[at + 2] = ink ? ink[2] : look.picture![at + 2]! * look.level;
        out[at + 3] = 255;
      }
    }
  });
}
