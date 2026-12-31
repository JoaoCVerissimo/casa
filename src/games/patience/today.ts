import { DEALS } from './deals.ts';
import { deal, may, play, won, type Move, type Spot, type Table } from './rules.ts';

/** The patience of the day: the same cards for everybody, and new ones at midnight. */

/** Which day it is. For everybody at the same moment, wherever they are. */
export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);
export const isDay = (text: string): boolean => /^20\d\d-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text));
/** One after the other, so it takes a year until the same cards come back. */
export function seedOfDay(day: string): number {
  const all = DEALS[1].split(' ');
  return Number(all[(Date.parse(day) / 86_400_000) % all.length]);
}
export const dealOfDay = (day: string): Table => deal(seedOfDay(day), 1);

/* A move in three letters: from where, to where, and how many cards. */
const SPOTS: Record<string, Spot> = { s: 'stock', w: 'waste', ...Object.fromEntries([...'abcd'].map((k, i) => [k, `home ${i}`])), ...Object.fromEntries([...'0123456'].map((k, i) => [k, `pile ${i}`])) };
const LETTERS = Object.fromEntries(Object.entries(SPOTS).map(([k, spot]) => [spot, k]));
export const written = ({ from, to, many }: Move): string => LETTERS[from]! + LETTERS[to]! + many.toString(36);
export function read(text: string): Move | null {
  const [, from = '', to = '', many = ''] = /^([swa-d0-6])([swa-d0-6])([1-9a-d])$/.exec(text) ?? [];
  return from ? { from: SPOTS[from]!, to: SPOTS[to]!, many: parseInt(many, 36) } : null;
}

/** How the cards of a day lie after these moves. Or null if nobody can have done that. */
export function after(day: string, moves: readonly string[]): Table | null {
  let table = dealOfDay(day);
  for (const text of moves) {
    const move = read(text);
    if (!move || won(table) || !may(table, move)) return null;
    table = play(table, move);
  }
  return table;
}
/** With how many moves somebody has won, if that is what these have done. Or null, because anybody can claim anything. */
export function solved(day: string, moves: readonly string[]): number | null {
  const table = after(day, moves);
  return table && won(table) ? moves.length : null;
}
