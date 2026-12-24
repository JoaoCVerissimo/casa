import { describe, expect, it } from 'vitest';
import { type Heard, matched, packed } from './match';

/** Somebody who says one word every half second, and begins at `at`. */
const said = (text: string, at = 0): Heard[] => text.split(' ').map((w, i) => ({ w: ` ${w}`, a: at + i / 2, b: at + i / 2 + 0.4 }));
const lines = ['Marley was dead, to begin with.', 'There is no doubt whatever about that.', 'The register of his burial was signed by the clergyman.', 'Scrooge signed it.', 'Old Marley was as dead as a door-nail.'].map((say) => ({ say }));

describe('finding out when a sentence is said', () => {
  it('finds each of them, although somebody says something else before', () => {
    const it_ = matched(lines, said(`This is a recording. ${lines.map((l) => l.say).join(' ')} End of stave one.`))!;
    expect([it_.from, it_.to]).toEqual([0, 5]);
    // Four words before the first, and then as many words as there are.
    expect(it_.at).toEqual([2, 5, 8.5, 13.5, 15]);
    expect(it_.end).toBeCloseTo(18.9);
    expect(it_.sure).toBe(1);
    expect(it_.guessed).toEqual([]);
  });

  it('does not mind words that were not understood', () => {
    const it_ = matched(lines, said('Molly was dead to begin with. There is no doubt whatever about that. The register of his burial was signed by the clergyman. Scrooge signed it. Old Marley was as dead as a door nail.'))!;
    expect(it_.at.map((t) => Math.round(t * 2) / 2)).toEqual([0, 3, 6.5, 11.5, 13]);
    expect(it_.sure).toBeGreaterThan(0.9);
  });

  it('guesses where a line must be that nobody has understood', () => {
    const it_ = matched(lines, said('Marley was dead to begin with. There is no doubt whatever about that. The register of his burial was signed by the clergyman. Xx yy zz. Old Marley was as dead as a door nail.'))!;
    expect(it_.guessed).toEqual([3]);
    expect(it_.at[3]).toBeGreaterThan(it_.at[2]!);
    expect(it_.at[3]).toBeLessThan(it_.at[4]!);
  });

  it('finds the place in a long book', () => {
    const long = Array.from({ length: 400 }, (_, i) => ({ say: `This is sentence number ${i} of a book that is about ${i * 7} things and ${i * 13} more.` }));
    const it_ = matched(long, said(long.slice(120, 160).map((l) => l.say).join(' ')))!;
    expect([it_.from, it_.to]).toEqual([120, 160]);
  });

  it('says so when it is a different book', () => {
    expect(matched(lines, said('Nothing of this has got anything to do with it at all'))).toBeNull();
  });
});

it('writes only down how much further it is', () => {
  expect(packed([[100, 2], [131, 4.46], [170, 9.04]])).toEqual([100, 20, 31, 25, 39, 45]);
});
