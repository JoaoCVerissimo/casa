import { fill, type Lot } from '../casa/books';
import { sheetAt } from '../casa/shell';
import { onWall, plan, rows, SET_BACK, type Row } from './plan';

/** How books stand in the bookcase. What they look like is in `src/casa/books.ts`. */

/** Part of a board that has something real on it, in metres from the left end of the bookcase. */
export interface Taken {
  row: Row;
  from: number;
  to: number;
}

/** Where the light of every board is kept in the sheet: one corner of it, and how far it reaches from there. */
const lit = new Map(rows.map((row) => {
  const [[x0, y0], [x1, y1]] = [sheetAt(plan, row.box, 'Z', 0, 0), sheetAt(plan, row.box, 'Z', 1, 1)];
  return [row, [x0, y0, x1 - x0, y1 - y0]] as const;
}));

/** A book's share of the light on its board: a corner, and how far it reaches from there. */
export function shareOf(row: Row, from: number, to: number, high: number): [number, number, number, number] {
  const [x, y, wide, tall] = lit.get(row)!;
  const long = row.to - row.from;
  return [x + (wide * (from - row.from)) / long, y, (wide * (to - from)) / long, tall * Math.min(1, high / row.clear)];
}

/** Fills whatever is left of the boards with old books. */
export const oldBooks = (taken: readonly Taken[]): Lot =>
  fill(rows.map((row) => ({
    gaps: row.gaps,
    clear: row.clear,
    turn: 0,
    taken: taken.filter((t) => t.row === row),
    at: (along, out) => onWall(along, row.foot, -SET_BACK + out),
    share: (from, to, high) => shareOf(row, from, to, high),
  })), 1846);
