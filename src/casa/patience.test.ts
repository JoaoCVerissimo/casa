import { describe, expect, it } from 'vitest';
import { Patience } from './patience';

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
