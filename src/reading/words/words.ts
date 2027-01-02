import { guesses, halves, type Kind, overseas, plain, together, type Tongue } from './bases.ts';

/** Looks a word up. Where the dictionaries come from is at the top of `scripts/words.ts`, and `shelf.ts` fetches them. */

/** One way to use a word: which of the two dictionaries says so, what kind of word it is, and what it means. Or only which word it comes from, and as what: “verb>see”. */
export type Sense = [from: 0 | 1, kind: string, ...means: string[]] | string;
export type Entry = Sense[];
/** Gets the file a word would be in. All words are written there as they are in the dictionary. */
export type Fetch = (word: string) => Promise<Readonly<Record<string, Entry>>>;

/** A word, and everything there is to say about it. */
export interface Meaning {
  word: string;
  senses: Exclude<Sense, string>[];
}

const suits = (kind: Kind, said: string): boolean => kind === 'any' || kind === said || (kind === 'noun' && /^[mf]$/.test(said));
/** Small words hold a sentence together, and are hardly ever something else as well. */
const SMALL = /^(?:pron|prep|conj|art|contr)$/;
/** Nobody reads more of them than that, and the likeliest come first. */
const MOST = 3;

/** Which words of a file look the same without their accents. */
const flat = new WeakMap<object, Map<string, string[]>>();
function alike(piece: Readonly<Record<string, Entry>>, word: string): string[] {
  let it = flat.get(piece);
  if (!it) {
    flat.set(piece, (it = new Map()));
    for (const name of Object.keys(piece)) it.set(plain(name), [...(it.get(plain(name)) ?? []), name]);
  }
  return it.get(plain(word)) ?? [];
}

/** Everything a word may mean, or nothing if nobody knows it. `begins` is for the first word of a sentence: its capital says nothing. */
export async function meanings(word: string, tongue: Tongue, fetch: Fetch, begins = false): Promise<Meaning[]> {
  const out = new Map<string, Meaning>();
  /** Looks it up as it is written. If it is not `exact`, its accents may be somewhere else. */
  const look = async (asked: string, kind: Kind, exact: boolean, deep = 0): Promise<void> => {
    const piece = await fetch(asked);
    const small = asked === asked.toLowerCase();
    const names = Object.hasOwn(piece, asked) ? [asked] : exact ? [] : alike(piece, asked).filter((name) => !small || name === name.toLowerCase());
    for (const name of names) {
      const entry = piece[name]!;
      const senses = entry.filter((s) => typeof s !== 'string').filter((s) => suits(kind, s[1]));
      // What it comes from is more likely than what it also happens to be: “found” is hardly ever about a foundry.
      if (deep < 2 && !senses.some((s) => SMALL.test(s[1]))) for (const s of entry) if (typeof s === 'string') await look(s.slice(s.indexOf('>') + 1), s.slice(0, s.indexOf('>')) as Kind, exact, deep + 1);
      if (senses.length && !out.has(name)) out.set(name, { word: name, senses });
    }
  };

  const it = word.replace(/[’‘ʼ]/g, "'").replace(/[\u00ad\u200b\u2060\ufeff]/g, '').normalize('NFC');
  const low = it.toLowerCase();
  const name = low.replace(/\p{L}/u, (c) => c.toUpperCase());
  const order = it === low ? [low] : begins || it === it.toUpperCase() ? [low, name] : [it, low];
  /** The first guess that is a word. If there is one already, like “meeting”, another one has to be a good guess: “meet”. */
  const guess = async (from: string, exact: boolean): Promise<void> => {
    const before = out.size;
    for (const { word: w, kind } of guesses(from, tongue)) {
      // “Pôs” is no more than one “pô”, but “ações” are more than one “ação”.
      if (before && tongue === 'pt' && kind !== 'verb' && !/....s$/.test(from)) continue;
      await look(w, kind, exact || before > 0, before ? 2 : 1);
      if (out.size > before) return;
    }
  };
  for (const exact of [true, false]) {
    for (const w of order) await look(w, 'any', exact);
    if (![...out.values()].some((m) => m.senses.some((s) => SMALL.test(s[1])))) await guess(low, exact);
    if (out.size) break;
  }
  // Two words that have grown together mean both of them.
  for (const w of together(low, tongue)) await look(w, 'any', true);
  if (tongue === 'en')
    for (const w of overseas(low)) {
      const before = out.size;
      await look(w, 'any', true);
      if (!before && !out.size) await guess(w, true);
    }
  if (!out.size) for (const half of halves(low)) for (const m of await meanings(half, tongue, fetch)) if (out.size < MOST && !out.has(m.word)) out.set(m.word, m);
  return [...out.values()].slice(0, MOST);
}
