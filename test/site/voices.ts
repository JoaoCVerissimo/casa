import type { Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Heard, Written } from '../../src/reading/books';

/** Everybody who reads aloud in the tests: voices that only move their lips, and an Internet Archive that is made up. */

const folder = fileURLToPath(new URL('../../src/reading/books/', import.meta.url));
const json = <T>(file: string): T | null => {
  try {
    return JSON.parse(readFileSync(`${folder}${file}`, 'utf8')) as T;
  } catch {
    return null;
  }
};
/** Every book in the house. A new one gets tested without anybody doing anything. */
export const BOOKS = readdirSync(folder, { withFileTypes: true })
  .filter((it) => it.isDirectory())
  .map(({ name }) => ({ id: name, ...json<Written>(`${name}/book.json`)!, heard: json<Heard>(`${name}/heard.json`) }));

/** What the made-up voices have done so far. */
export interface Lips {
  /** Every line somebody has begun to say. */
  said: string[];
  /** Who has said the last one, how fast, and how loud. */
  who: string;
  rate: number;
  volume: number;
}
interface Mouth {
  name: string;
  lang: string;
  /** It does not live in this computer. */
  far?: boolean;
}
const EVERYBODY: Mouth[] = [{ name: 'Ann', lang: 'en-GB' }, { name: 'Ben', lang: 'en-US' }, { name: 'Clara', lang: 'pt-PT' }];

/** Voices that are the same on every computer. A word takes them that many milliseconds. */
export async function lips(page: Page, { voices = EVERYBODY, word = 30 }: { voices?: Mouth[]; word?: number } = {}): Promise<void> {
  await page.addInitScript(({ voices, word }) => {
    const lips: Lips = { said: [], who: '', rate: 1, volume: 1 };
    window.lips = lips;
    class Utterance {
      lang = '';
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      volume = 1;
      pitch = 1;
      onstart?: (e: object) => void;
      onend?: (e: object) => void;
      onerror?: (e: object) => void;
      onboundary?: (e: object) => void;
      constructor(readonly text = '') {}
    }
    const all = voices.map((v, i) => ({ ...v, voiceURI: `made-up:${v.name}`, localService: !v.far, default: !i }));
    let waiting: Utterance[] = [];
    let now: Utterance | null = null;
    let timer = 0;
    const next = () => {
      const it = (now = waiting.shift() ?? null);
      if (!it) return;
      Object.assign(lips, { who: it.voice?.name ?? '', rate: it.rate, volume: it.volume });
      lips.said.push(it.text);
      it.onstart?.({});
      const words = [...it.text.matchAll(/\S+/g)];
      const say = () => {
        if (now !== it) return;
        const one = words.shift();
        if (one) {
          it.onboundary?.({ name: 'word', charIndex: one.index, charLength: one[0].length });
          timer = window.setTimeout(say, word / it.rate);
          return;
        }
        now = null;
        it.onend?.({});
        if (!now) next();
      };
      say();
    };
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => all,
      speak(it: Utterance) {
        waiting.push(it);
        window.setTimeout(() => now || next());
      },
      cancel() {
        clearTimeout(timer);
        const some = now ? [now, ...waiting] : waiting;
        [now, waiting] = [null, []];
        for (const it of some) it.onerror?.({ error: 'interrupted' });
      },
    });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance });
  }, { voices, word });
}

/** So many numbers a second are enough for silence, and even an hour of it is quick to send. */
const RATE = 3000;
/** The most that gets sent in one go. */
const PIECE = 400_000;

/** An Internet Archive with nothing but silence in it: every recording is as long as the real one. Gives back the addresses somebody has asked for. */
export async function tapes(page: Page): Promise<string[]> {
  const long = new Map<string, number>(BOOKS.flatMap(({ heard }) => heard?.parts.map(({ file, seconds }) => [`/download/${file}`, seconds] as const) ?? []));
  const asked: string[] = [];
  await page.route('https://archive.org/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    const seconds = long.get(pathname);
    if (!seconds) return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } });
    if (asked.at(-1) !== pathname) asked.push(pathname);
    const many = Math.round(seconds * RATE);
    const all = 44 + many;
    const [, first = '0', last] = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? '') ?? [];
    const from = Number(first);
    // Safari begins with only two bytes, and gives up when it gets more than it has asked for.
    const to = Math.min(all, from + PIECE, last ? Number(last) + 1 : all);
    // In this kind of file, 128 is silence.
    const body = Buffer.alloc(to - from, 128);
    if (from < 44) {
      const head = Buffer.alloc(44);
      head.write('RIFF', 0);
      head.writeUInt32LE(all - 8, 4);
      head.write('WAVEfmt ', 8);
      head.writeUInt32LE(16, 16);
      head.writeUInt16LE(1, 20);
      head.writeUInt16LE(1, 22);
      head.writeUInt32LE(RATE, 24);
      head.writeUInt32LE(RATE, 28);
      head.writeUInt16LE(1, 32);
      head.writeUInt16LE(8, 34);
      head.write('data', 36);
      head.writeUInt32LE(many, 40);
      head.copy(body, 0, from);
    }
    await route.fulfill({ status: 206, body, headers: { 'access-control-allow-origin': '*', 'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to - 1}/${all}` } });
  });
  return asked;
}
