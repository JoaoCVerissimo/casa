import { describe, expect, it } from 'vitest';
import { early, Patience } from './patience';

const all = (took: number[]) => {
  const patience = new Patience(0.05);
  return took.map((t) => patience.counts(t));
};

describe('patience', () => {
  it('takes time as it comes, as long as the pictures do', () => {
    expect(all([0.016, 0.017, 0.033, 0.05])).toEqual([0.016, 0.017, 0.033, 0.05]);
  });

  it('waits for a single picture that takes long', () => {
    expect(all([0.016, 0.6, 0.016, 0.016, 0.4, 0.016])).toEqual([0.016, 0.05, 0.016, 0.016, 0.05, 0.016]);
  });

  it('does not wait any longer when all of them take long', () => {
    expect(all([0.016, 0.7, 0.8, 0.6, 0.9])).toEqual([0.016, 0.05, 0.7, 0.6, 0.6]);
  });

  it('never skips more than a second', () => {
    // Somebody was in another tab for an hour, and came back to a computer that is slow.
    expect(all([0.5, 3600, 2, 2])).toEqual([0.05, 0.5, 1, 1]);
  });
});

describe('the pace', () => {
  /** How many pictures a second get drawn on a screen that shows so many. */
  const drawn = (shows: number, pace: number, calm: boolean) => {
    let [before, many] = [0, 0];
    for (let i = 1; i <= shows * 10; i++) {
      const t = (i * 1000) / shows;
      if (early(t - before, pace, calm)) continue;
      before = t;
      many++;
    }
    return Math.round(many / 10);
  };
  const SCREENS = [30, 48, 60, 75, 90, 100, 120, 144, 165, 240];

  it('never falls below 60 pictures a second on a screen that shows more, and never goes far beyond', () => {
    expect(SCREENS.map((it) => drawn(it, 0, true))).toEqual([30, 48, 60, 75, 90, 100, 60, 72, 83, 80]);
  });

  it('leaves nothing out when all of the window moves', () => {
    expect(SCREENS.map((it) => drawn(it, 0, false))).toEqual(SCREENS);
  });

  it('is 30 for whoever works out with a phone next to them', () => {
    expect([60, 90, 120].map((it) => drawn(it, 33, true))).toEqual([30, 30, 30]);
  });
});
