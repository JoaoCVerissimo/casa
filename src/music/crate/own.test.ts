import { describe, expect, it } from 'vitest';
import { halves } from './cards';
import { nameOf } from '../../lib/tagged';
import { sided } from './own';

const song = (seconds: number) => ({ seconds });

describe('a record somebody makes out of their own files', () => {
  it('has two sides that are about as long as each other', () => {
    expect(sided([song(200)])).toEqual([[song(200)]]);
    expect(sided([song(200), song(180)]).map((s) => s.length)).toEqual([1, 1]);
    expect(sided([song(60), song(60), song(300)]).map((s) => s.length)).toEqual([2, 1]);
    expect(sided([song(300), song(60), song(60)]).map((s) => s.length)).toEqual([1, 2]);
    // Whatever somebody brings along: nothing gets lost, nothing changes its place, and no other cut would be fairer.
    for (let round = 0; round < 200; round++) {
      const all = Array.from({ length: 2 + (round % 14) }, (_, i) => song(30 + ((round * 7919 + i * 104729) % 400)));
      const [a, b] = sided(all);
      expect([...a!, ...b!]).toEqual(all);
      expect(Math.min(a!.length, b!.length)).toBeGreaterThan(0);
      const long = (some: { seconds: number }[]) => some.reduce((sum, s) => sum + s.seconds, 0);
      const off = Math.abs(long(a!) - long(b!));
      for (let i = 1; i < all.length; i++) expect(off).toBeLessThanOrEqual(Math.abs(long(all.slice(0, i)) - long(all.slice(i))));
    }
  });

  it('calls a song what the file is called, if nobody knows better', () => {
    expect(nameOf('01 - Some_Song.mp3')).toBe('01 - Some Song');
    expect(nameOf('Mr. Nobody.flac')).toBe('Mr. Nobody');
    expect(nameOf('.mp3')).toBe('.mp3');
  });

  it('writes a long title on two lines', () => {
    expect(halves('Quiet')).toEqual(['Quiet']);
    expect(halves('Weather for Reading')).toEqual(['Weather', 'for Reading']);
    expect(halves('Supercalifragilistic')).toEqual(['Supercalifragilistic']);
  });
});
