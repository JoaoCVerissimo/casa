import type { Chapter } from '../text/chapters';
import { blockAt } from '../text/chapters';
import { type Line, lineAt, linesOf, PACE } from '../text/sentences';
import type { Reads, Says } from './says';
import type { Speaker } from './speakers';

/** The computer reads, with one of the voices it has anyway. Nothing gets downloaded, and the text stays where it is, unless somebody has let a voice read that lives somewhere else. */

/** What is needed of `speechSynthesis`, so that a test can bring its own. */
export interface Synth {
  speak(it: SpeechSynthesisUtterance): void;
  cancel(): void;
}

/** Voices that live somewhere else stop in the middle of whatever takes longer than a quarter of a minute. */
const [NEAR_MOST, FAR_MOST] = [280, 170];
/**
 * A voice that has been interrupted needs a moment before it can go on, in milliseconds. If somebody asks it to in the same
 * instant, one time in eight it never says another word. That was in Chrome on a Mac, and with this it did not happen once.
 */
const BREATH = 90;
/** How long to wait for a word before asking again, in milliseconds. The first voice of the day can take five seconds to wake up. */
const PATIENCE = { first: 8000, asleep: 5000, far: 6000, near: 2600 };
/** So many times. If that does not help either, nothing does. */
const AGAIN = 2;
/** Somebody in this computer has already said something, so it can. */
let awake = false;

interface Coming {
  it: SpeechSynthesisUtterance;
  chapter: number;
  /** The line, and which one that is. */
  line: Line;
  n: number;
  /** How many letters of it were left out, because somebody goes on in the middle. */
  cut: number;
  begun?: boolean;
  /** The last word it has got to. */
  got?: number;
}

export class Voice implements Reads {
  speed = 1;
  volume = 1;
  until: number | null = null;
  /** How many letters it says in a second at normal speed. It gets to know itself. */
  pace = PACE;
  private speaker: Speaker<SpeechSynthesisVoice> | null = null;
  /** Everything that has been handed over and not been said yet. If nobody keeps them, some browsers forget them, and never say when they are done. */
  private coming: Coming[] = [];
  private lines = new Map<number, Line[]>();
  private next: { chapter: number; line: number; cut: number } | null = null;
  private pause = 0;
  private watch = 0;
  private began = 0;
  private hushed = -Infinity;

  constructor(private synth: Synth, private make: (text: string) => SpeechSynthesisUtterance, private says: Says, private chapters: readonly Chapter[], private at: readonly number[], private lang = '') {}

  /** Who reads. Whoever is in the middle of something goes on with it in the new voice. */
  set who(to: Speaker<SpeechSynthesisVoice> | null) {
    if (this.speaker?.far !== to?.far) this.lines.clear();
    this.speaker = to;
  }
  get who(): Speaker<SpeechSynthesisVoice> | null {
    return this.speaker;
  }

  private in(chapter: number): Line[] {
    let some = this.lines.get(chapter);
    if (!some) this.lines.set(chapter, (some = linesOf(this.chapters[chapter]!, this.speaker?.far ? FAR_MOST : NEAR_MOST, this.lang)));
    return some;
  }

  play(letter: number): void {
    this.stop();
    const chapter = blockAt(this.at, letter);
    const lines = this.in(chapter);
    const inside = letter - this.at[chapter]!;
    const line = lineAt(lines, inside);
    const it = lines[line];
    // Somebody goes on at a word. Everybody else begins at the beginning of the line.
    const word = it && inside > it.from && inside < it.to ? it.at.findIndex((i) => i >= inside) : 0;
    // But never in the middle of a word.
    const cut = word > 0 ? it!.say.lastIndexOf(' ', word) + 1 : 0;
    this.next = { chapter, line: it && inside >= it.to ? line + 1 : Math.max(0, line), cut };
    this.says.waiting(true);
    this.ask(BREATH - (performance.now() - this.hushed));
  }
  /** Hands over the next lines, now or in a moment. */
  private ask(soon: number, again = 0): void {
    const go = () => {
      this.fill();
      this.wait(again);
    };
    if (soon > 0) this.pause = window.setTimeout(go, soon);
    else go();
  }

  stop(): void {
    clearTimeout(this.pause);
    clearTimeout(this.watch);
    this.next = null;
    if (this.coming.length) this.hushed = performance.now();
    // They all say that they have been interrupted, and nobody wants to know.
    this.coming = [];
    this.synth.cancel();
  }

  /** The next line after where it is, wherever that is. Null at the end of the book. */
  private take(): Omit<Coming, 'it'> | null {
    while (this.next) {
      const { chapter, line, cut } = this.next;
      const lines = this.in(chapter);
      if (this.until !== null && this.at[chapter]! + (lines[line]?.from ?? 0) >= this.until) return null;
      if (line < lines.length) {
        this.next = { chapter, line: line + 1, cut: 0 };
        return { chapter, line: lines[line]!, n: line, cut };
      }
      // Nobody wants to hear all the notes of a book one after the other.
      let to = chapter + 1;
      while (to < this.chapters.length && this.chapters[to]!.notes) to++;
      this.next = to < this.chapters.length ? { chapter: to, line: 0, cut: 0 } : null;
    }
    return null;
  }

  /** Two at a time, so that there is no gap between them. After a paragraph there should be one. */
  private fill(): void {
    while (this.coming.length < 2) {
      const last = this.coming.at(-1);
      // Nobody sees the page, and then the browser is in no hurry to wake anybody up after a pause.
      if (last?.line.rest && !document.hidden) return;
      const some = this.take();
      if (!some) return;
      const it = this.make(some.line.say.slice(some.cut));
      const one: Coming = { ...some, it };
      if (this.speaker) {
        it.voice = this.speaker.voice;
        it.lang = this.speaker.lang;
      }
      it.rate = this.speed;
      it.volume = this.volume;
      it.onstart = () => {
        one.begun = awake = true;
        this.begin(one);
      };
      it.onboundary = (e) => {
        if (this.coming[0] !== one || (e.name && e.name !== 'word')) return;
        const { say, at } = one.line;
        const from = one.cut + e.charIndex;
        const long = e.charLength || /^[^\s,;:.!?…]*/.exec(say.slice(from))![0].length;
        const base = this.at[one.chapter]!;
        one.got = from;
        if (long && at[from] !== undefined) this.says.word(base + at[from], base + (at[from + long - 1] ?? at[from]!) + 1);
      };
      it.onend = () => this.over(one);
      it.onerror = (e) => {
        if (!this.coming.includes(one)) return;
        if (e.error === 'interrupted' || e.error === 'canceled') return;
        this.stop();
        this.says.stuck(e.error === 'not-allowed' ? 'Press Play once more. This browser wants to be asked twice.' : 'This voice has stopped working. Another one may do.');
      };
      this.coming.push(one);
      this.synth.speak(it);
    }
  }

  private begin(one: Coming): void {
    if (this.coming[0] !== one) return;
    clearTimeout(this.watch);
    // A computer that has been asleep may have forgotten that it was in the middle of something.
    this.watch = window.setTimeout(() => this.again(0), (one.line.say.length / this.pace / this.speed) * 2500 + 6000);
    this.began = performance.now();
    this.says.waiting(false);
    const { line, cut } = one;
    const base = this.at[one.chapter]!;
    this.says.line(base + line.from, base + line.to, base + (cut ? line.at[cut]! : line.from));
  }

  private over(one: Coming): void {
    if (this.coming[0] !== one) return;
    this.coming.shift();
    clearTimeout(this.watch);
    const letters = one.line.say.length - one.cut;
    const took = ((performance.now() - this.began) / 1000) * this.speed;
    if (letters > 60 && took > 1) this.pace += (Math.min(30, Math.max(6, letters / took)) - this.pace) * 0.15;
    const more = () => {
      this.fill();
      const [now] = this.coming;
      if (!now) this.says.done();
      // Some of them begin before the one in front of them has said that it is done.
      else if (now.begun) this.begin(now);
      else this.wait();
    };
    if (this.coming.length || !one.line.rest || document.hidden) more();
    else this.pause = window.setTimeout(more, (one.line.rest * 1000) / this.speed);
  }

  /** If it does not begin to talk after a while, it gets asked again. */
  private wait(again = 0): void {
    clearTimeout(this.watch);
    const { first, asleep, far, near } = PATIENCE;
    this.watch = window.setTimeout(() => this.again(again), awake ? (this.speaker?.far ? far : near) : again ? asleep : first);
  }
  private again(times: number): void {
    const [now] = this.coming;
    this.stop();
    if (!now || times >= AGAIN) return this.says.stuck('This voice does not answer. Another one may do.');
    this.next = { chapter: now.chapter, line: now.n, cut: now.got ?? now.cut };
    this.ask(BREATH * 3, times + 1);
  }

  long(from: number, to: number): number {
    return Math.max(0, to - from) / this.pace / this.speed;
  }

  leap(letter: number, seconds: number): number {
    const to = letter + seconds * this.pace * this.speed;
    // Nobody wants to hear half of a line.
    const chapter = blockAt(this.at, Math.min(Math.max(0, to), this.at.at(-1)! - 1));
    const lines = this.in(chapter);
    if (!lines.length) return this.at[chapter]!;
    return this.at[chapter]! + lines[lineAt(lines, Math.max(0, to - this.at[chapter]!))]!.from;
  }
}
