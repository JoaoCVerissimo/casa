import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Crew } from './crew';

/** Somebody who only says that something is done when the test does. */
class Hand {
  static all: Hand[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  gone = false;
  asked: number[] = [];
  constructor() {
    Hand.all.push(this);
  }
  postMessage({ id }: { id: number }) {
    this.asked.push(id);
  }
  terminate() {
    this.gone = true;
  }
  /** Is done with whatever somebody has asked for first. */
  finish(value: string) {
    this.onmessage?.({ data: { id: this.asked.shift(), value } });
  }
}

type Jobs = { bind(name: string): string };
const MINUTE = 60_000;
let crew: Crew<Jobs>;
/** What became of each job. */
let ends: string[];
const give = (name: string) => void crew.do('bind', [name]).then((it) => ends.push(it), (e: Error) => ends.push(e.message));
const wait = (minutes: number) => vi.advanceTimersByTimeAsync(minutes * MINUTE);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  Hand.all = [];
  ends = [];
  crew = new Crew<Jobs>(() => new Hand() as unknown as Worker, MINUTE);
  return () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  };
});

describe('the crew', () => {
  it('goes home when there has been no work for a while, and comes back for more', async () => {
    crew.warm();
    await wait(0.9);
    expect(Hand.all[0]!.gone).toBe(false);
    await wait(0.2);
    expect(Hand.all[0]!.gone).toBe(true);
    give('a book');
    Hand.all[1]!.finish('bound');
    await wait(0.9);
    expect(ends).toEqual(['bound']);
    expect(Hand.all[1]!.gone).toBe(false);
    await wait(0.2);
    expect(Hand.all[1]!.gone).toBe(true);
  });

  it('is not sent home in the middle of something, whoever else comes in', async () => {
    give('a long book');
    await wait(2);
    crew.warm();
    await wait(5);
    Hand.all[0]!.finish('bound');
    await wait(0);
    expect(ends).toEqual(['bound']);
  });

  it('forgets when it wanted to go home as soon as there is more to do', async () => {
    give('a book');
    crew.warm();
    await wait(0.5);
    Hand.all[0]!.finish('bound');
    give('another one');
    await wait(5);
    Hand.all[0]!.finish('bound as well');
    await wait(0);
    expect(ends).toEqual(['bound', 'bound as well']);
  });
});
