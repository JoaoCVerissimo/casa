import { describe, expect, it } from 'vitest';
import { standing, type Round } from './round';
import { follows, many, outcome, score, standingOf, told, type Seen } from './words';
import type { Chair, State } from './wire';

const chair = (name: string, away = false): Chair => ({ name, away });
const at = (more: Partial<State>): State => ({
  table: 'k7mp2x', version: 3, phase: 'play', round: 1, chairs: [chair('Ana'), null, chair('Rui'), null], me: 0, left: 0, dealer: 0, trump: 13, plays: [], hand: [], bound: 0,
  score: [0, 0], matches: [0, 0], extra: 0, won: null, news: [], ...more,
});
const says = (state: State, more: Partial<Seen> = {}) => {
  const round: Round = { dealer: state.dealer, trump: state.trump, plays: state.plays };
  return standingOf(state, { round, now: standing(round), hand: state.hand, mine: false, full: false, over: false, done: true, ...more });
};
/** Every card of a round in which one side takes all the tricks, or the points somebody wants. The one to the right of the dealer leads. */
const round = (ours: number): Round => {
  // Nobody has to follow anything here, so the cards can be any that make the sum: aces are worth 11, sevens 10, and so on.
  const all = [0, 1, 2, 3].flatMap((s) => [0, 6, 12, 10, 11, 5, 4, 3, 2, 1].map((r) => s * 13 + r));
  return { dealer: 3, trump: all[0]!, plays: ours === 120 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((i) => [all[i]!, all[10 + i]!, all[20 + i]!, all[30 + i]!]) : [] };
};

describe('how things are at a table for Sueca', () => {
  it('begins with who is there', () => {
    const before = { phase: 'before', round: 0, dealer: -1, trump: -1 } as const;
    expect(says(at({ ...before, me: -1 }))).toBe('Ana and Rui are at this table. There is room for you.');
    expect(says(at({ ...before, me: -1, chairs: [chair('Ana'), null, null, null] }))).toBe('Ana is at this table. There is room for you.');
    expect(says(at({ ...before, me: -1, chairs: ['Ana', 'Rui', 'Eva', 'Tom'].map((n) => chair(n)) }))).toBe('Ana, Rui, Eva and Tom are at this table.');
    expect(says(at({ ...before, me: -1, chairs: [null, null, null, null] }))).toBe('Nobody is at this table any more.');
    expect(says(at({ ...before, chairs: [chair('Ana'), null, null, null] }))).toBe('Nobody else is here yet. The house plays wherever nobody sits, so you can deal whenever you like.');
    expect(says(at(before))).toBe('Whoever wants to can deal.');
    expect(says(at({ ...before, chairs: [chair('Ana', true), null, null, null] }))).toBe('The house plays for you until you are back.');
  });

  it('says whose turn it is, and what they may do', () => {
    expect(says(at({}))).toBe('You deal. Trumps are hearts, by the ace of hearts. The gardener is thinking.');
    expect(says(at({ dealer: 1 }))).toBe('The gardener deals. Trumps are hearts, by the ace of hearts. Rui is thinking.');
    expect(says(at({ dealer: 3, hand: [0, 13] }), { mine: true })).toBe('Your turn. You lead, with any card you like.');
    expect(says(at({ dealer: 2, plays: [1], hand: [0, 13] }), { mine: true })).toBe('Your turn. You have to follow suit: spades. On the table: the two of spades.');
    expect(says(at({ dealer: 2, plays: [40], hand: [0, 13] }), { mine: true })).toBe('Your turn. You have no clubs, so you can play anything. On the table: the two of clubs.');
    expect(follows([0], 1)).toBe('You have to follow suit: spades.');
  });

  it('says what has just been played, and who takes the trick', () => {
    // The gardener leads the king of spades, Rui has the ace.
    const plays = [12, 0, 2, 1];
    expect(says(at({ plays: plays.slice(0, 1) }))).toBe('The gardener plays the king of spades. Rui is thinking.');
    expect(says(at({ plays: plays.slice(0, 1) }), { done: false })).toBe('The gardener plays the king of spades.');
    expect(says(at({ dealer: 3, plays: [12] }))).toBe('You play the king of spades. The gardener is thinking.');
    expect(says(at({ plays }), { full: true })).toBe('The trick goes to Rui.');
    expect(says(at({ plays }))).toBe('The trick goes to Rui. Rui is thinking.');
    expect(says(at({ plays: [0, 12, 2, 1] }), { full: true })).toBe('The trick goes to the gardener.');
  });

  it('says who has won, and what for', () => {
    const all = round(120);
    expect(standing(all).taken).toEqual([10, 0]);
    expect(outcome(at({ won: 0 }), all)).toBe('Rui and you have all ten tricks, and that is the match.');
    expect(says(at({ ...all, plays: [...all.plays], phase: 'over', won: 0 }), { over: true })).toBe('Rui and you have all ten tricks, and that is the match. The next match begins in a moment.');
    expect(outcome(at({ me: 1, won: 0, chairs: [chair('Ana'), chair('Eva'), null, null] }), all)).toBe('Ana and the butler have all ten tricks, and that is the match.');
    expect(outcome(at({}), round(0))).toBe('Sixty points each, so nobody wins. The next round is worth one more.');
    expect(outcome(at({ extra: 1 }), round(0))).toBe('Sixty points each, so nobody wins. The next round is worth two more.');
  });

  it('keeps the score, one’s own side first', () => {
    expect(score(at({}))).toBe('Nobody has won a game yet. Four win the match.');
    expect(score(at({ score: [1, 2] }))).toBe('Rui and you: one game. The gardener and the driver: two games. Four win the match.');
    expect(score(at({ me: 1, chairs: [null, chair('Eva'), null, null], score: [0, 3] }))).toBe('The driver and you: three games. The cook and the butler: no games. Four win the match.');
    expect(score(at({ me: -1, score: [1, 0] }))).toBe('Ana and Rui: one game. The gardener and the driver: no games. Four win the match.');
    expect([many(1, 'match', 'matches'), many(2, 'match', 'matches'), many(74, 'point')]).toEqual(['one match', 'two matches', '74 points']);
  });

  it.each([
    ['sits', 'Ana sits down.', 'You sit down.'], ['moves', 'Ana takes another chair.', 'You take another chair.'], ['leaves', 'Ana gets up and leaves.', 'You get up and leave.'],
    ['late', 'Ana does not answer in time. The house goes on.', 'You do not answer in time. The house goes on.'],
  ] as const)('says that somebody %s, and that it was you', (what, they, you) => {
    expect(told({ n: 1, who: 'Ana', what, much: 0 }, 'Rui')).toBe(they);
    expect(told({ n: 1, who: 'Ana', what, much: 0 }, 'Ana')).toBe(you);
    expect(told({ n: 1, who: '', what: 'deal', much: 3 }, '')).toBe('Round 3.');
  });
});
