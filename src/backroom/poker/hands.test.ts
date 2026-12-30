import { describe, expect, it } from 'vitest';
import { cards } from '../../../test/poker';
import { best, cardName, five, handName } from './hands';

const named = (text: string) => handName(best(cards(text)).worth);

describe('what a hand is worth', () => {
  it('fits what everybody has counted, for every one of the 2,598,960 there are', () => {
    // https://en.wikipedia.org/wiki/Poker_probability has the same numbers.
    const many = new Array<number>(9).fill(0);
    const hand = [0, 0, 0, 0, 0];
    for (hand[0] = 0; hand[0] < 48; hand[0]++)
      for (hand[1] = hand[0] + 1; hand[1] < 49; hand[1]++)
        for (hand[2] = hand[1] + 1; hand[2] < 50; hand[2]++)
          for (hand[3] = hand[2] + 1; hand[3] < 51; hand[3]++)
            for (hand[4] = hand[3] + 1; hand[4] < 52; hand[4]++) many[Math.floor(five(hand) / 15 ** 5)]!++;
    expect(many).toEqual([1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
  }, 60_000);

  it('goes up, from nothing to the best there is', () => {
    const all = ['7s 5h 4d 3c 2s', 'As Kh Qd Jc 9s', '2s 2h 3d 4c 5s', 'As Ah 2d 3c 4s', 'As Ah 2d 3c 5s', '3s 3h 2d 2c 4s', 'As Ah Kd Kc Qs', '2s 2h 2d 3c 4s', 'As 2h 3d 4c 5s', '2s 3h 4d 5c 6s', '10s Jh Qd Kc As',
      '2s 3s 4s 5s 7s', '2s 2h 2d 3c 3s', '3s 3h 3d 2c 2s', '2s 2h 2d 2c 3s', '2s 2h 2d 2c 4s', 'As 2s 3s 4s 5s', '2h 3h 4h 5h 6h', '10d Jd Qd Kd Ad'].map((it) => five(cards(it)));
    expect(all).toEqual([...all].sort((a, b) => a - b));
    expect(new Set(all).size).toBe(all.length);
  });

  it('does not care about suits, nor about who holds the cards', () => {
    expect(five(cards('As Kh Qd Jc 9s'))).toBe(five(cards('9h Jd Qs Ad Kc')));
    // The kicker of one of them is lower than all five on the table.
    expect(best(cards('As Ah Kd Qc Js 2s 3d')).worth).toBe(best(cards('As Ah Kd Qc Js 4s 9d')).worth);
  });

  it('takes the best five out of seven', () => {
    expect(best(cards('As Ks 2h 7s 9s 4s 4d'))).toMatchObject({ cards: cards('As Ks 7s 9s 4s') });
    // Three pairs are two pairs, and the highest card that is left.
    expect(best(cards('Ks Kh 9d 9c 4s 4d Ah')).worth).toBe(five(cards('Ks Kh 9d 9c Ah')));
    // Two threes are a full house.
    expect(named('7s 7h 7d Qc Qs Qd 2h')).toBe('a full house, queens and sevens');
    // The straight that counts is the high one, and an ace does not go around the corner.
    expect(named('As 2h 3d 4c 5s 6d Kh')).toBe('a straight up to the six');
    expect(named('Qs Kh Ad 2c 3s 9d 7h')).toBe('an ace as the highest card');
    // A straight and a flush do not have to be the same five cards.
    expect(named('5s 6s 7s 8s 9h Ks 2d')).toBe('a flush up to the king');
  });

  it.each([
    ['Ks 9h 7d 4c 2s', 'a king as the highest card'], ['6s 6h 7d 4c 2s', 'a pair of sixes'], ['Ks Kh 7d 7c 2s', 'two pairs, kings and sevens'], ['3s 3h 3d 7c 2s', 'three threes'], ['5s 4h 3d 2c As', 'a straight up to the five'],
    ['As 9s 7s 4s 2s', 'a flush up to the ace'], ['2s 2h Ad Ac 2d', 'a full house, twos and aces'], ['Js Jh Jd Jc 2s', 'four jacks'], ['9c 8c 7c 6c 5c', 'a straight flush up to the nine'], ['Ah Kh Qh Jh 10h', 'a royal flush'],
  ])('calls %s “%s”', (text, name) => expect(named(text)).toBe(name));

  it('knows every card by its name', () => {
    expect(cards('As 10h Qd 2c').map(cardName)).toEqual(['ace of spades', 'ten of hearts', 'queen of diamonds', 'two of clubs']);
    expect(new Set(Array.from({ length: 52 }, (_, i) => cardName(i))).size).toBe(52);
  });
});
