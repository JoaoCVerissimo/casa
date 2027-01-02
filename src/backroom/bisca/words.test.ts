import { describe, expect, it } from 'vitest';
import { dice } from '../../lib/dice';
import { PACK } from '../sueca/round';
import { standing, type Round } from './round';
import { left, outcome, score, standingOf, told } from './words';
import type { State } from './wire';

const [CK, H7, HA, S2] = [39 + 12, 13 + 6, 13, 1];
const state = (more: Partial<State> = {}): State => ({ table: 'k7mp2x', version: 1, me: 0, left: 0, phase: 'play', round: 1, chairs: [{ name: 'Ana', away: false }, null], dealer: 0, trump: H7, plays: [], got: [], bound: -1, score: [0, 0], matches: [0, 0], won: null, news: [], ...more });
const says = (s: State, more: Partial<Parameters<typeof standingOf>[1]> = {}) => {
  const round = { dealer: s.dealer, trump: s.trump, plays: s.plays };
  return standingOf(s, { round, now: standing(round), mine: false, full: false, swept: 0, drawn: undefined, over: false, done: true, ...more });
};

describe('what it says at the table for Bisca', () => {
  it('names the card on the table, the one somebody has drawn, and whoever it is up to', () => {
    expect(says(state())).toBe('You deal. Trumps are hearts, by the seven of hearts. The butler is thinking.');
    expect(says(state({ plays: [CK] }), { mine: true })).toBe('Your turn. On the table: the king of clubs. You can play anything.');
    expect(says(state({ plays: [CK] }), { done: false })).toBe('The butler plays the king of clubs.');
    expect(says(state({ plays: [CK, HA] }), { full: true })).toBe('The trick goes to you.');
    expect(says(state({ plays: [CK, HA] }), { swept: 1, drawn: S2, mine: true })).toBe('Your turn. You have drawn the two of spades. You lead, with any card you like.');
    expect(says(state({ plays: [CK, S2] }), { swept: 1, drawn: HA })).toBe('The trick goes to the butler. You have drawn the ace of hearts. The butler is thinking.');
  });

  it('says what is left to draw, as long as there is anything', () => {
    expect(left(H7, 0)).toBe('34 cards are left to draw. The last one is the seven of hearts.');
    expect(left(H7, 16)).toBe('Two cards are left: one that nobody knows, and the seven of hearts. Whoever wins this trick gets the first one.');
    expect(left(H7, 17)).toBe('The stock is gone, so nobody draws any more.');
    expect(left(H7, 20)).toBe('');
  });

  it('counts a round the way anybody would', () => {
    const random = dice(3);
    for (let i = 0; i < 40; i++) {
      const plays = [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
      const round: Round = { dealer: i % 2, trump: plays[7]!, plays };
      const { points: [a, b] } = standing(round);
      expect(outcome(state(), round)).toBe(a === b ? 'Sixty points each, so nobody wins.' : a > b ? `You have ${a} of the 120 points, and that is worth a game.` : `The butler has ${b} of the 120 points, and that is worth a game.`);
    }
  });

  it('puts whoever reads it first', () => {
    expect(score(state())).toBe('Nobody has won a game yet. Four games win the match.');
    expect(score(state({ score: [1, 3] }))).toBe('You: one game. The butler: three games. Four games win the match.');
    expect(score(state({ score: [1, 3], me: 1, chairs: [{ name: 'Ana', away: false }, { name: 'Rui', away: false }] }))).toBe('You: three games. Ana: one game. Four games win the match.');
    expect(told({ n: 1, who: 'Ana', what: 'leaves', much: 0 }, 'Ana')).toBe('You get up and leave.');
    expect(told({ n: 1, who: 'Rui', what: 'late', much: 0 }, 'Ana')).toBe('Rui does not answer in time. The house goes on.');
  });
});
