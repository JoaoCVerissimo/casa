/**
 * Hears which key of a piano somebody has pressed, one at a time. It looks for the time after which a sound repeats
 * itself, the way Philip McLeod and Geoff Wyvill have described it ("A smarter way to find pitch", 2005). Chords do not repeat themselves in
 * a way that says what is in them, so they are not for this ear. Nothing it hears is kept.
 */
import { HIGH, hertz, LOW } from '../notes.ts';

export interface Found {
  key: number;
  hz: number;
  /** How sure it is, from 0 to 1. */
  clear: number;
  /** It could also be this one, which is higher, if something lower is still fading away. */
  or?: number;
}

/** How much a sound looks like itself `lag` steps later: 1 is exactly the same. */
function alike(x: Float32Array, lag: number, many: number): number {
  let [both, all] = [0, 0];
  for (let i = 0; i < many; i++) {
    const [a, b] = [x[i]!, x[i + lag]!];
    both += a * b;
    all += a * a + b * b;
  }
  return all ? (2 * both) / all : 0;
}

/** After how many steps it repeats itself, if that is not more than `to`. */
function period(x: Float32Array, from: number, to: number, strict: number): { lag: number; clear: number } | null {
  const many = x.length - to - 1;
  if (many < from * 2) return null;
  const all = new Float32Array(to + 2);
  for (let lag = 1; lag <= to + 1; lag++) all[lag] = alike(x, lag, many);
  const peaks: { lag: number; clear: number }[] = [];
  // It is like itself at nothing anyway. What counts begins after it has been unlike itself once.
  let lag = 1;
  while (lag <= to && all[lag]! > 0) lag++;
  let best = -1;
  for (; lag <= to; lag++) {
    if (all[lag]! <= 0) {
      if (best > 0) peaks.push(between(all, best));
      best = -1;
    } else if (lag >= from && all[lag]! > all[lag - 1]! && all[lag]! >= all[lag + 1]! && (best < 0 || all[lag]! > all[best]!)) best = lag;
  }
  if (best > 0) peaks.push(between(all, best));
  const most = Math.max(0, ...peaks.map((p) => p.clear));
  // Twice as long fits as well. So it is the first one that is nearly as good as the best.
  return peaks.find((p) => p.clear >= most * strict) ?? null;
}
/** The top of the hill is somewhere between three points. */
function between(all: Float32Array, i: number): { lag: number; clear: number } {
  const [a, b, c] = [all[i - 1]!, all[i]!, all[i + 1]!];
  const bend = a - 2 * b + c;
  const by = bend ? (0.5 * (a - c)) / bend : 0;
  return { lag: i + by, clear: Math.min(1, b - 0.25 * (a - c) * by) };
}

/** A quarter of the steps, with nothing in them that would fold back. */
function fewer(x: Float32Array): Float32Array {
  const out = new Float32Array(Math.floor((x.length - 8) / 4));
  for (let i = 0; i < out.length; i++) {
    const k = i * 4;
    out[i] = (x[k]! + x[k + 7]!) * 0.045 + (x[k + 1]! + x[k + 6]!) * 0.105 + (x[k + 2]! + x[k + 5]!) * 0.16 + (x[k + 3]! + x[k + 4]!) * 0.19;
  }
  return out;
}

/** How loud it is. */
export const power = (x: Float32Array, from = 0, to = x.length): number => {
  const [first, last] = [Math.round(from), Math.round(to)];
  let sum = 0;
  for (let i = first; i < last; i++) sum += x[i]! ** 2;
  return Math.sqrt(sum / Math.max(1, last - first));
};

/** Up from the first of these, every step of the sound counts. Below the second one, a quarter of them will do. */
const [FINE, COARSE] = [250, 800];
/** How many times something has to repeat itself to be believed. */
const TIMES = 3.2;

/** Which key it was, or nothing if nobody could tell. */
export function recognise(x: Float32Array, rate: number): Found | null {
  const [low, high] = [hertz(LOW) * 0.97, hertz(HIGH) * 1.03];
  // A high note has lost most of itself after a moment, so its beginning counts.
  const fine = x.subarray(0, 2600);
  const near = period(fine, Math.floor(rate / high), Math.ceil(rate / FINE), 0.94);
  const few = fewer(x);
  const far = period(few, Math.floor(rate / 4 / COARSE), Math.min(Math.ceil(rate / 4 / low), Math.floor(few.length / (TIMES - 1))), 0.9);
  let it = far && far.clear > 0.72 ? { lag: far.lag * 4, clear: far.clear } : null;
  if (near && near.clear > 0.6) {
    // A low note looks a bit like itself after a short while as well, but not as much as it does after the right one. To be
    // fair, both have to be looked at with everything that is in them, hiss and all.
    let whole = 0;
    const same = it && it.lag * 2.2 < fine.length ? fine : x;
    const room = it ? same.length - Math.ceil(it.lag) - 4 : 0;
    if (it && room > it.lag) for (let by = -3; by <= 3; by++) whole = Math.max(whole, alike(same, Math.round(it.lag) + by, room));
    if (near.clear > whole * 0.93) it = { lag: near.lag, clear: Math.max(near.clear, it?.clear ?? 0) };
  }
  if (!it) return null;
  const hz = rate / it.lag;
  const named = (lag: number) => Math.round(69 + 12 * Math.log2(rate / lag / 440));
  const key = named(it.lag);
  return key < LOW || key > HIGH ? null : { key, hz, clear: it.clear, ...(near && near.clear > 0.6 && named(near.lag) !== key && { or: named(near.lag) }) };
}

/**
 * Takes a note away that is still fading. A sound minus itself one period earlier is nothing at all, and whatever else
 * there is keeps its own period. Together, a C and an E would repeat themselves like a C two octaves further down.
 */
function without(x: Float32Array, from: number, lag: number): Float32Array {
  const whole = Math.floor(lag);
  const by = lag - whole;
  const out = new Float32Array(x.length - from);
  for (let i = 0; i < out.length; i++) {
    const k = from + i - whole;
    out[i] = x[from + i]! - x[k]! * (1 - by) - x[k - 1]! * by;
  }
  return out;
}

/** What it takes to call something a note: how loud, and how much louder than everything in the moment before. */
const QUIET = 0.006;
const LOUDER = 1.3;
const AGAIN = 1.9;
/** How much has to be left of a sound without the note before, for that to be another note. */
const REST = 0.3;
/** It looks at the sound in pieces of so many seconds, and a moment has so many of them. The lowest string needs all of one to move once to each side. */
const PIECE = 0.006;
const MOMENT = 10;
/** After how many seconds it can tell a low note that fades from a high one that begins. */
const FADED = 0.13;

/** Listens all the time, and says whenever a key has been pressed, and when that was. */
export class Hearing {
  private rate: number;
  /** When the last note began that it has said something about, and which one that was. */
  private said = -1;
  private last: number | null = null;

  constructor(rate: number) {
    this.rate = rate;
  }

  /** What is new since `from`, if another note was there before and has not gone yet. */
  private fresh(x: Float32Array, from: number, late: boolean): Found | null {
    const { rate } = this;
    const before = x.subarray(Math.max(0, from - Math.round(rate * 0.1)), from - Math.round(rate * 0.004));
    if (before.length < rate * 0.04) return null;
    const old = recognise(before, rate);
    if (!old || old.clear < 0.8) return null;
    const lag = rate / old.hz;
    const start = late ? x.length - Math.round(rate * 0.075) : from + Math.round(Math.max(rate * 0.008, lag));
    if (start - lag < 2 || x.length - start < rate * 0.03) return null;
    const rest = without(x, start, lag);
    // The same note again goes away as well, and so does its octave. Then there is nothing to be learnt from this.
    if (power(rest) < power(x, start) * REST) return null;
    const found = recognise(rest, rate);
    return found && found.clear > 0.8 ? { key: found.key, hz: found.hz, clear: found.clear } : null;
  }

  /** `x` is the last quarter of a second, and `now` is when it ends, in seconds. */
  hear(x: Float32Array, now: number): { key: number; at: number } | null {
    const { rate } = this;
    const piece = Math.round(rate * PIECE);
    const many = Math.floor(x.length / piece);
    const begin = x.length - many * piece;
    const loud = Array.from({ length: many }, (_, i) => power(x, begin + i * piece, begin + (i + 1) * piece));
    if (Math.max(...loud.slice(-4)) < QUIET) return null;
    // Where it got louder all of a sudden, looking back from now.
    for (let i = many - 1; i > 0; i--) {
      // What happened before this moment of sound began is not known, so a note at its very beginning has had its chance.
      if (i < MOMENT) return null;
      const before = Math.max(...loud.slice(i - MOMENT, i));
      if (loud[i]! < QUIET || Math.max(...loud.slice(i, i + 3)) < before * LOUDER || loud[i]! < before) continue;
      // The same hill goes on to the left. Its foot is where it began.
      let foot = i;
      while (foot > 3 && loud[foot - 1]! > loud[foot - 2]! * 1.12) foot--;
      const from = begin + foot * piece;
      const since = (x.length - from) / rate;
      const at = now - since;
      // It has been named already. And the hammer makes a noise before the string makes a note.
      if (at < this.said + 0.07 || since < 0.04) return null;
      const late = since > FADED;
      const found = this.fresh(x, from, late) ?? recognise(x.subarray(late ? x.length - Math.round(rate * 0.075) : from + Math.round(rate * 0.008)), rate) ?? (late ? recognise(x.subarray(from), rate) : null);
      // A low note needs longer. If it is over before anybody could tell, it was something else.
      if (!found || found.clear < 0.8) return null;
      // The same one again, or an octave above it while it fades away? That takes a moment longer.
      if (!late && found.or !== undefined && this.last !== null && found.key <= this.last) return null;
      // A low string swells all by itself. To count as struck again, it has to be a lot louder than it was.
      const just = found.key < 45 ? before : Math.max(...loud.slice(i - 3, i));
      if (found.key === this.last && (at < this.said + 0.1 + 6 / found.hz || Math.max(...loud.slice(i, i + 3)) < just * AGAIN)) continue;
      this.said = at;
      this.last = found.key;
      return { key: found.key, at };
    }
    return null;
  }
}
