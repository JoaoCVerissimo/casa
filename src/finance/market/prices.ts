import { ask } from '../../lib/ask';
import type { Currency } from '../../lib/numbers';

/** What something cost, over time. */
export interface Series {
  times: number[];
  /** In dollars, unless it says something else. */
  values: number[];
  /** Who has said so, if there is more than one who could have. */
  from?: string;
}

export const RANGES = [['1D', 'Day'], ['1W', 'Week'], ['1M', 'Month'], ['1Y', 'Year']] as const;
export type Range = (typeof RANGES)[number][0];

const DAY = 86_400_000;
/** An ounce of the kind gold is weighed in, in grams: a troy ounce. */
export const OUNCE = 31.1034768;
/** The other kind, which a kitchen scale knows. */
export const KITCHEN = 28.349523125;

/** The first of them that works. */
export async function first<T>(...ways: (() => Promise<T>)[]): Promise<T> {
  let why: unknown;
  for (const way of ways) {
    try {
      return await way();
    } catch (e) {
      why = e;
    }
  }
  throw why;
}

/** Remembers an answer for some minutes. A failure is forgotten right away. */
export function remember<T>(minutes: number, get: () => Promise<T>): () => Promise<T> {
  let kept: { at: number; it: Promise<T> } | null = null;
  return () => {
    if (!kept || Date.now() - kept.at > minutes * 60_000) {
      const it = get();
      kept = { at: Date.now(), it };
      it.catch(() => (kept = null));
    }
    return kept.it;
  };
}

/* Currencies --------------------------------------------------------------------------------- */

export type Rates = Record<Currency, number> & { from?: string; /** The day they are of, like 2026-12-31. Nobody sets new ones at a weekend. */ day?: string };

/** What a dollar is worth in the others. */
export const rates = remember(30, () =>
  first<Rates>(
    async () => {
      const { date, rates } = await ask<{ date: string; rates: { EUR: number; GBP: number } }>('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP');
      return { USD: 1, ...rates, from: 'the European Central Bank', day: date };
    },
    async () => {
      const { data } = await ask<{ data: { rates: Record<string, string> } }>('https://api.coinbase.com/v2/exchange-rates?currency=USD');
      return { USD: 1, EUR: Number(data.rates.EUR), GBP: Number(data.rates.GBP), from: 'Coinbase' };
    },
  ),
);

type Past = [at: number, rates: Rates][];
/** What a dollar was worth, week by week from the copy that comes with the page, and then day by day until now. */
const past = remember(60, async (): Promise<Past> => {
  const { default: copy } = await import('./rates.json');
  const from = Date.parse(copy.from);
  const weeks = copy.EUR.map((EUR, i): Past[number] => [from + i * copy.days * DAY, { USD: 1, EUR, GBP: copy.GBP[i]! }]);
  const end = weeks.at(-1)![0];
  const since = await first<Past>(
    async () => {
      const { rates: days } = await ask<{ rates: Record<string, { EUR: number; GBP: number }> }>(`https://api.frankfurter.dev/v1/${new Date(end).toISOString().slice(0, 10)}..?base=USD&symbols=EUR,GBP`);
      return Object.entries(days).map(([d, r]): Past[number] => [Date.parse(d), { USD: 1, ...r }]);
    },
    async () => [[Date.now(), await rates()]],
  );
  return [...weeks, ...since.filter(([t]) => t > end).sort((a, b) => a[0] - b[0])];
});

/** Prices in another currency, each at the rate of its own day. */
export async function inCurrency(series: Series, currency: Currency): Promise<Series> {
  if (currency === 'USD' || !series.times.length) return series;
  return { ...series, values: exchange(series, currency, await past()) };
}

export function exchange({ times, values }: Series, currency: Currency, days: Past): number[] {
  let k = 0;
  return times.map((t, i) => {
    while (k < days.length - 1 && days[k + 1]![0] <= t) k++;
    const [[at, now], [then, next]] = [days[k]!, days[Math.min(k + 1, days.length - 1)]!];
    const share = then > at ? Math.min(1, Math.max(0, (t - at) / (then - at))) : 0;
    return values[i]! * (now[currency] + (next[currency] - now[currency]) * share);
  });
}

/* Gold and silver ----------------------------------------------------------------------------- */

export type Metal = 'gold' | 'silver';

/** An ounce of each, in dollars, right now. */
export async function metals(): Promise<{ gold: number; silver: number; from: string }> {
  return first(
    async () => {
      const [gold, silver] = await Promise.all((['XAU', 'XAG'] as const).map((s) => ask<{ price: number }>(`https://api.gold-api.com/price/${s}`)));
      return { gold: gold!.price, silver: silver!.price, from: 'gold-api.com' };
    },
    async () => {
      const [gold, silver] = await Promise.all((['XAU', 'XAG'] as const).map((s) => ask<{ price: string }>(`https://fapi.binance.com/fapi/v1/ticker/price?symbol=${s}USDT`)));
      return { gold: Number(gold!.price), silver: Number(silver!.price), from: 'Binance' };
    },
  );
}

const candles = (rows: (string | number)[][]): Series => ({ times: rows.map((r) => Number(r[0])), values: rows.map((r) => Number(r[4])) });
const SPANS: Record<Range, [each: string, many: number]> = { '1D': ['15m', 97], '1W': ['1h', 169], '1M': ['4h', 187], '1Y': ['1d', 366] };

/** What an ounce cost, in dollars. */
export function metalPast(metal: Metal, range: Range): Promise<Series> {
  const [each, many] = SPANS[range];
  return first(
    async () => ({ ...candles(await ask(`https://fapi.binance.com/fapi/v1/klines?symbol=${metal === 'gold' ? 'XAUUSDT' : 'XAGUSDT'}&interval=${each}&limit=${many}`)), from: 'futures on Binance, which follow them closely' }),
    async () => {
      // A coin that stands for an ounce of gold in a vault. There is none like it for silver.
      if (metal === 'silver') throw new Error('Nobody has the past of silver right now.');
      return { ...(await coinbase('PAXG-USD', range)), from: 'a coin on Coinbase that stands for an ounce of gold in a vault' };
    },
  );
}

/* Bitcoin ------------------------------------------------------------------------------------- */

const GRAINS: Record<Range, [seconds: number, many: number]> = { '1D': [300, 289], '1W': [3600, 169], '1M': [21600, 121], '1Y': [86400, 366] };

async function coinbase(pair: string, range: Range): Promise<Series> {
  const [seconds, many] = GRAINS[range];
  // They give at most 300 at once.
  const pages = Math.ceil(many / 290);
  const end = Date.now();
  const parts = await Promise.all(
    Array.from({ length: pages }, (_, k) => {
      const [a, b] = [end - Math.ceil(many / pages) * (k + 1) * seconds * 1000, end - Math.ceil(many / pages) * k * seconds * 1000];
      return ask<number[][]>(`https://api.exchange.coinbase.com/products/${pair}/candles?granularity=${seconds}&start=${new Date(a).toISOString()}&end=${new Date(b).toISOString()}`);
    }),
  );
  const rows = [...new Map(parts.flat().map((r) => [r[0]!, r[4]!])).entries()].sort((a, b) => a[0] - b[0]);
  if (!rows.length) throw new Error('No prices');
  return { times: rows.map((r) => r[0] * 1000), values: rows.map((r) => r[1]) };
}

export const bitcoinPast = (currency: Currency, range: Range): Promise<Series> =>
  first(
    () => coinbase(`BTC-${currency}`, range),
    async () => inCurrency(candles(await ask(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${SPANS[range][0]}&limit=${SPANS[range][1]}`)), currency),
  );

/** One day of trading, as far as it matters here. */
export interface Tick {
  price: number;
  /** A day ago, and the ends of the day since. */
  open: number;
  low: number;
  high: number;
}

/** Follows the trades as they happen, in every currency at once. Gives back how to stop. */
export function follow(hear: (currency: Currency, tick: Tick) => void, connected: (on: boolean) => void): () => void {
  let socket: WebSocket | null = null;
  let over = false;
  let wait = 1000;
  let poll = 0;
  let next = 0;
  const currencies: Currency[] = ['EUR', 'USD', 'GBP'];
  // When the live line does not work, asking every now and then does.
  const slowly = async () => {
    for (const c of currencies) {
      try {
        const [last, day] = await Promise.all([ask<{ price: string }>(`https://api.exchange.coinbase.com/products/BTC-${c}/ticker`), ask<{ open: string; low: string; high: string }>(`https://api.exchange.coinbase.com/products/BTC-${c}/stats`)]);
        if (!over) hear(c, { price: Number(last.price), open: Number(day.open), low: Number(day.low), high: Number(day.high) });
      } catch {
        // The next round may do better.
      }
    }
  };
  const start = () => {
    if (over) return;
    socket = new WebSocket('wss://ws-feed.exchange.coinbase.com');
    // Whoever hangs up before anybody has answered gets a complaint from the browser. So this waits until then.
    socket.onopen = () => (over ? socket!.close() : socket!.send(JSON.stringify({ type: 'subscribe', product_ids: currencies.map((c) => `BTC-${c}`), channels: ['ticker'] })));
    socket.onmessage = ({ data }) => {
      const it = JSON.parse(String(data)) as { type: string; product_id: string; price: string; open_24h: string; low_24h: string; high_24h: string };
      if (it.type !== 'ticker') return;
      wait = 1000;
      clearInterval(poll);
      poll = 0;
      connected(true);
      hear(it.product_id.slice(4) as Currency, { price: Number(it.price), open: Number(it.open_24h), low: Number(it.low_24h), high: Number(it.high_24h) });
    };
    socket.onclose = () => {
      if (over) return;
      connected(false);
      if (!poll) {
        void slowly();
        poll = window.setInterval(() => void slowly(), 15_000);
      }
      next = window.setTimeout(start, wait);
      wait = Math.min(60_000, wait * 2);
    };
  };
  start();
  return () => {
    over = true;
    clearInterval(poll);
    clearTimeout(next);
    if (socket?.readyState !== WebSocket.CONNECTING) socket?.close();
  };
}

/* What it is worth to those who hold it ------------------------------------------------------- */

const LINES = ['price', 'realized_price', 'balanced_price', 'terminal_price'] as const;
/** Day by day since the first of January 2009. Zero where there was no price yet. */
export interface Cycles {
  from: number;
  price: (number | null)[];
  realized: (number | null)[];
  balanced: (number | null)[];
  terminal: (number | null)[];
}

/** Reads the chain's own numbers from Bitview, which computes them from every block. */
export async function cyclesNow(): Promise<Cycles> {
  type Row = { start: number; data: (number | null)[] };
  // They come in pairs, because all four at once are too much for one question.
  const [a, b] = await Promise.all([LINES.slice(0, 2), LINES.slice(2)].map((pair) => ask<Row[]>(`https://bitview.space/api/series/bulk?series=${pair.join(',')}&index=day1&format=json`, 25)));
  const [price, realized, balanced, terminal] = [...a!, ...b!].map(({ data }) => data.map((v) => (v && v > 0 ? v : null)));
  if (!price || !realized || !balanced || !terminal || price.length < 6000) throw new Error('Bitview sent less than it should');
  return { from: Date.UTC(2009, 0, 1) + a![0]!.start * DAY, price, realized, balanced, terminal };
}

/** Where the chain is, and what it costs to use it. */
export async function chain(): Promise<{ block: number; fee: number }> {
  const [block, fees] = await Promise.all([ask<number>('https://mempool.space/api/blocks/tip/height'), ask<{ halfHourFee: number }>('https://mempool.space/api/v1/fees/recommended')]);
  return { block, fee: fees.halfHourFee };
}
