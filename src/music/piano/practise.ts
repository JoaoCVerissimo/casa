import { Patient, Timed, windows } from './follow.ts';
import { hub, type Pressed } from './hub';
import { clicks, countIn, steps, strokes, tickOf, type Hands, type Score, type Step, type Stroke } from './score.ts';
import { grand } from './sound/grand';

/** `wait` stands still until the right key is down, `beat` goes on, and `hear` plays it for somebody who only listens. */
export type Way = 'wait' | 'beat' | 'hear';
export interface Wish {
  hands: Hands;
  /** 1 is as fast as the piece should be. */
  pace: number;
  /** From which bar to which. */
  from: number;
  to: number;
  /** Over and over. */
  again: boolean;
  click: boolean;
  /** The house plays the hand that somebody leaves out. */
  other: boolean;
}
export type End = { way: 'wait'; slips: Map<number, number> } | { way: 'beat'; timed: Timed } | { way: 'hear' };
/** What there is to be seen and read while somebody plays. */
export interface Told {
  /** The moment that is next, and everything that has to be pressed then. */
  at(moment: number | null, step: Step | null): void;
  /** Counting in: one, two, three, four. */
  count(number: number): void;
  right(stroke: Stroke, how: 'right' | 'early' | 'late'): void;
  wrong(key: number, step: Step | null): void;
  missed(stroke: Stroke): void;
  over(end: End): void;
}
interface Cue {
  /** In seconds, on the clock of the loudspeakers. */
  at: number;
  run(at: number): void;
}

/** How far ahead sounds are handed over, in seconds. A page that is busy for a moment does not stumble then. */
const AHEAD = 0.14;
/** The hand the house plays is in the background. */
const SOFT = 0.42;

/** One go at a few bars. */
export class Practise {
  way: Way | null = null;
  /** Only one note at a time gets through, because a microphone is listening. Then the house keeps quiet as well. */
  ear = false;
  private patient: Patient | null = null;
  private timed: Timed | null = null;
  private wish!: Wish;
  private sounds: Cue[] = [];
  private sights: Cue[] = [];
  private clock = 0;
  private quiet: () => void;

  constructor(private score: Score, private told: Told) {
    this.quiet = hub.listen((key, it) => it && it.from !== 'house' && key >= 0 && this.press(it));
  }
  /** Nobody needs it any more. */
  close(): void {
    this.stop();
    this.quiet();
  }
  /** What the patient one is still waiting for. */
  get missing(): Stroke[] {
    return this.patient?.missing ?? [];
  }
  /** What to play, within the bars somebody wants. */
  private within<T extends { bar: number }>(all: T[]): T[] {
    return all.filter(({ bar }) => bar >= this.wish.from && bar <= this.wish.to);
  }
  private get others(): Hands | null {
    const { hands } = this.wish;
    return hands === 'both' ? null : hands === 'right' ? 'left' : 'right';
  }

  start(way: Way, wish: Wish): void {
    this.stop();
    grand.open();
    this.way = way;
    this.wish = wish;
    if (way === 'wait') {
      const all = this.within(steps(this.score, wish.hands));
      this.patient = new Patient(all);
      // Whatever the other hand plays before this one begins.
      this.accompany(this.score.bars[wish.from]!.at, all[0]?.at ?? Infinity);
      this.next();
    } else this.run(way, 0.2);
  }
  stop(): void {
    clearInterval(this.clock);
    this.sounds = [];
    this.sights = [];
    const was = this.way;
    this.way = this.patient = this.timed = null;
    if (!was) return;
    grand.hush();
    hub.clear();
    this.told.at(null, null);
  }

  private next(): void {
    const { step } = this.patient!;
    this.told.at(step?.at ?? null, step ?? null);
  }
  private press({ key, time, from }: Pressed): void {
    const loosely = from === 'ear';
    if (this.way === 'wait') {
      const it = this.patient!;
      const { step } = it;
      const heard = it.press(key, loosely);
      if (heard.how === 'wrong') this.told.wrong(key, step!);
      if (heard.how !== 'right') return;
      this.told.right(heard.stroke, 'right');
      if (!heard.done) return this.told.at(step!.at, step!);
      this.accompany(step!.at, it.step?.at ?? Infinity);
      if (!it.over) return this.next();
      const { slips } = it;
      if (this.wish.again) {
        this.patient = new Patient(it.steps);
        this.told.over({ way: 'wait', slips });
        return this.next();
      }
      // The last notes may sound for as long as they like.
      this.way = this.patient = null;
      hub.wanted = [];
      this.told.at(null, null);
      this.told.over({ way: 'wait', slips });
    } else if (this.way === 'beat') {
      const heard = grand.heard(time) * 1000;
      const it = this.timed!.press(key, heard, loosely);
      if (it) this.told.right(it.stroke, it.how === 'missed' ? 'right' : it.how);
      else if (heard > (this.timed!.strokes[0]?.time ?? 0) - 400) this.told.wrong(key, null);
    }
  }
  /** While the house waits, it plays what the other hand has to do until the next note somebody is asked for. */
  private accompany(from: number, to: number): void {
    const { others } = this;
    if (!others || !this.wish.other || this.ear) return;
    const tick = tickOf(this.score, this.wish.pace);
    for (const s of this.within(strokes(this.score, others))) if (s.at >= from && s.at < to) this.house(s, grand.now + (s.at - from) * tick, tick, SOFT);
    this.tick();
  }

  /** The house plays one note, and one can see it on the keys as well. */
  private house(s: Stroke, at: number, tick: number, strength: number): void {
    const end = s.at + s.long;
    // The pedal holds it for longer than the finger does.
    const foot = this.score.pedal.find((p) => p.from <= end && p.to > end);
    const first = this.score.bars[s.bar]!.at === s.at ? 0.06 : 0;
    this.sounds.push({ at, run: (at) => grand.sound(s.key, strength + first, at, ((foot?.to ?? end) - s.at) * tick - 0.03) });
    this.sights.push({ at, run: () => hub.press(s.key, strength, 'house') }, { at: at + s.long * tick - 0.05, run: () => hub.release(s.key) });
  }

  /** Goes on with the beat, whoever plays. */
  private run(way: 'beat' | 'hear', soon: number): void {
    const { score, wish } = this;
    const tick = tickOf(score, wish.pace);
    const beat = (32 / score.time[1]) * tick;
    const before = way === 'beat' ? countIn(score, wish.from) : 0;
    const begin = score.bars[wish.from]!.at;
    const last = score.bars[wish.to]!;
    const zero = grand.now + soon + before * beat;
    const when = (at: number) => zero + (at - begin) * tick;
    const quiet = this.ear && way === 'beat';
    for (let i = 0; i < before; i++) {
      const at = zero - (before - i) * beat;
      // The number that belongs to each click. A bar that is only the end of one gets counted from its middle on.
      const number = (i % score.time[0]) + 1;
      this.sounds.push({ at, run: (at) => grand.click(number === 1, at) });
      this.sights.push({ at, run: () => this.told.count(number) });
    }
    if (wish.click) for (const { at, first } of clicks(score, wish.from, wish.to)) this.sounds.push({ at: when(at), run: (at) => grand.click(first, at) });
    const own = this.within(steps(score, wish.hands));
    for (const step of own) this.sights.push({ at: when(step.at), run: () => this.told.at(step.at, step) });
    const plays = way === 'hear' ? wish.hands : this.others;
    if (plays && (way === 'hear' || (wish.other && !quiet))) for (const s of this.within(strokes(score, plays))) this.house(s, when(s.at), tick, way === 'hear' ? 0.6 : SOFT);
    if (way === 'hear' && wish.other && this.others) for (const s of this.within(strokes(score, this.others))) this.house(s, when(s.at), tick, SOFT);
    const end = when(last.at + last.long);
    if (way === 'beat') {
      const own = this.within(strokes(score, wish.hands)).map((s) => ({ ...s, time: when(s.at) * 1000 }));
      const timed = (this.timed = new Timed(own, beat * 1000));
      const most = windows(beat * 1000).most / 1000;
      for (const [i, s] of own.entries()) this.sights.push({ at: when(s.at) + most + 0.02, run: () => timed.results[i]!.how === 'missed' && this.told.missed(s) });
    }
    const done = () => {
      const result: End = way === 'beat' ? { way, timed: this.timed! } : { way };
      if (wish.again) {
        this.told.over(result);
        return this.run(way, way === 'hear' ? 0.05 : 0.2);
      }
      clearInterval(this.clock);
      this.way = this.timed = null;
      hub.clear();
      this.told.at(null, null);
      this.told.over(result);
    };
    this.sights.push({ at: end + (way === 'beat' ? 0.4 : 0), run: done });
    this.tick();
  }

  /** Looks what is due, again and again, until nothing is left. */
  private tick(): void {
    clearInterval(this.clock);
    for (const all of [this.sounds, this.sights]) all.sort((a, b) => a.at - b.at);
    const due = (all: Cue[], until: number) => {
      while (all[0] && all[0].at <= until) {
        const cue = all.shift()!;
        cue.run(cue.at);
      }
    };
    const look = () => {
      due(this.sounds, grand.now + AHEAD);
      due(this.sights, grand.now);
      if (!this.sounds.length && !this.sights.length) clearInterval(this.clock);
    };
    this.clock = window.setInterval(look, 12);
    look();
  }
}
