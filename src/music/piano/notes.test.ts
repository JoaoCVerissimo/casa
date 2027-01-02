import { describe, expect, it } from 'vitest';
import { black, hertz, HIGH, keyAt, keyOf, LOW, pitch, placeOf, rangeOf, rowFor, said, short, typed, USUAL, white, whites, written } from './notes';

const ALL = Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i);

describe('the keys of a piano', () => {
  it('are 88, and 52 of them are white', () => {
    expect(ALL).toHaveLength(88);
    expect(ALL.filter((key) => !black(key))).toHaveLength(52);
    expect([whites(LOW), whites(HIGH)]).toEqual([0, 51]);
    for (const key of ALL) expect(white(whites(key))).toBe(black(key) ? key - 1 : key);
  });

  it('are called what everybody calls them', () => {
    expect(['C4', 'A4', 'F#4', 'Gb4', 'Bb3', 'A0', 'C8', 'B3'].map((it) => keyOf(pitch(it)))).toEqual([60, 69, 66, 66, 58, 21, 108, 59]);
    for (const key of ALL) for (const flats of [true, false]) expect(keyOf(written(key, flats))).toBe(key);
    expect([short(written(66)), short(written(66, true)), short(written(66), 'sung'), said(written(70, true))]).toEqual(['F♯', 'G♭', 'fá♯', 'B\u00a0flat']);
    expect(() => pitch('H4')).toThrow('not a note');
  });

  it('are as high as a tuner would make them', () => {
    expect(hertz(69)).toBe(440);
    // What every table says about the lowest one, the one in the middle, and the highest.
    for (const [key, hz] of [[21, 27.5], [60, 261.626], [108, 4186.009]] as const) expect(hertz(key)).toBeCloseTo(hz, 2);
  });

  it('are found where somebody touches them', () => {
    for (const key of ALL) {
      const { from, wide } = placeOf(key);
      expect(keyAt(from + wide / 2, black(key) ? 0.3 : 0.9)).toBe(key);
      // Right at the front, there are only white ones.
      expect(black(keyAt(from + wide / 2, 0.95) ?? 0)).toBe(false);
    }
    expect([keyAt(-0.2, 0.9), keyAt(52.2, 0.9)]).toEqual([null, null]);
  });
});

describe('the keys of a computer', () => {
  it('play two octaves and a bit, and never the one that looks for something', () => {
    expect([typed('KeyZ', USUAL), typed('KeyQ', USUAL), typed('Digit2', USUAL), typed('BracketRight', USUAL), typed('Slash', USUAL), typed('KeyA', USUAL)]).toEqual([48, 60, 61, 79, null, null]);
  });
  it('move to where a hand has to play', () => {
    expect(rowFor([60, 64, 67, 79], 'upper')).toBe(60);
    expect(rowFor([72, 76, 84], 'upper')).toBe(72);
    expect(rowFor([40, 43, 47], 'lower')).toBe(36);
    expect(rowFor([], 'lower')).toBe(48);
  });
});

it('a keyboard on paper has every key it needs, and begins and ends with a white one', () => {
  for (const keys of [[60], [61, 66], [21], [108], [48, 79], []]) {
    const [from, to] = rangeOf(keys, 10);
    expect(black(from) || black(to)).toBe(false);
    for (const key of keys) expect(key >= from && key <= to).toBe(true);
    expect(whites(to) - whites(from) + 1).toBeGreaterThanOrEqual(10);
  }
});
