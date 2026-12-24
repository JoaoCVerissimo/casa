import { dice } from '../../src/lib/dice.ts';
import { add, both, clamp, Filter, noise, pitch, quiet, RATE, through, TURN, type Ear, type Stereo } from './sound.ts';

/** Sounds to dance to. A few of them come out of machines, and the others are in every house anyway. */

/** Lets the last moment of a sound fade, so that it does not end with a click. */
function gently(it: Ear, seconds = 0.004): Ear {
  const n = Math.min(it.length, Math.round(seconds * RATE));
  for (let i = 0; i < n; i++) it[it.length - 1 - i]! *= i / n;
  return it;
}

/** Something that gets hit, and rings for a moment: a handful of tones, and each of them fades at its own pace. */
export function struck(seconds: number, tones: readonly (readonly [hertz: number, much: number, fades: number])[], snap = 0.0006): Ear {
  const it = quiet(seconds);
  for (const [hertz, much, fades] of tones) {
    for (let i = 0; i < it.length; i++) {
      const t = i / RATE;
      it[i]! += Math.sin(TURN * hertz * t) * much * Math.exp(-t / fades) * Math.min(1, t / snap);
    }
  }
  return gently(it);
}

/** The one that everybody waits for. */
export function kick(): Ear {
  const it = quiet(0.4);
  const click = through(noise(0.02, 3), ['high', 1800], ['low', 7000]);
  let turn = 0;
  for (let i = 0; i < it.length; i++) {
    const t = i / RATE;
    turn += (TURN * (48 + 92 * Math.exp(-t / 0.024) + 230 * Math.exp(-t / 0.0045))) / RATE;
    const body = Math.sin(turn) * Math.min(1, t / 0.0007) * Math.exp(-t / 0.15);
    it[i] = Math.tanh(body * 2.1) / Math.tanh(2.1) + (click[i] ?? 0) * 0.16 * Math.exp(-t / 0.002);
  }
  return gently(it, 0.05);
}

/** Several hands, and never quite together. */
export function clap(seed: number): Stereo {
  return [0, 1].map((ear) => {
    const it = through(noise(0.32, seed * 2 + ear), ['band', 1150, 0.8], ['high', 700], ['high shelf', 4000, 0.7, -4]);
    for (let i = 0; i < it.length; i++) {
      const t = i / RATE;
      let much = Math.exp(-Math.max(0, t - 0.03) / 0.055) * (t > 0.03 ? 0.75 : 0);
      for (const at of [0, 0.0105 + ear * 0.0012, 0.0205 - ear * 0.0015, 0.03]) if (t >= at) much += Math.exp(-(t - at) / 0.0042) * 0.8;
      it[i]! *= much;
    }
    return gently(it, 0.03);
  }) as Stereo;
}

/** Six pieces of metal that do not like each other. */
export function hat(open: boolean): Ear {
  const it = quiet(open ? 0.3 : 0.09);
  for (const hertz of [205.3, 304.4, 369.6, 522.7, 359.4, 540]) for (let i = 0; i < it.length; i++) it[i]! += Math.sign(Math.sin((TURN * hertz * 1.62 * i) / RATE)) / 6;
  add(it, noise(it.length / RATE, 77), 0.5);
  through(it, ['high', 7200, 0.9], ['high', 6800, 0.7], ['low', 13500]);
  const fades = open ? 0.11 : 0.02;
  for (let i = 0; i < it.length; i++) it[i]! *= Math.exp(-i / RATE / fades) * Math.min(1, i / 20);
  return gently(it, 0.02);
}

/** The clock on the mantelpiece. It says two different things, one after the other. */
export const clock = (tock: boolean): Ear =>
  struck(0.09, tock ? [[1980, 0.5, 0.006], [3260, 0.35, 0.004], [4720, 0.2, 0.0025], [440, 0.5, 0.014], [905, 0.3, 0.008]] : [[2440, 0.5, 0.005], [3890, 0.4, 0.004], [5370, 0.25, 0.0025], [520, 0.45, 0.012], [1040, 0.3, 0.007]], 0.0002);

/** A bunch of keys, being shaken. */
export function keysShaken(seed: number): Stereo {
  const random = dice(seed);
  const it = both(0.16);
  for (let i = 0; i < 26; i++) {
    const hertz = 3100 * 2 ** (random() * 1.7);
    const one = struck(0.07, [[hertz, 0.16, 0.006 + random() * 0.012], [hertz * 1.47, 0.09, 0.005]], 0.0002);
    const side = random();
    const at = random() ** 1.6 * 0.05;
    add(it[0], one, 1 - side * 0.8, at);
    add(it[1], one, 0.2 + side * 0.8, at);
  }
  return it;
}

/** Knuckles on a wooden door. */
export const knock = (hertz = 178): Ear => {
  const it = struck(0.2, [[hertz, 0.8, 0.03], [hertz * 2.31, 0.42, 0.017], [hertz * 3.87, 0.22, 0.009], [hertz * 6.4, 0.14, 0.004]], 0.0004);
  add(it, through(noise(0.012, 9), ['band', 1400, 0.7]), 0.35);
  return it;
};

/** A bar of metal behind the front door, and a small hammer. */
export const chime = (hertz: number): Ear => struck(2.6, [[hertz, 0.62, 0.72], [hertz * 2.756, 0.2, 0.26], [hertz * 5.404, 0.09, 0.09], [hertz * 8.93, 0.05, 0.03], [hertz * 0.5, 0.05, 0.3]], 0.001);

/** The low end of an organ that has been to many clubs. */
export function bass(key: number, seconds: number, speed = 1): Ear {
  const it = quiet(seconds + 0.07);
  const f = pitch(key);
  for (const [n, much, fades, stays] of [[1, 0.9, 0.5, 0.7], [2, 0.75 * speed, 0.2, 0.36], [3, 0.55 * speed, 0.12, 0.22], [4, 0.3 * speed, 0.07, 0.08], [6, 0.16 * speed, 0.04, 0.02]] as const) {
    for (let i = 0; i < it.length; i++) {
      const t = i / RATE;
      const off = t > seconds ? Math.exp(-(t - seconds) / 0.014) : 1;
      it[i]! += Math.sin(TURN * f * n * t) * much * (stays + (1 - stays) * Math.exp(-t / fades)) * Math.min(1, t / 0.0035) * off;
    }
  }
  for (let i = 0; i < it.length; i++) it[i] = Math.tanh(it[i]! * 0.9);
  return gently(it, 0.01);
}

/** A saw without the parts that nobody can hear, because they would come back as something else. */
function saw(turn: number, step: number): number {
  let x = 2 * turn - 1;
  if (turn < step) x -= 2 * (turn / step) - (turn / step) ** 2 - 1;
  else if (turn > 1 - step) x -= ((turn - 1) / step) ** 2 + (2 * (turn - 1)) / step + 1;
  return x;
}

/** Many saws, a little out of tune with each other, spread out from left to right. */
export function saws(keys: readonly number[], seconds: number, { apart = 0.09, many = 3, seed = 1, rises = 0.004, fades = Infinity, lets = 0.06 }: { apart?: number; many?: number; seed?: number; rises?: number; fades?: number; lets?: number } = {}): Stereo {
  const random = dice(seed);
  const it = both(seconds + lets * 4);
  for (const key of keys) {
    for (let k = 0; k < many; k++) {
      const off = many > 1 ? (k / (many - 1)) * 2 - 1 : 0;
      const step = pitch(key + off * apart + (random() - 0.5) * 0.03) / RATE;
      const side = clamp(0.5 + off * 0.42 * (random() < 0.5 ? -1 : 1), 0, 1);
      let turn = random();
      for (let i = 0; i < it[0].length; i++) {
        turn += step;
        if (turn >= 1) turn -= 1;
        const x = saw(turn, step);
        it[0][i]! += x * (1 - side);
        it[1][i]! += x * side;
      }
    }
  }
  const gain = 1 / Math.sqrt(keys.length * many);
  for (const ear of it) {
    for (let i = 0; i < ear.length; i++) {
      const t = i / RATE;
      ear[i]! *= gain * Math.min(1, t / rises) * Math.exp(-t / fades) * (t > seconds ? Math.exp(-(t - seconds) / lets) : 1);
    }
    gently(ear, 0.02);
  }
  return it;
}

/** The electric piano: a small hammer, a short piece of wire, and a pickup next to it. */
export function electric(key: number, seconds: number, speed = 0.6): Ear {
  const it = quiet(seconds + 0.25);
  const f = pitch(key);
  const lasts = 1.7 * 2 ** ((60 - key) / 24);
  for (let i = 0; i < it.length; i++) {
    const t = i / RATE;
    const wire = Math.sin(TURN * f * 13.97 * t) * 0.22 * speed * Math.exp(-t / 0.045);
    const bark = Math.sin(TURN * f * t) * (0.25 + 1.5 * speed) * Math.exp(-t / (0.35 * lasts));
    const off = t > seconds ? Math.exp(-(t - seconds) / 0.05) : 1;
    it[i] = Math.sin(TURN * f * t + wire + bark) * Math.exp(-t / lasts) * Math.min(1, t / 0.0015) * off * speed;
  }
  return gently(it, 0.02);
}

/** A filter whose opening moves. It looks where it should be every few samples. */
export function sweep(it: Stereo, hertz: (seconds: number) => number, q = 0.9, twice = true): Stereo {
  for (const ear of it) {
    const [a, b] = [new Filter('low', 1000, q), new Filter('low', 1000, 0.6)];
    for (let i = 0; i < ear.length; i++) {
      if (!(i & 31)) {
        const f = hertz(i / RATE);
        a.set(f, q);
        b.set(f * 1.1, 0.6);
      }
      ear[i] = twice ? b.next(a.next(ear[i]!)) : a.next(ear[i]!);
    }
  }
  return it;
}

/** An echo that goes from one side to the other, and gets darker on the way. */
export function echo([left, right]: Stereo, seconds: number, { again = 0.45, high = 2600, low = 280 }: { again?: number; high?: number; low?: number } = {}): Stereo {
  const n = Math.round(seconds * RATE);
  const out: Stereo = [new Float32Array(left.length), new Float32Array(left.length)];
  const filters = [0, 1].map(() => [new Filter('low', high, 0.6), new Filter('high', low, 0.6)] as const);
  for (let i = n; i < left.length; i++) {
    const from = [((left[i - n]! + right[i - n]!) / 2 + out[1][i - n]! * again), out[0][i - n]! * (again / 0.7)] as const;
    out[0][i] = filters[0]![1].next(filters[0]![0].next(from[0]));
    out[1][i] = filters[1]![1].next(filters[1]![0].next(from[1] * 0.7));
  }
  return out;
}

/** Makes room for the kick: everything else steps back when it comes, and is there again before the next one. */
export function duck(it: Stereo, kicks: readonly number[], much: number, back = 0.13): Stereo {
  for (const at of kicks) {
    const from = Math.round((at - 0.004) * RATE);
    for (let i = Math.max(0, from); i < from + 0.42 * RATE && i < it[0].length; i++) {
      const t = (i - from) / RATE;
      const gain = 1 - much * Math.min(1, t / 0.006) * Math.exp(-(t ** 1.6) / back ** 1.6);
      it[0][i]! *= gain;
      it[1][i]! *= gain;
    }
  }
  return it;
}
