import type { Desk, Hand } from '../../casa/desk';
import { choice, fill, h, key } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { patience } from '../patience/game';
import { SPOTS } from '../patience/layout';
import { called, SUITS, taken, type Spot } from '../patience/rules';
import { listen, open, switched } from '../sounds';
import { honours } from './best';
import { keys, news, say, toTable } from './kit';

export function mount({ body }: Desk): Hand {
  const game = patience();
  const status = news();
  const sound = switched();
  const figures = h('dl', { class: 'figures' });

  const back = key('Take it back', () => {
    game.back();
    toTable(body);
  }, true);
  const help = key('Give me a hint', () => {
    open();
    void game.help();
    toTable(body);
  }, true);
  const rewind = key('Go back to there', () => {
    open();
    game.rewind();
    // The button is gone now, and whoever was on it should not have to begin at the top again.
    help.focus({ preventScroll: true });
    toTable(body);
  });
  const finish = key('Put the rest home', () => {
    open();
    game.finish();
    toTable(body);
  });
  const again = twice('New game', 'Really? This one will be gone', () => game.moves > 0 && !game.won, () => {
    open();
    game.fresh();
    toTable(body);
  });
  const cards = choice('Which cards', [['any', 'My own'], ['today', 'The cards of the day']], game.day ? 'today' : 'any', (v) => {
    game.choose(v === 'today');
    toTable(body);
  }, true);
  const best = honours({
    title: 'The best with today’s cards',
    done: () => (game.day && game.won ? { value: game.moves, proof: () => game.proof } : null),
  });
  /** The day the list is about. */
  let day = '';
  const draw = choice('From the stock, in the next game', [['1', 'One card at a time'], ['3', 'Three']], String(game.next) as '1' | '3', (v) => (game.next = Number(v) as 1 | 3), true);

  /* The table once more, for the keyboard and for screen readers. Where somebody is on it can be seen on the table. */
  const board = h('div', { class: 'aside', role: 'toolbar', 'aria-label': 'The cards' });
  /** How many somebody would pick up from each pile. */
  const wants = new Map<Spot, number>();
  const most = (at: Spot) => (at.startsWith('pile') ? game.table.piles[Number(at[5])]!.cards.length - game.table.piles[Number(at[5])]!.down : 1);
  const many = (at: Spot) => Math.max(1, Math.min(most(at), wants.get(at) ?? 1));
  const spots = SPOTS.map((at, i) => {
    const el = h('button', { type: 'button', tabIndex: i ? -1 : 0 });
    el.addEventListener('focus', () => game.lookAt(at));
    el.addEventListener('blur', () => game.lookAt(null));
    el.addEventListener('click', () => {
      open();
      const { picked } = game;
      if (at === 'stock') game.turn();
      // Twice on the same card sends it to where it helps most.
      else if (picked?.from === at) {
        if (!game.send(at, picked.many)) game.pick(null);
      } else if (picked) game.put(at);
      else game.pick(at, many(at));
      wants.clear();
      show();
    });
    return { at, el };
  });
  board.append(...spots.map(({ el }) => el));
  board.addEventListener('keydown', (e) => {
    const i = spots.findIndex(({ el }) => el === e.target);
    if (i < 0) return;
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0;
    const more = { ArrowUp: 1, ArrowDown: -1 }[e.key] ?? 0;
    if (!side && !more) return;
    e.preventDefault();
    if (more) {
      const { at } = spots[i]!;
      wants.set(at, Math.max(1, Math.min(most(at), many(at) + more)));
      if (game.picked?.from === at) game.pick(at, many(at));
      show();
      return;
    }
    spots[i]!.el.tabIndex = -1;
    const { el } = spots[(i + side + spots.length) % spots.length]!;
    el.tabIndex = 0;
    el.focus({ preventScroll: true });
  });

  const name = (at: Spot): string => {
    const { table } = game;
    const n = Number(at[5]);
    if (at === 'stock') return table.stock.length ? `Stock, ${table.stock.length} cards. Turn over ${table.draw === 1 ? 'one' : 'three'}` : table.waste.length ? 'Stock, empty. Turn it over' : 'Stock, empty';
    if (at === 'waste') return table.waste.length ? `Next to it: ${called(table.waste.at(-1)!)}` : 'Next to it: nothing';
    if (at.startsWith('home')) return `Home of the ${SUITS[n]}: ${table.homes[n] ? called(taken(table, at)[0]!) : 'empty'}`;
    const { cards, down } = table.piles[n]!;
    if (!cards.length) return `Pile ${n + 1}: empty`;
    return `Pile ${n + 1}: ${down ? `${down} on their back, ` : ''}${cards.slice(down).map(called).join(', ')}${many(at) > 1 ? `. Picks up ${many(at)}` : ''}`;
  };

  const show = () => {
    say(status, game.news || (game.won ? `You have won, with ${game.moves} moves.` : game.moves ? 'Your move.' : game.day ? 'Everybody has the same cards today. The fewest moves win.' : 'Aces go home first. Touch a card, or drag it.'));
    fill(figures, [['Moves', game.moves], ['At home', game.table.homes.reduce((a, b) => a + b, 0)], ...(game.wins ? [['Games won', game.wins]] : [])].map(([what, n]) => h('div', null, h('dt', null, what), h('dd', null, n))));
    back.disabled = !game.moves || game.won || game.finishing;
    help.disabled = game.won || game.finishing;
    finish.hidden = !game.open || game.finishing;
    rewind.hidden = !game.ago;
    cards.value = game.day ? 'today' : 'any';
    draw.el.hidden = !!game.day;
    if (day === game.day) best.show();
    else best.look((day = game.day) ? `patience ${day}` : null);
    for (const { at, el } of spots) {
      el.setAttribute('aria-label', name(at));
      el.setAttribute('aria-pressed', String(game.picked?.from === at));
    }
  };

  body.append(status, figures, board, h('div', { class: 'row' }, finish, rewind, back, help, again), cards.el, best.el, draw.el, sound.el,
    h('p', { class: 'source' }, 'A card goes onto the next higher one of the other colour. At home, each suit begins with its ace. Only a king may go into a gap.'),
    keys([['Tab', 'to the cards, and on to the rest'], ['← →', 'from pile to pile'], ['↑ ↓', 'more cards of a pile, or fewer'], ['Enter', 'picks them up, and puts them down. Twice sends them where they help']]));
  game.hear(show);
  show();
  return {
    here(on) {
      if (!on) return;
      sound.here();
      listen();
      // A link to the cards of the day, for whoever wants to know whether somebody else needs fewer moves.
      if (location.hash === '#today') game.choose(true);
      if (day) best.look(`patience ${day}`);
    },
  };
}
