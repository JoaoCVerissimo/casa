import { describe, expect, it } from 'vitest';
import { cut } from './groove.ts';
import { BLOCK, Needle } from './needle.ts';

const RATE = 48000;

/** A record with one long note on it. */
function record({ pitch = 440, seconds = 6, rate = 44100, dust = false } = {}) {
  const side = cut([seconds], 33);
  const needle = new Needle(RATE);
  needle.dusty = dust;
  needle.put(side, 77);
  for (let b = 0; b * BLOCK < seconds * rate; b++) {
    const ear = Int16Array.from({ length: BLOCK }, (_, i) => (b * BLOCK + i < seconds * rate ? Math.round(16384 * Math.sin((2 * Math.PI * pitch * (b * BLOCK + i)) / rate)) : 0));
    needle.feed(0, b, rate, [ear]);
  }
  /** What there is to hear from second `at` on, with the record going past at a certain speed. */
  const play = (at: number, seconds: number, speed: (t: number) => number = () => 1, down = true) => {
    const out = new Float32Array(Math.round((seconds * RATE) / 128) * 128);
    for (let i = 0; i < out.length; i += 128) {
      const [left, right] = [new Float32Array(128), new Float32Array(128)];
      const [a, b] = [speed(i / RATE), speed((i + 128) / RATE)];
      needle.play(left, right, at, a, b, down);
      at += (((a + b) / 2) * 128) / RATE;
      out.set(left, i);
    }
    return out;
  };
  return { needle, play };
}

/** How high a note is, from how often it crosses zero, and how loud. */
function note(sound: Float32Array) {
  const some = sound.subarray(4800);
  const ups: number[] = [];
  for (let i = 1; i < some.length; i++) if (some[i - 1]! < 0 && some[i]! >= 0) ups.push(i - some[i]! / (some[i]! - some[i - 1]!));
  return { pitch: ((ups.length - 1) * RATE) / (ups.at(-1)! - ups[0]!), loud: Math.sqrt(some.reduce((sum, x) => sum + x * x, 0) / some.length) * Math.SQRT2 };
}

describe('the needle', () => {
  it('hears what is in the groove, as high and as loud as it was', () => {
    for (const [pitch, rate] of [[440, 44100], [3000, 44100], [440, 48000], [1000, 22050]] as const) {
      const heard = note(record({ pitch, rate }).play(1, 1));
      expect(heard.pitch).toBeCloseTo(pitch, 1);
      expect(heard.loud).toBeCloseTo(0.5, 2);
    }
  });

  it('hears it higher when the record goes faster, and backwards as well', () => {
    expect(note(record().play(1, 1, () => 1.35)).pitch).toBeCloseTo(594, 1);
    expect(note(record().play(1, 1, () => 0.7)).pitch).toBeCloseTo(308, 1);
    expect(note(record().play(4, 1, () => -1)).pitch).toBeCloseTo(440, 1);
  });

  it('never clicks: not between two pieces of the file, and not while the speed changes', () => {
    // A note of 440 Hz never moves further than this from one sample to the next, not even a little too fast.
    const most = ((2 * Math.PI * 440 * 1.4) / RATE) * 0.5 * 1.05;
    const seam = BLOCK / 44100;
    for (const sound of [record().play(seam - 0.4, 0.8), record().play(1, 2, (t) => 1.35 - t * 0.6)])
      for (let i = 1; i < sound.length; i++) expect(Math.abs(sound[i]! - sound[i - 1]!)).toBeLessThan(most);
  });

  it('is silent where there is nothing to hear', () => {
    const { needle, play } = record();
    expect(Math.max(...play(-2, 1).map(Math.abs))).toBeLessThan(0.21);
    const [left, right] = [new Float32Array(128), new Float32Array(128)];
    new Needle(RATE).play(left, right, 0, 1, 1, false);
    expect([...left, ...right].every((x) => x === 0)).toBe(true);
    // A record that stands still makes no sound, even with the needle on it.
    play(1, 0.5);
    expect(Math.max(...play(1.5, 0.5, () => 0).slice(4800).map(Math.abs))).toBeLessThan(1e-4);
    expect(needle.has(2)).toBe(true);
    needle.forget(0, 1);
    expect(needle.has(2)).toBe(false);
  });

  it('finds the same dust at the same place every time, and none if nobody wants it', () => {
    const quiet = (dust: boolean) => {
      const { needle, play } = record({ dust });
      for (let b = 0; b < 5; b++) needle.feed(0, b, 44100, [new Int16Array(BLOCK)]);
      return play(0.5, 3);
    };
    const ticks = (sound: Float32Array) => [...sound.keys()].filter((i) => i > 14400 && Math.abs(sound[i]!) > 0.012).map((i) => Math.round(i / 480));
    const once = [...new Set(ticks(quiet(true)))];
    expect(once.length).toBeGreaterThan(3);
    expect([...new Set(ticks(quiet(true)))]).toEqual(once);
    expect(ticks(quiet(false))).toEqual([]);
  });
});
