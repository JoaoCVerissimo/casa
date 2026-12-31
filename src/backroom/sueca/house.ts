import { suit, type Card } from '../../games/patience/rules.ts';
import { beats, CARDS, legal, next, PACK, power, SEATS, sideOf, standing, who, worth, type Round } from './round.ts';

/**
 * How the house plays, on the chairs where nobody sits. It knows no more than anybody on that chair would: its own cards,
 * the ones that have been played, and the one the dealer has turned over. So it imagines how the others could lie, many
 * times over, plays each of these rounds to the end with each of its cards, and takes the one that does best.
 */
export interface View extends Round {
  seat: number;
  hand: readonly Card[];
}

/** So many ways the cards could lie. More of them hardly make it any better. */
export const TRIES = 36;

/** What nobody can have any more, because they did not follow when they had to: for every seat, by suit. */
function without({ dealer, trump, plays }: Round): boolean[][] {
  const none = Array.from({ length: SEATS }, () => [false, false, false, false]);
  for (const { first, cards } of standing({ dealer, trump, plays }).tricks)
    cards.forEach((c, i) => {
      if (suit(c) !== suit(cards[0]!)) none[(first + i) % SEATS]![suit(cards[0]!)] = true;
    });
  return none;
}

/** Ways the cards of the others could lie, another one every time. */
export function imagine(view: View, random: () => number): () => Card[][] {
  const { seat, hand, dealer, trump, plays } = view;
  const none = without(view);
  const known = new Set([...hand, ...plays]);
  const others = [0, 1, 2, 3].filter((i) => i !== seat);
  const free = !known.has(trump) && dealer !== seat;
  /** How many cards everybody still gets. */
  const room = [0, 1, 2, 3].map((i) => (i === seat ? 0 : CARDS - plays.filter((_, k) => who(view, k) === i).length - (free && i === dealer ? 1 : 0)));
  // The ones that hardly anybody can have go first, or there might be no room left where they belong.
  const hidden = PACK.filter((c) => !known.has(c) && !(free && c === trump)).map((c) => ({ c, may: others.filter((i) => !none[i]![suit(c)]) })).sort((a, b) => a.may.length - b.may.length);

  return () => {
    // Now and then it does not work out. After many times, it is better to be wrong than to go on forever.
    for (let tries = 0; ; tries++) {
      const hands = others.reduce<Card[][]>((all, i) => ((all[i] = free && i === dealer ? [trump] : []), all), [[], [], [], []]);
      hands[seat] = [...hand];
      const left = [...room];
      const fits = hidden.every(({ c, may }) => {
        const able = tries < 400 ? may : others;
        // Whoever still needs many cards gets this one more easily. That way, all of these ways are as likely as each other.
        let at = random() * able.reduce((sum, i) => sum + left[i]!, 0);
        const to = able.find((i) => left[i]! > 0 && (at -= left[i]!) < 0);
        if (to === undefined) return false;
        left[to]!--;
        hands[to]!.push(c);
        return true;
      });
      if (fits) return hands;
    }
  };
}

/** A card that makes sense, without thinking long. It is how everybody plays in what the house imagines. */
export function quick(hand: readonly Card[], trick: readonly Card[], trumps: number): Card {
  let [found, most] = [hand[0]!, -Infinity];
  const say = (c: Card, much: number) => {
    if (much > most) [found, most] = [c, much];
  };
  if (!trick.length) {
    for (const c of hand) {
      const strong = suit(c) === trumps;
      say(c, power(c) === 10 && !strong ? 100 : worth(c) ? -worth(c) - (strong ? 6 : 0) : (strong ? 10 : 30) - power(c));
    }
    return found;
  }
  let best = 0;
  for (let k = 1; k < trick.length; k++) if (beats(trick[k]!, trick[best]!, trumps)) best = k;
  const ours = trick.length > 1 && best === trick.length - 2;
  const last = trick.length === SEATS - 1;
  const lies = trick.reduce((sum, c) => sum + worth(c), 0);
  const top = trick[best]!;
  const safe = last || power(top) >= 9 || (suit(top) === trumps && suit(trick[0]!) !== trumps);
  for (const c of legal(hand, trick[0])) {
    const strong = suit(c) === trumps;
    const cost = strong ? 4 + power(c) * 0.6 : power(c) * 0.1;
    if (ours) say(c, (safe ? worth(c) : -worth(c)) - cost);
    else if (beats(c, top, trumps)) say(c, lies + (last || power(c) === 10 ? worth(c) : -worth(c) * 0.4) - cost);
    else say(c, -worth(c) * 1.4 - cost);
  }
  return found;
}

/** Plays a round to its end. Says what the first side gets, in points and in tricks. */
function finish(hands: Card[][], trick: Card[], first: number, trumps: number, points: number, taken: number): [points: number, taken: number] {
  let [got, many] = [points, taken];
  let seat = (first + trick.length) % SEATS;
  while (hands[seat]!.length || trick.length === SEATS) {
    if (trick.length === SEATS) {
      let best = 0;
      for (let k = 1; k < SEATS; k++) if (beats(trick[k]!, trick[best]!, trumps)) best = k;
      first = seat = (first + best) % SEATS;
      if (sideOf(seat) === 0) {
        many++;
        for (const c of trick) got += worth(c);
      }
      trick = [];
      continue;
    }
    const hand = hands[seat]!;
    const c = quick(hand, trick, trumps);
    hand.splice(hand.indexOf(c), 1);
    trick.push(c);
    seat = next(seat);
  }
  return [got, many];
}

/** How glad somebody is about so many points: what counts is on which side of 60 they are, and then of 90. */
const glad = (points: number, tricks: number): number => points + (points > 60 ? 30 : points < 60 ? -30 : 0) + (points > 90 ? 22 : points < 30 ? -22 : 0) + (tricks === 10 ? 50 : tricks === 0 ? -50 : 0);

export function choose(view: View, random: () => number, tries = TRIES): Card {
  const { seat, hand, trump, plays } = view;
  const { tricks, points, taken } = standing(view);
  const began = plays.length % SEATS;
  const trick = began ? [...tricks.at(-1)!.cards] : [];
  const first = began ? tricks.at(-1)!.first : seat;
  const may = legal(hand, trick[0]);
  if (may.length === 1) return may[0]!;
  const sums = may.map(() => 0);
  const guess = imagine(view, random);
  for (let i = 0; i < tries; i++) {
    const lies = guess();
    may.forEach((c, k) => {
      const hands = lies.map((it) => [...it]);
      hands[seat]!.splice(hands[seat]!.indexOf(c), 1);
      const [got, many] = finish(hands, [...trick, c], first, suit(trump), points[0], taken[0]);
      sums[k]! += sideOf(seat) ? glad(120 - got, 10 - many) : glad(got, many);
    });
  }
  // Among equals, the one that costs less.
  return may.map((c, k) => ({ c, sum: sums[k]! / tries - worth(c) * 0.01 - power(c) * 0.001 })).sort((a, b) => b.sum - a.sum)[0]!.c;
}
