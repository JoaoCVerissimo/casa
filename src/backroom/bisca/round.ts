import { suit, type Card } from '../../games/patience/rules.ts';
import { beats, PACK, worth } from '../sueca/round.ts';

/**
 * One round of Bisca for two, the way it is played in Portugal with three cards in the hand. The cards are the ones of
 * Sueca: forty of them, with 120 points, and the seven is the second best of its suit.
 *
 * There are about as many ways to play it as there are cafés. This is the one on Pagat, under “Bisca de Três”, as it was in
 * January 2027: https://www.pagat.com/aceten/bisca.html. Nobody ever has to follow suit, not even at the end, and nobody
 * swaps the card that says what is trumps. Wikipedia (https://pt.wikipedia.org/wiki/Bisca) knows tables that do swap it for
 * the two, and some people follow suit once the stock is gone. Here they don't, and the sheet says so. How many games make
 * a match is up to whoever plays. Here it is four, as at the table for Sueca.
 *
 * A round is nothing but who has dealt, which card says what is trumps, and the cards in the order they were played.
 * Together with the pack, that says where each of the forty is at any moment.
 */

export const [SEATS, CARDS, HAND] = [2, PACK.length, 3];
/** So many times both of them draw a card, one after every trick, until there are none left. */
export const DRAWS = CARDS / SEATS - HAND;
/** The seventh card is turned over. It lies under all the others, so somebody gets it in the end. */
export const TURNED = SEATS * HAND;
/** The order in which they get drawn, as places in the pack. */
const STOCK: readonly number[] = [...Array.from({ length: CARDS - TURNED - 1 }, (_, i) => TURNED + 1 + i), TURNED];

export const other = (seat: number): number => 1 - seat;

export interface Round {
  dealer: number;
  /** The card that was turned over. Its suit is trumps. */
  trump: Card;
  plays: readonly Card[];
}
export interface Trick {
  /** Who began. */
  first: number;
  cards: readonly Card[];
  /** Who has the best card, so far or in the end. */
  winner: number;
}
export interface Standing {
  /** The last one may still be going on. */
  tricks: Trick[];
  /** Whose turn it is, or -1 when all the cards have been played. */
  turn: number;
  /** How many tricks both of them have, and what is in them. */
  taken: [number, number];
  points: [number, number];
}

export function standing({ dealer, trump, plays }: Round): Standing {
  const tricks: Trick[] = [];
  const [taken, points]: [[number, number], [number, number]] = [[0, 0], [0, 0]];
  // Whoever has not dealt begins.
  let first = other(dealer);
  for (let i = 0; i < plays.length; i += SEATS) {
    const cards = plays.slice(i, i + SEATS);
    const [led, answer] = cards;
    const winner = answer !== undefined && beats(answer, led!, suit(trump)) ? other(first) : first;
    tricks.push({ first, cards, winner });
    if (answer === undefined) return { tricks, turn: other(first), taken, points };
    taken[winner as 0 | 1]++;
    points[winner as 0 | 1] += worth(led!) + worth(answer);
    first = winner;
  }
  return { tricks, turn: plays.length < CARDS ? first : -1, taken, points };
}

/** Who has won each of the tricks that are complete. */
export const winners = (round: Round): number[] => standing(round).tricks.filter((t) => t.cards.length === SEATS).map((t) => t.winner);

/**
 * Which cards somebody has got so far, as places in the pack, in the order they came: three in the beginning, and then one
 * after every trick. Whoever has won it draws first. So whoever loses the last of these gets the one that was turned over.
 */
export function gets(dealer: number, won: readonly number[], seat: number): number[] {
  const first = Array.from({ length: HAND }, (_, i) => i * SEATS + (seat === dealer ? 1 : 0));
  return [...first, ...won.slice(0, DRAWS).map((winner, t) => STOCK[t * SEATS + (winner === seat ? 0 : 1)]!)];
}
/** What is still there to be drawn after so many tricks, from the top to the bottom. */
export const stock = (tricks: number): readonly number[] => STOCK.slice(Math.min(tricks, DRAWS) * SEATS);

/**
 * Where somebody holds which card. A new one goes where there is room, so that everything else stays where it was. `got` is
 * what they have got so far, in that order, and `gone` what they have played of it.
 */
export function slots<T>(got: readonly T[], gone: readonly T[]): (T | undefined)[] {
  const held: (T | undefined)[] = got.slice(0, HAND);
  gone.forEach((c, j) => (held[held.indexOf(c)] = got[HAND + j]));
  return held;
}

/** So many games win the match. */
export const MATCH = 4;
/** Whoever has more than half of the points has won a game. With 60 each, nobody has. */
export function result(round: Round): { winner: number | null; points: [number, number] } {
  const { points } = standing(round);
  return { winner: points[0] === points[1] ? null : points[0] > points[1] ? 0 : 1, points };
}

/* How long it takes to look at --------------------------------------------------------------------- */

/** How long one card takes until the next one, how much longer it takes until a trick is gone and both have drawn, and how long it takes to deal. In milliseconds. */
export const [CARD, TRICK, DEAL] = [850, 1500, 1700];
/** How long it takes until somebody has seen the next card, after `many` of them. */
export const showing = (many: number): number => CARD + ((many + 1) % SEATS ? 0 : TRICK);
/** Whoever is that many cards behind has been away, and does not want to see all of them one by one. */
export const BEHIND = 7;
export const MOST = BEHIND * CARD + Math.ceil(BEHIND / SEATS) * TRICK;
