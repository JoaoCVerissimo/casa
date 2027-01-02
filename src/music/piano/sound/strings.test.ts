import { describe, expect, it } from 'vitest';
import { hertz, HIGH, LOW } from '../notes';
import { power } from './pitch';
import { longOf, partial, room, sampleOf, SAMPLES, struck } from './strings';

const RATE = 44_100;
const KEYS = [22, 40, 61, 82, 106];
const notes = new Map(KEYS.map((key) => [key, struck(key, RATE)]));
/** How much there is of one frequency. */
const much = (x: Float32Array, hz: number) => {
  let [re, im] = [0, 0];
  x.forEach((v, i) => {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / x.length);
    re += v * w * Math.cos((2 * Math.PI * hz * i) / RATE);
    im += v * w * Math.sin((2 * Math.PI * hz * i) / RATE);
  });
  return Math.hypot(re, im);
};

describe('a string that a hammer has hit', () => {
  it('begins at once, and is never too loud for a loudspeaker', () => {
    for (const [key, x] of notes) {
      let most = 0;
      for (const v of x) most = Math.max(most, Math.abs(v));
      expect(most, `key ${key}`).toBeLessThan(0.95);
      // A hundredth of a second later it is there. Whoever presses a key does not want to wait for it.
      expect(power(x, 0, RATE * 0.02)).toBeGreaterThan(power(x, 0, RATE * 0.2) * (key < 30 ? 0.3 : 0.6));
      expect(Math.abs(x.at(-1)!)).toBeLessThan(1e-4);
    }
  });

  it('fades, which an organ does not, and high notes sooner than low ones', () => {
    const lost = (key: number) => 20 * Math.log10(power(notes.get(key)!, RATE * 0.1, RATE * 0.3) / power(notes.get(key)!, RATE * 0.7, RATE * 0.9));
    const all = KEYS.map(lost);
    for (const db of all) expect(db).toBeGreaterThan(2);
    expect(all.at(-1)!).toBeGreaterThan(all[0]! * 3);
    expect(longOf(LOW)).toBeGreaterThan(longOf(HIGH) * 3);
  });

  it('fades fast at first and slowly after that', () => {
    const x = notes.get(61)!;
    const at = (t: number) => 20 * Math.log10(power(x, RATE * t, RATE * (t + 0.3)));
    expect(at(0.1) - at(1.1)).toBeGreaterThan((at(3) - at(4)) * 1.3);
  });

  it('has partials that are a bit too high, more and more of it', () => {
    expect(partial(61, 1)).toBeCloseTo(hertz(61), 6);
    const x = notes.get(61)!.subarray(2000, 2000 + RATE);
    for (const n of [4, 6]) {
      // There is a lot where a stiff string has it, and hardly anything where an organ would.
      expect(partial(61, n)).toBeGreaterThan(hertz(61) * n * 1.002);
      expect(much(x, partial(61, n))).toBeGreaterThan(much(x, hertz(61) * n) * 8);
    }
  });

  it('is not much louder or softer than its neighbours', () => {
    const loud = [...notes.values()].map((x) => 20 * Math.log10(power(x, 0, RATE * 0.2)));
    expect(Math.max(...loud) - Math.min(...loud)).toBeLessThan(7);
  });
});

it('every key has a sound that is at most one key away', () => {
  for (let key = LOW; key <= HIGH; key++) {
    expect(SAMPLES).toContain(sampleOf(key));
    expect(Math.abs(sampleOf(key) - key)).toBeLessThanOrEqual(1);
  }
});

it('the room fades as well, and is not the same on both sides', () => {
  const [left, right] = room(RATE);
  expect(power(left, 0, 8000)).toBeGreaterThan(power(left, 30_000, 38_000) * 8);
  expect(left.slice(1000, 1010)).not.toEqual(right.slice(1000, 1010));
});
