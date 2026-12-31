import { describe, expect, it } from 'vitest';
import { suit } from '../../games/patience/rules';
import { dice } from '../../lib/dice';
import { choose, imagine, quick, type View } from './house';
import { legal, PACK, sideOf, standing } from './round';

type Player = (view: View) => number;
/** Plays a round, and says how many points each side has. `look` sees everything on the way. */
function played(seed: number, players: Player[], look: (view: View, hands: number[][], card: number) => void = () => {}): [number, number] {
  const random = dice(seed);
  const pack = [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
  const hands = [0, 1, 2, 3].map((i) => pack.slice(i * 10, i * 10 + 10));
  const dealer = seed % 4;
  const round = { dealer, trump: hands[dealer]![9]!, plays: [] as number[] };
  for (let { turn } = standing(round); turn >= 0; { turn } = standing(round)) {
    const view = { ...round, plays: [...round.plays], seat: turn, hand: [...hands[turn]!] };
    const card = players[turn]!(view);
    look(view, hands, card);
    hands[turn]!.splice(hands[turn]!.indexOf(card), 1);
    round.plays.push(card);
  }
  return standing(round).points;
}
const ledIn = ({ plays }: View) => (plays.length % 4 ? plays[plays.length - (plays.length % 4)] : undefined);
const house = (seed: number, tries?: number): Player => {
  const random = dice(seed);
  return (view) => choose(view, random, tries);
};
const guest = (seed: number): Player => {
  const random = dice(seed);
  return (view) => {
    const may = legal(view.hand, ledIn(view));
    return may[Math.floor(random() * may.length)]!;
  };
};
const hasty: Player = ({ hand, plays, trump }) => quick(hand, plays.length % 4 ? plays.slice(-(plays.length % 4)) : [], suit(trump));

describe('what the house imagines', () => {
  it('fits to everything anybody on that chair can know', () => {
    const random = dice(5);
    for (let seed = 0; seed < 30; seed++)
      played(seed, [guest(seed), guest(seed + 1), guest(seed + 2), guest(seed + 3)], (view, hands) => {
        const lies = imagine(view, random)();
        expect(lies[view.seat]).toEqual(view.hand);
        // Everybody has as many cards as they really have, and nobody has one that has been played.
        expect(lies.map((it) => it.length)).toEqual(hands.map((it) => it.length));
        expect([...lies.flat(), ...view.plays].sort((a, b) => a - b)).toEqual([...PACK].sort((a, b) => a - b));
        // The card that was turned over is still where everybody has seen it.
        if (!view.plays.includes(view.trump)) expect(lies[view.dealer]).toContain(view.trump);
      });
  });
  it('and nobody gets a suit that they could not follow', () => {
    const random = dice(6);
    let known = 0;
    for (let seed = 0; seed < 30; seed++)
      played(seed, [guest(seed), guest(seed + 1), guest(seed + 2), guest(seed + 3)], (view) => {
        const lies = imagine(view, random)();
        for (const { first, cards } of standing(view).tricks)
          cards.forEach((c, i) => {
            const led = suit(cards[0]!);
            if (suit(c) === led || (first + i) % 4 === view.seat) return;
            known++;
            expect(lies[(first + i) % 4]!.filter((it) => suit(it) === led)).toEqual([]);
          });
      });
    expect(known).toBeGreaterThan(100);
  });
});

describe('the house', () => {
  it('only plays what it may', () => {
    for (let seed = 0; seed < 12; seed++) played(seed, [house(1, 4), house(2, 4), house(3, 4), house(4, 4)], (view, _, card) => expect(legal(view.hand, ledIn(view))).toContain(card));
  });

  const wins = (rounds: number, players: (seed: number) => Player[]) => {
    let [won, draws] = [0, 0];
    for (let seed = 0; seed < rounds; seed++) {
      // They change sides after every round, so that nobody has the better cards for long.
      const all = players(seed);
      const side = seed % 2;
      const points = played(seed >> 1, side ? [all[1]!, all[0]!, all[3]!, all[2]!] : all);
      if (points[0] === points[1]) draws++;
      else if ((points[0] > points[1] ? 0 : 1) === side) won++;
    }
    return won / (rounds - draws);
  };
  it('beats somebody who plays anything', () => expect(wins(60, (s) => [house(s, 12), guest(s + 7), house(s + 1, 12), guest(s + 8)])).toBeGreaterThan(0.65));
  it('and also somebody who plays sensibly, but without thinking', () => expect(wins(120, (s) => [house(s, 12), hasty, house(s + 1, 12), hasty])).toBeGreaterThan(0.52));

  it('thinks fast enough for a server that nobody pays for', () => {
    const view: View = { seat: 0, hand: PACK.filter((_, i) => i % 4 === 0), dealer: 3, trump: PACK[1]!, plays: [] };
    const from = performance.now();
    for (let i = 0; i < 10; i++) choose(view, dice(i));
    // The first card of a round is the hardest one. This computer needs about 10 milliseconds for it.
    expect((performance.now() - from) / 10).toBeLessThan(150);
  });

  it('gives its partner the points, and not the others', () => {
    // Across the table lies the ace of trumps, and it is the last one to play: the seven of diamonds goes in there.
    const [as, qh, h2, d7, c2] = [0, 13 + 11, 13 + 1, 26 + 6, 39 + 1];
    expect(quick([d7, c2], [qh, as, h2], 0)).toBe(d7);
    expect(quick([d7, c2], [as, qh, h2], 0)).toBe(c2);
  });
});
