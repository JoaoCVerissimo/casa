import { bare } from '../lib/search';
import type { Quote } from './market/live';
import { letters as lettersOf, type Named } from './market/names';

/** What is on the board, line by line. `src/casa/flaps.ts` is how it gets there. */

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
