/** Finds the word somebody has pointed at, in the letters of a chapter. */

export interface Picked {
  from: number;
  to: number;
  /** The way it stands there, without what is only in it for computers. */
  word: string;
  /** It is the first one of a sentence, so its capital says nothing about it. */
  begins: boolean;
}

/** Letters, and what can be in the middle of a word: “don’t”, “good-humoured”, and where it may be broken. */
const WORD = /[’']?[\p{L}\p{M}](?:[\p{L}\p{M}\u00ad\u200b\u2060\ufeff]|[’'‐‑-](?=[\p{L}\p{M}]))*[’']?/gu;
/** These begin with one that belongs to them. In front of all others it is a quote. */
const OPEN = /^[’'](?:t(?:is|was|were|will)|em|gainst|neath|midst)$/i;
/** These end with one: “nothin’”. */
const CUT = /(?:in|o|th)[’']$/i;
/** No word is longer than that, in either direction. */
const FAR = 80;

function* words(text: string, from: number, to: number): Generator<Picked> {
  for (const { index, 0: all } of text.slice(from, to).matchAll(WORD)) {
    let [a, b] = [from + index, from + index + all.length];
    if (/^[’']/.test(all) && !OPEN.test(all.replace(/[’']$/, ''))) a++;
    if (/[’']$/.test(all) && !CUT.test(all)) b--;
    const before = text.slice(Math.max(0, a - 12), a).replace(/[\s"“”„«»‘’'(\[—–-]+$/, '');
    yield { from: a, to: b, word: text.slice(a, b).replace(/[\u00ad\u200b\u2060\ufeff]/g, ''), begins: !before || /[.!?…:]$/.test(before) || /\n[^\p{L}]*$/u.test(text.slice(Math.max(0, a - 12), a)) };
  }
}

/** The word at a letter, or right before it: whoever taps on the last half of a letter means that one, and not what comes after it. */
export function wordAt(text: string, at: number): Picked | null {
  let from = Math.max(0, at - FAR);
  // Nobody begins in the middle of a word.
  while (from > 0 && /\S/.test(text[from - 1]!)) from--;
  let last: Picked | null = null;
  for (const it of words(text, from, Math.min(text.length, at + FAR))) {
    if (it.from > at) break;
    if (it.to >= at) last = it;
  }
  return last;
}

/** The next word, or the one before, between two letters. */
export function wordBeside(text: string, at: Picked | null, way: 1 | -1, [first, end]: readonly [number, number]): Picked | null {
  const all = [...words(text, first, end)];
  if (!at) return (way > 0 ? all[0] : all.at(-1)) ?? null;
  return (way > 0 ? all.find((w) => w.from >= at.to) : all.findLast((w) => w.to <= at.from)) ?? null;
}
