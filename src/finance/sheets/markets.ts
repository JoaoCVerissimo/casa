import type { Desk, Hand } from '../../casa/desk';
import { choice, fill, h } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { now as clock } from '../../lib/now';
import { time } from '../../lib/numbers';
import { there } from '../../lib/zones';
import { EXCHANGES, said, state, work, type Exchange } from '../market/hours';
import { touched, widget } from '../market/widgets';

const [HOUR, DAY] = [3_600_000, 86_400_000];
/** How much of the day before now there is to see. The rest of the 24 hours is still to come. */
const PAST = 6 * HOUR;

/** Six at a time. TradingView does not like it when somebody asks for more at once. */
const GROUPS = {
  world: [['FOREXCOM:SPXUSD', 'S&P 500'], ['INDEX:SX5E', 'Euro Stoxx 50'], ['EURONEXT:PSI20', 'PSI'], ['FOREXCOM:UKXGBP', 'FTSE 100'], ['INDEX:NKY', 'Nikkei 225'], ['INDEX:HSI', 'Hang Seng']],
  europe: [['EURONEXT:PSI20', 'PSI'], ['INDEX:DEU40', 'DAX'], ['EURONEXT:PX1', 'CAC 40'], ['BME:IBC', 'IBEX 35'], ['EURONEXT:AEX', 'AEX'], ['EURONEXT:BEL20', 'BEL 20']],
  america: [['FOREXCOM:SPXUSD', 'S&P 500'], ['FOREXCOM:NSXUSD', 'Nasdaq 100'], ['FOREXCOM:DJI', 'Dow Jones'], ['FOREXCOM:US2000', 'Russell 2000'], ['CAPITALCOM:VIX', 'VIX'], ['CAPITALCOM:DXY', 'Dollar index']],
} as const;
type Group = keyof typeof GROUPS;

/** One city, with its hours as bars along the day. */
function city(it: Exchange): { el: HTMLElement; set(now: number): void } {
  const [here, bars, is, then] = [h('small'), h('div', { class: 'bars', 'aria-hidden': 'true' }), h('b'), h('small')];
  const el = h('li', null, h('div', { class: 'city' }, h('span', null, it.city), ' ', here), bars, h('div', { class: 'is' }, is, ' ', then));
  return {
    el,
    set(now) {
      const { minutes } = there(it.zone, now);
      here.textContent = [minutes / 60, minutes % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
      const from = now - PAST;
      fill(bars, work(it, from, from + DAY).map(([a, b]) => h('i', { class: a <= now && now < b ? 'on' : '', style: `left:${(((a - from) / DAY) * 100).toFixed(2)}%;width:${(((b - a) / DAY) * 100).toFixed(2)}%` })));
      const what = state(it, now);
      [is.textContent, then.textContent] = said(what, now);
      el.classList.toggle('open', what.open);
    },
  };
}

export function mount({ body }: Desk<never>): Hand {
  const my = keep('markets', { group: 'world' as Group }, 'finance');
  const cities = EXCHANGES.map(city);
  const hours = h('div', { class: 'hours', 'aria-hidden': 'true' });
  const day = h('ul', { class: 'day' }, cities.map((c) => c.el));
  const indices = h('div', null);

  function write(): void {
    const now = clock();
    for (const c of cities) c.set(now);
    // Every third hour gets a line, and every sixth one a number.
    const from = now - PAST;
    const first = new Date(from);
    first.setHours(Math.ceil((first.getHours() + 0.001) / 3) * 3, 0, 0, 0);
    const at = (t: number) => (t - from) / DAY;
    // The lines are a background that repeats itself, and those get placed by what is left over.
    day.style.setProperty('--first', `${((at(+first) / (1 - 1 / 8)) * 100).toFixed(2)}%`);
    // Next to the time it is now, there has to be room for them.
    const room = (46 / (hours.firstElementChild?.clientWidth || 220)) * DAY;
    const marks = Array.from({ length: 8 }, (_, i) => +first + i * 3 * HOUR).filter((t) => new Date(t).getHours() % 6 === 0 && Math.abs(t - now) > room && at(t) < 0.97);
    fill(hours, h('div', null, marks.map((t) => h('span', { style: `left:${(at(t) * 100).toFixed(2)}%` }, time(t))), h('span', { class: 'now', style: `left:${(PAST / DAY) * 100}%` }, time(now))));
  }

  function draw(): void {
    const list = GROUPS[my.group];
    fill(indices, widget('tickers', `${list.map(([, name]) => name).join(', ')}. By TradingView.`, { symbols: list.map(([symbol]) => symbol).join(','), direction: 'vertical', 'item-size': 'compact' }));
  }

  // Somebody wants to know more about one of them. The house takes care of links.
  const way = h('a', { hidden: true });
  touched(indices, (symbol) => {
    const known = Object.values(GROUPS).flat().find(([it]) => it === symbol || it.split(':')[1] === symbol.split(':').at(-1))?.[0];
    way.href = `${document.querySelector<HTMLAnchorElement>('[data-to="finance/stocks"]')!.href}#${known ?? symbol}`;
    way.click();
  });

  fill(
    body,
    h('div', null, hours, day),
    h('p', { class: 'source' }, 'The hours are in your own time. What time it is over there stands with each city. Paris, Amsterdam and Brussels keep the same hours as Lisbon.'),
    h('h3', null, 'How they are doing'),
    choice<Group>('Where', [['world', 'The world'], ['europe', 'Europe'], ['america', 'America']], my.group, (g) => ((my.group = g), draw())).el,
    indices,
    h('p', { class: 'source' }, 'From TradingView, some of them a quarter of an hour late. Touch one to see where it has been.'),
    way,
  );

  let ticking = 0;
  let drawn = false;
  return {
    here(on) {
      clearInterval(ticking);
      if (!on) return;
      write();
      if (!drawn) draw();
      drawn = true;
      ticking = window.setInterval(() => !document.hidden && write(), 5000);
    },
  };
}
