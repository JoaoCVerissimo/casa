import { type Findable, findable, search as look } from '../../lib/search';

/** What everything on a stock exchange is called, and how to find it. The list comes from `pnpm refresh`. */

export interface Named {
  /** The exchange and what it is called there, like NASDAQ:AAPL. */
  symbol: string;
  name: string;
  /** Where it has a live price, if it has one: the contract that follows it. */
  live?: string;
}

/** One line of the list, ready to be searched. */
export type Entry = Named & Findable;

/** Reads the list: symbol, name, other words, and where it has a live price. A star stands for the same letters. */
export const parse = (text: string): Entry[] => text.split('\n').filter(Boolean).map((line) => {
  const [symbol = '', name = '', more = '', star = ''] = line.split('\t');
  const letters = symbol.split(':')[1] ?? symbol;
  return { symbol, name, ...findable(name, more, letters), ...(star && { live: star === '*' ? `${letters.replace('.', '')}USDT` : star }) };
});

let list: Promise<Entry[]> | undefined;
/** All of them. They only get loaded once somebody looks for something. */
export const names = (): Promise<Entry[]> => {
  list ??= import('./names.txt?raw').then((m) => parse(m.default));
  list.catch(() => (list = undefined));
  return list;
};

/** The best matches, whether somebody writes the name or the letters, with the exchange in front of them or not. */
export const search = (all: readonly Entry[], text: string, most = 8): Named[] =>
  look(all, text.includes(':') ? text.split(':')[1]! : text, most).map(({ symbol, name, live }) => ({ symbol, name, ...(live && { live }) }));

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
