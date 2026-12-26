import { named, replayed } from '../chess/names.ts';
import * as eight from '../pool/eight.ts';
import type { GameName, Seat } from './wire.ts';

/** Knows the rules of a game, and nothing about who plays it. */
export interface Referee {
  /** Whose turn it is. */
  turn(moves: readonly string[]): Seat;
  /** Whether somebody may do that now. After the end nobody may do anything. */
  may(moves: readonly string[], move: string): boolean;
  over(moves: readonly string[]): boolean;
  /** Nobody has ever needed more. */
  most: number;
}

/** The games that can be played with somebody else. Whatever comes next only needs a line in here. */
export const referees: Record<GameName, Referee> = {
  chess: {
    turn: (moves) => (moves.length % 2 ? -1 : 1),
    may(moves, move) {
      const game = replayed(moves);
      return !game.over() && named(game, move) !== null;
    },
    over: (moves) => !!replayed(moves).over(),
    // The longest game anybody plays in a tournament has about half of them.
    most: 600,
  },
  pool: {
    turn: (moves) => eight.replayed(moves).turn,
    may: (moves, move) => !eight.replayed(moves).winner && eight.read(move) !== null,
    over: (moves) => !!eight.replayed(moves).winner,
    // Whoever takes three shots for every ball still gets by with sixty.
    most: 200,
  },
};
