import { suit, type Card } from '../../games/patience/rules.ts';
import { beats, PACK, power, worth } from '../sueca/round.ts';
import { CARDS, DRAWS, HAND, other, SEATS, standing, winners, type Round } from './round.ts';

/**
 * How the house plays Bisca, on a chair where nobody sits. It knows no more than anybody there would: its own cards, the
 * ones that have been played, and the one under the stock. So it imagines how the rest could lie, many times over, plays
 * each of these rounds to the end with each of its cards, and takes the one that does best. Once the stock is gone, whoever
 * has counted knows what the other one has. Then it looks at everything that can still happen.
 */
export interface View extends Round {
  seat: number;
  hand: readonly Card[];
}

/** So many ways the cards could lie. More of them hardly make it any better. */
export const TRIES = 80;

export interface Lies {
  /** What both of them have in their hands. */
  hands: [Card[], Card[]];
  /** What gets drawn, from the top. The one that was turned over comes last. */
  stock: Card[];
}

/** Ways the cards could lie that nobody on that chair can see, another one every time. */
export function imagine(view: View, random: () => number): () => Lies {
  const { seat, hand, trump, plays } = view;
  const won = winners(view);
  const known = new Set([...hand, ...plays, trump]);
  const hidden = PACK.filter((c) => !known.has(c));
  const drawn = won.length >= DRAWS;
  // Everybody has seen who got the card that was turned over.
  const theirs = drawn && !hand.includes(trump) && !plays.includes(trump) ? [trump] : [];
  const gone = plays.length - won.length * SEATS;
  const turn = standing(view).turn;
  // Both get a card after every trick. If one is on the table, whoever has led it has one less.
  const size = Math.max(0, HAND - Math.max(0, won.length - DRAWS)) - (gone && turn === seat ? 1 : 0);
  return () => {
    const rest = [...hidden];
    for (let i = rest.length - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      [rest[i], rest[k]] = [rest[k]!, rest[i]!];
    }
    const has = [...theirs, ...rest.splice(0, size - theirs.length)];
    return { hands: seat ? [has, [...hand]] : [[...hand], has], stock: drawn ? [] : [...rest, trump] };
  };
}

/** A card that makes sense, without thinking long. It is how both play in what the house imagines. */
export function quick(hand: readonly Card[], led: Card | undefined, trumps: number): Card {
  let [found, most] = [hand[0]!, -Infinity];
  for (const c of hand) {
    // What it costs to give it away: a trump can still take something later.
    const cost = suit(c) === trumps ? 3 + power(c) * 0.7 : power(c) * 0.1;
    const much = led === undefined ? -worth(c) - cost : beats(c, led, trumps) ? worth(c) + worth(led) - cost : -worth(c) - worth(led) - cost;
    if (much > most) [found, most] = [c, much];
  }
  return found;
}

/** Plays a round to its end. Says how many points the first chair gets from now on. */
function finish({ hands, stock }: Lies, led: Card | undefined, turn: number, trumps: number): number {
  let got = 0;
  let next = 0;
  while (hands[turn]!.length) {
    const hand = hands[turn]!;
    const c = quick(hand, led, trumps);
    hand.splice(hand.indexOf(c), 1);
    if (led === undefined) {
      led = c;
      turn = other(turn);
      continue;
    }
    const winner = beats(c, led, trumps) ? turn : other(turn);
    if (!winner) got += worth(c) + worth(led);
    led = undefined;
    turn = winner;
    if (next < stock.length) {
      hands[winner]!.push(stock[next++]!);
      hands[other(winner)]!.push(stock[next++]!);
    }
  }
  return got;
}

/** The same, if both know what the other one has, and both play as well as anybody can. */
function solve(hands: readonly (readonly Card[])[], led: Card | undefined, turn: number, trumps: number): number {
  const hand = hands[turn]!;
  if (!hand.length) return 0;
  let best = turn ? Infinity : -Infinity;
  for (const c of hand) {
    const left = hands.map((it, i) => (i === turn ? it.filter((d) => d !== c) : it));
    const winner = led !== undefined && !beats(c, led, trumps) ? other(turn) : turn;
    const got = led === undefined ? solve(left, c, other(turn), trumps) : (winner ? 0 : worth(c) + worth(led)) + solve(left, undefined, winner, trumps);
    best = turn ? Math.min(best, got) : Math.max(best, got);
  }
  return best;
}

/** How glad somebody is about so many points: what counts is on which side of 60 they are. */
const glad = (points: number): number => points + (points > 60 ? 30 : points < 60 ? -30 : 0);

export function choose(view: View, random: () => number, tries = TRIES): Card {
  const { seat, hand, trump, plays } = view;
  const { points, tricks } = standing(view);
  const led = plays.length % SEATS ? tricks.at(-1)!.cards[0] : undefined;
  if (hand.length === 1) return hand[0]!;
  const trumps = suit(trump);
  const guess = imagine(view, random);
  /** From now on there is nothing left to guess. */
  const sure = plays.length >= DRAWS * SEATS && plays.length < CARDS;
  const many = sure ? 1 : tries;
  const sums = hand.map(() => 0);
  for (let i = 0; i < many; i++) {
    const { hands, stock } = guess();
    hand.forEach((c, k) => {
      const left: [Card[], Card[]] = [[...hands[0]], [...hands[1]]];
      left[seat as 0 | 1].splice(left[seat as 0 | 1].indexOf(c), 1);
      let got = points[0];
      let [next, lies, drawn]: [number, Card | undefined, Card[]] = [other(seat), c, [...stock]];
      if (led !== undefined) {
        next = beats(c, led, trumps) ? seat : other(seat);
        if (!next) got += worth(c) + worth(led);
        lies = undefined;
        if (drawn.length) {
          left[next as 0 | 1].push(drawn[0]!);
          left[other(next) as 0 | 1].push(drawn[1]!);
          drawn = drawn.slice(2);
        }
      }
      got += sure ? solve(left, lies, next, trumps) : finish({ hands: left, stock: drawn }, lies, next, trumps);
      sums[k]! += glad(seat ? 120 - got : got);
    });
  }
  // Among equals, the one that costs less.
  return hand.map((c, k) => ({ c, sum: sums[k]! / many - worth(c) * 0.01 - power(c) * 0.001 - (suit(c) === trumps ? 0.02 : 0) })).sort((a, b) => b.sum - a.sum)[0]!.c;
}
