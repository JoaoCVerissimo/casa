import type { Desk, Hand } from '../../casa/desk';
import { Chart } from '../../casa/chart';
import { choice, fill, h } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { day as date, many, money, short } from '../../lib/numbers';
import { cyclesNow, remember, type Cycles } from '../market/prices';
import type { CyclesNews } from '../things/cycles';

const DAY = 86_400_000;
const LINES = [
  { id: 'price', name: 'Price', colour: '#23160d' },
  { id: 'terminal', name: 'Terminal price', colour: '#9b2335' },
  { id: 'realized', name: 'Realized price', colour: '#1d6fb8' },
  { id: 'balanced', name: 'Balanced price', colour: '#b06f00' },
] as const;
type Name = (typeof LINES)[number]['id'];
type Span = 'All' | '8Y' | '4Y' | '1Y';
const SPANS: Record<Span, number> = { All: Infinity, '8Y': 2922, '4Y': 1461, '1Y': 365 };

const dollars = (v: number): string => money(v, 'USD', v >= 1000 ? 0 : 2);

/** Points in time, and what the lines were then. */
interface Table extends Record<Name, (number | null)[]> {
  times: number[];
}

const table = (it: Cycles, days: number): Table => ({ price: it.price, realized: it.realized, balanced: it.balanced, terminal: it.terminal, times: it.price.map((_, i) => it.from + i * days * DAY) });

/** The copy that comes with the page. It is there right away, but some weeks old. */
async function copy(): Promise<Table> {
  const { default: it } = await import('../market/cycles.json');
  return table({ ...it, from: Date.parse(it.from) }, it.days);
}
const fresh = remember(60, async () => table(await cyclesNow(), 1));

/** For how many days in a row the price has been on this side of a line. */
export function streak(price: readonly (number | null)[], line: readonly (number | null)[]): number {
  let n = 0;
  const under = (i: number) => (price[i] ?? 0) < (line[i] ?? 0);
  for (let i = price.length - 1; i >= 0 && under(i) === under(price.length - 1); i--) n++;
  return n;
}

export function mount({ body, tell }: Desk<CyclesNews>): Hand {
  const my = keep('cycles', { span: 'All' as Span });
  let all: Table | null = null;
  let part: Table | null = null;
  let live = false;

  const when = h('caption');
  const cell = () => ({ value: h('td', { class: 'number' }), gap: h('td') });
  const cells: Record<Name, ReturnType<typeof cell>> = { price: cell(), terminal: cell(), realized: cell(), balanced: cell() };
  const legend = h('table', { class: 'lines' }, when, h('tbody', null, LINES.map(({ id, name, colour }) => h('tr', null, h('th', { scope: 'row' }, h('i', { style: `background:${colour}` }), name), cells[id].value, cells[id].gap))));

  const chart = new Chart({
    label: 'Bitcoin and what it is worth to those who hold it, over time',
    high: Math.min(380, Math.max(250, innerHeight * 0.4)),
    axis: (v) => short(v, 'USD'),
    say: (i) => date(part!.times[i]!),
    tell: (i) => `${date(part!.times[i]!)}: ${LINES.flatMap(({ id, name }) => (part![id][i] ? `${name.toLowerCase()} ${dollars(part![id][i]!)}` : [])).join(', ')}`,
    pick: (i) => write(i),
  });

  /** What everything was at some moment, or is now. */
  function write(i: number | null): void {
    if (!part) return;
    const at = i ?? part.times.length - 1;
    when.textContent = i === null ? (live ? 'Today' : date(part.times[at]!)) : date(part.times[at]!);
    const price = part.price[at] ?? null;
    for (const { id } of LINES) {
      const v = part[id][at] ?? null;
      cells[id].value.textContent = v === null ? '–' : dollars(v);
      const share = v && price ? price / v - 1 : null;
      cells[id].gap.textContent = id === 'price' || share === null ? '' : `the price is ${Math.abs(share * 100).toFixed(0)}% ${share < 0 ? 'below' : 'above'} it`;
    }
  }

  function show(): void {
    if (!all) return;
    const end = all.times.at(-1)!;
    const from = SPANS[my.span] === Infinity ? all.price.findIndex((v) => v !== null) : all.times.findIndex((t) => t >= end - SPANS[my.span] * DAY);
    part = { times: all.times.slice(from), price: all.price.slice(from), realized: all.realized.slice(from), balanced: all.balanced.slice(from), terminal: all.terminal.slice(from) };
    // The price comes last, so that it lies on top.
    chart.show(part.times, [...LINES.slice(1), LINES[0]].map(({ id, colour }) => ({ colour, values: part![id], main: id === 'price' })), true);
    write(null);
  }

  const since = h('span');
  function explain(): void {
    if (!all || !live) return;
    const n = streak(all.price, all.realized);
    const under = all.price.at(-1)! < all.realized.at(-1)!;
    since.textContent = under ? ` It has been below it for ${many(n, 'day')} now, so the average coin is worth less than it cost.` : ` It has been above it for ${many(n, 'day')} now.`;
  }

  /** The drum on the bench gets the same chart, over the whole time. */
  function print(): void {
    if (!all) return;
    const from = all.price.findIndex((v) => v !== null);
    const [low, high] = [Math.log(0.04), Math.log(600_000)];
    const at = Array.from({ length: 260 }, (_, k) => from + Math.round((k / 259) * (all!.times.length - 1 - from)));
    tell({ lines: [...LINES.slice(1), LINES[0]].map(({ id, colour }) => ({ colour, bold: id === 'price', heights: at.map((i) => (all![id][i] ? Math.min(1, Math.max(0, (Math.log(all![id][i]!) - low) / (high - low))) : null)) })) });
  }

  fill(
    body,
    choice<Span>('Time', [['All', 'Since 2010'], ['8Y', '8 years'], ['4Y', '4 years'], ['1Y', 'A year']], my.span, (s) => ((my.span = s), show())).el,
    chart.el,
    legend,
    h('dl', { class: 'terms' },
      h('div', null, h('dt', null, 'Realized price'), h('dd', null, 'What people paid for their coins, on average. Every coin counts with the price of the day it last moved.', since)),
      h('div', null, h('dt', null, 'Balanced price'), h('dd', null, 'The realized price minus the transferred price, which follows what old coins were worth on the day somebody finally spent them. The great bottoms of 2011, 2015, 2018 and 2022 all went below it.')),
      h('div', null, h('dt', null, 'Terminal price'), h('dd', null, 'That transferred price times 21, for the 21 million coins there will ever be. Until 2021 every great top went above it. The one of October 2025 stopped at half of it.')),
    ),
    h('p', { class: 'source' }, 'In dollars, on a scale where every step up is ten times as much. Bitview computes the lines from every block of the chain. The formula of the balanced price is David Puell’s, the one of the terminal price is Checkmate’s. They describe the past and promise nothing.'),
  );

  async function load(): Promise<void> {
    if (!all) {
      all = await copy();
      show();
      print();
    }
    try {
      const it = await fresh();
      if (it === all) return;
      all = it;
      live = true;
      show();
      explain();
      print();
    } catch {
      // The copy stays, with its date on it.
    }
  }
  let clock = 0;
  return {
    here(on) {
      clearInterval(clock);
      if (!on) return;
      void load();
      clock = window.setInterval(() => !document.hidden && void load(), 600_000);
    },
  };
}
