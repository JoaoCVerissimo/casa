import { describe, expect, it } from 'vitest';
import { dice } from '../../../lib/dice';
import { hertz, HIGH, LOW } from '../notes';
import { Hearing, recognise } from './pitch';
import { damped, struck } from './strings';

const RATE = 48_000;
const ALL = Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i);
const sounds = new Map<string, Float32Array>();
/** A note that the house has made itself. */
const note = (key: number, long: number): Float32Array => {
  const name = `${key} ${long}`;
  if (!sounds.has(name)) sounds.set(name, struck(key, RATE, long));
  return sounds.get(name)!;
};
/** Hiss, so loud on average. A note is about 0.1. */
const hiss = (x: Float32Array, loud: number): Float32Array => {
  const random = dice(5);
  return x.map((v) => v + (random() * 2 - 1) * loud * Math.sqrt(3));
};

describe('the ear that knows one note', () => {
  it.each([[0], [0.01], [0.04]])('knows every key of the piano, with this much hiss: %f', (loud) => {
    for (const long of [0.13, 0.17]) {
      const wrong = ALL.filter((key) => recognise(hiss(note(key, 0.25).subarray(400, 400 + long * RATE), loud), RATE)?.key !== key);
      expect(wrong).toEqual([]);
    }
  });

  it('needs a twentieth of a second from the F in the bass upwards, and says nothing wrong before that', () => {
    for (const key of ALL) {
      const found = recognise(note(key, 0.25).subarray(400, 400 + 0.05 * RATE), RATE);
      if (key >= 41 || found) expect(found?.key, `key ${key}`).toBe(key);
    }
  });

  it('knows a piano that is a bit out of tune', () => {
    // A third of the way to the next key, as if the tape ran too fast.
    for (const key of [36, 48, 60, 72, 84]) for (const by of [2 ** (30 / 1200), 2 ** (-30 / 1200)]) {
      const from = note(key, 0.25);
      const x = Float32Array.from({ length: 7000 }, (_, i) => {
        const at = 400 + i * by;
        const k = Math.floor(at);
        return from[k]! + (from[k + 1]! - from[k]!) * (at - k);
      });
      const found = recognise(x, RATE)!;
      expect(found.key).toBe(key);
      expect(Math.abs(1200 * Math.log2(found.hz / hertz(key) / by))).toBeLessThan(12);
    }
  });

  it('does not find a note where there is none', () => {
    expect(recognise(new Float32Array(8192), RATE)).toBeNull();
    expect(recognise(hiss(new Float32Array(8192), 0.1), RATE)).toBeNull();
  });
});

/** Somebody plays: which key, when, and until when. What the ear says while that goes on. */
function listens(notes: [key: number, at: number, until: number][], loud: number): { key: number; at: number; now: number }[] {
  const out = new Float32Array((notes.at(-1)![1] + 0.6) * RATE);
  for (const [key, at, until] of notes) {
    const from = Math.round(at * RATE);
    const it = note(key, 1.2);
    for (let i = 0; i < it.length && from + i < out.length; i++) {
      const over = i / RATE - (until - at);
      out[from + i]! += it[i]! * (over > 0 ? Math.exp(-over / damped(key)) : 1);
    }
  }
  const x = hiss(out, loud);
  const ear = new Hearing(RATE);
  const said = [];
  const size = RATE / 4;
  for (let end = size; end <= x.length; end += RATE / 60) {
    const it = ear.hear(x.subarray(end - size, end), end / RATE);
    if (it) said.push({ ...it, now: end / RATE });
  }
  return said;
}
const played = (keys: number[], each: number, hold: number): [number, number, number][] => keys.map((key, i) => [key, 0.3 + i * each, 0.3 + i * each + hold]);

describe('the ear that listens all the time', () => {
  it.each([
    ['five fingers up and down', [60, 62, 64, 65, 67, 65, 64, 62, 60], 0.28, 0.2],
    ['the same, joined together', [60, 62, 64, 65, 67, 65, 64, 62, 60], 0.28, 0.29],
    ['the same key five times', [64, 64, 64, 64, 64], 0.28, 0.22],
    // A C and an E together repeat themselves like a much lower C. That is what it used to hear.
    ['fingers that stay down for too long', [60, 64, 62, 65, 64, 67, 60], 0.4, 0.5],
    ['the left hand', [48, 50, 52, 53, 55, 53, 52, 50, 48], 0.28, 0.28],
    ['octaves', [60, 72, 60, 48, 60], 0.5, 0.4],
    ['leaps', [48, 72, 55, 79, 43, 84, 36, 60], 0.5, 0.4],
  ])('hears %s, and when', (_, keys, each, hold) => {
    const notes = played(keys, each, hold);
    const said = listens(notes, 0.005);
    expect(said.map((it) => it.key)).toEqual(keys);
    said.forEach((it, i) => {
      // When it was pressed, to a fortieth of a second, and said so soon enough to go on with.
      expect(Math.abs(it.at - notes[i]![1])).toBeLessThan(0.025);
      expect(it.now - notes[i]![1]).toBeLessThan(0.16);
    });
  });

  it('hears every key once, from the lowest to the highest', () => {
    for (const from of [0, 1]) {
      const keys = ALL.filter((_, i) => i % 2 === from);
      expect(listens(played(keys, 0.5, 0.45), 0.005).map((it) => it.key)).toEqual(keys);
    }
  });

  it('says nothing when nobody plays', () => expect(listens([[60, 1, 1]], 0.004).length).toBeLessThanOrEqual(1));
});
