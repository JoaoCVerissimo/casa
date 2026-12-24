import type { Desk, Hand } from '../../casa/desk';
import { choice, fill, h, key } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { change } from '../../lib/numbers';
import { FIRST, list, ROWS } from '../market/list';
import { live, priced } from '../market/live';
import { letters, names, symbolic, where, type Named } from '../market/names';
import { tag, touched, widget } from '../market/widgets';
import { finder } from './finder';

/** How far back the chart goes. */
const SPANS = [['1D', 'Day'], ['1M', 'Month'], ['12M', 'Year'], ['60M', '5 years'], ['ALL', 'All']] as const;
type Span = (typeof SPANS)[number][0];
const SAYS: Record<Span, string> = { '1D': 'today', '1M': 'over the last month', '12M': 'over the last year', '60M': 'over the last five years', ALL: 'since the beginning' };

/** What is not traded on a stock exchange has no company behind it, and no profit. */
const LOOSE = new Set(['index', 'commodity', 'currency', 'coin', 'contract', '']);

/** Everything on a line of the list that changes with the price. */
interface Row {
  el: HTMLTableRowElement;
  price: HTMLElement;
  moved: HTMLElement;
  /** What it is called on its exchange. The small things from TradingView bring that along. */
  code: HTMLElement;
  /** What TradingView says about it, as long as nobody has a live price. */
  theirs?: HTMLElement;
  last: number;
}
/** Without a live price, the one from its exchange has to do. */
const silent = (it: Named) => !it.live || live().missing.has(it.live);

export function mount({ body }: Desk<never>): Hand {
  const my = keep('stocks', { span: '12M' as Span }, 'finance');
  const root = body.closest<HTMLElement>('[data-title]')!;
  const title = root.dataset.title!;
  // The house writes this into the tab whenever somebody arrives.
  const call = (name: string) => (document.title = root.dataset.title = name);
  /** The one somebody has looked up. */
  let shown: Named | null = null;
  let here = false;

  /* One of them, up close ------------------------------------------------------------------------ */

  const name = h('h3', { tabIndex: -1 });
  const short = h('p', { class: 'source' });
  const now = h('strong', { class: 'hero' });
  const day = h('p', { class: 'under' });
  const dot = h('span', { class: 'live-dot' });
  const official = h('div', { class: 'stack' });
  const chart = h('div', null);
  const kept = h('p', { class: 'source', role: 'status' });
  const keeps = key('', () => {
    if (!shown) return;
    if (list().has(shown.symbol)) list().remove(shown.symbol);
    else list().add(shown);
    const { symbol } = shown;
    kept.textContent = !list().has(symbol) ? 'Gone from the list.' : list().wall.some((it) => it.symbol === symbol) ? 'It is on the wall now.' : 'It is on your list. On the wall there is only what has a live price.';
  });
  const inside = h('div', { class: 'stack' });
  const more = h('details', { ontoggle: () => about() }, h('summary', null, 'More about it'), inside);
  const card = h('section', { class: 'stack one', hidden: true }, h('div', null, name, short), h('div', { class: 'now' }, h('p', { class: 'figure' }, now, dot), day), official, choice<Span>('Time', SPANS, my.span, (s) => ((my.span = s), draw())).el, chart, h('div', { class: 'row chips' }, keeps, key('Close', () => close(), true)), kept, more);

  function draw(): void {
    // A new one every time. A chart that is only told to go back further keeps the colour it had.
    if (shown) fill(chart, widget('mini-chart', `${shown.name} ${SAYS[my.span]}. By TradingView.`, { symbol: shown.symbol, 'time-frame': my.span, 'chart-only': '', 'show-time-scale': '' }));
  }
  /** What nobody has asked for yet stays where it is. */
  function about(): void {
    if (!shown || !more.open || inside.childElementCount) return;
    const { symbol, name } = shown;
    fill(inside, !silent(shown) && widget('symbol-info', `${name} at its stock exchange. By TradingView.`, { symbol }), widget('company-profile', `What ${name} does. By TradingView.`, { symbol }), widget('fundamental-data', `The numbers of ${name}. By TradingView.`, { symbol }));
  }

  /** Which one TradingView says the price of. */
  let told = '';
  function tell(): void {
    const symbol = shown && silent(shown) ? shown.symbol : '';
    if (symbol === told) return;
    told = symbol;
    fill(official, symbol && widget('symbol-info', `What ${shown!.name} costs. By TradingView.`, { symbol }));
  }

  function choose(it: Named): void {
    const { symbol } = (shown = it);
    history.replaceState(history.state, '', `#${symbol}`);
    name.textContent = it.name;
    short.textContent = [letters(symbol) !== it.name && letters(symbol), where(symbol)].filter(Boolean).join(', ');
    fill(inside);
    more.hidden = LOOSE.has(where(symbol));
    kept.textContent = '';
    card.hidden = false;
    ask();
    write();
    draw();
    about();
    name.focus({ preventScroll: true });
    root.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function close(): void {
    shown = null;
    card.hidden = true;
    fill(chart);
    fill(inside);
    tell();
    history.replaceState(history.state, '', location.pathname + location.search);
    call(title);
    ask();
  }

  /* All of them ---------------------------------------------------------------------------------- */

  const rows = new Map<string, Row>();
  const lines = h('tbody');
  const caption = h('caption');
  const back = key('The way it was', () => list().reset(), true);
  const sorry = h('p', { class: 'problem', role: 'status', hidden: true });

  function row(it: Named): Row {
    const known = rows.get(it.symbol);
    if (known) return known;
    const [price, moved] = [h('td', { class: 'number' }, '…'), h('td', { class: 'number' })];
    const code = h('small', null, letters(it.symbol) === it.name ? '' : letters(it.symbol));
    const el = h('tr', null,
      h('th', { scope: 'row' }, h('button', { type: 'button', class: 'pick', onclick: () => choose(it) }, it.name), ' ', code),
      price,
      moved,
      h('td', null, h('button', { type: 'button', class: 'off', title: 'Take it off the list', 'aria-label': `Take ${it.name} off the list`, onclick: () => list().remove(it.symbol) }, '×')),
    );
    const made: Row = { el, price, moved, code, last: NaN };
    rows.set(it.symbol, made);
    return made;
  }
  /** Who says what it costs: we do, or TradingView does. */
  function settle(it: Named, line: Row): void {
    const theirs = silent(it);
    if (theirs === !!line.theirs) return;
    line.code.hidden = theirs;
    if (theirs) {
      line.price.replaceWith((line.theirs = h('td', { class: 'number', colSpan: 2 }, tag(it.symbol))));
      line.moved.remove();
    } else {
      line.theirs!.replaceWith(line.price, line.moved);
      delete line.theirs;
    }
  }

  function lay(): void {
    const { all, wall } = list();
    for (const symbol of rows.keys()) if (!list().has(symbol)) rows.delete(symbol);
    fill(lines, all.map((it) => row(it).el));
    fill(caption, all.length ? (wall.length < all.length ? `The first ${ROWS} with a live price are on the wall.` : 'All of these are on the wall.') : 'There is nothing on it. Look something up and keep it.');
    back.hidden = all.length === FIRST.length && all.every(({ symbol }, i) => symbol === FIRST[i]!.symbol);
    ask();
    write();
  }

  /** Who wants to know what. */
  function ask(): void {
    live().want('sheet', here ? [...new Set([shown, ...list().all].flatMap((it) => it?.live ?? []))] : []);
  }

  const colour = (share: number) => (share > 0.00005 ? 'up' : share < -0.00005 ? 'down' : '');
  function write(): void {
    const { quotes, on } = live();
    for (const it of list().all) {
      const quote = it.live && quotes.get(it.live);
      const line = rows.get(it.symbol);
      if (!line) continue;
      settle(it, line);
      if (!quote) continue;
      const share = quote.price / quote.open - 1;
      line.price.textContent = priced(it.symbol, quote.price);
      line.moved.textContent = change(share, 2);
      line.moved.className = `number ${colour(share)}`;
      // Whoever has just changed is a little brighter for a moment.
      if (quote.price !== line.last && !Number.isNaN(line.last) && !matchMedia('(prefers-reduced-motion: reduce)').matches) line.price.animate([{ backgroundColor: quote.price > line.last ? '#cfd8a8' : '#ecc4a8' }, { backgroundColor: 'transparent' }], 1400);
      line.last = quote.price;
    }
    sorry.hidden = on !== false;
    sorry.textContent = live().refused
      ? 'Binance does not tell me what these cost. In some countries, like the United States, it may not. So here is what TradingView says, sometimes a quarter of an hour late.'
      : 'Nobody is telling me the live prices at the moment. I keep trying.';
    keeps.textContent = shown && list().has(shown.symbol) ? 'Take it off the list' : 'Keep it on the list';

    tell();
    const quote = shown?.live && quotes.get(shown.live);
    const big = card.querySelector<HTMLElement>('.now')!;
    big.hidden = !shown || silent(shown);
    if (!shown || big.hidden) return;
    dot.classList.toggle('on', !!quote && on !== false);
    dot.textContent = quote && on !== false ? 'live' : '';
    now.textContent = quote ? priced(shown.symbol, quote.price) : '…';
    fill(day, quote ? `${change(quote.price / quote.open - 1, 2)} in a day, between ${priced(shown.symbol, quote.low)} and ${priced(shown.symbol, quote.high)}.` : ' ');
    if (here && quote) call(`${priced(shown.symbol, quote.price)} ${shown.name}`);
  }

  fill(
    body,
    finder('Look something up', 'Apple, S&P 500, VWCE, gold …', choose),
    card,
    sorry,
    h('h3', null, 'Your list'),
    h('table', { class: 'watch' }, caption, lines),
    h('div', { class: 'row' }, back),
    h('p', { class: 'source' }, 'The live prices are those of contracts on Binance, which follow shares, funds and metals around the clock, mostly in dollars. While a stock exchange is closed, they are what people expect it to open with. Charts and company numbers come from TradingView, some of them a quarter of an hour late. None of this is advice.'),
  );
  list().hear(lay);
  live().hear(() => here && write());
  lay();

  /** The address may say what somebody wants to see. The board on the wall does that as well. */
  async function asked(): Promise<void> {
    const symbol = symbolic(decodeURIComponent(location.hash.slice(1)));
    if (!symbol || symbol === shown?.symbol) return;
    const kept = list().all.find((it) => it.symbol === symbol);
    const known = kept ?? (await names().catch(() => [])).find((it) => it.symbol === symbol);
    if (here) choose(known ? { symbol, name: known.name, ...(known.live && { live: known.live }) } : { symbol, name: letters(symbol) });
  }
  addEventListener('hashchange', () => here && void asked());
  // The small ones on the list lead to TradingView, unless somebody stops them.
  touched(lines, (symbol) => {
    const it = list().all.find((n) => n.symbol === symbol || letters(n.symbol) === letters(symbol));
    if (it) choose(it);
  });

  return {
    here(on) {
      here = on;
      ask();
      if (!on) return call(title), undefined;
      if (location.hash) void asked();
      else if (shown) history.replaceState(history.state, '', `#${shown.symbol}`);
      write();
    },
  };
}
