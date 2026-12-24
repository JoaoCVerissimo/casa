import { dice } from '../../src/lib/dice.ts';
import { add, bell, both, clamp, curve, Filter, loud, loudness, master, mix, noise, place, quiet, RATE, smooth, through, TURN, within, type Ear, type Stereo } from './sound.ts';

/**
 * Weather for people who want to stay inside. Rain on one side, a fire on the other. Every drop and every
 * spark is a sound of its own: something small hits something, and it rings for a few thousandths of a second.
 */

const LONG = 300;

const spot = (bus: Stereo, what: Ear, gain: number, at: number, side = 0.5): void => {
  add(bus[0], what, gain * Math.cos((side * Math.PI) / 2) * Math.SQRT2, at);
  add(bus[1], what, gain * Math.sin((side * Math.PI) / 2) * Math.SQRT2, at);
};

/** Something small that rings: how high, how high at the end, for how long, how loud, and where. */
function ping(bus: Stereo, at: number, hertz: number, fades: number, much: number, side: number, rises = 1): void {
  const from = Math.round(at * RATE);
  const n = Math.min(bus[0].length - from, Math.round(fades * 6 * RATE));
  const [a, b] = [Math.cos((side * Math.PI) / 2) * much, Math.sin((side * Math.PI) / 2) * much];
  const step = Math.exp(-1 / (fades * RATE));
  let [turn, gain, f] = [0, 1, hertz];
  const up = rises ** (1 / Math.max(1, n));
  for (let i = 0; i < n; i++) {
    turn += (TURN * f) / RATE;
    const x = Math.sin(turn) * gain * Math.min(1, i / 6);
    gain *= step;
    f *= up;
    bus[0][from + i]! += x * a;
    bus[1][from + i]! += x * b;
  }
}

/** Calls somebody at random moments, about so many times a second. */
function often(seconds: number, random: () => number, rate: (at: number) => number, then: (at: number) => void): void {
  for (let t = 0; t < seconds; ) {
    const wait = -Math.log(1 - random()) / Math.max(0.001, rate(t));
    // Whoever has to wait for long asks again after a while, because it may have changed by then.
    t += Math.min(0.5, wait);
    if (wait <= 0.5 && t < seconds) then(t);
  }
}

/** Something that wanders between 0 and 1, about as fast as it is told to. */
function wander(seconds: number, hertz: number, seed: number): (at: number) => number {
  const random = dice(seed);
  const points = Array.from({ length: Math.ceil(seconds * hertz) + 3 }, () => random());
  return (at) => {
    const x = Math.max(0, at * hertz);
    const i = Math.min(points.length - 2, Math.floor(x));
    return mix(points[i]!, points[i + 1]!, smooth(x - i));
  };
}

/** Turns a sound up and down over time. */
function shaped(it: Stereo, much: (at: number) => number): Stereo {
  for (let i = 0; i < it[0].length; i += 32) {
    const [a, b] = [much(i / RATE), much((i + 32) / RATE)];
    for (let k = 0; k < 32 && i + k < it[0].length; k++) {
      const gain = mix(a, b, k / 32);
      it[0][i + k]! *= gain;
      it[1][i + k]! *= gain;
    }
  }
  return it;
}

/** Noise for both ears, and each of them hears something else. */
const air = (seconds: number, seed: number, ...filters: Parameters<typeof through> extends [Ear, ...infer F] ? F : never): Stereo => [through(noise(seconds, seed), ...filters), through(noise(seconds, seed + 1), ...filters)];

class Room {
  readonly all: Stereo;
  private seconds: number;

  constructor(seconds: number) {
    this.seconds = seconds;
    this.all = both(seconds);
  }

  get tape(): Stereo {
    return both(this.seconds);
  }

  /** `lufs` is how loud it is where it is there at all. */
  add(tape: Stereo, lufs: number): void {
    const gain = loud(lufs - loudness(tape));
    tape.forEach((ear, k) => add(this.all[k]!, ear, gain));
  }

  /** All of it, the way it sounds to somebody in an armchair. */
  done(lasts: number, wet: number, seed: number): Stereo {
    const walls = place({ lasts: [[80, lasts * 1.2], [500, lasts], [3000, lasts * 0.7], [9000, lasts * 0.35]], gains: [[60, -10], [200, -2], [800, 0], [4000, -4], [10000, -11]], first: 0.007, builds: 0.02, wide: 0.9, seed });
    return this.all.map((ear, k) => {
      const out = ear.slice() as Ear;
      add(out, within(ear, walls[k]!), wet);
      return out;
    }) as Stereo;
  }
}

/** It comes in softly, and it goes softly, so that it can go on for as long as somebody turns it over. */
function gently(it: Stereo, seconds: number): void {
  const n = Math.round(seconds * RATE);
  for (const ear of it) {
    for (let i = 0; i < n; i++) {
      ear[i]! *= smooth(i / n);
      ear[ear.length - 1 - i]! *= smooth(i / n);
    }
  }
}

/* Rain -------------------------------------------------------------------------------------------- */

/** How hard it rains, from the first second to the last. */
const RAINS = curve([[0, 0.42], [40, 0.5], [85, 0.62], [120, 0.85], [150, 0.7], [185, 0.45], [212, 0.55], [226, 1], [250, 0.8], [280, 0.5], [300, 0.36]]);

/** Far away, something very large falls over, and then all the hills around it say so. */
function thunder(room: Stereo, at: number, much: number, seed: number): void {
  const random = dice(seed);
  const long = 9 + random() * 4;
  const roll = air(long, seed * 3, ['low', 105, 0.8], ['low', 170, 0.7], ['high', 26, 0.7]);
  const claps = Array.from({ length: 9 }, (_, i) => ({ at: i ? 0.3 + random() ** 1.4 * long * 0.62 : 0.15, much: i ? 0.25 + random() * 0.75 : 1, long: 0.35 + random() * 1.3 }));
  shaped(roll, (t) => {
    let sum = 0;
    for (const c of claps) if (t > c.at) sum += c.much * Math.min(1, (t - c.at) / 0.09) * Math.exp(-(t - c.at) / c.long);
    return sum * Math.exp(-t / (long * 0.42)) * smooth((long - t) / 2);
  });
  roll.forEach((ear, k) => add(room[k]!, ear, much, at));
}

function rain(): Stereo {
  const random = dice(1);
  const it = new Room(LONG);
  {
    // All the drops that are too far away to be anything but a sound.
    const slow = wander(LONG, 0.16, 21);
    it.add(shaped(air(LONG, 101, ['high', 420, 0.5], ['low', 5200, 0.5], ['high shelf', 2500, 0.5, -5]), (t) => (0.35 + RAINS(t) * 0.75) * (0.86 + slow(t) * 0.28)), -29);
  }
  {
    // The ones on the window.
    const tape = it.tape;
    often(LONG, random, (t) => 60 + 230 * RAINS(t), (t) => {
      const much = Math.min(1, 0.035 / (random() + 0.012) ** 0.62);
      ping(tape, t, 1700 * 2 ** (random() * 1.75), 0.0008 + random() * 0.002, much, random());
    });
    it.add(tape, -31);
  }
  {
    // The ones on the roof. The wood under the tiles makes them round.
    const tape = it.tape;
    often(LONG, random, (t) => 14 + 60 * RAINS(t) ** 1.4, (t) => {
      const much = Math.min(1, 0.09 / (random() + 0.03) ** 0.6);
      const hertz = 330 * 2 ** (random() * 1.7);
      const side = 0.1 + random() * 0.8;
      ping(tape, t, hertz, 0.004 + random() * 0.009, much, side);
      ping(tape, t, hertz * (2.2 + random()), 0.002 + random() * 0.003, much * 0.4, side);
    });
    it.add(tape, -29);
  }
  {
    // And the gutter, that has a hole somewhere.
    const tape = it.tape;
    let t = 1.2;
    while (t < LONG - 2) {
      const high = 620 + random() * 520;
      const much = 0.5 + random() * 0.5;
      ping(tape, t, high, 0.012 + random() * 0.012, much, 0.8, 1.45);
      if (random() < 0.55) ping(tape, t + 0.055 + random() * 0.05, high * (1.25 + random() * 0.5), 0.009, much * 0.55, 0.82, 1.5);
      t += (1.5 - RAINS(t) * 0.85) * (0.72 + random() * 0.56);
    }
    it.add(tape, -37);
  }
  {
    // Some wind around the corner of the house.
    const [gusts, high] = [wander(LONG, 0.09, 31), wander(LONG, 0.13, 32)];
    const tape = air(LONG, 131, ['low', 1400, 0.6], ['high', 120, 0.6]);
    for (const [k, ear] of tape.entries()) {
      const f = new Filter('band', 300, 2.4);
      for (let i = 0; i < ear.length; i++) {
        if (!(i & 63)) f.set(230 + 330 * high(i / RATE + k * 0.35), 2.6);
        ear[i] = f.next(ear[i]!);
      }
    }
    it.add(shaped(tape, (t) => gusts(t) ** 2.4 * (0.4 + RAINS(t) * 0.8)), -35);
  }
  {
    const tape = it.tape;
    thunder(tape, 71, 0.42, 5);
    thunder(tape, 163, 0.34, 6);
    thunder(tape, 221, 1, 7);
    thunder(tape, 268, 0.4, 8);
    it.add(tape, -29);
  }
  const all = it.done(0.5, 0.42, 41);
  for (const ear of all) through(ear, ['high', 28], ['high shelf', 6500, 0.7, -5]);
  gently(all, 4.5);
  return master(all, { lufs: -23, most: -1.8 });
}

/* A fire ------------------------------------------------------------------------------------------ */

/** When somebody puts another log on. */
const LOGS = [58, 139, 228];
/** How well it burns: for a while after every log it is very pleased. */
const BURNS = (t: number): number => {
  const last = LOGS.filter((at) => at <= t).at(-1);
  return last === undefined ? 0.62 - t * 0.003 : clamp(0.3 + 0.7 * smooth((t - last) / 9) * Math.exp(-Math.max(0, t - last - 9) / 46), 0.3, 1);
};

/** A cat that is content: it does that both when it breathes out and when it breathes in. */
function purr(seconds: number, seed: number): Stereo {
  const random = dice(seed);
  const it = quiet(seconds);
  const soft = through(noise(0.06, seed + 1), ['band', 520, 0.8]);
  for (let t = 0.2; t < seconds - 2.4; ) {
    for (const [long, hertz, much, high] of [[1.25 + random() * 0.2, 26.5, 1, 92], [0.95 + random() * 0.15, 24, 0.62, 118]] as const) {
      for (let at = 0; at < long; at += (1 / hertz) * (1 + bell(random) * 0.02)) {
        const shape = Math.sin((Math.PI * at) / long) ** 0.6 * much * (0.85 + random() * 0.3);
        const from = Math.round((t + at) * RATE);
        for (let i = 0; i < 0.034 * RATE && from + i < it.length; i++) {
          const s = i / RATE;
          it[from + i]! += (Math.sin(TURN * high * s) * Math.exp(-s / 0.011) * 0.7 + Math.sin(TURN * high * 2.7 * s) * Math.exp(-s / 0.006) * 0.45 + soft[i]! * Math.exp(-s / 0.008) * 1.1) * shape * Math.min(1, s / 0.0015);
        }
      }
      t += long + 0.1 + random() * 0.08;
    }
    t += 0.08 + random() * 0.18;
  }
  const out = both(seconds);
  spot(out, it, 1, 0, 0.3);
  return out;
}

function fire(): Stereo {
  const random = dice(2);
  const it = new Room(LONG);
  {
    // The flames themselves: air that goes up, stumbles, and goes on.
    const quick = [wander(LONG, 9, 51), wander(LONG, 7.3, 52)] as const;
    const slow = wander(LONG, 0.7, 53);
    const tape = air(LONG, 151, ['low', 210, 0.6], ['low', 420, 0.6], ['high', 34, 0.7]);
    shaped(tape, (t) => (0.25 + quick[0](t) ** 2 * 0.9 + quick[1](t) ** 3 * 0.6) * (0.55 + slow(t) * 0.6) * (0.35 + BURNS(t) * 0.75));
    it.add(tape, -30);
  }
  {
    // What is left of the water in the wood.
    const slow = [wander(LONG, 0.8, 54), wander(LONG, 3.1, 55)] as const;
    it.add(shaped(air(LONG, 161, ['high', 2200, 0.6], ['low', 8200, 0.6]), (t) => (0.12 + slow[0](t) ** 4 + slow[1](t) ** 6 * 0.6) * (0.3 + BURNS(t))), -39);
  }
  {
    // Sparks. They come in families.
    const tape = it.tape;
    const crackle = (t: number, much: number, side: number) => {
      const hertz = 1300 * 2 ** (random() * 2.2);
      ping(tape, t, hertz, 0.0005 + random() ** 2 * 0.0028, much, side);
      if (much > 0.25) ping(tape, t + 0.0004, hertz * (0.32 + random() * 0.2), 0.002 + random() * 0.003, much * 0.6, side);
    };
    const mood = wander(LONG, 0.35, 56);
    often(LONG, random, (t) => (1.2 + 11 * mood(t) ** 2.2) * (0.35 + BURNS(t)), (t) => {
      const side = clamp(0.5 + bell(random) * 0.17, 0.05, 0.95);
      const much = Math.min(0.85, 0.05 / (random() + 0.02) ** 0.68);
      crackle(t, much, side);
      const more = Math.floor(random() ** 3 * 14);
      for (let i = 0, at = t; i < more; i++) crackle((at += 0.004 + random() ** 2 * 0.07), much * (0.15 + random() * 0.6), clamp(side + bell(random) * 0.05, 0, 1));
    });
    it.add(tape, -30);
  }
  {
    // Now and then something inside gives way, and once in a while somebody brings a new log.
    const tape = it.tape;
    const snap = (t: number, much: number, side: number) => {
      const wood = 420 * 2 ** (random() * 1.2);
      for (const [n, a, fades] of [[1, 0.8, 0.011], [2.32, 0.5, 0.006], [4.1, 0.35, 0.003], [7.7, 0.25, 0.0012]] as const) ping(tape, t, wood * n, fades, much * a, side);
    };
    often(LONG, random, (t) => 0.16 + BURNS(t) * 0.42, (t) => snap(t, 0.25 + random() ** 2 * 0.55, clamp(0.5 + bell(random) * 0.14, 0.1, 0.9)));
    for (const at of LOGS) {
      for (const [later, much, high] of [[0, 1, 88], [0.31, 0.62, 104], [0.44, 0.4, 121]] as const) {
        ping(tape, at + later, high, 0.05, much, 0.46);
        ping(tape, at + later, high * 2.4, 0.028, much * 0.6, 0.48);
        ping(tape, at + later, high * 4.3, 0.013, much * 0.35, 0.5);
      }
      for (let i = 0; i < 90; i++) ping(tape, at + 0.05 + random() ** 1.7 * 2.4, 1500 * 2 ** (random() * 2), 0.0006 + random() * 0.0018, 0.05 + random() ** 3 * 0.4, clamp(0.5 + bell(random) * 0.16, 0, 1));
    }
    it.add(tape, -31);
  }
  {
    // The cat waits until it is warm enough.
    const long = 84;
    const cat = purr(long, 61);
    shaped(cat, (t) => smooth(t / 5) * smooth((long - t) / 7));
    const tape = it.tape;
    cat.forEach((ear, k) => add(tape[k]!, ear, 1, 172));
    it.add(tape, -29.5);
  }
  const all = it.done(0.55, 0.3, 42);
  for (const ear of all) through(ear, ['high', 30], ['high shelf', 9000, 0.7, -2]);
  gently(all, 3.5);
  return master(all, { lufs: -24, most: -1.8 });
}

export const sides = [
  [{ file: 'rain-on-the-roof.mp3', title: 'Rain on the Roof', press: rain }],
  [{ file: 'a-fire-and-later-a-cat.mp3', title: 'A Fire, and Later a Cat', press: fire }],
];
