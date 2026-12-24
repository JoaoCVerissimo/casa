/**
 * Finds out when somebody says which sentence. The computer has listened and written down words, some of them wrong,
 * and knows the time of each. The book knows the right words, and no times. Laid next to each other, they do.
 */

/** A word the computer has heard, and when it began and ended, in seconds. */
export interface Heard {
  w: string;
  a: number;
  b: number;
}

/** A word of the book, and which line it belongs to. */
interface Said {
  word: string;
  bones: string;
  line: number;
  /** How many letters come before it, for guessing. */
  at: number;
}

const bare = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** What is left of a word without its vowels: neighbour and neighbor, grey and gray, Holstrom and Hallstrom. */
const bones = (word: string) => (word.length < 4 ? '' : word.replace(/[aeiouyhw]/g, '').replace(/[sz]/g, 's').replace(/(.)\1+/g, '$1'));
const wordsIn = (text: string) => text.split(/[\s—–-]+/).map(bare).filter(Boolean);

/** What a pair of words is worth. Long ones that are the same are hardly ever that by accident. */
const [SAME, LONG, ALIKE, WRONG, GAP] = [4, 6, 3, -3, -1];
/** The way through the table: from where one got there. */
const [PAIR, BOOK, EAR] = [1, 2, 3];

/** Which words of the book are where in what was heard: for every one of them the number of what was heard, or -1. */
function paired(book: readonly Said[], heard: readonly { word: string; bones: string }[]): Int32Array {
  const [n, m] = [book.length, heard.length];
  const way = new Uint8Array((n + 1) * (m + 1));
  let above = new Int32Array(m + 1);
  let row = new Int32Array(m + 1);
  // Whoever reads a book aloud says a few things before and after. And the book goes on where this recording ends.
  let [best, end, last] = [0, 0, 0];
  for (let i = 1; i <= n; i++) {
    const it = book[i - 1]!;
    row[0] = 0;
    for (let j = 1; j <= m; j++) {
      const ear = heard[j - 1]!;
      const worth = it.word === ear.word ? (it.word.length > 4 ? LONG : SAME) : it.bones && it.bones === ear.bones ? ALIKE : WRONG;
      let score = above[j - 1]! + worth;
      let from = PAIR;
      if (above[j]! + GAP > score) [score, from] = [above[j]! + GAP, BOOK];
      if (row[j - 1]! + GAP > score) [score, from] = [row[j - 1]! + GAP, EAR];
      if (score <= 0) [score, from] = [0, 0];
      row[j] = score;
      way[i * (m + 1) + j] = from;
      if (score > best) [best, end, last] = [score, i, j];
    }
    [above, row] = [row, above];
  }
  const out = new Int32Array(n).fill(-1);
  let [i, j] = [end, last];
  while (i > 0 && j > 0) {
    const from = way[i * (m + 1) + j]!;
    if (!from) break;
    if (from === PAIR) {
      const [a, b] = [book[i - 1]!, heard[j - 1]!];
      if (a.word === b.word || (a.bones && a.bones === b.bones)) out[i - 1] = j - 1;
      i--;
      j--;
    } else if (from === BOOK) i--;
    else j--;
  }
  return out;
}

/** Where in a long book somebody is reading, roughly: a few words in a row that are in there only once give it away. */
function around(book: readonly Said[], heard: readonly { word: string }[]): [from: number, to: number] {
  const [LONG_RUN, MARGIN] = [5, 80];
  const key = (all: readonly { word: string }[], i: number) => all.slice(i, i + LONG_RUN).map((w) => w.word).join(' ');
  const once = new Map<string, number>();
  for (let i = 0; i + LONG_RUN <= book.length; i++) {
    const k = key(book, i);
    once.set(k, once.has(k) ? -1 : i);
  }
  const off: [offset: number, i: number][] = [];
  for (let j = 0; j + LONG_RUN <= heard.length; j++) {
    const i = once.get(key(heard, j)) ?? -1;
    if (i >= 0) off.push([i - j, i]);
  }
  if (!off.length) return [0, 0];
  const middle = off.map(([o]) => o).sort((a, b) => a - b)[off.length >> 1]!;
  const near = off.filter(([o]) => Math.abs(o - middle) < heard.length * 0.25 + 200).map(([, i]) => i);
  return [Math.max(0, Math.min(...near) - MARGIN), Math.min(book.length, Math.max(...near) + LONG_RUN + MARGIN)];
}

export interface Match {
  /** The first line that is said in here, and the one after the last. */
  from: number;
  to: number;
  /** When each of them begins, in seconds. */
  at: number[];
  /** When the last one is over. Whatever somebody says after that is not in the book. */
  end: number;
  /** How many of the words of the book were heard, from 0 to 1. */
  sure: number;
  /** The lines of which not a single word was heard, so their time is a guess. */
  guessed: number[];
}

export function matched(lines: readonly { say: string }[], words: readonly Heard[]): Match | null {
  const heard = words.flatMap(({ w, a, b }) => wordsIn(w).map((word) => ({ word, bones: bones(word), a, b })));
  let letters = 0;
  const all = lines.flatMap(({ say }, line) => {
    const some = wordsIn(say).map((word): Said => ({ word, bones: bones(word), line, at: (letters += word.length + 1) - word.length - 1 }));
    letters += 4;
    return some;
  });
  const [first, last] = around(all, heard);
  const book = all.slice(first, last);
  const pairs = paired(book, heard);
  const known = book.flatMap((it, i) => (pairs[i]! >= 0 ? [{ ...it, i, a: heard[pairs[i]!]!.a, b: heard[pairs[i]!]!.b }] : []));
  if (known.length < 5) return null;

  // Somebody who begins in the middle of a line has not begun with it: that is only where the search stopped.
  const from = known[0]!.line;
  const to = known.at(-1)!.line + 1;
  const at: number[] = [];
  const guessed: number[] = [];
  let k = 0;
  let i = 0;
  for (let line = from; line < to; line++) {
    while (book[i]!.line < line) i++;
    while (k < known.length && known[k]!.i < i) k++;
    const [before, after] = [known[k - 1], known[k]];
    if (after?.line !== line) guessed.push(line);
    let time: number;
    if (after && after.i === i) time = after.a;
    else if (!before) time = Math.max(0, after!.a - (after!.at - book[i]!.at) / 15);
    else if (!after) time = before.b;
    else {
      // Between the last word before it and the first one after it, as far as the letters say.
      const share = (book[i]!.at - before.at - before.word.length) / Math.max(1, after.at - before.at - before.word.length);
      time = before.b + (after.a - before.b) * Math.min(1, Math.max(0, share));
    }
    at.push(Math.max(time, at.at(-1) ?? 0));
  }
  const inside = book.filter((it) => it.line >= from && it.line < to).length;
  return { from, to, at, end: known.at(-1)!.b, sure: known.length / inside, guessed };
}

/** How a list of pairs gets short: every number says how much further it is than the last one. Times are in tenths of a second. */
export function packed(pairs: readonly (readonly [letter: number, seconds: number])[]): number[] {
  const out: number[] = [];
  let [letter, time] = [0, 0];
  for (const [l, s] of pairs) {
    const t = Math.round(s * 10);
    out.push(l - letter, t - time);
    [letter, time] = [l, t];
  }
  return out;
}
