import type { Card } from '../../games/patience/rules.ts';
import { dice } from '../../lib/dice.ts';
import type { Shuffle } from '../table/server.ts';
import { choose } from './house.ts';
import { DEAL, gets, MATCH, MOST, other, result, SEATS, showing, standing, TURNED, winners } from './round.ts';

/**
 * A table for Bisca. It takes two people, and the house plays wherever nobody sits: so one is enough to begin with, and the
 * other one can come whenever they like. Everything about the table is in here, on the server, because it knows the whole
 * pack, and nobody at the table may.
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
/** Who plays where nobody sits. */
export const HOUSE = ['The cook', 'The butler'] as const;

export interface Player {
  name: string;
  /** What the server knows them by. */
  id: string;
  /** Since when they have not been playing, or 0 if they are. Until they come back, the house plays for them. */
  away: number;
}
/** Something that has happened: to whom, what, and which round it was about. Each one has a number, so that nobody hears of it twice. */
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
  /** All forty, in the order they were shuffled. Who has got which of them follows from what was played. */
  pack: Card[];
  plays: Card[];
  /** Who has seen which hand in this round. Nobody may play both of them. */
  saw: { id: string; seat: number }[];
  /** When everybody has seen the last card that was played. */
  shown: number;
  /** When whoever is thinking has to be done, or when the next round begins. 0 if nobody is waiting for that. */
  until: number;
  /** How many games both have won in this match, and how many matches. */
  score: [number, number];
  matches: [number, number];
  /** Who has won the match with this round. */
  won: number | null;
  news: Said[];
  /** The number of the next piece of news. */
  next: number;
}

export const fresh = (): Game => ({ seats: Array.from({ length: SEATS }, () => null), phase: 'before', round: 0, dealer: 1, pack: [], plays: [], saw: [], shown: 0, until: 0, score: [0, 0], matches: [0, 0], won: null, news: [], next: 1 });

const say = (game: Game, who: string, what: Said['what'], much = 0): void => {
  game.news = [...game.news, { n: game.next++, who, what, much }].slice(-NEWS);
};

export const seatOf = (game: Game, id: string): number => game.seats.findIndex((p) => p?.id === id);
const there = (p: Player | null | undefined): p is Player => !!p && !p.away;
/** How many people are waiting for each other. */
const present = (game: Game): number => game.seats.filter(there).length;
/** The card that says what is trumps, or -1 before the first round. */
export const trumpOf = ({ pack }: Game): Card => pack[TURNED] ?? -1;
/** Everything in `round.ts` wants to know it as well. */
export const roundOf = (game: Game) => ({ dealer: game.dealer, trump: trumpOf(game), plays: game.plays });
/** Every card somebody has got in this round, in the order they came, and what they still have of them. */
export const got = (game: Game, seat: number): Card[] => (game.pack.length ? gets(game.dealer, winners(roundOf(game)), seat).map((i) => game.pack[i]!) : []);
export const holds = (game: Game, seat: number): Card[] => got(game, seat).filter((c) => !game.plays.includes(c));
/** Where somebody has to stay until the round is over, because they have seen the cards there. Or -1. */
export const bound = (game: Game, id: string): number => (game.phase === 'play' ? (game.saw.find((it) => it.id === id)?.seat ?? -1) : -1);

/* A round ------------------------------------------------------------------------------------------ */

const see = (game: Game, id: string, seat: number): void => {
  if (!game.saw.some((it) => it.id === id)) game.saw.push({ id, seat });
};

function deal(game: Game, now: number, shuffle: Shuffle): void {
  if (game.won !== null) game.score = [0, 0];
  Object.assign(game, { phase: 'play', round: game.round + 1, dealer: other(game.dealer), pack: shuffle(), plays: [], saw: [], won: null, shown: now + DEAL } satisfies Partial<Game>);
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
    const { turn } = standing(roundOf(game));
    if (turn < 0) return settle(game);
    const many = present(game);
    if (!many || there(game.seats[turn])) {
      // Whoever plays with nobody but the house can take all the time in the world.
      game.until = many > 1 ? Math.max(now, game.shown) + THINK : 0;
      return;
    }
    // It gets told what somebody on that chair would know, and nothing else. Asked again about the same cards, it says the same.
    put(game, choose({ ...roundOf(game), seat: turn, hand: holds(game, turn) }, dice(game.round * 100 + game.plays.length)), now);
  }
}

/** Counts, once all the cards have been played. */
function settle(game: Game): void {
  const { winner } = result(roundOf(game));
  game.phase = 'over';
  if (winner !== null && ++game.score[winner as 0 | 1] >= MATCH) {
    game.won = winner;
    game.matches[winner as 0 | 1]++;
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
    const p = game.seats[standing(roundOf(game)).turn]!;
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

/** Somebody plays a card. `round` and `step` say which one it is, in case the game has moved on. Any card will do, as long as they have it. */
export function play(game: Game, seat: number, round: number, step: number, card: Card, now: number): boolean {
  if (game.phase !== 'play' || game.round !== round || game.plays.length !== step || !there(game.seats[seat])) return false;
  if (standing(roundOf(game)).turn !== seat || !holds(game, seat).includes(card)) return false;
  put(game, card, now);
  goOn(game, now);
  return true;
}

/** Whoever is alone can take their time, and whoever gets company can't any more. */
function again(game: Game, now: number): void {
  if (game.phase !== 'play') return;
  const waits = there(game.seats[standing(roundOf(game)).turn]) && game.until > 0;
  if (waits && present(game) > 1) return;
  goOn(game, now);
}

/** Takes a chair, or the other one. In the middle of a round, somebody goes on with the cards the house had there. */
export function sit(game: Game, id: string, name: string, seat: number, now: number): boolean {
  const has = seatOf(game, id);
  const stay = bound(game, id);
  const goes = (seat >= 0 ? [seat] : [0, 1]).find((i) => game.seats[i] === null && (stay < 0 || stay === i));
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
