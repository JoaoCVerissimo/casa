import { rank, suit, type Card } from '../../games/patience/rules.ts';

/**
 * One round of Sueca, the way it is played in Portugal. Four people, two against two, and whoever sits across the table
 * is on your side. There are 40 cards, ten for everybody, and 120 points in them. Play goes around to the right.
 *
 * A round is nothing but who has dealt, which card says what is trumps, and the cards in the order they were played.
 * Everything else follows from that, on the server as well as in front of everybody.
 */

export const [SEATS, CARDS] = [4, 10];
export type Side = 0 | 1;
/** Who plays together: the first and the third chair, and the second and the fourth. */
export const sideOf = (seat: number): Side => (seat % 2) as Side;

/** The ranks, from the strongest: ace, seven, king, jack, queen, and then six to two. There is no eight, nine or ten. */
export const ORDER = [0, 6, 12, 10, 11, 5, 4, 3, 2, 1] as const;
const POINTS = [11, 10, 4, 3, 2, 0, 0, 0, 0, 0] as const;
export const PACK: readonly Card[] = [0, 1, 2, 3].flatMap((s) => ORDER.map((r) => s * 13 + r));

/** Where every card is in that order. The house looks this up a hundred thousand times for every card it plays. */
const PLACE = Array.from({ length: 52 }, (_, c) => (ORDER as readonly number[]).indexOf(rank(c)));
/** How strong a card is within its suit, from 1 to 10, and how many points there are on it. */
export const power = (c: Card): number => 10 - PLACE[c]!;
export const worth = (c: Card): number => POINTS[PLACE[c]!]!;
export const isCard = (c: unknown): c is Card => PACK.includes(c as Card);

/** Whether `a` takes the trick from `b`, which was there first. A card of another suit only does if it is a trump. */
export const beats = (a: Card, b: Card, trumps: number): boolean => (suit(a) === suit(b) ? power(a) > power(b) : suit(a) === trumps);

/** What somebody may play. Whoever has the suit that was led has to follow it, and everybody else can do what they like. */
export function legal(hand: readonly Card[], led: Card | undefined): readonly Card[] {
  if (led === undefined) return hand;
  const same = hand.filter((c) => suit(c) === suit(led));
  return same.length ? same : hand;
}

export interface Round {
  dealer: number;
  /** The card that was turned over. It belongs to the dealer, and its suit is trumps. */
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
  /** How many tricks both sides have, and what is in them. */
  taken: [number, number];
  points: [number, number];
}
/** Play goes around against the clock, so the next one sits to the right. */
export const next = (seat: number): number => (seat + 1) % SEATS;

export function standing({ dealer, trump, plays }: Round): Standing {
  const tricks: Trick[] = [];
  const [taken, points]: [[number, number], [number, number]] = [[0, 0], [0, 0]];
  let first = next(dealer);
  for (let i = 0; i < plays.length; i += SEATS) {
    const cards = plays.slice(i, i + SEATS);
    let best = 0;
    for (let k = 1; k < cards.length; k++) if (beats(cards[k]!, cards[best]!, suit(trump))) best = k;
    const winner = (first + best) % SEATS;
    tricks.push({ first, cards, winner });
    if (cards.length < SEATS) return { tricks, turn: (first + cards.length) % SEATS, taken, points };
    taken[sideOf(winner)]++;
    points[sideOf(winner)] += cards.reduce((sum, c) => sum + worth(c), 0);
    first = winner;
  }
  return { tricks, turn: plays.length < SEATS * CARDS ? first : -1, taken, points };
}

/** Who has played the card number `k`. */
export const who = ({ dealer, trump, plays }: Round, k: number): number => {
  const { first } = standing({ dealer, trump, plays: plays.slice(0, k + 1) }).tricks.at(-1)!;
  return (first + (k % SEATS)) % SEATS;
};

/** So many games win the match. */
export const MATCH = 4;
export interface Result {
  /** Who has won, or null if both have 60. */
  side: Side | null;
  games: number;
  points: [number, number];
  taken: [number, number];
}
/**
 * What a round was worth. More than half of the points win one game, more than 90 win two, and all ten tricks win the
 * whole match. If it was a draw, nobody gets anything, and the next round is worth one more: that is `extra`.
 */
export function result(round: Round, extra = 0): Result {
  const { points, taken } = standing(round);
  if (points[0] === points[1]) return { side: null, games: 0, points, taken };
  const side: Side = points[0] > points[1] ? 0 : 1;
  return { side, games: taken[side] === CARDS ? MATCH : (points[side] > 90 ? 2 : 1) + extra, points, taken };
}

/* How long it takes to look at --------------------------------------------------------------------- */

/** How long one card takes until the next one, how much longer everybody looks at four of them, and how long it takes to deal. In milliseconds. */
export const [CARD, TRICK, DEAL] = [850, 1100, 1900];
/** How long it takes until somebody has seen the next card, after `many` of them. With the last one of a trick, that is longer. */
export const showing = (many: number): number => CARD + ((many + 1) % SEATS ? 0 : TRICK);
/** Whoever is that many cards behind has been away, and does not want to see all of them one by one. So nobody ever needs longer than that. */
export const BEHIND = 9;
export const MOST = BEHIND * CARD + Math.ceil(BEHIND / SEATS) * TRICK;
