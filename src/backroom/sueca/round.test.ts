import { describe, expect, it } from 'vitest';
import { called } from '../../games/patience/rules';
import { dice } from '../../lib/dice';
import { beats, CARD, isCard, legal, next, PACK, power, result, sideOf, showing, standing, TRICK, worth, type Round } from './round';

/** `As 7h Kd`: ace of spades, seven of hearts, king of diamonds. */
const cards = (text: string): number[] => text.split(' ').map((it) => 'shdc'.indexOf(it.at(-1)!) * 13 + ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(it.slice(0, -1)));
const card = (text: string) => cards(text)[0]!;

/** Somebody deals, and everybody plays anything they may. */
function any(seed: number): { round: Round; hands: number[][] } {
  const random = dice(seed);
  const pack = [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
  const hands = [0, 1, 2, 3].map((i) => pack.slice(i * 10, i * 10 + 10));
  const dealer = Math.floor(random() * 4);
  const round = { dealer, trump: hands[dealer]![0]!, plays: [] as number[] };
  const left = hands.map((it) => [...it]);
  for (let turn = standing(round).turn; turn >= 0; turn = standing(round).turn) {
    const led = round.plays.length % 4 ? round.plays[round.plays.length - (round.plays.length % 4)] : undefined;
    const may = legal(left[turn]!, led);
    const c = may[Math.floor(random() * may.length)]!;
    left[turn]!.splice(left[turn]!.indexOf(c), 1);
    round.plays.push(c);
  }
  return { round, hands };
}

describe('the pack', () => {
  it('has 40 cards and 120 points, and no eight, nine or ten', () => {
    expect(new Set(PACK).size).toBe(40);
    expect(PACK.reduce((sum, c) => sum + worth(c), 0)).toBe(120);
    expect(PACK.filter((c) => /eight|nine|ten/.test(called(c)))).toEqual([]);
    expect([isCard(card('7h')), isCard(card('8h')), isCard(-1), isCard('7h'), isCard(undefined)]).toEqual([true, false, false, false, false]);
  });
  it('goes ace, seven, king, jack, queen, and then down from six', () => {
    const row = cards('Ah 7h Kh Jh Qh 6h 5h 4h 3h 2h');
    expect(row.map(power)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(row.map(worth)).toEqual([11, 10, 4, 3, 2, 0, 0, 0, 0, 0]);
  });
});

describe('a trick', () => {
  const [spades, hearts] = [0, 1];
  it('goes to the best card of the suit that was led, or to the best trump', () => {
    expect(beats(card('7h'), card('Kh'), spades)).toBe(true);
    expect(beats(card('Qh'), card('Jh'), spades)).toBe(false);
    expect(beats(card('Ad'), card('2h'), spades)).toBe(false);
    expect(beats(card('2s'), card('Ah'), spades)).toBe(true);
    expect(beats(card('Ah'), card('2s'), spades)).toBe(false);
    expect(beats(card('3h'), card('2h'), hearts)).toBe(true);
  });
  it('has to be followed by whoever can, and nobody else', () => {
    const hand = cards('Ah 2h 7s');
    expect(legal(hand, undefined)).toEqual(hand);
    expect(legal(hand, card('Kh'))).toEqual(cards('Ah 2h'));
    expect(legal(hand, card('Kd'))).toEqual(hand);
  });
  it('begins to the right of the dealer, and then with whoever has won', () => {
    const round = { dealer: 1, trump: card('4s'), plays: [] as number[] };
    expect(standing(round).turn).toBe(2);
    round.plays = cards('Kh 2h Ah');
    expect(standing(round)).toMatchObject({ turn: 1, taken: [0, 0], tricks: [{ first: 2, winner: 0 }] });
    round.plays = cards('Kh 2h Ah 3s');
    expect(standing(round)).toMatchObject({ turn: 1, taken: [0, 1], points: [0, 15], tricks: [{ first: 2, winner: 1 }] });
  });
});

describe('a round', () => {
  it('gives away 120 points, whatever anybody plays', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { round } = any(seed);
      const { points, taken, tricks, turn } = standing(round);
      expect([points[0] + points[1], taken[0] + taken[1], tricks.length, turn]).toEqual([120, 10, 10, -1]);
      expect(new Set(round.plays).size).toBe(40);
      const { side, games } = result(round);
      expect(side === null ? points[0] : Math.max(...points)).toSatisfy((n: number) => (side === null ? n === 60 : games === 1 ? n > 60 && n <= 90 : n > 90));
      if (side !== null) expect(points[side]).toBeGreaterThan(60);
    }
  });

  it('is worth one game from 61, two from 91, and the match for all ten tricks', () => {
    // The first seat has all the trumps.
    const spades = cards('As 7s Ks Js Qs 6s 5s 4s 3s 2s');
    const others = ['h', 'd', 'c'].map((s) => cards(`A${s} 7${s} K${s} J${s} Q${s} 6${s} 5${s} 4${s} 3${s} 2${s}`));
    const all = { dealer: 3, trump: spades[0]!, plays: spades.flatMap((c, i) => [c, ...others.map((o) => o[i]!)]) };
    expect(result(all)).toEqual({ side: 0, games: 4, points: [120, 0], taken: [10, 0] });
    expect(result(all, 2).games).toBe(4);
  });
  it('is worth one more after a draw, for whoever wins the next one', () => {
    let [one, two, draw] = [0, 0, 0];
    for (let seed = 0; seed < 4000 && !(one && two && draw); seed++) {
      const { round } = any(seed);
      const [plain, more] = [result(round), result(round, 1)];
      if (plain.side === null) {
        draw++;
        expect([plain.games, more.games]).toEqual([0, 0]);
      } else if (plain.taken[plain.side] < 10) {
        if (plain.games === 1) one++;
        else two++;
        expect(more.games).toBe(plain.games + 1);
      }
    }
    expect(Math.min(one, two, draw)).toBeGreaterThan(0);
  });
});

it('goes around to the right, and whoever sits across the table is on the same side', () => {
  expect([0, 1, 2, 3].map(next)).toEqual([1, 2, 3, 0]);
  expect([0, 1, 2, 3].map(sideOf)).toEqual([0, 1, 0, 1]);
});

it('takes a moment to look at, and longer when a trick is full', () => {
  expect([0, 1, 2, 3, 4, 7].map(showing)).toEqual([CARD, CARD, CARD, CARD + TRICK, CARD, CARD + TRICK]);
});
