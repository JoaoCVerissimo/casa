import { describe, expect, it } from 'vitest';
import { suit, type Card } from '../../games/patience/rules';
import { dice } from '../../lib/dice';
import { PACK } from '../sueca/round';
import { choose, imagine, quick, type View } from './house';
import { DRAWS, gets, SEATS, standing, stock, winners } from './round';

type Player = (view: View) => Card;
/** Plays a round, and says how many points both have. `look` sees everything on the way. */
function played(seed: number, players: Player[], look: (view: View, hands: Card[][], left: Card[], card: Card) => void = () => {}): [number, number] {
  const random = dice(seed);
  const pack = [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
  const round = { dealer: seed % 2, trump: pack[6]!, plays: [] as Card[] };
  for (let { turn } = standing(round); turn >= 0; { turn } = standing(round)) {
    const won = winners(round);
    const hands = [0, 1].map((seat) => gets(round.dealer, won, seat).map((i) => pack[i]!).filter((c) => !round.plays.includes(c)));
    const view = { ...round, plays: [...round.plays], seat: turn, hand: hands[turn]! };
    const card = players[turn]!(view);
    look(view, hands, stock(won.length).map((i) => pack[i]!), card);
    round.plays.push(card);
  }
  return standing(round).points;
}
const house = (seed: number, tries?: number): Player => {
  const random = dice(seed);
  return (view) => choose(view, random, tries);
};
const guest = (seed: number): Player => {
  const random = dice(seed);
  return ({ hand }) => hand[Math.floor(random() * hand.length)]!;
};
const hasty: Player = ({ hand, plays, trump }) => quick(hand, plays.length % SEATS ? plays.at(-1) : undefined, suit(trump));

describe('what the house imagines', () => {
  it('fits to everything anybody on that chair can know', () => {
    const random = dice(5);
    for (let seed = 0; seed < 60; seed++)
      played(seed, [guest(seed), guest(seed + 1)], (view, hands, left) => {
        const lies = imagine(view, random)();
        expect(lies.hands[view.seat]).toEqual(view.hand);
        expect(lies.hands.map((it) => it.length)).toEqual(hands.map((it) => it.length));
        expect(lies.stock).toHaveLength(left.length);
        expect([...lies.hands.flat(), ...lies.stock, ...view.plays].toSorted((a, b) => a - b)).toEqual([...PACK].sort((a, b) => a - b));
        // The card that was turned over is where everybody has seen it: under the stock, or with whoever got it in the end.
        if (left.length) expect(lies.stock.at(-1)).toBe(view.trump);
        else expect(lies.hands.map((it) => it.toSorted())).toEqual(hands.map((it) => it.toSorted()));
      });
  });
});

describe('the house', () => {
  // That it knows nothing about the cards it can't see is in `game.test.ts`.
  it('only plays what it has', () => {
    for (let seed = 0; seed < 8; seed++) played(seed, [house(1, 6), house(2, 6)], (view, _, __, card) => expect(view.hand).toContain(card));
  });

  const wins = (rounds: number, one: (seed: number) => Player, two: (seed: number) => Player) => {
    let [won, draws] = [0, 0];
    for (let seed = 0; seed < rounds; seed++) {
      // Both play every pack once from either chair, so that nobody has the better cards for long.
      const side = seed % 2;
      const points = played(seed >> 1, side ? [two(seed), one(seed)] : [one(seed), two(seed)]);
      if (points[0] === points[1]) draws++;
      else if ((points[0] > points[1] ? 0 : 1) === side) won++;
    }
    return won / (rounds - draws);
  };
  it('beats somebody who plays anything', () => expect(wins(100, (s) => house(s, 20), (s) => guest(s + 7))).toBeGreaterThan(0.85));
  it('and also somebody who plays sensibly, but without thinking', () => expect(wins(200, (s) => house(s, 20), () => hasty)).toBeGreaterThan(0.53), 90_000);

  it('finds the best there is once the stock is gone, because then it can count', () => {
    /** What the first chair gets if everybody tries everything. Slow, and without any of the code it checks. */
    const best = (view: { dealer: number; trump: Card; plays: Card[] }, hands: Card[][]): number => {
      const { turn, points } = standing(view);
      if (turn < 0) return points[0];
      const all = hands[turn]!.map((c) => best({ ...view, plays: [...view.plays, c] }, hands.map((it) => it.filter((d) => d !== c))));
      return turn ? Math.min(...all) : Math.max(...all);
    };
    let many = 0;
    for (let seed = 0; seed < 40; seed++)
      played(seed, [house(seed, 2), house(seed + 1, 2)], (view, hands, left, card) => {
        if (left.length || view.plays.length < DRAWS * SEATS) return;
        many++;
        const { seat, hand, ...round } = view;
        const after = best({ ...round, plays: [...round.plays, card] }, hands.map((it) => it.filter((d) => d !== card)));
        expect(after).toBe(best({ ...round, plays: [...round.plays] }, hands));
      });
    expect(many).toBe(240);
  });

  it('takes a seven with the ace, and does not waste a trump on nothing', () => {
    const [clubs, hearts] = [39, 13];
    // Trumps are spades. Somebody has led the seven of hearts.
    expect(quick([hearts, 1, clubs + 1], hearts + 6, 0)).toBe(hearts);
    expect(quick([5, clubs + 1, clubs + 2], hearts + 3, 0)).toBe(clubs + 1);
  });

  it('thinks fast enough for a server that nobody pays for', () => {
    const view: View = { seat: 0, hand: [PACK[0]!, PACK[11]!, PACK[22]!], dealer: 1, trump: PACK[6]!, plays: [] };
    const from = performance.now();
    for (let i = 0; i < 10; i++) choose(view, dice(i));
    expect((performance.now() - from) / 10).toBeLessThan(150);
  });
});
