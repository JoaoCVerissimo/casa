import type { Step } from './session.ts';

/** Keeps the time of a workout. It never counts, it always looks at the clock, so it cannot fall behind. */
export class Clock {
  /** When every step begins, in seconds from the start, and at last when all of it is over. */
  readonly starts: readonly number[];
  /** Where it was when it was last started or stopped. */
  private base = 0;
  private since: number | null = null;

  /** `now` is in seconds, and only ever goes up. */
  constructor(readonly steps: readonly Step[], private now: () => number = () => performance.now() / 1000, at = 0) {
    let sum = 0;
    this.starts = [...steps.map((s) => (sum += s.seconds) - s.seconds), sum];
    this.base = Math.min(at, sum);
  }

  get long(): number {
    return this.starts.at(-1)!;
  }
  get running(): boolean {
    return this.since !== null;
  }
  /** How many seconds of it are over. */
  get at(): number {
    return Math.min(this.long, this.base + (this.since === null ? 0 : this.now() - this.since));
  }
  get over(): boolean {
    return this.at >= this.long;
  }
  /** Which step it is in. */
  get index(): number {
    const { at } = this;
    let i = 0;
    while (i < this.steps.length - 1 && this.starts[i + 1]! <= at) i++;
    return i;
  }
  get step(): Step {
    return this.steps[this.index]!;
  }
  /** What is left of this step. */
  get left(): number {
    return this.starts[this.index + 1]! - this.at;
  }

  start(): void {
    this.since ??= this.now();
  }
  stop(): void {
    this.base = this.at;
    this.since = null;
  }
  private jump(to: number): void {
    this.base = Math.min(this.long, Math.max(0, to));
    if (this.since !== null) this.since = this.now();
  }
  /** On to the next step. */
  skip(): void {
    this.jump(this.starts[this.index + 1]!);
  }
  /** Back to where this step began, or to the one before, for whoever is quick. */
  back(): void {
    const i = this.index;
    this.jump(this.starts[this.at - this.starts[i]! > 2.5 ? i : Math.max(0, i - 1)]!);
  }
}

/** What there is to hear: every second, louder at the end of a step, and something else when it changes. */
export type Cue = 'tick' | 'soon' | 'go' | 'rest' | 'side' | 'next' | 'end';

/** Everything there is to hear between two moments, in seconds from the start of the workout. The first one belongs to it, the last one does not. */
export function cues({ steps, starts }: Pick<Clock, 'steps' | 'starts'>, from: number, to: number): { at: number; cue: Cue }[] {
  const list: { at: number; cue: Cue }[] = [];
  const last = starts.at(-1)!;
  const put = (at: number, cue: Cue) => at >= from && at < to && list.push({ at, cue });
  for (let i = 0; i < steps.length; i++) {
    const [begin, end] = [starts[i]!, starts[i + 1]!];
    if (end <= from) continue;
    if (begin >= to) break;
    if (i) put(begin, change(steps[i - 1]!, steps[i]!));
    for (let t = begin + 1; t < end; t++) if (t >= from) put(t, end - t <= 3 ? 'soon' : 'tick');
  }
  put(last, 'end');
  return list;
}

function change(before: Step, now: Step): Cue {
  if (now.phase === 'rest') return 'rest';
  if (now.phase === 'work') return before.phase === 'work' ? 'side' : 'go';
  // Warming up and cooling down go from one thing to the next without a break.
  return before.phase === 'rest' || before.phase === 'ready' ? 'go' : before.id === now.id ? 'side' : 'next';
}
