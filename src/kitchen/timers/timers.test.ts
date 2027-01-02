import { describe, expect, it } from 'vitest';
import { waits } from '../sums/times';
import { face, goes, held, late, leftOf, loudly, made, more, next, over, ringing, sorted, spoken, swept, type Timers, typed } from './timers';

const MIN = 60_000;
const at = 1_800_000_000_000;

describe('a timer', () => {
  it('is right after the computer has slept', () => {
    const t = made('Simmer', 20 * MIN, at, 'Soup');
    expect(leftOf(t, at + 5 * MIN)).toBe(15 * MIN);
    // Nobody has asked in between.
    expect(over(t, at + 20 * MIN - 1)).toBe(false);
    expect(over(t, at + 20 * MIN)).toBe(true);
    expect(late(t, at + 50 * MIN)).toBe(30 * MIN);
    expect(leftOf(t, at + 50 * MIN)).toBe(0);
  });
  it('can be stopped, and goes on where it was', () => {
    const t = held(made('Bake', 10 * MIN, at), at + 4 * MIN);
    expect(leftOf(t, at + 999 * MIN)).toBe(6 * MIN);
    expect(over(t, at + 999 * MIN)).toBe(false);
    const on = goes(t, at + 100 * MIN);
    expect(leftOf(on, at + 101 * MIN)).toBe(5 * MIN);
    expect(held(on, at + 200 * MIN)).toBe(on);
  });
  it('can have a little more, even when it has rung', () => {
    const t = made('Bake', 10 * MIN, at);
    expect(leftOf(more(t, MIN, at + 4 * MIN), at + 4 * MIN)).toBe(7 * MIN);
    expect(leftOf(more({ ...t, heard: true }, MIN, at + 30 * MIN), at + 30 * MIN)).toBe(MIN);
    expect(more({ ...t, heard: true }, MIN, at + 30 * MIN).heard).toBe(false);
    expect(leftOf(more(held(t, at), MIN, at), at)).toBe(11 * MIN);
  });
});

describe('several timers', () => {
  const all: Timers = { a: made('A', 20 * MIN, at), b: made('B', 5 * MIN, at), c: held(made('C', MIN, at), at), d: { ...made('D', MIN, at), heard: true } };
  it('ring one after the other, until somebody has heard them', () => {
    expect(ringing(all, at)).toEqual([]);
    expect(ringing(all, at + 6 * MIN)).toEqual(['b']);
    expect(ringing(all, at + 20 * MIN)).toEqual(['a', 'b']);
    expect(next(all, at)).toBe(at + MIN);
    expect(next(all, at + 6 * MIN)).toBe(at + 20 * MIN);
    expect(next(all, at + 60 * MIN)).toBeNull();
  });
  it('are in the order somebody needs them', () => {
    // D has rung before B has, so both are on top. C stands still.
    expect(sorted(all, at + 6 * MIN).map(([id]) => id)).toEqual(['b', 'd', 'a', 'c']);
    expect(Object.keys(swept(all, at + 24 * 60 * MIN))).toEqual(['c']);
  });
});

describe('the face of a timer', () => {
  it('shows what is left, and nought only when it is over', () => {
    expect([face(0), face(1), face(1000), face(65_000), face(3_725_000), face(20 * MIN)]).toEqual(['0:00', '0:01', '0:01', '1:05', '1:02:05', '20:00']);
    expect(spoken(3_725_000)).toBe('1 hour 2 minutes 5 seconds');
  });
  it('understands what somebody types', () => {
    const all = ['12', '1,5', '12:30', '1:02:30', '1 h 30', 'half an hour', '20 minutos', '90 seconds'].map((t) => typed(t, waits)! / MIN);
    expect(all).toEqual([12, 1.5, 12.5, 62.5, 90, 30, 20, 1.5]);
    for (const t of ['', '0', 'soon', ':', '0:00', '-5']) expect(typed(t, waits), t).toBeNull();
  });

  it('get tired of ringing, but not on behalf of the next one', () => {
    const min = 60_000;
    const all = { rice: made('Rice', 10 * min, 0), fish: made('Fish', 20 * min, 0) };
    expect([9, 10, 12, 14, 20, 22, 24].map((m) => loudly(all, m * min))).toEqual([false, true, true, false, true, true, false]);
  });
});
