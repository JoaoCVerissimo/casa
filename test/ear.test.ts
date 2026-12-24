import { describe, expect, it } from 'vitest';
import { beeps, level, note, type Heard } from './site/ear';

/** Whoever measures things has to be measured first. */
const rate = 48_000;
const wave = (seconds: number, of: (t: number) => number): Heard => ({ rate, at: 0, when: 0, data: Float32Array.from({ length: seconds * rate }, (_, i) => of(i / rate)) });
const sine = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t);

describe('the ear', () => {
  it('knows a note', () => {
    for (const hz of [98, 440, 594, 2350]) expect(Math.abs(note(wave(0.6, (t) => sine(hz, t) * 0.3 + sine(hz * 2.7, t) * 0.1)) / hz - 1)).toBeLessThan(0.001);
  });
  it('knows how loud something is', () => {
    expect(level(wave(1, (t) => sine(500, t)))).toBeCloseTo(-3.01, 1);
    expect(level(wave(1, (t) => sine(500, t) / 10))).toBeCloseTo(-23.01, 1);
    expect(level(wave(1, () => 0))).toBeLessThan(-90);
  });
  it('counts what beeps', () => {
    const at = [0.4, 1.4, 2.4, 3.1];
    const hz = [2350, 2350, 1320, 784];
    const all = beeps(wave(4, (t) => at.reduce((sum, a, i) => sum + (t < a ? 0 : Math.exp(-(t - a) * 40) * 0.05 * sine(hz[i]!, t - a)), 0)));
    expect(all).toHaveLength(4);
    all.forEach((b, i) => {
      expect(Math.abs(b.at - at[i]!)).toBeLessThan(0.004);
      expect(Math.abs(b.hz / hz[i]! - 1)).toBeLessThan(0.02);
    });
  });
});
