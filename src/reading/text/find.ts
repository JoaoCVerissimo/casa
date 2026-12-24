import { type Chapter, lettersOf } from './chapters.ts';

/** Looks for words in a book. Nobody has to know how to type a curly quote, or an accent. */
export interface Found {
  /** The chapter, and where in it. */
  chapter: number;
  from: number;
  to: number;
  /** A few words before it, what was looked for the way it is written there, and a few words after it. */
  before: string;
  hit: string;
  after: string;
}

const SAME: Record<string, string> = { '’': "'", '‘': "'", 'ʼ': "'", '“': '"', '”': '"', '„': '"', '«': '"', '»': '"', '–': '-', '—': '-', '‐': '-', '‑': '-', ß: 's', æ: 'a', œ: 'o', ø: 'o', ł: 'l', đ: 'd' };
const plain = new Map<string, string>();
/** The same text without capitals, accents and curls. Every letter stays where it is. */
export function folded(text: string): string {
  return text.toLowerCase().replace(/[^\x00-\x7f]/g, (c) => {
    let it = plain.get(c);
    if (it === undefined) plain.set(c, (it = SAME[c] ?? (c.normalize('NFD').replace(/\p{M}/gu, '')[0] || c)));
    return it;
  });
}

/** Letters that are only there for computers. They can be in the middle of any word. */
const HIDDEN = '[\\u00ad\\u200b\\u2060\\ufeff]*';
/** How much to show on both sides, in letters. */
const AROUND = 44;

const shown = (text: string) => text.replace(/[\u00ad\u200b\u2060\ufeff]/g, '').replace(/\s+/g, ' ');

/** One chapter at a time, so that nothing has to wait for the longest of all books. */
export function* find(chapters: readonly Chapter[], wanted: string): Generator<Found | null> {
  const words = folded(wanted.trim()).replace(/[\u00ad\u200b\u2060\ufeff]/g, '');
  if (words.length < 2) return;
  const pattern = new RegExp(words.split(/\s+/).map((w) => [...w].map((c) => c.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')).join(HIDDEN)).join('\\s+'), 'gu');
  for (const [chapter, c] of chapters.entries()) {
    const text = lettersOf(c);
    const flat = folded(text);
    // A few letters in the world get longer when they become small. Then it is better to find less than something else.
    if (flat.length !== text.length) {
      yield null;
      continue;
    }
    for (const { index: from, 0: hit } of flat.matchAll(pattern)) {
      const to = from + hit.length;
      let [a, b] = [Math.max(0, from - AROUND), Math.min(text.length, to + AROUND)];
      while (a > 0 && a < from && !/\s/.test(text[a - 1]!)) a++;
      while (b < text.length && b > to && !/\s/.test(text[b]!)) b--;
      yield { chapter, from, to, before: `${a > 0 ? '…' : ''}${shown(text.slice(a, from))}`, hit: shown(text.slice(from, to)), after: `${shown(text.slice(to, b))}${b < text.length ? '…' : ''}` };
    }
    // A chapter is done, so whoever has asked can have a look at what else there is to do.
    yield null;
  }
}
