import type { Quote } from './market/live';
import { bare, letters as lettersOf, type Named } from './market/names';

/**
 * What is on the board, and how it gets there. Behind every letter there is a drum of flaps, which can only turn
 * one way. To get from B to A it has to go past everything else, and that is the whole charm of it.
 */

/** What is on the drums, in the order in which it comes by: the ones for words, and the ones for prices. */
export const WORDS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.&/-';
export const PRICES = ' 0123456789.,+−%-';
/** Everything that has to be printed. */
export const GLYPHS = [...new Set(WORDS + PRICES)].join('');

/** One line of the board. */
export interface Line {
  text: string;
  /** Whether it went up or down in a day. */
  way: -1 | 0 | 1;
}

/** How many letters there are for the short name, the long one, the price, and what it did in a day. */
export const WIDE = [5, 11, 8, 6] as const;

const PAIRS = new Set(['OANDA', 'FX', 'FX_IDC', 'BITSTAMP', 'COINBASE', 'BINANCE']);
const SHORT: Record<string, string> = { WTICOUSD: 'WTI', NATGASUSD: 'GAS' };
/** What something is called on an exchange, if there is room for that. If not, its name has to do. */
export function code(symbol: string): string {
  const it = lettersOf(symbol).toUpperCase();
  const pair = PAIRS.has(symbol.split(':')[0]!);
  const short = SHORT[it] ?? (pair ? (it.length === 6 && it.startsWith('USD') ? it.slice(3) : it.replace(/USDT?$/, '')) : it);
  return short.length > WIDE[0] ? '' : short;
}

/** Words that funds begin with. They say who made them, and not what is in there. */
const MAKERS = /^(SPDR|ISHARES|INVESCO|VANECK|VANGUARD|CORE|MSCI|THE) /;
/** A name, as much of it as there is room for. */
export function brief(name: string, code = '', room: number = WIDE[1]): string {
  const [first = '', second = ''] = bare(name).toUpperCase().replace(/[’']/g, '').replace(/ IN (DOLLARS|EUROS|YEN|REAIS)$/, '').split(', ');
  let it = first;
  while (it.length > room && MAKERS.test(it)) it = it.replace(MAKERS, '');
  // Whoever is only called what it says on the left already has a second name.
  if (second && second.length <= room && (it === code || it.endsWith(` ${code}`))) return second;
  if (it.length <= room) return it;
  const words = it.split(' ');
  while (words.join(' ').length > room) words.pop();
  const last = words.at(-1);
  if (last === '&' || last === 'AND') words.pop();
  const whole = words.join(' ');
  return whole.length > 3 && last !== 'OF' ? whole : `${it.slice(0, room - 1).trimEnd()}.`;
}

const grouped = (v: number, digits: number): string => {
  const [whole, rest] = v.toFixed(digits).split('.');
  return whole!.replace(/\B(?=(\d{3})+$)/g, ',') + (rest ? `.${rest}` : '');
};
/** A price, with as many decimals as there is room for. */
export const cost = (v: number, pair = false): string => grouped(v, v >= 100_000 ? 0 : v >= 10_000 ? 1 : v < 1 || (pair && v < 10) ? 4 : 2).slice(0, WIDE[2]);
/** What it did in a day, and which way. */
export function moved(share: number): [text: string, way: -1 | 0 | 1] {
  const v = Math.abs(share) * 100;
  const text = Math.min(v, 9999).toFixed(v < 9.995 ? 2 : v < 99.95 ? 1 : 0);
  const way = Number(text) === 0 ? 0 : share > 0 ? 1 : -1;
  return [`${way ? (way > 0 ? '+' : '−') : ''}${text}%`, way];
}

/** Something on the list as a line on the board. Without a price, the right side stays empty, or says that nobody knows. */
export function line({ symbol, name }: Named, quote?: Quote, asked = false): Line {
  const short = code(symbol);
  const [change, way] = quote ? moved(quote.price / quote.open - 1) : ['', 0 as const];
  const price = quote ? cost(quote.price, /^FX/.test(symbol)) : asked ? '-' : '';
  return { text: short.padEnd(WIDE[0]) + brief(name, short).padEnd(WIDE[1]) + price.padStart(WIDE[2]) + change.padStart(WIDE[3]), way };
}

/** How long a flap takes to fall, in seconds. */
export const FALL = 0.055;

/** All the drums behind the board, row by row. */
export class Drums {
  /** What each of them shows, and what it should show: how far around its drum that is. */
  readonly shown: Uint8Array;
  private goal: Uint8Array;
  /** How far the flap in front has fallen, from 0 to 1. */
  readonly fallen: Float32Array;
  /** How many seconds it still waits for its turn. */
  private wait: Float32Array;
  /** The ones that are not where they should be. */
  readonly moving = new Set<number>();

  /** `kinds` is what is on the drums of one row. */
  constructor(rows: number, readonly kinds: readonly string[]) {
    const all = rows * kinds.length;
    [this.shown, this.goal, this.fallen, this.wait] = [new Uint8Array(all), new Uint8Array(all), new Float32Array(all), new Float32Array(all)];
  }

  private drum(cell: number): string {
    return this.kinds[cell % this.kinds.length]!;
  }

  /** The letter that hangs there, or one of those behind it. */
  letter(cell: number, ahead = 0): string {
    const drum = this.drum(cell);
    return drum[(this.shown[cell]! + ahead) % drum.length]!;
  }

  /** Its flap is falling at this moment. */
  falls(cell: number): boolean {
    return this.moving.has(cell) && this.wait[cell]! <= 0;
  }

  /** Says what a row should show, after waiting for a moment. */
  write(row: number, text: string, wait = 0): void {
    for (let i = 0; i < this.kinds.length; i++) {
      const cell = row * this.kinds.length + i;
      this.goal[cell] = Math.max(0, this.drum(cell).indexOf(text[i] ?? ' '));
      if (this.goal[cell] === this.shown[cell] || this.moving.has(cell)) continue;
      this.moving.add(cell);
      this.wait[cell] = wait;
    }
  }

  /** What a row says once all of it has come to rest. */
  says(row: number): string {
    return this.kinds.map((drum, i) => drum[this.goal[row * this.kinds.length + i]!]).join('');
  }

  /** Lets some time go by. Gives back which ones have come to rest. */
  step(dt: number): number[] {
    const done: number[] = [];
    for (const cell of this.moving) {
      if (this.wait[cell]! > 0) {
        this.wait[cell]! -= dt;
        continue;
      }
      const size = this.drum(cell).length;
      let fallen = this.fallen[cell]! + dt / FALL;
      // A flap that has begun to fall falls all the way, even if somebody has changed their mind.
      while (fallen >= 1 && this.moving.has(cell)) {
        fallen -= 1;
        this.shown[cell] = (this.shown[cell]! + 1) % size;
        if (this.shown[cell] !== this.goal[cell]) continue;
        this.moving.delete(cell);
        done.push(cell);
        fallen = 0;
      }
      this.fallen[cell] = fallen;
    }
    return done;
  }

  /** For whoever does not want to see any of that. */
  finish(): void {
    this.shown.set(this.goal);
    this.fallen.fill(0);
    this.wait.fill(0);
    this.moving.clear();
  }
}
