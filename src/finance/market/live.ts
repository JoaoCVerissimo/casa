import { numbered } from '../../lib/written';
import { ask, Refusal } from '../../lib/ask';

/**
 * Prices as they are right now. What has one is followed by a contract that anybody in the world can trade around
 * the clock, in dollars. That is why there is a price on a Sunday as well, and why it is never quite the one of the
 * stock exchange. On most days it is a few cents away from it.
 */
export interface Quote {
  price: number;
  /** A day ago, and the ends of the day since. */
  open: number;
  low: number;
  high: number;
}

/** What something costs, in words. All of it is in dollars, except for a dollar, which is in the money of somebody else. */
export function priced(symbol: string, v: number): string {
  const pair = /^FX\w*:\w{3}(\w{3})$/.exec(symbol)?.[1];
  const digits = pair ? (v < 10 ? 4 : 2) : v >= 10_000 ? 0 : v >= 1 ? 2 : Math.min(8, 2 - Math.floor(Math.log10(v)));
  return numbered(v, { style: 'currency', currency: pair ?? 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** How many seconds there are from one question to the next. */
export const EVERY = 15;

/** For how long nobody may have traded a contract, in milliseconds. Even the quiet ones change hands every hour, on a Sunday as well. */
const QUIET = 6 * 3_600_000;

type Answer = Record<'lastPrice' | 'openPrice' | 'lowPrice' | 'highPrice', string> & { /** When somebody traded it for the last time. */ closeTime: number };
async function quote(contract: string): Promise<Quote> {
  const now = Date.now();
  const it = await ask<Answer>(`https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=${contract}`);
  const all = { price: Number(it.lastPrice), open: Number(it.openPrice), low: Number(it.lowPrice), high: Number(it.highPrice) };
  if (!(all.price > 0)) throw new Error(`${contract} has no price`);
  // One that has ended still answers, with its last price. That gets the same as a name they have never heard of: an
  // ordinary error would look as if they told us nothing at all, and then everybody else would have to wait as well.
  if (now - it.closeTime > QUIET) throw new Refusal('fapi.binance.com', 400);
  return all;
}

/** How long somebody is left alone who does not want to tell us anything, in seconds. */
export const REFUSED = 900;
/** Whoever refuses often does not even let a page read that. But whether there has been an answer at all, everybody may know. */
const answers = (): Promise<boolean> =>
  fetch('https://fapi.binance.com/fapi/v1/ping', { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12_000) }).then(() => true, () => false);

/** Follows prices for whoever wants to know them. Nobody gets asked while the page is out of sight. */
export class Live {
  readonly quotes = new Map<string, Quote>();
  /** What nobody tells a price of, although somebody has asked for it. */
  readonly missing = new Set<string>();
  /** Whether the last round brought an answer. Null as long as there has not been one. */
  on: boolean | null = null;
  /** They do answer, but they do not tell. In some countries the law is against it. */
  refused = false;
  private wanted = new Map<string, readonly string[]>();
  private ears = new Set<() => void>();
  /** Everything that has been asked for before, whatever came of it. */
  private known = new Set<string>();
  /** Contracts that have ended. */
  private gone = new Set<string>();
  private clock: ReturnType<typeof setTimeout> | undefined;
  private asking = false;
  /** Somebody has asked for one more while the others were on their way. */
  private more = false;
  private wait = EVERY;
  private last = 0;

  constructor(private get = quote, private page: Pick<Document, 'hidden' | 'addEventListener'> = document, private there = answers) {
    page.addEventListener('visibilitychange', () => {
      if (!page.hidden && Date.now() - this.last > EVERY * 1000) void this.round();
    });
  }

  /** Somebody wants to know what these cost from now on. Without any, they have lost interest. */
  want(who: string, contracts: readonly string[]): void {
    if (contracts.length) this.wanted.set(who, contracts);
    else this.wanted.delete(who);
    if (!this.all.length) {
      clearTimeout(this.clock);
      this.clock = undefined;
    } else if (!this.clock || (this.wait === EVERY && this.all.some((c) => !this.known.has(c)))) void this.round();
  }

  /** Tells about every round. Gives back how to stop that. */
  hear(ear: () => void): () => void {
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  }

  private get all(): string[] {
    return [...new Set([...this.wanted.values()].flat())].filter((c) => !this.gone.has(c));
  }

  private async round(): Promise<void> {
    if (this.asking) {
      this.more = true;
      return;
    }
    clearTimeout(this.clock);
    this.clock = undefined;
    const old = Date.now() - this.last > EVERY * 900;
    // Whoever has just arrived does not need all the others to be asked again.
    const which = this.all.filter((c) => old || !this.quotes.has(c));
    if (which.length && !this.page.hidden) {
      this.asking = true;
      if (old) this.last = Date.now();
      let [came, slow, not, mute] = [false, false, false, false];
      await Promise.all(
        which.map(async (contract) => {
          this.known.add(contract);
          try {
            this.quotes.set(contract, await this.get(contract));
            this.missing.delete(contract);
            came = true;
          } catch (e) {
            const status = e instanceof Refusal ? e.status : 0;
            if (!status) mute = true;
            if (status === 400) {
              this.gone.add(contract);
              // Nobody asks for it any more, so what it cost would stay there, and look live.
              this.quotes.delete(contract);
              // That is an answer as well. Whoever gives it does talk to us.
              came = true;
            }
            if (!this.quotes.has(contract)) this.missing.add(contract);
            // They have had enough of us for now.
            if (status === 429 || status === 418) slow = true;
            if (status === 451 || status === 403) not = true;
          }
        }),
      );
      this.refused = !came && (not || (mute && (await this.there())));
      this.asking = false;
      this.on = came;
      this.wait = slow ? Math.min(960, Math.max(60, this.wait * 2)) : this.refused ? REFUSED : EVERY;
      for (const ear of [...this.ears]) ear();
    }
    if (this.more && this.wait === EVERY) {
      this.more = false;
      return this.round();
    }
    this.more = false;
    if (this.all.length) this.clock ??= setTimeout(() => void this.round(), this.wait * 1000);
  }
}

let one: Live | undefined;
/** The board on the wall and the sheet of paper ask together. */
export const live = (): Live => (one ??= new Live());
