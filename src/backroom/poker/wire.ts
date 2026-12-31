import type { At, Common, Open, Why } from '../table/wire.ts';
import type { Move, Said, Won } from './game.ts';

/**
 * What goes back and forth between somebody at the poker table and the small server that shuffles and deals. Nobody ever
 * gets sent a card that they may not see, so there is nothing to find in here for whoever looks behind the scenes.
 */

/** What somebody can ask for. All of them say which table, except for whoever opens one. */
export type Ask =
  | Open
  | At<'look' | 'begin' | 'leave' | 'rest' | 'back' | 'buy'>
  | (At<'sit'> & { name: string })
  /** `step` is what they are deciding about, and `to` how high they raise. */
  | (At<'act'> & { step: number; move: Move; to: number });

/** Somebody at the table, as everybody else sees them. */
export interface Chair {
  name: string;
  chips: number;
  bet: number;
  /** They have got cards in this hand, and have not put them away. */
  plays: boolean;
  folded: boolean;
  away: boolean;
  /** Their cards, if whoever asks may see them. */
  cards: number[];
  bought: number;
}

/** How things are at a table, for whoever has asked. */
export interface State extends Common {
  phase: 'before' | 'play' | 'over';
  hand: number;
  step: number;
  chairs: (Chair | null)[];
  button: number;
  turn: number;
  board: number[];
  /** All of what has been put in, with what still lies in front of everybody. */
  pot: number;
  /** What whoever asks may do now: what it takes to stay in, and from how much to how much they can raise. Null when it is not their turn. */
  may: { owes: number; raise: [least: number, most: number] | null } | null;
  won: Won[];
  news: Said[];
}

export type Reply = State | { why: Why };
