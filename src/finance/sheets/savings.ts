import type { Desk, Hand } from '../../casa/desk';
import { Chart } from '../../casa/chart';
import { amiss, choice, field, fill, h, tick } from '../../casa/dom';
import { keep, whenever } from '../../casa/keep';
import { money, plain, read, short, type Currency } from '../../lib/numbers';
import { dated } from '../../lib/written';
import { course, overtaken, steps, type Course, type Plan } from '../growth';
import { STACKS, type SavingsNews } from '../things/savings';

const LINES = [
  { id: 'paid', name: 'What you put in', colour: '#4a4f57' },
  { id: 'worth', name: 'What there is', colour: '#a86a00' },
  { id: 'real', name: 'What it buys, in the money of today', colour: '#1d6fb8' },
] as const satisfies { id: keyof Course; name: string; colour: string }[];
type Name = (typeof LINES)[number]['id'];

/** What can be typed in, and how far that goes. */
const ASKS = {
  start: { label: 'To begin with', from: 0, to: 1e12 },
  monthly: { label: 'Every month', from: 0, to: 1e10 },
  years: { label: 'For so many years', from: 1 / 12, to: 100 },
  growth: { label: 'Growth a year, in %', from: -90, to: 100 },
  inflation: { label: 'Inflation a year, in %', from: -20, to: 100 },
} as const;
type Ask = keyof typeof ASKS;
/** All the money there is comes to less than that. */
const TOO_MUCH = 1e15;

export function mount({ body, tell }: Desk<SavingsNews>): Hand {
  const my = keep('savings', { currency: 'EUR' as Currency, start: '1000', monthly: '100', years: '20', growth: '4', inflation: '2', raise: false });
  let now: Course | null = null;
  let times: number[] = [];

  const inputs = {} as Record<Ask, HTMLInputElement>;
  const asks = (Object.keys(ASKS) as Ask[]).map((id) => {
    inputs[id] = h('input', { value: my[id], inputMode: 'decimal', autocomplete: 'off', size: 8, oninput: () => ((my[id] = inputs[id].value), work()) });
    return field(ASKS[id].label, inputs[id]);
  });
  const raise = tick('Put in more every year, as prices rise', my.raise, (on) => ((my.raise = on), work()));

  const total = h('output', { class: 'total' });
  const after = h('span');
  const when = h('caption');
  const cell = () => ({ value: h('td', { class: 'number' }), note: h('td') });
  const cells: Record<Name, ReturnType<typeof cell>> = { paid: cell(), worth: cell(), real: cell() };
  const legend = h('table', { class: 'lines long' }, when, h('tbody', null, LINES.map(({ id, name, colour }) => h('tr', null, h('th', { scope: 'row' }, h('i', { style: `background:${colour}` }), name), cells[id].value, cells[id].note))));
  const chart = new Chart({
    label: 'What you put in, and what there is, over time',
    high: Math.min(320, Math.max(220, innerHeight * 0.34)),
    axis: (v) => short(v, my.currency),
    say: (i) => `${month(i)}: ${amount(now!.worth[i]!)}`,
    tell: (i) => `${month(i)}: you put in ${amount(now!.paid[i]!)}, there is ${amount(now!.worth[i]!)}, and that buys what ${amount(now!.real[i]!)} does today`,
    pick: (i) => write(i),
  });
  const turn = h('p');
  const answer = h('div', { class: 'stack' }, h('p', { class: 'answer' }, total, after), chart.el, legend, turn);
  const line = amiss();
  const wrong = h('p', { role: 'status' });

  const amount = (v: number) => money(v, my.currency, 0);
  const month = (i: number) => dated(times[i]!, { month: 'long', year: 'numeric' });

  /** How it stands at some moment, or at the end. */
  function write(i: number | null): void {
    if (!now) return;
    const at = i ?? times.length - 1;
    when.textContent = i === null ? `At the end, in ${month(at)}` : i ? month(at) : 'Today';
    for (const { id } of LINES) cells[id].value.textContent = amount(now[id][at]!);
    const added = now.worth[at]! - now.paid[at]!;
    cells.worth.note.textContent = Math.abs(added) < 0.5 ? '' : `${amount(Math.abs(added))} ${added < 0 ? 'less' : 'more'} than you put in`;
  }

  /** What somebody has typed in, or null if some of it makes no sense. */
  function plan(): Plan | null {
    const said = {} as Record<Ask, number>;
    let fine = true;
    for (const id of Object.keys(ASKS) as Ask[]) {
      const v = read(inputs[id].value);
      const ok = v !== null && v >= ASKS[id].from - 1e-9 && v <= ASKS[id].to;
      line.say(inputs[id], ok ? '' : `“${ASKS[id].label}” should be a number from ${plain(ASKS[id].from, 1)} to ${plain(ASKS[id].to)}.`);
      fine &&= ok;
      said[id] = v ?? 0;
    }
    return fine ? { ...said, growth: said.growth / 100, inflation: said.inflation / 100, raise: my.raise } : null;
  }

  function work(): void {
    const it = plan();
    const made = it && course(it);
    const end = made?.worth.at(-1) ?? 0;
    const sorry = !it ? '' : !made!.paid.at(-1) ? 'Nothing goes in, so nothing comes out.' : end > TOO_MUCH ? 'That would be more money than there is.' : '';
    answer.hidden = !it || !!sorry;
    wrong.hidden = !sorry;
    if (wrong.textContent !== sorry) wrong.textContent = sorry;
    if (answer.hidden) return;
    now = made!;
    const today = new Date();
    times = now.paid.map((_, i) => +new Date(today.getFullYear(), today.getMonth() + i, 1));
    total.textContent = amount(end);
    after.textContent = `after ${it!.years === 1 ? 'a year' : it!.years < 1 ? 'less than a year' : `${plain(it!.years)} years`}, if it goes like that`;
    const year = overtaken(now);
    turn.textContent = year === null ? '' : year === 1 ? 'From the first year on, it adds more than you put in.' : `From year ${year} on, it adds more every year than you put in.`;
    turn.hidden = year === null;
    chart.show(times, LINES.map(({ id, colour }) => ({ colour, values: now![id], main: id === 'worth' })));
    write(null);
    tell({ stacks: steps(now, STACKS) });
  }

  const currency = choice<Currency>('Currency', [['EUR', 'Euro'], ['USD', 'Dollar'], ['GBP', 'Pound']], my.currency, (c) => ((my.currency = c), work()));
  // Somebody has changed it in another window, or on another device.
  whenever('workshop:savings', () => {
    for (const id of Object.keys(ASKS) as Ask[]) inputs[id].value = my[id];
    raise.box.checked = my.raise;
    currency.value = my.currency;
    work();
  });

  fill(
    body,
    currency.el,
    h('div', { class: 'asks' }, asks),
    line.el,
    raise.el,
    h('p', { class: 'source' }, 'The last two are guesses, and they are yours. An inflation of 2% is what the European Central Bank aims for. How much something is going to grow, nobody knows.'),
    wrong,
    answer,
    h('p', { class: 'source' }, 'The money goes in at the end of every month. Taxes and fees are not in here, and they do make a difference. Real life goes up and down on the way. This is a sum, not advice.'),
  );
  work();
  return {};
}
