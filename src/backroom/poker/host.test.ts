import { describe, expect, it } from 'vitest';
import { turned } from './host';

describe('the last cards', () => {
  it('come one after the other, but the first three together', () => {
    // Everybody has put in all of their chips before there was a single card on the table.
    expect(turned(0, 5)).toBe(3);
    expect(turned(3, 5)).toBe(2);
    expect(turned(4, 5)).toBe(1);
    // The last card was there already, so there is nothing to wait for.
    expect(turned(5, 5)).toBe(0);
    // Everybody else has folded.
    expect(turned(0, 0)).toBe(0);
    expect(turned(3, 3)).toBe(0);
  });
});
