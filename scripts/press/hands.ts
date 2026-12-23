import { dice } from '../../src/lib/dice.ts';
import type { Note, Pedal } from './piano.ts';
import { bell, mix, smooth } from './sound.ts';

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** `F#4` is a key on the piano. */
export const key = (name: string): number => {
  const [, letter, bent, octave] = /^([A-G])([#b]?)(-?\d)$/.exec(name)!;
  return NAMES[letter!]! + (bent === '#' ? 1 : bent === 'b' ? -1 : 0) + (Number(octave) + 1) * 12;
};
export const keys = (names: string): number[] => names.split(' ').map(key);

/** Part of a piece that somebody would play in one breath: from which beat to which, and how much they take their time at the end. */
export interface Breath {
  from: number;
  to: number;
  /** How much slower the last beat is than the others. */
  slows?: number;
  /** How much faster the middle is. */
  flows?: number;
}

/** Turns beats into seconds, the way people count: they hurry a bit in the middle of a phrase, and wait at the end. */
export function clock(beats: number, tempo: number, breaths: readonly Breath[]): (beat: number) => number {
  const fine = 32;
  const at = new Float64Array(beats * fine + 1);
  let i = 0;
  for (let k = 0; k < beats * fine; k++) {
    const beat = (k + 0.5) / fine;
    while (i < breaths.length - 1 && beat >= breaths[i]!.to) i++;
    const { from, to, slows = 0.05, flows = 0.035 } = breaths[i]!;
    const t = Math.min(1, Math.max(0, (beat - from) / (to - from)));
    const rate = (1 - 0.03 * (1 - smooth(t * 4)) + flows * Math.sin(Math.PI * Math.min(1, t * 1.15))) * (1 - slows * smooth((t - (1 - Math.min(0.5, 3 / (to - from)))) / Math.min(0.5, 3 / (to - from))));
    at[k + 1] = at[k]! + 60 / (tempo * rate) / fine;
  }
  return (beat) => {
    const x = Math.min(beats, Math.max(0, beat)) * fine;
    const k = Math.min(at.length - 2, Math.floor(x));
    return mix(at[k]!, at[k + 1]!, x - k);
  };
}

/** Somebody at the piano. They know the notes, but they are not a machine. */
export class Player {
  readonly notes: Note[] = [];
  readonly pedal: [number, number][] = [];
  private random: () => number;

  constructor(seed: number) {
    this.random = dice(seed);
  }

  /** Never quite on time, never quite the same. */
  press(at: number, key: number, speed: number, until: number, shaky = 0.006): void {
    const real = Math.max(0.01, at + bell(this.random) * shaky);
    this.notes.push({ at: real, key, speed: Math.max(0.16, speed * (1 + bell(this.random) * 0.045)), until: Math.max(real + 0.08, until) });
  }

  /** Several keys at once, from the bottom to the top. The one at the top is what people hear, so it gets a little more. */
  chord(at: number, keys: readonly number[], speed: number, until: number, spread = 0.007): void {
    keys.forEach((k, i) => this.press(at + i * spread, k, speed * (i === keys.length - 1 ? 1.06 : 0.94), until, 0.004));
  }

  /** The foot comes up right after a new note, and goes down again once the old ones are gone. */
  change(at: number, down = 0.17): void {
    const last = this.pedal.at(-1);
    if (last) last[1] = at + 0.012;
    this.pedal.push([at + down, Infinity]);
  }

  up(at: number): void {
    const last = this.pedal.at(-1);
    if (last) last[1] = at;
  }

  get feet(): Pedal {
    return this.pedal;
  }
}
