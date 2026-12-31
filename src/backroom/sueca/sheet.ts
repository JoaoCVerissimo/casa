import type { Desk, Hand } from '../../casa/desk';
import { fill, h, key } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { called, rank, SUITS, suit, type Card } from '../../games/patience/rules';
import { keys, news, say, toTable } from '../../games/sheets/kit';
import { caller, invitation } from '../../games/sheets/together';
import { listen, open, sound, switched } from '../../games/sounds';
import { card, corner } from '../table/cards';
import { doorTo } from '../table/door';
import { spelled } from '../table/wire';
import { nameNow } from './evening';
import { HOUSE, THINK } from './game';
import { host } from './host';
import { sorted } from './layout';
import { CARDS, MATCH, ORDER, SEATS, sideOf, worth, type Side } from './round';
import { follows, many, nameOf, score, standingOf, told } from './words';

const FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const face = (c: Card) => FACES[rank(c)]!;

/** What stands next to the table: whose turn it is, one's own cards to play from here as well, and who plays with whom. */
export function mount({ body }: Desk): Hand {
  const game = host();
  const act = (what: () => void) => () => {
    open();
    what();
    toTable(body);
  };

  const door = doorTo(game, nameNow(), (name) => {
    toTable(body);
    void game.at!.sit(name);
  }, () => toTable(body));

  /* At the table ---------------------------------------------------------------------------------- */

  const status = news();
  /** Only for whoever listens instead of looking: there is not much time left. */
  const hurry = h('p', { class: 'aside', role: 'status' });
  /** Why a card does not go. */
  const refused = h('p', { class: 'problem', role: 'alert', hidden: true });
  const led = () => (game.shown % SEATS ? game.now.tricks.at(-1)!.cards[0] : undefined);

  const play = (c: Card) => {
    open();
    const { state, may, hand } = game;
    if (may.includes(c)) return game.play(c);
    if (!state) return;
    refused.textContent = may.length ? follows(hand, led()) : state.chairs[state.me]?.away ? 'The house plays for you until you are back.' : 'It is not your turn yet.';
    refused.hidden = false;
  };
  /** One's own cards, in the same order as on the table. All ten stay where they are until the next round, so that nobody loses their place. */
  const mine = h('ul', { class: 'hand', 'aria-label': 'Your cards' });
  let cards: { c: Card; key: HTMLButtonElement; li: HTMLElement }[] = [];
  let holds = '';

  const deals = key('Deal', act(() => void game.at!.begin()));
  const rests = key('Let the house play for me', () => void game.at!.rest(!game.at!.chair?.away), true);
  const leaves = twice('Leave the table', 'Really? The house gets your cards', () => game.state?.phase === 'play', async () => {
    const { at } = game;
    await at?.leave();
    // If nobody answers, they can go all the same. The chair is free again by itself after a while.
    if (!at?.chair || at.lost) game.join(null);
  });
  /** For whoever has no chair: back to where they can open a table of their own. */
  const goes = key('Look for another table', () => game.join(null), true);
  const others = h('div', { class: 'row' }, deals, rests, leaves, goes);

  const stands = h('p', { class: 'score' });
  const teams = h('ul', { class: 'teams' });
  const before = h('p', { class: 'before' });
  const link = invitation('A game of Sueca', () => game.at!.link, 'Whoever opens it takes a chair, even in the middle of a round. The first one sits across from you, and is your partner.');
  const saying = h('p', { class: 'saying' });
  link.el.append(saying);
  const lately = h('ol', { class: 'lately' });
  const table = h('div', { class: 'stack', hidden: true }, mine, refused, before, others, stands, teams, link.el, h('details', null, h('summary', null, 'What has happened'), lately));

  const { el: heard, here: listens } = switched();
  const [ace, seven] = [ORDER[0], ORDER[1]];
  fill(body, status, door.problem, hurry, door.el, table, heard,
    keys([['1 – 0', 'Play the first to the tenth card'], ['D', 'Deal']]),
    h('details', { class: 'worth' }, h('summary', null, 'What the cards are worth'),
      h('p', null, 'From the strongest to the weakest, in every suit. The seven is the second best, and the jack beats the queen.'),
      h('ol', null, ORDER.slice(0, 5).map((r) => h('li', null, corner(FACES[r]!, 1), ` ${many(worth(13 + r), 'point')}`)), h('li', null, ORDER.slice(5).map((r) => corner(FACES[r]!, 1)), ' nothing')),
      h('p', null, `That makes 30 in each suit, and 120 in all. There are no eights, nines and tens. Whoever catches somebody’s seven with the ace of the same suit gets ${worth(ace) + worth(seven)} at once.`)),
    h('details', null, h('summary', null, 'How a round goes'),
      h('p', null, 'Four people play two against two, and whoever sits across from you is your partner. Everybody gets ten cards. The last one that is dealt gets turned over: its suit is trumps, and it belongs to the dealer.'),
      h('p', null, 'The one to the right of the dealer leads, and it goes on around to the right. If you have the suit that was led, you have to follow it. If you don’t, you can play anything, also a trump. The strongest trump takes the trick, or if there is none, the strongest card of the suit that was led. Whoever has taken it leads the next one.'),
      h('p', null, `In the end, both sides count what is in their tricks. More than 60 points win one game, more than 90 win two, and all ten tricks win the match, however it stands. With 60 each nobody gets anything, and the next round is worth one more. The first ones with ${MATCH} games win the match.`),
      h('p', null, 'Partners do not tell each other what they have, not even with their eyebrows.'),
      h('p', null, `If somebody else is there, you have ${THINK / 1000} seconds for a card. After that, the house plays for you until you come back. If you play with nobody but the house, take all the time you want.`)),
    h('p', { class: 'source' }, 'The cards are shuffled and dealt by the server, and it only sends you your own. The house does not know any more than you would in its chair: it imagines how the other cards could lie, a few dozen times, and plays whatever turns out best. The rules are the ones on ', h('a', { href: 'https://www.pagat.com/aceten/sueca.html' }, 'Pagat'), '.'));

  /* Keeping it up to date ----------------------------------------------------------------------- */

  const call = caller(body, 'Your turn.');
  let version = '';
  let turn = false;
  let sits = '';
  const show = () => {
    const { at, state } = game;
    const chair = at?.chair ?? null;
    const held = document.activeElement;
    const inside = body.contains(held);
    door.show(state?.chairs.includes(null) ?? false);
    table.hidden = status.hidden = !state;
    const { may, over, now, hand, shown, full, done, table: round } = game;
    call(!!may.length);
    if (!state || !at) return;
    const about = `${state.table} ${state.version} ${state.me} ${shown} ${game.swept} ${at.sending}`;
    if (about === version) return;
    version = about;
    refused.hidden = true;

    say(status, standingOf(state, { round, now, hand, mine: may.length > 0, full, over, done }));
    const has = state.phase === 'before' || state.me < 0 ? '' : `${state.table} ${state.round} ${state.me}`;
    if (has !== holds) {
      holds = has;
      const all = has ? sorted(hand, suit(state.trump)) : [];
      cards = all.map((c) => {
        const it = h('button', { type: 'button', 'aria-label': called(c), onclick: () => play(c) }, corner(face(c), suit(c)));
        return { c, key: it, li: h('li', null, it) };
      });
      fill(mine, cards.map(({ li }) => li));
    }
    for (const { c, key: it, li } of cards) {
      li.hidden = !hand.includes(c);
      // Without `disabled`, so that everybody can still find out what they have.
      it.setAttribute('aria-disabled', String(!may.includes(c)));
    }
    mine.hidden = !hand.length;
    if (may.length && !turn && !document.hidden) sound('ten', 0.35);
    turn = may.length > 0;

    const last = now.tricks.filter((t) => t.cards.length === SEATS).at(-1);
    before.hidden = !last || over;
    if (last) fill(before, 'The last trick: ', last.cards.map((c) => card(face(c), suit(c), called(c))), `, to ${nameOf(state, last.winner)}.`);

    deals.hidden = !(chair && state.phase === 'before' && !chair.away);
    leaves.hidden = !chair;
    // Before the first card, there is nothing to play for anybody.
    rests.hidden = !chair || (state.phase === 'before' && !chair.away);
    goes.hidden = !!chair;
    rests.textContent = chair?.away ? 'I’m back' : 'Let the house play for me';
    rests.classList.toggle('quiet', !chair?.away);
    link.show(!!chair && state.chairs.includes(null));
    saying.textContent = `Or tell them the code: ${spelled(state.table).toUpperCase()}`;

    // How a round has gone counts once everybody has seen it.
    const early = state.phase === 'over' && !over;
    stands.hidden = early || !state.round;
    if (!early) stands.textContent = score(state);
    const side = sideOf(Math.max(0, state.me));
    // Only if somebody has come or gone, or whoever is about to press one of these keys would lose it all the time.
    const seats = JSON.stringify([state.me, state.bound, state.chairs, state.dealer, state.phase === 'before', state.matches]);
    if (seats !== sits) fill(teams, ([side, 1 - side] as Side[]).map((k) => h('li', null,
      h('b', null, state.me < 0 ? (k ? 'The others' : 'One side') : k === side ? 'Your side' : 'The other side'),
      state.matches[k] > 0 && h('span', { class: 'won' }, many(state.matches[k], 'match', 'matches')),
      h('ul', null, [k, k + 2].map((i) => {
        const c = state.chairs[i];
        const free = !c && !chair?.away && (state.bound < 0 || state.bound === i);
        const notes = [i === state.me && 'you', i === state.dealer && state.phase !== 'before' && 'dealer', c?.away && 'away, so the house plays'].filter(Boolean).join(', ');
        const sit = () => (chair ? void at.sit(chair.name, { seat: i }) : door.calls((name) => void at.sit(name, { seat: i }))());
        return h('li', null,
          h('span', { class: c ? '' : 'free' }, c?.name ?? HOUSE[i]!), notes && h('i', null, notes),
          free && h('button', { type: 'button', class: 'key quiet tight', 'aria-label': `Sit here instead of ${HOUSE[i]!.replace('The', 'the')}`, onclick: act(sit) }, 'Sit here'));
      })))));
    sits = seats;
    const me = chair?.name ?? '';
    fill(lately, state.news.slice().reverse().map((n) => h('li', null, told(n, me))));

    // Whoever has just played a card, or pressed a key that is gone now, goes on with the next thing there is.
    if (!inside || (body.contains(held) && !held!.closest('[hidden]'))) return;
    [...cards.map((it) => it.key), deals, link.el.querySelector('button')!, rests, door.name].find((it) => it.offsetParent)?.focus({ preventScroll: true });
  };
  game.hear(show);

  const tick = () => {
    const left = game.may.length ? Math.ceil(game.at!.left) : 0;
    say(hurry, left > 0 && left <= 12 ? 'You have ten seconds left.' : '');
  };
  let ticking = 0;
  const pressed = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input:not([readonly]), textarea, dialog')) return;
    const k = e.key.toLowerCase();
    // The first of those that are left is always the first one, wherever it was in the beginning.
    const it = /^\d$/.test(k) ? cards.filter(({ li }) => !li.hidden)[(Number(k) + CARDS - 1) % CARDS]?.key : k === 'd' ? deals : undefined;
    if (!it?.offsetParent) return;
    e.preventDefault();
    if (!e.repeat) it.click();
  };
  show();
  return {
    here(on) {
      clearInterval(ticking);
      if (on) {
        listens();
        listen();
        addEventListener('keydown', pressed);
        ticking = window.setInterval(tick, 1000);
        show();
      } else removeEventListener('keydown', pressed);
    },
  };
}
