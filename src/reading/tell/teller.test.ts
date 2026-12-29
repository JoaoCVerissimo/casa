import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { talk } from '../../casa/talk';
import type { Chapter } from '../text/chapters';
import { forget } from '../places';
import type { Volume } from '../volume';
import { Teller } from './teller';

const chapter = (title: string, texts: string[], notes?: true): Chapter => ({ title, marks: [], ...(notes && { notes }), blocks: texts.map((text) => ({ kind: 'p' as const, runs: [{ text }] })) });
const CHAPTERS = [chapter('One', ['It was late. Nobody knew.', 'Then it rained.']), chapter('Notes', ['Somebody did.'], true), chapter('Two', ['The end.', 'Not quite.'])];
const ALL = CHAPTERS.map(({ blocks }) => blocks.map((b) => `${b.runs[0]!.text}\n`).join(''));
const AT = ALL.reduce((all, c) => [...all, all.at(-1)! + c.length], [0]);
const TEXT = ALL.join('');
const book = (more: Partial<Volume> = {}): Volume => ({ id: 'test', title: 'A test', author: 'Nobody', lang: 'en-GB', chapters: CHAPTERS, at: AT, start: 0, places: new Map(), heard: null, where: (f) => f, sound: false, scanned: false, own: false, picture: async () => null, close: () => {}, ...more });

let queue: { text: string; onstart?(): void; onend?(): void; onerror?(e: { error: string }): void }[] = [];
const VOICES = [{ name: 'Daniel', lang: 'en-GB', voiceURI: 'd', localService: true, default: false }, { name: 'Samantha', lang: 'en-US', voiceURI: 's', localService: true, default: false }];
/** One line gets said. */
const next = () => {
  const it = queue.shift()!;
  it.onstart?.();
  it.onend?.();
  vi.advanceTimersByTime(1000);
  return it.text;
};

/** Everybody who has read in a test. Afterwards nobody talks any more. */
const staff: Teller[] = [];
const hired = (): Teller => {
  const it = new Teller();
  staff.push(it);
  return it;
};
beforeEach(() => {
  vi.useFakeTimers();
  queue = [];
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
  vi.stubGlobal('speechSynthesis', { getVoices: () => VOICES, speak: (it: (typeof queue)[number]) => void queue.push(it), cancel: () => queue.splice(0).forEach((it) => it.onerror?.({ error: 'interrupted' })) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const it of staff.splice(0)) talk.says(it, false);
  // It remembers where somebody has stopped, and that is the next test's business.
  forget('test');
});

describe('whoever reads the book on the table aloud', () => {
  it('reads all of it, lets the music know, and starts over after the end', () => {
    const it_ = hired();
    it_.take(book());
    expect([it_.on, it_.voice?.name, it_.person]).toEqual([false, 'Daniel', false]);
    it_.play();
    expect(talk.on).toBe(true);
    const said = [];
    while (queue.length) said.push(next());
    expect(said).toEqual(['It was late.', 'Nobody knew.', 'Then it rained.', 'The end.', 'Not quite.']);
    expect([it_.on, talk.on, it_.letter]).toEqual([false, false, TEXT.length]);
    it_.play();
    expect(queue[0]!.text).toBe('It was late.');
  });

  it('knows where somebody has stopped, also the next time', () => {
    const it_ = hired();
    it_.take(book());
    it_.play();
    next();
    queue[0]!.onstart!();
    it_.pause();
    expect(TEXT.slice(...(it_.line as [number, number]))).toBe('Nobody knew.');
    const later = hired();
    later.take(book());
    later.play();
    expect(queue[0]!.text).toBe('Nobody knew.');
  });

  it('reads the whole line somebody points at, wherever in it that is', () => {
    const it_ = hired();
    it_.take(book());
    it_.point(TEXT.indexOf('knew') + 1);
    expect(it_.letter).toBe(TEXT.indexOf('Nobody'));
    it_.play();
    it_.point(TEXT.indexOf('quite') + 2);
    vi.advanceTimersByTime(200);
    expect(next()).toBe('Not quite.');
    // In a recording that nobody has listened to yet there are no lines.
    const sound = hired();
    sound.take(book({ sound: true, chapters: [{ title: 'Part 1', blocks: [], marks: [] }], at: [0, 500], heard: { by: 'Somebody', from: [], parts: [{ file: '0', seconds: 30, from: 0, to: 500 }] } }));
    sound.point(123);
    expect(sound.letter).toBe(123);
  });

  it('goes one line on and back, over the notes', () => {
    const it_ = hired();
    it_.take(book());
    it_.go(TEXT.indexOf('Then'));
    it_.step(1);
    expect(TEXT.slice(it_.letter)).toMatch(/^The end/);
    it_.step(-1);
    expect(TEXT.slice(it_.letter)).toMatch(/^Then/);
    for (let i = 0; i < 9; i++) it_.step(-1);
    expect(it_.letter).toBe(0);
  });

  it('stops at the end of the chapter, or after some time, if somebody wants to sleep', () => {
    const it_ = hired();
    it_.take(book());
    it_.nod = 'chapter';
    it_.play();
    const said = [];
    while (queue.length) said.push(next());
    expect(said).toEqual(['It was late.', 'Nobody knew.', 'Then it rained.']);
    // The notes come next, and nobody wants to be woken up by those.
    expect([it_.on, it_.sleep, it_.letter]).toEqual([false, null, AT[2]]);
    it_.nod = 5;
    it_.play();
    vi.advanceTimersByTime(4000);
    expect(it_.on).toBe(true);
    queue[0]!.onstart!();
    vi.advanceTimersByTime(5 * 60_000);
    expect([it_.on, it_.sleep, queue.length]).toEqual([false, null, 0]);
  });

  it('goes on in the new voice, and remembers it for this language', () => {
    const it_ = hired();
    it_.take(book());
    it_.play();
    next();
    queue[0]!.onstart!();
    it_.by('s');
    expect([it_.on, it_.voice?.name, queue[0]!.text]).toEqual([true, 'Samantha', 'Nobody knew.']);
    const later = hired();
    later.take(book({ id: 'another' }));
    expect(later.voice?.name).toBe('Samantha');
  });

  it('waits for a browser that has to think about its voices', () => {
    const come: (() => void)[] = [];
    const all: typeof VOICES = [];
    vi.stubGlobal('speechSynthesis', { ...speechSynthesis, getVoices: () => all, addEventListener: (_: string, hear: () => void) => come.push(hear) });
    const it_ = hired();
    it_.take(book());
    expect([it_.asked, it_.mute]).toEqual([false, '']);
    vi.advanceTimersByTime(5000);
    expect([it_.asked, it_.mute]).toEqual([true, 'This computer has no voice for British English. Its settings have some to choose from.']);
    // Somebody has added one.
    all.push(...VOICES);
    come.forEach((hear) => hear());
    expect([it_.voice?.name, it_.mute]).toEqual(['Daniel', '']);
  });

  it('says why it cannot read something', () => {
    const it_ = hired();
    it_.take(book({ scanned: true }));
    it_.play();
    expect([it_.on, it_.problem]).toEqual([false, expect.stringMatching(/pictures of pages/)]);
    it_.take(book({ lang: 'de' }));
    it_.play();
    expect([it_.on, it_.problem]).toEqual([false, 'This computer has no voice for German. Its settings have some to choose from.']);
  });
});
