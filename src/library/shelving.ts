import { fill, type Lot } from '../casa/books';
import { sheetAt } from '../casa/shell';
import { plan, rows, SET_BACK, type Row } from './plan';

/** How books stand on the shelves in the library. What they look like is in `src/casa/books.ts`. */

/** Which way a book on this wall looks. */
const facing = (row: Row): number => ({ north: 0, west: Math.PI / 2, east: -Math.PI / 2 })[row.wall.id];

/** Where the light of every shelf is kept in the sheet: one corner of it, and how far it reaches from there. */
const lit = new Map(rows.map((row) => {
  const [[x0, y0], [x1, y1]] = [sheetAt(plan, row.box, row.wall.out, 0, 0), sheetAt(plan, row.box, row.wall.out, 1, 1)];
  return [row, [x0, y0, x1 - x0, y1 - y0]] as const;
}));

/** A book's share of the light on its shelf: a corner, and how far it reaches from there. */
function shareOf(row: Row, from: number, to: number, high: number): [number, number, number, number] {
  const it = lit.get(row)!;
  const long = row.to - row.from;
  const west = row.wall.id === 'west';
  const begin = (west ? row.to - from : from - row.from) / long;
  return [it[0] + it[2] * begin, it[1], ((west ? from - to : to - from) / long) * it[2], it[3] * Math.min(1, high / row.clear)];
}

/** Fills the shelves with old books. */
export const oldBooks = (): Lot =>
  fill(rows.map((row) => ({
    gaps: row.gaps,
    clear: row.clear,
    turn: facing(row),
    at: (along, out) => row.wall.at(along, row.foot, -SET_BACK + out),
    share: (from, to, high) => shareOf(row, from, to, high),
  })), 1913);
