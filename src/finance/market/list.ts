import { keep, whenever } from '../../casa/keep';
import type { Named } from './names';

/** What is on the board before anybody has chosen anything. */
export const FIRST: readonly Named[] = [
  { symbol: 'AMEX:SPY', name: 'SPDR S&P 500', live: 'SPYUSDT' },
  { symbol: 'NASDAQ:QQQ', name: 'Invesco QQQ, Nasdaq 100', live: 'QQQUSDT' },
  { symbol: 'NASDAQ:AAPL', name: 'Apple', live: 'AAPLUSDT' },
  { symbol: 'NASDAQ:MSFT', name: 'Microsoft', live: 'MSFTUSDT' },
  { symbol: 'NASDAQ:NVDA', name: 'Nvidia', live: 'NVDAUSDT' },
  { symbol: 'NASDAQ:TSLA', name: 'Tesla', live: 'TSLAUSDT' },
  { symbol: 'NASDAQ:SPCX', name: 'SpaceX', live: 'SPCXUSDT' },
  { symbol: 'AMEX:EWJ', name: 'iShares MSCI Japan', live: 'EWJUSDT' },
  { symbol: 'OANDA:BCOUSD', name: 'Brent oil', live: 'BZUSDT' },
  { symbol: 'FX:EURUSD', name: 'Euro in dollars', live: 'EURUSDUSDC' },
];
/** More than that is not a list any more, it is a phone book. */
export const MOST = 40;
/** How many of them fit on the wall. */
export const ROWS = 10;

const sound = (it: unknown): it is Named => typeof it === 'object' && !!it && typeof (it as Named).symbol === 'string' && typeof (it as Named).name === 'string' && ['string', 'undefined'].includes(typeof (it as Named).live);

/** What somebody wants to keep an eye on. It stays on their own computer. */
export class List {
  private my = keep('list', { all: FIRST as readonly Named[] }, 'finance');
  private ears = new Set<() => void>();
  private now = this.read();
  private read(): readonly Named[] {
    return Array.isArray(this.my.all) ? this.my.all.filter(sound).slice(0, MOST) : FIRST;
  }
  constructor() {
    whenever('finance:list', () => {
      this.now = this.read();
      this.tell();
    });
  }

  get all(): readonly Named[] {
    return this.now;
  }
  /** What hangs on the wall. Only something with a live price can do that. */
  get wall(): Named[] {
    return this.now.filter((it) => it.live).slice(0, ROWS);
  }

  has(symbol: string): boolean {
    return this.now.some((it) => it.symbol === symbol);
  }

  /** The newest comes first. Whatever was there already moves up. */
  add({ symbol, name, live }: Named): void {
    this.set([{ symbol, name, ...(live && { live }) }, ...this.now.filter((it) => it.symbol !== symbol)].slice(0, MOST));
  }

  remove(symbol: string): void {
    this.set(this.now.filter((it) => it.symbol !== symbol));
  }

  /** The way it was in the beginning. */
  reset(): void {
    this.set(FIRST);
  }

  /** Tells when it has changed. Gives back how to stop that. */
  hear(ear: () => void): () => void {
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  }

  private set(all: readonly Named[]): void {
    this.my.all = this.now = all;
    this.tell();
  }
  private tell(): void {
    for (const ear of [...this.ears]) ear();
  }
}

let one: List | undefined;
/** The one on the wall and the one on the sheet of paper are the same. */
export const list = (): List => (one ??= new List());
