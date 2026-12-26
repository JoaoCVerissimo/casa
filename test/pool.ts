import { chances, tried } from '../src/games/pool/chances.ts';
import { replayed, stroke, wanted, written } from '../src/games/pool/eight.ts';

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
