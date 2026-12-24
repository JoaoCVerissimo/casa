import { dice } from '../../src/lib/dice.ts';
import { add, bell, clamp, curve, loud, loudness, noise, pitch, place, quiet, RATE, through, TURN, within, type Ear, type Stereo } from './sound.ts';

/**
 * A piano with a strip of felt between its hammers and its strings, the way people play at night when somebody
 * is asleep next door. Nothing in it is a recording. Every string has a length, a weight and a stiffness, a
 * hammer runs into it and bounces off again, and what the bridge feels of that goes through a wooden board and
 * then through a room.
 *
 * The numbers for the strings follow Chaigne and Askenfelt, "Numerical simulations of piano strings", 1994.
 */

/** One key going down and coming up again. */
export interface Note {
  /** Seconds. */
  at: number;
  /** 60 is the C in the middle. */
  key: number;
  /** How fast the hammer flies, in metres a second. Half a metre is very soft, two are loud. */
  speed: number;
  /** When the finger leaves the key. */
  until: number;
}

/** When the pedal goes down, and when it comes up. */
export type Pedal = readonly (readonly [down: number, up: number])[];

/** Grams a string weighs, and the hammer that hits it. */
const STRING = curve([[21, 200], [28, 85], [36, 35], [48, 11.5], [60, 3.93], [72, 1.75], [84, 0.88], [96, 0.467], [108, 0.3]], true);
const HAMMER = curve([[21, 6], [36, 4.9], [60, 2.97], [96, 2.2], [108, 2]], true);
/** How hard the felt of the hammer is, and how much harder it gets the more it is pressed. */
const HARD = curve([[21, 1.2e8], [36, 4e8], [60, 4.5e9], [96, 1e12], [108, 3e12]], true);
const MORE = curve([[21, 2.2], [36, 2.3], [60, 2.5], [96, 3]]);
/** Where it hits, as a share of the string. */
const WHERE = curve([[21, 0.12], [60, 0.12], [84, 0.1], [96, 0.0625]]);
/** Thick strings are a little stiff, so their overtones are a little sharp. */
const STIFF = curve([[21, 3e-4], [28, 1.6e-4], [36, 8e-5], [40, 9e-5], [48, 1.6e-4], [60, 3.8e-4], [72, 1.2e-3], [84, 3.6e-3], [96, 9e-3], [108, 2.2e-2]], true);
/** How fast it fades: by itself, and for as long as all the strings of a key pull at the bridge together. */
const FADES = curve([[21, 0.15], [36, 0.23], [48, 0.31], [60, 0.4], [72, 0.58], [84, 1.1], [96, 2.9], [108, 8]], true);
const TOGETHER = curve([[21, 0.4], [36, 0.65], [60, 1.15], [72, 1.6], [84, 2.7], [96, 5.5]], true);
const strings = (key: number) => (key < 31 ? 1 : key < 44 ? 2 : 3);

/** What the bridge feels right after the hammer has hit, and what goes on swinging after that. */
interface Blow {
  start: Float64Array;
  modes: { turns: number; x: number; y: number; fades: number }[];
}

/** How much softer the hammers are because of the strip of felt. The small ones at the top are hard enough to still be heard through it. */
const FELT = curve([[21, 0.05], [48, 0.06], [60, 0.13], [72, 0.6], [84, 1.8], [96, 2]], true);
/** How loud every key should be next to the others, in decibels. */
const EVEN = curve([[21, -1], [36, 0.5], [55, 0], [72, -0.5], [84, -2.5], [96, -5]]);

function strike(key: number, speed: number): Blow {
  const f0 = pitch(key);
  const count = strings(key);
  // All of them are hit at once, so to the hammer they are one string that weighs more.
  const mass = (STRING(key) / 1000) * count;
  const [hammer, hard, more, where, stiff] = [HAMMER(key) / 1000, HARD(key) * FELT(key), MORE(key) - 0.1, WHERE(key), STIFF(key)];
  const many = clamp(Math.floor(9500 / f0), 6, 110);
  const [w, q, v, form] = [new Float64Array(many), new Float64Array(many), new Float64Array(many), new Float64Array(many)];
  for (let k = 0; k < many; k++) {
    const n = k + 1;
    w[k] = TURN * f0 * n * Math.sqrt(1 + stiff * n * n);
    form[k] = Math.sin(Math.PI * n * where);
  }
  const fine = 8;
  const dt = 1 / (RATE * fine);
  /** Long enough for the hammer to be gone, whatever comes back from the far end of the string. It ends right on a sample, where the rest takes over. */
  const steps = (Math.round(0.018 * RATE) - 1) * fine + 1;
  const start = new Float64Array((steps - 1) / fine + 1);
  const pull = 4 * Math.PI * f0 * f0 * mass;
  let [z, fast, before] = [0, speed, 0];
  for (let i = 0; i < steps; i++) {
    let string = 0;
    for (let k = 0; k < many; k++) string += q[k]! * form[k]!;
    const into = z - string;
    // Felt gives back less than it takes.
    const force = into > 0 ? Math.max(0, hard * into ** more * (1 + 0.00018 * ((into - before) / dt) / Math.max(1e-7, into) / 40)) : 0;
    before = into;
    fast -= (force / hammer) * dt;
    z += fast * dt;
    let bridge = 0;
    for (let k = 0; k < many; k++) {
      v[k]! += (-w[k]! * w[k]! * q[k]! + (force * form[k]! * 2) / mass) * dt;
      q[k]! += v[k]! * dt;
      bridge += (k % 2 ? -1 : 1) * (k + 1) * q[k]!;
    }
    if (i % fine === 0) start[i / fine] = bridge * pull;
  }
  const modes = Array.from({ length: many }, (_, k) => {
    const size = (k % 2 ? -1 : 1) * (k + 1) * pull;
    return { turns: w[k]!, x: q[k]! * size, y: (-v[k]! / w[k]!) * size, fades: 1.1e-8 * w[k]! * w[k]! };
  });
  return { start, modes };
}

/** From the seat, low notes are on the left. How much of a key goes to either side. */
const sides = (key: number): [left: number, right: number] => {
  const at = clamp((key - 60) / 52, -1, 1) * 0.42;
  return [Math.cos(((at + 1) * Math.PI) / 4), Math.sin(((at + 1) * Math.PI) / 4)];
};

/** One key, from the moment the hammer hits until nothing is left of it. The felt comes back down after `held` seconds. */
function ring(key: number, blow: Blow, seconds: number, held: number, random: () => number): Float64Array {
  const out = new Float64Array(Math.round(Math.min(seconds, clamp(24 / FADES(key), 1, 26)) * RATE));
  out.set(blow.start.subarray(0, Math.min(out.length, blow.start.length)));
  const strongest = Math.max(...blow.modes.map(({ x, y }) => Math.hypot(x, y)));
  const many = strings(key) > 1;
  for (const { turns, x, y, fades } of blow.modes) {
    if (Math.hypot(x, y) < strongest * 2e-5) continue;
    // Strings are never quite in tune with each other. At first they pull together, and what they do not agree on goes on for longer.
    const alone = many ? 0.2 + random() * 0.16 : 0.12;
    const apart = TURN * (many ? 0.12 + random() * 0.36 : 0.04) * (random() < 0.5 ? -1 : 1) * Math.min(2.2, 0.6 + (turns / TURN) * 0.0009);
    for (const [share, detuned, rate] of [[1 - alone, 0, FADES(key) + TOGETHER(key) + fades], [alone, apart, FADES(key) + fades]] as const) {
      const step = Math.exp(-rate / RATE);
      const [c, s] = [Math.cos((turns + detuned) / RATE) * step, Math.sin((turns + detuned) / RATE) * step];
      let [p, q] = [x * share, y * share];
      const least = strongest * 6e-6;
      for (let i = blow.start.length; i < out.length; i++) {
        [p, q] = [p * c - q * s, p * s + q * c];
        out[i]! += p;
        if (!(i & 1023) && Math.abs(p) + Math.abs(q) < least) break;
      }
    }
  }
  // The felt does not take all of it at once. The small strings at the top have none.
  const damps = key > 90 ? 0 : 1 / DAMPS(key);
  const off = Math.round(held * RATE);
  for (let i = Math.max(0, off); damps && i < out.length; i++) out[i]! *= Math.exp((-(i - off) / RATE) * damps * Math.min(1, (i - off) / (RATE * 0.02)));
  return out;
}
const DAMPS = curve([[21, 0.11], [60, 0.055], [90, 0.03]]);

/** Both ears are in the same room, so each of them hears what comes from the other side as well. */
const ACROSS = 0.34;

/** What the strings sit on, and what is around all of it. */
class Hall {
  /** The board under the strings: a sheet of spruce that likes some notes better than others, and does not care much for the very low ones. */
  private board: Stereo;
  private room: Stereo;
  private wet: number;

  constructor(seed: number, { lasts, wet }: { lasts: number; wet: number }) {
    this.wet = wet;
    this.board = place({ lasts: [[60, 0.34], [200, 0.3], [800, 0.2], [3000, 0.1], [9000, 0.05]], gains: [[50, -14], [90, -3], [180, 1], [600, 0], [1500, -2], [3500, -7], [8000, -16]], first: 0.0004, builds: 0.004, wide: 0.75, seed: seed + 11 });
    this.room = place({ lasts: [[80, lasts * 1.15], [500, lasts], [2500, lasts * 0.72], [8000, lasts * 0.36]], gains: [[60, -9], [150, -1], [800, 0], [4000, -4], [10000, -12]], first: 0.013, builds: 0.05, wide: 1, seed: seed + 23 });
  }

  /** What somebody hears of what the strings do. */
  hear(strings: Stereo): Stereo {
    const near = strings.map((ear, side) => {
      const all = through(ear.slice() as Ear, ['high', 48, 0.8], ['bell', 190, 0.9, 2.5], ['high shelf', 2600, 0.6, -5]);
      add(all, within(ear, this.board[side]!), 0.4);
      return all;
    }) as Stereo;
    const all = new Float32Array(near[0].length);
    add(all, near[0], 0.5);
    add(all, near[1], 0.5);
    return near.map((ear, side) => {
      const out = ear.slice() as Ear;
      add(out, near[1 - side]!, ACROSS);
      add(out, within(all, this.room[side]!), this.wet);
      return out;
    }) as Stereo;
  }
}

export interface Take {
  notes: readonly Note[];
  pedal: Pedal;
  seconds: number;
  seed?: number;
  /** How long the echo lasts, and how much of it there is. */
  room?: { lasts: number; wet: number };
}

/** When a string goes quiet: once the finger is off the key, and the pedal is not down. */
const ends = (until: number, pedal: Pedal): number => pedal.find(([down, up]) => until >= down && until < up)?.[1] ?? until;

/** Plays all of it, and says what it sounds like in the room. */
export function piano({ notes, pedal, seconds, seed = 1, room = { lasts: 1.3, wet: 0.26 } }: Take): Stereo {
  const random = dice(seed);
  const hall = new Hall(seed, room);

  // Somebody has to voice it first: play every key, listen to it in its room, and make it as loud as it should be.
  const voices = new Map<number, number>();
  for (const key of new Set(notes.map((n) => n.key))) {
    const alone = ring(key, strike(key, 0.7), 1, 1, dice(key));
    const heard = hall.hear(sides(key).map((side) => Float32Array.from(alone, (x) => x * side)) as Stereo);
    voices.set(key, loud(EVEN(key) - loudness(heard)));
  }

  /** What the strings do to the bridge, on the left and on the right, and what the keys and hammers do to the wood. */
  const [low, high, knocks] = [quiet(seconds), quiet(seconds), quiet(seconds)];
  const thump = through(noise(0.12, seed + 5), ['low', 420, 0.8], ['high', 60, 0.7]).map((x, i) => x * Math.exp(-i / (RATE * 0.016)) * Math.min(1, i / 60)) as Ear;
  const blows = new Map<string, Blow>();
  for (const { at, key, speed, until } of notes) {
    const name = `${key} ${Math.round(speed * 50)}`;
    let blow = blows.get(name);
    if (!blow) blows.set(name, (blow = strike(key, Math.round(speed * 50) / 50)));
    const from = Math.round(at * RATE);
    const out = ring(key, blow, seconds - at, ends(until, pedal) - at, random);
    const [a, b] = sides(key).map((x) => x * voices.get(key)!) as [number, number];
    for (let i = 0; i < out.length && from + i < low.length; i++) {
      low[from + i]! += out[i]! * a;
      high[from + i]! += out[i]! * b;
    }
    // Somewhere below, a key lands on a piece of felt, and later on it comes up again.
    add(knocks, thump, (0.55 + speed * 0.5) * (0.8 + random() * 0.4), at - 0.004);
    if (until < seconds - 0.2) add(knocks, thump, 0.16 + random() * 0.1, until + 0.03);
  }

  const strongest = [low, high].reduce((most, ear) => ear.reduce((m, x) => Math.max(m, Math.abs(x)), most), 0);
  for (const ear of [low, high]) for (let i = 0; i < ear.length; i++) ear[i]! /= strongest;
  sympathy(low, high, notes, pedal, seconds, random);
  for (const ear of [low, high]) add(ear, knocks, loud(-33));
  return hall.hear([low, high]);
}

/** With the pedal down every string is free, and swings along a little with everybody else. */
function sympathy(low: Ear, high: Ear, notes: readonly Note[], pedal: Pedal, seconds: number, random: () => number): void {
  const heard = quiet(seconds);
  add(heard, low, 0.7);
  add(heard, high, 0.7);
  const down = new Uint8Array(heard.length);
  for (const [a, b] of pedal) down.fill(1, Math.round(a * RATE), Math.round(Math.min(seconds, b) * RATE));
  const [left, right] = [quiet(seconds), quiet(seconds)];
  // Only strings that share something with what is being played have anything to say.
  const used = new Set(notes.map(({ key }) => key % 12));
  for (let key = 28; key < 88; key++) {
    if (![0, 5, 7].some((k) => used.has((key + k) % 12))) continue;
    for (let n = 1; n <= (key < 52 ? 5 : key < 66 ? 3 : 1); n++) {
      const turns = TURN * pitch(key) * n * Math.sqrt(1 + STIFF(key) * n * n) * (1 + bell(random) * 0.0004);
      if (turns > TURN * 3500) break;
      const [free, still] = [Math.exp(-(FADES(key) * 1.4 + 1.1e-8 * turns * turns) / RATE), Math.exp(-18 / RATE)];
      const [c, s] = [Math.cos(turns / RATE), Math.sin(turns / RATE)];
      const gain = (2.2 / RATE) / n;
      const side = random();
      let [p, q] = [0, 0];
      for (let i = 0; i < heard.length; i++) {
        const keep = down[i] ? free : still;
        [p, q] = [(p * c - q * s) * keep + heard[i]! * gain, (p * s + q * c) * keep];
        left[i]! += q * (1 - side);
        right[i]! += q * side;
      }
    }
  }
  const power = (ear: Ear) => Math.sqrt(ear.reduce((sum, x) => sum + x * x, 0) / ear.length);
  const gain = (loud(-21) * power(heard)) / Math.max(1e-9, power(left) + power(right));
  add(low, left, gain);
  add(high, right, gain);
}
