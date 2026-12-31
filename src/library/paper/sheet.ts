import type { Desk, Hand } from '../../casa/desk';
import { dress, fill, h, svg } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { live, priced } from '../../finance/market/live';
import { List } from '../../games/scores/list';
import { called, RANKS, rank, red, suit, won, type Spot } from '../../games/patience/rules';
import { after, dayOf, dealOfDay, written } from '../../games/patience/today';
import { entries } from '../../gym/training/diary';
import type { Id } from '../../gym/training/exercises';
import { now } from '../../lib/now';
import { change } from '../../lib/numbers';
import { and, dated } from '../../lib/written';
import { coming, type Launch } from '../../planetarium/live/launches';
import { BOOKS } from '../../reading/books';
import { cardOf } from '../../reading/own/store';
import { lately, placeOf } from '../../reading/places';
import { on } from '../days/calendar';
import { daylight } from './daylight';
import { type Bookmark, type Cost, type Edition, finance, type From, front, games, gym, planetarium, printing, reading, type Story, trained } from './edition';
import { MARKS } from './marks';
import looks from './sheet.css?inline';

dress(looks);

/** What a paper prints about prices: the contracts that say it, and what they are called there. */
const COSTS = [['SPYUSDT', 'S&P 500, as a fund', ''], ['XAUUSDT', 'Gold, an ounce', ''], ['BTCUSDT', 'Bitcoin', ''], ['EURUSDUSDC', 'Euro', 'FX:EURUSD']] as const;
const SUITS = ['♠', '♥', '♦', '♣'] as const;
const LISBON = { timeZone: 'Europe/Lisbon' } as const;

export function mount({ body, tell }: Desk<Edition>): Hand {
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  /* What the rooms have written down in this browser. Here it only gets read. */
  const wish = keep('wish', { minutes: 30, dumbbells: true, impact: true, swaps: {} as Partial<Record<Id, Id>> }, 'gym');
  const patience = keep('patience-today', { day: '', moves: [] as [from: Spot, to: Spot, many: number][] }, 'games');
  const list = new List();
  let [launches, lost, costs, mark]: [Launch[] | null, boolean, Cost[], Bookmark | null] = [null, false, [], null];

  const date = h('p', { class: 'dateline' });
  const special = h('p', { class: 'special' });
  const page = h('div', { class: 'front' });
  const foot = h('p', { class: 'source' });
  body.append(date, special, page, foot);

  /** One place on the page for each room. Whatever gets known later is written into it, and nobody loses the link they are on. */
  const spots = new Map<From, (story: Story) => HTMLElement>();
  const spot = (from: From): ((story: Story) => HTMLElement) => {
    const about = h('p', { class: 'about' });
    const link = h('a');
    const [cards, text, prices] = [h('p', { class: 'cards', role: 'img' }), h('p'), h('dl', { class: 'costs' })];
    const it = h('article', { 'data-from': from }, svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('path', { d: MARKS[from] })), about, h('h3', null, link), cards, text, prices);
    return (story) => {
      about.textContent = story.about;
      link.textContent = story.head;
      link.href = base + story.to;
      text.textContent = story.text;
      cards.hidden = !story.cards;
      if (story.cards) {
        cards.setAttribute('aria-label', `On top lie the ${and(story.cards.map(called))}.`);
        // The one behind the letter says that it is a letter, and not one of those colourful pictures.
        fill(cards, story.cards.map((c) => h('span', { class: red(c) ? 'red' : '' }, `${rank(c) && rank(c) < 10 ? rank(c) + 1 : RANKS[rank(c)]!.charAt(0).toUpperCase()}${SUITS[suit(c)]}\uFE0E`)));
      }
      prices.hidden = !story.costs;
      fill(prices, story.costs?.map(([name, price, more, way]) => h('div', null, h('dt', null, name), h('dd', null, price), h('dd', { class: way < 0 ? 'down' : way ? 'up' : '' }, more))));
      return it;
    };
  };

  /** The cards of the day are those of the real day, because the games room deals those. */
  const cardsOf = (): Story => {
    const day = dayOf(Date.now());
    const moves = patience.day === day ? patience.moves.map(([from, to, many]) => written({ from, to, many })) : [];
    const table = after(day, moves);
    return games(table ?? dealOfDay(day), table ? moves.length : 0, !!table && won(table), list.best?.[0]);
  };

  const print = () => {
    const at = now();
    const [all, swaps] = [entries(), wish.swaps];
    const stories = front({ gym: gym(all, wish, swaps, at), planetarium: planetarium(launches, at, lost), games: cardsOf(), finance: finance(at, costs), reading: reading(mark, BOOKS.filter((b) => b.file), at) }, !!trained(all, at));
    const { up, down } = daylight(at);
    const clock = (t: number) => dated(t, { hour: '2-digit', minute: '2-digit', ...LISBON });
    fill(date, h('span', null, `Lisbon, ${dated(at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...LISBON })}`), ' ', h('span', null, printing(at)), ' ', h('span', null, `Sun up at ${clock(up)}, and down at ${clock(down)}`));
    const days = on(at).map((d) => d.says);
    special.hidden = !days.length;
    special.textContent = days.join(' ');
    const articles = stories.map((story) => {
      if (!spots.has(story.from)) spots.set(story.from, spot(story.from));
      return spots.get(story.from)!(story);
    });
    if (articles.some((it, i) => page.children[i] !== it)) page.replaceChildren(...articles);
    foot.textContent = `Printed in your browser at ${clock(at)}, Lisbon time. What it knows about your workouts, your cards and your books comes from there as well, and nobody else gets to read it.`;
    tell({ now: at, days, stories });
  };

  const ask = async (): Promise<void> => {
    const id = lately();
    const book = id && (BOOKS.find((b) => b.id === id) ?? (await cardOf(id).catch(() => undefined)));
    const been = id && placeOf(id);
    mark = book && been ? { id, title: book.title, author: book.author, share: been.letter / been.of, letters: 'scanned' in book && book.scanned ? 0 : (book.letters ?? 0) } : null;
    print();
    await coming().then(({ it }) => (launches = it), () => (lost = !launches));
    print();
  };
  /** A paper gets printed once. So one round of prices is enough, and then nobody asks for them any more. */
  const market = live();
  const noted = () => {
    // Somebody else may have asked before, and then the first answers are theirs.
    if (COSTS.some(([contract]) => !market.quotes.has(contract) && !market.missing.has(contract))) return;
    market.want('paper', []);
    costs = COSTS.flatMap(([contract, name, symbol]): Cost[] => {
      const it = market.quotes.get(contract);
      if (!it) return [];
      const more = change(it.price / it.open - 1);
      return [[name, priced(symbol, it.price), more, more.startsWith('+') ? 1 : more.startsWith('−') ? -1 : 0]];
    });
    print();
  };
  list.hear(print);

  let quiet: (() => void) | undefined;
  return {
    here(on) {
      quiet?.();
      quiet = on ? market.hear(noted) : undefined;
      market.want('paper', on ? COSTS.map(([contract]) => contract) : []);
      if (!on) return;
      void ask();
      void list.look(`patience ${dayOf(Date.now())}`);
    },
  };
}
