import { describe, expect, it } from 'vitest';
import type { Launch } from '../live/launches';
import { brief, clock, landed, when } from './launches';

describe('the countdown', () => {
  it('has the hours, minutes and seconds, and the days only if there are any', () => {
    expect(clock(0)).toBe('00:00:00');
    expect(clock(59.9)).toBe('00:00:59');
    expect(clock(3600 + 23 * 60 + 5)).toBe('01:23:05');
    expect(clock(86_400)).toBe('1 d 00:00:00');
    expect(clock(12 * 86_400 + 3661)).toBe('12 d 01:01:01');
  });
  it('counts the time since then the same way', () => {
    expect(clock(-75)).toBe('00:01:15');
  });
  it('says shortly when something happens', () => {
    expect(brief(0)).toBe('0:00');
    expect(brief(-2280)).toBe('−38:00');
    expect(brief(146)).toBe('+2:26');
    expect(brief(3 * 3600 + 62)).toBe('+3:01:02');
  });
});

describe('when it flies', () => {
  const at = (sure: Launch['sure'], net: number) => when({ sure, net } as Launch);
  it('is as exact as anybody knows', () => {
    // Midnight in Greenwich on the first of the month means no more than that month, wherever somebody reads it.
    const net = Date.UTC(2027, 0, 1);
    expect(at('day', net)).toBe('Friday 1 January');
    expect(at('later', net)).toBe('January 2027');
    expect(at('time', Date.UTC(2027, 0, 1, 12))).toMatch(/^Friday,? 1 January at \d\d:00$/);
  });
});

describe('a booster', () => {
  const one = { name: 'B1095', flight: 10, where: 'A Ship' } as Launch['boosters'][number];
  it('comes back, or it does not', () => {
    expect(landed({ ...one, back: true }, true)).toBe('B1095, on flight number 10. It came back (A Ship).');
    expect(landed({ ...one, back: false }, true)).toBe('B1095, on flight number 10. It did not come back.');
  });
  it('is supposed to, as long as nobody has said how it went', () => {
    expect(landed({ ...one, back: null }, false)).toBe('B1095, on flight number 10. It is supposed to come back (A Ship).');
    expect(landed({ ...one, back: null }, true)).toBe('B1095, on flight number 10. Nobody has said yet whether it came back.');
  });
  it('has no name, no past and no way back sometimes', () => {
    expect(landed({ name: '', flight: 1, back: undefined } as unknown as Launch['boosters'][number], false)).toBe('The booster, on its first flight. Nobody expects it back.');
  });
});
