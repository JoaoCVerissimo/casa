import raw from '../data/contributions.json' with { type: 'json' };

/**
 * Turns the real GitHub calendar into a price history.
 *
 * The "price" on any day is the number of contributions in the twelve months up to that day:
 * trailing twelve months, the way companies report earnings. Nothing is smoothed or invented.
 */

const DAY = 86_400_000;
const WINDOW = 365;
const start = Date.parse(`${raw.from}T00:00:00Z`);

export const asOf = raw.asOf;
export const total = raw.days.reduce((a, b) => a + b, 0);

const isoDay = (i: number) => new Date(start + i * DAY).toISOString().slice(0, 10);

const ttm: number[] = [];
{
  let sum = 0;
  raw.days.forEach((n, i) => {
    sum += n;
    if (i >= WINDOW) sum -= raw.days[i - WINDOW]!;
    ttm.push(sum);
  });
}

export interface Candle {
  /** YYYY-MM */
  month: string;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Contributions made inside the month. */
  volume: number;
}

export const candles: Candle[] = [];
raw.days.forEach((n, i) => {
  const month = isoDay(i).slice(0, 7);
  const price = ttm[i]!;
  let c = candles[candles.length - 1];
  if (!c || c.month !== month) {
    const open = c ? c.close : 0;
    c = { month, open, high: Math.max(open, price), low: Math.min(open, price), close: price, volume: 0 };
    candles.push(c);
  }
  c.high = Math.max(c.high, price);
  c.low = Math.min(c.low, price);
  c.close = price;
  c.volume += n;
});

export const last = candles[candles.length - 1]!;
export const peak = Math.max(...candles.map((c) => c.high));

/** Contributions per calendar year, oldest first. */
export const years = [...new Set(candles.map((c) => c.month.slice(0, 4)))].map((year) => ({
  year,
  volume: candles.filter((c) => c.month.startsWith(year)).reduce((a, c) => a + c.volume, 0),
}));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-09" to "September 2026", or "Sep 2026" when short. */
export function monthName(month: string, short = false): string {
  const [y, m] = month.split('-');
  const name = MONTHS[Number(m) - 1]!;
  return `${short ? name.slice(0, 3) : name} ${y}`;
}
