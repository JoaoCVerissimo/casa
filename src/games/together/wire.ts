/**
 * What goes back and forth between somebody who plays with somebody else and the small server that keeps their table.
 * Nothing in here says who they are, because nobody ever asks them.
 */

/** Who moves first is 1, and the other one is -1. In chess, that is white and black, and in pool it is who breaks. */
export type Seat = 1 | -1;
export type GameName = 'chess' | 'pool';

/** What a table is called. Whoever knows it can sit down at it or watch, so nobody should be able to guess one. */
export const TABLE = /^[a-z2-9]{16}$/;
/** What a browser shows to get its own chair back. It makes that up by itself, and never tells anybody else. */
export const KEY = /^[0-9a-f]{32}$/;

/** What somebody can ask for. */
export type Ask =
  | { do: 'open'; game: GameName; seat: Seat; key: string }
  | { do: 'look'; table: string; key: string }
  | { do: 'sit'; table: string; key: string }
  /** `n` is how many moves there were before this one. */
  | { do: 'play'; table: string; key: string; n: number; move: string }
  /** Gives up. */
  | { do: 'stop'; table: string; key: string }
  /** Another game with the same person, who gets the other chair this time. */
  | { do: 'again'; table: string; key: string };

/** How things are at a table, for whoever has asked. */
export interface State {
  table: string;
  game: GameName;
  moves: string[];
  /** Where they sit, or 0 if they are only watching. */
  seat: Seat | 0;
  /** The chair that is still there for somebody, or 0 if both are taken. */
  free: Seat | 0;
  /** Who has given up. */
  stopped: Seat | 0;
  /** Where they go on playing after this one. */
  next: string;
}

/** Why there is no table: there is nowhere to keep one, there have been too many today, or it has been cleared away. */
export type Why = 'closed' | 'full' | 'gone';
export type Reply = State | { why: Why };
