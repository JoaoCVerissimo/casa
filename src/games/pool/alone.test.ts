import { expect, it } from 'vitest';
import { cleared, many, next, type Table } from './alone';
import { chances, tried } from './chances';
import { fresh, read, stroke, written } from './eight';

/** Clears the table, the easiest ball first. */
function clear(first: number): string[] {
  const strokes = [written(stroke(first, 1, 0, 0))];
  let table: Table = next({ balls: fresh(strokes[0]).balls, shots: 0 }, read(strokes[0]!)!);
  for (let i = 0; i < 150 && many(table.balls); i++) {
    const [easy] = chances(table.balls);
    const { way, power } = easy ? tried(table.balls, easy) : { way: i * 1.7, power: 0.6 };
    strokes.push(written(stroke(way, power, 0, 0)));
    table = next(table, read(strokes.at(-1)!)!);
  }
  expect(cleared(strokes)).toBe(table.shots);
  return strokes;
}

it('believes nobody who says that they have cleared the table, and plays it again', { timeout: 40_000 }, () => {
  const strokes = clear(0.0113);
  expect(cleared(strokes)).toBeGreaterThanOrEqual(strokes.length);
  // One less, one more, one that is a little different, and nothing at all.
  expect(cleared(strokes.slice(0, -1))).toBeNull();
  expect(cleared([...strokes, '0 500 0 0'])).toBeNull();
  expect(cleared(strokes.map((s, i) => (i === 2 ? '5 500 0 0' : s)))).toBeNull();
  expect(cleared(strokes.map((s, i) => (i === 2 ? 'nonsense' : s)))).toBeNull();
  expect(cleared([])).toBeNull();
});
