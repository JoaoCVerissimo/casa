/**
 * Listens to somebody who plays, and knows what they should play. `Patient` waits for the right note for as long as it
 * takes. `Timed` goes on with the beat, and says afterwards what was early, late, wrong or missing. Neither of them knows
 * where the notes come from: a finger, a wire, or a microphone.
 */
import { black, said, whites, written, type Names, type Pitch } from './notes.ts';
import type { Step, Stroke } from './score.ts';

const MANY = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const spelt = (n: number): string => MANY[n] ?? String(n);
const flats = ({ shift }: Pitch) => shift < 0;
const some = (all: string[]): string => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);

/** What went wrong, in a way that helps: which key it was, and where the right one is from there. */
export function remark(played: number, wanted: Pick<Stroke, 'key' | 'pitch'>[], names: Names = 'letters'): string {
  // Whoever has to play three at once meant the one that is closest.
  const near = [...wanted].sort((a, b) => Math.abs(a.key - played) - Math.abs(b.key - played))[0];
  if (!near) return '';
  const was = said(written(played, flats(near.pitch)), names);
  const is = said(near.pitch, names);
  const by = near.key - played;
  const way = by > 0 ? 'right' : 'left';
  if (by % 12 === 0) return `That is ${was} as well, but ${Math.abs(by) === 12 ? 'an octave' : `${spelt(Math.abs(by) / 12)} octaves`} too ${by > 0 ? 'low' : 'high'}. The right one is further to the ${way}.`;
  if (black(near.key) && Math.abs(by) === 1) return `That was ${was}. ${is} is the black key right next to it, on the ${way}.`;
  if (black(played) && Math.abs(by) === 1) return `That was ${was}, a black key. ${is} is the white one right next to it, on the ${way}.`;
  if (!black(played) && !black(near.key)) {
    const far = Math.abs(whites(near.key) - whites(played));
    return `That was ${was}. ${is} is ${far === 1 ? 'the next white key' : `${spelt(far)} white keys further`} to the ${way}.`;
  }
  return `That was ${was}. ${is} is further to the ${way}.`;
}

/** What somebody should press next, in words. */
export function wants({ strokes }: Step, names: Names = 'letters', hands = true): string {
  return (['left', 'right'] as const).flatMap((hand) => {
    const mine = strokes.filter((s) => s.hand === hand);
    if (!mine.length) return [];
    const fingers = mine.every((s) => s.finger) ? `, finger${mine.length > 1 ? 's' : ''} ${some(mine.map((s) => String(s.finger)))}` : '';
    return [`${hands ? `${hand} hand ` : ''}${some(mine.map((s) => said(s.pitch, names)))}${fingers}`];
  }).join('; ');
}

export type Heard =
  | { how: 'right'; stroke: Stroke; done: boolean }
  /** It has been played already, and the others of this step are still missing. */
  | { how: 'again' }
  | { how: 'wrong'; key: number }
  | { how: 'over' };

/** Waits for the right note. */
export class Patient {
  /** Which step it is waiting for. */
  at: number;
  private got = new Set<number>();
  /** The bars in which something went wrong, and how often. */
  readonly slips = new Map<number, number>();
  private wrongHere = false;

  constructor(readonly steps: readonly Step[], readonly from = 0) {
    this.at = from;
  }
  get step(): Step | undefined {
    return this.steps[this.at];
  }
  get over(): boolean {
    return this.at >= this.steps.length;
  }
  /** What is still missing of the step somebody is at. */
  get missing(): Stroke[] {
    return this.step?.strokes.filter((s) => !this.got.has(s.key)) ?? [];
  }
  /**
   * Somebody has pressed a key. Whatever belongs together may also come one after the other: with a mouse there is no
   * other way. `loosely` is for an ear that only hears one note at a time: one of them is enough then.
   */
  press(key: number, loosely = false): Heard {
    const { step } = this;
    if (!step) return { how: 'over' };
    if (this.got.has(key)) return { how: 'again' };
    const stroke = step.strokes.find((s) => s.key === key);
    if (!stroke) {
      // Whoever looks for a note and hits three others has gone wrong once.
      if (!this.wrongHere) this.slips.set(step.bar, (this.slips.get(step.bar) ?? 0) + 1);
      this.wrongHere = true;
      return { how: 'wrong', key };
    }
    this.got.add(key);
    const done = loosely || !this.missing.length;
    if (done) {
      this.got.clear();
      this.wrongHere = false;
      this.at++;
    }
    return { how: 'right', stroke, done };
  }
}

export type How = 'right' | 'early' | 'late' | 'missed';
export interface Result {
  stroke: Stroke;
  how: How;
  /** How many milliseconds too late, or too early if it is less than nothing. */
  off: number;
}

/** How far somebody may be off and still be in time, in milliseconds, and how far off a note still counts as that one. */
export const windows = (beat: number): { good: number; most: number } => ({ good: Math.min(120, Math.max(70, beat * 0.16)), most: Math.min(360, Math.max(190, beat * 0.45)) });

/** Goes on with the beat. Times are in milliseconds, on whatever clock the keys are on as well. */
export class Timed {
  readonly results: Result[];
  /** What was pressed and is nowhere near in the music. */
  readonly wrong: { key: number; bar: number }[] = [];
  private window: ReturnType<typeof windows>;

  constructor(readonly strokes: readonly (Stroke & { time: number })[], beat: number) {
    this.results = strokes.map((stroke) => ({ stroke, how: 'missed', off: 0 }));
    this.window = windows(beat);
  }

  press(key: number, time: number, loosely = false): Result | null {
    const { good, most } = this.window;
    let best = -1;
    this.strokes.forEach((s, i) => {
      if (s.key !== key || this.results[i]!.how !== 'missed' || Math.abs(time - s.time) > most) return;
      if (best < 0 || Math.abs(time - s.time) < Math.abs(time - this.strokes[best]!.time)) best = i;
    });
    if (best < 0) {
      const near = this.strokes.reduce<(typeof this.strokes)[number] | null>((a, b) => (a && Math.abs(a.time - time) <= Math.abs(b.time - time) ? a : b), null);
      if (near) this.wrong.push({ key, bar: near.bar });
      return null;
    }
    const off = time - this.strokes[best]!.time;
    const how: How = Math.abs(off) <= good ? 'right' : off < 0 ? 'early' : 'late';
    const it = (this.results[best] = { stroke: this.strokes[best]!, how, off });
    // An ear that only hears one note at a time cannot tell whether the others were there as well.
    if (loosely) this.strokes.forEach((s, i) => s.at === it.stroke.at && this.results[i]!.how === 'missed' && (this.results[i] = { stroke: s, how, off }));
    return it;
  }

  /** Those bars that would like to be practised. */
  get weak(): number[] {
    const bars = new Map<number, { all: number; bad: number }>();
    for (const { stroke: { bar }, how } of this.results) {
      const it = bars.get(bar) ?? { all: 0, bad: 0 };
      bars.set(bar, { all: it.all + 1, bad: it.bad + (how === 'right' ? 0 : how === 'missed' ? 1 : 0.5) });
    }
    for (const { bar } of this.wrong) if (bars.has(bar)) bars.get(bar)!.bad += 0.5;
    return [...bars].filter(([, { all, bad }]) => bad / all >= 0.25).map(([bar]) => bar).sort((a, b) => a - b);
  }

  get count(): Record<How | 'wrong' | 'all', number> {
    const many = (how: How) => this.results.filter((r) => r.how === how).length;
    return { right: many('right'), early: many('early'), late: many('late'), missed: many('missed'), wrong: this.wrong.length, all: this.results.length };
  }
}

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${spelt(n)} times`);
/** `bars 2, 3 and 5`. */
export const barsIn = (bars: number[]): string => `bar${bars.length > 1 ? 's' : ''} ${some(bars.map(String))}`;

/** What there is to say about it afterwards: what was good first, then the one thing that helps most. `name` is how bars are counted. */
export function verdict(it: Timed, name: (bar: number) => number): string[] {
  const { right, early, late, missed, wrong, all } = it.count;
  const played = all - missed;
  if (!played) return ['I did not hear any of the notes. The first one comes after the clicks.'];
  const says = [missed ? `${played} of ${all} notes were there.` : right === all && !wrong ? `All ${all} notes, and all of them in time.` : `All ${all} notes were there.`];
  if (wrong) says.push(`${wrong === 1 ? 'One other key' : `${spelt(wrong)[0]!.toUpperCase()}${spelt(wrong).slice(1)} other keys`} got in the way.`);
  const off = early + late;
  if (!missed && !off && !wrong) return says;
  const where = (how: How) => {
    const bars = it.results.filter((r) => r.how === how).map((r) => r.stroke.bar);
    return name([...bars].sort((a, b) => bars.filter((x) => x === b).length - bars.filter((x) => x === a).length || a - b)[0]!);
  };
  if (early > late) says.push(`You were ahead of the beat ${times(early)}${early > 1 ? `, most of all in bar ${where('early')}` : ` in bar ${where('early')}`}. Count aloud, and let the click come first.`);
  else if (late) says.push(`You came after the beat ${times(late)}${late > 1 ? `, most of all in bar ${where('late')}` : ` in bar ${where('late')}`}. That mostly means it is too fast for now.`);
  else if (!off) says.push('What you played was in time.');
  const weak = it.weak.map(name);
  if (weak.length && weak.length < 5) says.push(`Have another look at ${barsIn(weak)}.`);
  else if (weak.length) says.push('Try it slower, or one hand at a time.');
  return says;
}
