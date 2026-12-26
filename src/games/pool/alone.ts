import { fresh, read, rolled, type Stroke } from './eight.ts';
import { returned, type Ball } from './physics.ts';

/** Pool for one: everything has to go, in as few shots as possible, and the white one going down costs one more. */
export interface Table {
  balls: Ball[];
  shots: number;
}
/** The next shot, played to its end. */
export function next({ balls: before, shots }: Table, shot: Stroke): Table & { potted: number[] } {
  const { balls, deed } = rolled(before, shot);
  const { potted } = deed;
  const white = potted.includes(0);
  if (white) returned(balls);
  return { balls, shots: shots + (white ? 2 : 1), potted };
}
/** Who has gone down, in words. */
export function downs(ids: readonly number[]): string {
  const all = [...ids].sort((a, b) => a - b);
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)} are down.` : `The ${all[0]} is down.`;
}
export const many = (balls: readonly Ball[]): number => balls.filter((b) => b.id && !b.gone).length;

/** How many shots somebody needed to clear the table, if that is what these have done. Or null, because anybody can claim anything. */
export function cleared(strokes: readonly string[]): number | null {
  let table: Table = { balls: fresh(strokes[0]).balls, shots: 0 };
  for (const [i, text] of strokes.entries()) {
    const shot = read(text);
    if (!shot) return null;
    table = next(table, shot);
    if (!many(table.balls)) return i === strokes.length - 1 ? table.shots : null;
  }
  return null;
}
