import type { Card } from '../../games/patience/rules.ts';
import type { At, Common, Open, Why } from '../table/wire.ts';
import type { Said } from './game.ts';
import type { Side } from './round.ts';

/**
 * What goes back and forth between somebody at the table for Sueca and the small server that shuffles, deals, and plays for
 * the house. Nobody ever gets sent the cards of anybody else, not even those of their partner.
 */

/** What somebody can ask for. All of them say which table, except for whoever opens one. */
export type Ask =
  | Open
  | At<'look' | 'begin' | 'leave' | 'rest' | 'back'>
  /** Without a seat, they sit where there is room. */
  | (At<'sit'> & { name: string; seat?: number })
  /** `round` and `step` are what they are deciding about. */
  | (At<'play'> & { round: number; step: number; card: Card });

/** Somebody at the table, as everybody else sees them. On a chair without anybody, the house plays. */
export interface Chair {
  name: string;
  away: boolean;
}

/** How things are at a table, for whoever has asked. */
export interface State extends Common {
  phase: 'before' | 'play' | 'over';
  round: number;
  chairs: (Chair | null)[];
  dealer: number;
  /** The card that was turned over, or -1 before the first round. */
  trump: Card;
  /** Every card that has been played in this round, in that order. */
  plays: Card[];
  /** What whoever asks still has. */
  hand: Card[];
  /** Whoever asks has to stay on this chair until the round is over, because they have seen the cards there. Or -1. */
  bound: number;
  score: [number, number];
  matches: [number, number];
  /** How much more this round is worth, because the ones before it were a draw. */
  extra: number;
  /** Who has won the match with this round. */
  won: Side | null;
  news: Said[];
}
export type Reply = State | { why: Why };
