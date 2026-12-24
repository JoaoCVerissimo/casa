import type { Part } from '../books';
import type { Reads, Says } from './says';

/** A person reads. Somebody has recorded it, and all there is to do is to find the right place in the right recording. */

/** How long it takes until somebody begins with the book, after saying which one it is, and how long they talk after it. A guess, in seconds. */
const [HELLO, BYE] = [16, 7];
/** How often to ask again for something that got lost on the way, and how long to wait before that, in milliseconds. */
const AGAIN = [600, 2500, 6000];
/** A little before the first word, so that nobody hears half of it. */
const EARLY = 0.12;

/** When which letter is said, in one part. The last pair is where the book ends in it. */
export interface Times {
  letters: number[];
  seconds: number[];
  /** False if that is only a guess. */
  sure: boolean;
}

export function timesOf({ says, from, to, seconds }: Part): Times {
  // Short ones have a hello as well.
  if (!says?.length) return { letters: [from, to], seconds: [Math.min(HELLO, seconds * 0.3), seconds - Math.min(BYE, seconds * 0.1)], sure: false };
  const out: Times = { letters: [], seconds: [], sure: true };
  let [letter, tenths] = [0, 0];
  for (let i = 0; i < says.length; i += 2) {
    out.letters.push((letter += says[i]!));
    out.seconds.push((tenths += says[i + 1]!) / 10);
  }
  return out;
}

/** The last one that is not larger than `it`. */
function last(all: readonly number[], it: number): number {
  let [low, high] = [0, all.length - 1];
  while (low < high) {
    const m = (low + high + 1) >> 1;
    if (all[m]! <= it) low = m;
    else high = m - 1;
  }
  return low;
}

/** Between two of them it goes on evenly. */
function between(from: readonly number[], to: readonly number[], it: number): number {
  const i = Math.min(last(from, it), from.length - 2);
  const [a, b] = [from[i]!, from[i + 1]!];
  return to[i]! + (to[i + 1]! - to[i]!) * Math.min(1, Math.max(0, (it - a) / Math.max(1e-6, b - a)));
}

export class Tape implements Reads {
  private part = -1;
  private times: Times[];
  private line = -1;
  private wanted: number | null = null;
  private on = false;
  private tries = 0;
  private later = 0;
  private frame = 0;

  constructor(private audio: HTMLAudioElement, private parts: readonly Part[], private says: Says, private where: (file: string) => string) {
    this.times = parts.map(timesOf);
    audio.preload = 'auto';
    audio.addEventListener('playing', () => this.on && (this.tries = 0, this.says.waiting(false), this.look()));
    audio.addEventListener('waiting', () => this.on && this.says.waiting(true));
    audio.addEventListener('loadedmetadata', () => this.seek());
    audio.addEventListener('timeupdate', () => this.on && this.tell());
    audio.addEventListener('ended', () => this.on && this.turn());
    audio.addEventListener('error', () => this.on && this.lost());
    // Somebody has pressed a button on their headphones, or a call came in.
    audio.addEventListener('pause', () => this.on && !audio.ended && !audio.seeking && !this.later && this.halted?.());
  }

  /** Somebody else has stopped it. */
  halted?: () => void;
  until: number | null = null;

  get speed(): number {
    return this.audio.playbackRate;
  }
  set speed(to: number) {
    // A new recording would forget the first of these.
    this.audio.defaultPlaybackRate = to;
    this.audio.playbackRate = to;
  }
  get volume(): number {
    return this.audio.volume;
  }
  set volume(to: number) {
    this.audio.volume = to;
  }

  private partOf(letter: number): number {
    return Math.max(0, last(this.parts.map((p) => p.from), letter));
  }
  /** When a letter is said, in its part. */
  private timeOf(part: number, letter: number): number {
    const { letters, seconds } = this.times[part]!;
    return between(letters, seconds, letter);
  }
  private letterAt(part: number, second: number): number {
    const { letters, seconds } = this.times[part]!;
    return Math.round(between(seconds, letters, second));
  }

  /** Where to begin for that letter. If the time is only a guess, a part begins at its beginning, or the first sentence might be gone. */
  private startOf(part: number, letter: number): number {
    return !this.times[part]!.sure && letter <= this.parts[part]!.from ? 0 : this.timeOf(part, letter);
  }
  /** When the next part comes. */
  private overAt(part: number): number {
    const { seconds, sure } = this.times[part]!;
    return sure ? seconds.at(-1)! : this.parts[part]!.seconds;
  }

  play(letter: number): void {
    this.halt();
    this.on = true;
    this.tries = 0;
    this.line = -1;
    this.go(this.partOf(letter), letter);
  }

  private go(part: number, letter: number): void {
    const { audio } = this;
    this.wanted = Math.max(0, this.startOf(part, letter) - EARLY);
    if (part !== this.part || audio.error) {
      this.part = part;
      this.says.waiting(true);
      audio.src = this.where(this.parts[part]!.file);
    } else this.seek();
    // Browsers only play something right after somebody has touched the page. Later on they remember that.
    void audio.play().catch((e: Error) => {
      if (this.on && e.name === 'NotAllowedError') {
        this.stop();
        this.says.stuck('Press Play once more. This browser wants to be asked twice.');
      }
    });
  }

  private seek(): void {
    // Before it knows how long it is, nobody can go anywhere in it.
    if (this.wanted === null || this.audio.readyState < 1) return;
    if (Math.abs(this.audio.currentTime - this.wanted) > 0.05) this.audio.currentTime = this.wanted;
    this.wanted = null;
  }

  stop(): void {
    this.halt();
    this.audio.pause();
  }
  private halt(): void {
    this.on = false;
    clearTimeout(this.later);
    this.later = 0;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Says where it is, as long as somebody can see it: that is a lot more often than the browser does it by itself. */
  private look = (): void => {
    this.frame = 0;
    if (!this.on || this.audio.paused) return;
    this.tell();
    if (!document.hidden) this.frame = requestAnimationFrame(this.look);
  };

  private tell(): void {
    if (this.wanted !== null || this.part < 0) return;
    const { letters, seconds, sure } = this.times[this.part]!;
    const now = this.audio.currentTime + EARLY;
    if (this.until !== null && (this.parts[this.part]!.from >= this.until || (this.until < this.parts[this.part]!.to && now >= this.timeOf(this.part, this.until)))) return this.end();
    if (sure) {
      const i = last(seconds, now);
      // Whatever somebody says after the last word is not in the book.
      if (i === letters.length - 1 && now > seconds[i]! + 0.5) return this.turn();
      if (i !== this.line && i < letters.length - 1) {
        this.line = i;
        this.says.line(letters[i]!, letters[i + 1]!, this.letterAt(this.part, now));
      }
    }
    this.says.near(this.letterAt(this.part, now));
  }

  /** The next part. */
  private turn(): void {
    const next = this.part + 1;
    this.line = -1;
    if (next < this.parts.length && (this.until === null || this.parts[next]!.from < this.until)) return this.go(next, this.parts[next]!.from);
    this.end();
  }
  private end(): void {
    this.stop();
    this.says.done();
  }

  private lost(): void {
    const at = this.letterAt(this.part, this.wanted ?? this.audio.currentTime);
    this.says.waiting(true);
    if (this.tries >= AGAIN.length) {
      this.stop();
      return this.says.stuck('The recording did not arrive. It comes from the Internet Archive, which may be busy, or you may be offline.');
    }
    clearTimeout(this.later);
    this.later = window.setTimeout(() => {
      this.later = 0;
      const { part } = this;
      this.part = -1;
      if (this.on) this.go(part, at);
    }, AGAIN[this.tries++]);
  }

  long(from: number, to: number): number {
    if (to <= from) return 0;
    const first = this.partOf(from);
    let last = this.partOf(to);
    // Where one part ends the next one begins, but nobody has heard any of that yet.
    if (last > first && to <= this.parts[last]!.from) last--;
    let sum = 0;
    for (let i = first; i <= last; i++) {
      const { from: a, to: b } = this.parts[i]!;
      sum += (i === last && to < b ? this.timeOf(i, to) : this.overAt(i)) - this.startOf(i, i === first ? from : a);
    }
    return Math.max(0, sum) / (this.speed || 1);
  }

  leap(letter: number, seconds: number): number {
    let part = this.partOf(letter);
    let time = this.startOf(part, letter) + seconds * this.speed;
    for (;;) {
      const begins = this.startOf(part, this.parts[part]!.from);
      const over = this.overAt(part);
      if (time < begins && part > 0) time = this.overAt(--part) - (begins - time);
      else if (time > over && part < this.parts.length - 1) time = this.startOf(++part, this.parts[part]!.from) + (time - over);
      else return this.letterAt(part, Math.min(over, Math.max(begins, time)));
    }
  }
}
