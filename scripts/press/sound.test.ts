import { describe, expect, it } from 'vitest';
import { clock, key, keys } from './hands.ts';
import { piano } from './piano.ts';
import { both, limit, loud, loudness, master, noise, peak, pitch, RATE, type Ear, type Stereo, TURN } from './sound.ts';

const sine = (hertz: number, gain: number, seconds: number): Ear => Float32Array.from({ length: seconds * RATE }, (_, i) => gain * Math.sin((TURN * hertz * i) / RATE));

/** How high a note is: the fundamental, found by looking for the pitch that fits best. In cents from `near`. */
function off(sound: Ear, near: number): number {
  const some = sound.subarray(0.25 * RATE, 1.25 * RATE);
  const fits = (cents: number) => {
    const w = (TURN * near * 2 ** (cents / 1200)) / RATE;
    let [re, im] = [0, 0];
    for (let i = 0; i < some.length; i++) {
      const soft = Math.sin((Math.PI * i) / some.length) ** 2;
      re += some[i]! * soft * Math.cos(w * i);
      im += some[i]! * soft * Math.sin(w * i);
    }
    return Math.hypot(re, im);
  };
  let best = 0;
  for (let c = -60; c <= 60; c += 2) if (fits(c) > fits(best)) best = c;
  return best;
}

describe('how loud something is', () => {
  it('is what the broadcasters say it is', () => {
    // Their own example, 997 Hz in both ears and 20 decibels below the most there can be. They allow a tenth more or less.
    expect(Math.abs(loudness([sine(997, 0.1, 4), sine(997, 0.1, 4)]) + 20)).toBeLessThan(0.1);
    expect(Math.abs(loudness([sine(997, 0.1, 4), new Float32Array(4 * RATE)]) + 23.01)).toBeLessThan(0.1);
    // Silence in between does not make a piece any softer.
    const pause = both(12);
    for (const ear of pause) ear.set(sine(997, 0.1, 4), 3 * RATE);
    expect(loudness(pause)).toBeCloseTo(-20, 0);
  });

  it('never gets more than the groove can take', () => {
    const wild = (): Stereo => [noise(3, 1), noise(3, 2)].map((ear) => ear.map((x, i) => x * (Math.floor(i / 9000) % 3 ? 0.2 : 2.4))) as Stereo;
    const it = wild();
    limit(it, loud(-1.6));
    expect(peak(it)).toBeLessThanOrEqual(loud(-1.6) + 1e-6);
    for (const lufs of [-14, -20]) {
      const done = master(wild(), { lufs });
      expect(loudness(done)).toBeCloseTo(lufs, 0);
      expect(peak(done)).toBeLessThanOrEqual(loud(-1.6) + 1e-6);
    }
  });
});

describe('the house piano', () => {
  it('knows the names of its keys', () => {
    expect(key('A4')).toBe(69);
    expect(keys('C4 F#4 Bb3')).toEqual([60, 66, 58]);
    expect(pitch(69)).toBe(440);
    expect(pitch(key('C4'))).toBeCloseTo(261.626, 2);
  });

  // It works out nine seconds of a piano, string by string. On a computer that has a lot of other things to do, that takes a while.
  it('is in tune, and every note dies away', { timeout: 120_000 }, () => {
    for (const name of ['C3', 'G4', 'E5']) {
      const k = key(name);
      const [left] = piano({ notes: [{ at: 0, key: k, speed: 0.7, until: 2.8 }], pedal: [], seconds: 3 });
      expect(Math.abs(off(left, pitch(k))), name).toBeLessThanOrEqual(8);
      const part = (from: number) => Math.sqrt(left.subarray(from * RATE, (from + 0.4) * RATE).reduce((sum, x) => sum + x * x, 0));
      expect(part(1.9), name).toBeLessThan(part(0.1) * 0.6);
      expect(peak([left, left]), name).toBeGreaterThan(0.001);
    }
  });
});

describe('the clock of whoever plays', () => {
  it('goes on, whatever happens', () => {
    const at = clock(24, 60, [{ from: 0, to: 8 }, { from: 8, to: 12, slows: 0.4 }, { from: 12, to: 24, flows: 0.2 }]);
    for (let beat = 0.1; beat <= 24; beat += 0.1) expect(at(beat)).toBeGreaterThan(at(beat - 0.1));
    // Whoever takes their time at the end of a phrase needs longer for its last beat.
    expect(at(12) - at(11)).toBeGreaterThan((at(10) - at(9)) * 1.15);
    expect(at(0)).toBe(0);
  });
});
