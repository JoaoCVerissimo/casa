import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Part } from '../books';
import type { Says } from './says';
import { Tape, timesOf } from './tape';

/** A loudspeaker that makes no sound: somebody else says how late it is. */
class Quiet extends EventTarget {
  src = '';
  preload = '';
  volume = 1;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  currentTime = 0;
  duration = 100;
  readyState = 0;
  paused = true;
  ended = false;
  seeking = false;
  error: unknown = null;
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }
  /** It has arrived. */
  come() {
    this.readyState = 4;
    this.dispatchEvent(new Event('loadedmetadata'));
    this.dispatchEvent(new Event('playing'));
  }
  at(second: number) {
    this.currentTime = second;
    this.dispatchEvent(new Event('timeupdate'));
  }
}

const PARTS: Part[] = [
  // Lines at 0, 40 and 100, said at 10, 14 and 20 seconds. The last word is over after 30.
  { file: 'a.mp3', seconds: 100, from: 0, to: 200, says: [0, 100, 40, 40, 60, 60, 100, 100] },
  { file: 'b.mp3', seconds: 100, from: 200, to: 1700 },
];

function stage() {
  const audio = new Quiet();
  const heard: string[] = [];
  let near = -1;
  const says: Says = {
    line: (from, to) => heard.push(`${from}-${to}`),
    word: () => {},
    near: (letter) => (near = letter),
    waiting: () => {},
    done: () => heard.push('done'),
    stuck: (why) => heard.push(why),
  };
  const tape = new Tape(audio as unknown as HTMLAudioElement, PARTS, says, (file) => `there/${file}`);
  return { audio, tape, heard, near: () => near };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  // Nobody looks, so nobody needs a picture sixty times a second.
  vi.stubGlobal('document', { hidden: true });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a recording', () => {
  it('knows when every line is said, or takes a guess and says so', () => {
    expect(timesOf(PARTS[0]!)).toEqual({ letters: [0, 40, 100, 200], seconds: [10, 14, 20, 30], sure: true });
    const guess = timesOf(PARTS[1]!);
    expect([guess.sure, guess.letters, guess.seconds]).toEqual([false, [200, 1700], [16, 93]]);
  });

  it('begins where somebody wants to go on, and says which line that is', () => {
    const { audio, tape, heard } = stage();
    tape.play(40);
    expect(audio.src).toBe('there/a.mp3');
    audio.come();
    expect(audio.currentTime).toBeCloseTo(14 - 0.12);
    audio.at(21);
    expect(heard).toEqual(['40-100', '100-200']);
  });

  it('leaves out what is said after the last word, and goes on with the next part', () => {
    const { audio, tape } = stage();
    tape.play(100);
    audio.come();
    audio.at(29);
    expect(audio.src).toBe('there/a.mp3');
    audio.at(31);
    expect(audio.src).toBe('there/b.mp3');
  });

  it('only says about where it is, if nobody has written that down', () => {
    const { audio, tape, heard, near } = stage();
    tape.play(200);
    audio.come();
    audio.at(16 + 77 / 2);
    expect(near()).toBeGreaterThan(930);
    expect(near()).toBeLessThan(970);
    expect(heard).toEqual([]);
  });

  it('begins at the very beginning of a part whose times are only a guess', () => {
    const { audio, tape } = stage();
    tape.play(200);
    audio.come();
    expect(audio.currentTime).toBe(0);
    // In the middle of it, a guess is all there is.
    tape.play(950);
    expect(audio.currentTime).toBeGreaterThan(40);
  });

  it('is over after the last part', () => {
    const { audio, tape, heard } = stage();
    tape.play(1000);
    audio.come();
    audio.dispatchEvent(new Event('ended'));
    expect(heard).toEqual(['done']);
    expect(audio.paused).toBe(true);
  });

  it('asks again for what got lost, at the same place, and then gives up', () => {
    const { audio, tape, heard } = stage();
    tape.play(100);
    for (let i = 0; i < 4; i++) {
      audio.src = '';
      audio.dispatchEvent(new Event('error'));
      vi.advanceTimersByTime(7000);
      if (i < 3) expect(audio.src).toBe('there/a.mp3');
    }
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatch(/did not arrive/);
  });

  it('leaps over the end of a part, and back again', () => {
    const { tape } = stage();
    expect(tape.long(0, 200)).toBeCloseTo(20);
    // All of the second part gets played, with whatever is said before and after the book.
    expect(tape.long(0, 1700)).toBeCloseTo(120);
    expect(tape.leap(40, 6)).toBe(100);
    expect(tape.leap(100, -6)).toBe(40);
    expect(tape.leap(200, -80)).toBeLessThanOrEqual(200);
    expect(tape.leap(1700, 500)).toBe(1700);
  });
});
