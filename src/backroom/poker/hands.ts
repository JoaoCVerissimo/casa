/**
 * What a hand is worth. A card is a number from 0 to 51: a suit after the other, spades, hearts, diamonds and clubs,
 * and in each of them the ace first, like in the pack that patience is played with.
 */

export const suitOf = (card: number): number => Math.floor(card / 13);
/** From 2 to 14, because an ace counts more than a king. */
export const rankOf = (card: number): number => (card % 13 === 0 ? 14 : (card % 13) + 1);

/** From nothing at all to the best there is. */
export const [HIGH, PAIR, PAIRS, THREE, STRAIGHT, FLUSH, FULL, FOUR, STEEL] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** Five numbers from 0 to 14 behind the kind of hand, so that a higher number always beats a lower one. */
const worth = (kind: number, ranks: readonly number[]): number => [0, 1, 2, 3, 4].reduce((sum, i) => sum * 15 + (ranks[i] ?? 0), kind);

/** What exactly five cards are worth. */
export function five(cards: readonly number[]): number {
  const many = new Uint8Array(15);
  for (const card of cards) many[rankOf(card)]!++;
  // What there is most of comes first, and among equals the higher one.
  const ranks: number[] = [];
  for (let n = 4; n > 0; n--) for (let r = 14; r > 1; r--) if (many[r] === n) ranks.push(r);
  if (ranks.length === 5) {
    const suit = suitOf(cards[0]!);
    const flush = cards.every((card) => suitOf(card) === suit);
    // An ace can also be a one, but only below a two.
    const low = ranks[0] === 14 && ranks[1] === 5;
    const straight = low || ranks[0]! - ranks[4]! === 4;
    if (straight) return worth(flush ? STEEL : STRAIGHT, [low ? 5 : ranks[0]!]);
    return worth(flush ? FLUSH : HIGH, ranks);
  }
  const [most, next] = [many[ranks[0]!]!, many[ranks[1]!]!];
  return worth(most === 4 ? FOUR : most === 3 ? (next === 2 ? FULL : THREE) : next === 2 ? PAIRS : PAIR, ranks);
}

export interface Best {
  worth: number;
  /** The five cards that make it. */
  cards: number[];
}

/** The best five out of up to seven cards. */
export function best(cards: readonly number[]): Best {
  let it: Best = { worth: -1, cards: [] };
  const pick = (from: number, some: number[]): void => {
    if (some.length === 5) {
      const now = five(some);
      if (now > it.worth) it = { worth: now, cards: some };
      return;
    }
    for (let i = from; i <= cards.length - (5 - some.length); i++) pick(i + 1, [...some, cards[i]!]);
  };
  pick(0, []);
  return it;
}

const ONE = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'];
const MANY = ONE.map((name) => (name === 'six' ? 'sixes' : `${name}s`));
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;

/** What people call a card. */
export const cardName = (card: number): string => `${ONE[rankOf(card)]} of ${SUITS[suitOf(card)]}`;

/** And what they call a hand. It goes after “with”. */
export function handName(value: number): string {
  const ranks: number[] = [];
  let kind = value;
  for (let i = 0; i < 5; i++) {
    ranks.unshift(kind % 15);
    kind = Math.floor(kind / 15);
  }
  const [a = 0, b = 0] = ranks;
  return [
    () => `${a === 14 ? 'an' : 'a'} ${ONE[a]} as the highest card`,
    () => `a pair of ${MANY[a]}`,
    () => `two pairs, ${MANY[a]} and ${MANY[b]}`,
    () => `three ${MANY[a]}`,
    () => `a straight up to the ${ONE[a]}`,
    () => `a flush up to the ${ONE[a]}`,
    () => `a full house, ${MANY[a]} and ${MANY[b]}`,
    () => `four ${MANY[a]}`,
    () => (a === 14 ? 'a royal flush' : `a straight flush up to the ${ONE[a]}`),
  ][kind]!();
}
