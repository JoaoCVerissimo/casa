import { cleared, many, next, type Table } from '../src/games/pool/alone.ts';
import { chances, tried } from '../src/games/pool/chances.ts';
import { fresh, read, replayed, stroke, wanted, written } from '../src/games/pool/eight.ts';

/** A whole game of pool for two people who both take the easiest ball every time. `first` is where the first one aims. */
export function whole(first: number): string[] {
  const moves = [written(stroke(first, 0.95, 0, 0))];
  for (let now = replayed(moves); !now.winner && moves.length < 150; now = replayed(moves)) {
    const may = wanted(now, now.turn);
    const easy = chances(now.balls).find((c) => may.includes(c.ball));
    // When there is none, they hit one of their own at least.
    const [white, on] = [now.balls[0]!, now.balls[may[0]!]!];
    const { way, power } = easy ? tried(now.balls, easy) : { way: Math.atan2(on.y - white.y, on.x - white.x), power: 0.35 };
    moves.push(written(stroke(way, power, 0, 0)));
  }
  return moves;
}

/** Somebody who clears the table alone, the easiest ball first. */
export function clear(first: number): string[] {
  const strokes = [written(stroke(first, 1, 0, 0))];
  let table: Table = next({ balls: fresh(strokes[0]).balls, shots: 0 }, read(strokes[0]!)!);
  for (let i = 0; i < 150 && many(table.balls); i++) {
    const [easy] = chances(table.balls);
    const { way, power } = easy ? tried(table.balls, easy) : { way: i * 1.7, power: 0.6 };
    strokes.push(written(stroke(way, power, 0, 0)));
    table = next(table, read(strokes.at(-1)!)!);
  }
  if (cleared(strokes) !== table.shots) throw new Error('It comes out differently the second time.');
  return strokes;
}
