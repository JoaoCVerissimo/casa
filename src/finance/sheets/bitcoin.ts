import type { Desk, Hand } from '../../casa/desk';
import { Chart } from '../../casa/chart';
import { amiss, choice, field, fill, h } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { dated } from '../../lib/written';
import { change, money, plain, price, read, short, type Currency } from '../../lib/numbers';
import { bitcoinPast, chain, cyclesNow, follow, inCurrency, RANGES, remember, type Range, type Series, type Tick } from '../market/prices';
import type { TickerNews } from '../things/bitcoin';

const SATS = 100_000_000;
const EVERY = 210_000;
/** The block in which miners start to earn half as much, and roughly when that is. */
export function halving(block: number, now = Date.now()): { left: number; when: Date } {
  const left = EVERY - (block % EVERY);
  return { left, when: new Date(now + left * 600_000) };
}

/** Everything since the first price, a point a week. */
const everything = remember(60, async (): Promise<Series> => {
  const { from, price: all } = await cyclesNow();
  const times: number[] = [];
  const values: number[] = [];
  all.forEach((v, i) => {
    if (v === null || (i % 7 && i !== all.length - 1)) return;
    times.push(from + i * 86_400_000);
    values.push(v);
  });
  return { times, values };
});

export function mount({ body, tell }: Desk<TickerNews>): Hand {
  const my = keep('bitcoin', { currency: 'EUR' as Currency, range: '1M' as Range | 'All' });
  const ticks: Partial<Record<Currency, Tick>> = {};
  let shown: Series = { times: [], values: [] };
  // The house writes this into the tab whenever somebody arrives.
  const root = body.closest<HTMLElement>('[data-title]')!;
  const title = root.dataset.title!;
  const call = (name: string) => (document.title = root.dataset.title = name);
  let here = false;

  const big = h('strong', { class: 'hero' }, '…');
  const day = h('p', { class: 'under' }, ' ');
  const live = h('span', { class: 'live-dot' });
  const chart = new Chart({
    label: 'Bitcoin over time',
    high: 210,
    axis: (v) => short(v, my.currency),
    say: (i) => `${dated(shown.times[i]!, my.range === '1D' || my.range === '1W' ? { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'long', year: 'numeric' })}: ${price(shown.values[i]!, my.currency)}`,
  });

  /* What so many of them are worth. */
  const fields = { btc: h('input', { value: '1' }), sats: h('input'), cash: h('input') };
  const like: Record<keyof typeof fields, string> = { btc: '0.25', sats: '50,000', cash: '99.50' };
  const line = amiss();
  let held: keyof typeof fields = 'btc';
  for (const [name, input] of Object.entries(fields) as [keyof typeof fields, HTMLInputElement][]) {
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.oninput = () => ((held = name), convert());
  }
  const cashName = h('span');
  function convert(): void {
    const tick = ticks[my.currency];
    const v = read(fields[held].value);
    line.say(fields[held], v === null ? `I cannot read that as a number. Write it like ${like[held]}.` : '');
    if (v === null || !tick) return;
    const btc = held === 'btc' ? v : held === 'sats' ? v / SATS : v / tick.price;
    // Written out, however little it is. A satoshi would be 1e-8 otherwise.
    if (held !== 'btc') fields.btc.value = btc.toFixed(8).replace(/\.?0+$/, '');
    if (held !== 'sats') fields.sats.value = String(Math.round(btc * SATS));
    if (held !== 'cash') fields.cash.value = (btc * tick.price).toFixed(2);
    for (const [name, input] of Object.entries(fields)) if (name !== held) line.say(input, '');
  }

  let printed = 0;
  let wrote = 0;
  let last = 0;
  function write(force = false): void {
    const it = ticks[my.currency];
    const now = Date.now();
    if (!it || (!force && now - wrote < 250)) return;
    wrote = now;
    big.textContent = price(it.price, my.currency);
    fill(day, `${change(it.price / it.open - 1)} in a day, between ${price(it.low, my.currency)} and ${price(it.high, my.currency)}.`);
    convert();
    if (here) call(`${price(it.price, my.currency)} Bitcoin`);
    // The machine needs a moment for every line.
    if (now - printed > 2600 && it.price !== last) {
      printed = now;
      tell({ print: `BTC ${plain(it.price, 0)} ${last && it.price < last ? '▼' : '▲'}` });
      last = it.price;
    }
  }

  let turn = 0;
  async function past(): Promise<void> {
    const mine = ++turn;
    chart.wait();
    try {
      const series = my.range === 'All' ? await inCurrency(await everything(), my.currency) : await bitcoinPast(my.currency, my.range);
      if (mine !== turn) return;
      shown = series;
      chart.show(series.times, [{ colour: '#b06f00', values: series.values }], my.range === 'All');
    } catch {
      // The old one stays, a little paler.
    }
  }

  const network = h('p');
  async function blocks(): Promise<void> {
    try {
      const { block, fee } = await chain();
      const { left, when } = halving(block);
      const it = ticks[my.currency];
      fill(network, `This is block ${plain(block)}. The next halving comes in ${plain(left)} blocks, around ${when.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}.`, it ? ` To send some costs ${((cost) => (cost < 0.01 ? 'less than a cent' : `about ${money(cost, my.currency)}`))((fee * 140 * it.price) / SATS)} at the moment.` : null);
    } catch {
      // Nice to know, but nobody misses it.
    }
  }

  const names: Record<Currency, string> = { EUR: 'Euros', USD: 'Dollars', GBP: 'Pounds' };
  const settle = () => (cashName.textContent = names[my.currency]);
  settle();
  fill(
    body,
    h('div', { class: 'row' }, choice<Currency>('Currency', [['EUR', 'Euro'], ['USD', 'Dollar'], ['GBP', 'Pound']], my.currency, (c) => ((my.currency = c), settle(), write(true), void past(), void blocks())).el),
    h('p', { class: 'figure' }, big, live),
    day,
    choice<Range | 'All'>('Time', [...RANGES, ['All', 'All']], my.range, (r) => ((my.range = r), void past())).el,
    chart.el,
    h('div', { class: 'row three coins' }, field('Bitcoin', fields.btc), field('Satoshis', fields.sats), field(cashName, fields.cash)),
    line.el,
    network,
    h('p', { class: 'source' }, 'Trades from Coinbase, as they happen. Blocks from mempool.space, and the whole history from Bitview.'),
  );

  let stop: (() => void) | null = null;
  let clocks: number[] = [];
  return {
    here(on) {
      here = on;
      stop?.();
      stop = null;
      clocks.forEach(clearInterval);
      clocks = [];
      if (!on) {
        call(title);
        return;
      }
      stop = follow((c, tick) => ((ticks[c] = tick), c === my.currency && write()), (yes) => {
        live.classList.toggle('on', yes);
        live.textContent = yes ? 'live' : 'every 15 seconds';
      });
      void past();
      // The first price is there by then.
      clocks = [window.setTimeout(() => void blocks(), 1200), window.setInterval(() => !document.hidden && void blocks(), 60_000), window.setInterval(() => !document.hidden && void past(), 120_000)];
    },
  };
}
