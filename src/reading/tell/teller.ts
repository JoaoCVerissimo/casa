import { keep } from '../../casa/keep';
import { talk } from '../../casa/talk';
import { placeIn, remember } from '../places';
import { blockAt } from '../text/chapters';
import { type Line, lineAt, linesOf, PACE } from '../text/sentences';
import type { Volume } from '../volume';
import type { Reads, Says } from './says';
import { type Speaker, speakers } from './speakers';
import { Tape } from './tape';
import { Voice } from './voice';

/** Reads the book on the table aloud. The open book and the radio both ask this one, so they always say the same. */

/** What has just happened. `state` is anything somebody could press a button for, the others happen all the time. */
export type News = 'state' | 'line' | 'word' | 'near';
export type Span = readonly [from: number, to: number];
export type Sleep = { minutes: number; until: number } | 'chapter' | null;
type Who = Speaker<SpeechSynthesisVoice>;

/** How long a browser may think about which voices it has before I say that there are none, in milliseconds. */
const THINKS = 4000;
/** Whoever goes back wants to hear this line again, unless it has only just begun. In seconds. */
const AGAIN = 2.5;
export const SPEEDS = [0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const;

export class Teller {
  volume: Volume | null = null;
  /** Where it is, counted from the beginning of the book. */
  letter = 0;
  on = false;
  waiting = false;
  problem = '';
  /** What is being said right now, if anybody knows exactly. */
  line: Span | null = null;
  word: Span | null = null;
  /** Everybody in this computer who can read this book. */
  voices: Who[] = [];
  /** False until it is clear which voices there are, or at least that one of them may read this. */
  asked = false;
  /** The browser has had its time to think. */
  private thought = false;

  private kept = keep('teller', { speed: 1, volume: 0.9, by: {} as Record<string, 'person' | 'voice'>, voice: {} as Record<string, string> }, 'reading');
  private listeners = new Set<(news: News) => void>();
  private reads: Reads | null = null;
  private lines = new Map<number, Line[]>();
  private since = 0;
  private sleep_: Sleep = null;
  private nap = 0;

  listen(hear: (news: News) => void): () => void {
    this.listeners.add(hear);
    return () => this.listeners.delete(hear);
  }
  private tell(news: News): void {
    talk.says(this, this.on);
    for (const hear of this.listeners) hear(news);
  }

  /** Another book. Whatever was being read stops. */
  take(volume: Volume | null): void {
    this.hush();
    this.volume = volume;
    this.lines.clear();
    this.voices = [];
    this.asked = false;
    this.line = this.word = null;
    this.problem = '';
    this.letter = volume ? (placeIn(volume.id, volume.at.at(-1)!) ?? volume.start) : 0;
    this.tell('state');
    this.ask();
  }

  constructor() {
    // Some browsers only know them after a while, and somebody can add one while the page is open.
    globalThis.speechSynthesis?.addEventListener?.('voiceschanged', () => this.ask());
  }

  private late = 0;
  private ask(): void {
    const { volume } = this;
    if (!volume || volume.sound || volume.scanned) return;
    const all = globalThis.speechSynthesis?.getVoices() ?? [];
    this.voices = speakers(all, volume.lang || 'en');
    const { voice } = this;
    // The voices from the internet can be there before the ones that live here. Nobody gets asked about those too early.
    this.asked = this.thought || !globalThis.speechSynthesis || (voice ? this.may(voice) : !!all.length);
    if (!this.asked) {
      this.late ||= window.setTimeout(() => {
        this.thought = true;
        this.ask();
      }, THINKS);
    }
    // Somebody has pressed Play before anybody knew.
    if (this.asked && this.on && !this.reads) this.play();
    else this.tell('state');
  }

  /* Who reads --------------------------------------------------------------------------------- */

  /** Somebody has recorded this book. */
  get recorded(): boolean {
    return !!this.volume?.heard?.parts.length;
  }
  /** True if a person reads, false if it is the computer. */
  get person(): boolean {
    if (!this.volume || !this.recorded) return false;
    return this.volume.sound || (this.kept.by[this.volume.id] ?? 'person') === 'person';
  }
  get voice(): Who | null {
    return this.voices.find((v) => v.id === this.kept.voice[this.tongue]) ?? this.voices[0] ?? null;
  }
  private get tongue(): string {
    return (this.volume?.lang || 'en').slice(0, 2).toLowerCase();
  }
  /** A voice that lives somewhere else gets the text of the book. So it only reads if somebody has picked it for this language. */
  private may(who: Who): boolean {
    return !who.far || this.kept.voice[this.tongue] === who.id;
  }
  /** Whoever could read this one, but only over the internet, and nobody has said yet that it may. */
  get asks(): Who | null {
    const { voice } = this;
    return this.asked && !this.person && voice && !this.may(voice) ? voice : null;
  }
  /** Somebody has read what that means, and wants to hear it. */
  agree(): void {
    const { asks } = this;
    if (!asks) return;
    this.by(asks.id);
    this.play();
  }
  /** Lets somebody else read, from where it is. */
  by(who: 'person' | string): void {
    if (!this.volume) return;
    const person = who === 'person' && this.recorded;
    if (!person && who !== 'person') {
      this.kept.voice = { ...this.kept.voice, [this.tongue]: who };
      this.asked = true;
    }
    this.kept.by = { ...this.kept.by, [this.volume.id]: person ? 'person' : 'voice' };
    this.problem = '';
    const { on } = this;
    this.hush();
    if (on) this.play();
    else this.tell('state');
  }
  /** Why nobody can read this one, or not yet. Nothing if somebody can. */
  get mute(): string {
    const { volume } = this;
    if (!volume) return '';
    if (volume.scanned) return 'These are pictures of pages. There are no letters in them that anybody could read aloud.';
    if (this.person || !this.asked || (this.voices.length && !this.asks)) return '';
    const name = new Intl.DisplayNames('en', { type: 'language' }).of(volume.lang || 'en');
    if (this.asks) return `Only a voice from the internet can read ${name} here, and whoever made it gets the text.`;
    return globalThis.speechSynthesis ? `This computer has no voice for ${name}. Its settings have some to choose from.` : 'This browser cannot read aloud.';
  }

  /* What somebody can do ---------------------------------------------------------------------- */

  get speed(): number {
    return this.kept.speed;
  }
  set speed(to: number) {
    this.kept.speed = to;
    // A person can talk faster in the middle of a word. The computer has to begin the line again.
    if (this.reads instanceof Tape) this.reads.speed = to;
    else if (this.on) this.play();
    this.tell('state');
  }
  get loud(): number {
    return this.kept.volume;
  }
  set loud(to: number) {
    this.kept.volume = Math.min(1, Math.max(0, to));
    if (this.reads) this.reads.volume = this.kept.volume ** 2;
    this.tell('state');
  }

  /** Reads on, or from there. */
  play(letter?: number): void {
    const { volume } = this;
    if (!volume) return;
    if (this.mute) {
      this.on = this.waiting = false;
      this.problem = this.mute;
      return this.tell('state');
    }
    const end = volume.at.at(-1)!;
    const to = letter ?? this.letter;
    // Whoever presses Play at the very end wants to hear it again.
    this.letter = to >= end - 1 ? volume.start : Math.max(0, to);
    this.problem = '';
    this.on = this.waiting = true;
    // Without one of its voices, a browser takes whichever it likes, and that one may live anywhere.
    if (!this.person && !this.asked) return this.tell('state');
    this.reads ??= this.reader(volume);
    if (this.reads instanceof Voice) this.reads.who = this.voice;
    this.reads.speed = this.kept.speed;
    this.reads.volume = this.kept.volume ** 2;
    this.reads.play(this.letter);
    this.tell('state');
  }
  pause(): void {
    if (!this.on) return;
    this.reads?.stop();
    this.on = this.waiting = false;
    this.word = null;
    this.tell('state');
  }
  toggle(): void {
    if (this.on) this.pause();
    else this.play();
  }
  /** Puts the needle somewhere else, without a word. */
  go(letter: number): void {
    if (this.on) return this.play(letter);
    this.letter = letter;
    this.line = this.word = null;
    this.keep();
    this.tell('state');
  }
  /** The same for somebody who points at something. Nobody wants to hear half of a line, so it is the whole one. */
  point(letter: number): void {
    const { volume } = this;
    if (!volume) return;
    const chapter = blockAt(volume.at, letter);
    const lines = this.linesIn(chapter);
    const base = volume.at[chapter]!;
    const it = lines[lineAt(lines, letter - base)];
    this.go(it && letter < base + it.to ? base + it.from : letter);
  }
  /** One line on, or back. */
  step(way: 1 | -1): void {
    const { volume } = this;
    if (!volume) return;
    // Nobody knows where the lines are in this one.
    if (this.person && !this.line) return this.leap(way * 10);
    let chapter = blockAt(volume.at, this.letter);
    let lines = this.linesIn(chapter);
    let i = lines.length ? lineAt(lines, this.letter - volume.at[chapter]!) : 0;
    if (way > 0 || performance.now() / 1000 - this.since < AGAIN || !this.on) i += way;
    while (i < 0 || i >= lines.length) {
      chapter += way;
      if (chapter < 0 || chapter >= volume.chapters.length) return;
      if (volume.chapters[chapter]!.notes) continue;
      lines = this.linesIn(chapter);
      i = way > 0 ? 0 : lines.length - 1;
      if (!lines.length) i = -1;
    }
    this.go(volume.at[chapter]! + lines[i]!.from);
  }
  leap(seconds: number): void {
    if (!this.volume) return;
    const reads = (this.reads ??= this.reader(this.volume));
    reads.speed = this.kept.speed;
    this.go(Math.min(this.volume.at.at(-1)! - 1, Math.max(0, reads.leap(this.letter, seconds))));
  }
  /** The chapter before this one, or after it. Going back begins this one again, unless it has only just begun. */
  turn(way: 1 | -1): void {
    const { volume } = this;
    if (!volume) return;
    const now = blockAt(volume.at, this.letter);
    if (way > 0) return void (volume.at[now + 1]! < volume.at.at(-1)! && this.go(this.after(now)));
    let to = this.letter - volume.at[now]! > 80 ? now : now - 1;
    while (to > 0 && volume.chapters[to]!.notes) to--;
    if (to >= 0) this.go(volume.at[to]!);
  }
  /** Where it goes on after a chapter. Nobody wants to hear all the notes. */
  private after(chapter: number): number {
    const { at, chapters } = this.volume!;
    let to = chapter + 1;
    while (to < chapters.length && chapters[to]!.notes) to++;
    return at[to]!;
  }

  /** The line it is at, or would go on with. */
  get ahead(): Span | null {
    const { volume } = this;
    if (!volume || this.line) return this.line;
    const lines = this.linesIn(this.chapter);
    const from = volume.at[this.chapter]!;
    const it = lines[lineAt(lines, this.letter - from)];
    return it ? [from + it.from, from + it.to] : null;
  }
  /** How long it takes until that letter, in seconds. */
  until(letter: number, from = this.letter): number {
    if (!this.volume) return 0;
    if (!this.reads) return Math.max(0, letter - from) / PACE / this.kept.speed;
    return this.reads.long(from, letter);
  }
  get chapter(): number {
    return this.volume ? blockAt(this.volume.at, this.letter) : 0;
  }

  /* Falling asleep ---------------------------------------------------------------------------- */

  get sleep(): Sleep {
    return this.sleep_;
  }
  /** Stops by itself after that many minutes, or at the end of the chapter. */
  set nod(to: number | 'chapter' | null) {
    clearTimeout(this.nap);
    if (typeof to === 'number') {
      this.sleep_ = { minutes: to, until: Date.now() + to * 60_000 };
      this.nap = window.setTimeout(() => {
        this.sleep_ = null;
        this.pause();
        this.tell('state');
      }, to * 60_000);
    } else this.sleep_ = to;
    if (this.reads) this.reads.until = this.stops;
    this.tell('state');
  }
  private get stops(): number | null {
    return this.sleep_ === 'chapter' && this.volume ? this.volume.at[this.chapter + 1]! : null;
  }

  /* Behind it --------------------------------------------------------------------------------- */

  private linesIn(chapter: number): Line[] {
    let some = this.lines.get(chapter);
    if (!some) this.lines.set(chapter, (some = linesOf(this.volume!.chapters[chapter]!)));
    return some;
  }

  private hush(): void {
    this.reads?.stop();
    this.reads = null;
    this.on = this.waiting = false;
    this.word = null;
  }

  private keep(): void {
    if (this.volume) remember(this.volume.id, this.letter, this.volume.at.at(-1)!);
  }

  private reader(volume: Volume): Reads {
    // Whoever has been sent away may still have something to say.
    const mine = () => this.reads === it && this.volume === volume;
    const says: Says = {
      line: (from, to, at = from) => {
        if (!mine()) return;
        this.letter = at;
        this.line = [from, to];
        this.word = null;
        this.since = performance.now() / 1000;
        this.keep();
        this.tell('line');
      },
      word: (from, to) => {
        if (!mine()) return;
        this.letter = from;
        this.word = [from, to];
        this.tell('word');
      },
      near: (letter) => {
        if (!mine() || letter === this.letter) return;
        this.letter = letter;
        // Four times a second is more than often enough to write that down.
        if (!this.line && performance.now() / 1000 - this.since > 3) {
          this.since = performance.now() / 1000;
          this.keep();
        }
        this.tell('near');
      },
      waiting: (on) => {
        if (!mine() || on === this.waiting) return;
        this.waiting = on;
        this.tell('state');
      },
      done: () => {
        if (!mine()) return;
        const stops = this.stops;
        this.on = this.waiting = false;
        this.line = this.word = null;
        this.letter = stops === null ? volume.at.at(-1)! : this.after(this.chapter);
        this.sleep_ = null;
        this.keep();
        this.tell('state');
      },
      stuck: (why) => {
        if (!mine()) return;
        this.on = this.waiting = false;
        this.problem = why;
        this.tell('state');
      },
    };
    let it: Reads;
    if (this.person) {
      const audio = new Audio();
      // Without this the other side would not let the page look at the sound.
      if (!volume.own) audio.crossOrigin = 'anonymous';
      const tape = new Tape(audio, volume.heard!.parts, says, volume.where);
      // Somebody has pressed Pause on their headphones.
      tape.halted = () => mine() && this.pause();
      it = tape;
    } else {
      it = new Voice(speechSynthesis, (text) => new SpeechSynthesisUtterance(text), says, volume.chapters, volume.at, volume.lang);
    }
    it.until = this.stops;
    return it;
  }
}

export const teller = new Teller();
