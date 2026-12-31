import type { Card } from '../../games/patience/rules.ts';
import type { Shuffle } from '../table/server.ts';
import { dice } from '../../lib/dice.ts';
import { choose } from './house.ts';
import { CARDS, DEAL, legal, MATCH, MOST, next, result, SEATS, showing, standing, type Side } from './round.ts';

/**
 * A table for Sueca. It takes four people, and wherever nobody sits, the house plays: so one is enough to begin with, and
 * the others can come whenever they like. Everything about the table is in here, on the server, because it knows all the
 * cards, and nobody at the table may.
 *
 * The house does not wait until somebody asks. As soon as a card is played, it plays as well, until it is the turn of
 * somebody who is there. What it has played comes one by one in front of everybody, and the time that takes is not theirs.
 */

/** How long somebody can think about it, and how much longer it may take until their card is here, in milliseconds. */
export const [THINK, LATE] = [45_000, 2500];
/** How long everybody can look at how a round went, and at the end of a match. */
export const [PAUSE, REST] = [8000, 14_000];
/** Whoever has been away for that long loses their chair. */
export const GONE = 600_000;
/** So many things that happened are kept, for whoever was not looking. */
const NEWS = 12;
/** Who plays where nobody sits. Everybody in the house can play Sueca. */
export const HOUSE = ['The cook', 'The gardener', 'The butler', 'The driver'] as const;

export interface Player {
  name: string;
  /** What the server knows them by. */
  id: string;
  /** Since when they have not been playing, or 0 if they are. Until they come back, the house plays for them. */
  away: number;
}
/** Something that has happened: to whom, what, and which round or how many games it was about. Each one has a number, so that nobody hears of it twice. */
export interface Said {
  n: number;
  who: string;
  what: 'sits' | 'moves' | 'leaves' | 'late' | 'deal';
  much: number;
}

export interface Game {
  seats: (Player | null)[];
  /** Before the first card, or when nobody is there any more. In the middle of a round. Or it is over, and everybody can see how. */
  phase: 'before' | 'play' | 'over';
  round: number;
  dealer: number;
  /** The card that says what is trumps, or -1 before the first round. */
  trump: Card;
  /** What everybody had when it was dealt. What they still have follows from what was played. */
  hands: Card[][];
  plays: Card[];
  /** Who has seen which hand in this round. Nobody may play two of them. */
  saw: { id: string; seat: number }[];
  /** When everybody has seen the last card that was played. */
  shown: number;
  /** When whoever is thinking has to be done, or when the next round begins. 0 if nobody is waiting for that. */
  until: number;
  /** How many games both sides have in this match, how many matches they have won, and how much more this round is worth, because the ones before it were a draw. */
  score: [number, number];
  matches: [number, number];
  extra: number;
  /** Who has won the match with this round. */
  won: Side | null;
  news: Said[];
  /** The number of the next piece of news. */
  next: number;
}

export const fresh = (): Game => ({ seats: Array.from({ length: SEATS }, () => null), phase: 'before', round: 0, dealer: -1, trump: -1, hands: [], plays: [], saw: [], shown: 0, until: 0, score: [0, 0], matches: [0, 0], extra: 0, won: null, news: [], next: 1 });

const say = (game: Game, who: string, what: Said['what'], much = 0): void => {
  game.news = [...game.news, { n: game.next++, who, what, much }].slice(-NEWS);
};

export const seatOf = (game: Game, id: string): number => game.seats.findIndex((p) => p?.id === id);
const there = (p: Player | null | undefined): p is Player => !!p && !p.away;
/** How many people are waiting for each other. */
const present = (game: Game): number => game.seats.filter(there).length;
/** What somebody still has. */
export const holds = ({ hands, plays }: Game, seat: number): Card[] => (hands[seat] ?? []).filter((c) => !plays.includes(c));
/** Where somebody has to stay until the round is over, because they have seen the cards there. Or -1. */
export const bound = (game: Game, id: string): number => (game.phase === 'play' ? (game.saw.find((it) => it.id === id)?.seat ?? -1) : -1);

/* A round ------------------------------------------------------------------------------------------ */

const see = (game: Game, id: string, seat: number): void => {
  if (!game.saw.some((it) => it.id === id)) game.saw.push({ id, seat });
};

function deal(game: Game, now: number, shuffle: Shuffle): void {
  if (game.won !== null) game.score = [0, 0];
  if (game.plays.length) game.extra = result(game).side === null ? game.extra + 1 : 0;
  const pack = shuffle();
  const dealer = next(game.dealer);
  const hands = Array.from({ length: SEATS }, (_, i) => pack.slice(i * CARDS, (i + 1) * CARDS));
  // The last card is turned over, and the dealer keeps it.
  Object.assign(game, { phase: 'play', round: game.round + 1, dealer, hands, trump: hands[dealer]!.at(-1)!, plays: [], saw: [], won: null, shown: now + DEAL } satisfies Partial<Game>);
  game.seats.forEach((p, seat) => p && see(game, p.id, seat));
  say(game, '', 'deal', game.round);
  goOn(game, now);
}

/** Puts a card on the table. It takes a moment until everybody has seen it. */
function put(game: Game, card: Card, now: number): void {
  game.shown = Math.min(Math.max(now, game.shown) + showing(game.plays.length), now + MOST);
  game.plays = [...game.plays, card];
}

/** The house plays until it is up to somebody who is there. If nobody is, everything stays as it is until somebody comes back. */
function goOn(game: Game, now: number): void {
  for (;;) {
    const { turn } = standing(game);
    if (turn < 0) return settle(game);
    const many = present(game);
    if (!many || there(game.seats[turn])) {
      // Whoever plays with nobody but the house can take all the time in the world.
      game.until = many > 1 ? Math.max(now, game.shown) + THINK : 0;
      return;
    }
    // It gets told what somebody on that chair would know, and nothing else. Asked again about the same cards, it says the same.
    const { dealer, trump, plays } = game;
    put(game, choose({ dealer, trump, plays, seat: turn, hand: holds(game, turn) }, dice(game.round * 100 + plays.length)), now);
  }
}

/** Counts, once all the cards have been played. */
function settle(game: Game): void {
  const { side, games } = result(game, game.extra);
  game.phase = 'over';
  if (side !== null) {
    game.score[side] += games;
    if (game.score[side] >= MATCH) {
      game.won = side;
      game.matches[side]++;
    }
  }
  game.until = game.shown + (game.won === null ? PAUSE : REST);
}

/* What somebody can do ------------------------------------------------------------------------------ */

// Each of these says whether anything has come of it.

/** Catches up with the clock. */
export function tick(game: Game, now: number, shuffle: Shuffle): boolean {
  const gone = game.seats.findIndex((p) => p && p.away > 0 && now - p.away > GONE);
  if (gone >= 0) {
    game.seats[gone] = null;
    return true;
  }
  if (game.phase === 'play' && game.until && now >= game.until + LATE) {
    const p = game.seats[standing(game).turn]!;
    p.away = now;
    say(game, p.name, 'late');
    goOn(game, now);
    return true;
  }
  if (game.phase === 'over' && now >= game.until) {
    if (present(game)) deal(game, now, shuffle);
    else Object.assign(game, { phase: 'before', until: 0 } satisfies Partial<Game>);
    return true;
  }
  return false;
}

/** Somebody plays a card. `round` and `step` say which one it is, in case the game has moved on. */
export function play(game: Game, seat: number, round: number, step: number, card: Card, now: number): boolean {
  if (game.phase !== 'play' || game.round !== round || game.plays.length !== step || !there(game.seats[seat])) return false;
  const { turn, tricks } = standing(game);
  const led = step % SEATS ? tricks.at(-1)!.cards[0] : undefined;
  if (turn !== seat || !legal(holds(game, seat), led).includes(card)) return false;
  put(game, card, now);
  goOn(game, now);
  return true;
}

/** Whoever is alone can take their time, and whoever gets company can't any more. */
function again(game: Game, now: number): void {
  if (game.phase !== 'play') return;
  const { turn } = standing(game);
  const waits = there(game.seats[turn]) && game.until > 0;
  if (waits && present(game) > 1) return;
  goOn(game, now);
}

/**
 * Takes a chair, or another one. With no word about which one it is across from whoever is there, because that is where a
 * partner sits. In the middle of a round, somebody goes on with the cards the house had there.
 */
export function sit(game: Game, id: string, name: string, seat: number, now: number): boolean {
  const has = seatOf(game, id);
  const stay = bound(game, id);
  const other = game.seats.findIndex((p) => p && p.id !== id);
  const first = other < 0 ? 0 : (other + 2) % SEATS;
  const goes = (seat >= 0 ? [seat] : [0, 1, 2, 3].map((i) => (first + i) % SEATS)).find((i) => game.seats[i] === null && (stay < 0 || stay === i));
  if (goes === undefined || (has >= 0 && seat < 0)) return false;
  const mine = has >= 0 ? game.seats[has]! : null;
  if (mine) game.seats[has] = null;
  let called = name;
  const taken = (it: string) => game.seats.some((p) => p?.name.toLowerCase() === it.toLowerCase());
  for (let n = 2; taken(called); n++) called = `${name} ${n}`;
  game.seats[goes] = { name: called, id, away: 0 };
  say(game, called, mine ? 'moves' : 'sits');
  if (game.phase === 'play') see(game, id, goes);
  again(game, now);
  return true;
}

export function begin(game: Game, now: number, shuffle: Shuffle): boolean {
  if (game.phase !== 'before' || !present(game)) return false;
  deal(game, now, shuffle);
  return true;
}

/** Gets up. The house goes on with their cards. */
export function leave(game: Game, seat: number, now: number): boolean {
  say(game, game.seats[seat]!.name, 'leaves');
  game.seats[seat] = null;
  again(game, now);
  return true;
}

/** Lets the house play for a while, or comes back. */
export function rest(game: Game, seat: number, on: boolean, now: number): boolean {
  const p = game.seats[seat]!;
  if (on === !!p.away) return false;
  p.away = on ? now : 0;
  again(game, now);
  return true;
}
