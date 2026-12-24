/** What everything on a stock exchange is called, and how to find it. The list comes from `pnpm refresh`. */

export interface Named {
  /** The exchange and what it is called there, like NASDAQ:AAPL. */
  symbol: string;
  name: string;
  /** Where it has a live price, if it has one: the contract that follows it. */
  live?: string;
}

/** One line of the list, ready to be searched. */
export interface Entry extends Named {
  /** What it is called there, and its name, in plain letters. */
  letters: string;
  plain: string;
  words: string[];
  /** What else people look for it by. */
  more: string[];
}

/** Without accents. */
export const bare = (text: string): string => text.replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/ø/g, 'o').replace(/Ø/g, 'O').normalize('NFD').replace(/\p{M}/gu, '');
/** Without accents, capitals and anything that is neither a letter nor a number. */
export const plainly = (text: string): string => bare(text).toLowerCase().replace(/[’'.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Reads the list: symbol, name, other words, and where it has a live price. A star stands for the same letters. */
export const parse = (text: string): Entry[] => text.split('\n').filter(Boolean).map((line) => {
  const [symbol = '', name = '', more = '', star = ''] = line.split('\t');
  const letters = symbol.split(':')[1] ?? symbol;
  const plain = plainly(name);
  return { symbol, name, letters: plainly(letters).replace(/ /g, ''), plain, words: plain.split(' '), more: more.split(' ').filter(Boolean), ...(star && { live: star === '*' ? `${letters.replace('.', '')}USDT` : star }) };
});

let list: Promise<Entry[]> | undefined;
/** All of them. They only get loaded once somebody looks for something. */
export const names = (): Promise<Entry[]> => {
  list ??= import('./names.txt?raw').then((m) => parse(m.default));
  list.catch(() => (list = undefined));
  return list;
};

/** Whether two words differ by one letter: another one, one too many, one missing, or two of them swapped. */
export function close(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (s: string, from: number) => s.slice(from);
  return rest(a, i + 1) === rest(b, i + 1) || rest(a, i + 1) === rest(b, i) || rest(a, i) === rest(b, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, i + 2) === rest(b, i + 2));
}

/** How well something fits what somebody has typed. Zero is perfect, and null is not at all. `whole` is the same without spaces. */
function fits(it: Entry, text: string, words: string[], whole: string): number | null {
  if (it.plain === text || it.words.join('') === whole) return 0;
  if (it.letters === whole) return 1;
  if (it.plain.startsWith(text)) return 2;
  if (it.words.includes(text)) return 3;
  if (it.more.includes(text)) return 4;
  if (it.words.some((w) => w.startsWith(text))) return 5;
  if (it.letters.startsWith(whole)) return 6;
  if (it.more.some((w) => w.startsWith(text))) return 7;
  // All of the words, in any order.
  if (words.length > 1 && words.every((w) => it.letters === w || it.words.some((v) => v.startsWith(w)) || it.more.some((v) => v.startsWith(w)))) return 8;
  if (text.length > 2 && it.plain.includes(text)) return 9;
  // Somebody has mistyped it, or does not know how it is written.
  if (text.length > 4 && words.length === 1 && it.words.some((w) => w.length > 4 && (close(w, text) || (w.length > text.length && close(w.slice(0, text.length), text))))) return 10;
  return null;
}

/** The best matches. What is well known comes early in the list, and that makes up for fitting a bit less well. */
export function search(all: readonly Entry[], text: string, most = 8): Named[] {
  const t = plainly(text.includes(':') ? text.split(':')[1]! : text);
  if (!t) return [];
  const words = t.split(' ');
  const whole = words.join('');
  const found: [rank: number, it: Entry][] = [];
  all.forEach((it, i) => {
    const rank = fits(it, t, words, whole);
    if (rank !== null) found.push([rank + i / 1000, it]);
  });
  return found.sort((a, b) => a[0] - b[0]).slice(0, most).map(([, { symbol, name, live }]) => ({ symbol, name, ...(live && { live }) }));
}

const PLACES: Record<string, string> = {
  NASDAQ: 'Nasdaq', NYSE: 'New York', AMEX: 'New York', CBOE: 'New York', OTC: 'New York, over the counter', EURONEXT: 'Euronext', XETR: 'Frankfurt', BME: 'Madrid', MIL: 'Milan', SIX: 'Zurich',
  OMXSTO: 'Stockholm', OMXCOP: 'Copenhagen', OMXHEX: 'Helsinki', OSL: 'Oslo', VIE: 'Vienna', ATHEX: 'Athens', GPW: 'Warsaw', TSX: 'Toronto', ASX: 'Sydney', BMFBOVESPA: 'São Paulo', SSE: 'Shanghai', SZSE: 'Shenzhen',
  FOREXCOM: 'index', CAPITALCOM: 'index', INDEX: 'index', OANDA: 'commodity', FX: 'currency', FX_IDC: 'currency', BITSTAMP: 'coin', COINBASE: 'coin',
};
const INDICES = new Set(['EURONEXT:PSI20', 'EURONEXT:PX1', 'EURONEXT:AEX', 'EURONEXT:BEL20', 'BME:IBC']);
/** Where something is traded, or what else it is. */
export function where(symbol: string): string {
  if (INDICES.has(symbol)) return 'index';
  const [at, letters] = symbol.split(':');
  if (at === 'BINANCE') return letters?.endsWith('.P') ? 'contract' : 'coin';
  return (letters && PLACES[at!]) || '';
}
/** What it is called there, as short as it goes. */
export const letters = (symbol: string): string => (symbol.split(':')[1] ?? symbol).replace(/USDT\.P$/, '').replace(/_/g, ' ');

/** Something that looks like a symbol, for whatever is not on the list. */
export const symbolic = (text: string): string | null => {
  const t = text.trim().toUpperCase();
  return /^([A-Z_]{2,12}:)?[A-Z0-9][A-Z0-9._]{0,14}$/.test(t) ? t : null;
};
