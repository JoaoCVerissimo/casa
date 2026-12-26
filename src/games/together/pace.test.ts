import { describe, expect, it } from 'vitest';
import { later, pace } from './pace';

const there = { waiting: true, hidden: false };
/** How many questions somebody asks who sits there for so many seconds, while the other one moves every `every` seconds. */
function asked(long: number, every: number, how = there): number {
  let many = 0;
  for (let t = 0; t < long; many++) {
    const wait = pace(t % every, how);
    if (wait === null) return many;
    t += wait;
  }
  return many;
}

describe('asking whether somebody has moved', () => {
  it('is quick while both are playing, and takes its time when nothing happens', () => {
    expect(pace(0, there)).toBe(2);
    const all = [0, 60, 300, 1200, 3600, 7000].map((quiet) => pace(quiet, there)!);
    expect(all).toEqual([...all].sort((a, b) => a - b));
    expect(pace(3 * 3600, there)).toBeNull();
  });

  it('is slower for whoever is looking at something else, or has to move themselves', () => {
    expect(pace(0, { waiting: true, hidden: true })).toBe(15);
    expect(pace(0, { waiting: false, hidden: false })).toBe(15);
    expect(pace(3000, { waiting: false, hidden: true })).toBe(60);
  });

  it('ends at some point, even if somebody has forgotten to close the page', () => {
    expect(asked(Infinity, Infinity)).toBeLessThan(400);
    expect(asked(Infinity, Infinity, { waiting: true, hidden: true })).toBeLessThan(250);
  });

  it('leaves room for 200 hours of chess in a month before the database has had enough', () => {
    // Somebody moves every minute. One of the two always waits, and the other one hardly asks.
    const hour = asked(3600, 60) + asked(3600, 60, { waiting: false, hidden: false });
    // A move takes three questions to the database, and everything else takes one.
    expect((hour + 60 * 3) * 200).toBeLessThan(500_000);
  });

  it('waits longer after every time that went wrong, but not forever', () => {
    expect([1, 2, 3, 10].map(later)).toEqual([2, 4, 8, 30]);
  });
});
