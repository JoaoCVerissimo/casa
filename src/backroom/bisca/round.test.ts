import { describe, expect, it } from 'vitest';
import { suit, type Card } from '../../games/patience/rules';
import { dice } from '../../lib/dice';
import { beats, PACK, worth } from '../sueca/round';
import { BEHIND, CARD, CARDS, DRAWS, gets, HAND, MOST, result, slots, standing, stock, TRICK, winners, type Round } from './round';

const [spade, heart, diamond] = [0, 13, 26];
const [ACE, TWO, THREE, SEVEN, QUEEN, KING] = [0, 1, 2, 6, 11, 12];
const shuffled = (random: () => number) => [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
const same = (a: readonly Card[], b: readonly Card[]) => a.length === b.length && a.every((c, i) => c === b[i]);
const sum = (cards: readonly Card[]) => cards.reduce((all, c) => all + worth(c), 0);

describe('a round of Bisca', () => {
  it('has forty cards with 120 points, and every one of them is in exactly one place at any moment', () => {
    // Somebody with a real pack in their hands plays along, and takes every card from where it lies. Nobody asks them for the rules.
    const random = dice(40);
    /** What was wrong, and where. Asking `expect` a few million times takes a minute. */
    const wrong: string[] = [];
    for (let game = 0; game < 6000; game++) {
      const pack = shuffled(random);
      const dealer = game % 2;
      const pile = [...pack];
      const hands: [Card[], Card[]] = [[], []];
      for (let i = 0; i < 3; i++) for (const seat of [1 - dealer, dealer]) hands[seat as 0 | 1].push(pile.shift()!);
      const trump = pile.shift()!;
      pile.push(trump);
      const heaps: [Card[], Card[]] = [[], []];
      const plays: Card[] = [];
      let [turn, led]: [number, Card | undefined] = [1 - dealer, undefined];
      for (;;) {
        const round: Round = { dealer, trump, plays };
        const now = standing(round);
        // What the code says, next to what lies on the real table.
        const won = winners(round);
        const look = (fine: boolean, what: string) => fine || wrong.push(`round ${game}, after ${plays.length} cards: ${what}`);
        for (const seat of [0, 1] as const) {
          const got = gets(dealer, won, seat).map((i) => pack[i]!);
          look(same(got.filter((c) => !plays.includes(c)), hands[seat]), `the hand of ${seat}`);
          look(same(slots(got, plays.filter((c) => got.includes(c))).filter((c) => c !== undefined).sort(), [...hands[seat]].sort()), `where ${seat} holds them`);
          look(now.points[seat] === sum(heaps[seat]) && now.taken[seat] === heaps[seat].length / 2, `what ${seat} has won`);
        }
        look(same(stock(won.length).map((i) => pack[i]!), pile), 'the stock');
        const all = [...hands.flat(), ...pile, ...heaps.flat(), ...(led === undefined ? [] : [led])];
        look(all.length === 40 && new Set(all).size === 40, 'forty of them');
        const over = !hands.flat().length;
        look(now.turn === (over ? -1 : turn), 'whose turn it is');
        if (over) break;
        const hand = hands[turn as 0 | 1];
        const [card] = hand.splice(Math.floor(random() * hand.length), 1) as [Card];
        plays.push(card);
        if (led === undefined) {
          [led, turn] = [card, 1 - turn];
          continue;
        }
        const takes = suit(card) === suit(led) ? beats(card, led, suit(trump)) : suit(card) === suit(trump);
        if (!takes) turn = 1 - turn;
        heaps[turn as 0 | 1].push(led, card);
        led = undefined;
        if (pile.length) for (const seat of [turn, 1 - turn]) hands[seat as 0 | 1].push(pile.shift()!);
      }
      const { points, winner } = result({ dealer, trump, plays });
      expect(wrong).toEqual([]);
      expect([points[0] + points[1], winner]).toEqual([120, sum(heaps[0]) > 60 ? 0 : sum(heaps[1]) > 60 ? 1 : null]);
    }
  }, 60_000);

  it('goes to the strongest card of the suit that was led, or to a trump, and nobody has to follow', () => {
    const winner = (trump: Card, ...plays: Card[]) => standing({ dealer: 0, trump, plays }).tricks[0]!.winner;
    // The second chair leads, because the first one has dealt.
    expect(winner(spade + TWO, heart + KING, heart + SEVEN)).toBe(0);
    expect(winner(spade + TWO, heart + SEVEN, heart + KING)).toBe(1);
    expect(winner(spade + TWO, heart + TWO, diamond + ACE)).toBe(1);
    expect(winner(spade + TWO, heart + ACE, spade + THREE)).toBe(0);
    expect(winner(spade + TWO, spade + QUEEN, spade + THREE)).toBe(1);
  });

  it('gives the card that was turned over to whoever loses the last trick before the stock is gone', () => {
    const won = Array.from({ length: DRAWS }, (_, i) => i % 2);
    expect(won.at(-1)).toBe(0);
    expect(gets(0, won, 1).at(-1)).toBe(6);
    expect(gets(0, won, 0)).toHaveLength(CARDS / 2);
    // After that, nobody gets anything any more.
    expect(gets(0, [...won, 1, 1], 1)).toEqual(gets(0, won, 1));
    expect(stock(DRAWS)).toEqual([]);
    expect(stock(0)).toHaveLength(CARDS - 2 * HAND);
  });

  it('keeps the cards somebody has where they are, and puts a new one where there is room', () => {
    expect(slots([1, 2, 3], [])).toEqual([1, 2, 3]);
    expect(slots([1, 2, 3], [2])).toEqual([1, undefined, 3]);
    expect(slots([1, 2, 3, 4], [2])).toEqual([1, 4, 3]);
    expect(slots([1, 2, 3, 4, 5], [2, 4, 1])).toEqual([undefined, 5, 3]);
  });

  it('never asks anybody to wait longer than for the cards they may be behind', () => expect(MOST).toBe(BEHIND * CARD + 4 * TRICK));
});
