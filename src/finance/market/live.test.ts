import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EVERY, Live, priced, REFUSED, type Quote } from './live';
import { Refusal } from '../../lib/ask';

beforeEach(() => void vi.useFakeTimers({ now: Date.parse('2026-12-23T15:00:00Z') }));
afterEach(() => void vi.useRealTimers());

const is = (price: number): Quote => ({ price, open: price, low: price, high: price });

/** A page that can be hidden, and somebody who answers. `there` is whether they say anything at all, even if nobody may read it. */
function stage(answer: (contract: string, n: number) => Quote | Error = () => is(100), there = () => false) {
  const asked: string[] = [];
  let see = () => undefined as void;
  const page = { hidden: false, addEventListener: (_: string, hear: () => void) => void (see = hear) };
  const live = new Live(async (contract) => {
    asked.push(contract);
    const it = answer(contract, asked.length);
    if (it instanceof Error) throw it;
    return it;
  }, page as unknown as Document, async () => there());
  const after = async (seconds: number) => {
    asked.length = 0;
    await vi.advanceTimersByTimeAsync(seconds * 1000);
    return [...asked];
  };
  return { live, asked, after, hide: (on: boolean) => ((page.hidden = on), see()) };
}

describe('live prices', () => {
  it('ask right away, and then every so often', async () => {
    const { live, after } = stage((_, n) => is(n));
    let heard = 0;
    live.hear(() => heard++);
    live.want('board', ['A', 'B']);
    expect(await after(1)).toEqual([]);
    expect([live.quotes.get('A')!.price, live.quotes.get('B')!.price, heard, live.on]).toEqual([1, 2, 1, true]);
    expect(await after(EVERY)).toEqual(['A', 'B']);
    expect(await after(EVERY * 4)).toHaveLength(8);
    expect(heard).toBe(6);
  });

  it('ask once for what two of them want', async () => {
    const { live, after } = stage();
    live.want('board', ['A', 'B']);
    live.want('sheet', ['B']);
    await after(1);
    expect(await after(EVERY)).toEqual(['A', 'B']);
  });

  it('do not ask for everything again when somebody wants one more', async () => {
    const { live, asked, after } = stage();
    live.want('board', ['A', 'B']);
    await after(2);
    live.want('sheet', ['C']);
    expect(asked).toEqual(['C']);
    expect(await after(EVERY - 3)).toEqual([]);
    // From then on all three of them come together.
    expect(new Set(await after(EVERY + 1))).toEqual(new Set(['A', 'B', 'C']));
  });

  it('do not forget somebody who asks while the others are on their way', async () => {
    const { live, asked, after } = stage();
    live.want('board', ['A']);
    live.want('sheet', ['B']);
    await after(0.1);
    expect(asked).toEqual(['B']);
    expect(live.quotes.has('B')).toBe(true);
  });

  it('stop when nobody wants to know any more', async () => {
    const { live, after } = stage();
    live.want('board', ['A']);
    await after(1);
    live.want('board', []);
    expect(await after(EVERY * 10)).toEqual([]);
  });

  it('stop while nobody can see the page, and catch up afterwards', async () => {
    const { live, after, hide, asked } = stage();
    live.want('board', ['A']);
    await after(1);
    hide(true);
    expect(await after(EVERY * 10)).toEqual([]);
    hide(false);
    expect(asked).toEqual(['A']);
    expect(await after(EVERY)).toEqual(['A']);
  });

  it('keep the last price when nobody answers, and say so', async () => {
    let down = false;
    const { live, after } = stage(() => (down ? new TypeError('Failed to fetch') : is(7)));
    live.want('board', ['A']);
    await after(1);
    down = true;
    await after(EVERY);
    expect([live.on, live.quotes.get('A')!.price]).toEqual([false, 7]);
    down = false;
    await after(EVERY);
    expect(live.on).toBe(true);
  });

  it('leave somebody alone who has had enough', async () => {
    const { live, after } = stage(() => new Refusal('Somebody', 429));
    live.want('board', ['A']);
    await after(1);
    expect(await after(58)).toEqual([]);
    expect(await after(3)).toEqual(['A']);
    expect(await after(115)).toEqual([]);
    expect(await after(10)).toEqual(['A']);
  });

  it('do not ask any more often because somebody keeps saying what they want', async () => {
    const { live, asked, after } = stage(() => new TypeError('Failed to fetch'));
    live.want('board', ['A']);
    await after(1);
    asked.length = 0;
    for (let i = 0; i < EVERY - 3; i++) {
      live.want('board', ['A']);
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(asked).toEqual([]);
  });

  it('forget a contract that has ended', async () => {
    const { live, after } = stage((c) => (c === 'OLD' ? new Refusal('Somebody', 400) : is(3)));
    live.want('board', ['A', 'OLD']);
    await after(1);
    expect(live.on).toBe(true);
    expect(await after(EVERY)).toEqual(['A']);
  });

  it('do not keep the last price of a contract that ends while somebody looks at it', async () => {
    let over = false;
    const { live, after } = stage((c) => (c === 'OLD' && over ? new Refusal('Somebody', 400) : is(3)));
    live.want('board', ['A', 'OLD']);
    await after(1);
    expect([...live.quotes.keys()]).toEqual(['A', 'OLD']);
    over = true;
    await after(EVERY);
    expect([[...live.quotes.keys()], [...live.missing]]).toEqual([['A'], ['OLD']]);
  });

  describe('of a contract that nobody has traded for hours', () => {
    const HOUR = 3_600_000;
    /** When the last trade was, before now. Binance still answers for one that ended days ago. */
    const since: Record<string, number> = { BUSY: 0, QUIET: 5 * HOUR, ENDED: 4 * 24 * HOUR };
    const asked: string[] = [];
    let live: Live;
    beforeEach(() => {
      asked.length = 0;
      vi.stubGlobal('fetch', async (url: string) => {
        const contract = new URL(url).searchParams.get('symbol');
        // Whether they are there at all.
        if (!contract) return new Response('{}');
        asked.push(contract);
        return Response.json({ lastPrice: '85.26', openPrice: '85', lowPrice: '84', highPrice: '86', closeTime: Date.now() - since[contract]! });
      });
      live = new Live(undefined, { hidden: false, addEventListener: () => undefined } as unknown as Document);
    });
    afterEach(() => void vi.unstubAllGlobals());

    it('are not believed, and the others go on', async () => {
      live.want('board', ['BUSY', 'QUIET', 'ENDED']);
      await vi.advanceTimersByTimeAsync(1000);
      expect([[...live.quotes.keys()], [...live.missing], live.on]).toEqual([['BUSY', 'QUIET'], ['ENDED'], true]);
      asked.length = 0;
      await vi.advanceTimersByTimeAsync(EVERY * 1000);
      expect(asked).toEqual(['BUSY', 'QUIET']);
    });

    it('do not stop all the others when somebody looks up only that one', async () => {
      live.want('sheet', ['ENDED']);
      await vi.advanceTimersByTimeAsync(1000);
      expect([[...live.missing], live.on, live.refused]).toEqual([['ENDED'], true, false]);
      live.want('board', ['BUSY']);
      await vi.advanceTimersByTimeAsync(EVERY * 2000);
      expect(asked).toEqual(['ENDED', 'BUSY', 'BUSY', 'BUSY']);
    });
  });
});

describe('a refusal', () => {
  it('is not the same as silence, and may end', async () => {
    let answer: Quote | Error = new Refusal('fapi.binance.com', 451);
    const { live, after } = stage(() => answer);
    live.want('board', ['A']);
    await after(1);
    expect([live.on, live.refused, [...live.missing]]).toEqual([false, true, ['A']]);
    // Asking all the time would not change anybody's mind.
    expect(await after(REFUSED - 2)).toEqual([]);
    answer = new Error('offline');
    expect(await after(3)).toEqual(['A']);
    expect([live.on, live.refused]).toEqual([false, false]);
    answer = is(3);
    await after(EVERY);
    expect([live.on, live.refused, [...live.missing]]).toEqual([true, false, []]);
    // Whoever has had a price once keeps it, even if the next one does not arrive.
    answer = new Error('offline');
    await after(EVERY);
    expect([live.on, live.quotes.get('A')!.price, [...live.missing]]).toEqual([false, 3, []]);
  });

  it('counts as well if nobody lets us read it', async () => {
    const { live, after } = stage(() => new TypeError('Failed to fetch'), () => true);
    live.want('board', ['A']);
    await after(1);
    expect([live.on, live.refused]).toEqual([false, true]);
  });
});

it('writes prices the way people read them', () => {
  expect(priced('NASDAQ:AAPL', 343.1)).toBe('$343.10');
  expect(priced('BITSTAMP:BTCUSD', 79_455.81)).toBe('$79,456');
  expect(priced('OANDA:XAUUSD', 3993.4)).toBe('$3,993.40');
  // A currency needs more digits, and yen are not dollars.
  expect(priced('FX:EURUSD', 1.06754)).toBe('$1.0675');
  expect(priced('FX:USDJPY', 156.789)).toBe('¥156.79');
  expect(priced('FX_IDC:USDBRL', 5.4321)).toBe('R$5.4321');
  // Of a cheap coin, the first digits that are not nothing.
  expect(priced('COINBASE:DOGEUSD', 0.123456)).toBe('$0.123');
  expect(priced('BINANCE:PEPEUSDT', 0.0000071234)).toBe('$0.00000712');
});
