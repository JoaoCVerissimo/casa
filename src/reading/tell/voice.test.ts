import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../text/chapters';
import { linesOf } from '../text/sentences';
import type { Says } from './says';
import { speakers, type Speaks } from './speakers';
import { Voice } from './voice';

const chapter = (title: string, texts: string[], notes?: true): Chapter => ({ title, marks: [], ...(notes && { notes }), blocks: [{ kind: 'h', level: 2, runs: [{ text: title }] }, ...texts.map((text) => ({ kind: 'p' as const, runs: [{ text }] }))] });
const BOOK = [chapter('One', ['It was late. Nobody knew.', 'Then it rained.']), chapter('Notes', ['Somebody did.'], true), chapter('Two', ['The end.'])];
const long = (c: Chapter) => c.blocks.reduce((sum, b) => sum + b.runs.reduce((n, r) => n + r.text.length, 1), 0);
const AT = BOOK.reduce((all, c) => [...all, all.at(-1)! + long(c)], [0]);
const ALL = BOOK.flatMap(({ blocks }) => blocks.map((b) => `${b.runs[0]!.text}\n`)).join('');

type Fake = { text: string; rate: number; volume: number; onstart?(): void; onend?(): void; onerror?(e: { error: string }): void; onboundary?(e: { name: string; charIndex: number; charLength: number }): void };

/** Somebody who only moves their lips. */
function stage(lang = '') {
  const queue: Fake[] = [];
  const said: string[] = [];
  const heard: string[] = [];
  const at: string[] = [];
  const says: Says = {
    line: (from, to, letter = from) => (heard.push(ALL.slice(from, to)), at.push(ALL.slice(letter, letter + 4))),
    word: (from, to) => heard.push(`(${ALL.slice(from, to)})`),
    near: () => {},
    waiting: () => {},
    done: () => heard.push('done'),
    stuck: (why) => heard.push(`stuck: ${why}`),
  };
  const synth = { speak: (it: unknown) => void queue.push(it as Fake), cancel: () => queue.splice(0).forEach((it) => it.onerror?.({ error: 'interrupted' })) };
  const voice = new Voice(synth, (text) => ({ text }) as unknown as SpeechSynthesisUtterance, says, BOOK, AT, lang);
  const next = () => {
    const it = queue.shift()!;
    it.onstart?.();
    said.push(it.text);
    it.onend?.();
    vi.advanceTimersByTime(1000);
  };
  return { voice, queue, said, heard, at, next };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { hidden: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the voice of the computer', () => {
  it('reads one line after the other, leaves the notes out, and says when it is done', () => {
    const it_ = stage();
    it_.voice.play(0);
    while (it_.queue.length) it_.next();
    expect(it_.said).toEqual(['One', 'It was late.', 'Nobody knew.', 'Then it rained.', 'Two', 'The end.']);
    expect(it_.heard).toEqual([...it_.said, 'done']);
  });

  it('begins at the line somebody points at, and in the middle of it if that is where they were', () => {
    const it_ = stage();
    it_.voice.play(ALL.indexOf('Nobody'));
    expect(it_.queue[0]!.text).toBe('Nobody knew.');
    it_.voice.play(ALL.indexOf('knew'));
    // Whoever has been interrupted needs a moment.
    expect(it_.queue.length).toBe(0);
    vi.advanceTimersByTime(100);
    expect(it_.queue[0]!.text).toBe('knew.');
    // Nobody begins in the middle of a word, wherever they have been pointing.
    it_.voice.play(ALL.indexOf('knew') + 2);
    vi.advanceTimersByTime(100);
    expect(it_.queue[0]!.text).toBe('knew.');
    it_.voice.play(ALL.indexOf('Nobody') + 3);
    vi.advanceTimersByTime(100);
    expect(it_.queue[0]!.text).toBe('Nobody knew.');
  });

  it('says where in the line it goes on', () => {
    const it_ = stage();
    it_.voice.play(ALL.indexOf('knew'));
    it_.queue[0]!.onstart!();
    expect(it_.at).toEqual(['knew']);
  });

  it('says which word it is at', () => {
    const it_ = stage();
    it_.voice.play(ALL.indexOf('knew'));
    const [now] = it_.queue;
    now!.onstart!();
    now!.onboundary!({ name: 'word', charIndex: 0, charLength: 4 });
    expect(it_.heard).toEqual(['Nobody knew.', '(knew)']);
  });

  it('is quiet once it has been stopped, and does not call that a problem', () => {
    const it_ = stage();
    it_.voice.play(0);
    const [now] = it_.queue;
    it_.voice.stop();
    now!.onend!();
    vi.advanceTimersByTime(60_000);
    expect([it_.queue.length, it_.heard]).toEqual([0, []]);
  });

  it('asks again if it falls silent, and goes on where it was', () => {
    const it_ = stage();
    it_.voice.play(ALL.indexOf('knew'));
    // This one gets lost.
    it_.queue.splice(0);
    let waited = 0;
    while (!it_.queue.length && waited < 9000) {
      vi.advanceTimersByTime(100);
      waited += 100;
    }
    // Not at once, because somebody may only be taking a breath.
    expect(waited).toBeGreaterThan(2000);
    expect(it_.queue[0]!.text).toBe('knew.');
    it_.next();
    expect(it_.heard).toEqual(['Nobody knew.']);
  });

  it('goes on at the last word if it stops in the middle of a line', () => {
    const it_ = stage();
    it_.voice.play(ALL.indexOf('Nobody'));
    const [now] = it_.queue;
    now!.onstart!();
    now!.onboundary!({ name: 'word', charIndex: 7, charLength: 4 });
    // The lid of the computer is closed, and opened again.
    it_.queue.splice(0);
    vi.advanceTimersByTime(12_000);
    expect(it_.queue[0]!.text).toBe('knew.');
  });

  it('gives up on a voice that never answers', () => {
    const it_ = stage();
    it_.voice.play(0);
    vi.advanceTimersByTime(30_000);
    expect(it_.heard).toEqual(['stuck: This voice does not answer. Another one may do.']);
    expect(it_.queue.length).toBe(0);
  });
});

it('says the whole word where an old Portuguese book has only one letter of it', () => {
  const blocks = [{ kind: 'p' as const, runs: [{ text: 'Disseram-me que V. foi anarquista. V. Ex.ª sabe? E V.?' }] }];
  const [plain, pt] = [linesOf({ blocks }), linesOf({ blocks }, 280, 'pt-PT')];
  expect(pt[0]!.say).toBe('Disseram-me que você foi anarquista.');
  expect(pt.map((l) => l.say).join(' ')).toContain('V. Ex');
  expect(pt.at(-1)!.say).toMatch(/você\?$/);
  // Recordings count on lines beginning where they do.
  expect(pt.map((l) => [l.from, l.to])).toEqual(plain.map((l) => [l.from, l.to]));
  for (const l of pt) expect(l.at.length).toBe(l.say.length);
});

it('knows who can read a language, and leaves the jokers out', () => {
  const v = (name: string, lang: string, localService = true): Speaks => ({ name, lang, localService, voiceURI: name, default: false });
  const all = [v('Bells', 'en-US'), v('Google UK English Female', 'en-GB', false), v('Fred', 'en-US'), v('Samantha', 'en-US'), v('Daniel', 'en-GB'), v('Joana', 'pt-PT'), v('Luciana', 'pt-BR')];
  expect(speakers(all, 'en-GB').map((s) => s.name)).toEqual(['Daniel', 'Samantha', 'Fred', 'UK English Female']);
  expect(speakers(all, 'pt-PT').map((s) => s.name)).toEqual(['Joana', 'Luciana']);
  expect(speakers(all, 'de')).toEqual([]);
  // However good the ones from the internet are, the worst in this computer comes before them.
  const online = { ...v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', false), default: true };
  expect(speakers([online, v('Flo', 'en-US')], 'en-GB').map((s) => s.far)).toEqual([false, true]);
});
