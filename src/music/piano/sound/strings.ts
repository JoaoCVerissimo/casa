/**
 * What the strings of a piano do after a hammer has hit them, as arithmetic. Nothing in here has been recorded.
 *
 * An organ has partials that are exactly two, three, four times as high as the lowest one, and they stay as loud as
 * they are. What makes a piano is that none of that is true: strings are stiff, so every partial is a bit too high.
 * They all fade, the high ones sooner. And they fade twice: fast at first, while all strings of a note push the
 * soundboard together, and then slowly, once they no longer agree. That is also why it is never quite still.
 */
import { dice } from '../../../lib/dice.ts';
import { HIGH, hertz, LOW } from '../notes.ts';

/** Every third key has a sound of its own. The ones next to it borrow it and turn it a little faster or slower, which nobody hears. */
export const SAMPLES: readonly number[] = Array.from({ length: 30 }, (_, i) => LOW + 1 + i * 3);
/** Whose sound a key uses. */
export const sampleOf = (key: number): number => LOW + 1 + Math.min(29, Math.max(0, Math.round((key - LOW - 1) / 3))) * 3;
/** The strings of the highest keys have no dampers, because they are quiet before anybody could tell. */
export const UNDAMPED = 90;

/** How stiff the strings are. Wound ones in the bass are thick, short ones in the treble are even stiffer, and the least stiff are in between. */
export const stiff = (key: number): number => 4e-4 * 2 ** ((key - 60) / 10.3) + 2.6e-4 * Math.exp((LOW - key) / 9);
/** How high a partial is. */
export const partial = (key: number, n: number): number => hertz(key) * n * Math.sqrt((1 + stiff(key) * n * n) / (1 + stiff(key)));
/** How long it can be heard, in seconds. */
export const longOf = (key: number): number => Math.min(6, 0.9 + 4.4 * 2 ** ((60 - key) / 17));

/** How loud a partial begins. The hammer hits at an eighth of the length, so it hardly moves the eighth one. */
function loud(key: number, n: number, hz: number): number {
  const struck = 0.12 + 0.88 * Math.abs(Math.sin((Math.PI * n) / 8));
  // Felt is soft, and the soundboard is too small for the lowest notes. What people hear there are the partials.
  const felt = Math.exp(-(hz - hertz(key)) / (1250 + 0.42 * hertz(key)));
  const board = (hz * hz) / (hz * hz + 85 * 85);
  return (struck * felt * board) / n ** 0.75;
}
/** How many decibels a second it loses. */
const fades = (key: number, hz: number): number => 3.5 + 7 * 2 ** ((key - 60) / 13) + 0.0085 * (hz - hertz(key));
/** What is left once the strings no longer pull together: how loud, how much slower it fades, and how far it is out of tune, in cents. */
const MODES = [[1, 1, 0], [0.2, 0.3, 0.75], [0.13, 0.36, -1.05]] as const;

/** One note, struck hard. Softer ones are the same with less on top, see `piano.ts`. */
export function struck(key: number, rate: number, long = longOf(key)): Float32Array<ArrayBuffer> {
  const size = Math.round(long * rate);
  const out = new Float64Array(size);
  const random = dice(key * 31 + 7);
  for (let n = 1; n < 60; n++) {
    const hz = partial(key, n);
    if (hz > Math.min(rate * 0.44, 11_000)) break;
    const first = loud(key, n, hz);
    if (first < 1e-4) continue;
    for (const [much, slow, cents] of MODES) {
      const turn = (2 * Math.PI * hz * 2 ** ((cents * (0.7 + random() * 0.6)) / 1200)) / rate;
      const keeps = 10 ** (-(fades(key, hz) * slow) / 20 / rate);
      // A wave that gets smaller, made of nothing but its own last two steps.
      const [a, b] = [2 * keeps * Math.cos(turn), -keeps * keeps];
      let [before, now] = [0, first * much * keeps * Math.sin(turn)];
      // Nobody hears what is seventy decibels softer than the rest.
      const until = Math.min(size, Math.ceil(Math.log(3e-4 / (first * much)) / Math.log(keeps)));
      for (let i = 1; i < until; i++) {
        out[i]! += now;
        const next = a * now + b * before;
        before = now;
        now = next;
      }
    }
  }
  // The hammer itself: wood and felt, for a moment.
  const knock = 0.05 + 0.1 * Math.max(0, (key - 60) / 48);
  let [low, high] = [0, 0];
  for (let i = 0; i < rate * 0.05; i++) {
    const t = i / rate;
    const noise = random() * 2 - 1;
    low += (noise - low) * 0.05;
    high += (noise - high) * 0.35;
    out[i] = out[i]! + knock * (low * 4.5 * Math.exp(-t / 0.014) + (high - low) * 0.5 * Math.exp(-t / 0.004));
  }
  // It takes a hammer a thousandth of a second to leave a short string, and a few for a long one.
  const touch = (0.0006 + 0.0026 * 2 ** ((40 - key) / 20)) * rate;
  for (let i = 0; i < touch; i++) out[i] = out[i]! * (0.5 - 0.5 * Math.cos((Math.PI * i) / touch));
  // All notes should feel equally loud, and ears hear the lowest and the highest ones less well.
  let power = 0;
  const some = Math.min(size, Math.round(rate * 0.2));
  for (let i = 0; i < some; i++) power += out[i]! ** 2;
  const most = (0.13 * (1 - 0.45 * Math.max(0, (key - 72) / 36))) / Math.sqrt(power / some);
  const end = Math.round(rate * 0.12);
  return Float32Array.from(out, (v, i) => v * most * Math.min(1, (size - i) / end));
}

/** The box around the strings, and a bit of the room: what comes back of a single clap, left and right. */
export function room(rate: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const size = Math.round(rate * 1.1);
  return [3, 4].map((seed) => {
    const random = dice(seed);
    let dark = 0;
    return Float32Array.from({ length: size }, (_, i) => {
      const t = i / rate;
      // High sounds get lost in the wood and in the curtains first.
      dark += (random() * 2 - 1 - dark) * (0.08 + 0.4 * Math.exp(-t / 0.12));
      return t < 0.006 ? 0 : dark * Math.exp(-t / 0.2) * 0.5;
    });
  }) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
}

/** What a damper leaves of a note after it has come down, as a time in seconds. Long strings take longer to stop. */
export const damped = (key: number): number => 0.035 + 0.06 * Math.max(0, (HIGH - 30 - key) / 57);
