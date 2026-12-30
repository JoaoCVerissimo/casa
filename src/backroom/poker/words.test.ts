import { describe, expect, it } from 'vitest';
import { cards } from '../../../test/poker';
import { best } from './hands';
import { holding, listed, standing, told } from './words';
import type { Chair, State } from './wire';

const chair = (name: string, more: Partial<Chair> = {}): Chair => ({ name, chips: 990, bet: 0, plays: true, folded: false, away: false, cards: [], bought: 1, ...more });
const at = (more: Partial<State>): State => ({
  table: 'k7mp2x', version: 3, phase: 'play', hand: 1, step: 1, chairs: [chair('Ana'), chair('Rui'), chair('Eva'), null, null, null], me: 0, button: 0, turn: 1, left: 9000, board: [], pot: 15, may: null, won: [], news: [], ...more,
});
const worth = (text: string) => best(cards(text)).worth;

describe('what somebody has done', () => {
  it.each([
    ['fold', 0, 'Ana folds.', 'You fold.'], ['check', 0, 'Ana checks.', 'You check.'], ['call', 20, 'Ana calls 20.', 'You call 20.'], ['bet', 40, 'Ana bets 40.', 'You bet 40.'],
    ['raise', 1200, 'Ana raises to 1,200.', 'You raise to 1,200.'], ['all in', 500, 'Ana is all in with 500.', 'You are all in with 500.'], ['small', 5, 'Ana puts in the small blind, 5.', 'You put in the small blind, 5.'],
    ['sits', 0, 'Ana sits down.', 'You sit down.'], ['leaves', 0, 'Ana gets up and leaves.', 'You get up and leave.'], ['late', 0, 'Ana does not answer in time.', 'You do not answer in time.'],
    ['back', 90, 'Ana gets 90 back that nobody has matched.', 'You get 90 back that nobody has matched.'], ['buys', 1000, 'Ana gets another 1,000.', 'You get another 1,000.'], ['wins', 30, 'Ana wins 30.', 'You win 30.'],
  ] as const)('says that somebody %ss, and that it was you', (what, much, they, you) => {
    expect(told({ n: 1, who: 'Ana', what, much }, 'Rui')).toBe(they);
    expect(told({ n: 1, who: 'Ana', what, much }, 'Ana')).toBe(you);
  });
  it('says what nobody has done as well', () => {
    expect((['deal', 'flop', 'turn', 'river'] as const).map((what) => told({ n: 1, who: '', what, much: 12 }, ''))).toEqual(['Hand 12.', 'The first three cards.', 'The fourth card.', 'The last card.']);
  });
});

describe('how things are', () => {
  it('begins with who is there', () => {
    const before = { phase: 'before', turn: -1 } as const;
    expect(standing(at({ ...before, me: -1 }))).toBe('Ana, Rui and Eva are at this table. There is room for you.');
    expect(standing(at({ ...before, me: -1, chairs: ['Ana', 'Rui', 'Eva', 'Tom', 'Zoe', 'Ian'].map((n) => chair(n)) }))).toBe('Ana, Rui, Eva, Tom, Zoe and Ian are at this table.');
    expect(standing(at({ ...before, chairs: [chair('Ana'), null] }))).toBe('Nobody else is here yet.');
    expect(standing(at({ ...before, chairs: [chair('Ana'), chair('Rui')] }))).toBe('There are two of you. Whoever wants to can deal.');
    expect(standing(at(before))).toBe('There are three of you. Whoever wants to can deal.');
    expect(standing(at({ ...before, chairs: [chair('Ana'), chair('Rui', { away: true })] }))).toBe('Nobody else is playing at the moment.');
    expect(standing(at({ ...before, chairs: [chair('Ana', { chips: 0, away: true }), chair('Rui')] }))).toBe('You have no chips left. There are more where those came from.');
    expect(standing(at({ ...before, chairs: [chair('Ana', { away: true }), chair('Rui')] }))).toBe('You are sitting this one out.');
  });

  it('says whose turn it is, and what has happened before that', () => {
    expect(standing(at({}))).toBe('Rui is thinking.');
    expect(standing(at({ news: [{ n: 1, who: 'Eva', what: 'big', much: 10 }], may: { owes: 10, raise: null } }))).toBe('Your turn. It takes 10 chips to stay in.');
    expect(standing(at({ news: [{ n: 1, who: 'Eva', what: 'raise', much: 60 }, { n: 2, who: 'Ana', what: 'call', much: 60 }], may: { owes: 1, raise: null } }))).toBe('Eva raises to 60. Your turn. It takes one chip to stay in.');
    expect(standing(at({ may: { owes: 0, raise: null } }))).toBe('Your turn. You can check.');
    expect(standing(at({ chairs: [chair('Ana', { plays: false }), chair('Rui'), chair('Eva')] }))).toBe('Rui is thinking. You get cards with the next hand.');
  });

  it('says who has won, and with what', () => {
    const over = { phase: 'over', turn: -1 } as const;
    expect(standing(at({ ...over, won: [{ seat: 1, chips: 25, worth: -1, cards: [] }] }))).toBe('Rui wins 25 chips. Everybody else has folded.');
    expect(standing(at({ ...over, won: [{ seat: 0, chips: 370, worth: worth('As Ah Kd Kc 2s'), cards: [] }] }))).toBe('You win 370 chips with two pairs, aces and kings.');
    const same = worth('As Kh Qd Jc 10s');
    expect(standing(at({ ...over, won: [{ seat: 0, chips: 38, worth: same, cards: [] }, { seat: 1, chips: 37, worth: same, cards: [] }] }))).toBe('Rui and you win 37 and 38 chips with a straight up to the ace.');
    expect(standing(at({ ...over, won: [{ seat: 2, chips: 800, worth: worth('2s 2h Kd Qc 9s'), cards: [] }, { seat: 1, chips: 450, worth: same, cards: [] }] }))).toBe('Rui wins 450 chips with a straight up to the ace. Eva wins 800 chips with a pair of twos.');
  });

  it('says what you hold, once there is something on the table', () => {
    const chairs = [chair('Ana', { cards: cards('As Kh') }), chair('Rui')];
    expect(holding(at({ chairs }))).toBe('');
    expect(holding(at({ chairs, board: cards('Ad 9c 4s') }))).toBe('a pair of aces');
    expect(holding(at({ chairs, me: -1, board: cards('Ad 9c 4s') }))).toBe('');
  });

  it('puts names together the way people do', () => expect([listed([]), listed(['Ana']), listed(['Ana', 'Rui']), listed(['Ana', 'Rui', 'Eva'])]).toEqual(['', 'Ana', 'Ana and Rui', 'Ana, Rui and Eva']));
});
