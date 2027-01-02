import type { Desk, Hand } from '../../casa/desk';
import { Chart } from '../../casa/chart';
import { amiss, choice, field, fill, h } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { dated } from '../../lib/written';
import { change, money, plain, read, short, type Currency } from '../../lib/numbers';
import { inCurrency, KITCHEN, metalPast, metals, OUNCE, RANGES, rates, type Metal, type Range, type Rates, type Series } from '../market/prices';
import type { GoldNews } from '../things/gold';

type Unit = 'ounce' | 'gram' | 'kilo' | 'kitchen';
/** How many troy ounces that is. Whoever takes the ounce of a kitchen scale for one of those gets a tenth too much. */
const UNITS: Record<Unit, number> = { ounce: 1, gram: 1 / OUNCE, kilo: 1000 / OUNCE, kitchen: KITCHEN / OUNCE };
/** How much of it is really gold or silver, in thousandths. The first one is what most things at home are made of. */
const PURE: Record<Metal, [parts: number, name: string][]> = {
  gold: [[999, '24 carat (999)'], [916, '22 carat (916)'], [800, '19.2 carat (Portugal)'], [750, '18 carat (750)'], [585, '14 carat (585)'], [375, '9 carat (375)']],
  silver: [[999, 'Fine silver (999)'], [925, 'Sterling (925)'], [833, 'Old Portuguese (833)'], [800, 'Table silver (800)']],
};
const COLOURS: Record<Metal, string> = { gold: '#a86a00', silver: '#5f6f7d' };

/** What some of it is worth, in dollars. */
export const worth = (weight: number, unit: Unit, parts: number, ounce: number): number => weight * UNITS[unit] * (parts / 1000) * ounce;

export function mount({ body, tell }: Desk<GoldNews>): Hand {
  const my = keep('gold', { currency: 'EUR' as Currency, unit: 'ounce' as Unit, metal: 'gold' as Metal, range: '1M' as Range, weight: '10', weighed: 'gram' as Unit, gold: 800, silver: 925 });
  let now: { gold: number; silver: number; from: string; at: number } | null = null;
  let money_: Rates | null = null;
  let days: Partial<Record<Metal, number>> = {};
  let shown: Series = { times: [], values: [] };
  /** Whether nobody could say what it has cost so far. */
  let lost = false;

  const prices = { gold: h('strong', null, '…'), silver: h('strong', null, '…') };
  const moves = { gold: h('small', null, ' '), silver: h('small', null, ' ') };
  const pick = choice<Metal>('Metal', (['gold', 'silver'] as const).map((m) => [m, [h('b', null, m === 'gold' ? 'Gold' : 'Silver'), prices[m], moves[m]]] as const), my.metal, (m) => {
    my.metal = m;
    purities();
    write();
    void past();
  });
  pick.el.classList.add('tiles');

  const chart = new Chart({
    label: 'Price over time',
    high: 190,
    axis: (v) => (v < 10 ? money(v, my.currency) : short(v, my.currency)),
    say: (i) => `${dated(shown.times[i]!, my.range === '1Y' ? { day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}: ${money(shown.values[i]!, my.currency)}`,
  });
  const sorry = h('p', { class: 'problem', role: 'status', hidden: true });
  const ratio = h('p', null);
  const source = h('p', { class: 'source' });
  const weight = h('input', { value: my.weight, inputMode: 'decimal', autocomplete: 'off', size: 6, oninput: () => ((my.weight = weight.value), write()) });
  const line = amiss();
  const purity = h('select', { onchange: () => ((my[my.metal] = Number(purity.value)), write()) });
  const total = h('output', { class: 'total' });

  const purities = () => {
    fill(purity, PURE[my.metal].map(([parts, name]) => h('option', { value: String(parts) }, name)));
    purity.value = String(my[my.metal]);
  };

  function write(): void {
    if (!now || !money_) return;
    const rate = money_[my.currency];
    for (const m of ['gold', 'silver'] as const) {
      prices[m].textContent = money(now[m] * rate * UNITS[my.unit], my.currency);
      const d = days[m];
      // That one is worked out in dollars, whatever the price above it is in. On a quiet day it may have another sign in euros.
      moves[m].textContent = d === undefined ? ' ' : `${change(d)} in a day${my.currency === 'USD' ? '' : ', in dollars'}`;
    }
    ratio.textContent = `An ounce of gold buys ${plain(now.gold / now.silver, 1)} ounces of silver.`;
    const amount = read(weight.value);
    line.say(weight, amount === null || amount < 0 ? 'The weight should be a number from 0 up, such as 12.5.' : '');
    total.textContent = amount === null || amount < 0 ? '…' : money(worth(amount, my.weighed, my[my.metal], now[my.metal]) * rate, my.currency);
    fill(source, `Updated at ${dated(now.at, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}. Prices from ${now.from}${!lost && shown.from ? `, the chart from ${shown.from},` : ''} and exchange rates${money_.day ? ` of ${dated(Date.parse(money_.day), { day: 'numeric', month: 'long', timeZone: 'UTC' })}` : ''} from ${money_.from}.`);
  }

  let turn = 0;
  async function past(): Promise<void> {
    const mine = ++turn;
    chart.wait();
    try {
      const series = await inCurrency(await metalPast(my.metal, my.range), my.currency);
      if (mine !== turn) return;
      shown = { ...series, values: series.values.map((v) => v * UNITS[my.unit]) };
      lost = false;
    } catch {
      if (mine !== turn) return;
      lost = true;
      sorry.textContent = `Nobody tells me what ${my.metal} has cost so far. I only know what it costs now.`;
    }
    chart.el.hidden = !(sorry.hidden = !lost);
    if (!lost) chart.show(shown.times, [{ colour: COLOURS[my.metal], values: shown.values }]);
    write();
  }

  async function refresh(): Promise<void> {
    try {
      const [prices_, rates_] = await Promise.all([metals(), rates()]);
      now = { ...prices_, at: Date.now() };
      money_ = rates_;
      write();
    } catch {
      if (!now) fill(source, 'The price did not arrive. I keep trying.');
    }
  }

  /** How much they moved since yesterday, which is also what the scales show. */
  async function moved(): Promise<void> {
    for (const m of ['gold', 'silver'] as const) {
      const it = await metalPast(m, '1D').catch(() => null);
      if (it) days[m] = it.values.at(-1)! / it.values[0]! - 1;
    }
    write();
    tell({ gold: (days.gold ?? 0) * 100, silver: (days.silver ?? 0) * 100 });
  }

  purities();
  fill(
    body,
    h('div', { class: 'row' },
      choice<Currency>('Currency', [['EUR', 'Euro'], ['USD', 'Dollar'], ['GBP', 'Pound']], my.currency, (c) => ((my.currency = c), write(), void past())).el,
      choice<Unit>('Weight', [['ounce', 'Ounce'], ['gram', 'Gram'], ['kilo', 'Kilo']], my.unit, (u) => ((my.unit = u), write(), void past())).el,
    ),
    pick.el,
    choice<Range>('Time', RANGES, my.range, (r) => ((my.range = r), void past())).el,
    chart.el,
    sorry,
    ratio,
    h('h3', null, 'What is yours worth?'),
    h('div', { class: 'row yours' },
      field('It weighs', h('div', { class: 'joined' }, weight, choice<Unit>('Unit', [['gram', 'grams'], ['ounce', 'troy ounces'], ['kitchen', 'kitchen ounces']], my.weighed, (u) => ((my.weighed = u), write())).el)),
      field('It says', purity),
    ),
    line.el,
    h('p', { class: 'answer' }, total, h('span', null, 'for the metal alone. A shop will offer less.')),
    h('p', { class: 'source' }, `Gold and silver are weighed in troy ounces, of ${plain(OUNCE, 1)} grams. An ounce on a kitchen scale only has ${plain(KITCHEN)}.`),
    source,
  );
  weight.id = 'gold-weight';
  weight.closest('.field')!.querySelector('label')!.htmlFor = weight.id;

  let clocks: number[] = [];
  return {
    here(on) {
      clocks.forEach(clearInterval);
      clocks = [];
      if (!on) return;
      const now_ = () => !document.hidden && void refresh();
      void refresh();
      void moved();
      void past();
      clocks = [window.setInterval(now_, 10_000), window.setInterval(() => !document.hidden && (void past(), void moved()), 300_000)];
    },
  };
}

