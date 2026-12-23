import type { Page } from '@playwright/test';
import type { Answers } from './kit';

/** Everybody the house asks for prices, played by somebody who always says the same. Only the shapes of the answers are real. */

export const GOLD = 4000;
export const SILVER = 50;
export const EURO = 0.85;
export const POUND = 0.75;
/** In euros. In dollars and pounds it goes by the rates above. */
export const BITCOIN = 60_000;
export const BLOCK = 930_000;

const EACH: Record<string, number> = { '15m': 900_000, '1h': 3_600_000, '4h': 14_400_000, '1d': 86_400_000 };
/** Prices that go up by one percent from the first to the last. */
const rising = (last: number, many: number, i: number) => (last / 1.01) * (1 + (0.01 * i) / (many - 1));

export const binance = ({ pathname, searchParams }: URL): unknown => {
  const symbol = searchParams.get('symbol')!;
  const last = { XAUUSDT: GOLD, XAGUSDT: SILVER, BTCUSDT: BITCOIN / EURO }[symbol]!;
  if (pathname.endsWith('/price')) return { symbol, price: String(last) };
  const [each, many] = [EACH[searchParams.get('interval')!]!, Number(searchParams.get('limit'))];
  const end = Date.now();
  return Array.from({ length: many }, (_, i) => {
    const v = String(rising(last, many, i));
    return [end - (many - 1 - i) * each, v, v, v, v, '1'];
  });
};

/** What one bitcoin costs in one of the currencies. */
export const costs = (pair: string): number => (pair.endsWith('EUR') ? BITCOIN : pair.endsWith('GBP') ? (BITCOIN / EURO) * POUND : BITCOIN / EURO);

export const coinbase = ({ pathname, searchParams }: URL): unknown => {
  const [, , pair, what] = pathname.split('/') as [string, string, string, string];
  const last = pair.startsWith('PAXG') ? GOLD : costs(pair);
  if (what === 'ticker') return { price: String(last) };
  if (what === 'stats') return { open: String(last / 1.02), low: String(last * 0.97), high: String(last * 1.03) };
  const [from, to, each] = [Date.parse(searchParams.get('start')!), Date.parse(searchParams.get('end')!), Number(searchParams.get('granularity')) * 1000];
  const many = Math.floor((to - from) / each);
  // The newest comes first, and the time is in seconds.
  return Array.from({ length: many }, (_, i) => [Math.round((to - i * each) / 1000), last, last, last, rising(last, many, many - 1 - i), 1]);
};

/** The chain's own numbers since 2009: nothing for a while, and then four lines that keep their distance. */
export const TODAY = { price: 70_000, realized: 50_000, balanced: 40_000, terminal: 280_000 };
export const bitview = ({ searchParams }: URL): unknown => {
  const days = Math.floor((Date.now() - Date.UTC(2009, 0, 1)) / 86_400_000) + 1;
  return searchParams.get('series')!.split(',').map((name) => {
    const last = TODAY[name.replace('_price', '') as keyof typeof TODAY];
    return { start: 0, data: Array.from({ length: days }, (_, i) => (i < 560 ? 0 : last * 10 ** (-5 * (1 - i / (days - 1))))) };
  });
};

export const everybody: Answers = {
  'api.gold-api.com': ({ pathname }) => ({ price: pathname.endsWith('XAU') ? GOLD : SILVER }),
  'fapi.binance.com': binance,
  'api.binance.com': binance,
  'api.exchange.coinbase.com': coinbase,
  'api.frankfurter.dev': ({ pathname }) => {
    if (pathname.endsWith('latest')) return { rates: { EUR: EURO, GBP: POUND } };
    const from = Date.parse(/(\d{4}-\d\d-\d\d)\.\./.exec(pathname)![1]!);
    const rates: Record<string, unknown> = {};
    for (let t = from; t <= Date.now(); t += 86_400_000) rates[new Date(t).toISOString().slice(0, 10)] = { EUR: EURO, GBP: POUND };
    return { rates };
  },
  'bitview.space': bitview,
  // Only when Frankfurt does not answer.
  'api.coinbase.com': () => ({ data: { rates: { EUR: String(EURO), GBP: String(POUND) } } }),
  'mempool.space': ({ pathname }) => (pathname.endsWith('height') ? BLOCK : { halfHourFee: 4 }),
};
export const without = (...gone: string[]): Answers => ({ ...everybody, ...Object.fromEntries(gone.map((host) => [host, () => null])) });

/** The live line. Gives back how to say that somebody has traded, and how to hang up. */
export async function live(page: Page): Promise<{ trade(price: number): void; close(): void }> {
  let line: { send(text: string): void; close(): Promise<void> } | null = null;
  await page.routeWebSocket('wss://ws-feed.exchange.coinbase.com', (ws) => {
    line = ws;
    ws.onMessage((text) => {
      const { type, product_ids, channels } = JSON.parse(String(text)) as { type: string; product_ids: string[]; channels: string[] };
      if (type !== 'subscribe' || channels.join() !== 'ticker') return;
      ws.send(JSON.stringify({ type: 'subscriptions' }));
      for (const id of product_ids) ws.send(ticker(id, costs(id)));
    });
  });
  const ticker = (id: string, price: number) => JSON.stringify({ type: 'ticker', product_id: id, price: String(price), open_24h: String(costs(id) / 1.02), low_24h: String(costs(id) * 0.97), high_24h: String(costs(id) * 1.03) });
  return {
    trade: (price) => line!.send(ticker('BTC-EUR', price)),
    close: () => void line!.close(),
  };
}
