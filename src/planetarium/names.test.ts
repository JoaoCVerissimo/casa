import { describe, expect, it } from 'vitest';
import { crosses } from './names';

describe('a line and a name', () => {
  // The name is 40 wide and 10 high, with its corner at (100, 50).
  const box = [100, 50, 140, 60] as const;
  it('cross when the line goes through', () => {
    expect(crosses([90, 55], [150, 55], ...box)).toBe(true);
    expect(crosses([120, 0], [121, 100], ...box)).toBe(true);
    expect(crosses([90, 40], [150, 70], ...box)).toBe(true);
  });
  it('cross when it only begins or ends in there', () => {
    expect(crosses([120, 55], [300, 55], ...box)).toBe(true);
    expect(crosses([0, 0], [110, 55], ...box)).toBe(true);
    expect(crosses([110, 52], [130, 58], ...box)).toBe(true);
  });
  it('do not cross when the line stops before, or goes past', () => {
    expect(crosses([0, 55], [99, 55], ...box)).toBe(false);
    expect(crosses([90, 30], [150, 48], ...box)).toBe(false);
    expect(crosses([120, 61], [120, 200], ...box)).toBe(false);
    expect(crosses([90, 65], [90, 0], ...box)).toBe(false);
    expect(crosses([95, 40], [160, 70], 100, 50, 104, 60)).toBe(false);
  });
});
