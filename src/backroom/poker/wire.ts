import type { Move, Said, Won } from './game.ts';

/**
 * What goes back and forth between somebody at the poker table and the small server that shuffles and deals. Nobody ever
 * gets sent a card that they may not see, so there is nothing to find in here for whoever looks behind the scenes.
 */

/** What a table is called. Short enough to be read out loud, and there are a thousand million of them, so nobody guesses one. */
export const CODE = /^[a-z2-9]{6}$/;
/** What a browser shows to get its own chair back. It makes that up by itself, and never tells anybody else. */
export const KEY = /^[0-9a-f]{32}$/;
/** What somebody wants to be called: letters and numbers, and what else there is in names. */
export const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'’-]{0,13}$/u;
export const LONGEST = 14;
export const named = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ').trim();
/** A code the way somebody may have written it down: `K7M-P2X`. */
export const coded = (text: string): string => text.toLowerCase().replace(/[\s-]+/g, '');
/** And the way it is easiest to read. */
export const spelled = (code: string): string => `${code.slice(0, 3)}-${code.slice(3)}`;

/** What somebody can ask for. All of them say which table, except for whoever opens one. */
export type Ask =
  | { do: 'open'; key: string; name: string }
  | { do: 'look' | 'begin' | 'leave' | 'rest' | 'back' | 'buy'; table: string; key: string }
  | { do: 'sit'; table: string; key: string; name: string }
  /** `step` is what they are deciding about, and `to` how high they raise. */
  | { do: 'act'; table: string; key: string; step: number; move: Move; to: number };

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
export interface State {
  table: string;
  /** It goes up with everything that happens. */
  version: number;
  phase: 'before' | 'play' | 'over';
  hand: number;
  step: number;
  chairs: (Chair | null)[];
  /** Where whoever asks sits, or -1 if they are only watching. */
  me: number;
  button: number;
  turn: number;
  /** How many milliseconds are left, for whoever is thinking, or until the next hand. Clocks may be wrong, but not by how much time goes by. */
  left: number;
  board: number[];
  /** All of what has been put in, with what still lies in front of everybody. */
  pot: number;
  /** What whoever asks may do now: what it takes to stay in, and from how much to how much they can raise. Null when it is not their turn. */
  may: { owes: number; raise: [least: number, most: number] | null } | null;
  won: Won[];
  news: Said[];
}

/** Why there is no table: there is nowhere to keep one, there have been too many today, or it has been cleared away. */
export type Why = 'closed' | 'full' | 'gone';
export type Reply = State | { why: Why };
