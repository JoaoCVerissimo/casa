import { Plainly } from '../../lib/plainly';
import { sent } from '../../lib/sent';
import { plain, type Tongue } from './bases';
import en from './en/first.json';
import pt from './pt/first.json';
import { type Entry, type Fetch, type Meaning, meanings } from './words';

/**
 * Gets the page of a dictionary that a word is on. There are 160 of them for each language, about 30 KB each, and only the
 * ones somebody needs are sent for. They come from the house itself, so nobody hears which word it was.
 */
const FILES = import.meta.glob<string>(['./en/words-*.json', './pt/words-*.json'], { eager: true, query: '?url&no-inline', import: 'default' });
/** The first word in each of the files, without its accents. */
const FIRST: Record<Tongue, readonly string[]> = { en, pt };

const pages = new Map<string, () => Promise<Record<string, Entry>>>();
function page(tongue: Tongue, n: number): Promise<Record<string, Entry>> {
  const name = `./${tongue}/words-${tongue}-${String(n).padStart(3, '0')}.json`;
  let it = pages.get(name);
  if (!it) pages.set(name, (it = sent(() => FILES[name]!, (answer) => answer.json() as Promise<Record<string, Entry>>)));
  return it();
}

const fetcher = (tongue: Tongue): Fetch => (word) => {
  const [first, name] = [FIRST[tongue], plain(word)];
  let [low, high] = [0, first.length - 1];
  while (low < high) {
    const m = (low + high + 1) >> 1;
    if (first[m]! <= name) low = m;
    else high = m - 1;
  }
  return page(tongue, low);
};
const ask: Record<Tongue, Fetch> = { en: fetcher('en'), pt: fetcher('pt') };

/** What a word means, in the language of the book. Books quote each other, so if that knows nothing, the other one may. */
export async function lookUp(word: string, tongue: Tongue, begins: boolean): Promise<{ tongue: Tongue; found: Meaning[] }> {
  try {
    const found = await meanings(word, tongue, ask[tongue], begins);
    if (found.length) return { tongue, found };
    const other = tongue === 'en' ? 'pt' : 'en';
    return { tongue: other, found: word === word.toLowerCase() ? await meanings(word, other, ask[other], begins) : [] };
  } catch (why) {
    console.warn(why);
    throw new Plainly('This page of the dictionary did not arrive. Are you online? Whoever takes the key from the library can take both of them along.');
  }
}

/** Who says so, and where to read more about a word. */
export const SAYS: Record<Tongue, readonly [name: string, link: (word: string) => string][]> = {
  en: [
    ['Open English WordNet', (word) => `https://en-word.net/lemma/${encodeURIComponent(word)}`],
    ['Webster’s dictionary of 1913', () => 'https://www.gutenberg.org/ebooks/29765'],
  ],
  pt: [
    ['Wikcionário', (word) => `https://pt.wiktionary.org/wiki/${encodeURIComponent(word)}`],
    ['Dicionário Aberto, de 1913', (word) => `https://dicionario-aberto.net/search/${encodeURIComponent(word)}`],
  ],
};
/** What kind of word it is, in the language of the dictionary. */
export const KINDS: Record<Tongue, Record<string, string>> = {
  en: { noun: 'noun', verb: 'verb', adj: 'adjective', adv: 'adverb', pron: 'pronoun', prep: 'preposition', conj: 'conjunction', art: 'article', interj: 'exclamation' },
  pt: { noun: 'substantivo', m: 'substantivo masculino', f: 'substantivo feminino', verb: 'verbo', adj: 'adjetivo', adv: 'advérbio', pron: 'pronome', prep: 'preposição', conj: 'conjunção', art: 'artigo', num: 'numeral', interj: 'interjeição', contr: 'contração', abbr: 'abreviatura' },
};
